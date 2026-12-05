# DIRECTION.md: Yaqeen creative direction

**Status: DIRECTION APPROVED by the owner (with the modifications in section 4). Implementation NOT started.** Next: Step 7 benchmarking with Playwright, then staged implementation, then the Step 14 motion review.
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

## 5. Typography (to be confirmed after Step 7)
Weight 600 is a starting point, not a rule. Inter variable, 500 to 600 by role, never thin, never heavy:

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
