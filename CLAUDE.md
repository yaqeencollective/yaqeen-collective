# CLAUDE.md — Yaqeen Collective Web Platform

Read this file in full before writing any code. It captures every architectural decision, constraint and convention agreed in previous sessions.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 (`@theme` block, CSS variable injection) |
| Font | Inter (`--font-inter`) · Cormorant Garamond italic (`--font-cormorant`, hadith only) · Noto Kufi Arabic (`--font-kufi`, decorative) |
| Commerce (current) | Local adapter — `data/catalogue.json` (`COMMERCE_PROVIDER=local`) |
| Commerce (ready, untested live) | Supabase adapter `adapters/supabase.ts` (`COMMERCE_PROVIDER=supabase`) + `scripts/seed-supabase.mjs` |
| Auth / DB | Supabase (`@supabase/supabase-js ^2`) |
| Payments | Stripe Checkout Sessions (`stripe ^17`, `@stripe/stripe-js ^4`) |
| Hosting | Vercel (GitHub → auto-deploy) |
| Repo | https://github.com/yaqeencollective/yaqeen-collective |
| Branch | `main` |

---

## Design system — v2 "Obsidian" (redesign, branch `claude/youthful-edison-vkgmg0`)

`main` still holds the preserved light v1 design; v2 lives on the redesign branch until approved.

### Palette (tokens in `globals.css` `@theme`)
```
ink #000 (page) · obsidian #080808 · charcoal #141414 (cards/sheets) · raised #1c1c1c · lift #262626
snow #f5f5f5 (type) · silver #a1a1a1 (secondary) · ash #6b6b6b (tertiary)
gold #c5ac80 (champagne — accent ONLY: kickers, progress, selected states, badges)
line rgba(255,255,255,.08)
```
Primary buttons are **snow-white pills with black text** (`btn()` in `components/ui/button.ts`); gold is never a large fill except the "Added" confirmation and order-confirmed tick.

### Typography
- **Inter** for everything (`.display` huge/tight for hero, `.headline` for sections, `.kicker` gold caps label).
- **Cormorant Garamond italic** ONLY for hadith/scripture. **Noto Kufi Arabic** only for the decorative يقين glyph (footer, 404, statement kicker).
- No serif on product names, prices or headings.

### Shapes & motion
- Cards `rounded-[28px]`–`rounded-[2.75rem]`, buttons/chips `rounded-full`, hairline `ring-hair` instead of shadows. Glass = `.glass` (blur + 84% charcoal).
- iOS-style easing `--ease-ios`, `--ease-out-expo`. Scroll reveal (`<Reveal>`), Apple-style word reveal (`<TextReveal>`), sheet-up bag, snap rails. All respect `prefers-reduced-motion`.

### Navigation model (mobile-first, "native app")
- Desktop: slim top bar (wordmark, links, Bag pill), glass on scroll. Pages start with their own top padding (hero extends behind the bar).
- Mobile: top bar + round menu button → full-screen menu; **floating tab dock** (`dock.tsx`: Home · Shop · Story · Bag). Dock is hidden on `/products/*` and `/cart`, where the sticky **buy bar** (`purchase-panel.tsx`) takes over.
- Bag = bottom sheet on mobile, floating right panel on desktop. Adding to bag opens it.

### Placeholders & replaceable media
- Every photo/video is a **media slot** (`src/lib/content/slots.ts`). Empty slot → `<Placeholder>` (lit mihrab arch + faint lattice, deliberately text-free). `<Media slot=…>` renders the founder asset; `<SmartImage>` falls back to the placeholder if any image fails to load.
- Text/media overrides: `data/content.json` locally; Supabase `site_content` rows (`text.<key>`, `media.<slot>`) when `COMMERCE_PROVIDER=supabase`.

## Cart architecture (no Shopify)

Shopify cookies are **removed**. Cart lives in:

1. **`src/context/bag-context.tsx`** — a tiny external store (pure `bagReducer` + localStorage `"yaqeen-bag-v2"`) read with **`useSyncExternalStore`** (server snapshot = empty bag). Do NOT go back to hydrating in a `useEffect`: it causes React #418 hydration mismatches inside Suspense boundaries. Actions: `HYDRATE | ADD | REMOVE | UPDATE_QTY | CLEAR | OPEN | CLOSE | TOGGLE`; qty capped at 10; `ADD` opens the sheet.
2. `BagProvider` is a pass-through wrapper (kept for API stability).
3. **`BagDrawer`** — sheet/panel, free-delivery progress (£40 from `site.json`), shared `BagLine`, Stripe checkout via `useCheckout`.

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

## Environment variables

See `.env.example`. Copy to `.env.local` for local dev (never commit `.env.local`).

```
COMMERCE_PROVIDER=local
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_SITE_URL=https://yaqeencollective.com
```

**Security rules (never break these):**
- No Stripe/Supabase secret keys with `NEXT_PUBLIC_` prefix.
- `.env*` files are git-ignored except `.env.example`.
- Preview deployments are `noindex`.
- Never hard-code review text — only aggregate stats from `site.json`. Actual reviews via Judge.me API only.

---

## Key files

```
src/app/            layout (fonts, nav, dock, bag, footer) · page (home) · shop · collections/[handle]
                    products/[handle] · cart · checkout/success · pages/[slug] · api/checkout
src/components/     nav · dock · bag-drawer · bag-line · bag-summary · product-card (Card/Grid/Rail)
                    quick-add · purchase-panel (options + sticky buy bar) · product-gallery · product-tabs
                    category-tabs (shop filter) · wordmark · ui/{button,icons,reveal,text-reveal,placeholder,smart-image,media}
src/context/        bag-context (external store)
src/lib/            commerce/{index,types,checkout,adapters/{local,supabase}} · content/{index,slots}
                    supabase/{client,server} · stripe · use-checkout · format
data/               catalogue.json (products) · content.json (editable text + media slots) · site.json (brand, policies, shipping, review aggregates)
supabase/migrations 001, 002      scripts/seed-supabase.mjs      tests/ (vitest: catalogue, checkout, supabase mapping, bag)
```

## Next.js 16 patterns (critical — deviating causes build errors)

```ts
// Page props — params and searchParams are Promises
export default async function Page({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
}

// Server action imports in client files — type-only
import type { BagItem } from "@/context/bag-context";

// No useActionState for cart — replaced with Context dispatch
```

---

## What NOT to do

- Do not add Shopify back. It is fully removed (adapter, cart actions, cart cookie deleted). Product photos/hero video still use Shopify-CDN URLs until re-uploaded to Supabase Storage.
- Do not trust prices/availability from the client. Do not hydrate the bag in an effect (see Cart).
- Do not put "upload here" text in public placeholders; they must read as design.
- Do not use large gold fills; gold is an accent.
- Do not read `searchParams`/`cookies()` outside `<Suspense>` (Cache Components build error — see `checkout/success/page.tsx`).
- Do not use `useActionState` for cart operations.
- Do not use serif (Cormorant) outside hadith/scripture.
- Do not use `new Date()` in server components (causes prerender warning). Use static values or client components.
- Do not commit `.env.local` or any file containing real keys.
- Do not hard-code review content (ratings/text) — only `site.json` aggregate stats.
- Do not declare success because code compiles — verify in the browser.
