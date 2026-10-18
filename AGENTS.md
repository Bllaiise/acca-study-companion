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
