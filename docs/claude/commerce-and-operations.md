# Commerce, Stripe, Supabase, launch, VAT, reviews and founder dashboard (moved verbatim from CLAUDE.md)

Reference file. CLAUDE.md holds the standing rules and an index; this file holds the detail. Nothing in it was reworded when it was moved (verified by `scripts/verify-claude-split.py`).

## Cart architecture (no Shopify)

Shopify cookies are **removed**. Cart lives in:

1. **`src/context/bag-context.tsx`** — a tiny external store (pure `bagReducer` + localStorage `"yaqeen-bag-v2"`) read with **`useSyncExternalStore`** (server snapshot = empty bag). Do NOT go back to hydrating in a `useEffect`: it causes React #418 hydration mismatches inside Suspense boundaries. Actions: `HYDRATE | ADD | REMOVE | UPDATE_QTY | CLEAR | OPEN | CLOSE | TOGGLE`; qty capped at 10; `ADD` opens the sheet.
2. `BagProvider` is a pass-through wrapper (kept for API stability).
3. **`BagDrawer`** — sheet/panel, free-delivery progress (threshold from `lib/settings.ts`, provisional), shared `BagLine`, Stripe checkout via `useCheckout`.

```ts
export type BagItem = {
  variantId: string; productHandle: string; productTitle: string;
  variantTitle?: string; price: { amount: string; currencyCode: string };
  image?: { url: string; alt: string }; quantity: number;
};
```

---

## Stripe checkout

- **API route**: `POST /api/checkout` (`src/app/api/checkout/route.ts`)
- Accepts `{ items: [{ variantId, quantity }] }` only. **Prices are never trusted from the browser**: `buildCheckoutLines()` (`lib/commerce/checkout.ts`) re-prices from the catalogue, rejects unknown/sold-out variants, merges duplicates, caps qty.
- Returns `{ url: string }` → client does `window.location.href = url`.
- Graceful fallback: HTTP 503 with a friendly message if `STRIPE_SECRET_KEY` is missing. Cancel URL → `/cart`. Success page clears the bag.
- Shipping: Free UK (£0) + Standard International (£6.95), 12 allowed countries.
- Success: `/checkout/success?session_id={CHECKOUT_SESSION_ID}`

---

## Supabase

Migrations: `001_initial_schema.sql` then **`002_dashboard_foundation.sql`** (run both in the SQL editor).

- 002 adds the `admins` allow-list + `is_admin()`; **all writes are admin-only** (001's "any authenticated user can write" was unsafe once customer accounts exist). Also: `status`/`kind`/`tags`/`metadata` on products (gifting boxes, personalised gifts, TikTok Shop later), `inventory_quantity` (null = untracked), `sku`, `media_assets`, and public buckets `product-images` + `site-media` with admin-only upload.
- Clients: `lib/supabase/client.ts` (browser, anon), `lib/supabase/server.ts` (service role, server only).
- `adapters/supabase.ts` maps rows → the provider-neutral `Product` type (unit-tested in `tests/supabase-adapter.test.ts`). **Not yet exercised against a live project** — no credentials in the build environment.
- Seed: `node scripts/seed-supabase.mjs --dry` / without `--dry`.
- Variant ids differ between providers (`local-variant-…` vs UUID): a bag saved before switching provider will be told an item is "no longer available".

## Part 2 (stress testing, SEO, media, performance; Dec 2026)
Details: `docs/PART2.md` (brief), `docs/SEO.md`, `docs/PERFORMANCE.md`, `docs/MEDIA.md` (image audit, shoot priorities, 4K readiness), `docs/DEVICE_CHECKLIST.md`, `DESIGN.md` 13.10, `PROGRESS.md` (exact state).
- **Stress suite:** `tests/e2e/stress.cjs` (groups `stress-content|bag|interaction|pinned-bar|failures|compat`). Content tests need the fixture build on :3101 (see DESIGN 13.10); everything else uses :3100. `pkill -f next-server` kills ALL servers (main, stress, baseline): restart every one you need.
- **SEO:** `src/lib/seo.ts` (metadata + JSON-LD helpers), `src/lib/redirects.ts` + `data/redirects.json` (Shopify map; `:path+` never `:path*` or `/cart` loops), previews noindex. Product `offers` only when `STRIPE_SECRET_KEY` is set; ratings only from genuine `data/reviews.json`. Nothing submitted to Search Console or Merchant Center.
- **Media:** catalogue photographs are local (`public/media/products/`, `data/media-manifest.json`); no Shopify CDN dependency. Hero poster is a `<picture>`; `url4k`/`webm4kUrl` are optional and need a genuine 4K master.
- **Rules learned:** never fill-forward a transform animation on a wrapper that holds `position: fixed` children; checkout validates before consulting Stripe; reviews are read only through `lib/reviews-source.ts`.

## Winter Collection, Gifting and Ramadan launch (Dec 2026)
Plan and audit: `docs/WINTER_GIFTING_PLAN.md`; status, tests, decisions: `PROGRESS.md`. Standing rules:
- **Nothing upcoming can be bought.** Products carry `lifecycle` (`concept|coming_soon|launching_soon|live`), `purchasable`, `preorderEnabled`; states are derived in `lib/availability.ts` (never stored). Sold Out exists only for `live` products. Gift boxes need `purchasingEnabled` (gift settings, default false) AND the box's `purchasable`; enforced in `/api/checkout` (409), never only in the UI. Do not switch any of these on without the owner.
- **Brand ranges** (`lib/ranges.ts`): Clothing, Essentials, Heritage, Gifting. Use the owner's purpose lines; no invented copy.
- **Gift engine** (`lib/gifts/engine.ts`) is pure and shared by browser and server; the server is authoritative and the browser sends only box id, variant ids/quantities and the message. Demand merges across single lines and bundles (shared SKUs). Savings are computed from config, default 0.
- **Waiting list** (`/api/waitlist`, `components/waitlist-form.tsx`): separate marketing-consent tick, honeypot, 503 without Supabase, never claims an email was sent. Email goes through `lib/email.ts` (outbox; Resend only with `RESEND_API_KEY` + `EMAIL_FROM`).
- **Stock** is SQL (migration 007: reserve/commit/release, checkout holds, order bundles) and untested against a live project; the Stripe webhook route is inert.
- **Admin** `/admin/launch`: Supabase Auth in the browser, every `/api/admin/*` route calls `requireAdmin` (bearer token + `admins` allow-list), writes go through `admin-validate.ts` and `audit_log`; noindex, disallowed in robots.
- **Media:** winter/gifts slots render only when filled; an asset flagged `preview` always shows "Concept preview". Never generate or invent product imagery.
- Tests: `npm run e2e -- winter` (55 checks, runs against a build with no database/Stripe); unit tests in `tests/waitlist-api.test.ts`, `gift-checkout.test.ts`, `launch.test.ts`, `winter-gifts.test.ts`, `supabase-adapter.test.ts`.


## Part 4 (Steps 22-23, Dec 2026): independent commerce, founder dashboard, Shopify exit
Status, verification levels and every open item: `PROGRESS.md` (Part 4). Owner checklist: `docs/FOUNDER_SETUP.md`. Other docs: `docs/SHOPIFY_EXIT.md` (A/B/C, exact exports), `docs/DATABASE.md` (migration order, 008 pre-flight, RLS checks), `docs/DOMAIN_CUTOVER.md`, `docs/COSTS.md`, `docs/POLICY_AUDIT.md`, `docs/OPERATIONS.md` (health check, webhook retry, test-mode run, AI-OS foundations). Standing rules:
- **Nothing here has touched a live Supabase, Stripe or Resend account.** Never say checkout, email or the database "works" beyond what a test actually exercised; state the verification level (unit, real local Postgres, local browser with fixtures, test service, deployed preview, real device, live).
- **Orders and stock (migration 008):** orders are written only by the verified Stripe webhook (`src/app/api/stripe/webhook/route.ts` → `lib/stripe-events.ts` → `commit_checkout`), idempotent on `stripe_session_id`; events are claimed with `claim_webhook_event` (`new|retry|duplicate`); a failure answers 500 so Stripe retries. Stock changes only through SQL functions (`reserve_stock`, `commit_checkout`, `release_reservation`, `adjust_inventory`, `receive_incoming`, `record_refund`, `set_fulfilment`); shared SKUs are locked, never read-then-written in JS. Concurrency is proven on real Postgres (`bash scripts/pg-test.sh --mutate`; PGlite cannot prove it).
- **Shipping and commercial numbers have one source**: `config.shipping` (dashboard `/admin/settings`, defaults `data/site.json`), read through `lib/shipping-settings.ts` (`getShippingConfig()` cached, `loadShippingConfigFresh()` for checkout). UK only, international off, no delivery estimate, `approved:false` by default. Delivery copy in FAQ/policies/product page uses `{{tokens}}` from `lib/settings.ts`; never write a literal delivery time, price or country list in copy.
- **Admin:** every `/api/admin/*` route uses `withAdmin` (`lib/admin-route.ts`) and writes `audit_log`; inputs go through `lib/admin-commerce.ts` parsers; uploads are byte-sniffed, originals kept in the private `media-originals` bucket; deletes detach only. The service-role key never reaches the browser. Standards: `DESIGN.md` section 9.
- **Public forms** (contact, waitlist, subscribe, interest, enquiry, gift claim, checkout) have DB-backed rate limits (`lib/rate-limit.ts`, fail-open), honeypots and size limits; none implies marketing consent; none claims an email was sent unless one was.
- **Email:** `lib/email.ts` (outbox, Resend REST only when `RESEND_API_KEY` + `EMAIL_FROM`), templates in `lib/email-templates.ts` (transactional only, no promotions, no delivery promises, html + text). From the shared support address, never a personal one. Do not touch DNS; SPF/DKIM/DMARC steps are in `docs/FOUNDER_SETUP.md`.
- **Shopify data tooling:** `scripts/seed-supabase.mjs` (dry run by default, add-only), `scripts/shopify-import.mjs` (products|customers|orders|reviews, dry run by default; consent is reported, never assumed; imported reviews are `pending`), `scripts/migrate-shopify-media.mjs`. Customer or order exports never go in git (`/private-exports/`, `*.customers.csv`, `*.orders.csv` are ignored; the health check fails if tracked).
- **Health:** `npm run health` (repo/data always; database with credentials in the shell; `--url` probes a deployment; `--json` for scheduling). Run before every deploy decision.
- **Tests added:** `tests/pg/*` (56, real Postgres: `npm run test:pg`), `tests/admin-commerce.test.ts`, `tests/seed-safety.test.ts`, `tests/shopify-import.test.ts`, `tests/e2e/admin.cjs` (build recipe in its header; fixture-backed, cannot prove real sign-in).
- Still forbidden without the owner's explicit approval: purchases, live payments, genuine orders, DNS changes, merging to `main`, cancelling Shopify, switching purchasing on, activating the 10% incentive, emailing real customers.


## VAT, payment methods and Checkout branding (Dec 2026)
Details: `docs/VAT.md`, `docs/STRIPE.md`. Standing rules:
- **Yaqeen is NOT VAT-registered.** `STRIPE_AUTOMATIC_TAX` stays unset; no VAT is charged separately; never write "VAT-inclusive", "includes VAT", a VAT number or "VAT invoice" in customer copy until HMRC has registered the business and the owner approves. Stripe Tax code stays, dormant. Never register or switch tax on automatically.
- **VAT monitor** (`/admin/vat`, `lib/vat-monitor.ts` pure + tested, `lib/vat-data.ts`, migration 009): one source per channel (website = paid live `orders`, Shopify history = `historical_orders`, others = `sales_ledger`); thresholds are config (`config.vat`), never literals in components. It only warns.
- Irrecoverable supplier and import VAT are real costs while unregistered (`launch_items` per-unit fields, `landedCostPence`).
- **Payment methods are an in-code allowlist**: `CHECKOUT_PAYMENT_METHODS` (card incl. Apple Pay and Google Pay, link, revolut_pay) in `lib/payment-methods.ts`; `payment_method_types` no longer exists in the API. Anything else (Klarna, Amazon Pay, delayed-settlement methods such as Bacs/SEPA) is off; checkout fails closed if Stripe returns another method. Do not add a method that does not confirm at payment time (45-minute stock hold). Adaptive Pricing stays off, GBP only.
- **Checkout branding** (`lib/checkout-branding.ts`): black, white button, pill, Inter, the white mark via `STRIPE_CHECKOUT_LOGO_URL`. No gold in Checkout. The hosted page has never been rendered from the sandbox (host blocked); do not claim how it looks.
- `stripe` SDK is 23.x (API 2026-11-18.endive): promotion codes use `promotion: { type: "coupon", coupon }`.


## Part 4D (Dec 2026): Insights, Growth, legal drafts, referral credit
Status and the preserved Steps 28-33 notes: `docs/ROADMAP_24_33.md` (read first; Steps 28-33 original text is missing, ask the owner). Rules: migrations from 015 on must be additive, with no drop/delete/truncate/update/cascade (`tests/migration-safety.test.ts`; the database tool asks the owner to approve anything destructive-looking). Legal text lives in `data/legal.json`, gated by `approved` and the entity fields (`lib/legal.ts`); never publish it unapproved. Referral credit (`lib/referral.ts`, `creditCreator` in `lib/stripe-events.ts`) only credits Agreed/Active creators, once per order, and never fails the webhook; commission is never paid automatically. Insights and Growth are admin-only (`withAdmin`), honest about missing data (no profit without costs, no creators without migration 015). No agent, model call, scheduler, post or payout exists: do not describe any as working.


## Reviews and customer trust (Dec 2026, permanent requirement)
Design and status: `docs/REVIEWS.md`. Rules: no paid review platform and no Shopify; never author or edit reviews; show a product rating only from that product's own genuine reviews (`lib/review-stats.ts`), never the shop-wide aggregate and never Google reviews; "Verified purchase" only where the source stated it; never hold back a review for being critical (moderation criteria in `lib/review-moderation.ts`, shown at `/reviews`); do not store Google review text (store only the Place ID and approved product links; check Google's current terms, the sandbox cannot read them); no incentives or satisfaction filtering for Google invitations; review requests follow `lib/review-schedule.ts` (confirmed delivery plus 3 days, one reminder after 7, suppress cancelled/refunded/opted-out) and `review_settings.requests_enabled` stays false until the founder approves and tests; customer photos private until approved; migration 016 is additive. Not built yet: submission page, request runner and email, Reviews dashboard, Google API, AI review intelligence.


## Agents and scheduling (Dec 2026, Steps 24-25)
`lib/agents/*` (schedule, digest, data, runner), `/api/cron/agents` (closed without `CRON_SECRET`), `vercel.json` (daily wake-up), Insights ops `run`/`schedule`. Only agents with `AGENT_ENGINES[key] === "rules"` can run: today `insights` (weekly report, deterministic, £0, files a `report` approval and emails the owner only on schedule). `content|creators|wholesale|ramadan` are `model` agents: they refuse to run until a provider and a spend cap exist; never describe them as working. Agents propose only; nothing is sent to customers, posted or paid. **Google Reviews are deferred by the owner: do no Google work.** Details: `docs/OPERATIONS.md` section 7, `PROGRESS.md` Part 4F.
