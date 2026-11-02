-- 1. Single user: only seyramblaise@gmail.com may exist in auth.users.
CREATE OR REPLACE FUNCTION public.enforce_allowed_user_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.email IS NOT DISTINCT FROM OLD.email THEN
    RETURN NEW;
  END IF;
  IF NEW.email IS NULL OR lower(NEW.email) <> 'seyramblaise@gmail.com' THEN
    RAISE EXCEPTION 'This app is private. Sign-ups are closed.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_allowed_user_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_allowed_user_email ON auth.users;
CREATE TRIGGER enforce_allowed_user_email BEFORE INSERT OR UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.enforce_allowed_user_email();

-- 2. study_sessions: exam_id must belong to the same user.
DROP POLICY IF EXISTS "own sessions" ON public.study_sessions;
CREATE POLICY "own sessions" ON public.study_sessions FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.user_id = auth.uid())
);

-- 3. On-demand CBEs (BT, MA, FA, LW) can be sat in any month.
ALTER TABLE public.exams DROP CONSTRAINT IF EXISTS exams_session_month_check;
ALTER TABLE public.exams ADD CONSTRAINT exams_session_month_check CHECK (
  session_month IS NULL
  OR (session_month BETWEEN 1 AND 12 AND (code IN ('BT','MA','FA','LW') OR session_month IN (3,6,9,12)))
);
