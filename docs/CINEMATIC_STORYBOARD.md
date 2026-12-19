> **Status: cancelled by the founder on 10 Dec 2026. The original site (commit 9f2e214) is kept exactly as it is. Nothing in this document is applied, and the preview routes it describes were removed. Kept as a record only.**

# Cinematic storyboard, shot list and generation prompts

Planning only. Nothing has been generated, bought or uploaded. Spend: £0. Written 10 Dec 2026 for the dedicated cinematic phase.

## Rules this plan keeps

- The product is always real photography or real footage. Higgsfield, Nano Banana and Kling are used only for empty environments, light and backdrops, never for a shemagh, thobe, kufi or prayer mat, and never to animate a product photograph (the model would invent the weave and embroidery). Source: `docs/CREATIVE_VISION.md` section 3.
- No generated people, text, calligraphy, Arabic script or religious building shapes (the mihrab restriction stands). Plain rectangular doors, pillars and walls only.
- Inter stays the site font. Layout stays the original homepage. These assets slot into the existing hero, collection headers and story sections.
- Every generated still is one static image, 120 KB or less after compression, lazy loaded below the fold. No generated video on the homepage.

## What we already own

| Asset | Path | Use | Limit |
|---|---|---|---|
| Hero footage (garden walk) | `public/media/hero/hero-desktop.webm` 5.1 MB, `hero-mobile.webm` 2.7 MB, posters | Opening scene | Largest download on the site; replace with a lighter cut when new footage exists |
| Embroidered corner, close up | `public/media/products/FullSizeRender.jpg` (1206 x 1578), `FullSizeRender_62807020-9d95-492f-98e9-286f7f3fdfd6.jpg` (1206 x 1593) | Material scene | Only 1206 px wide: soft when shown full width on a large screen |
| Campaign posters | 14 square images 1206 px | Product cards and galleries | Logo, gold frame and calligraphy are baked in, so they cannot be reused as backgrounds |
| Cloth in packaging | `IMG_2948`, `IMG_2949`, `IMG_2956` (about 2.7K) | None yet | Cloth is in plastic bags |

There is no clean studio shot of a shemagh and no footage of cloth moving. That is the real limit on a cinematic reveal, and generation cannot fix it honestly.

## The sequence (one signature moment, 5 frames)

1. **Opening.** Existing garden footage with the slow pointer drift (already live). Headline left, one button.
2. **Material.** Real embroidery close up replaces the footage as the page scrolls (built as a prototype in `/preview/inter`, not on the live homepage).
3. **Product in low light.** A real shemagh shot in a dark room, single window light from the left. Needs the shoot below.
4. **Collections.** The unchanged collections section.
5. **Close.** The unchanged story and shopping band.

Mobile: portrait crop of frames 1 to 3 (9:16), same order, no pinned scrolling.

## Shoot list (free, phone, 30 to 40 minutes)

Settings for all: 4K if the phone allows, 30 fps (60 for the drape), exposure and focus locked, no logos in frame, clean pressed cloth, plain dark wall or black fabric behind, one window as the only light.

1. Shemagh unfolded slowly, held at the top corners (10 to 15 s).
2. Embroidered border panned at a few centimetres (8 s), macro mode.
3. Cloth turned or lifted with a small fan out of frame (8 s).
4. Thobe collar and buttons (6 s). Kufi mesh crown (6 s).
5. Same scenes vertical for 9:16.

## Backdrops worth generating (after approval)

Each is a single still, used behind a title, one per page. Run each at most twice. Stop on the first usable result. Reject anything with text, people, fabric, patterns that read as a product, or religious architecture.

| # | Placement | Aspect | Prompt |
|---|---|---|---|
| 1 | Shemaghs collection header | 21:9 | Empty pale limestone courtyard at first light, long soft shadows from a row of plain square pillars, muted warm neutrals, photographic, no people, no text, dark empty area on the left third |
| 2 | Thobes collection header | 21:9 | Quiet corridor of pale plaster walls, one plain rectangular doorway of daylight at the far end, soft shadow, photographic, no people, no text |
| 3 | Our story | 16:9 | Dark plaster wall with one slow diagonal band of warm window light, fine surface texture, nothing else in frame, no people, no text |
| 4 | Gifts and winter | 16:9 | Pale winter morning light through a frosted window onto a bare stone floor, soft and cool, empty room, no objects, no people, no text |
| 5 | Prayer essentials header | 21:9 | Low warm sun on a bare wooden floor, long shadow of a window frame, empty room, photographic, no objects, no text |

Tool choice: Higgsfield "Soul Location" (built for environments) or Nano Banana. Neither price is verified.

## Cost and approval (unchanged)

- Read-only Higgsfield connector on 10 Dec 2026: 10 credits, free plan. It cannot generate and does not show the credit price of an image.
- Pilot proposed: backdrop 1 only, at most 4 credits, stop if the price cannot be seen before generating. Needs the full Higgsfield connector added and the founder's yes. No purchases, subscriptions or top-ups.

## Acceptance for any generated backdrop

- Looks photographic, not painterly or glossy, and stays plain behind white text.
- Under 120 KB as AVIF or WebP, home page load speed unchanged (check largest paint before and after).
- No second use of the same image, no resemblance to a product.
- Founder approves the still before it is added to any page.

## Social content

Short vertical clips cut from the same real shoot (frames 1 to 4 above). Backdrops 3 to 5 can sit behind quote or announcement posts. No generated product footage. Nothing is posted without approval.
