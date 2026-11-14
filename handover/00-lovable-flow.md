# Lovable flow, credits and GitHub (same file in every app)

Owner: Blaise Bokor. Changes go through Claude and GitHub, not Lovable chat (chat spends credits).

## How a change ships
1. Edit in git. Run `npx tsc --noEmit`, `npx eslint --fix`, `bunx vitest run`.
2. Commit as Blaise (`Blaise Bokor <blaise.bokor@gaec.gov.gh>`). Never rewrite pushed history.
3. `git pull --rebase`, then push to `main`. Lovable syncs from main.
4. Wait 100 to 120 seconds until `get_project` shows `latest_commit_sha` equal to the pushed commit.
5. Run `deploy_project`. It returns "pending". That is normal.
6. Docs-only commits need no deploy.
7. Installed phone apps cache the old version. Close and reopen the app twice.

## Database changes
- Run the SQL with `query_database` (Lovable MCP, needs `project_id`).
- Also save the same SQL as a file in `drizzle/migrations`, so the repo matches the live database.

## Where things live
- Code: GitHub. Database, sign-in and cron: Lovable Cloud (Supabase). GitHub does not hold data.
- Claude does not host the apps.

## Credits
- Lovable Cloud has a monthly grant (20) plus workspace credits. If they run out, backends pause.
- Sign-in then fails with "Load failed". Data is not lost.
- Fix: add credits (Workspace settings, Plans and credit usage). Pro top-up is $15 for 50 credits. The Free plan cannot buy top-ups.
- The mobile app has no "Wake up" button. Use "Retry backend startup" in the project chat.
- Running all apps costs about 25 to 30 credits a month. Most past spend was Lovable chat builds.
- Blaise plans to move from Pro to Free before the 25 Nov renewal. Check that apps still answer afterwards.

## Owner rules
No em dashes or en dashes anywhere. Short, clear sentences. Minimal UI and proper finance terms. Light theme default. Users must be able to edit, delete and replace their own data. Verify facts, do not default to agreement.

## Project IDs
My Library 01a81ffd-2db3-4cb3-97ba-8436b50f5008. FamilyCart 7798a194-b5a7-49f7-8319-d8d72a94dbaa. Athan 7aea3e60-bd7d-4a05-9c63-02a2232bb4a0. Workouts e88d1308-ce04-4d4d-baf9-6f407a8cb3d5. Household Money e5f968f2-cdf8-4d43-b3e9-5db2023bfc96. ATX 5f5b0a3c-410d-4099-b424-1fccbca04137. AA 0e1718f0-47b2-486f-a885-184c555606d5. ACCA Compass f39d29c1-44fd-40cf-8c81-373cd53749f7.
