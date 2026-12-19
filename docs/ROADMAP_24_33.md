# Roadmap, Steps 24 to 33: what exists, what does not, and what is next

Written 7 Dec 2026. **Read this before continuing any growth work.** It separates three things that are easy to confuse:

- **Dashboard**: a screen a person uses. Looks finished; may or may not be wired to anything.
- **Backend**: working, tested code and database tables behind it.
- **Operational automation**: something that runs by itself and produces a result without a person clicking. **Status 8 Dec 2026:** one rules agent (weekly insights) is built and verified up to the database schema; no model call, post, outreach or payout has ever run, and no scheduled run has been observed yet.

Verification levels: unit = pure code tests; pg = real local PostgreSQL; fixture = local browser against fake data; live = the real Supabase/Stripe/Vercel account.

## Steps 24 and 25: intelligence, finance, AI management

| Requirement | Dashboard | Backend | Operational | Verified | Gap / next |
|---|---|---|---|---|---|
| Financial intelligence, profitability | `/admin/insights` revenue, months, channels, profit panel | `lib/insights.ts`, `/api/admin/insights`; margin reads `launch_items` costs | no | unit, fixture | **Profit shows "cannot be shown" until product costs are entered** (`launch_items`). No cost data exists, so no margin is claimed |
| Historical analytics | Shopify baseline shown if present | reads `historical_orders` | no | unit, fixture | **`historical_orders` is empty (0 rows) in the live database.** Loading the Shopify archive is `scripts/shopify-import.mjs` (dry run first, needs approval) |
| Live analytics | revenue from paid `orders` | yes | no | fixture | no orders yet; visitor analytics are OFF (`NEXT_PUBLIC_ANALYTICS`, consent-gated) |
| Marketing attribution | creator revenue on `/admin/growth` | referral link, capture, checkout metadata, webhook credit into `attribution_touches` (see below) | credits happen automatically when a paid order arrives | unit (webhook with in-memory db) | not run end to end against live Stripe. **UTM/source attribution for ordinary visits is not built** |
| Business expenses | none | none | no | n/a | **Not built.** Needs a small `expenses` table + screen (category, date, amount, supplier, receipt link) feeding profit. Next, additive migration 016 |
| VAT monitoring | `/admin/vat` | `lib/vat-monitor.ts`, `sales_ledger`, migration 009 | warns only | unit, pg, fixture | exists since Step 22; not VAT-registered (do not add VAT wording) |
| AI agent management | agents table on `/admin/insights`: engine (rules or model), On/Off, schedule, last run, Run now | `ai_agents` (migration 014, live); `lib/agents/runner.ts` (`AGENT_ENGINES`) | **one agent is operational: "Weekly insights" (rules, no model, £0)**. The other four are labelled "Needs an AI model" and refuse to run | unit, pg, fixture browser; **not yet run against the live database** | content, creators, wholesale, ramadan agents need a model provider and a spend cap (founder decision) |
| Automation scheduling | "Run every Monday" toggle per rules agent; honest notice until `CRON_SECRET` is set | `ai_schedules`, `lib/agents/schedule.ts` (`daily@H`, `weekly@D@H`, UTC), `vercel.json` daily cron 06:00 UTC to `/api/cron/agents` (Bearer `CRON_SECRET`, closed without it), `runDue` (once per slot, catches up if missed) | **operational once `CRON_SECRET` is added in Vercel** (Hobby allows one run a day, which is enough) | unit, pg | add `CRON_SECRET`; Pro not needed for this |
| Founder approvals | queue with Approve/Reject; reports show "Mark read" with their to-do list | `ai_approvals`, one-way transitions by trigger | the weekly agent files a `report` each run | pg, fixture | first model agent that proposes (content drafts) |
| Spending controls | monthly limit field, spend vs cap | `ai_budget`, `ai_usage` with trigger-enforced caps (cap 0 refuses all spend) | enforced by the database | pg (mutation-checked), fixture | wire real token costs when a model is connected |

## Steps 26 and 27: content, creators, affiliates, Ramadan

| Requirement | Dashboard | Backend | Operational | Verified | Gap / next |
|---|---|---|---|---|---|
| AI-generated videos and carousels | none | none | no | n/a | **Not built.** Needs a decision: a model/video vendor costs money per asset. Zero-cost alternative to build first: carousels rendered from real product photography and real product facts, no generative imagery |
| Instagram and TikTok content | none | `content_plan` rows (channel instagram/tiktok) | no | pg (migration 015, not applied live) | drafts only |
| Product education, verified Islamic reminders | none | none | no | n/a | **Not built, deliberately.** Religious content must be sourced and approved by the founder (CLAUDE.md). Needs a `reminders` list with source citation and an approver before any use |
| Content scheduling and publishing | `/admin/growth` plan list (done/overdue) | `content_plan` + `/api/admin/growth` | **no publishing** | unit, fixture | posting needs Meta Graph / TikTok Content Posting API app approval; until then the plan is a checklist the founder acts on |
| Creator discovery and qualification | creators table, status pipeline | `creators` (015) | no discovery | unit, fixture | discovery needs a data source (manual research for now). Qualification checklist is in `docs/GROWTH_PLAYBOOK.md` |
| Personalised outreach | none | none | no | n/a | drafts in the playbook for approval; an agent that drafts per creator comes after a model is connected |
| Private gifting links | `/admin/launch` + `/gift/[token]` | atomic single-use claim, token hash only (migration 004) | no | unit, pg, fixture | exists; linking a gift to a creator record is written (migration 021 plus `--creator <code>` on `scripts/create-gift-invite.mjs`, tested on real PostgreSQL) but **migration 021 is not applied to the live project and the admin screens do not show the link yet** |
| Affiliate codes and commissions | creators table: link, orders, revenue, commission due | creator `code`, `commission_bps`; `lib/referral.ts` | credit is automatic; **payment is manual** | unit | no Stripe discount code per creator (a referral link credits, it does not discount). No payout runs, by design |
| Revenue attribution | Orders / Revenue / Commission due per creator | `creditCreator` in `lib/stripe-events.ts`, `creatorPerformance` | automatic on paid orders | unit | see Step 25 attribution |
| Ramadan campaign preparation | plan to Ramadan list, `/admin/launch`, `/ramadan`, waitlist | `content_plan` seeded with 11 checkpoints (015) | no | pg | dates: Ramadan expected 8 Feb 2027, Eid 9 or 10 March (moon sighting) |

**All Growth screens depend on migration 015, which is not applied to the live database yet.** Until it is, `/admin/growth` shows "tables are not set up", not fake data.

## Status 11 Dec 2026 (Part 2A, Steps 26 and 27: foundations built, not live)
Full detail and verification levels: `docs/ACQUISITION_ENGINE.md`, `docs/SOCIAL_INTEGRATIONS.md`, `docs/CREATOR_RESEARCH.md`. Summary against the table above:
- **Carousels and video:** a real PNG carousel renderer (Inter, seven templates, Instagram and TikTok sizes, ZIP) and an ffmpeg 9:16 motion-slideshow video script now exist as local tools, inspected visually. The video is a slideshow, not cinematic. No generative imagery; paid generation stays £0.
- **Content calendar:** migration 022 plus `/admin/acquisition` (stages, versions, approvals, batch approval, religious-content gate, export pack, manual-post record). Nothing can be marked scheduled or published without a platform confirmation or the founder's own record.
- **Creators:** 15-stage CRM, evidence rules (two read sources, unavailable stays unavailable), outreach checker and founder approval. **No prospect has been added**: the sites could not be opened from this environment, so `docs/CREATOR_RESEARCH.md` lists unverified leads only. Hifdh Club is entered as a founder-provided relationship with a simple proposal and nothing promised.
- **Affiliates:** approved terms, commission ledger (goods only, one per order, refunds and cancellations, self-referral refusal, owed-back after refunds), manual payment record, content-rights record, gifting budget and proposals (unconditional, founder limits, costs never assumed). Gifting-led landing page: data model only, off.
- **Still blocked on the founder:** applying migration 022 (and 021) to the live database; the Anthropic key (no genuine model run has happened, so the Content Agent has produced nothing); Instagram and TikTok developer apps; allowing the research hosts if verified platform and creator facts are wanted.
- **Second pass, 12 Dec 2026:** agent output into the calendar and per-section regenerate, in-dashboard carousel studio, rules-only Social/Affiliate/Ramadan agents, Creator Discovery Agent (verified-evidence workflow), performance entry, marketing profit, content rights (migration 023). Still blocked: 022 and 023 not applied live, no Anthropic key, no platform apps. See `docs/ACQUISITION_ENGINE.md` ("Added 12 Dec 2026") and `docs/PART_2A_FOUNDER_CHECKLIST.md`.
- **Later parts preserved:** Part 2B (Steps 28 to 29), Part 3A (30 to 31), Part 3B (32 to 33) are unchanged and not started.

## The three-part master plan (supplied by the founder 8 Dec 2026, preserved verbatim in substance)

Business objective: a profitable, premium, highly automated Deen-driven British Muslim lifestyle business that needs minimal routine founder involvement (the founder works full-time). The aim is **genuinely operational** agents that generate revenue, cut cost, find opportunities and save time. No decorative dashboards, simulated activity, or generic recommendations. Manage the whole business from one founder dashboard.

### PART 1: Steps 24 to 25. Business intelligence and AI infrastructure (authorised, built; see `PROGRESS.md` Part 5)
Financial intelligence, product profitability, business expenses, cash flow, marketing attribution, VAT turnover monitoring, AI model integration, agent registry, automation scheduling, approval centre, spending controls, operational monitoring.

### PART 2: Steps 26 to 29. AI marketing and revenue generation (NOT authorised yet; detailed brief to come)
AI-generated videos and carousels; Instagram and TikTok content; social publishing; verified Islamic content; creator discovery; personalised influencer outreach; private gifting links; affiliate marketing; Ramadan campaigns; SEO; Google Search Console; Google Merchant Center; independent customer reviews; post-delivery review requests; customer retention; email marketing; repeat-purchase campaigns. **Google Reviews integration is deferred until further notice.**

### PART 3: Steps 30 to 33. Autonomous business operations (NOT authorised yet)
B2B sales prospecting; wholesale CRM; personalised commercial outreach; supplier discovery; quotation comparisons; landed cost analysis; product opportunity research; sample management; inventory intelligence; customer support; financial monitoring; founder intelligence; connected agent workflows; scheduled operations; controlled autonomous execution.

**Steps 28 to 33 are therefore:** 28 and 29 close Part 2 (SEO/Search Console/Merchant Center/reviews/retention/email); 30 to 33 are Part 3 above. Exact numbering inside each part will follow the founder's Part 2 and Part 3 prompts; do not invent finer detail.

### The thirteen agents (shared models, tools and workflows; one infrastructure, not thirteen)
1 Content · 2 Social media · 3 Creator discovery · 4 Affiliate · 5 SEO · 6 Customer retention · 7 Review intelligence (no Google) · 8 B2B sales · 9 Supplier intelligence · 10 Inventory and operations · 11 Customer support · 12 Financial intelligence · 13 Founder intelligence. Registry: `src/lib/agents/registry.ts` (plus the rules-based Weekly insights and Ramadan planning).

### Standing founder decisions (8 Dec 2026)
Google Reviews deferred. Shopify no longer required (never reconnect; keep private archives). 29 reviews published, 2 held. Founder does the physical stock count separately: never import Shopify quantities, never invent stock, uncounted stays unavailable, do not wait for it. Not VAT-registered (monitor only). Business email only `support@yaqeencollective.com`. UK-only, standard shipping and free-delivery threshold from config, GBP, no automatic intro discount. Do not purchase, upgrade, activate paid AI, go live with payments, change DNS, merge to `main`, or send unauthorised communications. Autonomy never unrestricted; spending defaults to £0.

## Order of work that makes money soonest (recommended)
1. Apply migration 015 (approval requested), enter 5 to 10 real creators and agreed terms.
2. Production go-live gates: `docs/SHOPIFY_CANCELLATION.md` (stock count, Stripe live, Vercel Pro, DNS). Nothing sells until then.
3. Enter product costs so profit is real; load the Shopify history (approved dry run first).
4. Expenses table (016).
5. First real agent: weekly insights (reads aggregates only), then content drafts into the approval queue.
6. Posting integrations only after the above and after API app approval.

## Permanent addition: unified reviews and customer trust system
Full design, milestones M1 to M8, requirement table and Google research: **`docs/REVIEWS.md`**. Summary: independent reviews with no paid platform; the 31 historical reviews are held pending in the database (publish with one button); `/reviews` and product-page ratings are built and locally verified; verified submission, the review-request workflow, Google API connection, the Reviews dashboard and AI review intelligence are NOT built. It feeds Step 25 (attribution and conversion), Steps 26 to 27 (testimonials only with permission) and retention (review requests). Google reviews are never counted in product ratings.


## Status 8 Dec 2026 (Finalise Part 1)
Part 1 infrastructure is built and unit/local-database tested. The Content agent is the first model-powered workflow and is ready to run once the founder connects the provider. Part 2 readiness: content engine (concept stage), carousel renderer and approval centre exist; missing before Part 2 proper: a connected provider with a measured first run, counted stock, genuine vertical footage, and the founder's decision on Instagram/TikTok integrations (deferred). The three-part plan is unchanged.


## Status 9 Dec 2026 (Final Part 1 activation)
Done: migration 020 applied and verified; GitHub exposure audit (clean); backup, Railway and repository-private instructions written. Blocked on the founder: `ANTHROPIC_API_KEY` in Vercel (then first Content Agent run, cost record, Weekly Insights Run now), making the repository private, the first real backup and restore test, genuine vertical footage upload. **Part 2 gate unchanged:** starts when the first genuine model workflow has succeeded; until then only key-free work proceeds (deterministic content tooling, creator-discovery data model and rules, SEO and Merchant Center preparation). Priority order for Part 2: Content Agent operational, Creator Discovery Agent, outreach drafts (approval only), private gifting links, affiliate, Ramadan campaigns, SEO, reviews, retention, email marketing.
