# ACCA Compass: data and access
Tables: exams, study_sessions, linked_progress, exam_reminders, push_subscriptions, job_runs, error_log, error_push_days, oauth_*.
Single user: only seyramblaise@gmail.com may exist in auth.users (migration 0002 trigger). `is_owner()` gates owner tables and server functions (`owner.server.ts`). Exam rows are seeded by a trigger on sign up.
Hand logged sessions may double with tracked ones (migration 0007 added tracked sessions). Ask Blaise before merging.
