# DIRECTION.md: Yaqeen creative direction

**Status: DIRECTION APPROVED by the owner (with the modifications in section 4). Step 7 benchmarking DONE (section 14). Step 8 implementation DONE (section 15).** Next: owner review of the preview, then the Step 14 motion review.
Inputs: `PRODUCT.md`, `DESIGN.md`, the Taste skill (`design-taste-frontend` 2.5.1), Playwright inspection of the current build, and the owner's brief. `DESIGN.md` stays the system reference; this file is the creative layer above it. Where this file proposes a change to `DESIGN.md`, it is listed in section 7 and applied only after approval.

## 1. Critical evaluation of the current direction

**Keep (it works):** pure black, crisp white, gold as a whisper; the cinematic hero film; the Arabic mark as the only logo; no cards; honest UI (nothing claimed that is not live); mobile ergonomics (bag sheet, pinned buy bar, 48px pills); Inter in the original Shopify face.

**What holds us back (evidence from the build):**
1. **Photography is the ceiling.** 14 products average 1.4 images each. The tiles are graphic posters with the frame, product name and calligraphy baked into the picture, so the shop grid reads as one repeated image and the weave, cut and drape of the garment are invisible. No layout can fix this. The direction must look excellent now and get better after a shoot.
2. **The homepage repeats one grammar.** Eight full-width bands (collections, bestsellers, feature, occasions, reviews, trust, community) share the same heading-plus-content rhythm. The reviews and trust bands carry little weight because there are no individual reviews yet, only the 4.97 aggregate.
3. **Weight does all the work.** Inter at 650 to 700 on every heading reads as the Horizon/Shopify default. Premium references (Aesop, Loro Piana, COS) get hierarchy from space, scale and tone, not boldness.
4. **Product presentation is standard.** Square image, stacked details. Apple-level presentation (large object, detail, considered sequence) is absent. It is limited by thin photography and by the rule against invented copy.
5. **Motion is spent in the wrong place.** The scroll-driven reveal on collection tiles is a template move (Taste lists it under "never"). Motion earns money in commerce interactions (variant change, add to bag, delivery progress), not in section entrances.
6. **Copy hygiene.** About 21 em dashes in visible copy (for example "Sign-ups are opening soon — please check back shortly"). Replace with commas, colons or full stops.
7. **Gifting is a stated pillar with no front door.** It appears only as occasions and a private page. AOV levers (Complete the Look, smart bag) exist but are not designed into the page rhythm.

## 2. Taste settings, translated

Taste 2.5 has no numeric dials; it works through dealt compositions, a fixed moment catalogue and a hover layer. Your suggested settings are mapped to what they control here:

| Setting | Controls | Suggested | Recommended | Why |
|---|---|---|---|---|
| Design variance | how different each section's composition is | 8 | **6** | High variance depends on rich, varied photography we do not have yet. 6 gives distinct sections without forcing awkward crops of poster tiles. Rises to 8 on Our Story and gift pages after a shoot. |
| Motion intensity | moments, entrances, hover layer | 4 | **4 on first view and product, 2 elsewhere** | Motion belongs where it helps buying. |
| Visual density | words and elements per screen | 3 | **3 on home, 4 in product, bag and checkout** | Buyers need facts at the point of purchase. |

**Imagery exception (founder-approved 9 Dec 2026):** generated conceptual environments, backgrounds and light are allowed in the creative phase only under `docs/CREATIVE_VISION.md` section 3; stock photography is still never used and products are always shown from real photography.

**Taste rules we deliberately override (owner identity wins):** dark pages and "never #000" (we are pure black by owner decision); stand-in stock photography (never used here); "one section per screen" (kept as a guideline, not a gate). **Taste rules we adopt:** no captions under images, no tile or row that fades in on scroll, hero enters once on load, one or two dealt moments per page (`word-highlight`, `picture-develops`, `photo-chapters`), a hover layer that answers the pointer, copy that names things, no invented claims.

## 3. Three refinements (same identity, different emphasis)

### A. Quiet Gallery (COS, Loro Piana, Aesop)
- **Mood:** a boutique at night. Black walls, objects lit, nothing shouting.
- **Type:** Inter Display (opsz), headlines **600** (down from 650/700), body 400, prices 500 tabular, tracking -0.025em. Sizes at the low end of the current scale (hero 36 to 40px mobile, 64px desktop; section heads 26 to 30px mobile). Hierarchy from scale, space and tone (white, 74%, 56%), not extra weight. Never lighter than 500.
- **Palette:** current tokens unchanged. Gold only in focus, progress, the "Added" tick and one 1px mark rule.
- **Layout:** the product as an object on black with generous margin; collections as a typographic index with image on hover and tap; six homepage sections, each a different composition; one idea per screen.
- **Motion (3):** hero entrance once; hover steps; image cross-fades; no scroll reveals; one dealt moment (`word-highlight` on the brand sentence).
- **Commercial:** protects a premium price perception, shortens the path to the product, works with thin photography because space does the work. Supports gifting and B2B credibility.
- **Risk:** can feel sparse or cold; closest to generic luxury, so differentiation must come from the Arabic mark, the film and the copy.

### B. Editorial Cut (COS, Represent, Hifdh Club)
- **Mood:** a printed lookbook. Cropped, asymmetrical, confident.
- **Type:** headlines 600 with large light (300) statements for contrast; numbered indexes in tabular figures; Cormorant italic only for scripture.
- **Palette:** unchanged.
- **Layout:** asymmetrical 12-column offsets, mixed crops (4:5, 3:4, wide), full-bleed chapters, collection essays. Variance 8, density 3.
- **Motion (4):** `photo-chapters` story, one pinned sequence.
- **Commercial:** strongest brand storytelling and gifting editorials; best for repeat visits and social content.
- **Risk (high today):** needs photography and copy we do not have. Cropping poster tiles looks awkward; storytelling invites invented copy, which is banned.

### C. Precise Instrument (Revolut, Stripe, Linear, Apple)
- **Mood:** exact, responsive, tactile. The site feels engineered.
- **Type:** Inter 600 and 500, tabular numerals, a tight scale with small sentence-case labels.
- **Palette:** unchanged, with white used for state and focus.
- **Layout:** modular grid, sticky buy panel, live variant image, delivery meter, comparison and bundles, structured B2B quote flow. Density 4 to 5, variance 5.
- **Motion (5 to 6):** spring bag, shared-element transitions, animated counts.
- **Commercial:** best direct effect on conversion and AOV; strongest for B2B and repeat orders.
- **Risk:** an app-like feel can cheapen luxury; the highest motion budget; sits closest to "excessive animation".

## 4. Approved direction: Quiet Gallery, with a precise engine and selective editorial moments

Owner balance (guidelines, not rigid): **50% Quiet Gallery, 35% Precise Instrument, 15% Editorial Cut.** Settings: variance 6 (7 on campaign pages), motion 4 on first view, product and purchase and 2 elsewhere, density 3 on home and 4 in commerce.

| Share | Owns | Where it shows |
|---|---|---|
| 50% Quiet Gallery | premium, understated presentation, space, type tone | home composition, collections, product objects, footer |
| 35% Precise Instrument | seamless interaction and effortless buying | search, navigation, variants, bag, delivery, checkout, wholesale enquiry |
| 15% Editorial Cut | distinctive storytelling, campaign layouts | Our Story, occasion and gift pages, one cinematic homepage chapter, using existing assets only |

## 5. Typography (confirmed by Step 7, final values in section 14.3)
Weight 600 was a starting point, not a rule. Inter variable, 500 to 600 by role, never thin, never heavy:

| Role | Start | Notes |
|---|---|---|
| `.t-hero` | 600 | -0.03em, low end of the size scale |
| `.t-display`, `.t-title` | 600 / 550 | try 550 where headings are long |
| `.t-sub`, nav, labels | 550 / 500 | |
| Buttons | 600 | |
| Product title, price | 500, tabular | |
| Body | 400 | white 74% |

Step 7 renders the same headings and product rows next to Revolut, Apple, Linear and premium fashion references at 390 and 1440 in Playwright; weights are fixed from that comparison, not from taste alone.

## 6. Photography and media (existing genuine assets only)
No invented product photographs, no generic stock. The owner is improving photography separately, so the build must make replacing and adding images trivial:
- Every image and video is **data**, never a hardcoded path: per product `images[]` with a role tag (`front`, `back`, `detail`, `worn`, `flat`, `film`) and focal point; homepage slots stay in `content.json` / `media.<slot>`; founder-dashboard replacement means swapping a media asset, no code.
- **Layouts choose by what exists** (image count, aspect, roles), so a page with one image looks deliberate today and upgrades automatically after a shoot (gallery, detail close-ups, worn views, product film). Current images are shown as supplied.
- Creative ambition is never capped by today's photos: editorial and campaign layouts are built to accept richer media when it arrives.

## 7. Homepage: six sections, each different, each with a commercial job
| # | Section | Composition | Job |
|---|---|---|---|
| 1 | Hero film (kept as is: motto, mark, film) | full-bleed, one action | entry to the shop |
| 2 | Collections index | type-led list, image on hover and tap | route to shemaghs, thobes, kufis |
| 3 | Bestsellers | product rail with functional product cards, quick add | convert proven products |
| 4 | Thobe feature | editorial split using existing images and original copy | lift a high-value item |
| 5 | Gifting and occasions | only shows what is genuinely live (see 8); hidden otherwise | capture gift intent |
| 6 | Trust and community | delivery and returns facts, genuine reviews when imported, signup | reassure, build the list |

**Cards:** used where they improve function (product cards, bag suggestion, gift choice, form panels). Not decorative; editorial photography stays square-edged. A single radius token is set in the implementation stage.

## 8. Gifting: prepare the architecture, launch nothing unvalidated
- Gift audiences (for him, for her, couples, Nikah, Ramadan, Eid, other) are **data** (`kind`, `tags`, `status` already exist in the schema). A gift collection or box is visible only when `status` is active **and** it holds at least one available, validated product; otherwise it does not render anywhere (home, nav, search, sitemap, feed).
- No empty collections, unavailable products or unvalidated boxes appear publicly. The "Ramadan Nights, coming soon" tile on the home page is **hidden by default** until the owner approves launching it.
- Supplier, quality and viability work is the owner's; the build adds a `validated` flag per gift product so launch is a data change.

## 9. Delivery, promotions and commercial settings
- **No hardcoded commercial numbers.** The £60 threshold and £3.95 UK charge live only in `data/site.json` (later Supabase settings) and are placeholders until the owner confirms the shipping strategy. Components, `content.json` copy, JSON-LD, feed, Stripe shipping and the bag all read them; copy uses a placeholder token resolved at render, and a test fails on any literal amount.
- **Promotional restraint:** the announcement strip is **off by default** and shown only when the owner enables it; free-delivery progress appears in the bag, in context; no standing discount banners; the signup incentive stays gated (`approved`).

## 10. Motion
Functional first: search, navigation, variant swap, bag, add to bag, delivery progress, purchase. Plus **at most two** cinematic editorial moments where they elevate the brand (a hero handoff and one Our Story chapter, from existing assets). No tile reveals on scroll. A dedicated advanced motion review happens in **Step 14** with Emil Kowalski's skills and Animations.dev (the Animations.dev source and licence are verified before use). Reduced motion always respected.

## 11. DESIGN.md amendments (approved in principle, applied at implementation)
Weight roles (section 5); cards allowed where functional (replaces the no-cards principle); remove `.scroll-reveal` on tiles; no em dashes in visible copy; six-section homepage rule with no two adjacent sections alike; media as role-tagged data; commercial numbers config-only; promotional restraint; Taste overrides from section 2.

## 12. Sequence
1. **Step 7: benchmark with Playwright** (type specimens, home, product page, search, bag, gifting, wholesale) against Revolut, Apple, Linear, Stripe, COS, Aesop, Loro Piana, Represent, Hifdh Club and The KIC. Needs the owner to allow the reference hosts on the environment; findings summarised in a short doc, bulky screenshots kept out of git.
2. Staged implementation, one checkpoint commit per stage: copy and type, config-driven commerce numbers, homepage rhythm, product page, commerce flow, gifting architecture, media slots.
3. **Step 14:** advanced motion review.

## 13. Open owner items
Final shipping strategy; gift suppliers and product validation; Ramadan tile launch; YouTube URL; product photography; Vercel preview access (Deployment Protection).

## 14. Step 7: benchmark findings (Playwright, Dec 2026)

### 14.1 What was and was not measured
Real Chromium renders at 1440x900 and 390x844, computed styles read from the live DOM, screenshots at load and after a 1100px scroll. Screenshots stay in `/tmp`, not git.

| Accessible, measured | Blocked by bot protection (not circumvented) | Not confirmed |
|---|---|---|
| Apple, Linear, Stripe, The KIC, Represent, East Essence, Amsons, Yaqeen (current build) | Revolut 403, COS 403, Aesop 403, Loro Piana 502 | Hifdh Club (no site found, excluded) |

Limits, stated plainly: homepage and first scroll only (product pages, search and bag of competitors were not inspected); Represent's images were blocked by the sandbox so only its type and controls were read; Linear's hero animates in, so its first screenshot is empty, though its type was measured; Revolut, COS, Aesop and Loro Piana principles come from the owner's Revolut `design.md` and general knowledge, and are not evidenced here. No claim below about those four rests on a render.

### 14.2 Measured comparison (desktop 1440 / mobile 390)
| Site | Hero type | Weight | Tracking | Header | Buttons |
|---|---|---|---|---|---|
| **Yaqeen now** | 72 / 40px, lh 1.02 | **700** (h2 650) | **-0.035em** | **105px** (strip + bar) | 52px pill, 16/600, hover 300ms |
| Apple (light) | 56 / 32px, lh 1.07 | 600 | -0.005em | 44px, translucent | 44px pill, 17/400, no transition |
| Linear (dark) | 64 / 38px, lh 1.0 | **510** | -0.022em | 73px, blur 20px | 32px pill nav, 13px, **0.1s** |
| Stripe | 48 / 34px, lh 1.15 | **300** | -0.02em | 76px | 40 to 48px, radius 4px, 0.3s |
| The KIC | 207 / 64px | 600 | -0.034em | 76px solid | 44px square, yellow fill, 0.2s |
| Represent | h2 32 / 24px | 500 | -0.05em | promo strip + bar | 52px pill, 16/400 |
| East Essence | 46 / 38px serif | 400 | -0.025em | 88px | 50px pill, 12px caps |
| Amsons | h2 28 / 22px caps | 600 | +0.08em | 78px | 42 to 48px pill, 12 to 16/600 |

Section rhythm: Yaqeen averages 90px (desktop) and 46px (mobile) vertical padding; Apple separates tiles with 12px gaps and lets the product fill the band; East Essence runs about 30px.

### 14.3 Principles, by what the leaders do exceptionally well
1. **Weight is lower on dark, tighter on light.** Light text on black reads heavier (irradiation). Linear, the dark reference, holds 510 at 64px; Apple on white uses 600. Yaqeen is the heaviest and tightest in the set (700, -0.035em). **Confirmed type roles** (Inter variable): hero 600; display and title 550; sub, nav, labels 500; buttons 600 (black on white looks lighter, so it can carry weight); product title and price 500 tabular; body 400. Tracking -0.025em at display sizes, easing to -0.01em by 24px. Hero line-height 1.05. Hero desktop cap 64px (from 72).
2. **Scale restraint.** Apple's headline is 56px with a 28px lead; Linear's is 64px. Only The KIC shouts (207px), and it works because it is one image, one sentence. Yaqeen's 72px at 700 is bolder than all but the KIC for a brand whose positioning is quiet.
3. **Hover is fast, panels are slower.** Linear hovers at 100ms; Stripe and Represent at 300ms on one strong ease-out curve. Yaqeen uses 300ms on a button hover, which feels sticky. Target: hover and press 100 to 150ms, panels and sheets 250 to 350ms, one curve token (the current `cubic-bezier(0.32, 0.72, 0, 1)` is right for panels).
4. **The object is the page.** Apple gives the product 60 to 70% of the first screen, centred on a flat ground, with one filled and one outline pill under two lines of text. East Essence leads with worn product on a real model. Yaqeen's collection tiles are posters with name and calligraphy baked in, so the garment is never the subject.
5. **Chrome is small.** Apple's bar is 44px, Linear's 73. Yaqeen's 105px (announcement plus bar) takes 12% of a 900px viewport before the hero starts.
6. **Calm is the gap in this category.** East Essence opens with a sale hero, a 15% popup, a support widget and a customiser button; Represent with a countdown strip, a 15% banner and a car giveaway; Amsons with a countdown and caps headings. All three are promo-first. Premium references (Apple, Linear, Stripe) carry no standing discounts. This is Yaqeen's clearest differentiation and costs nothing.
7. **Specific facts beat adjectives.** Amsons states "order ready within 2 hours"; East Essence "secure checkout, no account required". A concrete, true fact near the buy button converts; Yaqeen may only state facts that are operational (conditional flags already exist).

### 14.4 What generic e-commerce does poorly (and Yaqeen avoids or must avoid)
Promo banners stacked above the header; chat, popup and reward widgets over content; all-caps 12px buttons; hero images that are sale graphics; serif display on a sans UI (East Essence); caps headings with wide tracking (Amsons); 9 to 11 nav items. Yaqeen's seven-item bar, one-action hero and no widgets already win here; the risk is drifting into it (incentive popups, announcement strip).

### 14.5 How Yaqeen differentiates
The Arabic mark as the only logo, the owner's own film as the hero, pure black with gold as a whisper, an honest UI that states nothing unlaunched, and original copy ("Designed with intention. Worn with Yaqeen."). None of the Islamic e-commerce competitors has a dark, film-led, restrained front door; the KIC is closest in mood but is an institution, not a shop.

### 14.6 The ten highest-impact improvements (each adapts a principle, copies no design or asset)
| # | Action | Evidence | Where |
|---|---|---|---|
| 1 | Recalibrate type: hero 600, display and title 550, tracking -0.025em, hero cap 64px | 14.2 row 1 vs Linear 510 and Apple 600 | `globals.css` `.t-*` |
| 2 | One motion token set: hover and press 100 to 150ms, panels 250 to 350ms | Linear 0.1s; Yaqeen 0.3s on buttons | `ui/button.ts`, nav, bag |
| 3 | Announcement off by default; bar 64px desktop, 56px mobile | Apple 44, Linear 73, Yaqeen 105 | `layout.tsx`, `content.json` |
| 4 | Collections as a typographic index with a clean image on hover and tap; remove the posters-with-baked-text grid and the 250px dead band under it | Apple object scale; screenshot shows empty gap | `sections/index.tsx`, `content.json` |
| 5 | Role-tagged media (`front`, `detail`, `worn`, `flat`) with layouts chosen by what exists; hero and cards prefer `worn` or `front` | East Essence and Apple lead with the object | `catalogue.json`, `lib/card.ts`, `purchase-panel` |
| 6 | Product cards: title 15/500, tabular price 500, swatch count, one-tap quick add, no text on the image | Apple and Linear keep chrome to one line | `product-card.tsx` |
| 7 | Facts at the buy button: delivery and returns as conditional config-driven lines beside the CTA, genuine reviews only from `reviews.json` | Amsons and East Essence specific claims | `purchase-panel.tsx`, `site.json` |
| 8 | Bag as the conversion surface: free-delivery meter, one in-stock suggestion, remove the duplicate "Delivery calculated at checkout" line | Owner's Revolut spec; known defect | `bag-drawer.tsx` |
| 9 | Gifting front door driven by `status` and `validated`; hidden until a gift product exists | Section 8 | `content.json`, nav |
| 10 | Copy and number hygiene: no em dashes in visible copy; £60 and £3.95 only from `site.json`, with a test that fails on a literal | About 21 em dashes found | `content.json`, tsx, tests |

Not recommended after comparison: any standing promotion banner, popup or widget; thin (300) display weights (Stripe's look needs a serif-like sohne and daylight); oversized hero type (KIC scale) for a product brand; copying any competitor's layout, copy or imagery.

### 14.7 Owner decisions this unlocks
Approve the ten actions (or edit the list); confirm weights 600 / 550 / 500 as above; a photography brief (clean front, back, detail and worn views per hero product, consistent ratio) would lift actions 4 to 6 more than any code change; provide Vercel preview access so the same render checks can run on the deployed build.

## 15. Step 8: implemented (approved refinements, Dec 2026)
Owner approvals: type roles (600 / 550 / 500, buttons 600, body 400; hero tracking and 64px cap as starting points, compared visually); announcement off, header 64 / 56px with a prominent mark; faster feedback tokens; role-tagged media with no destructive cropping; cleaner cards that keep the information a buyer needs; bag as a conversion surface; hidden gifting architecture; config-only commercial numbers; no em dashes.

**Collections: rendered comparison (390 and 1440), then a hybrid.**
| Approach | Phone | Desktop | Verdict |
|---|---|---|---|
| A. Typographic index, thumbnail always visible | clear, fast to scan, but 72px thumbnails make the posters unreadable | tidy, but large empty field; the product is small | best for navigation, weakest for "what do you sell" |
| B. Editorial image-led, lead plus 3-up | strongest picture, but the 3-up row wraps titles badly | lead at scale is premium, but a 2 x 2 beside it leaves a hole with three items | right idea, wrong mobile and desktop details |
| **Hybrid (shipped)** | 2 x 2 uncropped squares: all four collections visible in one screen, no hover or swipe | lead collection at scale beside three large-picture rows | strongest discovery and presentation; index kept as `layout: "index"` |

**What shipped:** type roles and scale; 56/64px header, 44/52px mark, stronger hero scrim; motion tokens applied to buttons, links, quick-add, header, dialogs; role-tagged media model, local and Supabase mapping, `006_image_roles.sql`; framed posters never cropped (cards, collection tiles, gallery, feature band); card hover view, option summary, 44px quick-add target; hybrid collections; bag duplicate "Delivery calculated at checkout" removed (returns note instead); gifting/occasion launch gate with Ramadan tile hidden; `lib/settings.ts` plus token copy plus no-literal test; em dashes removed from customer copy. Tests 87 and growing; see `tests/step8.test.ts`.

**Remaining limitations:** photography is still one square poster per product (so no worn/back/detail yet; see `docs/PHOTOGRAPHY_BRIEF.md`); Vercel preview is behind Deployment Protection so verification was local; prices, threshold and UK shipping are provisional; no real reviews imported; Supabase and Stripe unexercised live; Step 14 owns advanced motion; the six-section homepage consolidation (trust plus community) is not yet done.

**Round 2 (customer-experience refinement, audited at 390/768/1440 across 13 routes).** Homepage shortened ~32% on phone (5975 to 4076px) by removing repetition: the "Shop by occasion" band is off by default (`enabled:false`; it re-used collection imagery and the gift lines are not validated); the Feature section renders only when it has its own distinct photo (no second crop of the same poster); occasion collections (`occasion:true`) no longer appear as collection-page chips; footer lost the Jumu'ah/Eid/Ramadan links and was tightened into a two-column phone grid with Partnerships under Help; the footer email signup is hidden on commerce pages (product, bag, search, checkout) where it distracts from buying; 404 now offers Shop and the four categories; route-level loading skeletons for shop, collection and product. Verified: search empty and no-results, bag with items and honest "Checkout is not yet available" state, /cart summary, PDP delivery facts, pinned buy bar appears only after the main button scrolls above the viewport. Before/after: `docs/step8/round2-*.jpg`. Tests: 89.

## 16. Step 10: independent critique and fixes (Dec 2026)
**Method:** two isolated assessments (design review, detector plus measurements) against the local production build at 390, 768 and 1440. Detector: no static findings; live scan only the deliberate Inter choice and one card-title wrap. Measured: no overflow, no console errors, CLS 0, no text under 12px.
**Verdict:** ownable hero, mark and bag; below the hero a competent but category-default storefront. About 20/32 (Acceptable). The product photography (one branded poster per item) carries identity; the UI around it needs structure, not decoration.
**Challenged earlier decisions:** (1) an aggregate rating shown with no imported reviews (removed until Judge.me import); (2) a Checkout button that fails after the click (replaced by an honest email-order path); (3) three category vocabularies (shop chips, collection chips, nav) now reduced to one; (4) a sticky buy column that left 700px of dead black under a single image (image now sticky); (5) a rail that left 40% of the desktop empty with disabled arrows.
**Shipped:** see CLAUDE.md "Step 10". Before/after: `docs/step10/*.jpg`.
**Not changed on purpose:** Inter, black and white identity, hero, original copy, gift/Ramadan gating, quick-add icons (arrow vs plus is a convention), unbranded An-Nur/Al-Layl photos (owner photography), accessibility, type refinement and motion (own milestones).
**Open creative question:** the brand has one memorable object (the film and the mark). A signature product moment needs new photography (worn, back, detail, fit), see `docs/PHOTOGRAPHY_BRIEF.md`.

## 17. Step 13 to 15 note (Dec 2026)
The motion layer is now part of the direction: Quiet Gallery is still by default, Precise Instrument answers inputs inside about 100ms, Editorial Cut owns the few cinematic moments (hero, collections, product morph). Specification and the Emil Kowalski references: `DESIGN.md` section 13. Verification: `tests/e2e/`.


## 18. Part 4 note (Dec 2026)
No storefront redesign. The founder dashboard follows `DESIGN.md` section 9 (same black canvas, hairlines, pills, motion tokens). Delivery, price and policy wording are data-driven from the dashboard settings so copy can never outrun what the owner has approved.
