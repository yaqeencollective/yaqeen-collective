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

## 9. Founder dashboard (`/admin`, built in Part 4) uses the same system
Black canvas, hairline tables, pill buttons, no charts of invented data. Destructive/approval actions are explicit (named button, confirmation sentence). Agent drafts appear as a queue with Approve / Edit / Reject — never auto-send.

Standards for every dashboard screen (`src/components/admin/*`, `src/app/admin/*`):
- **Real data or an honest gap.** Numbers come from the database only. Anything not measured (visitors, conversion, ad spend, profit before costs are entered) is listed under `unavailable` and shown as "not tracked", never estimated. Registrations are never counted as purchases. Revenue is labelled "before refunds / before costs and card fees".
- **Needs you first.** The overview leads with what requires a human (orders to pack, orders flagged for review, failed payment events, failed emails, new messages), then money, then stock, then people.
- **One screen, one job.** Orders, Stock, Products, Photography, People, Settings, Ramadan Launch. Reuse `Stat`, `Table`, `Td`, `money`, `dateShort` from `components/admin/ui`; no new visual primitives.
- **Explicit writes.** A write is a named button, calls an `/api/admin/*` route wrapped in `withAdmin` (bearer token + `admins` allow-list) and is recorded in `audit_log`. Stock changes go through `adjust_inventory` (reason + actor); shipping/commercial values through `config.shipping` and are only live after "approved". Refunds are made in Stripe, not here.
- **Tone.** Warn states use `tone="warn"` (gold whisper) and a text label; severity is never colour alone. Copy is plain, no urgency, no emoji.
- **Responsive.** Tables become stacked lists on phones; no page may exceed the viewport width (the browser suite compares against `vp.width`). Scrollable regions have `tabIndex=0 role="region" aria-label`; action columns have an `sr-only` header.
- **Accessibility and motion** per sections 8 and 13; axe is run on every dashboard route in `tests/e2e/admin.cjs`.
- **Privacy.** Customer data is shown only on the screen that needs it; exports go to the owner, never to git; `/admin` is `noindex` and disallowed in robots.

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

## 12. Final type, spacing and layout standards (Step 12, Dec 2026)
This section is the working standard for every future page, gifting collection and founder-dashboard surface. Tokens live in `src/app/globals.css`; nothing below is hand-sized in a component.

**Type roles.** One family (Inter, optical size) plus Cormorant italic for scripture only. Display roles are fluid; UI roles are fixed Tailwind tokens.
| Role | Token / class | Size (390 to 1440) | Weight | Use |
|---|---|---|---|---|
| Hero | `.t-hero` | 40 to 64 | 600 | one per page |
| Display | `.t-display` | 28 to 40 | 550 | section titles |
| Title | `.t-title` | 24 to 36 | 550 | product title, sub-sections |
| Sub | `.t-sub` | 19 to 24 | 500 | list-row titles, price on the PDP is 20 to 22/500 |
| Lead | `.t-lead` | 16 to 20 | 400 | one intro line under a heading |
| Body | `.t-body` | 15 to 17, lh 1.62, tracking 0 | 400 | descriptions |
| Row | `text-row` | 17 | 500 | accordion and FAQ questions, collection rows |
| UI | `text-ui` | 15 (16 on desktop cards) | 500 | product names, nav, controls |
| Meta | `text-meta` | 14 | 400 or 500 | every secondary line: subtitles, prices, options, counts, form help. Never smaller on content |
| Fine | `text-fine` | 13 | 400 | legal line, counters, captions, badges only |
Rules: weight 600 is for buttons and the hero only; list and card text is 500 or 400. Light-on-dark body gets line-height 1.62 and neutral tracking (no negative tracking below display size). Prices are 500 white, tabular; options and unit text are ash. Hyphenated product names never split (`ui/nb.tsx`); card titles `text-wrap: balance`, body `pretty`. Primary text white, secondary `silver` (74%), tertiary `ash` (56%, 4.5:1 on black).

**Spacing roles** (`:root`): `--space-section` 56 to 104px between sections (one value, `.section-y` / `.section-pt`); `--space-head` 24 to 44px from a section heading to its content; `--space-block` 32 to 56px between blocks inside a section. Gutter `--pad` 20 / 40 / 56px; max width 1440. A section carries padding on one side (top) so adjacent sections never double up; hairline-bordered sections carry both.

**Layout.** Section header = heading plus its one link on a shared baseline (Bestsellers, "Shop all"), never a link stacked below. Rails of three or fewer items fill the desktop grid. Product grid: 2 columns phone, 3 tablet, 4 desktop, 12 to 20px column gap, 40 to 56px row gap, no card chrome. Collections: 2 x 2 on phone, lead plus rows on desktop. PDP: two columns from 768px, image sticky when single; buy column order is title, subtitle, price, colour, size, action, facts. Footer: brand block compact (mark, tagline, social), link rows are 44px on touch.

**Evaluated and kept:** Inter over a second display face (Loro Piana and COS lean on a single quiet grotesque; Step 7 could not inspect their sites, so this rests on the documented Revolut, Apple, Linear and KIC findings only); weights 600/550/500/400; 64px hero cap; negative tracking at display sizes only.


## 13. Motion and interaction system (Steps 13 and 14, Dec 2026)
Authoritative for every animated surface. Future features (including the founder dashboard) inherit it: reach for these tokens and utilities, never new curves or durations. Static guards live in `tests/step14.test.ts`; behaviour is covered by `npm run e2e` (`tests/e2e/`).

### 13.1 Sources and philosophy
- **Emil Kowalski, "7 practical animation tips"** (https://emilkowal.ski/ui/7-practical-animation-tips). Read in full and matched against the installed `emil-design-eng` skill. Applied: record and slow down to judge; transitions over keyframes for anything that can be interrupted; custom strong easings (never the browser defaults); animate `transform`/`opacity` only; origin-aware popovers that never start from `scale(0)`; exits faster than entrances; small, purposeful blur only to hide a swap; speed over spectacle for anything used repeatedly.
- **animations.dev** (https://animations.dev/), Emil Kowalski's course. Only its public marketing page is available (enrolment is closed until 2027), so **no course material was read, copied or paid for**. Its public claims (springs, gestures, "feel" over mechanics) are consistent with the article above and are covered by the same rules. If the owner later enrols, treat the course as extra reference, never as a source for new tokens without review.
- Brand reading of those principles: **Quiet Gallery** stays still until the shopper acts; **Precise Instrument** answers every input within ~100ms; **Editorial Cut** gets a few cinematic moments (hero, collections reveal, product morph), never decoration on every section.

### 13.2 Tokens (`globals.css`)
| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(.23,1,.32,1)` | entrances and anything responding to input (default) |
| `--ease-in-out` | `cubic-bezier(.77,0,.175,1)` | things already on screen that move or morph |
| `--ease-drawer` (`--ease-ios`) | `cubic-bezier(.32,.72,0,1)` | sheets, panels, route and shared-element group |
| `--ease-cine` | `cubic-bezier(.16,1,.3,1)` | long editorial moments |
| `--ease-spring-soft` | CSS `linear()`, damping about 0.8, 1.5% overshoot | small pops, bag line insert, indicators |
| `--ease-spring-sheet` | CSS `linear()`, damping about 0.72, 3.8% overshoot | bag sheet and panel only (`::after` bleed hides the overshoot gap) |
| `--dur-press` 100ms · `--dur-hover` 130ms · `--dur-ui` 200ms · `--dur-panel-sm` 250ms · `--dur-panel` 320ms · `--dur-sheet` 460ms · `--dur-exit` 200ms · `--dur-cine` 1100ms | | press, hover, selection, popover, menu/overlay, bag spring, exits (always faster than the entrance), hero |
Rules: no `ease-in`, no eased `linear` (loops and scroll-linked animation excepted), no `transition: all`, no `scale(0)` (popovers start at 0.95, badge glyphs at 0.6 to 0.7), blur at most 2px and only on small swaps, springs only on the bag and small pops, never bouncy.

### 13.3 Utilities and primitives
- **Press:** `.press` (inner buttons) and `btn()` apply `scale(.97)`; primary buttons also step to `#c9c9cd`. Put `.press` on the inner control, never on an `.ov-item` wrapper (the unlayered stagger transform would win).
- **Presence engine** (`lib/use-presence.ts`, `.ov-fade/.ov-pop/.ov-sheet/.ov-item`, `[data-shown]` + `@starting-style`): overlays are *transitions*, not keyframes, so closing mid-open and reopening mid-close retargets from the current frame. Radix Dialog gets `open={mounted}`. Keyboard-opened search is instant (`.ov-instant`). Menu, search, bag and the photo viewer all use it and `useReturnFocus`.
- **Origin-awareness:** `--ov-origin` / `--pop-origin` come from the trigger's rectangle; the viewer opens from the tapped photograph. Read geometry **before** calling a state setter (an updater may run after `currentTarget` is cleared; this crashed under rapid clicking and is now guarded by a test).
- **Sliding indicators** (`ui/slider.tsx`): nav underline, shop tabs, option pills. Position is written to the DOM, so a new target retargets from wherever the indicator is.
- **Number and label swaps:** `ui/tick.tsx` (digits roll), `.animate-swap` (label swap with 2px blur), `.fold` (grid-rows collapse for list removal; **never name it `collapse`**, Tailwind owns that).
- **Scroll-driven (CSS only, no scroll hijack, `@supports (animation-timeline)` and reduced-motion guarded):** hero media drift and copy lift, collection `scroll-reveal` clip, feature `frame-open`, `image-drift`.
- **View Transitions** (`<ViewTransition>`, React 19.3, works in the App Router without config): card photograph to product gallery shares `name="product-<handle>"` (`share="morph"`); `template.tsx` fades the route; the header has its own transition name so it never blinks. Browsers without support get `.route-in` (Chromium 125+/Safari 18+ get the morph).
- **States:** skeletons match content shape; `ui/spinner.tsx` (`Spinner`, `BusyLabel`) for every submit; success blocks use `animate-swap`; `app/error.tsx` is the global boundary; failed requests show an inline `role="alert"` and re-enable the button.

### 13.4 Signature interactions
1. **Hero:** words rise in sequence, CTA follows, video drifts and the copy lifts as you scroll, then the next band slides over it as a curtain (video pauses once covered).
2. **Card to product morph:** the photograph travels from the shop grid to the gallery.
3. **Bag as instrument:** spring panel or sheet, drag-to-dismiss with flick velocity, line insert, quantity rolls, total rolls, removal folds, free-delivery line fills (gold), suggestion and empty state.
4. **Sliding indicators** everywhere a selection exists (nav, tabs, sizes).
5. **Zoom viewer** growing from the tapped photograph, zooming at the tap point.
Frequent controls (typing in search, quantity, tabs) animate in 100 to 200ms; nothing frequent waits on a long animation.

### 13.5 Reduced motion and fallbacks
`prefers-reduced-motion: reduce` removes movement (transform, scroll-driven, parallax, view transitions) and keeps opacity changes short; every state is still reachable and visible. Content never depends on animation: headline and nav render without JavaScript (the product page streams, so without JS it shows its skeleton, but the title and price are in the served HTML).

### 13.6 Tooltips
None added: every control has a visible label or a clear icon with `aria-label`; nothing needs a hover explanation, and tooltips are unreliable on touch.

### 13.7 How to review motion
Record with `npm run e2e:record` (webm into `docs/step14/`), step frame by frame, and test interruption (open and close fast, change variant fast, reverse a gesture). The `review-animations` skill can only be run by the owner (`/review-animations`); `improve-animations` was used for the audit.

### 13.8 Final refinements (Step 16, Dec 2026)
Judged from rendered frames (filmstrips in `docs/step16/`), not from tests alone.
- **Hero "develops":** the footage settles from a slight push-in (`.hero-settle`, 2.2s `--ease-cine`) while a black veil lifts (`.hero-veil`, 1.2s), under the existing masked word-by-word headline. The type is fully in place by about 0.75s and never waits on the picture; both effects are inside `.hero-media`, so the scroll-driven drift is untouched, and both are removed for reduced motion.
- **Morph without ghosting or stretching:** the old page leaves in 100ms, the new one arrives in 220ms after a 70ms beat; shared photographs use `object-fit: cover` on `::view-transition-old/new(.morph)`, so a square card photograph becomes the 4:5 gallery image by re-cropping, never stretching. Unsupported browsers keep the `.route-in` fade.
- **Overlay surfaces go opaque first:** `.ov-pop` opacity 180ms, transform 320ms, items start 110ms in, so the page behind never shows through the arriving menu links.
- **Bag sheet gesture:** drag from the handle or title row; the sheet follows with friction when pulled up, the backdrop lets go in proportion, release velocity is the last ~100ms (smoothed), and dismissal uses distance, velocity or projected momentum; a short pull springs back. Accessible twins: a 44px handle button named "Dismiss bag" (tap, Enter or Space), the "Close bag" button (exempt from drag capture so a touch tap works), and Escape. Reopening mid-exit clears inline offset and backdrop.
- **Magnetic pull** (`ui/magnet.tsx`): hero CTA and header search/bag icons only; fine pointers, capped at 5px (3px on icons), individual `translate` so it never fights the press scale; off on touch and reduced motion. Do not add it elsewhere without a reason.
- **Gallery:** the phone indicator is one pill that glides (`transform`) over fixed dots; desktop photographs scale 1.025 on hover over 900ms (fine pointers only). **Chevrons** in `.link` nudge 3px toward their destination on hover.
- **No indefinite skeletons:** `loading.tsx` is gone from `/shop`, `/collections/[handle]` and `/products/[handle]` (it forced a Suspense fallback around fully static pages, so without JavaScript the real content sat in a hidden template). These routes are fully prerendered and show real content with JavaScript off.
- **Considered and not built:** a fly-to-bag image (the bag already opens on add, so it would compete with the sheet); pointer-parallax on product photographs (built in Step 17 as the restrained `Pan` drift, see 13.9); tooltips (none needed). Revisit if the bag stops opening on add.

### 13.9 Reusable interaction patterns (Step 17, Dec 2026)
Evidence in `docs/step17/` (seven `.webm` clips, filmstrips for product enter, shop reflow and Back restore, one frame of the homepage collections). Guards: `tests/step17.test.ts`; browser: `npm run e2e -- step17`; clips: `npm run e2e:record17`.
- **Words / ScrollWords** (`ui/words.tsx`). `Words` is the time-based masked word rise (inline `animation` with per-word delay; used for the product title, 110ms start, 55ms step, `--ease-cine`). `ScrollWords` splits a section heading into `.scroll-word` spans inside `.scroll-mask`; each word rises as the heading enters the viewport (`animation-timeline: view()`, staggered by `--i`). The text stays one real heading for readers; `@supports` and reduced motion leave plain visible text. Use `ScrollWords` for section headings, `Words` for a page's single hero title.
- **Pan** (`ui/pan.tsx`). The pointer moves the photograph by at most 7px (individual `translate`, with a 1.045 scale that is only used to cover the travel), only for `(hover: hover) and (pointer: fine)` and never under reduced motion; it eases back on leave. Used on product cards and the desktop gallery tile. Collection tiles never scale or crop framed posters.
- **Depth** (`.depth-a`, `.depth-b`, lg and up). Blocks in the collections layout move against each other by 28 / 18px with `translate` only (scroll-driven, `view()` timeline), so the layout gains layers without cropping or scaling any photograph.
- **PDP choreography** (`.pdp-in`, `--i`). Information arrives 120ms plus 55ms per step after the page starts, while the photograph is still morphing; the title uses `Words`. No artificial delay: the page is interactive immediately.
- **Shop reflow = FLIP** (`shop-browser.tsx`). Tabs, sort and the in-stock toggle measure `[data-flip]` cards before the change (`change(fn)`), apply it, then animate in a layout effect with WAAPI: cards that stay move from their old position (480ms `cubic-bezier(0.32,0.72,0,1)`); new or far-moving cards fade, rise 18px and settle from 0.975 (420ms, stagger capped at 8 x 28ms). Reduced motion skips measuring. React `<ViewTransition>` boundaries do not take part in in-page state updates, which is why this is FLIP.
- **Scroll memory** (`scroll-memory.tsx`, mounted in the root layout). The position is stored per URL at the moment a link is clicked (capture phase), and recording pauses while the page is leaving (Next scrolls to the top). A route change that did not follow a click, submit or Enter is a history traversal: Next commits it before `popstate` listeners can run, so the saved position is re-applied in the layout effect of that commit, with `behavior: "instant"` (the site has `scroll-behavior: smooth`), and held for up to 600ms while images settle unless the shopper scrolls. Result: Back lands on the exact pixel with no flash of the top.
- **Swatch ring** (`.ring-in`). The chosen colour's ring scales in from 0.86 with a fade (`--dur-panel-sm`).
- **Honest limits.** (1) Next does not run a view transition on browser Back, so the reverse photograph morph is only available on forward link navigations (for example the breadcrumb to Shop); Back gets exact scroll restore and the route fade instead. (2) A shared-element travel for the swatch ring did not take part in Next's navigation transition (the `swatch-ring` group never appeared), so it was replaced by the CSS entrance above. (3) Search to product has no shared element: result rows and the cards underneath would collide on `product-<handle>`; the overlay closes and the standard route transition runs. (4) Nothing here is scroll-hijacked: every scroll effect is CSS and tied to the native scroll.
- **Hero cut by screen shape (Step 17 fix).** `HeroVideo` chooses the portrait cut (`hero-mobile`, which follows the model) with `(orientation: portrait)`, not the 768px width breakpoint, for the video sources and the posters (`landscape:` / `portrait:` variants). A phone in "desktop site" mode (980px wide), a portrait tablet or a narrow window used to get the 16:9 cut centre-cropped to a tall screen, which cropped the model out. `<source media>` is unreliable on video, so an effect enforces the same choice and follows rotation. Non-hero images keep their container-based breakpoints.


### 13.10 Robustness rules found by stress testing (Part 2, Dec 2026)
- **A filled transform animation re-parents `position: fixed`.** Any ancestor that keeps a `transform`, `filter`, `will-change: transform` or a forwards-filled transform animation becomes the containing block for its fixed descendants. Entrance animations on wrappers use `backwards` (the end state equals the resting state), never `both`/`forwards`. This broke the phone buy bar on product pages (`.pdp-in`); guarded by `tests/part2.test.ts` and `npm run e2e -- stress-pinned-bar`.
- **View Transitions swallow taps.** The browser routes pointer events to the transition snapshot, so `::view-transition { pointer-events: none }` is set and the page stays live; only elements with their own `view-transition-name` (the header) are dead for about 300 ms. Keep transitions short.
- **Overlays that can be re-opened mid-exit must reset on open, not on mount** (search clears its query when `open` turns true).
- **Short landscape phones (height <= 480px):** hero copy padding is reduced so the headline and primary action stay on the first screen.
- **Large text (150%, 200%):** menu footer rows wrap; no fixed-width rows in overlays.
- **Hero posters are one `<picture>` selected by orientation** (no second download); genuine 4K sources are optional and never upscaled.
- **Stress fixtures:** `tests/fixtures/stress-catalogue.cjs` builds synthetic products (long names, no photos, 12 photos, sold-out sizes, 60-item collection, huge prices, long reviews). Run on a separate build (`COMMERCE_PROVIDER=fixture COMMERCE_FIXTURE=... NEXT_DIST_DIR=.next-stress`, refused when `VERCEL_ENV=production`) on port 3101: see `tests/e2e/stress.cjs`.


### 13.11 Part 3 final refinements (Dec 2026)
- **Brand statement (home, between Bestsellers and the trust strip).** Data-driven `statement` section: the authentic About sentence set as `.t-display` (max 26ch) with a masked word cascade (`ScrollWords flow` + `.scroll-flow` on the block: one `view-timeline`, words staggered 1.6% each over `cover 6%..24%`, scrubbed by scroll, reversible, off for reduced motion), then Quality / Modesty / Purpose rows linking to the collections (hairline rows, chevron nudges 4px on hover, 64px touch rows), then the "Our story" link. No new copy was written. Per-word timelines (`.scroll-word`) stay for short headings; use `flow` for anything over one line.
- **Header surface is `bg-black/98`** with blur: content no longer reads through the bar while scrolling (it did at 85%).
- **Hero control layer.** The play/pause control is portalled into `#hero-controls` (above the scrims, `pointer-events: none` layer; the button is `pointer-events-auto`). `.hero-copy` is `pointer-events-none` with only the CTA re-enabled, so neither the copy block nor the scrims can swallow a tap. See `tests/e2e/hero.cjs`.
- **Interaction review verdict:** hero develop, masked type, scroll depth, FLIP reflow, magnetic controls, spring bag with gesture dismissal, origin-aware zoom and the shared-element product morph were reviewed from recordings and frame strips (`docs/part3/`); only the statement cascade needed change (it fired in a ~120px window and was effectively invisible). Nothing else was altered: no gratuitous new effects.
- **Tooling lesson:** if a CSS edit does not appear in a production build, `rm -rf .next` and rebuild (Turbopack served a stale chunk once).

## 14. Upcoming products and the gift builder (Dec 2026)
- **Upcoming state is a status, not a sale:** a "Coming soon" label (text, never a sold-out style), a provisional price range labelled provisional, then the early-access form. No delivery or checkout copy, no Add to bag, no quick add.
- **Early access form** (`WaitlistForm`): email, optional colour/size/gift choices as `aria-pressed` pills, a separate unticked marketing-consent checkbox, a honeypot; the response is honest ("opening soon" when the service is unavailable, never a false success).
- **Gift builder:** two columns from `lg` (steps left, sticky summary right), on phones the summary sits below the steps and a pinned bar (total plus "Review", anchored to `#gb-summary`) shows until the summary is on screen; options are cards (functional), photography square-edged; preview tiles use the real photograph, else the colourway as a plain swatch; capacity is a thin bar with a plain-language refusal and a one-tap "Switch to the Large"; errors are `role="status"`.
- **Imagery:** optional bands (`OptionalPhoto`) render nothing when the slot is empty; flagged assets show a quiet "Concept preview" label. No empty rectangles, no placeholder text.
