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
- Linked progress: aggregate counts from the ATX and AA study apps (`src/lib/linked-progress.ts` parses; URLs live in vault `acca_linked_sources`, read by `linked_sources()`, never in git). Stored in `linked_progress`, refreshed by the daily job and the Refresh button.
- Daily job `/api/reminders` (pg_cron 08:00 UTC, vault `acca_cron`): linked progress, exam reminders by push 7 days and 1 day before a booked exam date (`exam_reminders` log), monthly backup to private bucket `backups` (24 kept), `oauth_cleanup`, `job_runs` row (banner on the dashboard, push on failure). Migration 0004 (vault secrets + cron) must be applied for the job and push to work.
- Claude connector: `/api/mcp` (`src/lib/mcp.ts`, tools in `mcp-tools.server.ts`: exams, sessions_summary, linked_progress, next_exam, log_study_session), own OAuth (DCR limited to Claude callbacks and loopback, PKCE S256, hashed rotating tokens), consent `/oauth/authorize`. Writes go through `mcp_log_study_session`, which runs as the token's user.
- Hub summary: the daily job sends Blaise's Today page in Household Money a signed summary (`src/lib/acca-hub.ts`: days to next exam, hours this week since Monday; signing in `hub.ts`/`hub.server.ts`). Private key in vault `acca_hub_signing_key`, made on first use via service-role-only `hub_signing_key()`/`hub_store_signing_key()` (0005). Public key at GET `/api/hub-key`. A rejected send shows as "Hub summary" in job_runs.
- Native feel: one worker at "/": vite-plugin-pwa generates `sw.js` (pages network-first, hashed assets cache-first, never /api, /oauth, /.well-known) importing the unchanged `push-sw.js`; registered only by `src/lib/offline-registration.ts` in the published app. Workbox route tests are copied into the worker as text: no variables. Query data saved per user for 7 days (`src/lib/query-persist.ts`); `_authenticated` opens with saved data while the session is confirmed and offline; cleared on sign-out. Writes fail fast offline with "Offline: try again when connected". Shortcuts `/?action=log`, `/?action=next`. Pull to refresh in the Home Screen app.

- Error alerts: browser errors (window error, unhandledrejection, router defaultOnCatch; src/lib/error-reporter.ts) post a cleaned report (src/lib/error-alerts.ts: first 300 chars, 5 frames, no query strings, emails, amounts or tokens; noise filtered) to POST /api/client-error (4 KB max, no session needed, user id only from a verified bearer). Stored in error_log by error_log_record (one row per message hash, repeats counted, 30 days kept); push "ACCA error" to the owner at most once per hash per 6h and 10 a day (error_log_claim_push). Unexpected server function errors are logged, not pushed (logServerFnErrors in src/start.ts). Settings "Recent errors" (owner only, Clear). A report with "test": true is stored but never pushed.
