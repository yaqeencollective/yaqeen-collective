# Archive 3: Winter, Gifting, Ramadan foundation and Part 4 independent commerce

Verbatim archive of the old PROGRESS.md (lines 265-354 at the 9 Dec 2026 commit). Current state is in `PROGRESS.md`; nothing here was reworded.

## Winter Collection, Yaqeen Gifting and the Ramadan launch foundation (Dec 2026)
Brief: the heavyweight Moroccan hooded djellaba (Winter Collection), a Build Your Own Gift Box configurator, availability states, a waiting list and an admin "Ramadan Launch" dashboard, with **no payment for anything upcoming and no unfinished purchasing deployed**. Audit and staged plan: `docs/WINTER_GIFTING_PLAN.md`. Commits `be61dfd`, `164aa71`, `f6af11b`, `1f2ee6a`, `beb9f78` (plus the docs commit that follows) on `claude/youthful-edison-vkgmg0`.

### Implemented
- **Brand architecture (owner's message):** Yaqeen Clothing (thobes, winter djellabas, eventually abayas), Yaqeen Essentials (Qurans, prayer mats, practical accessories), Yaqeen Heritage (premium shemaghs and kufis), Yaqeen Gifting (personalised and curated gift boxes). `lib/ranges.ts` + three range collections in `catalogue.json` (descriptions are the owner's purpose lines) + footer "Ranges" column. Gifting links to `/gifts`.
- **Availability states** (`lib/availability.ts`, derived, never stored): Coming Soon, Launching Soon, In Stock, Low Stock, Sold Out, Pre-order. Sold Out is only reachable from a *live* product, so a product that has never launched cannot read Sold Out. Pre-order only when `preorderEnabled` is explicitly true. Applied to cards, the product page, search, the sitemap (upcoming products omitted), the Google feed (omitted), JSON-LD (no offers) and `noindex` on upcoming product pages.
- **Upcoming products:** Heavyweight Moroccan Hooded Djellaba (Obsidian Black, Charcoal Grey, Desert Taupe; provisional £54.99 to £59.99, labelled provisional), a Premium Hardcover Quran and a Turkish prayer mat (gift-box pieces). Product page shows colour/size choice plus the early-access form; **no price commitment, no Add to bag, no delivery promise**.
- **Waiting list:** `POST /api/waitlist` (validated server-side, honeypot, separate marketing-consent tick, dedupe, identical answer for repeats, 503 when Supabase is absent, never claims an email was sent). Captures email, product, colour, size, gift selections, date, consent. `lib/email.ts` queues to `email_outbox` and sends through Resend only if `RESEND_API_KEY` + `EMAIL_FROM` are set (neither is).
- **`/winter`:** Coming Soon landing, three colour concepts, early access. **`/gifts`:** four curated boxes (The Essentials, The Gentleman, The Heritage, The Royal; women's and couples' marked "Planned"). **`/gifts/build`:** configurator (box, Quran, prayer mat, kufi, shemagh, Saudi thobe, winter djellaba; sizes, colours, personal message up to 240 characters, preview, instant total, capacity bar with "Switch to the Large" suggestion). Hijab and abaya categories exist in the model and render "Coming later".
- **Gift engine** (`lib/gifts/engine.ts`): one pure module run in the browser (preview) and on the server (authoritative). Genuine savings only (configured discount; default 0 so no saving is shown). Bundle components expand to variant ids and merge with single lines for shared-SKU stock.
- **Checkout is gated, not built out:** `purchasingEnabled` (gift settings, default **false**) and each box's `purchasable` are enforced server-side; a bundle with either off gets 409, and unknown or tampered boxes never get 200. The Stripe webhook route exists but is inert (no secret, no commit). Add-to-bag for a box appears only when everything is purchasable and available; today the summary offers early access instead.
- **Stock (migration 007, tested in real Postgres via PGlite):** `reserve_stock` / `commit_reservation` / `release_reservation` / `commit_checkout` / `available_units`, `checkout_holds`, `order_bundles` (components, variants, quantities and message stored with the order), `waitlist_entries`, `gift_boxes`, `gift_presets`, `gift_settings`, `launch_items`, `launch_settings`, `email_outbox`. RLS admin-only; functions `service_role` only.
- **Admin `/admin/launch`:** Supabase Auth sign-in; every API route verifies the bearer token and the `admins` allow-list server-side (`requireAdmin`); writes validated (`admin-validate.ts`) and written to `audit_log`; `/admin` is `noindex` and disallowed in robots. Sections: waiting list (view, filter, CSV export), popular colours/sizes/gift combinations, estimated demand (people x an *assumed* conversion %, labelled as an assumption), supplier and quote tracking, landed cost, proposed retail, gross and contribution margin, incoming vs actual stock, budget against the £300 plan (committed vs planned), gift boxes/presets/settings, availability switches.
- **Photography slots** (`winter.hero|studio|editorial|detail`, `gifts.hero|box|editorial|detail`; briefs in `docs/PHOTOGRAPHY_BRIEF.md`). `Media` shows a "Concept preview" label whenever an asset is flagged `preview`. **No concept photography was supplied and none was generated**, so every slot is empty and the optional bands render nothing (no empty rectangles).

### Tested
- Unit: **250/250** (availability, gift engine incl. browser/server parity, waitlist API, bundle checkout, launch maths, adapter mapping, stock SQL in PGlite). `tsc` clean, eslint 0 errors.
- Browser (local production build, no database, no Stripe): new `tests/e2e/winter.cjs` **55/55** (`npm run e2e -- winter`): upcoming PDP never sold out and not buyable, colour/size registration and the honest 503, `/winter`, range collection, `/gifts`, configurator preset, capacity refusal and upgrade, message counter, bag stays empty, admin closed without a session, tampered bundle refused, bad waitlist bodies 400, sitemap/feed/robots. Also green: journey + motion + resilience **242/242**, seo **22/22**, a11y + layout **35/35** across 24 routes (two real axe findings fixed: gallery tile name, builder label mismatch).
- Lighthouse (mobile, simulated, median of 3): `/winter` 96, `/gifts/build` 94, djellaba page 89. The djellaba figure is low only because its LCP is a text element and the simulation adds render delay (observed LCP 0.86 s in the same run); it has no photograph. Lab data only.

### Not verified (be explicit)
- **Live Supabase, Stripe, Resend: never exercised.** SQL is tested in PGlite (a real Postgres engine, but single-connection, so true parallel contention is not exercised; the row-lock design is by construction). Waitlist, admin, holds and the webhook have unit/route tests with mocks only.
- Gift box add-to-bag and Stripe checkout with a bundle were **not** run in a browser (purchasing is off by design); they are covered by unit tests.
- Admin was only visually checked through a temporary fixture (since deleted); it cannot render data without Supabase Auth.

### Remaining work
1. Supabase project: run migrations 001 to 007 (007 edits the `orders` shape from 005; reconcile if 005 was applied with data), set env vars, verify admin sign-in and waitlist end to end.
2. Resend (or chosen provider) account, sender domain (SPF/DKIM), then confirmation email copy.
3. Real photography (slots above), then optionally flag any interim image `preview: true`.
4. Pre-order UI on the product page (the state exists; the purchase path is deliberately not built).
5. Women's and couples' presets (data-ready, marked Planned), hijab and abaya products.
6. Stripe test-mode run of the webhook, then stock holds under real concurrency.
7. Measure real box and product sizes, replace the provisional capacities.

### Decisions needing owner approval
- **Placeholder data to confirm or replace:** djellaba price range £54.99 to £59.99, colours, size run; Quran and prayer mat products (titles, prices, pack units); box capacities (Medium 10 / Large 16 / Grand 22 units, max 5/7/9 pieces) and per-piece pack units (**provisional, unmeasured**); gift box packaging price £0; preset contents.
- **Assumptions in the launch maths:** card fee (bps + fixed), packaging and postage per order, demand conversion %. All editable in the admin; all labelled as assumptions.
- **Navigation:** "Gifts" is in the primary nav; Winter is in the footer only (it is not buyable). Confirm.
- **Switching purchasing on** is a deliberate, separate step (`purchasingEnabled`, per-box `purchasable`, per-product lifecycle `live` + `purchasable`, `preorderEnabled`). Nothing here switches any of them on.
- **Email provider** choice (Resend is what the adapter speaks).
- **Migration 007 changes** to the `orders` table and to `002` (admin write policies); review before running on a live project.
- Whether to commission concept imagery (it would always be labelled "Concept preview", never confirmed stock).


## Part 4 (Steps 22-23): independent commerce, founder dashboard, Shopify exit (Dec 2026)
Branch `claude/youthful-edison-vkgmg0`. Nothing was purchased, no live payment, order, email, DNS or Shopify change was made, and purchasing switches are all still off.

### Checkpoints
| Hash | Milestone |
|---|---|
| `433654f` | Migration 008 + real-PostgreSQL concurrency and RLS suites |
| `396e324` | Stripe checkout + webhook (idempotent), shipping config, rate limits, email templates |
| `69e9fef` | Founder dashboard (overview, orders, stock, products, photography, people, settings) |
| `16530f1` | Live shipping settings drive all copy; contact flow; safe seed; Shopify import tooling; DB-backed reviews |
| `9065c2b` `60912aa` | Health check; Shopify exit, founder setup, database, domain, costs, policy, operations docs |
| `ec9f411` | Overview shows failed payment events and email status |
| `c9e9a58` | CLAUDE.md and DESIGN.md Part 4 standards |

### Test results on the final code (measured this session)
| Level | Result |
|---|---|
| `tsc --noEmit` | clean |
| `eslint` | 0 errors, 24 warnings (test files only) |
| Unit (`npx vitest run`) | 22 files, **292 passed**, 56 skipped (the real-Postgres files, which need `PG_TEST_URL`) |
| Real local PostgreSQL (`bash scripts/pg-test.sh --mutate`) | **56/56** (concurrency, RLS as real roles, webhook idempotency); mutation check: removing the `reserve_stock` row lock makes the concurrency tests fail |
| Browser, local production build, no database/Stripe (`npm run e2e -- journey layout a11y motion resilience gesture step17 winter seo hero`) | **430/430** |
| Browser, fixture builds (`admin` on :3102 with a fake Supabase URL and fabricated session; `stress-*` on :3101 plus real catalogue) | **219/219** |
| `npm run health` (no credentials) | 0 errors; database layer reported as skipped, not passed |
Not run: Firefox/WebKit (not installed here); real iPhone/Android; Vercel preview (behind login); anything against live Supabase, Stripe or Resend. **No Safari or iPhone compatibility is claimed.**

### Verification levels, per area
| Area | Verified at | Not verified |
|---|---|---|
| Stock and orders SQL, concurrency | Real local Postgres, parallel connections | Supabase's own Postgres build; populated-data upgrade 007→008 |
| Webhook handler | Real Postgres + synthetic Stripe events, signature path unit-tested | Real Stripe delivery, test-mode run |
| Checkout validation, shipping, gift bundles | Unit + route tests, local browser | Stripe Checkout session creation with real keys |
| Dashboard | Unit (parsers), fixture-backed browser (screens, a11y, mobile fit), RLS tests | Real Supabase Auth sign-in; real data |
| Email | Templates unit-tested; outbox behaviour; Resend adapter by contract | Any real send; SPF/DKIM/DMARC; deliverability |
| Shopify import and seed | Unit tests on synthetic CSVs; dry-run default | Run on the real exports |
| Media independence | 19/19 images local, sha256 verified (`npm run health`) | Supabase Storage upload |
| Policies | Consistency audit (`docs/POLICY_AUDIT.md`) | Legal review (owner) |

### Outstanding (owner or later), none is silently assumed done
1. Owner: Shopify exports, Supabase project and migrations 001-008, admin user, Stripe test keys and webhook, email domain (`docs/FOUNDER_SETUP.md`, in order).
2. Owner: Privacy policy and Terms text; confirm returns/shipping wording (`docs/POLICY_AUDIT.md` P1-P11); real shipping price, threshold, delivery estimate (`/admin/settings`); real stock counts and SKUs.
3. Dev after 1: dry-run migrations on a staging project, test-mode order end to end (`docs/OPERATIONS.md` section 3), populated-data upgrade test, add privacy/terms pages, scheduled `npm run health`.
4. Still placeholders: gift capacities (10/16/22) and £0 box price; djellaba price/colours; £60 / £3.95.
5. Real-device pass (`docs/DEVICE_CHECKLIST.md`); Firefox/WebKit run if available.
