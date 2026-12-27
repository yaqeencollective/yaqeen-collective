# The Yaqeen AI workforce, organised by commercial outcome (27 Dec 2026)
Principle: agents research and prepare on their own; anything external (messages, posts, spend, customer data, database changes) waits for your approval. 15 agents stay (no new ones). Costs are estimates (model agents ~1p a run, capped: £8/month, £1/day). Nothing is scheduled yet; the cron wake-up runs only at 05:00-10:00 and 16:00 UTC (7 times a day, matching the proposed slots) and does nothing unless an enabled schedule is due, and a rules workflow costs £0.
Autonomous (no approval, no external effect): research, scoring, reports, drafts saved as proposals. Approval needed: send/post/spend/publish/modify live data/touch customer data.

| Outcome | Agent: workflow | Data | Deliverable | Schedule (UTC) | Depends on | KPI | Cost | Approval |
|---|---|---|---|---|---|---|---|---|
| **B2B pipeline** | wholesale: prospect_list (model) | web research, CRM | 5 qualified prospects with evidence and a personalised draft | weekly Tue 06 | Anthropic key (set in Prod), CRM tables (live) | qualified prospects/week; replies | ~1p/run | every send |
| | wholesale: crm_followups (rules) | crm_organisations | who is waiting or overdue | daily 07 | live | follow-ups actioned within 2 days | £0 | none to read; drafts approved |
| **Partnerships** | creators: creator_shortlist (model) | public creator info | shortlist with fit and evidence | weekly Wed 10 | key; migration 022 for saving to the creator CRM (not applied) | creators contacted; accepted | ~1p | outreach |
| | affiliate: partner_monitor (rules) | commission data | owed vs earned | weekly Mon 09 | migration 022 | contribution profit per partner | £0 | payouts |
| **Content and conversion** | content: weekly_content_plan (model) | catalogue, waiting list | day plan, videos, carousels as proposals | weekly Sun 16 | key; duplicate guard built | posts approved; registrations by source | ~1p | publishing |
| | social: publishing_queue (rules) | content calendar | what is due | daily 08 | migration 022 | on-time posts | £0 | posting |
| **Sourcing and demand** | supplier: supplier_watch (rules) | suppliers, quotes | gaps; drafts waiting | daily 07 | live | quotes obtained; landed cost | £0 | enquiries |
| | supplier: quote_comparison (model) | recorded quotes | ranked landed-cost comparison | on demand | real quotes recorded | cost per unit saved | ~1p | orders |
| | insights: waitlist_demand (rules) | waitlist (after 029) | demand by colour/size/source; order plan | daily 06 | migration 029 | registrations; units recommended | £0 | orders |
| **Inventory and profit** | operations: purchasing_plan (rules) | stock, waitlist | low stock; restock list within £300 | weekly Mon 08 | live | stock-outs avoided | £0 | each order |
| | finance: profit_snapshot (rules) | orders | revenue, refunds; margin once costs exist | weekly Mon 08 | product costs | margin % | £0 | none |
| **Website and retention** | operations: site_health (rules) | own public pages | pages up/slow; failed runs | daily 05 | live | downtime caught | £0 | none |
| | seo: seo_opportunities (model) | pages, search terms | fixes ranked by impact | weekly Thu 09 | key | fixes shipped | ~1p | changes |
| | retention: retention_plan, reviews: review_summary, support: draft_reply (model) | customers, reviews, messages | campaigns and replies as drafts | monthly / on demand | needs customers first | repeat rate | ~1p | every send |
| **Ramadan 2027** | ramadan: readiness (rules) | catalogue, stock, calendar | what can be featured; deadlines | weekly Mon 09 | migration 022 for dates | products ready on time | £0 | public messages |
| **Founder** | insights: weekly_report (rules) + founder: founder_briefing (model) | all reports | one-page decisions each Monday | weekly Mon 07 / Mon 10 | key | decisions made per week | ~1p | none |

## Activation order (each step needs your word; I will not schedule anything unprompted)
1. Free internal rules: site_health, crm_followups, supplier_watch, purchasing_plan, profit_snapshot, weekly_report (no key, no spend).
2. waitlist_demand after migration 029.
3. Model agents (prospect_list, creator_shortlist, content plan, SEO, founder briefing), about 5 to 8p a week in total, once you confirm.
4. 022-dependent agents (social, affiliate, ramadan) only if/when you approve migration 022.
## Founder Dashboard
Exists today: Overview, Orders, Finance, Growth, Agents, Insights, Outreach (approve drafts), Winter Drop, Audience, Stock. Gap I will build next: one "Today" screen that lists (1) approvals waiting grouped by outcome with my recommendation, (2) this week's opportunities from the reports above, (3) revenue and registrations. Until then Admin > Agents and Admin > Outreach are the working screens.
## Reviewing the 22 approvals
See `docs/APPROVALS_REVIEW_2026-12-26.md` (1 approve, about 14 reject as duplicates, the rest kept as ideas).

## Built 27 Dec 2026 (on the branch; deploy needs founder approval)
- **B2B prospecting** (`wholesale:prospect_list`, `src/lib/agents/prospect-discovery.ts`): reads PUBLIC pages the founder saved (`site_content` key `config.research_seeds`, field `b2b`) with a polite fetcher (robots.txt, no private addresses). The model only reads those pages. Every organisation, fact and contact is verified in code (own link on the page, verbatim quotes, e-mail printed on the organisation's own site) before saving into the existing CRM (organisations, evidence, contacts). Qualified organisations with a published address get a template draft through the existing outreach gate into the approvals queue. Two model calls per run, tier Haiku, duplicates skipped by domain and name, cost and sources recorded on the run. Tested on real PostgreSQL with mocked pages and model (3 tests).
- **Founder briefing** (`founder:founder_briefing`, rules, £0): ranked decisions from orders, replies, drafts, approvals, waiting list and stock.
- **Quote comparison** (`supplier:quote_comparison`, rules, £0): ranks RECORDED quotes by landed cost; with no quotes it says so and asks you to send enquiries. Never mixes estimates with quotes.
- Spend control: every model call goes through `generate()`: £8/month, £1/day, £4 Anthropic, per-agent caps, per-run caps, emergency pause. A blocked or failed run is recorded and surfaces in Today.
- Not built (needs founder input or migration 022): creator discovery seeds and saving (migration 022 not applied); supplier web discovery; SEO workflow.
