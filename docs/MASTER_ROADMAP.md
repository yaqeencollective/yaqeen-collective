# MASTER ROADMAP: permanent post-launch order, and the status of every requirement

Created 13 Dec 2026 from the founder's "Permanent post-launch master roadmap". **Launching the website is the beginning of commercial growth, not the end of the development programme.** This is a temporary change in execution order, not a cancellation, reduction or replacement of Steps 24 to 33.

Latest verified checkpoint: **`86575ef`** plus docs commit (16 Dec: shemagh names, direct photo upload and Replace; deployed preview build READY, Stripe test mode, real Supabase data). Earlier: `0bf1b8a` added this file. `PROGRESS.md` lists later checkpoints.

## Rules for reading this file
- **Status words** (and nothing else): `Not started` · `Deferred` · `In development` · `Built` · `Tested locally` · `Verified on deployed environment` · `Operational` · `Blocked`.
- **A feature being built is not operational.** A passing mocked test does not mean an external integration works. `Operational` means it has run on the deployed system, with the real provider, and produced the result. Nothing below is `Operational` except where it says so.
- **Verification level** is one of: unit · real local PostgreSQL · local browser (mocked API) · deployed preview · real device · live. No model call has ever been made (£0 spent). Nothing has touched live Stripe, live customer email or real customers.
- **Deferred is not cancelled.** Nothing has been cancelled except what the founder cancelled by name: Shopify as a platform (kept as private archives until the go-live gate), and the "Creative A", design-recovery and milestone-review experiments (storefront frozen at `9f2e214`). Google Reviews integration is **deferred**, not cancelled.
- Do not mark a phase complete while any requirement in it is not `Operational`. Update this file whenever a status changes.

## Permanent execution order
| Phase | Steps | Content | Gate to start |
|---|---|---|---|
| 1 | n/a | Commercial launch | now |
| 1B | 26 to 31, pulled forward | **B2B foundations** (wholesale enquiries, bulk quoting, claim pages, institutional partnerships, automated prospecting), see the B2B section | **Phase 1 live checks passed (the website is operational)**; starts immediately, before the remainder of Phase 2 except Anthropic connection (2.1), which the AI parts need |
| 1C | 30 to 31, pulled forward | **Email, Sales and Procurement Agent** (agent 16), see the Phase 1C section | **Phase 1 hosting and payment verification complete AND the first genuine model run through `generate()` succeeded (2.1)**; 1B.1 (migrations) for its tables; never delays launch |
| 2 | 24 to 25 | Anthropic, genuine model calls, financial intelligence verification, Weekly Insights, shared scheduler, durable jobs, approvals, spending controls | Phase 1 live checks passed |
| 3 | 26 to 27 | Finish Part 2A: resolve migrations 022 and 023, Content Agent, calendar, content, video, carousel studio, creators, affiliates, Ramadan, social, marketing profitability, photography strategy and Higgsfield evaluation, Hifdh Club, personalised creator gifting experience | Phase 2 first genuine model workflow succeeded |
| 4 | 28 to 29 | Part 2B: SEO, Search Console, Merchant Center, independent reviews, review requests, retention, welcome journeys, eligible abandoned checkout, repeat purchase, consent and suppression | Phase 3 |
| 5 | 30 to 31 | Part 3A: B2B, wholesale, outreach, quotations, sample and gifting pages, Supplier Intelligence, procurement, landed cost, product profitability | Phase 4 |
| 6 | 32 to 33 | Part 3B: inventory intelligence, support, financial and founder agents, connected workflows, scheduling, monitoring, progressive autonomy, final integration | Phase 5 |

**Standing rules that never change in any phase:** approval for merging to `main`, DNS, live payments, genuine orders, any purchase or plan upgrade (only the approved one-off $5 Anthropic credit), emailing real customers, external marketing, outreach, publishing unapproved content, changing repository visibility, installing unvetted tools, increasing spend caps (£8 global monthly, £1 daily, £4 Anthropic, Content £3 monthly / £0.50 daily / £0.20 per run), activating any automatic gifting rule. Agents propose and humans approve (hash-bound). Deterministic code wherever AI is unnecessary. Maximum value, minimum expenditure (`docs/COST_PRINCIPLE.md`).

**Next execution step (19 Dec 2026):** founder runs the Railway trial (`docs/RAILWAY_TRIAL.md`) and gets Railway's written commercial-use answer; I run `node scripts/check-deployment.mjs` against it and finish Phase 1 live checks; then Phase 1B starts at 1B.1.

## Resume protocol (do not ask the founder to reconstruct anything)
After launch and the live checks in `docs/FOUNDER_LAUNCH_CHECKLIST.md` section J and I3 pass, the **next outstanding milestone is Phase 2, item 2.1: connect Anthropic** (founder adds `ANTHROPIC_API_KEY` in Vercel and uses the approved one-off $5 credit), then 2.2 the first genuine Content Agent run with a cost record, 2.3 Weekly Insights live run plus `CRON_SECRET`. Do not restart completed work; continue from the latest verified checkpoint above. Phase 3 begins with 3.1: resolve migrations 022 and 023 through an authorised route using the procedure in `docs/PART_2A_MIGRATIONS.md`.

## PHASE 1: Commercial launch
| ID | Orig step | Requirement | Status | Integration dependencies | Migrations | Verification level | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 1.1 | n/a | Original storefront preserved (Inter, layout, nav, animation, product pages) | Verified on deployed environment | commerce adapter | none | deployed preview; not real devices | none | none | live on preview only | `403b4de` |
| 1.2 | 23 | Counted stock, uncounted unavailable, oversell prevention, hold expiry | Tested locally | Supabase, `/admin/inventory` | 007, 008, 012 | real local PostgreSQL (176, and 121 with 001 to 021 only) | Count stock | All variants uncounted today | Off until counted | `403b4de` |
| 1.3 | 23 | Stripe Checkout, webhook, order creation, refunds, duplicates | Verified on deployed environment | Stripe test mode, Supabase | 008 | deployed preview, test mode | Activate Stripe; approve live | Live keys and production webhook not set | Test mode only | `403b4de` |
| 1.4 | 23 | Shipping from config (£3.95, free from £50, dispatch target) | Tested locally | `site.json` | none | unit, deployed preview | Confirm and approve in `/admin/settings` | Unconfirmed figures | Provisional | `403b4de` |
| 1.5 | 23 | Customer and founder emails, dispatch notice, enquiry acknowledgement | Tested locally | Resend (domain verified), Supabase | 008 | unit; no live send | Production Resend key | No real send ever made | Off | `403b4de` |
| 1.6 | 23 | Founder order management | Verified on deployed environment | `/admin/orders` | 008 | deployed preview | Test on phone | none | Preview | `403b4de` |
| 1.7 | 23 | Legal policies | Built | approved-text gate | none | local browser | Legal details (checklist L) and approval | Details not supplied | Gated off | `403b4de` |
| 1.8 | n/a | Product readiness workflow and publication gate | Tested locally | `/admin/readiness`, products PATCH | none (uses `metadata`) | unit, deployed preview | Use it | none | Ready | `403b4de` |
| 1.9 | n/a | Future products, winter, Ramadan, gifting hidden behind one switch | Verified on deployed environment | `launch.futureFeaturesPublic` | none | deployed preview | none | none | Hidden | `403b4de` |
| 1.10 | n/a | Portable prayer mats private (kept, not sold) | Verified on deployed environment | `launch.privateProducts` | none | unit, local browser, deployed preview (`0bf1b8a`) | Decide TikTok Shop, gifts later | none | Private | `0bf1b8a` |
| 1.11 | n/a | Product photography audit, standard, approval workflow | Built (documents) | `/admin/media` | none | none (images not visually re-inspected) | Provide photos; approve replacements | Photos | Not started | `403b4de` |
| 1.12 | n/a | Production hosting, domain, HTTPS, redirects. **Founder declined Vercel Pro and Supabase Pro at this stage (18 Dec 2026); hosting choice pending the cost assessment (1.19)** | Blocked | Vercel, GoDaddy | none | none | Approve the chosen option; approve DNS change | 1.19, approvals | Not started | n/a |
| 1.13 | n/a | Backups and restore test; repository private | Blocked | `docs/BACKUP.md`, `docs/REPO_PRIVATE.md` | none | real local PostgreSQL (restore); not the real project | Run backup and restore; decide visibility | Founder | Not started | n/a |
| 1.14 | n/a | Contingency enquiry page (inactive) | Tested locally | `launch.mode` | none | unit, local browser | Approve only if Shopify expires first | none | Off | `403b4de` |
| 1.15 | n/a | Real-device and live end-to-end test | Not started | all of the above | none | none | Test on iPhone and Android | Needs 1.2 to 1.5, 1.12 | Not started | n/a |
| 1.16 | n/a | Six premium shemagh names (Al Sitr, Al Safa, Al Bahr, Al Zaytun, Al Fiddah, Al Raml) with handles, reviews, SKUs and redirects preserved | Verified on deployed environment (title); image alt updated live | `docs/SHEMAGH_RENAMING.md` | none (data only) | unit, deployed preview | Replace the six hero photos that have old names baked in; decide Arabic display; confirm Emerald | Photography | Off | n/a |
| 1.17 | n/a | Admin photography without code: direct upload to 25 MB, Replace in place, originals kept, detach-only | Tested locally (parsers, guards; typecheck) | `/admin/media`, `docs/MEDIA.md` | none | unit; **signed-upload round trip not run against live Storage** | One test upload on the preview | 1.11 | Off | n/a |
| 1.18 | n/a | Production environment plan, provider read-only verification, Supabase hibernation finding | Built (document) | `docs/PRODUCTION_ENV_PLAN.md` | none | live read | Approve Vercel Pro and Supabase Pro (confirm final cost) | 1.12 | Off | n/a |
| 1.19 | n/a | **Lowest-sustainable-cost infrastructure assessment** per the founder's 18 Dec brief. Done: `docs/HOSTING_DECISION.md`. Recommendation **Option A (Railway Hobby + Supabase Free, weekly encrypted backup, written trigger to Supabase Pro), about £7 to £10 a month typical** | Built (document); Cloudflare rejected by local test; Railway sizing measured locally | Railway, Supabase, Vercel, Cloudflare, Render | none | unit/local measurement only; **no Railway deployment yet** | Create Railway account, run the free trial, **obtain Railway's written confirmation that commercial e-commerce is permitted on Hobby (not confirmed: Terms allow business use, plan pages say personal projects; draft email in `docs/RAILWAY_TRIAL.md`)**; approve the chosen option. Built and tested locally (19 Dec): verified encrypted backup restore, health route, 19-check deployment script, security headers, `docs/RECOVERY.md` | Founder sign-in to Railway | Off | n/a |

## PHASE 1B: B2B foundations (founder decision, 19 Dec 2026; starts the moment the website is operational)
**Context.** The founder is considering making Yaqeen **primarily a B2B clothing and premium Islamic gifting business while keeping the retail storefront exactly as it is** (no retail feature, design or product page is removed or changed). Targets: masjids and Islamic institutions, Qur'an academies, Islamic event organisers, nikah and wedding businesses, Islamic clothing retailers, Muslim content creators and scholars, corporate buyers of Ramadan and Eid gifts (this extends and does not replace the Partnership section below).

**Hard rules.** (1) **No unvalidated product and no wholesale price is ever published.** Wholesale pricing exists only inside private, per-request quotes the founder approves, computed from `product_costs` and the margin check; never on a public page, never in `site.json` copy. (2) Only products at `live` readiness (`docs/PRODUCT_READINESS.md`) are quotable; private products (portable mat) are offered only by the founder's explicit choice per quote. (3) Every outward message, quote, discount and commitment needs founder approval; agents prepare, humans send. (4) The website launch is never delayed by this phase.

| ID | Requirement | Status | Dependencies | Verification | Founder actions | Blockers |
|---|---|---|---|---|---|---|
| 1B.1 | Resolve migrations 022 and 023 through an authorised route (needed by the CRM, claim pages and agents; 3.1) | Deferred | Supabase, environment permission | real local PostgreSQL only | Approve applying them | Founder deferral of 13 Dec; authorisation |
| 1B.2 | **Wholesale enquiry pages** per audience (masjid or institution, academy, event, nikah and wedding, retailer, corporate gifting): short form, quantity range, deadline, customisation interest, no prices; extends `/partnerships` and the existing enquiry pipeline (004) | Not started (generic wholesale enquiry exists) | 004, `/api/enquiry` | none | Approve audience wording | none (design frozen: reuse the existing page patterns) |
| 1B.3 | **Bulk quoting**: a founder-only quote builder using real cost, margin floor, delivery and lead time; produces a private quote page and PDF; expires; audit-logged; nothing public | Not started | `product_costs`, finance libraries (017, 018) | unit, real PostgreSQL | Set margin floor, tiers and terms; approve each quote | stock counts, supplier lead times |
| 1B.4 | **Partner and prospect CRM** (3.13) with segments above, source, status pipeline, contact log, next action, value, outcome | Not started | 022 | unit, real PostgreSQL | Confirm segments and stages | 1B.1 |
| 1B.5 | **Personalised gifting claim pages** (3.12, 3.18): per-recipient secure link, curated choice from validated products, address capture, budget and inventory checks, no obligation; first for institutions and creators | In development (built, hidden) | gift invites (004, 007, 021), 022 | pg (links) | Approve a first pilot | 1B.1 |
| 1B.6 | **Institutional partnerships and referral tracking** (3.14, 3.15): codes or links per partner and event, sponsorship budget caps, profitability per partner | Not started (affiliate ledger built) | 022 | unit, pg | Set budget caps | 1B.1 |
| 1B.7 | **Automated prospecting**: Creator Discovery and B2B Sales agents find public organisations and contacts with evidence links, draft personalised outreach, track replies, recommend follow-ups; all sends held for approval; PECR and GDPR rules from the `outreach-guardrails` skill enforced in code. **Delivered by the Email, Sales and Procurement Agent (Phase 1C, sales lane)** | Not started | model (2.1 Anthropic key), 1B.4 | none | Add the API key; approve every send | 2.1, 1B.4 |
| 1B.8 | B2B reporting: quotes sent, won, margin, lead time, partner return; feeds Financial Intelligence | Not started | 1B.3, 1B.6, 017 | unit | none | sales data |

**Order inside the phase:** 1B.1, then 1B.2 and 1B.3 (value without any AI), then 1B.4 to 1B.6, then 1B.7 once the Anthropic key is connected, then 1B.8. Phase 2 items other than the key can interleave. Founder inputs needed later: validated product list for B2B, margin floor, minimum order quantities, lead times, payment terms (deposit, invoice), delivery limits, which segments to open first.

## PHASE 1C: Email, Sales and Procurement Agent (founder decision, 19 Dec 2026; core operational agent for the B2B-first strategy)
**Purpose.** One agent, two lanes, one shared layer: a scalable sales and procurement engine that keeps Yaqeen moving while the founder works full-time. **Sales lane** = the B2B Sales agent (#8: 1B.7, 5.1, 5.4). **Procurement lane** = the Supplier Intelligence agent (#9: 5.3). **Shared layer** = authorised mailbox, CRM data, writing frameworks, approval queue, budget, audit. It is registered as agent **16** (paused); #8 and #9 stay in the table as its lanes so nothing is dropped. Retail (B2C) is unchanged and keeps its own agents (Retention, Support).

**Gate (never starts earlier, never delays launch).** (1) Phase 1 live checks passed: hosting and payments verified; (2) first successful genuine model run through `generate()` (2.1; Haiku 5.5, inside the existing caps); (3) 1B.1 migrations applied for the tables. Built in increments; each increment is verified at its stated level before the next starts.

**Permanent boundaries (the agent can never):** place an order, accept contract terms, transfer money, commit expenditure, send an email in draft-only mode, or change live data, without the founder's explicit, hash-bound approval. It never invents a metric, contact, prospect, source, supplier response, quote, price or personalisation. It uses only the Yaqeen mailbox and Yaqeen data. **Complete separation from Reachdesk:** none of its confidential information, proprietary prompts, contact data, customer records or systems is used or stored; the Gmail connector attached to the developer's coding tools is not part of this system and is never used for Yaqeen operations (the product uses its own OAuth grant for the Yaqeen mailbox only).

**Integrations (reuse first, no new paid CRM or email-automation platform):**
| Need | Reuse | Notes |
|---|---|---|
| Mailbox | Gmail API, OAuth grant for `support@yaqeencollective.com` only | Scopes grown in steps: read-only labels, then drafts, then send only after reliability is shown and approved. Tokens server-side only, encrypted at rest, never `NEXT_PUBLIC_` |
| Data | Supabase (CRM, supplier, communication tables; RLS, `withAdmin` routes, audit) | New migration designed in 1C.1; applied only through an authorised route |
| Intelligence | Anthropic through `generate()` | Haiku 5.5 default, existing caps unchanged (£8 monthly global, £1 daily); deterministic logic first, a model only where judgement is needed |
| Transactional and permission-based email | Resend | Only to people with consent or a lawful B2B basis; cold B2B outreach goes from the mailbox as one-to-one drafts, not bulk |
| Research | Public sources the site's terms permit (organisation websites, event listings, directories, Companies House data), evidence link kept per fact | No scraping of personal data, no purchased lists without approval |
| Control surface | Founder dashboard, approval centre (2.5), spending controls (2.6), emergency pause (2.4) | One queue for every external message |

| ID | Requirement | Status | Dependencies | Verification target | Founder actions | Blockers |
|---|---|---|---|---|---|---|
| 1C.1 | **Data model**: organisation, contact, opportunity (value, stage, signals, next action, follow-up date), communication log, supplier, supplier quote, sample, enquiry thread, purchase recommendation, suppression list, send log. Designed against existing tables (`wholesale_enquiries`, partner CRM 1B.4, finance libraries) so nothing is duplicated | Not started | 1B.1, 1B.4 | real local PostgreSQL (RLS, constraints, duplicate keys) | Approve applying the migration | 1B.1 |
| 1C.2 | **Gmail integration**: OAuth for the Yaqeen mailbox only; read-only sync of threads into the communication log; reply, bounce and opt-out detection; then draft creation (drafts only) | Not started | Google Cloud project and OAuth consent (free), 1C.1 | unit with recorded fixtures, then a live read of the real mailbox with the founder present | Create the Google OAuth app and grant the mailbox; approve scopes | founder sign-in |
| 1C.3 | **Prospect identification and research** (sales): find relevant masjids, academies, wedding and nikah businesses, retailers, Muslim-owned companies, corporate gifting buyers, event organisers and partners from public sources; record each public signal with its source link and date; infer likely needs only as labelled inference; rank by fit | Not started | 1C.1, 2.1 | unit (extraction rules), then supervised real runs | Approve segments and exclusion list | 2.1 |
| 1C.4 | **Writing frameworks** (separate prompt and rule sets, each with banned-phrase, length and claim checks): prospecting, follow-ups, supplier negotiation, affiliate outreach, event sponsorship, wholesale enquiry, customer retention. Concise, human, one clear call to action, no generic AI wording, no unnecessary compliments, no fabricated personalisation, no unsupported claim; every personal detail traceable to a stored source | Not started | 1C.3, outreach-guardrails skill, `.claude/skills` | unit (linter), golden examples approved by the founder | Approve voice and sample emails | 2.1 |
| 1C.5 | **Draft-only outbound** with approval: draft appears in the approval queue with the evidence, the recipient's address status and the guardrail result; founder edits, approves or rejects; sending is a separate approved action | Not started | 1C.2, 1C.4, 2.5 | pg + local browser; then one real approved send | Approve every send | 1C.2 |
| 1C.6 | **Follow-up and reply logic**: draft the next follow-up from the thread history; **stop immediately** on a reply, a decline, an opt-out, a bounce or a complaint; fixed maximum touches and spacing; never contact a suppressed address | Not started | 1C.2, 1C.5 | unit (state machine), pg (suppression) | Set follow-up count and spacing | 1C.5 |
| 1C.7 | **Supplier sourcing**: research UK and international suppliers (product fit, certifications where stated, location, minimums, public reviews); score reliability from evidence; flag commercially unsuitable suppliers with the reason; reuse the founder's research in `docs/PRODUCT_READINESS.md` | Not started | 1C.1, 2.1 | unit, supervised runs | Approve product categories and shortlisting criteria | 2.1 |
| 1C.8 | **Supplier enquiries and negotiation (drafts)**: personalised enquiries for samples, specifications, catalogues, wholesale quotes, MOQ, introductory pricing and smaller trial quantities; track replies, prepare follow-ups; **sample-first, never a bulk first order** | Not started | 1C.2, 1C.4, 1C.7 | pg, unit; real send by approval | Approve every message | 1C.5 |
| 1C.9 | **Quote comparison and landed cost**: compare MOQ, unit price, shipping, duty and import charges, currency, lead time and payment terms into one landed cost per unit (assumptions stated, each input sourced from the supplier's own quote); no figure invented | Not started | 1C.8, finance libraries (017) | unit with worked examples | Provide duty and shipping assumptions you accept | real quotes |
| 1C.10 | **Margin check and purchase recommendation**: expected margin at current retail or approved wholesale price (`product_costs`, margin floor, stock, demand evidence) before any recommendation; proposed purchase order drafted as a document only, with the numbers and risks; **placing it is a founder action outside the agent** | Not started | 1C.9, 2.2, unit-economics-pricing skill | unit, pg | Set margin floor; approve any purchase | validated demand data |
| 1C.11 | **CRM pipeline and reporting**: stages, contact, organisation, opportunity value, signals, previous communications, next action, follow-up date; for suppliers product, quotation, sample status, MOQ, lead time, landed cost, reliability, profitability; meetings and conversations, quotations, orders, **actual** revenue and contribution margin recorded from real orders only, shown as empty until they exist | Not started | 1C.1, 1B.8 | pg + local browser | Review the pipeline weekly | data |
| 1C.12 | **Operational controls**: duplicate prevention (one live thread per organisation and per address), daily and per-recipient sending limits, global opt-out suppression, source verification (no draft without a stored source for each personal claim), full audit log, founder-only access, UK GDPR and PECR rules (B2B corporate-subscriber basis recorded, sole traders and individuals treated as consumers, identification and opt-out in every message, data minimisation and retention limits, subject-access and erasure handling) | Not started | outreach-guardrails skill, 1C.1 | unit, pg (mutation-checked) | Approve retention periods and the legal wording | none |
| 1C.13 | **Cost tracking**: record model spend per draft, per sent email, per qualified opportunity and per approved supplier recommendation (from `ai_usage`, real figures only); deterministic logic first; a per-run cap lower than the Content agent's; no new subscription or credit without approval | Not started | 2.6, `ai_usage` | pg | none (caps not to be raised) | 2.1 |
| 1C.14 | **Graduation to limited automation**: after a documented run of approved drafts with a measured acceptance and error rate, the founder may approve narrow, low-risk automatic workflows (for example, a thank-you or a single scheduled follow-up inside the fixed limits); each is a separate, revocable approval, with an emergency pause; supplier orders, money, contracts and first contact with a new prospect never become automatic | Not started | 1C.5 to 1C.12 and evidence | measured on real runs | Approve each workflow individually | reliability evidence |

**Build order:** 1C.1, 1C.2 (read-only), 1C.12 and 1C.13 (controls before any send), 1C.4, 1C.3, 1C.5, 1C.6, then the procurement lane 1C.7 to 1C.10, then 1C.11 reporting, finally 1C.14. First useful output (drafts for a handful of real, founder-chosen prospects and suppliers) is the first milestone; it is not "operational" until real approved messages have been sent and real replies handled without error.

**Statuses used here** (never blur them): *Implemented* (code exists), *Tested* (named level above passed), *Operational* (ran on the real mailbox with real approved messages and the results were observed). Nothing in this phase is any of the three yet.

**Founder inputs needed later (none now):** the Google OAuth grant for the mailbox, approved segments and exclusions, voice samples, margin floor, retention periods, sending limits, which suppliers or regions to prioritise.

## PHASE 2: Steps 24 to 25
| ID | Orig step | Requirement | Status | Integration dependencies | Migrations | Verification level | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 2.1 | 24 | Anthropic connection and genuine model calls through `generate()` | Blocked | Vercel env, `ai_budget` | 014 | unit, real local PostgreSQL; **no model call ever made** | Add `ANTHROPIC_API_KEY`; approved $5 credit | Key | Paused | `403b4de` |
| 2.2 | 24 | Financial intelligence (profit, costs, expenses, cash) verified with real data | Tested locally | orders, expenses | 017 | unit, pg | Enter product costs and expenses | No orders or costs yet | Off | `403b4de` |
| 2.3 | 25 | Weekly Insights Agent (rules, £0) | Built | scheduler, approvals | 014 | unit, pg | Add `CRON_SECRET` | No run observed on live | Paused | `403b4de` |
| 2.4 | 25 | Shared scheduler, durable jobs, retry, duplicate prevention, emergency pause | Tested locally | `/api/cron/agents` | 014, 017 | real local PostgreSQL | `CRON_SECRET`; Pro cron if needed | not run live | Off | `403b4de` |
| 2.5 | 25 | Approval centre (hash-bound) | Tested locally | `ai_approvals` | 014 | pg, local browser | none | not run with a real agent | Ready | `403b4de` |
| 2.6 | 25 | Spending controls (trigger-enforced caps) | Tested locally | `ai_budget`, `ai_usage` | 014 | pg (mutation-checked) | none (caps not to be raised) | no real spend recorded | Enforced | `403b4de` |
| 2.7 | 24 | Attribution (UTM, referral), marketing profit | Tested locally | checkout metadata | 018 | unit, pg | Consent wording approval | no orders | Off | `403b4de` |

## PHASE 3: Steps 26 to 27
| ID | Orig step | Requirement | Status | Integration dependencies | Migrations | Verification level | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 3.1 | 26 | Resolve migrations 022 and 023 safely | Deferred | Supabase | 022, 023 | real local PostgreSQL (all 001 to 023, rollback tested); **not applied live** | Approve via an authorised route | Environment declined 022; founder deferred 13 Dec | Off | `403b4de` |
| 3.2 | 26 | Content Agent: genuine workflows, calendar integration | Blocked | Anthropic, 022 | 019, 022 | unit, pg; no model run | Key; 3.1 | 2.1 and 3.1 | Paused | `403b4de` |
| 3.3 | 26 | Actual downloadable content; carousel studio | Built | local renderer, 022 (items) | 022 | local browser (inspected visually) | Approve templates | 3.1 | Off | `403b4de` |
| 3.4 | 26 | High-quality video production | In development | ffmpeg (local), genuine footage | none | local script; a slideshow, not cinematic | Genuine footage | Footage; Higgsfield decision | Off | `403b4de` |
| 3.5 | 26 | Creator discovery (verified evidence rules) | Built | 022 | 015, 022 | unit, pg | Allow research hosts if wanted | 3.1; no prospect added | Paused | `403b4de` |
| 3.6 | 27 | Affiliate management and commissions | Built | orders, 022 | 022 | unit, pg | Approve terms | 3.1; no orders | Off | `403b4de` |
| 3.7 | 27 | Ramadan campaigns | Built (planner) | content calendar | 015, 022 | unit, pg | Confirm dates; no public dates until confirmed | 3.1 | Hidden | `403b4de` |
| 3.8 | 26 | Social media integrations (Instagram, TikTok) | Not started | platform developer apps | 022 | none | Create apps | Approvals | Off | n/a |
| 3.9 | 27 | Marketing profitability intelligence | Built | 017, 018, 022 | 022 | unit | none | 3.1; no sales | Off | `403b4de` |
| 3.10 | 26 | Premium product photography strategy; Higgsfield evaluation (read-only connector, nothing purchased) | Deferred | `docs/CREATIVE_VISION.md`, `docs/PHOTO_AUDIT.md` | none | none | Approve any spend | Approval | Not started | `403b4de` |
| 3.11 | 27 | Hifdh Club structures (kept as ONE possible partner among many; **no partnership with Hifdh Club is assumed**, see the Partnership section) | Built (structures) | creator CRM | 022 | unit | Provide real terms only if a relationship exists | 3.1; founder-provided | Off | `403b4de` |
| 3.12 | 27 | Personalised creator gifting experience (Reachdesk-inspired, original): secure links, gift options, samples, redemption, budgets, inventory, CRM, approved outreach, attribution | In development | gift invites, 021, 022 | 004, 007, 021, 022 | pg (links); pages hidden | Approve after launch | 3.1 | Hidden | `403b4de` |
| 3.13 | 27 | **Partnership CRM** across all partner segments (masjids, academies, events, conferences, nikah and wedding businesses, scholars and creators, institutions): partner record, segment, relationship source (cold, founder_provided, introduced by a named person), status pipeline, contact log, next action | Not started (the creator CRM and contact log in 022 are the base to extend) | 022 | new (after 3.1) | none | Approve segments and pipeline stages | 3.1 | Off | n/a |
| 3.14 | 27 | **Sponsorship and partnership budget controls**: monthly, per-partner and per-event caps; product-in-kind valued at cost; cash only after the return test and an explicit approval; committed vs spent | Not started (`gifting_budget` caps exist for gifts only) | 017 finance, 022 | new | none | Set the caps; approve each commitment | 3.1 | Off | n/a |
| 3.15 | 27 | **Referral tracking** per partner and per event (links, codes, QR, commission-sustainable affiliate terms) feeding attribution | Built for creators (affiliate terms, ledger, codes) | orders, 022 | 022 | unit, pg | Approve terms per partner | 3.1; no orders | Off | `403b4de` |
| 3.16 | 27 | **Partnership profitability reporting**: cost (product at cost, postage, cash, time-free), attributed orders, margin, return on each partner, event and segment; reuse the marketing profitability screen | Not started (marketing profitability exists for creators and affiliates) | 017, 018, 022 | new | none | none | 3.13, 3.14, 3.15; sales data | Off | n/a |
| 3.17 | 27 | Partnership research and outreach preparation by the Creator Discovery, B2B Sales and Social agents: public sources only, evidence kept, drafts only, held for approval | Not started (discovery evidence rules exist) | model, outreach-guardrails skill | new | none | Approve every send | 2.1, 3.1, 3.13 | Paused | n/a |
| 3.18 | 27 | **Personalised gifting claim pages** for partners (extends 3.12): per-partner secure link, curated product choice, claim, address capture, no obligation | In development (3.12) | gift invites | 004, 007, 021, 022 | pg (links); pages hidden | Approve after launch | 3.1 | Hidden | `403b4de` |

## PHASE 4: Steps 28 to 29 (Part 2B)
| ID | Orig step | Requirement | Status | Dependencies | Migrations | Verification | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 4.1 | 28 | SEO intelligence, Search Console, Merchant Center | Not started | live domain, Google accounts | none known | Google feed and sitemap exist (unit); nothing submitted | Google accounts | Domain live | Off | n/a |
| 4.2 | 28 | Independent customer reviews and post-delivery review requests (submission page and sender are NOT built; needed before the first delivery plus a few days, not before first orders) | In development | reviews, email | 016 | local browser; 31 held pending; requests not built | Publish approved reviews | Orders | Off | n/a |
| 4.3 | 29 | Retention, welcome journeys, eligible abandoned checkout, repeat purchase, consent and suppression | Not started | Resend, consent | 008 (outbox) | none | Approve 10% incentive separately | Orders; consent | Off | n/a |
| 4.4 | 28 | Google Reviews integration | Deferred | n/a | n/a | n/a | n/a | Founder deferral | Off | n/a |

## PHASE 5: Steps 30 to 31 (Part 3A)
| ID | Orig step | Requirement | Status | Dependencies | Migrations | Verification | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 5.1 | 30 | B2B Sales Agent (sales lane of the Phase 1C Email, Sales and Procurement Agent; pulled forward there), wholesale discovery, CRM, personalised outreach, quotations, bulk opportunities | Not started | model, outreach guardrails skill | new | none | Approve sends | Phase 4 | Off | n/a |
| 5.2 | 30 | Private sample and gifting landing pages | Not started | 3.12 | new | none | Approve | 3.12 | Off | n/a |
| 5.4 | 30 | **Wholesale and institutional enquiry pages** (masjid shops, academies, conferences, nikah and wedding businesses, corporate and institutional gifting): dedicated enquiry form, tiered quotation, minimum quantities, private product list; builds on the existing wholesale enquiry pipeline (004) | Not started (wholesale enquiry table exists) | 004, 5.1 | new | none | Approve terms and tiers | Phase 4 | Off | n/a |
| 5.5 | 30 | Event and sponsorship opportunity tracker: event, date, audience size as stated by the organiser, product-in-kind offer, expected return, outcome recorded afterwards (feeds 3.16) | Not started | 3.13, 3.14 | new | none | Approve each commitment | 3.13 | Off | n/a |
| 5.3 | 31 | Supplier Intelligence Agent (procurement lane of the Phase 1C Email, Sales and Procurement Agent; pulled forward there), comparisons, sample-first procurement, landed cost, product profitability (reuse the founder's research in `docs/PRODUCT_READINESS.md`; do not duplicate the separate Founder Briefing) | Not started | model, 2.2 | new | none | Approve every purchase | Phase 4 | Off | n/a |

## PHASE 6: Steps 32 to 33 (Part 3B)
| ID | Orig step | Requirement | Status | Dependencies | Migrations | Verification | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 6.1 | 32 | Inventory intelligence and operational automation | Not started | stock, orders | none known | counting tools exist (pg) | none | Phase 5 | Off | n/a |
| 6.2 | 32 | Customer Support Agent | Not started | email, orders | new | none | Approve replies | Phase 5 | Off | n/a |
| 6.3 | 33 | Financial and Founder Intelligence Agents, connected workflows, production scheduling, monitoring, progressive autonomy, final integration | Not started | 2.2 to 2.6 | new | none | Staged autonomy approvals | Phases 2 to 5 | Off | n/a |

## All 16 agents (each needs genuine workflows, data access, spending controls, approvals, history, failure handling, measurable output; none may be called operational earlier)
| # | Agent | Status | Detail |
|---|---|---|---|
| 1 | Content | Blocked | workflow written and tested (unit, pg); no model run; needs 2.1 and 3.1 |
| 2 | Social Media | Built | rules-only; needs 3.1; no platform app |
| 3 | Creator Discovery | Built | evidence-rule workflow; needs 3.1; no prospect added |
| 4 | Affiliate | Built | rules-only; needs 3.1 |
| 5 | SEO | Not started | Phase 4 |
| 6 | Customer Retention | Not started | Phase 4 |
| 7 | Review Intelligence | Not started | Phase 4 (no Google data) |
| 8 | B2B Sales | Not started | Phase 5 |
| 9 | Supplier Intelligence | Not started | Phase 5 |
| 10 | Inventory and Operations | Not started | Phase 6 (counting tools exist) |
| 11 | Customer Support | Not started | Phase 6 |
| 12 | Financial Intelligence | In development | finance libraries and insights rules exist; needs data |
| 13 | Founder Intelligence | Not started | Phase 6 |
| 14 | Ramadan | Built | planner only; dates unconfirmed, nothing public |
| 15 | Weekly Insights | Built | rules, £0; needs `CRON_SECRET`; never run live |
| 16 | Email, Sales and Procurement (founder, 19 Dec 2026) | Not started | umbrella over #8 and #9 plus the shared Gmail, CRM and approval layer; Phase 1C; draft-only first; needs 2.1, 1B.1 |
Agents 1 to 15 are registered and **paused**; agent 16 is recorded here and is registered when 1C.1 is built (`ai_agents`, live). A registry row is not an operational agent.

## One operating system, no disconnected databases
Shared: product catalogue, inventory, orders, customers, payments, finance, expenses, content calendar, media library, creator CRM, affiliates, wholesale CRM, supplier research, gifting, retention, analytics, founder approval centre. New phases extend the existing tables and `/admin` workspace; they add no separate dashboards or databases. Agents exchange information through those tables and the approval centre, never by the founder copying data.

## Infrastructure cost strategy (founder decision, 18 Dec 2026; permanent)

**Decision:** the founder does **not** approve upgrading Vercel and Supabase at this stage. Shopify is being left partly to cut recurring cost, so replacing a £25 subscription with materially dearer infrastructure before consistent revenue does not make commercial sense. Nothing is purchased, no plan is changed. (`docs/PRODUCTION_ENV_PLAN.md` recommended Supabase Pro because the free project hibernated on 16 Dec; that is now an input to the assessment, not a plan.)

**Objective:** launch at the lowest sustainable operating cost without compromising customer experience, security, payment processing or order reliability. **Target: essential website infrastructure of about £25 to £30 a month or less.**

**Assessment to run when the founder says go (row 1.19), scoped to this repository, not generic Next.js:**
1. *Hosting:* latest official pricing, licence and commercial-use terms, and technical fit of Vercel Pro, **Railway Hobby and Cloudflare Workers as the primary alternatives**, Render, and any demonstrably better low-cost option. Test against: Next.js 16 server rendering and Cache Components, Supabase auth, Stripe Checkout and webhooks, Resend, image optimisation and video delivery, private GitHub integration, scheduled jobs, AI agents and background workers, the admin dashboard, performance, security, uptime, usage limits and surprise-billing risk, commercial-use eligibility. Prefer an isolated, no-cost trial deployment; do not change the existing site or domain, and do not migrate a working site without testing. Existing starting points: `docs/HOSTING.md`, `docs/RAILWAY_TRIAL.md`, `docs/INFRA_COSTS.md`, `docs/COSTS.md` (not to be repeated, only refreshed).
2. *Supabase:* can development and early trading stay on the free plan, and what is the precise point at which Pro becomes necessary? Address the 16 Dec hibernation, backups and restore testing, customer data protection and checkout reliability. **No artificial activity to circumvent provider restrictions.** If Pro is genuinely needed, explain why and whether hosting savings can offset it.
3. *Cost principles:* free tiers where commercially permitted and operationally appropriate; no unnecessary paid CRM, marketing, review or analytics subscriptions; reuse the existing dashboard and integrations; pay-as-you-go AI, not monthly subscriptions; deterministic, model-free automation wherever practical; keep the approved AI spend limits; configure billing alerts and usage caps where available; estimates in **GBP including UK VAT, a stated exchange-rate assumption and potential overages**; recommend paid services only where the value clearly justifies the cost.
4. *Preserve everything:* design, Inter, animations, catalogue, Supabase architecture, Stripe integration, founder dashboard, all AI growth features and this roadmap (content automation, social, Higgsfield, affiliates, B2B partnerships, supplier sourcing, gifting pages, future agents). Do not give up scalability unnecessarily to save a little today.
5. *Deliverable:* three options with monthly GBP cost, migration effort, risks, limitations and clear upgrade thresholds: **A** cheapest commercially compliant setup; **B** best-value setup with reliable checkout, database and backups; **C** the recommended future setup once revenue is consistent. One recommendation, based on low current sales volume and the founder being a full-time employee with limited time.
6. *Rules:* do not purchase anything, change DNS, activate live payments or modify billing plans without explicit approval; do not delay launch; conserve usage and avoid repeating earlier audits. The founder counts stock and prepares photography separately.

**Assessment result (18 Dec 2026):** see `docs/HOSTING_DECISION.md`. Option A is recommended (Railway Hobby plus Supabase Free, about £7 to £10 a month typical, £16 worst case); Option B adds Supabase Pro (about £31 to £34); Option C is Vercel Pro plus Supabase Pro (about £45+). Cloudflare Workers failed a local compatibility test (pages hang under the OpenNext adapter; Cache Components and view transitions unsupported). Supabase Pro triggers are written down there. Next execution step: the founder runs the free Railway trial (steps in that file), then Phase 1 live checks.

**Interim standing rule:** until the founder chooses an option, the website stays on the existing preview deployment on the free plans; no plan upgrade is requested again unprompted. Launch tasks that cost nothing continue. A risk accepted for now and visible to the founder: the free Supabase project can hibernate after inactivity (seen once, 16 Dec) and has no automatic backups, so take your own database export before relying on it (`docs/BACKUP.md`).

## Partnership and community acquisition strategy (founder update, 18 Dec 2026; permanent)

**Context.** The founder's former Qur'an teacher has left Hifdh Club. **No partnership with Hifdh Club is assumed and nothing is to be proposed to, or recorded about, that organisation as a partner.** `docs/HIFDH_PARTNERSHIP.md` is kept only as a menu of generic partnership structures. The founder keeps a **personal** relationship with the former teacher, who has connections to masjids, Islamic institutions, scholars and event organisers. Any introduction through him is the founder's personal call: nothing is sent to him or through him by the system, and his connections are never assumed to endorse or want contact (record an introduction only as `founder_provided`, with who introduced and when, entered by the founder).

**Launch is not delayed by any of this.** Everything below is Phase 3 and Phase 5 work. It starts only after Phase 1 live checks and Phase 2 pass. Until then this section is a plan and a data-model intention, not a feature.

### Segments to pursue (all `Not started` unless stated)
| # | Segment | Natural offer (product first) | Measured by | Roadmap rows |
|---|---|---|---|---|
| 1 | Islamic event sponsorships | Product in kind for goody bags, raffles, speakers or volunteers; cash only if the return test passes | Code or link per event, orders, margin | 3.13, 3.14, 3.15, 5.5 |
| 2 | Masjid partnerships | Seasonal gifts, community code, shop-table or pre-order list, funds-back arrangement only if commercially sustainable | Code per masjid, orders | 3.13, 3.15, 5.4 |
| 3 | Qur'an academies and student gifting | Gifts for graduation or milestones, teacher gifts, community code (the Hifdh Club structures are the template, for any academy) | Claim-page redemptions, orders | 3.13, 3.18 |
| 4 | Shaykhs, ustadhs and Muslim content creators | Gift, then affiliate link or code if they want; authenticity first, no scripted claims | Affiliate ledger | 3.5, 3.6, 3.15, 3.18 |
| 5 | Islamic conferences and educational events | In-kind sponsorship, stall or merchandise, attendee code | Per-event code, orders | 3.14, 5.5 |
| 6 | Nikah organisers and wedding businesses | Groom and groomsmen gifting, referral commission on orders | Code per business | 3.13, 3.15, 5.4 |
| 7 | Institutional gifting and wholesale | Bulk quotation, private product list, sample first | Quotes won, margin | 5.1, 5.4 |

### Principles (permanent)
1. **Product first, cash last.** Order of preference: (a) product in kind, valued at cost; (b) commercially sustainable affiliate or referral terms (commission only on goods, after refunds, within a margin test); (c) cash sponsorship **only** after a measurable return case and an explicit founder approval. No significant cash before a measured return.
2. **Measurable return.** Every partner or event gets a tracked link, code or claim page before anything is given. Reporting shows cost, attributed orders and margin per partner, event and segment (3.16). Where attribution is impossible (a stall with no code) the case is judged as brand spend and capped separately.
3. **Founder approval for everything outward:** every external message, sponsorship commitment, discount, gift, quote and any spend. Agents propose and prepare; humans approve (hash-bound approvals already exist). Nothing is sent, posted, paid or promised by an agent.
4. **Honest and respectful by design.** No invented endorsements, claims, audience sizes, contacts or prospects. Public business contacts only, from public sources with the evidence link kept; no personal data scraping; UK PECR and GDPR rules in the `outreach-guardrails` skill apply (corporate and institutional contacts, opt-out honoured, suppression list). Religious settings: no pressure, no gift conditional on a post or review, no sale at a place of worship without the masjid's agreement, and respect for scholars and learners (no commercialising a student's milestone without consent from them and their teacher).
5. **Commercial sustainability.** Margin per product, postage, packaging and commission are checked before any arrangement; arrangements that lose money per order are not offered. Numbers come from `site.json`, `product_costs` and the finance tables, never from copy.
6. **One operating system.** All of this extends the existing CRM, affiliate, gifting, finance and approval tables. No separate spreadsheet or second database.
7. **Founder-provided relationships are recorded as such** (`relationship = founder_provided`) and the system adds nothing about the person's status, audience, finances or wishes.

### Agent roles (all paused, none operational; see the 15-agent table)
- **Creator Discovery and B2B Sales:** identify relevant opportunities from public sources (event listings, masjid and academy websites, conference programmes, wedding directories), research publicly available business contacts with evidence links, draft personalised outreach.
- **Social, Affiliate and Weekly Insights:** track responses and attribution, recommend follow-ups and the next best action, flag partners with a poor return.
- **Financial Intelligence:** profitability and budget reports per partner, event and segment.
- Human review before any send: the outreach pre-send checks (address status, hold rules, frequency) are enforced in code, not left to the model.

### What exists today (honest)
Creator CRM, contact log, affiliate terms and ledger, gifting budget and proposals, gift invites and claim pages (hidden), wholesale enquiry table, finance and marketing-profitability libraries, and the approval centre are built and tested (unit and real local PostgreSQL) but **not applied live** (022 and 023 pending) and **not operational**. The partnership-specific pieces (3.13, 3.14, 3.16, 3.17, 5.4, 5.5) are `Not started`.

### Founder inputs needed (later, none now)
Which segments to open first; the monthly partnership budget and per-partner and per-event caps; target return thresholds; which personal introductions to make yourself; commission and discount ceilings; the product list available to partners (private products such as the portable mat stay private unless you release them for a given gift).

## Product strategy (permanent)
Portable prayer mats stay private for now (TikTok Shop, complimentary customer gifts, private prospecting gifts); no automatic gifting rule without approval. Future products stay private: no speculative dates, countdowns or commitments; a supplier-dependent product is published only after quality, cost, stock, photography and commercial readiness are approved (the readiness gate enforces it). Photography follows the DAOUD reference: realistic product, cinematic light, premium presentation, bold Inter campaign type; real photography stays the source of truth; nothing generated is presented as the product.
