# Design system, creative direction and motion (moved verbatim from CLAUDE.md)

Reference file. CLAUDE.md holds the standing rules and an index; this file holds the detail. Nothing in it was reworded when it was moved (verified by `scripts/verify-claude-split.py`).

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

## Part 3 (Steps 20-21, Dec 2026)
Final craft pass. Figma skipped on purpose (see PROGRESS.md). Added: homepage brand `statement` section with `links` (Quality/Modesty/Purpose) and a paragraph-wide `ScrollWords flow` cascade (`.scroll-flow` + `.scroll-word-flow`; use `flow` for multi-line text), header surface `bg-black/98`, logo-mark preload in `layout.tsx`, `tests/e2e/record19.cjs` (`npm run e2e:record19`, writes `docs/part3/`), eslint ignores `.next-*` and `.claude`. Launch blockers for the commerce milestone are in `docs/LAUNCH.md`. Gotcha: if a CSS edit does not show in a production build, `rm -rf .next` and rebuild. Home Lighthouse is bimodal in the lab (see PROGRESS.md); do not chase it.
