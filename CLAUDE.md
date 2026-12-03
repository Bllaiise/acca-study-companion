# CLAUDE.md

This app belongs to Blaise Bokor. Claude Code reads this file at the start of every session.

## Read first
@AGENTS.md
@handover/00-lovable-flow.md

Then read only the handover/ file the task needs. Also read roadmap.md when it exists.

## Rules
- Make changes in git, not in Lovable chat. Chat spends credits.
- Before committing, run `npx tsc --noEmit`, `npx eslint --fix` and `bunx vitest run`. If AGENTS.md also asks for `bun run build`, run that too. It regenerates the route tree.
- Commit as `Blaise Bokor <blaise.bokor@gaec.gov.gh>`. Never force push or rewrite pushed history.
- Pull with rebase and push to `main`. Wait about 2 minutes for Lovable to sync, then deploy. Docs-only changes need no deploy.
- Database changes: run the SQL with Lovable `query_database` and save the same SQL in `drizzle/migrations`. This is Blaise's chosen practice. If AGENTS.md says to leave migrations to Lovable, this rule wins.
- Do not build a new feature or app without asking Blaise. Keep fixes small.
- After a change, update the handover file it affects.

## How Blaise wants things
- No em dashes or en dashes anywhere. Short, clear sentences.
- Minimal UI with little explanatory text. Use proper finance terms.
- Light theme by default.
- Users must be able to edit, delete and replace their own data.
- Verify facts. Do not default to agreeing.
- Ask decisions as multiple choice questions.
