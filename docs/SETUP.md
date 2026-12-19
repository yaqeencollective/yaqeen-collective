# Setup — Yaqeen Collective

> The ordered, owner-facing checklist is **`docs/FOUNDER_SETUP.md`** (accounts, keys, approvals). This page keeps the developer commands. Database runbook: `docs/DATABASE.md`. Shopify exit: `docs/SHOPIFY_EXIT.md`.

Everything below is a one-off. Nothing here goes live (DNS, live payments) without sign-off.

## 1. Run locally
```bash
npm install
cp .env.example .env.local   # leave COMMERCE_PROVIDER=local to run with no accounts
npm run dev                  # http://localhost:3000
npm test && npm run typecheck && npm run lint
```

## 2. Supabase (database, auth, media)
1. supabase.com → new project → Settings → API: copy URL, anon key, service-role key into `.env.local` and Vercel.
2. SQL Editor → run `supabase/migrations/001` … `008` in order (see `docs/DATABASE.md`, including the 008 pre-flight).
3. Authentication → create your own user (email + password). Then run once in the SQL editor:
   `insert into admins (user_id, email) select id, email from auth.users where email = 'you@example.com';`
   Only users in `admins` can write to the catalogue, media or site content.
4. Load the catalogue: `node scripts/seed-supabase.mjs` (dry run, prints the target project), then add `--apply`.
5. Set `COMMERCE_PROVIDER=supabase` in Vercel and redeploy.

## 3. Media (photos & videos)
Every replaceable image/video is a *slot* listed in `src/lib/content/slots.ts`. Until a slot has a URL the site shows a branded placeholder.
- Locally: add `{ "kind": "image" | "video", "url": "…" }` under `media` in `data/content.json`.
- Live: upload to the `site-media` / `product-images` bucket and write a `site_content` row, key `media.<slot>` (e.g. `media.home.hero`), value `{"kind":"video","url":"…","mobileUrl":"…","poster":"…","focal":{"x":50,"y":40}}`. Homepage sections, the announcement strip and the nav live in `config.home.sections`, `config.announcement`, `config.nav` rows. Full reference: `docs/MEDIA.md`.
- Product photographs and the hero are already local files (`public/media/`), hash-verified (`npm run health`); nothing depends on Shopify's CDN. Optionally mirror products to Supabase Storage with `node scripts/migrate-shopify-media.mjs --supabase`.

## 4. Stripe
1. dashboard.stripe.com → Developers → API keys. Use **test** keys (`sk_test_…`) first.
2. Add `STRIPE_SECRET_KEY` (+ `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`) in Vercel.
3. Prices are always re-read from the catalogue on the server; the browser only sends variant ids and quantities.
4. Webhook: `POST /api/stripe/webhook` (signature verified, idempotent) records paid orders, takes stock, sends the confirmation. Register it in Stripe with the events in `docs/FOUNDER_SETUP.md` step 10, put the signing secret in `STRIPE_WEBHOOK_SECRET`.

## 5. Vercel
Pushing a branch creates a Preview deployment (noindex). `main` deploys production. Add the env vars to Production and Preview.

## 6. Go-live checklist (needs owner approval)
Live Stripe keys · DNS to Vercel · confirm 301 redirects from old Shopify URLs · only then cancel Shopify.
