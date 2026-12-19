# Customer acquisition engine (Part 2A, Steps 26 and 27)

Built 11 Dec 2026. Read `docs/COST_PRINCIPLE.md` first: everything here is deterministic or manual unless a model call is explicitly listed, and **no model call has ever been made and no money has been spent**.

## Verification levels (state these whenever you report on this area)
| Level | What it covers here |
|---|---|
| Unit | Rule libraries in `src/lib/acquisition/*` (content stages, approvals, claim flags, creator evidence, outreach checks, commission, refunds, gifting economics, Ramadan calendar, commission sync plan): 42 tests in `tests/acquisition.test.ts` |
| Real local PostgreSQL (throwaway cluster, synthetic rows, dropped afterwards) | Migration 022 invariants in `tests/pg/acquisition.test.ts`: approval needs approver, religious needs sources and founder approval, scheduled/published need proof, append-only history, one commission per order, gifts cannot be conditional, admin-only RLS as anon and as a signed-in customer, migration is re-runnable |
| Local tooling run | Carousel PNGs (`scripts/render-deck.mjs`) and the ffmpeg video (`scripts/render-video.mjs`), both inspected visually |
| Type check, lint | `npx tsc --noEmit`, eslint on the new files |
| Local browser, mocked API | `tests/e2e/acquisition.cjs`: calendar, regenerate, carousel preview and real PNG/ZIP downloads, publishing queue, profit, affiliates, accessibility |
| NOT done | Migrations 022 and 023 are **not applied to the live database** (021 is). The screens have not been exercised against a live database or a deployed preview. No genuine model run. Instagram and TikTok are not connected. Migration detail: `docs/PART_2A_MIGRATIONS.md`. Founder list: `docs/PART_2A_FOUNDER_CHECKLIST.md`. |

## What exists
- **Migration 022** (`supabase/migrations/022_acquisition_engine.sql`, additive, re-runnable): `acquisition_settings`, `content_items`, `content_item_versions` and `content_approval_events` (append-only), `content_metrics`, `social_connections` (status only, never tokens), new creator columns (15 stages, evidence, dedupe key), `creator_contacts`, `creator_rights`, `affiliate_terms`, `commission_entries`, `gifting_budget`, `gift_proposals`. RLS on, admin-only through `private.is_admin()`.
- **Libraries** (`src/lib/acquisition/`): `content.ts`, `creators.ts`, `affiliate.ts`, `gifting.ts`, `ramadan.ts`, `ledger.ts`.
- **Routes**: `/api/admin/acquisition` (content calendar and creator CRM), `/api/admin/affiliates` (terms, commission ledger, creator rights, gifting). All use `withAdmin`; every write is audited.
- **Screen**: `/admin/acquisition` (linked from Growth): Content, Creators, Affiliates, Gifting, Ramadan and settings. Not added to the main navigation bar.
- **Tools**: `scripts/render-deck.mjs` (carousel PNGs and a ZIP), `scripts/render-video.mjs` (9:16 MP4), samples in `docs/samples/`. The older Playwright script `scripts/render-carousel.mjs` is unchanged.

## How a piece of content moves
idea, draft, awaiting assets, in production, ready for review, approved, scheduled, published, analysed, archived.
- **Approved** needs the founder, a hook/script/caption, at least one approved asset, no missing footage, products that exist in the catalogue, and no "shop" call to action on a product that is not on sale. Editing an approved item sends it back to review (database trigger) and every version is kept.
- **Religious content** (Quran, hadith, rulings) needs named sources and the founder's own approval, one item at a time. The agent never supplies verses, hadith or rulings that are not already in the product copy. Batch approval skips religious and flagged items.
- **Scheduled** means a platform confirmed a scheduled post. **Published** means a platform confirmed it, or the founder recorded that they posted it by hand after exporting it. Exporting is not publishing, and the screen says so. With neither account connected, nothing can be scheduled.
- Claim flags reuse the Content Agent's rules (no invented figures, superlatives, reviews, first-person claims, availability, delivery, prices).

## Creator pipeline
Stages: discovered, research required, qualified, outreach drafted, approved for outreach, contacted, replied, gift offered, gift claimed, gift delivered, collaboration discussed, partnership agreed, active affiliate, inactive, closed. The system refuses a jump that skips its evidence (two public sources, an approved draft, a logged outbound message, an approved gift, approved affiliate terms).
- A prospect is stored only with at least two public https sources, each with a note saying what it shows. Follower counts, engagement, audience demographics and previous collaborations are recorded as **unavailable** unless a source states them. A business email is kept only if a source note says where it was published. Text containing instructions aimed at an AI is refused.
- Outreach drafts are checked (no gift in return for a post or review, no invented urgency, a clear sender identity, an easy opt-out, no cold email to an unpublished address) and approved by the founder. **Approval does not send anything**; the founder copies it and sends it from support@yaqeencollective.com, then logs the contact. UK PECR and UK GDPR notes are in `docs/claude/commerce-and-operations.md` (outreach) and the `outreach-guardrails` skill.
- Hifdh Club is a founder-provided relationship (`relationship = founder_provided`): see `docs/CREATOR_RESEARCH.md`.

## Affiliates and commission
- Terms are proposed, then approved by the founder (rate, window, optional discount code). One approved set per creator. The code that ends a link is `y` plus eight random characters and never reveals a name.
- `commission.sync` (button: Update from orders) turns paid, attributed orders into **pending** entries on goods only (shipping excluded), after discounts and refunds. One commission per order (database unique key). Refunds reduce it; cancellations void it; if commission was already paid the screen shows the amount to recover. Self-referral (including Gmail dot and plus tricks) is refused; softer signals flag the entry so it needs a deliberate approval.
- **Nothing is paid by code.** "I paid it" records a payment the founder made, with a date and reference.
- Honest limit: the checkout records the order, not when the link was first followed, so the window is enforced by the referral cookie (30 days), not re-checked at sync time.
- Profitability: `contribution()` and `projectAgreement()` in `affiliate.ts` work from the founder's own cost entries; a missing cost shows as missing, never as zero. They are not yet wired into a screen (see "Not built yet").

## Gifting
Founder-set limits (all blank at the start, which blocks approval), costs from `product_costs`, counted stock only, and a hard rule that a gift is never conditional on a post, review or tag. The gifting-led personalised landing page reuses the existing private gift invitations (`gift_invites`, migration 004 and 022 columns `kind`, `intro_note`, `proposal_id`). **It is prepared in the data model and not activated** (`gifting_landing_enabled` is false and no route reads it).

## Ramadan 2027
Expected start Mon 8 Feb 2027 (the 7 Feb evening sighting; UK may be a day later), Eid al-Fitr 9 or 10 Mar 2027. These are estimates from public calendars, stored as expected, `dates_confirmed = false`; the founder confirms after the moon sighting. The checklist in Ramadan and settings is built from those dates and contains no prices, deadlines or urgency; stock-dependent steps say so.

## Cost
Zero recurring cost added. No paid research, image, video, prospecting, scheduling or CRM service. Model use is only the existing Content Agent (Haiku 5.5, 300p/month, 50p/day, 20p per run, paused). Higgsfield, Instagram and TikTok API: see `docs/SOCIAL_INTEGRATIONS.md`.

## Added 12 Dec 2026 (second Part 2A pass)
All of this is local code with unit and real-PostgreSQL tests; the dashboard was exercised in a **local browser with a mocked API** (`tests/e2e/acquisition.cjs`, 46 checks, 1440 and 390 wide, axe clean). Not run against the live database (022 and 023 are not applied) and not on a deployed preview.
- **Calendar from the Content Agent:** the weekly pack becomes dated, editable, unapproved drafts (`src/lib/acquisition/pack-items.ts`), de-duplicated, with a guard against a second scheduled pack in a week. **Regenerate one section** (hook, caption, script, call to action) makes one small `generate()` call, checks style and claims, records the run, and never saves: you accept it by editing. Not run with a real model.
- **Carousel studio** (tab): choose a calendar carousel, edit slides, layout, background, our own product photograph, preview, download one slide (PNG) or all (ZIP), save to the calendar, mark ready, approve. Drawn on the server with next/og in Inter, no model, no cost. Fonts and photos are traced into the route for Vercel (`next.config.ts`); the Vercel render itself is unverified until a preview deploy.
- **Rules agents (no model, no cost):** Social Media (queue by lane, export is not a post, record confirmed publication only), Affiliate (partner monitor: owed, clawbacks after refunds, loss-making terms, unknown profit), Ramadan (readiness, lead times, unknown lead time counts as a risk, unavailable products never advertised as available). Each writes a report to the approval centre.
- **Creator Discovery Agent** (model, Haiku tier, paused): you give up to six public https pages; the code reads them (robots.txt respected, never Instagram or TikTok), the model suggests candidates, then every source, quote, link and contact is checked against the pages actually read before a prospect is saved as "Discovered". At most two model calls per run. It contacts nobody and stores no audience figure. Tested with a mocked provider and mocked pages. No prospect exists yet.
- **Performance, profit and partners:** manual results entry (a number nobody entered is "unavailable", never zero; estimates are excluded from totals), marketing profit that stops at "Incomplete" when a cost is missing, partner monitor, Ramadan panel, publishing routes.
- **Content rights** (migration 023, not applied): ownership and per-use permissions on library media; third-party media without recorded repost and edit permission, or past expiry, is excluded from production use. Editor in the library screen.

**Deployed preview (level: deployed, unauthenticated only):** commit `ee1b6c2` built and went READY on the existing Vercel preview (so the production build, including the carousel route, compiles on Vercel). The acquisition page is served noindex, and `/api/admin/acquisition/carousel` and `/api/admin/acquisition/insights` answer 401 "Sign in required" without a session. **Not verified on the deployment:** a signed-in session, the live database (022 and 023 not applied), a carousel render on Vercel (needs sign-in), any model run.

## Not built yet (carried forward, not dropped)
- Instagram and TikTok official publishing and metrics collection (manual entry works; needs developer apps).
- Personalised gifting landing pages (data model exists, not activated, by instruction).
- A real model run of any agent (needs the Anthropic key).
- Podcast and sponsorship tracking beyond the templates in `docs/CREATOR_RESEARCH.md`.
- Live verification of 022 and 023, and of the Vercel carousel render.
