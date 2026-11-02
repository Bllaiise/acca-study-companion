<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Data access is browser-side via the generated client with per-user RLS; exam rows are seeded by a trigger on signup. Why: single-user private app, no server logic needed.
- ACCA progress and next-exam rules live in src/lib/acca.ts with tests alongside. Why: keeps rules testable.

## Project notes (2 Nov 2026)

Live at https://acca-study-compass.lovable.app. Owner rules: minimal UI, finance terms, no em or en dashes, light theme default. Workflow: `bunx vitest run`, `bunx tsc --noEmit`, `bun run build` (regenerates `src/routeTree.gen.ts`), commit, push to main, wait for Lovable to sync, `deploy_project` without a name. Database changes: `drizzle/migrations/NNNN_*.sql` applied with Lovable `query_database`; hand-edit `src/integrations/supabase/types.ts`.

- Single user: only seyramblaise@gmail.com may exist in auth.users (0002 trigger); `is_owner()` gates owner tables and server functions (`src/lib/owner.server.ts`).
- Linked progress: aggregate counts from the ATX and AA study apps (`src/lib/linked-progress.ts` parses; URLs live only in `linked-progress.server.ts`). Stored in `linked_progress`, refreshed by the daily job and the Refresh button.
- Daily job `/api/reminders` (pg_cron 08:00 UTC, vault `acca_cron`): linked progress, exam reminders by push 7 days and 1 day before a booked exam date (`exam_reminders` log), monthly backup to private bucket `backups` (24 kept), `oauth_cleanup`, `job_runs` row (banner on the dashboard, push on failure). Migration 0004 (vault secrets + cron) must be applied for the job and push to work.
- Claude connector: `/api/mcp` (`src/lib/mcp.ts`, tools in `mcp-tools.server.ts`: exams, sessions_summary, linked_progress, next_exam, log_study_session), own OAuth (DCR limited to Claude callbacks and loopback, PKCE S256, hashed rotating tokens), consent `/oauth/authorize`. Writes go through `mcp_log_study_session`, which runs as the token's user.
