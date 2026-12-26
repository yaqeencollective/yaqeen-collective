# Operating audit: agents, integrations and workstreams (26 Dec 2026)

Verified against the live database (counts taken 25 to 26 Dec), the Production deployment (`813c993`, READY), the repository and the browser audit of 19 pages at desktop and mobile. "Operational" means observed working on the Production deployment; "built, off" means tested in code but switched off or not applied.

## What is genuinely running in Production
- Public storefront as a catalogue (home, shop, collections, product pages, search, cart, policies, partnerships, community): 19 of 19 pages 200, 0 accessibility violations (axe A and AA), no overflow, titles, descriptions, canonicals, JSON-LD present. One known low-impact defect: React hydration error #418 on the mobile home page first load (recovers; cause not found).
- Checkout, customer-data forms and international delivery: all closed or off by design (the customer-data switch is unset; no live Stripe key; no destination enabled).
- Founder dashboard (sign-in verified), CRM, approvals, Gmail integration (connected; read and draft only; automatic sending does not exist in code), Resend (owner and transactional only), Supabase (migrations to 028 applied).
- AI: global cap £8 a month, £1 a day, Anthropic £4. Five runs ever (content plan 3, one failed; weekly insights 2), about 3p. No schedule is set (`ai_schedules` is empty), so **nothing runs automatically**. Approval queue: 35 items, of which 22 are waiting (17 social posts and 2 content items proposed by the Content agent, 1 supplier email draft, 2 insights reports).

## The 15 agents (reused, none duplicated)
| Agent | Function | Exists | Production state | Needs founder | Next deliverable |
|---|---|---|---|---|---|
| insights (rules, £0) | Chief of Staff | weekly report + new commercial section (this week) | active, unscheduled, one weekly owner email if scheduled | One click to schedule Monday 7am (owner-only email) | First scheduled executive report |
| founder (model) | Chief of Staff | briefing workflow | paused | Activate and fund within cap | Optional AI summary on top of the rules report (not needed) |
| wholesale (model) | Sales and Outreach | CRM, drafts, gate, Gmail draft release, landing links | active, 0 model runs; 1 test draft completed | OK for third-party addresses | First 4 evidence-based drafts (written, awaiting your OK) |
| creators (model) | Partnerships | discovery rules, shortlist workflow | paused | Activate | 15-partner list (document this week) |
| affiliate (rules) | Partnerships | terms, ledger, codes, commission calc | paused, 0 creators in the system | Approve terms | Proposal pack per partner |
| social (rules) | Creative Studio | publishing queue (posts nothing) | paused | Activate | Queue the approved posts |
| content (model) | Creative Studio | weekly plan, carousel and reel tools, 11 plan rows, 22 posts approved or waiting | active, 3 runs | Clear 17 waiting posts | Ramadan calendar and 3 scripts (document this week) |
| supplier (model) | Sourcing and Research | compare quotes, landed cost, enquiry drafts | active, 0 runs, 5 suppliers recorded, 0 quotes | Written quotes; OK to write supplier records | Comparison doc (this week) |
| finance (model) | Finance | profit, expenses, VAT monitor, ledger | paused; 0 expenses, 0 product costs | Enter costs and expenses | Profitability overview once costs exist |
| operations (model) | Inventory and Operations | stock count, low stock, reorder logic | paused; stock uncounted (postponed by you) | Counts and weights | Restock rules and fulfilment checklist (document) |
| ramadan (rules) | Chief of Staff, Inventory | readiness report | paused | Activate | Weekly readiness line |
| seo (model) | Growth Intelligence | sitemap, feed, structured data present | paused | Search Console access | Not before launch |
| retention (model) | Community and Retention | design only | paused; 0 subscribers | Privacy first | After consent exists |
| reviews (model) | Community and Retention | 31 imported reviews held pending; request sender not built | paused | Decide publication | Review collection only after orders exist |
| support (model) | Community and Retention | draft replies | paused | Activate | After launch |
Not an agent but a feature: **Winter Drop waitlist** (built this session, off), configurable gift boxes (built, off), international shipping (built, off), pilot film (preview).

## Integrations
Stripe: sandbox only; you have accessed the live account; live key, live webhook secret and a verified order are outstanding. Supabase: operational. Vercel Pro: operational (domain live). Resend: operational for owner mail; customer mail unused. Gmail: connected, drafts only. Shopify: removed (do not reconnect). Instagram and TikTok: **no connection**, so no performance data exists. Higgsfield: read-only connector; paid generation off. Google Search Console and Merchant Center: not connected.

## Gaps and risks, ranked
1. No revenue path is open: stock uncounted, live Stripe unfinished, legal pages unapproved. Ramadan is about 6 weeks away.
2. No supplier has quoted in writing (5 recorded, 0 quotes). Djellabas, kit samples and gift-box components all wait on this.
3. 22 approvals waiting with the founder.
4. Nothing scheduled: the executive report needs a schedule row.
5. Product costs and expenses are empty, so profit cannot be reported.
6. A brand-name collision to watch: "Yaqeen Institute" (a separate research institution) is a different organisation; partnership and content copy must never imply a connection.

## Where each function stands
Chief of Staff (insights, founder, ramadan; weekly report with the top five actions: built and tested; scheduling pending). Sales and Outreach (CRM 11 real organisations plus 1 TEST, 5 drafts of which 1 completed test). Partnerships (creators table empty; programme designed in `docs/COMMERCIAL_PLAN_RAMADAN_2027.md` and `docs/PIPELINE_AND_PARTNERS.md`). Creative Studio (house style, pilot film, calendar and scripts this week). Sourcing and Research (`docs/SOURCING_COMPARISON.md`). Finance (`docs/PROFIT_AND_INVENTORY.md`). Inventory and Operations (same). Growth Intelligence (no data sources connected; the weekly review reports "unavailable" honestly). Website and Commerce (audited; Winter Drop, international shipping and gift boxes built and off). Community and Retention (waitlist system built; reviews and retention waiting on consent). Quality and Compliance (`docs/RELEASE_CHECKLIST.md`).

## Update 26 Dec 2026 (late): per-agent facts, approvals reconciled, classification
Facts read from the database: five runs ever. Insights succeeded 19 Dec 15:09 and 15:24 (cost 0p, rules). Content: failed 19 Dec 15:09 (model reply not valid JSON, 1p), succeeded 15:23 and 15:24 (1p each; the second is a duplicate of the first). No other agent has ever run. `ai_schedules` is empty. Estimated model spend to date about 3p.
| # | Agent | Can it execute today? | Integrations available | Missing | Schedule | Last success | Cost per run | Output verified? | Outstanding |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Executive and operations (insights + founder + ramadan) | Insights: yes (rules). Founder and Ramadan: built, paused | orders, reviews, messages, stock, CRM, approvals | A schedule; owner email decision | none | 19 Dec | 0p | Report and new commercial section tested (unit), not yet run live | Schedule Sunday 07:00 UTC |
| 2 | B2B sales and prospecting (wholesale) | Drafts: yes. Discovery by model: never run | CRM, evidence, gate | Web research is done by me on request, not scheduled | none | never | cap 30p/day | CRM facts hand-verified | Weekly prospecting run |
| 3 | Personalised outreach (same agent plus Gmail module) | Drafts and Gmail draft release: yes, verified live with a TEST contact | Gmail (read, compose), CRM, approvals | none for drafting; sending intentionally absent | none | 21 Dec (test) | 0p | Verified live | Four drafts await address OK |
| 4 | Creators and affiliates (creators + affiliate) | Built; zero creators in the system | affiliate ledger, codes, attribution | Creator records; terms approval | none | never | 0p | Unit tested | 15-partner list to load after evidence |
| 5 | Wholesale and institutional sales | Quote logic via CRM and gate; no price list | CRM | Real landed costs and price tiers | none | never | n/a | n/a | Needs supplier quotes |
| 6 | Supplier intelligence (supplier) | Active; compare and draft workflows built; never run | `suppliers`, `supplier_quotes` (empty), landed-cost maths | Quotes; founder-named suppliers not recorded (write declined) | none | never | cap 30p/day | Maths unit tested | Quotes |
| 7 | Product development | Product pipeline screen (statuses, costs, weights) operational | readiness data | Costs and samples | none | n/a | 0p | Browser tested | Samples |
| 8 | Finance | Built, paused; no costs or expenses to compute | orders, expenses, VAT monitor | Data | none | never | cap 0 | Unit tested | Enter costs |
| 9 | Inventory and fulfilment (operations) | Built, paused; stock uncounted | stock, orders, incoming stock | Counts (postponed by founder) | none | never | cap 0 | Unit and local browser tested | After counts |
| 10 | Creative Studio (content + video) | Content plans: ran 3 times. Video: pilot and Remotion proof only | catalogue, content library, carousel and video scripts | Narration, footage, approval UI for video files | none | 19 Dec | about 1p | Plan quality reviewed; video unverified for narration | See `docs/CREATIVE_STUDIO.md` |
| 11 | Social and marketing (social) | Built (queue report; posts nothing); no accounts connected | content plan | Instagram, TikTok connections for metrics | none | never | 0p | Unit tested | Connections |
| 12 | Market and competitor intelligence | **Does not exist as an agent** | web research on request | A handler | none | n/a | n/a | n/a | Specify as a rules-plus-model workflow |
| 13 | Community, gifting and events | Partly: events tracked in CRM and commercial calendar; giveaway Phase 1E not built | CRM | Giveaway build after privacy | none | n/a | n/a | n/a | Waits on privacy |
| 14 | Website and conversion | No agent; browser audit scripts exist and ran | Playwright, axe | Scheduled audit handler | none | 26 Dec (manual) | 0p | 19 pages verified | Hydration error open |
| 15 | Security, quality and compliance | No agent; checks run manually (advisor, npm audit, route scan) | Supabase advisor, npm | A weekly rules check | none | 26 Dec (manual) | 0p | Findings in the release checklist | Automate |
**Registered in the database (15 agents):** affiliate, content, creators, finance, founder, insights, operations, ramadan, retention, reviews, seo, social, supplier, support, wholesale. The founder's list of 15 maps onto these plus three that have no agent yet (market intelligence, website, security); per the instruction they are NOT added as duplicates: each becomes a workflow under an existing agent (operations for security checks, seo for website and competitor intelligence) when built.

## The 22 outstanding approvals, reconciled (recommended answers)
- 2 insights reports (19 Dec) and 17 content items (7 posts, 3 video and 3 carousel concepts and 1 B2B concept, twice): the content set was generated twice (15:23 and 15:24), so **10 are exact duplicates**, and several promote products that are hidden or uncounted (the djellaba, the portable mat). **Recommend: reject all 19 as stale or duplicate**; the Ramadan calendar and the Winter Collection replace them.
- 1 Darussalam supplier enquiry draft (high risk: mentions payment): **recommend: approve** if you are happy with the wording, then create the Gmail draft and send it yourself.
- Founder action: rejecting needs your click in the approvals list; I have not touched them.

## Task classification (all statuses, no agent counted operational without a verified run)
Completed and verified: Gmail draft integration; sign-in; catalogue site (19 pages); international shipping engine (tests, not enabled); Stripe test-mode order and refund; weekly insights run. Implemented but not deployed: Winter Collection waitlist, launch settings, audience segments, executive report commercial section, hourly cron, pilot tooling. Deployed but not operational: gift boxes, international delivery, customer-data forms (off by design), agents that are paused. In progress: B2B pipeline, supplier quotes, Ramadan content. Blocked by an external dependency: live Stripe (key, webhook), stock counts, supplier replies, Royal Mail page access from this environment. Waiting for founder input: see `docs/FOUNDER_TODO.md`. Future commercial opportunity: Libas as Saliheen collaboration, women's gifting, podcast sponsorship, wholesale.
