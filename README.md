# Yaqeen Collective — website

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Shopify Storefront API (checkout stays on Shopify during migration).

## Run locally

```bash
npm install
cp .env.example .env.local   # COMMERCE_PROVIDER=local works with no keys
npm run dev                  # http://localhost:3000
npm test                     # catalogue + redirect tests
npm run build
```

## How it's organised

- `data/catalogue.json` — verified snapshot of the Shopify catalogue (1 Dec 2026). Editorial copy lives here.
- `data/site.json` — brand copy, navigation, FAQ, policies, shipping facts.
- `src/lib/commerce/` — the **only** place that talks to a commerce backend.
  - `types.ts` — provider-neutral types the UI uses.
  - `adapters/local.ts` — reads the snapshot (dev/previews, no checkout).
  - `adapters/shopify.ts` — Storefront API: products, collections, cart, Shopify checkout URL.
  - Add `adapters/medusa.ts` or `adapters/stripe.ts` later and switch with `COMMERCE_PROVIDER` — no UI changes.
- `next.config.ts` — permanent redirects from every old Shopify URL.
- `docs/MIGRATION_MANIFEST.md` — Stage 1 audit.
- `docs/SETUP.md` — accounts, keys and deployment steps.

## Security

- The Shopify token is server-only (`server-only` import, no `NEXT_PUBLIC_` prefix).
- `.env*` files are git-ignored except `.env.example`.
- Preview deployments are `noindex` (see `src/app/robots.ts`).
