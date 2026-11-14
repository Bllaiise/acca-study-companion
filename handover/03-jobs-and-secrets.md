# ACCA Compass: jobs
Cron `acca-daily-job` at `0 8 * * *` UTC, route `src/routes/api/reminders.ts`, vault secret `acca_cron`.
It refreshes ATX and AA progress, pushes exam reminders 7 days and 1 day before a booked exam (`exam_reminders` log), writes the monthly backup, clears old connector rows and records `job_runs`.
Hub summary (`acca-hub.ts`): days to next exam and hours this week. Private key in vault `acca_hub_signing_key`.
Claude connector `/api/mcp` tools: exams, sessions_summary, linked_progress, next_exam, log_study_session.
