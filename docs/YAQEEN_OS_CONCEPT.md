# Yaqeen OS: future concept (preserved, not started)

Written 9 Dec 2026. **No dashboard redesign is authorised.** This preserves the idea for later; build only after the founder supplies the dedicated implementation prompt. The existing founder workspace stays as it is and is the base: Overview, Orders, Products, Inventory, Media, Content library, Finance, Growth, Insights and Agents, People, Settings, VAT, Launch.

## Principle
A clean, fast, plain default dashboard. An optional immersive layer on top. The immersive layer is a different view of the **same data**, never a different truth, and it is switched off by default.

## What the command centre would unify (each from data that already exists or is planned)
| Panel | Source today | State |
|---|---|---|
| Agent activity and status | `ai_agents`, job queue, runs, `deriveState` | built (Insights and Agents pages) |
| Live jobs and status | durable job queue (`queue.ts`) | built; scheduler not running until `CRON_SECRET` and a production deployment exist |
| Agent spend and usage | `controls.ts`, usage rows, value-for-money tracking | built; no real spend yet |
| Business performance, revenue, profit | Insights and Finance screens | built |
| Content pipeline | content plan, content library, Content Agent output | built; no real model run yet |
| Creator and affiliate opportunities | creators table, attribution | built; discovery needs a data source |
| Social intelligence | none | not built; needs authorised Instagram and TikTok integrations |
| Wholesale and supplier intelligence | wholesale enquiries; supplier agent registered | partly; no data source yet |
| Founder approvals | approval centre (hash-bound) | built |
| Daily priorities | Weekly insights and Founder agent output | built as a weekly report, not daily |
| Skill quick-run | skills are developer-side today | not built; see below |
| Search across approved knowledge | `docs/INDEX.md` is for code only | not built; needs a defined "approved knowledge" set |
| Workflow history | job runs and audit log | built; no unified view |

## Optional intelligence core (visual)
- Drives **only** from real state rows: `idle` (no run in progress), `working` (a job with status running and a heartbeat inside its lease), `completed` (last run finished and is within the last N minutes, then returns to idle), `paused` (agent paused or emergency stop), `error` (last run failed or lease expired).
- Hard rules: it cannot be animated by anything except a state read from the database; it shows the agent name and the timestamp of the last real event on focus; with no running job it must look idle; it never shows a "thinking" animation while waiting for the founder; a stale heartbeat degrades to `error`, never to `working`.
- Verification: a test that feeds each state and asserts the rendered state, a test with no runs asserting idle, and a test with a dead lease asserting error. Reduced-motion version is static with text.
- Performance: one canvas or CSS element, paused when the tab is hidden, lazy-loaded, never in the default route bundle.
- Skills to invoke when building: dashboard-design (six states per screen, honest tiles), creative-engineering (motion spec, gates), motion-spec-verify, security-code-audit for any new endpoint.

## Skill quick-run (future)
A list of approved skills with a button that prepares a run request; it goes through the job queue and approval centre like any agent action. No skill runs with write access to live data. Needs the skill lifecycle in `docs/SKILL_BACKBONE_YAQEEN.md` first.

## Voice (future, optional)
Only if it is shown to be useful: it would add a speech provider cost, send audio to a third party, and raise privacy questions. Conditions before any build: founder approval, a privacy review, a cost cap, push-to-talk only, no always-listening, no actions taken by voice without the normal approval step, and a measured benefit over typing. Default: not built.

## Not now
No redesign, no new agents (the 15 in the registry cover the domains), no new dependencies, no purchases. Next trigger: the founder's dedicated implementation prompt, after the first genuine AI workflow is verified.
