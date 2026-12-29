# Master completion checklist (28 Dec 2026, rebuilt from all 100 founder messages)
Levels: **B**uilt (code exists) · **T**ested (automated, with the evidence level) · **D**eployed to production · **A**ctivated (switched on) · **V**erified operational (observed doing useful work). A dash means not reached. "Operational" is claimed only where V is shown.

## Winter Collection
| Requirement | B | T | D | A | V | Notes |
|---|---|---|---|---|---|---|
| Public /winter-drop, 12 concept photos, Black/Grey/Navy swatches, 4 photos per colour, swipe, zoom, concept label | Y | browser | Y | Y | **Y** | Desktop and mobile Chromium on the live site, 28 Dec |
| Size buttons, size guide, Find my size (provisional lengths labelled) | Y | browser | Y | Y | **Y** | Live; chest/shoulder hidden until supplied |
| Size guide + purchasing plan editable in admin | Y | unit | Y | Y | - | Admin screens not clicked through live |
| Free registration (email, colour, size; optional name; separate marketing consent; intent question) | Y | unit, browser (local), real DB | Y | **closed** | - | Waiting for your privacy approval |
| Registration confirmation email | Y | unit (mock mailer) | Y | closed | - | Sends on first real registration |
| Early-access £49.99 discount: single-use links, expiry, no stacking, admin stats | Y | unit | Y | closed | - | Public page promises nothing yet; add copy at registration opening |
| Pre-order checkout (£44.99, per-variant capacity, delivery note) | Y | unit + real PostgreSQL + synthetic events | Y | closed | - | No Stripe-hosted payment run yet (blocked, see below) |
| Pre-order confirmation email, refund releases capacity, expiry releases | Y | real PostgreSQL | Y | closed | - | |
| Catalogue corrected (Navy Blue, one price) | Y | real data check | Y | Y | Y | Variant ids preserved |
| Post-registration upgrade prompt to paid pre-order | - | - | - | - | - | Not built: only meaningful once pre-orders open |
| Stripe test purchase / failed card / refund end to end | - | - | - | - | - | **Blocked** on your Stripe reconnect, webhook bypass and staging keys (docs/STAGING_SETUP_STEPS.md) |
| Staging database (isolated, free) | Y | schema applied | n/a | Y | partly | Preview not yet pointed at it |

## Website and operations
| Requirement | B | T | D | A | V |
|---|---|---|---|---|---|
| Storefront, bag, search, collections, pages, reviews page, community (Yaqeen List), notify-me | Y | unit/browser | Y | Y | partly (home, shop, community, cart 200) |
| Checkout and bag (guest, Stripe) | Y | unit, real PG | Y | **closed** (test key on Production by design) | - |
| Shipping UK + international, returns text | Y | unit | Y | Y | - |
| Order emails (confirmation, shipping), webhook idempotency | Y | real PG | Y | closed | - |
| Gift boxes, gifting | Y | unit | Y | closed | - |
| Hydration error #418 on mobile home | - | - | - | - | **Open** (could not reproduce from logs; needs a device trace) |
| Real product photography | n/a | | | | **Founder** |
| Giveaway (Phase 1E) | - | - | - | - | Not started; needs privacy and promotion-law review |
| Uptime monitor, private repo | - | - | - | - | Optional, not built |

## Agents (15). Only "V" means it has run and produced a usable output
| Agent | Workflow | B | T | D | A | V | Output |
|---|---|---|---|---|---|---|---|
| insights | weekly report, waiting-list demand | Y | unit/PG | Y | Y | **Y** | 6 runs |
| operations | site health, purchasing plan | Y | Y | Y | Y | **Y** | 4 runs; site-health check fixed 28 Dec |
| finance | profit snapshot | Y | Y | Y | Y | **Y** | 2 runs (0 orders so nothing to analyse) |
| supplier | supplier watch, quote comparison | Y | Y | Y | Y | **Y** | 2 runs (no supplier quotes entered) |
| wholesale (B2B) | CRM follow-ups, prospect discovery | Y | Y | Y | Y | **Y** | 3 runs; 2 prospects found; 0 drafts (no published emails) |
| content | weekly content plan (model) | Y | Y | Y | Y | **Y** | 2 runs, about 3p; the packs are stale pre-Winter |
| founder | daily briefing | Y | Y | Y | Y (daily 07:00 UTC) | **Y** | First run 28 Dec: flagged 1 prospect reply owed |
| seo | technical SEO audit | Y | Y | Y | Y (weekly) | **Y** | 6 of 6 public pages pass; no keyword data (Search Console not connected) |
| reviews | review summary | Y | Y | Y | Y (weekly) | **Y** | 29 published, average 4.97, 2 waiting for moderation |
| retention | retention plan (aggregate) | Y | Y | Y | Y (weekly) | Y (honest empty state) | 1 customer on record, 0 repeat |
| affiliate | partner monitor | Y | Y | Y | Y (weekly) | Y (honest empty state) | No partners on file; commission table needs migration 022 |
| ramadan | readiness countdown | Y | Y | Y | Y (weekly) | **Y** | Ramadan expected 8 Feb 2027 (42 days), prep steps due |
| creators | creator shortlist (model) | Y | Y | Y | paused | - | Needs migration 022 (you approve) and the Anthropic key run |
| social | publishing queue | Y | partly | Y | paused | - | Posts nothing by design |
| support | draft replies (model) | Y | partly | Y | paused | - | No inbound messages yet |

## CRM, email, dashboard
| Requirement | B | T | D | A | V |
|---|---|---|---|---|---|
| Unified people view by email, segments, TEST contact exclusion | Y | unit | deploying | Y | - |
| Outreach CRM, drafts, approvals, Gmail read+draft only, landing links | Y | PG | Y | Y | partly (Gmail connected earlier; no live send by design) |
| Email workflows beyond transactional (welcome, discount delivery, launch, closing reminder, payment failure, back-in-stock, retention) | templates only | unit | Y | **sending OFF** | - |
| Today dashboard: approvals, outreach, Winter demand, restock, runs | Y | unit | Y | Y | - |
| Today sales panels: today / 7 days / pre-orders / average order / recurring costs / top sellers | Y | typecheck | deploying | Y | - |
| Profit per order | - | - | - | - | **Needs product costs entered** |
| Approval backlog reviewed, 19 stale rejected, record kept | Y | n/a | n/a | Y | Y |

## Genuine remaining dependencies (you)
Privacy approval (opens free registration) · Stripe reconnect + webhook bypass + staging keys · correspondence address (terms/Stripe) · supplier sizes, cost, delivery window, refund wording · stock counts and product weights · real photos · migration 022 approval for creator discovery. Earlier messages I cannot access verbatim: only the 100 recorded in this session transcript; earlier sessions are covered by their summaries.

## Email design system and copy (added 28 Dec 2026)
| Requirement | B | T | D | A | V |
|---|---|---|---|---|---|
| Premium dark editorial design system v2 (soft-white transparent logo, photography pre-blended into black, A/B/C compositions, price block, colour previews, labelled unsubscribe, plain-text alternative) | Y | unit + rendered in Chromium (mobile, desktop) | Y | Y | test email (version B) sent to founder's test mailbox; not yet seen in Gmail or Apple Mail |
| Winter registration confirmation redesigned (approved copy, preference summary, concept-imagery caption, no raw URL) | Y | unit | deploying | Y | pending founder's review |
| Pre-order launch email (price tiers, delivery, sizes, colours only from verified offer; scarcity only from real capacity) | Y | unit | deploying | not sent: pre-orders closed | - |
| Welcome, early access, restock, launch, Ramadan, retention, review request, reactivation restyled and rewritten | Y | unit | deploying | marketing sending OFF | - |
| Order, pre-order, dispatch, refund, contact and wholesale mail wrapped in the branded frame (dark-mode safe) | Y | unit | deploying | Y | - |
| Permanent voice standard saved (docs/EMAIL_STYLE_GUIDE.md) and appended to every model call | Y | unit | deploying | Y | - |
| Admin > Emails: edit subject, preview text, headline, greeting, copy, photograph, button, footer; mobile and desktop preview; test send to own address | Y | unit | Y | Y | not clicked through live (needs your sign-in) |
| Reusable named templates and draft campaigns in admin | - | - | - | - | not built |
| Payment failure, abandoned checkout, discount delivery, product announcement, delivery update templates | not yet (need events and consent rules) | - | - | - | - |
| Cashmere | Not added to any copy: no supplier has confirmed it. Logged as a product-development and supplier-discovery request. | | | | |

## Status 28 Dec 2026, evening
- Production redeployed (e4193c7) after the Supabase key was restored; verified: 18 products on /shop, checkout closed (503), Version D assets live.
- Staging preview: isolated (1 synthetic product), registration journey verified on staging, Stripe sandbox checkout under test (sandbox key saved by founder; preview redeployed to pick it up).
- Live payment activation: see docs/LIVE_PAYMENT_ACTIVATION.md.

## Stripe sandbox test matrix (staging database, preview deployment, 28 Dec 2026)
| Test | Result | Evidence |
|---|---|---|
| Hosted checkout starts, server price, delivery shown | Pass | £44.99 + £3.95 = £48.94, Stripe Sandbox page |
| Successful card, redirect to "Test order only" | Pass (founder, phone) | Order #1001 paid |
| Webhook delivery to the protected preview | Pass | evt processed once, no error |
| Pre-order confirmation email | Pass | delivered via Resend, dark branded, pre-order wording, delivery estimate |
| Declined card creates no order | Pass | only #1001 exists |
| Capacity allocation, sold-out refusal, release on expiry | Pass | holds released by expired events |
| Last unit, three simultaneous checkouts | Pass | 1 session, 2 refusals |
| Partial refund £10, then full refund £38.94 | Pass | two charge.refunded events processed once each; order refunded 4894; allocation released |
| Early-access link: £49.99, single use, in-progress lock, bad token | Pass after fix | hold line 4999; two bugs fixed (link blocked by pre-order gate; refused request kept the claim) |
| Discount stacking | Verified in code (allow_promotion_codes off for early-access and pre-orders); not clickable in sandbox UI |
| Duplicate webhook on the real endpoint | Pending: founder to use "Resend" on one event in Stripe |
| Standard in-stock product purchase to payment | Pending: needs a phone payment (the checkout session starts correctly) |
| Mobile checkout | Winter page and bag verified on mobile Chromium; Stripe page not testable here |

## Community and growth system (29 Dec 2026)
Status key: B built, T tested, D deployed, A activated, V verified live.

| Item | B | T | D | A | V | Notes |
|---|---|---|---|---|---|---|
| /community page: first name, interests, separate unticked consent, source/campaign/referral capture | yes | staging browser | yes | yes (collection of data follows COLLECT_CUSTOMER_DATA) | staging | consent version `2026-12-29.1` stored with the wording |
| Double opt-in: confirmation email and confirm page; marketing only for `subscribed` | yes | staging (email delivered, link confirmed) | yes | yes | staging | one email, no marketing before the tap |
| Preference centre `/community/preferences/[token]` and unsubscribe | yes | staging | yes | yes | staging | topics and interests stored on the subscriber |
| WhatsApp links (Admin > Community) and `/go/whatsapp/[channel|group]` click log | yes | staging | yes | links NOT set (founder supplies) | staging | clicks are not members; nothing is invented |
| Giveaway system (draft, approve, free web entry, manual Instagram entry, duplicate block, auditable random draw, winner and fulfilment tracking) | yes | unit and staging API | yes | no giveaway exists or is approved | staging | terms template is a DRAFT for founder review |
| Community and growth admin screen (subscribers, sources, WhatsApp clicks, winter registrations and codes, sends, tagged-link orders) | yes | typecheck, API on staging | yes | yes | not logged-in verified | open/click rates not shown (no Resend webhook) |
| Order-confirmation and Winter page invitations to the community | yes | build | yes | yes | no | quiet text links, no pop-ups |
| Configurable promotion engine (min spend, products, stacking, dates) | NO | | | | | next phase; the Winter £5 registration code and Stripe welcome codes remain |
| Email marketing studio expansion, campaign sends, segments for campaigns | partly (templates, overrides, audience counts exist) | | | no bulk sending | | drafts and test sends only |
| Winter carousel / story / WhatsApp creative assets | NO | | | | | next phase, from the ten concept images |
| Agents extended for community drafts | NO | | | | | next phase |
