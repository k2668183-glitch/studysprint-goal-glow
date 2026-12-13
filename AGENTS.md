<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## StudySprint
- All data lives in browser localStorage (keys studysprint.*); no backend or sign-in, per the user's brief.
- Study rules (validation, weakest subject, alerts) live in src/lib/study.ts with tests in src/test/study.test.ts; keep UI free of rule logic.
- Use subjectStrength for confidence-first ranking and card states; weakestSubject delegates to it so high-confidence subjects cannot be returned as weak on another path.
- Keep tab panels mounted under one StudyApp state owner so timers, drafts, edits, and localStorage stay synchronized across views.
- Keep the short-session confidence confirmation predicate in study.ts and its accessible dialog in ConfidenceConfirmation; confirm valid submissions before saving so ratings remain user-controlled.
- Validate numeric text and persisted records with shared Zod-backed study helpers, and canonicalize subject identity before aggregation so every entry path shares limits and charts cannot split casing variants.
- Own optional exam state with the other persisted planner state and render its editor separately; this keeps reset and storage synchronized without mixing countdown rules into presentation.
- Keep progress charts in a mounted StudyProgress panel, with shared subject-keyed color tokens and chart rows in study-chart.ts; this preserves subject identity when totals, dates, or sort order change.
- Keep goal-crossing detection and persisted milestone IDs in src/lib/milestones.ts with tests; StudyApp queues their presentation and FocusTimer emits completed countdowns, so refreshes cannot retrigger achievements.

- Route new session writes through saveSession in study.ts; merge only nonempty matching topics and keep per-session and daily limits valid so stored rows always restore safely.
- Treat initial timer handoffs as immutable subject/minute values until discarded and enforce them on submission; clear and ignore handoffs when editing saved sessions so all fields remain editable.
- Use shared GoalControls and DeleteConfirmation for goal state transitions and destructive actions; keep nullable goals in StudyApp so removal persists and alerts remain visible.
