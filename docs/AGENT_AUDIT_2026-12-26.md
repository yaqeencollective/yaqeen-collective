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
