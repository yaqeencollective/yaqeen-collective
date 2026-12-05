# DESIGN.md — Yaqeen Collective design system

The single reference for every page, landing page, gifting experience and admin screen. If a rule here conflicts with taste in the moment, the rule wins. Benchmarks: Revolut (interface polish), Apple (precision), COS / Loro Piana (understated luxury), Represent (mobile shopping), Square (usability).

## 1. Principles
1. **Pure black, crisp white, a whisper of champagne gold.** Gold (`#c5ac80`) is only: keyboard focus ring, text selection, free-delivery progress line, the "Added" tick, the single "checkmark" on success. Never a fill, never a heading colour.
2. **Photography is the decoration.** Edge-to-edge, square corners, no frames, no glass, no gradients except a scrim for legibility over media.
3. **No cards.** Sections are full-width bands separated by space and 1px hairlines (`border-line`). Only buttons, chips and inputs are rounded.
4. **One primary action per screen** — white pill, black text (`btn("primary")`). Secondary = hairline outline pill. Tertiary = underlined text link.
5. **Weight carries hierarchy, not size.** Headlines are confident, never enormous.
6. **Motion has a purpose** (orient, confirm, reveal). No scroll hijacking, nothing that delays buying, everything honours `prefers-reduced-motion`.
7. **Never claim what isn't live** (payments, stock, discounts, reviews). See "Honest UI".

## 2. Tokens (`src/app/globals.css` `@theme`)
| Token | Value | Use |
|---|---|---|
| `ink` | #000 | page |
| `obsidian` | #0a0a0a | sheets, placeholders |
| `snow` | #fff | primary text |
| `silver` / `ash` | white 64% / 56% | secondary / tertiary (AA on black) |
| `line` / `line-strong` | white 12% / ~24% | hairlines / input borders |
| `gold` | #c5ac80 | see principle 1 |
| `--radius-sheet` | 22px | bottom sheets / prompts only |
| `--ease-ios` | cubic-bezier(.32,.72,0,1) | every transition |
Layout: `--bar-h` 56/64, `--ann-h`, `--pad` 20/40/56, `.wrap` max 1440, `.top-pad`, `.section-y`.

## 3. Typography — Inter (as on the original Shopify theme) with optical-size axis
| Class | Mobile → desktop | Weight / tracking |
|---|---|---|
| `.t-hero` | 40 → 72px | 700 / −0.035em, lh 1.02 |
| `.t-display` | 28 → 44px | 650 / −0.03em |
| `.t-title` | 26 → 40px | 650 / −0.026em |
| `.t-sub` | 19 → 24px | 600 |
| `.t-lead` | 16 → 20px | 400, silver |
| `.t-body` | 15 → 17px, lh 1.6 | 400, white 74% |
| `.t-small` `.t-label` | 14px | 400 |
Nav 15/500. Product title 15/500, price 14 tabular. **Do not hand-roll sizes.** Cormorant Garamond italic is for hadith/scripture only. Use `tabular` for prices/counts.

## 4. Components
- **Button** `components/ui/button.ts`: heights sm 36 / md 44 / lg 52; pill; `active:scale-[.98]`; disabled .4. Touch targets ≥ 44px (icon buttons 44×44).
- **Inputs**: 48px tall pills (textarea 22px radius), 1px `line-strong` border → white on focus, 16px text (no iOS zoom), visible label or `sr-only` label, errors as `role="alert"` text (no red fills).
- **Chips / option pickers**: 40px pills, checked = white fill/black text, `peer-focus-visible` gold outline.
- **Dialogs & sheets**: Radix Dialog; bottom sheet on phones (drag-to-dismiss on the bag), right panel ≥768px; `dlg-overlay` + `dlg-sheet`.
- **Rails/galleries**: Embla. **Accordions**: native `<details>`.
- **Icons**: one 1.5px line set (`ui/icons.tsx`, 24px grid, currentColor), incl. Instagram / TikTok / YouTube. Social icons appear only once a URL is set in `data/site.json → social`.
- **Product media**: square (1:1) product tiles, 4:5 collection/occasion tiles, `object-cover`, `SmartImage` falls back to a quiet dark placeholder (never text).
- **Landing pages**: wrap in `components/landing.tsx` (`eyebrow`, `title` as `.t-hero`, `lead`, optional `aside`). Forms follow the input rules above; success = gold check + one plain sentence.

## 5. Interactions (the only signature moves)
Hero video drift + copy lift (CSS scroll-driven) · clip-path reveal on collection/occasion photos (`.scroll-reveal`) · route fade (`template.tsx`) · bag sheet drag-to-dismiss · instant colour-swatch navigation (prefetched links, `replace`, no scroll jump) · Embla rails · add-to-bag opens the bag with the free-delivery progress. All guarded by `@supports (animation-timeline)` and reduced-motion.

## 6. Layout rules
- Mobile gutter 20px, desktop 56px, content max 1440. Section rhythm via `.section-y` / `py-[clamp(...)]`; never ad-hoc margins between bands.
- Safe areas: `safe-bottom` on anything fixed to the bottom; `viewportFit: cover`.
- Collection photography is visible by default (no hover dependency). Check 390 / 768 / 1440 before shipping.

## 7. Honest UI (content & claims)
- Brand copy = the original Shopify wording; no invented story/collection copy. Motto: *Designed with intention. Worn with Yaqeen.*
- Reviews: aggregate from `site.json`, individual reviews only from the Judge.me import — never authored.
- "Secure payment via Stripe", discounts, gifts, stock levels appear only when genuinely active/true (`useSiteFlags`, `incentiveActive`, tracked inventory ≤5).
- Free-delivery threshold: `data/site.json → shipping.freeThresholdGBP` is the single source (bag, product page, announcement, trust row, and Stripe checkout enforcement).
- Coming-soon products are labelled "Coming soon", never "in stock".

## 8. Accessibility & performance gates
axe 0 violations on key pages · visible focus (gold) · labels on every input · `aria-pressed` on toggles · reduced-motion respected · mobile hero ≤ ~3 MB (WebM first, MP4 fallback) · images via `next/image` AVIF/WebP · no layout shift (aspect boxes) · search/prompt never block purchase.

## 9. Admin (`/admin`, planned) uses the same system
Black canvas, hairline tables, pill buttons, no charts of invented data. Destructive/approval actions are explicit (named button, confirmation sentence). Agent drafts appear as a queue with Approve / Edit / Reject — never auto-send.

## 10. Benchmark mapping — Revolut DESIGN.md spec (reviewed Dec 2026)
| Revolut rule | Yaqeen decision |
|---|---|
| Primary CTA = **white pill on black**, not the brand colour | ✅ already ours. Pressed state now `#c9c9cd` (Revolut `button-primary-pressed`). |
| Buttons: pill, **48px**, label Inter **600** | ✅ adopted: `md` 48px (was 44), weight 600; `sm` 36px; `lg` 52px for the one hero/buy action. |
| Brand colour almost never appears (cobalt only on featured plan) | ✅ same discipline with gold: focus, selection, progress line, success tick only. |
| Aeonik Pro display, `lineHeight: 1.0–1.2`, tight negative tracking; substitute **Inter Display, −1%** if unlicensed | ✅ we use Inter with the optical-size axis (Display cut) — the spec's own recommended substitute (Aeonik is commercial; the original Shopify theme used Inter). Hero lh 1.02, tracking −3.5%. |
| Body Inter 400, 16px / 1.5 | ✅ body 15→17px, lh 1.6. |
| Zero drop shadows; depth from surface-luminance steps | ✅ only `ink #000` → `obsidian #0a0a0a` steps and hairlines; the single shadow is the floating sign-up prompt (kept subtle). |
| Two-mode canvas (black bands slam against white bands) | ❌ **not adopted** — owner brief is a predominantly pure-black canvas. Rhythm comes from space + hairlines instead. |
| 20px feature/plan cards, 28px mockup chrome | ❌ not adopted — no cards (principle 3). Only sheets use 22px. |
| Inputs 12px radius, 56px | ➖ ours are 48px pills to match the button family; revisit if forms get dense. |
| 88–120px section bands | ✅ equivalent via `clamp(4rem, 9vw, 8rem)` (64→128px). |
| Hero 80–136px | ❌ deliberately smaller (40→72px): owner asked for proportionate, not oversized, headings. |

## 11. Step 8 amendments (approved by the owner, Dec 2026; these supersede earlier lines where they differ)
- **Type roles** (Inter variable): hero 600, display and title 550, sub/nav/labels 500, buttons 600, body 400, product title/price 500 tabular. Hero tracking -0.028em, lh 1.05, desktop cap 64px (`--fs-hero` 40 to 64); display cap 40px; title cap 36px. Starting values, compared visually, not rigid.
- **Header:** 56px phone, 64px desktop. Mark 44px / 52px tall. Announcement strip is off by default (`config.announcement.enabled=false`); the free-delivery meter lives in the bag.
- **Motion tokens** (`globals.css`): `--dur-press` 100ms, `--dur-hover` 130ms, `--dur-panel-sm` 250ms, `--dur-panel` 320ms; hover/press use `--ease-standard`, panels `--ease-ios`. Advanced motion review stays in Step 14.
- **Cards are allowed where functional** (product cards, bag suggestion, gift choice, forms). Editorial photography stays square-edged.
- **Collections:** image-led. Phone: 2 x 2 of uncropped squares (everything sold visible at once). Desktop: lead collection at scale beside large-picture rows (`components/collection-tiles.tsx`). The typographic index remains available as `layout: "index"` with an always-visible thumbnail. No essential image sits behind hover.
- **Photography is role-tagged data** (`front, back, detail, worn, flat, film`, plus `focal`, `framed`, `fit`, `ground`): `lib/media-roles.ts`. Cards lead with front/worn/flat; a hover view appears only for a different unframed worn/back/detail photo; gallery orders by role. **Supplied posters have branding and a frame baked in: `framed: true` means never crop** (tiles, cards and the gallery are square for them). Tall flat-lays use `fit: contain` on their ground colour. Supabase: migration `006_image_roles.sql`.
- **Product cards:** title 15/500, subtitle, tabular price, only real choices ("Sizes 54 to 62", "3 colours"), 44px quick-add hit area.
- **Commercial numbers are config:** `lib/settings.ts` is the only reader of the free-delivery threshold and UK price; copy uses `{{freeThreshold}}` / `{{ukStandardPrice}}`; a test fails on a literal amount. Values are provisional.
- **Gifting and occasions:** an entry renders only when its collection has an available product (gift entries: one tagged `validated`); "coming soon" entries need `showComingSoon`. Nothing unlaunched is public. Gift audiences (men, women, couples, Nikah, Ramadan, Eid, other) are data.
- **No em dashes** in customer-facing copy (en dashes in numeric ranges are fine).
- **Round 2 rules:** one picture, one place on the homepage (occasions band off by default; Feature needs its own distinct photo); occasion collections are not category chips; the footer signup is hidden on product, bag, search and checkout routes (`HideOn prefixes`); footer links only to launched pages; loading states are quiet skeletons (`ui/skeleton.tsx`), never spinners over empty pages.
- **Step 10 rules:** a rating appears only with imported reviews; the bag's primary action is honest (Checkout only when payments are live, otherwise an email order carrying the bag); one category vocabulary (nav, shop bands, collection breadcrumb); rails of three or fewer fill the desktop grid; PDP is two columns from 768px and the image is sticky when there is a single photograph.
