-- 0003 (2 Nov 2026): linked ATX/AA progress, daily job health, phone notifications, monthly backups, Claude connector.

-- The owner: the one signed-in user this app allows (see 0002).
CREATE OR REPLACE FUNCTION public.is_owner() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = auth.uid() AND lower(u.email) = 'seyramblaise@gmail.com');
$$;
REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated, service_role;

-- 1. Linked progress: aggregate counts from the ATX and AA study apps, one row per exam. Only the server writes.
CREATE TABLE IF NOT EXISTS public.linked_progress (
  exam_code text PRIMARY KEY CHECK (exam_code IN ('ATX','AA')),
  data jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.linked_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.linked_progress FROM anon, authenticated;
GRANT SELECT ON public.linked_progress TO authenticated;
GRANT ALL ON public.linked_progress TO service_role;
DROP POLICY IF EXISTS "owner reads" ON public.linked_progress;
CREATE POLICY "owner reads" ON public.linked_progress FOR SELECT TO authenticated USING (public.is_owner());

-- 2. Daily job health: one row per run.
CREATE TABLE IF NOT EXISTS public.job_runs (
  id bigserial PRIMARY KEY,
  ran_at timestamptz NOT NULL DEFAULT now(),
  ok boolean NOT NULL,
  problems text[] NOT NULL DEFAULT '{}',
  summary jsonb
);
ALTER TABLE public.job_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.job_runs FROM anon, authenticated;
GRANT SELECT ON public.job_runs TO authenticated;
GRANT ALL ON public.job_runs TO service_role;
GRANT USAGE ON SEQUENCE public.job_runs_id_seq TO service_role;
DROP POLICY IF EXISTS "owner reads" ON public.job_runs;
CREATE POLICY "owner reads" ON public.job_runs FOR SELECT TO authenticated USING (public.is_owner());

-- 3. Phone notifications (web push), one row per phone.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  endpoint text NOT NULL UNIQUE,
  keys jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
DROP POLICY IF EXISTS "own phones" ON public.push_subscriptions;
CREATE POLICY "own phones" ON public.push_subscriptions FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_owner()) WITH CHECK (user_id = auth.uid() AND public.is_owner());

-- Exam reminders sent (7 days and 1 day before a booked exam date). Keyed by date, so a moved exam is reminded again.
CREATE TABLE IF NOT EXISTS public.exam_reminders (
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  exam_date date NOT NULL,
  stage int NOT NULL CHECK (stage IN (7, 1)),
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (exam_id, exam_date, stage)
);
ALTER TABLE public.exam_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exam_reminders FROM anon, authenticated;
GRANT ALL ON public.exam_reminders TO service_role;

-- Vault readers. The secrets themselves are created in 0004 (pending approval); until then these return false / null.
CREATE OR REPLACE FUNCTION public.check_cron_secret(_secret text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, vault AS $$
  SELECT coalesce(_secret, '') <> '' AND EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'acca_cron' AND decrypted_secret = _secret);
$$;
REVOKE ALL ON FUNCTION public.check_cron_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_cron_secret(text) TO service_role;
CREATE OR REPLACE FUNCTION public.vapid_seed() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, vault AS $$
  SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'acca_vapid_seed';
$$;
REVOKE ALL ON FUNCTION public.vapid_seed() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vapid_seed() TO service_role;

-- 4. Monthly backups: private bucket, owner reads, server writes.
INSERT INTO storage.buckets (id, name, public) VALUES ('backups', 'backups', false) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "owner reads backups" ON storage.objects;
CREATE POLICY "owner reads backups" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'backups' AND public.is_owner());

-- 5. Claude connector (OAuth 2.1 + MCP). Codes and tokens kept only as SHA-256 hashes; server-only tables.
CREATE TABLE IF NOT EXISTS public.oauth_clients (
  client_id text PRIMARY KEY,
  client_name text,
  redirect_uris text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE TABLE IF NOT EXISTS public.oauth_codes (
  code_hash text PRIMARY KEY,
  client_id text NOT NULL REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  redirect_uri text NOT NULL,
  code_challenge text NOT NULL,
  scope text,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE TABLE IF NOT EXISTS public.oauth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  access_hash text NOT NULL UNIQUE,
  refresh_hash text NOT NULL UNIQUE,
  scope text,
  access_expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS oauth_tokens_user ON public.oauth_tokens (user_id);
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['oauth_clients','oauth_codes','oauth_tokens'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.my_connections() RETURNS TABLE (id uuid, client_name text, redirect_host text, created_at timestamptz, last_used_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id, c.client_name, substring(c.redirect_uris[1] from '^[a-z]+://([^/]+)'), t.created_at, t.last_used_at
  FROM public.oauth_tokens t JOIN public.oauth_clients c USING (client_id)
  WHERE t.user_id = auth.uid() AND t.revoked_at IS NULL AND t.refresh_expires_at > now()
  ORDER BY t.created_at DESC;
$$;
CREATE OR REPLACE FUNCTION public.revoke_connection(_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.oauth_tokens SET revoked_at = now() WHERE id = _id AND user_id = auth.uid() AND revoked_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.my_connections() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_connection(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_connections() TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_connection(uuid) TO authenticated;

-- Registrations Claude has used are kept (Claude reuses them); unused ones are cleared after a day.
CREATE OR REPLACE FUNCTION public.oauth_client_used() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN UPDATE public.oauth_clients SET last_used_at = now() WHERE client_id = NEW.client_id; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.oauth_client_used() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS oauth_client_used ON public.oauth_tokens;
CREATE TRIGGER oauth_client_used AFTER INSERT ON public.oauth_tokens FOR EACH ROW EXECUTE FUNCTION public.oauth_client_used();
CREATE OR REPLACE FUNCTION public.oauth_cleanup() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.oauth_codes WHERE expires_at < now() - interval '1 day';
  DELETE FROM public.oauth_tokens WHERE refresh_expires_at < now() - interval '7 days' OR revoked_at < now() - interval '7 days';
  DELETE FROM public.oauth_clients c WHERE NOT EXISTS (SELECT 1 FROM public.oauth_tokens t WHERE t.client_id = c.client_id)
    AND ((c.last_used_at IS NULL AND c.created_at < now() - interval '1 day') OR c.last_used_at < now() - interval '1 year');
$$;
REVOKE ALL ON FUNCTION public.oauth_cleanup() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.oauth_cleanup() TO service_role;

-- Logging a study session from Claude: runs as the token's user, only for that user's own exam.
CREATE OR REPLACE FUNCTION public.mcp_log_study_session(_token_id uuid, _exam_code text, _studied_on date, _minutes int, _topic text, _note text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid; ex uuid; new_id uuid;
BEGIN
  SELECT user_id INTO uid FROM public.oauth_tokens
    WHERE id = _token_id AND revoked_at IS NULL AND access_expires_at > now();
  IF uid IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  IF NOT public.is_owner() THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  SELECT id INTO ex FROM public.exams WHERE user_id = uid AND upper(code) = upper(trim(_exam_code));
  IF ex IS NULL THEN RAISE EXCEPTION 'UNKNOWN_EXAM'; END IF;
  IF _minutes IS NULL OR _minutes < 1 OR _minutes > 1440 THEN RAISE EXCEPTION 'BAD_MINUTES'; END IF;
  IF _studied_on IS NULL OR _studied_on > current_date + 1 OR _studied_on < current_date - 366 THEN RAISE EXCEPTION 'BAD_DATE'; END IF;
  INSERT INTO public.study_sessions (user_id, exam_id, studied_on, minutes, topic, note)
  VALUES (uid, ex, _studied_on, _minutes, nullif(left(trim(_topic), 200), ''), nullif(left(trim(_note), 1000), ''))
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.mcp_log_study_session(uuid, text, date, int, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_log_study_session(uuid, text, date, int, text, text) TO service_role;
