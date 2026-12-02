# CLAUDE.md — Yaqeen Collective Web Platform

Read this file in full before writing any code. It captures every architectural decision, constraint and convention agreed in previous sessions.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 (`@theme` block, CSS variable injection) |
| Font | **Calibri**, served as **Carlito** (OFL metric-twin, `--font-sans-face`; real Calibri used first where installed) · Cormorant Garamond italic (`--font-cormorant`, hadith only) |
| Commerce (current) | Local adapter — `data/catalogue.json` (`COMMERCE_PROVIDER=local`) |
| Commerce (ready, untested live) | Supabase adapter `adapters/supabase.ts` (`COMMERCE_PROVIDER=supabase`) + `scripts/seed-supabase.mjs` |
| Auth / DB | Supabase (`@supabase/supabase-js ^2`) |
| Payments | Stripe Checkout Sessions (`stripe ^17`, `@stripe/stripe-js ^4`) |
| Hosting | Vercel (GitHub → auto-deploy) |
| Repo | https://github.com/yaqeencollective/yaqeen-collective |
| Branch | `main` |

---

## Design system — v4 "Monochrome editorial" (v3 → v4: Calibri/Carlito, Arabic mark only, Radix/Embla interactions) (redesign, branch `claude/youthful-edison-vkgmg0`)

`main` still holds the preserved light v1 design; v3 lives on the redesign branch until approved. (v2 "Obsidian" — cards, mihrab arch, floating dock — was superseded after the owner asked for Apple / Revolut / Square / KIC-level restraint.)

### Principles
- Pure black page, crisp white type. **Gold `#c5ac80` is a whisper**: focus ring, text selection, free-delivery progress line, the "Added" tick. Never a fill, never an eyebrow colour.
- **No cards.** Sections are seamless full-width bands separated by space and 1px hairlines (`border-line`). Photography runs edge to edge with **square corners**; only buttons/chips are pills (`rounded-full`).
- No decoration: no mihrab arch, lattice, Arabic glyph watermarks, glass-morphism cards, glow blobs, scroll-lit text. Placeholders are plain dark surfaces (`ui/placeholder.tsx`) with no text.
- Simplicity, consistency, precision. One primary action per screen (white pill, black text — `btn()` in `components/ui/button.ts`); secondary = hairline outline pill.

### Palette (`globals.css` `@theme`)
`ink #000` page · `obsidian #0a0a0a` sheets/placeholders · `snow #fff` type · `silver` white/64% secondary · `ash` white/56% tertiary (AA on black) · `line` white/12% · `gold #c5ac80`.

### Typography
- **Calibri (owner decision, Dec 2026).** Calibri is Microsoft-licensed and can't be web-served, so `--font-sans` = `Calibri, Carlito, …`: devices with Calibri use it, everyone else gets **Carlito** (SIL OFL, metric-compatible, self-hosted by `next/font`). Only weights 400/700 exist, so `--font-weight-medium` is mapped to 400; hierarchy comes from size/colour, not weight. Calibri sets small: the `.t-*` scale and every `text-[Npx]` are ~12% larger than in v3 (body 17–19, nav 16–17, hero 52–120). Tracking is only mildly negative. (Instrument Sans / Inter were rendered and compared in v4 research; replaced at the owner's request.)
- **Logo = the Arabic calligraphic mark alone.** No Latin "YAQEEN" wordmark beside it, no invented tagline copy. `Mark`/`BrandLockup` in `components/logo.tsx` colour `/brand/mark.svg` through a CSS mask (vector-sharp, no JS). The old outlined wordmark `Logo` is retained but unused.
- Scale utilities (don't hand-roll sizes): `.t-hero` (clamp 3.4–11rem, −0.055em, lh .9) · `.t-display` (2.5–6rem, −0.045em) · `.t-title` · `.t-sub` · `.t-lead` (secondary colour) · `.t-body` · `.t-small` · `.t-label` (13px sentence-case label — replaces uppercase gold "kickers").
- **Cormorant Garamond italic ONLY for hadith/scripture.** No Noto Kufi, no other serif.
- Logo = SVG outlined wordmark (`components/logo.tsx`, `lockup` adds COLLECTIVE). Icons = one 1.5px line set (`ui/icons.tsx`).

### Layout tokens
`--bar-h` header height (56/64px) · `--ann-h` announcement height (set from config in `layout.tsx`) · `--pad` gutter (20/40/56px) · `.wrap` max 1440 + gutter · `.top-pad` clears the fixed header · `.section-y` vertical rhythm. Custom utilities that set `display` must live in `@layer components` (otherwise they beat Tailwind's `hidden`).

### Navigation (decision: the floating mobile dock was REMOVED)
The v2 floating tab dock duplicated the header, covered content, collided with the product buy bar, and none of the benchmark sites use one on the web. Now: one fixed bar on every width — wordmark · (desktop) centred links · search · bag · (below `lg`) menu → full-screen menu. Announcement strip collapses on scroll. Header is transparent over the home hero only; solid black elsewhere. Bag = bottom sheet (mobile) / right panel (desktop). Product pages use a pinned bottom buy bar on phones (appears when the main CTA scrolls away).

### Search
`lib/search.ts` (pure, tested) powers the instant overlay (`components/search-overlay.tsx`, index built in `layout.tsx`) and the no-JS-friendly `/search?q=` page (`searchParams` read inside `<Suspense>`).

### Configurable content (no code edits)
Everything on the homepage is **data**: `data/content.json` locally, Supabase `site_content` rows when live (`media.<slot>`, `config.home.sections`, `config.announcement`, `config.nav`). The homepage (`app/page.tsx`) just renders `config.sections` via `components/sections/index.tsx` (types: hero, statement, feature, products, collections, values, closing). Types in `lib/content/types.ts`, validation in `lib/content/sections.ts`, slot registry in `lib/content/slots.ts`. Full reference + video pipeline: **`docs/MEDIA.md`**. To add a section type: extend the `Section` union, `SECTION_TYPES`/`normalizeSections`, and `SectionView`.

### Hero video
`components/ui/hero-video.tsx` (client): poster first, muted/loop/inline autoplay, separate desktop/phone sources (`<source media>`), optional WebM, per-device focal point, poster-only for reduced-motion / Data Saver / ≤3G, pause button. Renditions come from `scripts/encode-hero.sh` (4K master → 1080p + portrait + posters).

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
src/app/            layout (font, header, bag, footer) · page (home = config.sections) · shop · collections/[handle]
                    products/[handle] · search · cart · checkout/success · pages/[slug] · api/checkout
src/components/     nav · search-overlay · logo · bag-drawer · bag-line · bag-summary · product-card (Card/Grid/Rail)
                    quick-add · purchase-panel (options + pinned buy bar) · product-gallery · accordion · category-tabs
                    sections/index (homepage section renderer) · ui/{button,icons,reveal,placeholder,smart-image,media,hero-video}
src/context/        bag-context (external store)
src/lib/            commerce/{index,types,checkout,adapters/{local,supabase}} · content/{index,types,sections,slots}
                    search · supabase/{client,server} · stripe · use-checkout · format
data/               catalogue.json (products) · content.json (media, sections, announcement, nav) · site.json (brand, policies, shipping, review aggregates)
docs/               SETUP.md · MEDIA.md      scripts/  seed-supabase.mjs · encode-hero.sh
supabase/migrations 001, 002      tests/ (vitest: catalogue, checkout, supabase mapping + content merge, bag, search, sections)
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
- Do not put "upload here" text in public placeholders; they must read as quiet negative space.
- Do not reintroduce cards, rounded photo tiles, glass panels, the mihrab/lattice/Arabic-glyph decorations, the floating dock, or gold fills/eyebrows. Gold is a whisper.
- Do not hard-code homepage copy, imagery or ordering in components — put it in `content.json` sections/media (dashboard-compatible).
- Do not serve a raw 4K file as the hero; encode renditions (`scripts/encode-hero.sh`).
- Do not read `searchParams`/`cookies()` outside `<Suspense>` (Cache Components build error — see `checkout/success/page.tsx`).
- Do not use `useActionState` for cart operations.
- Do not use serif (Cormorant) outside hadith/scripture, and do not set heading sizes by hand — use the `.t-*` scale.
- Do not use `new Date()` in server components (causes prerender warning). Use static values or client components.
- Do not commit `.env.local` or any file containing real keys.
- Do not hard-code review content (ratings/text) — only `site.json` aggregate stats.
- Do not declare success because code compiles — verify in the browser.


## v4 additions (this branch)
- **Interactions:** `@radix-ui/react-dialog` for menu/search/bag/zoom viewer (focus trap, scroll lock, Esc); `embla-carousel-react` for product rails + the swipe gallery; bag sheet has pointer-drag-to-dismiss (Vaul pattern re-implemented — Vaul rejected: unmaintained since Dec 2024). Motion library skipped (CSS keyframes suffice). Route fade = `app/template.tsx`.
- **Shop/collections:** `ShopBrowser` (client) — category tabs, in-stock toggle, native sort select over serialised `CardProduct`s (`lib/card.ts`, tested).
- **Product page:** colour swatches link sibling products of the same design (kufis by subtitle, thobes by leading colour word); "Only N left" appears only when the catalogue tracks stock ≤5; rating line uses `site.json` aggregates only; pinned buy bar shows only after the main CTA scrolls *above* the viewport.
- **Homepage:** hero (lossless remux of the owner's video: `public/media/hero/*`, mobile 608×1080 crop focal x≈85%) → `brand` section (large metallic Arabic mark, optional text/CTA) → thobe feature → shemagh rail → collections **index** (editorial rows with counts) → story → values → closing.
- Local assets: `public/brand/mark.{svg,png,webp}`, `src/app/{icon,apple-icon,opengraph-image}.png`, `favicon.ico`.
