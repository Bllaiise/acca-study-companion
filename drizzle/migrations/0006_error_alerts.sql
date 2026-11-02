-- Error alerts: browser and server errors in one table, counted per message hash.
-- Reads and Clear: the owner (is_owner). Writes: service role only, through error_log_record.

CREATE OR REPLACE FUNCTION public.error_log_reader() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_owner();
$$;
REVOKE ALL ON FUNCTION public.error_log_reader() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.error_log_reader() TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.error_log (
  id bigserial PRIMARY KEY,
  hash text NOT NULL UNIQUE,
  source text NOT NULL CHECK (source IN ('client', 'server')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 300),
  stack text NOT NULL DEFAULT '' CHECK (char_length(stack) <= 1200),
  route text NOT NULL DEFAULT '' CHECK (char_length(route) <= 200),
  app_version text NOT NULL DEFAULT '' CHECK (char_length(app_version) <= 40),
  agent text NOT NULL DEFAULT '' CHECK (char_length(agent) <= 40),
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  occurrences integer NOT NULL DEFAULT 1,
  is_test boolean NOT NULL DEFAULT false,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  last_pushed_at timestamptz
);
CREATE INDEX IF NOT EXISTS error_log_last_seen_idx ON public.error_log (last_seen DESC);
CREATE INDEX IF NOT EXISTS error_log_first_seen_idx ON public.error_log (first_seen);
ALTER TABLE public.error_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.error_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.error_log TO authenticated;
GRANT ALL ON public.error_log TO service_role;
GRANT USAGE ON SEQUENCE public.error_log_id_seq TO service_role;
DROP POLICY IF EXISTS "owner reads errors" ON public.error_log;
CREATE POLICY "owner reads errors" ON public.error_log FOR SELECT TO authenticated USING (public.error_log_reader());
DROP POLICY IF EXISTS "owner clears errors" ON public.error_log;
CREATE POLICY "owner clears errors" ON public.error_log FOR DELETE TO authenticated USING (public.error_log_reader());

-- Pushes sent per UTC day (the 10 a day cap).
CREATE TABLE IF NOT EXISTS public.error_push_days (
  day date PRIMARY KEY,
  sent integer NOT NULL DEFAULT 0
);
ALTER TABLE public.error_push_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.error_push_days FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.error_push_days TO service_role;

-- Insert or count a repeat. Keeps 30 days; at most 30 new messages an hour (flood guard for the open endpoint).
CREATE OR REPLACE FUNCTION public.error_log_record(
  _hash text, _source text, _message text, _stack text, _route text,
  _app_version text, _agent text, _user_id uuid DEFAULT NULL, _is_test boolean DEFAULT false
) RETURNS TABLE (id bigint, occurrences integer, last_pushed_at timestamptz, pushes_today integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  DELETE FROM public.error_log WHERE last_seen < now() - interval '30 days';
  DELETE FROM public.error_push_days WHERE day < current_date - 7;
  IF NOT EXISTS (SELECT 1 FROM public.error_log WHERE hash = _hash)
     AND (SELECT count(*) FROM public.error_log WHERE first_seen > now() - interval '1 hour') >= 30 THEN
    RETURN;
  END IF;
  RETURN QUERY
  INSERT INTO public.error_log AS e (hash, source, message, stack, route, app_version, agent, user_id, is_test)
  VALUES (_hash, _source, left(_message, 300), left(coalesce(_stack, ''), 1200), left(coalesce(_route, ''), 200),
          left(coalesce(_app_version, ''), 40), left(coalesce(_agent, ''), 40), _user_id, coalesce(_is_test, false))
  ON CONFLICT (hash) DO UPDATE SET
    occurrences = e.occurrences + 1, last_seen = now(), route = EXCLUDED.route, stack = EXCLUDED.stack,
    app_version = EXCLUDED.app_version, agent = EXCLUDED.agent, user_id = coalesce(EXCLUDED.user_id, e.user_id)
  RETURNING e.id, e.occurrences, e.last_pushed_at,
    coalesce((SELECT d.sent FROM public.error_push_days d WHERE d.day = current_date), 0);
END;
$$;
REVOKE ALL ON FUNCTION public.error_log_record(text, text, text, text, text, text, text, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.error_log_record(text, text, text, text, text, text, text, uuid, boolean) TO service_role;

-- Atomic claim of one push: the row must still show the push time the caller saw, and today's count must be under the cap.
CREATE OR REPLACE FUNCTION public.error_log_claim_push(_id bigint, _seen timestamptz DEFAULT NULL, _max_per_day integer DEFAULT 10)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.error_push_days AS d (day, sent) VALUES (current_date, 1)
  ON CONFLICT (day) DO UPDATE SET sent = d.sent + 1 WHERE d.sent < _max_per_day
  RETURNING d.sent INTO n;
  IF n IS NULL OR n > _max_per_day THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'cap';
  END IF;
  UPDATE public.error_log SET last_pushed_at = now() WHERE id = _id AND last_pushed_at IS NOT DISTINCT FROM _seen;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'taken';
  END IF;
  RETURN true;
EXCEPTION WHEN SQLSTATE 'P0001' THEN
  RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION public.error_log_claim_push(bigint, timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.error_log_claim_push(bigint, timestamptz, integer) TO service_role;
