-- 10 Nov 2026: study time tracked in the ATX and AA apps becomes study sessions (source 'tracked'),
-- and a results-day reminder (stage 0) for each sitting with a results date.
alter table public.study_sessions add column if not exists source text check (source is null or source = 'tracked');
create index if not exists study_sessions_tracked on public.study_sessions (exam_id, studied_on) where source = 'tracked';
alter table public.exams add column if not exists results_date date;
alter table public.exam_reminders drop constraint if exists exam_reminders_stage_check;
alter table public.exam_reminders add constraint exam_reminders_stage_check check (stage = any (array[7, 1, 0]));
