# Scheduling: what is verified and the proposed timetable (26 Dec 2026)

**Verified from Vercel's documentation (read 26 Dec):** on Pro, cron jobs can run once per minute with per-minute precision (Hobby: once a day, hour-level precision); 100 cron jobs per project; each run counts as a function invocation; cron times are UTC. The repository has one cron, `/api/cron/agents` at `0 6 * * *` (daily 06:00 UTC), protected by `CRON_SECRET`, which enqueues any agent schedule that is due and works the job queue (idempotent per slot, a missed wake-up runs late and never twice). The `ai_schedules` table is empty, so **nothing runs today.** Vercel is also migrating Cron Jobs to "Schedules" (with time zones); not needed yet.
**Change prepared (ships with the next deployment):** the cron becomes hourly (`0 * * * *`) so weekly and daily slots fire within the hour they are set (about 24 tiny invocations a day, within Pro). Schedules are set in UTC; UK time is UTC in winter and UTC+1 in summer, so "7am UK" is `07` UTC until 28 March 2027 and `06` UTC after.
**Timetable that existing handlers can really run** (set in `/admin/insights`, each needs the agent to be active; model agents also respect the £1 a day and £8 a month caps):
| Slot (UTC, winter) | Agent and workflow | Engine and cost |
|---|---|---|
| Sunday 07:00 `weekly@0@7` | insights: weekly executive report with top five actions | rules, £0 |
| Sunday 08:00 `weekly@0@8` | content: next week's content plan (batch of ideas for approval) | model, about 1p |
| Monday 07:00 `weekly@1@7` | ramadan: readiness report | rules, £0 |
| Wednesday 07:00 `weekly@3@7` | creators: creator shortlist for review | model, within cap |
| Friday 07:00 `weekly@5@7` | affiliate: partner monitor (commission, margin, refunds) | rules, £0 |
| Daily 07:00 `daily@7` | social: publishing queue (due and overdue; posts nothing) | rules, £0 |
**Not operational because no handler exists** (documented, not claimed): the daily operational review, supplier intelligence run, pricing and inventory analysis, website performance review, retention opportunities, financial report, competitor intelligence, pipeline review. These are specified in the audit as the next implementation items; each should reuse the rules-first pattern (a pure function over counts the database already holds) and add a model step only where judgement is needed.
**Controls kept:** run history and cost are in `ai_runs`; every output is a proposal in the approval queue; no schedule sends email, posts, buys or pays. The owner-only weekly report email goes through Resend to your own address only if you enable it.
