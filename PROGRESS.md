# PROGRESS.md — Yaqeen Collective

Last updated: 2026-12-02  
Branch: `main`  
Latest commit: `e598620` — feat: complete platform rebuild — Supabase + Stripe, no Shopify

---

## Completed

### Platform rebuild (2026-12-02)
Full removal of Shopify. New stack: Next.js 16 + Supabase + Stripe + Tailwind 4.

**Design system**
- [x] Apple-inspired palette: `#1d1d1f` / `#6e6e73` / `#e5e5ea` / `#c9a84c` gold
- [x] Inter (variable font, all weights) as primary — replaces DM Sans
- [x] Cormorant Garamond kept for tagline / hadith / brand story only
- [x] `globals.css` rewritten with Tailwind 4 `@theme` block and CSS variables
- [x] `rounded-2xl` / `rounded-3xl` component system, `shadow-sm` only

**Navigation**
- [x] Fixed position nav (`z-40`)
- [x] Transparent at top → frosted glass (`bg-white/92 backdrop-blur-md`) on scroll > 10px
- [x] Mobile hamburger with slide-down menu
- [x] Bag icon with item count badge, opens BagDrawer

**Homepage**
- [x] Hero: full-bleed video bg (`opacity-55`), gradient overlay, `-mt-16` to extend behind nav
- [x] "Worn With Yaqeen" heading (Inter heavy), gold pill CTA, ghost "Our story" button
- [x] Trust strip: ★4.97 rating / free UK delivery / 14-day returns / worldwide shipping
- [x] Bestsellers grid (ProductGrid, 4 items)
- [x] Collections grid: dark `rounded-3xl` cards with gold shimmer radial gradient
- [x] Brand story: serif italic blockquote

**Cart (no Shopify)**
- [x] `BagContext` — React Context + `useReducer` + localStorage (`yaqeen-bag-v2`)
- [x] `BagDrawer` — slide-in panel, free delivery progress bar (£40 threshold), +/- qty, remove
- [x] `AddToCart` component dispatches to context (no server action, no Shopify cookie)
- [x] Cart page: server wrapper + `ClientCart` client component
- [x] Checkout button POSTs to `/api/checkout` → redirects to Stripe hosted checkout

**Stripe**
- [x] `/api/checkout` route — creates Stripe Checkout Session server-side
- [x] 2 shipping options: Free UK (£0), Standard International (£6.95)
- [x] 12 allowed shipping countries (GB, US, AU, CA, DE, FR, NL, BE, AE, SA, MY, SG)
- [x] Graceful fallback if `STRIPE_SECRET_KEY` not set (HTTP 503, friendly message)
- [x] `/checkout/success` confirmation page

**Supabase**
- [x] Browser client (`src/lib/supabase/client.ts`)
- [x] Server client (`src/lib/supabase/server.ts`, service role)
- [x] Full schema migration (`supabase/migrations/001_initial_schema.sql`):
  - Tables: products, product_variants, product_images, product_options, collections, collection_products, site_content, orders, size_guides
  - RLS on all tables, public read, authenticated write
  - `updated_at` triggers on products + orders
  - Default `site_content` rows (hero heading, video URL, announcement bar)

**Product / collection pages**
- [x] Product detail: image gallery, sticky sidebar, variant buttons, accordion details, hadith card
- [x] Collection listing: heading with product count, ProductGrid
- [x] Shop all page

**Infrastructure**
- [x] `.env.example` with all required vars documented
- [x] `package.json` updated: `@supabase/supabase-js ^2`, `stripe ^17`, `@stripe/stripe-js ^4`
- [x] `docs/SETUP.md` updated (remove Shopify, add Supabase/Stripe instructions — **to do**)
- [x] Node.js 26.14.0 installed on dev machine
- [x] `npm install` completed (403 packages, 0 vulnerabilities)
- [x] Dev server running: `http://localhost:3000`
- [x] Verified in browser: hero, trust strip, bestsellers, collections, bag drawer, product page

**Design quality verified**
- Hero video + frosted nav scroll effect ✓
- Product images loading from catalogue.json ✓
- Bag drawer: add item, qty controls, delivery progress bar ✓
- Footer: dark bg, gold italic tagline, all columns ✓

---

## Outstanding tasks

### Must do before go-live

| Task | Notes |
|---|---|
| **Push to GitHub** | Commit `e598620` (+ CLAUDE.md/PROGRESS.md) is local. Run `git push origin main` |
| **Create Supabase project** | supabase.com → new project → copy URL + anon key + service role key |
| **Run SQL migration** | Supabase Dashboard → SQL Editor → paste `supabase/migrations/001_initial_schema.sql` |
| **Create Stripe account** | dashboard.stripe.com → get test keys first (`pk_test_` / `sk_test_`) |
| **Add env vars to Vercel** | Project → Settings → Environment Variables (see `.env.example`) |
| **Set up Stripe webhook** | Vercel URL + `/api/webhooks/stripe` → add `STRIPE_WEBHOOK_SECRET` |
| **Write Stripe webhook handler** | `src/app/api/webhooks/stripe/route.ts` — record paid orders to Supabase `orders` table |
| **Update docs/SETUP.md** | Remove Shopify references, add Supabase + Stripe setup steps |

### Next development phase — Admin dashboard (`/admin`)

The Supabase schema is ready. Admin UI needs building:

- [ ] Supabase Auth login (email/password) protecting `/admin`
- [ ] Product management: list / create / edit / delete products + variants
- [ ] Image upload to Supabase Storage (`product-images` bucket)
- [ ] Collection management
- [ ] Order view (read-only, Stripe is source of truth)
- [ ] Site content editor (hero heading, announcement bar, video URL via `site_content` table)

### Future phases

- [ ] Supabase commerce adapter (`src/lib/commerce/adapters/supabase.ts`) — switch `COMMERCE_PROVIDER=supabase`
- [ ] Judge.me reviews integration (API, not hard-coded text)
- [ ] Customer accounts (Supabase Auth on storefront)
- [ ] Wishlist (Supabase table, auth-gated)
- [ ] Announcement bar editable via admin → `site_content` table
- [ ] TikTok Shop / Instagram product feed
- [ ] Klaviyo / marketing automation
- [ ] AI agents (CRM, personalisation)

---

## Design reference

The target quality level is **Hifdh Club app** (deep rounded cards, clean milestone timelines, bottom nav, forest-green palette as a reference for polish — not colour). Match Apple.com + Monzo.com in terms of whitespace discipline and typographic precision.

---

## Security notes (never break)

- Shopify token was `server-only`. Now replaced by Stripe/Supabase secret keys — same rule applies. No `NEXT_PUBLIC_` prefix on secrets.
- `.env*` git-ignored except `.env.example`.
- Preview deployments: `noindex` via `robots` metadata.
- Review content: never hard-code. Only `site.json` aggregate stats (`average`, `count`). Actual review text via Judge.me API only.
