CREATE TABLE public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  level text NOT NULL,
  sort_order int NOT NULL,
  has_session boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','studying','booked','sat','passed','exempt','failed','not_taking')),
  session_month int CHECK (session_month IN (3,6,9,12)),
  session_year int,
  score int CHECK (score BETWEEN 0 AND 100),
  target_hours int,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exams TO authenticated;
GRANT ALL ON public.exams TO service_role;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own exams" ON public.exams FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  studied_on date NOT NULL DEFAULT current_date,
  minutes int NOT NULL CHECK (minutes > 0),
  topic text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_sessions TO authenticated;
GRANT ALL ON public.study_sessions TO service_role;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sessions" ON public.study_sessions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.seed_exams_for_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.exams (user_id, code, name, level, sort_order, has_session) VALUES
  (NEW.id,'BT','Business and Technology','applied_knowledge',1,true),
  (NEW.id,'MA','Management Accounting','applied_knowledge',2,true),
  (NEW.id,'FA','Financial Accounting','applied_knowledge',3,true),
  (NEW.id,'LW','Corporate and Business Law','applied_skills',4,true),
  (NEW.id,'PM','Performance Management','applied_skills',5,true),
  (NEW.id,'TX','Taxation (UK)','applied_skills',6,true),
  (NEW.id,'FR','Financial Reporting','applied_skills',7,true),
  (NEW.id,'AA','Audit and Assurance','applied_skills',8,true),
  (NEW.id,'FM','Financial Management','applied_skills',9,true),
  (NEW.id,'SBL','Strategic Business Leader','essentials',10,true),
  (NEW.id,'SBR','Strategic Business Reporting','essentials',11,true),
  (NEW.id,'AFM','Advanced Financial Management','options',12,true),
  (NEW.id,'APM','Advanced Performance Management','options',13,true),
  (NEW.id,'ATX','Advanced Taxation (UK)','options',14,true),
  (NEW.id,'AAA','Advanced Audit and Assurance','options',15,true),
  (NEW.id,'EPSM','Ethics and Professional Skills Module','other',16,false)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.seed_exams_for_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created_seed_exams AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.seed_exams_for_user();