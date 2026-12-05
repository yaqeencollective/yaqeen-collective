# DIRECTION.md: Yaqeen creative direction

**Status: PROPOSED. Awaiting owner approval. Nothing in this file is implemented.**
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

## 4. Recommendation: A as the identity, with C's discipline inside the buying flow

**Quiet Gallery on the storefront, precision behind the buy button.** B is held back until a shoot exists, then applied to Our Story and gift pages only.

Why:
1. **It fits the evidence.** Thin photography is hidden by space, not exposed by editorial crops (B) or busy interfaces (C).
2. **It fits the business.** Premium British positioning, gifting and B2B credibility are won by restraint. Conversion is won in the bag, variant and delivery moments, which is where C's polish is spent.
3. **It fits your earlier feedback.** You rejected thin, oversized type. A keeps headlines at 600 and reduces size and clutter, not presence.
4. **It is a refinement.** Tokens, black, mark, film and structure stay; weight, rhythm, motion placement and copy hygiene change.

Recommended settings: **variance 6, motion 4 (first view and product) and 2 elsewhere, density 3 (home) and 4 (commerce).**

## 5. The recommended direction in detail

**Homepage rhythm (six sections, no two alike):** hero film; collections index (type-led, image on hover/tap); one bestseller object (large, on black); thobe feature (split, text beside photograph); gifting and occasions (one front door, honest about what is live); trust and reviews (aggregate plus genuine reviews once imported, otherwise delivery and returns facts only); community. Remove the clip-reveal on tiles.

**Product page:** object-first gallery with generous margin; variant change swaps the picture instantly; delivery and returns facts at the button; reviews only from the import; Complete the Look kept; pinned bar kept. Product images are shown as supplied (no cropping of the baked-in frame), arranged so the repeated frame reads as a deliberate series.

**Motion budget:** hero entrance once; hover layer; image cross-fade; bag sheet; delivery progress; one dealt moment on home. No tile fades on scroll. The existing hero drift is kept only if it passes review against `review-animations`. Reduced motion respected everywhere.

**Copy:** original motto and brand sentences only; British English; no em dashes in visible copy; headings name things; buttons are a verb and an object; no invented claims.

**Photography brief (needed for the next level):** per product, a clean front, a back, a detail (weave, trim, stitching), a worn shot and a flat lay on black; consistent lighting; no baked-in text on the product image. Until then, present what exists with care.

## 6. How we will know it worked

Baseline is unavailable (analytics off, checkout not live). Once measurement is on and consented: add-to-bag rate, product-page to checkout rate, average order value, bag suggestion take rate, repeat visit rate, signup rate. Visual QA by Playwright at 390, 768 and 1440 before and after each stage.

## 7. Proposed amendments to DESIGN.md (not applied)
- Display weight 650/700 to 600 on `.t-hero`, `.t-display`, `.t-title`.
- Remove `.scroll-reveal` on collection and occasion tiles; keep the hero drift only after motion review.
- Add a "no em dashes in visible copy" rule to section 7.
- Add the six-section homepage rhythm and the "no two adjacent sections alike" rule to section 6.
- Record the Taste overrides from section 2.

## 8. Stages after approval
1. Copy hygiene (em dashes) and weight scale; checkpoint commit.
2. Homepage rhythm and collections index; checkpoint.
3. Product page object presentation; checkpoint.
4. Commerce flow polish (bag, delivery, gifting front door); checkpoint.
5. Motion review with `review-animations` and `improve-animations`; `break-ui` stress tests.
6. Playwright before/after at three widths, reported per stage.

## 9. Decisions needed from the owner
1. Approve A with C's commerce discipline (or choose B or C, or a different blend).
2. Confirm headline weight 600.
3. Photography: commission the shoot in section 5, or proceed with existing images.
4. Confirm the owner-led placeholders: £60 threshold, £3.95 UK shipping.
