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
