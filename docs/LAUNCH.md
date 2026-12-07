# Commerce launch readiness (input for Part 4)

> **Superseded in part by Part 4 (Dec 2026).** Current status of every blocker: `PROGRESS.md` (Part 4) and the A-F report. Live checklist for the owner: `docs/FOUNDER_SETUP.md`. Shopify exit: `docs/SHOPIFY_EXIT.md`. The table below is kept as the original statement of the problem.

Status as of Part 3 (Dec 2026). The storefront is complete as a design and front-end build; it is **not** a live shop. Everything below is separated into what must exist before taking a real order and what can follow.

## A. Essential before launch (blockers)

| # | Blocker | Current state | What is needed | Owner |
|---|---|---|---|---|
| 1 | Live Supabase | Adapter, migrations 001-005 and seed script exist; **never run against a live project** | Create project, run migrations in order, seed (`scripts/seed-supabase.mjs --dry` first), set the three Supabase env vars on Vercel, set `COMMERCE_PROVIDER=supabase`, verify every page | Owner creates project; dev verifies |
| 2 | Stripe Checkout | Route `/api/checkout` re-prices server-side and validates; returns 503 without keys. Webhook **not built** | Stripe account + keys, webhook endpoint (`checkout.session.completed`) that records the order and clears stock, test-mode full run, then live keys | Owner (account, keys); dev (webhook) |
| 3 | Orders and inventory | No order table is written; `inventory_quantity` is read only | Orders written from the webhook, stock decremented atomically, oversell guard, order status flow | Dev |
| 4 | Founder dashboard | Content and catalogue are files or raw Supabase rows; migration 002 has the `admins` allow-list but no UI | Secured admin (Supabase Auth + `is_admin()`): products, stock, orders, content sections, media upload | Dev; owner decides scope |
| 5 | Genuine reviews | None shown by design; `data/reviews.json` empty; importer `scripts/import-judgeme.mjs` ready | Export from Judge.me, import, verify; only then do ratings appear | Owner supplies export |
| 6 | Customer communications | No email is sent anywhere (forms store to Supabase or answer 503) | Transactional email provider (order confirmation, shipping), sender domain (SPF/DKIM), consented marketing flow | Owner picks provider |
| 7 | Permanent media storage | Photographs and hero video are in the repo / `public/` | Upload to Supabase Storage (buckets exist in 002) or keep in repo deliberately; hero video weight decision in `docs/PERFORMANCE.md` | Owner + dev |
| 8 | Shopify historical data | Untouched, not cancelled | Export customers, orders, products, discount history before any cancellation; decide what is migrated vs archived | Owner |
| 9 | Domain migration | Redirect map prepared (`data/redirects.json`); nothing submitted | DNS cut-over on the owner's approval, Search Console, sitemap submission, 301 verification on the live host | Owner |
| 10 | Legal pages | Shipping and returns exist as provisional copy; no privacy, terms or legal notice | Owner-supplied copy (UK consumer rights, GDPR privacy, cookie notice if analytics on) | Owner |
| 11 | Shipping values | `£50` free threshold (provisional, from 7 Dec 2026), `£3.95` UK standard are **placeholders** in `data/site.json` | Real carriers and prices; international zones and the £6.95 Stripe rate to match | Owner |
| 12 | Live deployment verification | All testing is a local production build; the Vercel preview is behind login | Open the deployed URL (owner turns off preview protection or shares a link) and repeat the e2e suite against it with `E2E_BASE` | Dev after owner access |

### A2. Winter Collection and Gifting (added Dec 2026)
| # | Blocker | State | Needed |
|---|---|---|---|
| 13 | Migration 007 never run on a live project | SQL tested in PGlite only | Run 001 to 007 in order; check `orders` reconciliation with 005; run the stock functions against real concurrency |
| 14 | Waiting list and admin untested live | 503 without Supabase by design | Supabase env vars, one admin row in `admins`, sign-in test, submit and export a registration |
| 15 | Email | Adapter queues to `email_outbox`; nothing sends | Provider account + sender domain; set `RESEND_API_KEY` and `EMAIL_FROM` |
| 16 | Sourcing facts | Djellaba price, colours, sizes, box capacities, pack units are placeholders | Quotes, samples, measurements entered in `/admin/launch` |
| 17 | Photography | All winter/gifts slots empty | Shoot per `docs/PHOTOGRAPHY_BRIEF.md` |
| 18 | Purchasing switches | All off | Owner enables lifecycle `live`, `purchasable`, gift `purchasingEnabled`, box `purchasable`, and only after a Stripe test-mode run of the webhook |

## B. Strongly recommended soon after launch

- Stripe-webhook-driven purchase analytics and consent banner (`lib/analytics.ts` is ready, off by default).
- Google Merchant Center submission of `/feeds/google.xml` once prices are final.
- Photography shoot per `docs/PHOTOGRAPHY_BRIEF.md` (current catalogue images are branded poster graphics; see `docs/MEDIA.md`).
- Real-device pass using `docs/DEVICE_CHECKLIST.md` (iOS Safari, Android Chrome, Firefox).
- Backups and a restore test for Supabase; error monitoring.

## C. Optional improvements

- Wishlist / back-in-stock alerts, gifting flows (gate is built, hidden until validated), wholesale pricing, Ramadan and occasion pages, welcome incentive (off until the owner approves).
- Genuine 4K hero master (source is 1080p; never upscale).

## Rules to keep through Part 4

No unsupported ratings, no invented reviews or copy, no activation of live payments, DNS change, merge to `main` or Shopify cancellation without the owner's explicit approval. Never state that Stripe or Supabase is operational until it has been exercised end to end.
