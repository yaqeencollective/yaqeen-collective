# CLAUDE.md — Yaqeen Collective Web Platform

Read this file in full before writing any code. It captures every architectural decision, constraint and convention agreed in previous sessions.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 (`@theme` block, CSS variable injection) |
| Font | Inter (variable, `--font-inter`) primary · Cormorant Garamond (`--font-cormorant`) accent |
| Commerce (current) | Local adapter — `data/catalogue.json` (`COMMERCE_PROVIDER=local`) |
| Commerce (planned) | Supabase adapter (`COMMERCE_PROVIDER=supabase`) |
| Auth / DB | Supabase (`@supabase/supabase-js ^2`) |
| Payments | Stripe Checkout Sessions (`stripe ^17`, `@stripe/stripe-js ^4`) |
| Hosting | Vercel (GitHub → auto-deploy) |
| Repo | https://github.com/yaqeencollective/yaqeen-collective |
| Branch | `main` |

---

## Design system

### Palette
```
--color-background:       #fafafa   (page bg)
--color-surface:          #ffffff
--color-surface-secondary:#f5f5f7
--color-primary:          #1d1d1f   (near-black, Apple-style)
--color-secondary:        #6e6e73
--color-tertiary:         #aeaeb2
--color-border:           #e5e5ea
--color-gold:             #c9a84c   (champagne gold — CTA accent only)
--color-gold-dark:        #a88630
--color-gold-light:       #f5edd0
--color-emerald:          #1f4d3f   (not used yet)
```

Legacy aliases (`--color-ivory`, `--color-charcoal` etc.) are preserved for compatibility.

### Typography rules
- **Inter** for all headings, body, UI. Never `font-serif` for product names or prices.
- **Cormorant Garamond** (italic) only for: hadith quotes, brand tagline ("Worn With Yaqeen."), brand story blockquote.
- Heading hierarchy: `text-4xl font-bold tracking-tight` (h1 pages) · `text-3xl font-bold tracking-tight` (section headings) · `text-sm font-semibold` (product card names).

### Component conventions
- Rounded: `rounded-2xl` (cards/inputs) · `rounded-3xl` (large collection cards) · `rounded-full` (pills/badges/variant buttons).
- Shadows: `shadow-sm` only. Never heavy shadows.
- Transitions: `duration-300` default · `duration-500` for image scale hover.
- Gold is an accent, not a primary colour. Prices are `text-zinc-900`, not gold.

---

## Layout

### Fixed nav
- `fixed inset-x-0 top-0 z-40`
- Transparent when at top + menu closed.
- Frosted glass (`bg-white/92 backdrop-blur-md border-b border-zinc-200/60 shadow-sm`) when `scrollY > 10px`.
- Body has `pt-16` to compensate.

### Hero
- `-mt-16 relative flex min-h-screen flex-col justify-end overflow-hidden bg-black`
- Extends behind fixed nav via negative margin.

---

## Cart architecture (no Shopify)

Shopify cookies are **removed**. Cart lives in:

1. **`src/context/bag-context.tsx`** — React Context + `useReducer`. Actions: `HYDRATE | ADD | REMOVE | UPDATE_QTY | CLEAR | OPEN | CLOSE | TOGGLE`.
2. **localStorage** key `"yaqeen-bag-v2"` — hydrated on mount via `HYDRATE` action (never triggers `isOpen: true`).
3. **`BagProvider`** wraps the entire app in `src/app/layout.tsx`.
4. **`BagDrawer`** (`src/components/bag-drawer.tsx`) — slide-in panel, free-delivery progress bar (£40 threshold from `site.json`), +/- qty, Stripe checkout button.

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
- Accepts `{ items: BagItem[] }`, creates a Stripe Checkout Session server-side.
- Returns `{ url: string }` → client does `window.location.href = url`.
- Graceful fallback: returns HTTP 503 with friendly message if `STRIPE_SECRET_KEY` is missing or `stripe` package not installed.
- Shipping: Free UK (£0) + Standard International (£6.95), 12 allowed countries.
- Success: `/checkout/success?session_id={CHECKOUT_SESSION_ID}`

---

## Supabase

Schema: `supabase/migrations/001_initial_schema.sql`

Tables: `products`, `product_variants`, `product_images`, `product_options`, `collections`, `collection_products`, `site_content`, `orders`, `size_guides`.

RLS enabled on all. Public read policies. Authenticated write (service role bypasses RLS entirely).

Clients:
- `src/lib/supabase/client.ts` — browser singleton (anon key)
- `src/lib/supabase/server.ts` — server client (service role key, no session persistence)

**Not yet wired up** — `COMMERCE_PROVIDER=local` still uses `data/catalogue.json`. Switch to `supabase` once credentials are added.

---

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
src/
  app/
    globals.css              — Tailwind @theme, CSS variables
    layout.tsx               — Inter/Cormorant fonts, BagProvider, BagDrawer, nav, footer
    page.tsx                 — Homepage (hero, trust strip, bestsellers, collections, brand story)
    shop/page.tsx            — All products
    products/[handle]/       — Product detail page
    collections/[handle]/    — Collection listing
    cart/
      page.tsx               — Server wrapper (exports metadata)
      client-cart.tsx        — Client cart page (useBag)
    api/checkout/route.ts    — Stripe Checkout Session POST
    checkout/success/page.tsx
  components/
    nav.tsx                  — Fixed scroll-aware nav
    bag-drawer.tsx           — Slide-in cart panel
    product-card.tsx         — Apple-style card, 3/4 aspect ratio
    add-to-cart.tsx          — Dispatches to BagContext (no server action)
    section-heading.tsx      — Kicker + heading pattern
  context/
    bag-context.tsx          — Cart state (Context + useReducer + localStorage)
  lib/
    commerce/                — Commerce abstraction (local adapter active)
    stripe.ts                — getStripeServer() async helper
    supabase/
      client.ts
      server.ts
data/
  catalogue.json             — Local product/collection data (active)
  site.json                  — Brand config, navigation, shipping thresholds, review stats
supabase/
  migrations/001_initial_schema.sql
```

---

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

- Do not add Shopify back. It is fully removed.
- Do not use `useActionState` for cart operations.
- Do not add `font-serif` to product names, prices, or headings.
- Do not use `new Date()` in server components (causes prerender warning). Use static values or client components.
- Do not commit `.env.local` or any file containing real keys.
- Do not hard-code review content (ratings/text) — only `site.json` aggregate stats.
- Do not declare success because code compiles — verify in the browser.
