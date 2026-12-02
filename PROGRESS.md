# PROGRESS.md — Yaqeen Collective

Last updated: 2026-12-02
Working branch: `claude/youthful-edison-vkgmg0` (premium redesign, **awaiting owner approval**)
Preserved version: `main` @ `35efa42` (light v1 design) — untouched.

---

## Redesign v2 "Obsidian" — status: built, verified in browser, awaiting approval

### What changed
- **Identity**: pure-black canvas, charcoal surfaces, soft-white Inter typography, champagne-gold accents only. Typographic wordmark. Signature motif = softly lit **mihrab arch + faint 8-point lattice** (used for all placeholders). No serif except hadith.
- **Navigation**: desktop slim glass bar; mobile top bar + full-screen menu + **floating tab dock** (Home · Shop · Story · Bag); bag is a bottom sheet (mobile) / floating panel (desktop).
- **Home**: cinematic hero (video slot) → Apple-style scroll-lit statement → thobe spotlight → shemagh snap rail → asymmetric collections bento → proof numbers (from `site.json` aggregates only) → story → closing CTA.
- **Shop**: sticky pill filters (instant, pre-rendered panels), lead card + grid, one-tap quick add.
- **Collections**: big title, sibling pills, lead-card grid.
- **Product**: swipe gallery (mobile) / stacked stage (desktop), pill options, **sticky buy bar**, segmented Overview/Details/Size guide/Delivery, hadith card, "you may also like" rail. Mobile has no dock here; back button instead.
- **Bag / cart / success / 404 / About / FAQ / policies** all redesigned; bag cleared after successful payment.

### Hardening done on the way
- **Checkout no longer trusts browser prices** (previously the client sent amounts to Stripe). Server re-prices from the catalogue, rejects unknown/sold-out variants. Tested.
- **Hydration bug fixed** (React #418 with a saved bag): bag moved to `useSyncExternalStore`.
- Build error on `/checkout/success` (`searchParams` outside Suspense) fixed.
- Dead Shopify code removed (adapter, cart actions, cart cookie); docs/README/.env.example updated.

### Dashboard foundation (architecture only — UI not built yet)
- `supabase/migrations/002_dashboard_foundation.sql`: `admins` allow-list + `is_admin()` (old policy let *any* signed-in user write), stock (`inventory_quantity`), `status`/`kind`/`tags`/`metadata` for gifting boxes / personalised gifts / TikTok Shop, `media_assets`, public `product-images` + `site-media` buckets with admin-only upload.
- `adapters/supabase.ts` live adapter + `scripts/seed-supabase.mjs` (dry-run verified: 14 products, 27 variants, 6 collections).
- **Media slots** (`lib/content/slots.ts`, `data/content.json`, `site_content` rows): every photo/video on the site is replaceable without code; empty slots show branded placeholders. The slot registry is what the dashboard's upload tiles will be generated from.

### Verified
- `next build` clean (38 pages), `tsc`, `eslint`, `vitest` (37 tests) all pass.
- Rendered in Chromium at iPhone 14 Pro and 1440×900: home, shop (+filters), collections, product (+sticky bar, size select), bag add/qty, cart, menu, FAQ, About, 404. No console/page errors, no horizontal overflow.

### Known limitations / honest caveats
- **Real product photos were not seen**: the build sandbox cannot reach `cdn.shopify.com`, so all imagery was verified as placeholders. Check photo cropping/contrast on the Vercel preview; white-background photos will sit in dark rounded tiles (intended). If they look wrong, tweak `object-cover`/tile background in `product-card.tsx`.
- Hero video and product images are still hosted on Shopify's CDN → **re-upload to Supabase Storage before cancelling Shopify**.
- Supabase adapter and migration 002 are unit-tested (mapping) but **not run against a live project** (no credentials).
- Stripe checkout not exercised live (no keys); validation + error paths are tested.
- Fonts load from Google at build time (Inter, Cormorant, Noto Kufi Arabic).
- The old `Worn With Yaqeen.` capitalisation was normalised to `Worn with Yaqeen.` (sentence case).
- Copy added by the redesign (all editable): statement line, three About values, section headings. No review text, ratings beyond `site.json` aggregates, or new claims.

---

## Needs owner action (nothing here was done without you)

| Task | Notes |
|---|---|
| **Review the Vercel preview** of this branch | Push creates a Preview deployment if the Vercel↔GitHub integration is on. Approve → merge to `main`. |
| Create Supabase project, run migrations 001 + 002, add yourself to `admins` | See `docs/SETUP.md` |
| Seed catalogue, set `COMMERCE_PROVIDER=supabase` | `node scripts/seed-supabase.mjs` |
| Stripe test keys → Vercel env vars | Live keys only when you approve go-live |
| Upload photos/videos | Slots listed in `src/lib/content/slots.ts` |

## Next phases

1. **Founder dashboard `/admin`** — Supabase Auth login (gated by `admins`), products/variants/prices/stock, image + video upload to Storage, collections ordering, site-content + media-slot editor, read-only orders.
2. Stripe webhook `/api/webhooks/stripe` → record paid orders, decrement stock.
3. Judge.me reviews (API only — never hard-coded text).
4. Gift boxes / personalised gifts (use `products.kind` + `metadata`), customer accounts + CRM, TikTok Shop feed, marketing automation, AI agents.
5. Go-live (owner approval): live Stripe, DNS → Vercel, verify redirects, then cancel Shopify.

---

## Security notes (never break)
- No secret keys with `NEXT_PUBLIC_`; `.env*` git-ignored except `.env.example`.
- Never trust client prices/availability. Writes to the catalogue are admin-only (RLS via `is_admin()`).
- Preview deployments are `noindex` (`robots.ts`).
- Review content: only `site.json` aggregates; real reviews via Judge.me API only.
