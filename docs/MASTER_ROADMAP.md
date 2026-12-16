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
| 2 | 24 to 25 | Anthropic, genuine model calls, financial intelligence verification, Weekly Insights, shared scheduler, durable jobs, approvals, spending controls | Phase 1 live checks passed |
| 3 | 26 to 27 | Finish Part 2A: resolve migrations 022 and 023, Content Agent, calendar, content, video, carousel studio, creators, affiliates, Ramadan, social, marketing profitability, photography strategy and Higgsfield evaluation, Hifdh Club, personalised creator gifting experience | Phase 2 first genuine model workflow succeeded |
| 4 | 28 to 29 | Part 2B: SEO, Search Console, Merchant Center, independent reviews, review requests, retention, welcome journeys, eligible abandoned checkout, repeat purchase, consent and suppression | Phase 3 |
| 5 | 30 to 31 | Part 3A: B2B, wholesale, outreach, quotations, sample and gifting pages, Supplier Intelligence, procurement, landed cost, product profitability | Phase 4 |
| 6 | 32 to 33 | Part 3B: inventory intelligence, support, financial and founder agents, connected workflows, scheduling, monitoring, progressive autonomy, final integration | Phase 5 |

**Standing rules that never change in any phase:** approval for merging to `main`, DNS, live payments, genuine orders, any purchase or plan upgrade (only the approved one-off $5 Anthropic credit), emailing real customers, external marketing, outreach, publishing unapproved content, changing repository visibility, installing unvetted tools, increasing spend caps (£8 global monthly, £1 daily, £4 Anthropic, Content £3 monthly / £0.50 daily / £0.20 per run), activating any automatic gifting rule. Agents propose and humans approve (hash-bound). Deterministic code wherever AI is unnecessary. Maximum value, minimum expenditure (`docs/COST_PRINCIPLE.md`).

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
| 1.12 | n/a | Production hosting (Vercel Pro), domain, HTTPS, redirects | Blocked | Vercel, GoDaddy | none | none | Approve Pro; approve DNS change | Approvals | Not started | n/a |
| 1.13 | n/a | Backups and restore test; repository private | Blocked | `docs/BACKUP.md`, `docs/REPO_PRIVATE.md` | none | real local PostgreSQL (restore); not the real project | Run backup and restore; decide visibility | Founder | Not started | n/a |
| 1.14 | n/a | Contingency enquiry page (inactive) | Tested locally | `launch.mode` | none | unit, local browser | Approve only if Shopify expires first | none | Off | `403b4de` |
| 1.15 | n/a | Real-device and live end-to-end test | Not started | all of the above | none | none | Test on iPhone and Android | Needs 1.2 to 1.5, 1.12 | Not started | n/a |
| 1.16 | n/a | Six premium shemagh names (Al Sitr, Al Safa, Al Bahr, Al Zaytun, Al Fiddah, Al Raml) with handles, reviews, SKUs and redirects preserved | Verified on deployed environment (title); image alt updated live | `docs/SHEMAGH_RENAMING.md` | none (data only) | unit, deployed preview | Replace the six hero photos that have old names baked in; decide Arabic display; confirm Emerald | Photography | Off | n/a |
| 1.17 | n/a | Admin photography without code: direct upload to 25 MB, Replace in place, originals kept, detach-only | Tested locally (parsers, guards; typecheck) | `/admin/media`, `docs/MEDIA.md` | none | unit; **signed-upload round trip not run against live Storage** | One test upload on the preview | 1.11 | Off | n/a |
| 1.18 | n/a | Production environment plan, provider read-only verification, Supabase hibernation finding | Built (document) | `docs/PRODUCTION_ENV_PLAN.md` | none | live read | Approve Vercel Pro and Supabase Pro (confirm final cost) | 1.12 | Off | n/a |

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
| 3.11 | 27 | Hifdh Club relationship | Built (structures) | creator CRM | 022 | unit | Provide real terms | 3.1; founder-provided | Off | `403b4de` |
| 3.12 | 27 | Personalised creator gifting experience (Reachdesk-inspired, original): secure links, gift options, samples, redemption, budgets, inventory, CRM, approved outreach, attribution | In development | gift invites, 021, 022 | 004, 007, 021, 022 | pg (links); pages hidden | Approve after launch | 3.1 | Hidden | `403b4de` |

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
| 5.1 | 30 | B2B Sales Agent, wholesale discovery, CRM, personalised outreach, quotations, bulk opportunities | Not started | model, outreach guardrails skill | new | none | Approve sends | Phase 4 | Off | n/a |
| 5.2 | 30 | Private sample and gifting landing pages | Not started | 3.12 | new | none | Approve | 3.12 | Off | n/a |
| 5.3 | 31 | Supplier Intelligence Agent, comparisons, sample-first procurement, landed cost, product profitability (reuse the founder's research in `docs/PRODUCT_READINESS.md`; do not duplicate the separate Founder Briefing) | Not started | model, 2.2 | new | none | Approve every purchase | Phase 4 | Off | n/a |

## PHASE 6: Steps 32 to 33 (Part 3B)
| ID | Orig step | Requirement | Status | Dependencies | Migrations | Verification | Founder actions | Blockers | Activation | Checkpoint |
|---|---|---|---|---|---|---|---|---|---|---|
| 6.1 | 32 | Inventory intelligence and operational automation | Not started | stock, orders | none known | counting tools exist (pg) | none | Phase 5 | Off | n/a |
| 6.2 | 32 | Customer Support Agent | Not started | email, orders | new | none | Approve replies | Phase 5 | Off | n/a |
| 6.3 | 33 | Financial and Founder Intelligence Agents, connected workflows, production scheduling, monitoring, progressive autonomy, final integration | Not started | 2.2 to 2.6 | new | none | Staged autonomy approvals | Phases 2 to 5 | Off | n/a |

## All 15 agents (each needs genuine workflows, data access, spending controls, approvals, history, failure handling, measurable output; none may be called operational earlier)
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
All 15 are registered and **paused** (`ai_agents`, live). A registry row is not an operational agent.

## One operating system, no disconnected databases
Shared: product catalogue, inventory, orders, customers, payments, finance, expenses, content calendar, media library, creator CRM, affiliates, wholesale CRM, supplier research, gifting, retention, analytics, founder approval centre. New phases extend the existing tables and `/admin` workspace; they add no separate dashboards or databases. Agents exchange information through those tables and the approval centre, never by the founder copying data.

## Product strategy (permanent)
Portable prayer mats stay private for now (TikTok Shop, complimentary customer gifts, private prospecting gifts); no automatic gifting rule without approval. Future products stay private: no speculative dates, countdowns or commitments; a supplier-dependent product is published only after quality, cost, stock, photography and commercial readiness are approved (the readiness gate enforces it). Photography follows the DAOUD reference: realistic product, cinematic light, premium presentation, bold Inter campaign type; real photography stays the source of truth; nothing generated is presented as the product.
