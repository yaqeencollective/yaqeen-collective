# CLAUDE.md — Yaqeen Collective Web Platform

Read this file in full before writing any code. It captures every architectural decision, constraint and convention agreed in previous sessions.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 (`@theme` block, CSS variable injection) |
| Font | **Inter** (the original Shopify/Horizon theme font) with optical-size axis (`--font-sans-face`) · Cormorant Garamond italic (`--font-cormorant`, hadith only) |
| Commerce (current) | Local adapter — `data/catalogue.json` (`COMMERCE_PROVIDER=local`) |
| Commerce (ready, untested live) | Supabase adapter `adapters/supabase.ts` (`COMMERCE_PROVIDER=supabase`) + `scripts/seed-supabase.mjs` |
| Auth / DB | Supabase (`@supabase/supabase-js ^2`) |
| Payments | Stripe Checkout Sessions (`stripe ^17`, `@stripe/stripe-js ^4`) |
| Hosting | Vercel (GitHub → auto-deploy) |
| Repo | https://github.com/yaqeencollective/yaqeen-collective |
| Branch | `main` |

---

## Design system — v4 "Monochrome editorial" (v5: Inter bold scale, Arabic mark only, Radix/Embla, scroll-driven reveals) (redesign, branch `claude/youthful-edison-vkgmg0`)

`main` still holds the preserved light v1 design; v3 lives on the redesign branch until approved. (v2 "Obsidian" — cards, mihrab arch, floating dock — was superseded after the owner asked for Apple / Revolut / Square / KIC-level restraint.)

### Principles
- Pure black page, crisp white type. **Gold `#c5ac80` is a whisper**: focus ring, text selection, free-delivery progress line, the "Added" tick. Never a fill, never an eyebrow colour.
- **Cards only where functional (Step 8; see DESIGN.md section 11).** Sections are seamless full-width bands separated by space and 1px hairlines (`border-line`). Photography runs edge to edge with **square corners**; only buttons/chips are pills (`rounded-full`).
- No decoration: no mihrab arch, lattice, Arabic glyph watermarks, glass-morphism cards, glow blobs, scroll-lit text. Placeholders are plain dark surfaces (`ui/placeholder.tsx`) with no text.
- Simplicity, consistency, precision. One primary action per screen (white pill, black text — `btn()` in `components/ui/button.ts`); secondary = hairline outline pill.

### Palette (`globals.css` `@theme`)
`ink #000` page · `obsidian #0a0a0a` sheets/placeholders · `snow #fff` type · `silver` white/64% secondary · `ash` white/56% tertiary (AA on black) · `line` white/12% · `gold #c5ac80`.

### Typography
- **Inter, as on the original Shopify site** (Horizon theme computed styles, measured Dec 2026: Inter everywhere; h1 56/700, h3 32/700, h4 24/700, nav 14/400, body 14/1.6, product title 14/400, price 14/500). The owner preferred that professional, bold-headed feel over v3/v4's thin, oversized type; Calibri (v4) was tried and replaced. Refined with `axes: ["opsz"]` so large headings get Inter's Display cut (Apple/Revolut feel).
- **Scale** (`globals.css`, don't hand-roll): `.t-hero` 40→80px, 700, −0.035em · `.t-display` 28→48, 650, −0.03em · `.t-title` 26→40, 650 · `.t-sub` 19→24, 600 · `.t-lead` 16→20, 400 · `.t-body` 15→17, lh 1.6, white/74% · `.t-small`/`.t-label` 14 · nav 15/500. Headline = confident, never enormous; weight (not size) carries hierarchy.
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
Everything on the homepage is **data**: `data/content.json` locally, Supabase `site_content` rows when live (`media.<slot>`, `config.home.sections`, `config.announcement`, `config.nav`). The homepage (`app/page.tsx`) just renders `config.sections` via `components/sections/index.tsx` (types: hero, brand, statement, feature, products, collections[layout tiles|index], values, closing). Types in `lib/content/types.ts`, validation in `lib/content/sections.ts`, slot registry in `lib/content/slots.ts`. Full reference + video pipeline: **`docs/MEDIA.md`**. To add a section type: extend the `Section` union, `SECTION_TYPES`/`normalizeSections`, and `SectionView`.

### Hero video
`components/ui/hero-video.tsx` (client): poster first, muted/loop/inline autoplay, separate desktop/phone sources (`<source media>`), optional WebM, per-device focal point, poster-only for reduced-motion / Data Saver / ≤3G, pause button. Renditions come from `scripts/encode-hero.sh` (4K master → 1080p + portrait + posters).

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
- Never hard-code review text. **No rating is shown until genuine reviews are imported** (Step 10): the home reviews band and the PDP star line render only when `data/reviews.json` is non-empty; `site.json` aggregates are then the headline. Reviews come from Judge.me only.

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
- Do not hard-code review content (ratings/text); do not show the `site.json` aggregate while `data/reviews.json` is empty.
- Do not declare success because code compiles — verify in the browser.


## v4 additions (this branch)
- **Interactions:** `@radix-ui/react-dialog` for menu/search/bag/zoom viewer (focus trap, scroll lock, Esc); `embla-carousel-react` for product rails + the swipe gallery; bag sheet has pointer-drag-to-dismiss (Vaul pattern re-implemented — Vaul rejected: unmaintained since Dec 2024). Motion library skipped (CSS keyframes suffice). Route fade = `app/template.tsx`.
- **Shop/collections:** `ShopBrowser` (client) — category tabs, in-stock toggle, native sort select over serialised `CardProduct`s (`lib/card.ts`, tested).
- **Product page:** colour swatches link sibling products of the same design (kufis by subtitle, thobes by leading colour word); "Only N left" appears only when the catalogue tracks stock ≤5; rating line uses `site.json` aggregates only; pinned buy bar shows only after the main CTA scrolls *above* the viewport.
- **Homepage:** hero (lossless remux of the owner's video: `public/media/hero/*`, mobile 608×1080 crop focal x≈85%) → `brand` section (large metallic Arabic mark, optional text/CTA) → thobe feature → shemagh rail → collections **index** (editorial rows with counts) → story → values → closing.
- Local assets: `public/brand/mark.{svg,png,webp}`, `src/app/{icon,apple-icon,opengraph-image}.png`, `favicon.ico`.

## v5 additions (Dec 2026)
- **Messaging = the original brand copy only** (verified against the live Shopify site): hero "Worn with Yaqeen" / "Designed with intention. Worn with purpose."; About: "Yaqeen Collective is a Deen-driven British Muslim lifestyle brand creating thoughtfully selected menswear and everyday Islamic essentials. From shemaghs and thobes to practical salah essentials, our pieces are chosen around quality, modesty and purpose. Designed with intention. Worn with Yaqeen."; Bestsellers collection (thobe, Al-Mukallah, Masri kufi); "Suitable for the masjid, Jumu'ah, Eid and everyday wear" (product copy). The original has no longer story and no collection descriptions — do not invent any; the owner supplies new copy.
- **Hero:** single CTA "Shop the collection". 5.5 s seamless loop (3.3–7.9 s of the master + 0.9 s cross-dissolve of 7.9–8.8 → 2.4–3.3 s, CRF 18, no audio) in `public/media/hero/`; mobile 608×1080 crop. **Master kept at `media-masters/hero-master-1080p.mp4`** (never served).
- **Homepage order:** hero → Bestsellers rail → Collections tiles (photography visible by default) → thobe feature → brand mark → values → closing. No Our Story block under the hero (it's in nav + brand section link + footer).
- **Signature interactions (CSS-only, scroll-driven, no scroll hijacking):** hero video drifts/scales and copy lifts as you scroll (`.hero-media/.hero-copy`); collection photos reveal with a clip-path/scale (`.scroll-reveal`); both guarded by `@supports (animation-timeline)` and `prefers-reduced-motion`. Plus Embla rails, drag-to-dismiss bag, zoom viewer, route fade.
- **Our Story page:** poster hero + the three authentic sentences + Quality/Modesty/Purpose rows linking to collections + brand mark + Bestsellers.
- **Growth foundations:** see `docs/ROADMAP.md`. Newsletter (`/newsletter`, footer form, quiet `NewsletterPrompt`, `/api/subscribe`, `lib/newsletter.ts`), `config.newsletter` content key (incentive OFF by default), migration `003_growth_foundation.sql` (subscribers, consent_events, offers, discount_codes, customer_events), `lib/crm/events.ts` (event model, segments, consent gate). No analytics/tracking is live; no email is sent.

## v6 additions (Dec 2026) — commerce, revenue & automation
- **Homepage order (data in `content.json`):** hero → collections → bestsellers → thobe feature → occasions → reviews → trust → community. New section types: `occasions`, `reviews`, `trust`, `community`. No `brand`/`closing` blocks on the home page (renderers retained). Logo only in header, footer, landing/gift pages.
- **Honest claims:** operational claims must be conditional. `SiteFlagsProvider` (`context/site-flags.tsx`, `checkoutLive = !!STRIPE_SECRET_KEY`) gates "Secure payment via Stripe" in bag/cart/footer; trust items use `needs: "checkout"`. Don't add unconditional "secure/Stripe/10% off" copy.
- **Incentive:** `config.newsletter.incentive` needs `enabled && approved` AND Supabase+Stripe (`issuanceReady()`) before any UI mentions it (`lib/signup.ts`). Codes: `lib/welcome-code.ts` (Stripe promotion code, single-use, first-order, 30 days). Never switch `approved` on without the owner.
- **Reviews:** never author review text. Aggregate from `site.json`; individual reviews only from `data/reviews.json` (Judge.me CSV import, `scripts/import-judgeme.mjs`).
- **Pipelines:** `/community` (`/newsletter` redirects), `/partnerships` + `/api/enquiry`, `/ramadan` + `/api/interest`, `/gift/[token]` + `/api/gift/claim` (token hash only, atomic single-use), migration `004_pipelines_and_campaigns.sql`. All forms answer 503 honestly without Supabase; none sends email. Marketing consent is never implied by an enquiry, interest or gift.
- `/feeds/google.xml` Merchant feed (prepared, not submitted). Occasion collections live in `catalogue.json` (`occasion: true`). Type scale nudged: hero max 72px, display max 44px.
- Full status of built vs planned: `docs/ROADMAP.md` (v6) and `PROGRESS.md`.

## v7 additions (Dec 2026)
- **DESIGN.md is the design system reference** — read it before touching UI/landing pages. `components/landing.tsx` is the shared campaign-page frame.
- **Free-delivery threshold = `data/site.json → shipping.freeThresholdGBP` (£60)** — also `ukStandardPriceGBP` (placeholder £3.95). Mentions in `content.json` must match (tested). Enforced server-side in `/api/checkout` via `lib/shipping.ts`.
- **Complete the Look / Smart bag:** `lib/look.ts` (pure, tested) → `components/look-section.tsx`, bag suggestion in `bag-drawer.tsx` (catalogue passed from `layout.tsx → BagGate`). One suggestion in the bag, in-stock + one-tap only.
- **Social links:** `site.json → social` (instagram, tiktok live; youtube empty until the owner supplies a real URL). Never invent handles.
- **Measurement:** `lib/analytics.ts` + `components/analytics.tsx` (`track()`), off unless `NEXT_PUBLIC_ANALYTICS=on` and visitor consent; purchases only via the Stripe webhook (not built). Migration `005`. Integration plan: `docs/INTEGRATIONS.md`.
- **Hero:** loop re-cut from `media-masters/hero-master-1080p.mp4`; desktop MP4 (CRF16) + VP9 WebM, mobile 608×1080 MP4 + WebM (WebM served first). Source is 1080p — no true 4K exists; don't upscale.

## v7.1 additions (Dec 2026)
- **Variant → image:** `purchase-panel.tsx` dispatches `yaqeen:variant-image`; `product-gallery.tsx` scrolls/selects the matching image (mobile ids `pg-`, desktop `pgd-` — keep them distinct).
- **Product reviews block:** `#reviews` on the product page renders only `data/reviews.json` entries for that product (`forProduct` in `lib/reviews.ts`); nothing authored.
- **Buttons:** 48px (`md`), semibold, pressed state `#c9c9cd` (Revolut deltas in DESIGN.md §10).
- **Shop filter row (mobile):** chips scroll on their own row; count + sort sit on a second row. Do not use negative right margins on the chip scroller.
- **Gift page (`/gift/[token]`):** "A gift from Yaqeen." → large preview + radio list of complimentary pieces → delivery details → "Claim your gift" → "No payment required. No obligation to post." Claim logic unchanged (atomic single-use, token hash only).
- **`.route-in`** uses `backwards` fill-mode so no persistent GPU layer remains after the fade.

## Figma integration (verified Dec 2026)
**Status: established. Step 3 complete.** Primary design direction remains `PRODUCT.md` + `DESIGN.md`; Figma is a selective reference/implementation aid and never overrides them. No Figma files exist for this project and none should be created or duplicated from the website without the owner's approval.

- **Connection:** the claude.ai **Figma connector** (official Figma MCP; tools `mcp__Figma__*`), connected at org level and enabled in sessions. Authentication verified with `whoami` (read-only): Valerio Morucci's team, **Starter plan, View seat**, admin role; `specs_enabled` and `code_layers_enabled` are true on the plan. Nothing was installed — `claude plugin install figma@claude-plugins-official` and `claude mcp add … https://mcp.figma.com/mcp` are NOT needed and must not be added alongside the connector (one method only). The connector's exact URL isn't visible from inside a session; its tool descriptions identify it as Figma's official server.
- **Restoring it:** connectors are read only at session start. If `mcp__Figma__*` tools are missing, the owner reconnects at https://claude.ai/customize/connectors (Figma → sign in) and starts a **new** session. A `claude mcp add` run on the owner's own computer does not carry into cloud sessions. Tool schemas are deferred: load them with `ToolSearch select:mcp__Figma__<name>` before calling.
- **Capabilities (tools exposed):**
  - Read → code: `get_design_context`, `get_screenshot`, `get_metadata`, `get_figjam`, `get_variable_defs` (typography/colour/spacing tokens), `get_motion_context` (animation specs).
  - Components/design systems: `search_design_system`, `get_libraries`, Code Connect (`get_code_connect_map`, `get_code_connect_suggestions`, `add_code_connect_map`, `send_code_connect_mappings`), `create_design_system_rules`.
  - Assets: `download_assets`, `upload_assets`.
  - Write/generate (Figma → needs approval first): `create_new_file`, `create_branch`, `use_figma`, `send_code_to_figma` (capture built pages), `generate_diagram`, `generate_image`, `generate_vector_illustration`, `create_shader`/shader tools, `export_video`, generative plugins, `weave_*` workflow/model tools.
  - Housekeeping: `create_session` (call first with the fileKey), `whoami`, `get_comments`, `send_feedback`.
- **Limitations (known / unverified):**
  - View seat on Starter: Figma limits MCP usage on low-tier seats and may restrict write tools. **The exact quota numbers are NOT verified** — Figma's rate-limits page (developers.figma.com/docs/figma-mcp-server/rate-limits-access/) is not reachable from the sandbox. Check it, or call `whoami` if a call is throttled. Writing into Figma likely needs a Full/Dev seat (owner's paid upgrade decision).
  - Nothing has been written to Figma; no Figma file key is recorded yet. Capture-the-website, a Figma design system and Code Connect mappings are possible later but not done.
  - Generative/`weave_*`/shader/video tools may consume paid credits — never call without explicit approval.
- **Usage rules:** one targeted read per task (`get_design_context` + `get_variable_defs`), never exploratory sweeps. Load `/figma-design-to-code` before `get_design_context` and `/figma-use` before `use_figma` (fallback `skill://figma/<name>/SKILL.md`). Map Figma tokens onto our `@theme` tokens and `.t-*` scale; never introduce new sizes or colours. Any write, new file, or credit-using call needs the owner's approval first.

## Browser testing workflow — Playwright MCP (verified Dec 2026)
**Status: working.** Official Microsoft server (`@playwright/mcp`, repo `microsoft/playwright-mcp`, Apache-2.0), **pinned `0.0.86`**, configured in the committed project file **`.mcp.json`** (project scope, so it survives container resets — `--scope user` would not, the cloud container's home is ephemeral). It uses the pre-installed Chromium via `--executable-path /opt/pw-browsers/chromium` (cloud-specific path; on a local machine drop that flag), `--headless --no-sandbox --isolated`, output in `/tmp/playwright-mcp`. Never run `playwright install`.
- **Loading:** MCP servers are read at session start. A server added mid-session needs a new/restarted session. Tool schemas are deferred: `ToolSearch select:mcp__playwright__browser_navigate,…` first. Tools: navigate, snapshot (accessibility tree — prefer it over screenshots), click, hover, type, fill_form, select_option, press_key, resize, take_screenshot, console_messages, network_requests, evaluate, tabs, wait_for, handle_dialog, emulate_media.
- **What to test, and how:** build and run the real site (`next build && next start -p 3100`), then drive `http://localhost:3100` — never judge from source alone. Use `browser_resize` to 390×844 / 768×1024 / 1440×900; open menu (`header button[aria-label="Open menu"]`), search, bag (`Open bag`), add to bag, forms; check `browser_console_messages(level=error)` after every flow. Save screenshots with an **absolute path under `/tmp/playwright-mcp/`** (a bare filename lands in the repo root — don't commit it) and view them with Read. Before/after: screenshot the same route and viewport before and after a change.
- **Local build gotchas (sandbox):** next/image cannot fetch remote photos server-side, so for local screenshots temporarily add `unoptimized: true, // TEMP-LOCAL` to `images` in `next.config.ts` and **remove it before committing**. Always `pkill -f next-server` before rebuilding — a stale server keeps serving the deleted CSS file and the page renders unstyled.
- **Test data (hard rules):** only reserved fake data, e.g. `playwright-test@example.invalid`; leave honeypot fields (`name="website"`) empty; never real payment details, passwords or customer data; Stripe checkout is not live anyway. Forms answer 503 without Supabase — that is the expected "opening soon" state, not a bug.
- **Vercel preview is behind Deployment Protection:** `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/` answers 302 → `vercel.com/sso-api` (Vercel login). The sandbox allows only the preview host (added to the environment's allowlist), not `vercel.com`, and we never use personal passwords, so the preview can't be opened from here until the owner supplies access (see "Actions for owner" below / PROGRESS.md). Until then inspect the local build.
- **Actions for owner to enable preview inspection (pick one):** (a) Vercel → Project → Deployment Protection: set Vercel Authentication to off/"Only production" for previews; or (b) create a **Shareable Link** for the preview (Vercel toolbar → Share) and paste it to Claude — it sets a cookie via `?_vercel_share=…`; allow `vercel.com` is not needed for it. Do not hand over a personal login.
- **Environment allowlist (personal env `yaqeen-collective`):** `impeccable.style`, `example.com`, and the preview host were added at the owner's approval; other hosts stay blocked by the proxy.

## Permanent development toolkit (Step 5, verified Dec 2026)
Everything below is project-level and restored automatically. **Primary design direction = `PRODUCT.md` + `DESIGN.md`; skills advise, these files decide** (e.g. Taste's stock-photo and one-section-per-screen defaults do NOT override our rules: no stock photos, no invented copy, no cards, gold as a whisper).

| Capability | Where | Persistence |
|---|---|---|
| Taste (`design-taste-frontend`) | `.claude/skills/` (gitignored, 40 MB) | `scripts/restore-dev-toolkit.sh` @ pinned commit, run by the SessionStart hook in `.claude/settings.json` |
| Impeccable (+ `animate` command, agents) | `.claude/skills/impeccable`, `.claude/agents` (committed) | files committed; engine binary fetched + checksum-verified; telemetry off; no hooks |
| `emil-design-eng`, `animate`, `review-animations`, `improve-animations`, `break-ui` | `.claude/skills/` (committed) | pinned in `skills-lock.json` |
| Figma (official connector) | claude.ai connector | see Figma section |
| Playwright MCP | `.mcp.json` (pinned 0.0.86) | see Browser testing section |

- Sources, licences and pins: `docs/THIRD_PARTY_SKILLS.md`.
- **Restore logic (`scripts/restore-dev-toolkit.sh`, run by the SessionStart hook):** downloads only what is missing or differs from its pin — Taste (pinned commit), Impeccable engine (version in `scripts/VERSION`, SHA-256 verified against `engine-checksums.txt`). Warm run: ~0.04 s, no network, **no output**. It prints `TOOLKIT:` only when it restored something and `TOOLKIT WARNING:` when a required skill/engine is unavailable (never silent failure); status also in `.claude/.toolkit-status`. `--check` verifies without downloading. Tested cold (fresh clone, empty `$HOME`), warm, bad pin, and tampered binary.
- **Start of every fresh session:** (1) read any `TOOLKIT` lines from the hook output; (2) run `bash scripts/restore-dev-toolkit.sh --check` (one line when OK); (3) confirm the skills appear in the available-skills list. Skills load only at session start, so a skill restored *during* startup (normally just Taste on a brand-new container) appears from the next session — restart once if you need it now. If a warning names a blocked host, the owner must allow it in the environment (`impeccable.style`, `github.com`).
- **Optional vs required:** Figma is **optional** (use only for a specific design file/token read). **Playwright is the required visual-inspection tool**: judge layouts from real rendered screenshots at 390/768/1440, never from code alone.
- **Rollback checkpoints** (every commit is one; tags can't be pushed from the sandbox): see the table in `PROGRESS.md`. Keep CLAUDE.md, PRODUCT.md, DESIGN.md, PROGRESS.md current; commit after every milestone.
- **Guardrails (unchanged):** stack stays Next.js + Vercel + Supabase + Stripe + GitHub; no Netlify, no plain-HTML rebuild. Never merge to `main`/production, change DNS, activate live payments or cancel Shopify without the owner's approval.

## Creative direction (Step 6, Dec 2026)
`DIRECTION.md` is the creative layer above `DESIGN.md`. **Status: APPROVED (50% Quiet Gallery, 35% Precise Instrument, 15% Editorial Cut). Step 7 benchmarking DONE (section 14) and Step 8 implementation DONE (section 15).** Next: owner review of the preview, then the Step 14 motion review. Standing rules from the approval: type weights by role confirmed in DIRECTION.md 14.3 (hero 600, display/title 550, sub/nav/labels 500, buttons 600, body 400); media is role-tagged data, existing genuine assets only, never stock or invented; commercial numbers (£60, £3.95) live only in config, never literal in components or copy; no standing promo banners (announcement off by default); gifting data-driven and hidden until live and validated; cards only where functional; no em dashes in visible copy.

## Step 8 (implemented, Dec 2026)
The owner approved the Step 7 actions; `DESIGN.md` section 11 is authoritative where it differs from older lines above (type roles 600/550/500, 64px hero cap, 56/64px header, announcement off, motion tokens `--dur-*`, cards allowed where functional, hybrid image-led collections, role-tagged media with `framed` posters never cropped, `lib/settings.ts` for commercial numbers with `{{freeThreshold}}` tokens, hidden gifting gate via `lib/occasions.ts`). Photography brief: `docs/PHOTOGRAPHY_BRIEF.md`. Advanced motion review is still Step 14.

## Step 10 (critique round, Dec 2026)
Independent Impeccable critique (dual assessment, rendered at 390/768/1440; scored about 20/32 "Acceptable", with a strong hero and bag and a template-like middle). Implemented: no unsupported rating (see Security rules); bag/cart show "Email us to order" (prefilled with the bag) instead of a failing Checkout when payments are not live (`components/checkout-action.tsx`); short rails fill the desktop width and hide dead arrows; PDP two-column from 768px with a sticky single image; Shop "All" is banded by category; collection pages drop the divergent chip row for a breadcrumb; About pillars carry real product photography; Prayer essentials in the primary nav; mobile menu carries contact and social; footer signup also hidden on `/pages/` and `/collections/`. Details: `DIRECTION.md` section 16, open items in `PROGRESS.md`.

## Step 11 (audit, Dec 2026)
Zero axe violations across 18 routes x 3 viewports and all overlay states. Standing rules from the audit: overlays use `useReturnFocus` (opened from state, so Radix cannot restore focus itself); search results are `role="option"` links inside `li role="none"`; interactive targets are at least 44px on touch (hit area may come from padding or a pseudo-element, as in quick-add); checkboxes use the global styled rule (`:not(.sr-only)`); never nest an interactive element inside an option or button. Axe-core is run from outside the repo (`npm i axe-core` in a scratch folder, inject with Playwright `addScriptTag`); no dependency was added.

## Step 12 (type and layout system, Dec 2026)
`DESIGN.md` section 12 is the final standard: type roles use `.t-*` (display) and `text-fine/meta/ui/row` (UI); spacing uses `--space-section/head/block`; no hand-sized text, nothing under 14px on content, weight 600 only for buttons and hero, product names through `<Nb>`. Tests in `tests/step8.test.ts` enforce it.


## Steps 13, 14 and 15 (motion, interaction and browser regression, Dec 2026)
`DESIGN.md` section 13 is the motion and interaction standard; read it before animating anything. Summary of standing rules:
- **Emil Kowalski resources are documented there:** the "7 practical animation tips" article (read, applied) and animations.dev (paid course, enrolment closed until 2027: only the public page was available; nothing purchased or reproduced). The `emil-design-eng`, `animate` and `improve-animations` skills are the working tools; `review-animations` is user-only (`/review-animations`).
- **Tokens only:** `--ease-out/-in-out/-drawer/-cine/-spring-soft/-spring-sheet`, `--dur-press/hover/ui/panel-sm/panel/sheet/exit/cine`. No `ease-in`, no `transition: all`, no `scale(0)`, blur at most 2px, press scale 0.97. Guarded by `tests/step14.test.ts`.
- **Overlays use `usePresence` + `[data-shown]` (transitions, interruption-safe) + `useReturnFocus`.** Do not reintroduce Radix `Presence` keyframes or timers in components. Read event geometry (`currentTarget`) **before** a `setState` updater: updaters can run after the event is cleared (this crashed the header under rapid clicks).
- Never name a utility `collapse` (Tailwind visibility); the grid fold is `.fold`. Put `.press` on inner controls, not on `.ov-item` wrappers.
- Shared-element morph uses React `<ViewTransition>` (`product-<handle>`); `.route-in` is only the unsupported-browser fallback. Hero, collections and feature moments are CSS scroll-driven and guarded by `@supports` and reduced motion. No scroll hijacking.
- Gold stars render only when genuine review data exists (home reviews band, PDP). The 10% incentive stays off.

### Browser regression suite (`tests/e2e/`, committed)
Run against a production build: `pkill -f next-server; npx next build && (nohup npx next start -p 3100 &)` then `npm run e2e` (or `npm run e2e -- journey layout a11y motion resilience`). Needs Playwright resolvable (pre-installed in the cloud sandbox). Only reserved fake data (`playwright-test@example.invalid`) is typed; the forms' deliberate 503 without Supabase is not treated as an error. Suites: **journey** (nav, shop tabs/sort, search incl. keyboard, PDP sizes, bag add/quantity/remove, viewer/zoom, size guide, quick add, community and partnership forms, links; at 375/390/430/768/1024/1440), **layout** (overflow, broken images, clipped text, 44px touch targets with the WCAG 2.5.8 "equivalent control" exemption, hero contrast over five frames of the loop), **a11y** (axe-core wcag2a/aa/21/22aa/best-practice, 17 routes x 3 widths and each overlay state, scanned after entrances settle), **motion** (rapid bag/menu/search/variant/tab input, quantity cap, exit timing, press scale, reduced motion), **resilience** (no-JS, slow 3G, failed request, honest unavailable states). `npm run e2e:record` writes the signature-interaction recordings to `docs/step14/`.
- Local gotcha: `next.config.ts` needs `unoptimized: true, // TEMP-LOCAL` for remote photos in the sandbox; never commit it.

## Step 16 (motion finale, Dec 2026)
`DESIGN.md` section 13.8. Rules added: never add `loading.tsx` to fully prerendered routes (it reintroduces the no-JS skeleton); keep the hero settle/veil inside `.hero-media`; the bag handle is a button named "Dismiss bag" and the X carries `data-nodrag`; magnetic pull only via `ui/magnet.tsx` on the hero CTA and header icons. Targeted browser suite: `npm run e2e -- gesture` (bag gestures, magnet, hero timing). Recordings: `npm run e2e:record` (writes `docs/step16/`). **Manual command for the owner:** in Claude Code run `/review-animations` (the installed skill is `.claude/skills/review-animations`, `disable-model-invocation: true`, so only a person can start it; optionally add a path, e.g. `/review-animations src/components/bag-drawer.tsx`).

## Step 17 (interaction and creative motion, Dec 2026)
`DESIGN.md` section 13.9 lists the reusable patterns: `Words`/`ScrollWords` (masked word reveals), `Pan` (fine-pointer photograph drift), `.depth-a/.depth-b` (translate-only layering), `.pdp-in` (staggered product info), FLIP reflow in `shop-browser.tsx` (`data-flip`), `scroll-memory.tsx` (exact scroll on Back; forward navigation is detected by click, never by `popstate`; restore with `behavior: "instant"`). Standing rules: React `<ViewTransition>` does not run for in-page state updates or browser Back; never crop or scale framed collection posters for depth; no `loading.tsx` on prerendered routes. Targeted suite: `npm run e2e -- step17`; clips: `npm run e2e:record17` (writes `docs/step17/`). `/review-animations` is still a manual command for the owner.


## Part 2 (stress testing, SEO, media, performance; Dec 2026)
Details: `docs/PART2.md` (brief), `docs/SEO.md`, `docs/PERFORMANCE.md`, `docs/MEDIA.md` (image audit, shoot priorities, 4K readiness), `docs/DEVICE_CHECKLIST.md`, `DESIGN.md` 13.10, `PROGRESS.md` (exact state).
- **Stress suite:** `tests/e2e/stress.cjs` (groups `stress-content|bag|interaction|pinned-bar|failures|compat`). Content tests need the fixture build on :3101 (see DESIGN 13.10); everything else uses :3100. `pkill -f next-server` kills ALL servers (main, stress, baseline): restart every one you need.
- **SEO:** `src/lib/seo.ts` (metadata + JSON-LD helpers), `src/lib/redirects.ts` + `data/redirects.json` (Shopify map; `:path+` never `:path*` or `/cart` loops), previews noindex. Product `offers` only when `STRIPE_SECRET_KEY` is set; ratings only from genuine `data/reviews.json`. Nothing submitted to Search Console or Merchant Center.
- **Media:** catalogue photographs are local (`public/media/products/`, `data/media-manifest.json`); no Shopify CDN dependency. Hero poster is a `<picture>`; `url4k`/`webm4kUrl` are optional and need a genuine 4K master.
- **Rules learned:** never fill-forward a transform animation on a wrapper that holds `position: fixed` children; checkout validates before consulting Stripe; reviews are read only through `lib/reviews-source.ts`.


## Part 3 (Steps 20-21, Dec 2026)
Final craft pass. Figma skipped on purpose (see PROGRESS.md). Added: homepage brand `statement` section with `links` (Quality/Modesty/Purpose) and a paragraph-wide `ScrollWords flow` cascade (`.scroll-flow` + `.scroll-word-flow`; use `flow` for multi-line text), header surface `bg-black/98`, logo-mark preload in `layout.tsx`, `tests/e2e/record19.cjs` (`npm run e2e:record19`, writes `docs/part3/`), eslint ignores `.next-*` and `.claude`. Launch blockers for the commerce milestone are in `docs/LAUNCH.md`. Gotcha: if a CSS edit does not show in a production build, `rm -rf .next` and rebuild. Home Lighthouse is bimodal in the lab (see PROGRESS.md); do not chase it.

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


## Part 5 (Dec 2026): Part 1 of the three-part plan, AI infrastructure and command centre
Master plan (Parts 1 to 3, the thirteen agents, standing founder decisions): `docs/ROADMAP_24_33.md`. Status and verification levels: `PROGRESS.md` Part 5. Provider recommendation: `docs/AI_PROVIDERS.md`. Scheduler secret: `docs/CRON_SETUP.md`. Attribution rules: `docs/ATTRIBUTION.md`. Rules:
- **Every model call goes through `generate()` (`src/lib/ai/generate.ts`).** It reserves the worst-case cost through the database spend guard (`ai_usage` insert), calls, then corrects to real usage. Never call a provider directly; never add a model without a verified price in `lib/ai/pricing.ts`; keys are read only from server env (`ANTHROPIC_API_KEY`) and never logged. A provider is "connected" only after a real request has succeeded (`providerStatus`). Default for every cap is £0 and every agent starts paused. Never activate paid usage without the owner.
- **Agents propose, humans approve the exact action.** Approvals carry a SHA-256 of the action (`lib/agents/approvals.ts`); approving sends the hash; edits change it; a DB trigger enforces it. Max autonomy is 2 for every agent; no agent holds a tool that sends, posts, pays, refunds or edits live data. External content is wrapped as untrusted data (`lib/ai/untrusted.ts`).
- **Agent definitions live in code** (`lib/agents/registry.ts`); the DB holds only state. Readiness comes from `deriveState`: never describe an agent as operational unless it returns "operational" (real successful run, schedule enabled, nothing missing).
- **Scheduling** is queue-based (`lib/agents/queue.ts`, table `ai_jobs`): idempotent per slot, leased, backoff, dead jobs, missed-run detection. `/api/cron/agents` is closed without `CRON_SECRET`, skips preview deployments. Do not claim scheduled execution works until a real scheduled run is observed.
- **Finance** (`lib/finance/*`): revenue is not profit is not cash; profit is `null` unless every sold line has a cost; unknown cost is never zero; test orders (`cs_test_`/source test) are excluded; stock value counts only counted variants. **Attribution**: consent-gated, first-touch, authoritative orders come only from the Stripe webhook; purchase events can never come from the browser.
- Migrations 017 and 018 are applied live (additive). Commercial numbers in `src/` must not appear as literals (`tests/step8.test.ts` also catches comments such as "50 pounds").
- Tests: `npx vitest run` (unit), `bash scripts/pg-test.sh` (real Postgres incl. spend guard, queue, approvals, attribution), `npm run e2e -- admin` (fixture build in `.next-admin` on :3102; see header of `tests/e2e/admin.cjs`).


## Cost-efficiency principle (permanent, Dec 2026)
Maximum value, minimum expenditure. Full text: `docs/COST_PRINCIPLE.md`; costs and upgrade triggers: `docs/INFRA_COSTS.md` and `data/services.json` (shown in the Agents screen). Before adding any integration, service, model or automation, ask in order: can existing infrastructure do it, can ordinary code do it without AI, is there a free official integration, can an existing authorised subscription do it (Claude and ChatGPT subscriptions do NOT include API credits and are not an unattended automation route), is there a reliable open-source option, can it run less often, would paying genuinely improve quality, revenue or time, is the benefit proportionate. Never pick a paid service because it is easier to integrate; never sacrifice security, reliability, customer experience or commercial quality to save a few pounds. AI only where language adds value; Haiku 5.5 default; dearer models off until a task needs them and the founder approves; caps are maximums, not targets; no auto top-up; nothing bought beyond the approved $5 one-off API credit. One shared scheduler and one `generate()` door for all agents: no separate paid agent, CRM, review, scheduling, email-marketing, prospecting or video-generation subscriptions without an evidence-based case. Spending decisions follow measured evidence (cost per approved output); never invent benefits or time saved.

## Finalise Part 1 (8 Dec 2026)
- **Content agent** now produces a weekly content pack (`lib/agents/content-pack.ts`): 7-day plan, 3 video and 3 carousel concepts, education. Deterministic rules decide what is accepted: only catalogue products and real asset ids; statuses `purchasable|showcase|coming_soon` gate calls to action (uncounted stock is `showcase`, never "available"); no price, offer, stock or delivery claims; no figures or religious references that are not in the product copy; invalid entries are dropped individually. Output goes to the approval centre only.
- **Founder-approved limits** (maximums): overall £8 a month and £1 a day; Content £3 a month, 50p a day, 20p a run; Haiku 5.5 only; Anthropic provider cap held at the one-off credit. **Applied live on 8 Dec 2026** (global 800p/month and 100p/day, Anthropic cap 400p, Content 300p/50p/20p, Haiku 5.5 only; audit_log `ai_limits_configured`). Every agent is still paused: Content is enabled for manual, draft-only runs only after `ANTHROPIC_API_KEY` is connected and a real call has succeeded.
- **Hosting:** launch on Vercel Pro; alternatives assessed in `docs/HOSTING.md` (on a non-Vercel host set `VERCEL_ENV=production`). **Scheduler:** one only; Supabase pg_cron SQL prepared (`supabase/scheduler/pg_cron_agents.sql`, not applied). **Backups:** `scripts/backup-db.sh`, run from the founder's own computer with a read-only role (`docs/BACKUP.md`). **The GitHub repository is PUBLIC**: never add a workflow that uploads database backups or holds database credentials (the earlier Actions workflow was deleted on 8 Dec 2026).
- **Content production:** `scripts/render-carousel.mjs` (good for text-led carousels), `scripts/render-reel.sh` (NOT premium from the 16:9 hero: needs genuine vertical footage). Video generation stays £0 (`docs/CONTENT_PRODUCTION.md`).

## Final Part 1 (8 Dec 2026): activation, library, security
- **Live AI state:** limits applied (global 800p/month, 100p/day, Anthropic 400p; Content 300p/50p/20p; Haiku 5.5 only). **Every agent is still paused and nothing has run**: the first real model run waits for the founder's $5 credit and `ANTHROPIC_API_KEY` (steps in `docs/AI_PROVIDERS.md`). After the key works the Content agent is switched to Active for manual, draft-only runs; scheduling and all other agents stay paused. Limits are maximums, never permission to buy more credit; auto top-up stays off.
- **Behaviour verified on the live database** (rolled-back transactions, no residue): every cap, emergency pause, per-agent stop, approval hash binding and job idempotency. Not verified: a real model call, Weekly Insights through the app, scheduled execution. Do not call any of those operational until observed.
- **Content library (`docs/CONTENT_LIBRARY.md`, migration 019 live):** the founder's own footage in a private bucket. Agents see only a code, kind, orientation, length, product links, tags and title of **approved, rights-cleared** assets, never files or links (`src/lib/content-library.ts`, `loadContentLibrary`). Rules in `checkEntry`: asset must be offered, product-linked assets only for that product, no video in still formats, every video states `footage_needed`. Retire, never delete. 50 MB per file on Supabase Free. No video-generation spend.
- **The GitHub repository is PUBLIC until the founder changes it (they want it private; steps in `docs/SECURITY_REVIEW.md` section 3; audited 9 Dec: no secrets, customer or supplier data ever committed).** Even when private, never add workflows or files holding database credentials or backups. Backups run from the founder's computer with a read-only role (`docs/BACKUP.md`); `*.sql.gz.enc` is git-ignored.
- **Security:** `docs/SECURITY_REVIEW.md`. `is_admin()` is used by 76 policies' worth of checks (129 dependencies) plus storage; do not revoke it from `anon` blindly. **It was moved to the `private` schema on 9 Dec 2026 (migration `020_private_is_admin`, applied live, tested; rollback `alter function private.is_admin() set schema public;`).** New policies must call `private.is_admin()`; replaying an older migration needs `set search_path to public, private;` first (tests do). Leaked-password protection is Pro-only and irrelevant while sign-in is magic-link only (`signInWithOtp`, no password sign-in, `shouldCreateUser: false`).
- **Hosting:** Vercel for development and previews, no Pro purchase yet, upgrade to a commercially permitted plan before launch or any genuine order. Railway is a prepared, isolated, zero-spend trial (`docs/RAILWAY_TRIAL.md`) that has not been run; no migration, DNS change or purchase without approval.
- **Part 2 gate:** Part 2 (video and carousel rendering from approved concepts, Instagram and TikTok, creators, outreach, affiliate, Ramadan campaigns, SEO, Search Console, Merchant Center, reviews, retention, email marketing) proceeds once the first genuine AI workflow has succeeded. Google Reviews are deferred; Shopify is not required; stock count, product costs and expenses are the founder's and must not delay marketing work.

## 9 Dec 2026 status (Part 1 wrap-up)
`ANTHROPIC_API_KEY` is still not in Vercel, so **no model call, Content Agent run, cost record or Weekly Insights live run has happened**; do not describe any as verified. When the key appears (Vercel Preview, branch `claude/youthful-edison-vkgmg0`): redeploy the branch, confirm `providerStatus` only after a real request succeeds, set the Content agent to Active for manual draft-only runs, record tokens and pence per run, leave everything else paused. Railway: terms in `docs/RAILWAY_TRIAL.md`; recommendation stay on Vercel; trial needs the founder's Railway account. Do not change repository visibility, purchase, upgrade or touch DNS without the founder.

## Knowledge base and skills (9 Dec 2026)
The founder shared 14 links (tools, skills, repos). Index with verdicts: `docs/KNOWLEDGE_BASE.md`; master prompts: `docs/MASTER_PROMPTS.md`; own skills: `vet-third-party-skills` (run BEFORE installing anything third-party), `ecommerce-seo-audit`, `unit-economics-pricing`, `motion-spec-verify`, `outreach-guardrails`, `minimal-change`. Standing rules: never install unvetted skills/plugins/MCP servers; never scrape logged-in platforms (LinkedIn, Instagram, X); cold outreach is drafts-only with human approval and PECR/UK GDPR; free-tier LLM pooling is not for production; do not put employer (Reachdesk) material in this public repo. The shared plugins table (34 entries, triaged in the knowledge base) and the Advisor setup doc were read after docs.google.com and go.nicksaraev.com were added to the environment allowlist; apinex.bond was deliberately not opened (scam risk) and stays blocked.
