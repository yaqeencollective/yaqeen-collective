# Recommended activation schedule for the 15 agents (26 Dec 2026). Nothing is scheduled or switched on.
Cron: Vercel Pro hourly wake-up (already in `vercel.json` on the branch, deploys with the Winter update). Times UTC. Caps unchanged (Anthropic £8/month, £1/day, £4 provider; per-agent caps). All proposals need your approval; nothing sends.
| Agent | Workflow | Engine / cost | Schedule | Ready? | Contribution to measure |
|---|---|---|---|---|---|
| insights | weekly_report | rules, £0 | weekly@1@7 | active, tested | Report read; decisions taken |
| insights | waitlist_demand (new) | rules, £0 | daily@6 | tested on fake data; live data after 029 | Registrations by colour/size/source; recommended units |
| wholesale | crm_followups (new) | rules, £0 | daily@7 | tested; live query validated (6 due) | Replies actioned; meetings booked |
| wholesale | prospect_list | model, about 1p | weekly@2@6 | needs ANTHROPIC key (not mine to read) | Qualified prospects added |
| supplier | supplier_watch (new) | rules, £0 | daily@7 | tested | Quotes obtained; best landed cost |
| operations | site_health (new) | rules, £0 (8 fetches) | daily@5 | tested with stub fetch | Downtime caught |
| operations | purchasing_plan (new) | rules, £0 | weekly@1@8 | tested | Orders approved within the £300 ceiling |
| finance | profit_snapshot (new) | rules, £0 | weekly@1@8 | tested | Margin once costs recorded |
| content | weekly_content_plan | model, about 1p | weekly@0@16 | works; duplicate guard added | Posts approved and published |
| social | publishing_queue | rules, £0 | daily@8 | needs migration 022 | Posts published on time |
| creators | creator_shortlist | model, about 1p | weekly@3@10 | needs key | Creators contacted with approval |
| affiliate | partner_monitor | rules, £0 | weekly@1@9 | needs 022 | Commission owed vs earned |
| ramadan | readiness | rules, £0 | weekly@1@9 | needs 022 for dates | Products ready before Ramadan |
| seo | seo_opportunities | model | weekly@4@9 | needs key | Fixes shipped |
| founder | founder_briefing | model | weekly@1@9 | needs key | One-page decisions |
| retention, reviews, support | retention_plan, review_summary, draft_reply | model | monthly/on demand | need customers and reviews first | Repeat rate, review count |
Total expected model cost when all model agents run: roughly £0.10 to £0.40 a week, within the £8/month cap.
Activation order I recommend: the six free rules workflows first (after 029 for waitlist_demand), then model agents once you confirm the Anthropic key is set in Vercel.

## Finding (27 Dec): scheduling the new workflows needs migration 030
`ai_schedules` has no `workflow` column, so a schedule can only run an agent's FIRST workflow. The six new rules workflows are not first, so they cannot be scheduled until migration 030 (`supabase/migrations/030_schedule_workflow.sql`, one nullable column plus a unique index, additive, rollback written) is applied. Not applied: needs your approval. After it, I add the schedules above as `ai_schedules` rows (enabled only on your word). The Today screen on the Admin overview already shows their results through the existing approvals queue and run log.

## ACTIVATED 27 Dec 2026 (founder approved; migration 030 applied)
Operations and Finance agents set to active (no model workflow scheduled for them). Seven enabled schedules, all rules-only, £0, nothing sent except the owner-only weekly report: site_health daily@5, waitlist_demand daily@6, crm_followups daily@7, supplier_watch daily@7, purchasing_plan weekly Mon@8, profit_snapshot weekly Mon@8, weekly_report weekly Mon@7. First runs happen at the next cron wake-up (16:00 UTC) because their latest slot has already passed. Disable any row in Admin > Agents, Scheduled work. Model workflows are NOT scheduled yet.
