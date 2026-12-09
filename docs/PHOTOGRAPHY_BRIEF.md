# Photography brief (for the next shoot)

Why: every product has one supplied square campaign poster (frame, logo and calligraphy baked in, about 1200px). Posters are beautiful as brand pieces but hide the garment: weave, drape, collar, embroidery. The site is built to improve automatically as role-tagged photographs are added (front, back, detail, worn, flat, film); nothing in code needs to change.

## Shot list per hero product (thobes, shemaghs, kufis, prayer mat)
| Role | What | Spec |
|---|---|---|
| `front` | Whole product, clean, no text or frame, flat even light | 4:5, min 2000px wide, neutral ground (black or off-white, consistent) |
| `worn` | On a model, three-quarter and full length, natural movement | 4:5, 2000px wide, same light across the range |
| `back` | Back view or reverse | as `front` |
| `detail` | Close-ups: collar, buttons, embroidery, weave, stitching | 1:1 or 4:5, 2000px wide, macro-sharp |
| `flat` | Folded or laid flat, packaging if relevant | 4:5 |
| `film` | 6 to 12 s loop: drape, walking, fabric movement | 1080p minimum, 4:5 and 9:16, no audio needed |

## Rules
- Plain, consistent grounds across a collection; one light direction; no baked-in text, logos, borders or prices (the site adds its own).
- One colourway per set of angles; variants (colour, size) get their own `front` image so the swatch can swap the picture.
- Keep the existing posters as `front` with `framed: true` until replaced; they are shown whole, never cropped.
- Shoot a hero image for the home page collections: one clear piece per collection in the same style.
- Model: modest styling, consistent with the brand voice; no stock or invented imagery.
- Deliver originals (not screenshots); name files `product-handle_role_n.jpg`.

## Upload
Via the future founder dashboard (role, focal point, fit); until then add entries to `data/catalogue.json` (`images[]` objects) or `product_images` rows in Supabase (`006_image_roles.sql`).

## Winter Collection and Gifting slots (Dec 2026)
Slots live in `src/lib/content/slots.ts` and fill with no code change (dashboard or `content.json` → `media.<slot>`). Empty slots render nothing, never an empty box.
| Slot | Shot | Format |
|---|---|---|
| `winter.hero` | Collection hero: the djellaba, hood up, one calm location | 16:9, 2400px wide, plus a 4:5 mobile crop |
| `winter.studio` | Product on a plain ground, one per colour (Obsidian Black, Charcoal Grey, Desert Taupe) | 4:5, 2000px wide |
| `winter.editorial` | Worn, outdoors or a quiet interior, modest styling | 3:2, 2400px wide |
| `winter.detail` | Heavyweight fabric, stitching, hood | 1:1, 1600px wide |
| `gifts.hero` | The gift box, styled | 16:9, 2400px wide, plus 4:5 |
| `gifts.box` | The real packed sample, open and closed | 4:5, 2000px wide |
| `gifts.editorial` | The gift being opened or given | 3:2, 2400px wide |
| `gifts.detail` | Tissue, box edge, the handwritten message card | 1:1, 1600px wide |
**Rule:** until the product is sourced, any interim image must be flagged `preview: true` so the site shows "Concept preview". Concept imagery is never presented as confirmed stock, and AI-generated images are not used as product evidence. None was supplied or created in this build.

## Creative-phase capture list (priority order, one session for Tier 1)
Why: the supplied posters have logo, frame and calligraphy baked in (some with a person), so **no clean product cut-out exists**. Without one, real product pixels cannot be composited into the cinematic world, and nothing generated may stand in for the product (`docs/CREATIVE_VISION.md`, section 3). Existing assets are reused as they are: the hero loop, the posters as whole framed pieces, and the winter/gifts slots above. Prototyping does not wait for this list.

**Shared settings:** 4K, 25 fps, shutter 1/50 (1/100 for slow-motion), tripod or slider (no hand-held), lowest ISO, 5600 K, shoot RAW or log, a grey card frame at the start of every set, black light-absorbing background where "black" is stated, fabrics steamed and lint-free, no audio needed, subject centred with side margins so the same shot crops to 4:5 and 9:16, hands clean with no jewellery or logos, anyone on camera has agreed in writing. Name files `handle_asset_take.ext`.

| # | Asset | Camera and angle | Light | Orientation and framing | Duration and format | Reused for |
|---|---|---|---|---|---|---|
| **Tier 1** | | | | | | |
| 1 | **Clean front plates**, every hero product, plus an **empty plate** of the same ground | tripod, 85 mm equivalent, lens at product mid-height, square-on, no keystone | two large soft sources at 45 degrees left and right, soft fill from above, no hard shadows | ground that contrasts with the product edge (white thobe on black, black shemagh on mid-grey or white); product fills about 70 percent of the frame with clear margin; no text, frame or logo | stills 2400 px wide, 4:5; the empty plate in the same light | cut-outs for depth planes, shop `front` role, composites into the cinematic world |
| 2 | **Weave macro**: shemagh (Al-Mukallah), white thobe, one kufi | 90 to 105 mm macro, 1:1, camera 30 degrees off flat for the clip, flat-on for stills | single soft source raking at 15 to 20 degrees from camera left so the weave relief reads | fabric fills the frame, edge in focus across the diagonal | clip: slow slider move across the surface, about 8 s; plus 3 stills each, 2000 px | hero macro beat, product pages, scroll-scrubbed texture reveal |
| 3 | **Shemagh in moving air** | side-on, 70 to 100 mm, locked off | strong back-side rim light plus soft front fill so the edges read; black background | hung from the top corner by a clip, small off-camera fan for gentle air; whole cloth in frame | 6 to 10 s at 100 to 120 fps, conformed to 25 fps; 16:9 4K with centre-safe action | hero fabric-in-motion beat, collection transitions |
| 4 | **Unfold and drape** | top-down 90 degrees on black for the unfold; side-on for the drape over a plain plinth | one large soft source above, slightly behind camera; light flag to keep the ground black | folded shemagh unfolded by clean hands in 6 to 8 s; separate take of it draped and settling | 6 to 8 s each, 4K, 25 fps | product reveal, gifting open, "unfolding" scroll sequence |
| 5 | **Fabric wipe** (transition plate) | locked off, 50 mm, cloth pulled across the lens | soft even light on black cloth with a visible edge | black cloth drawn left to right across the whole frame, edge visible, then clear | 3 s at 120 fps, conformed; plus the same pulled right to left | a real wipe between sections (luminance key), reusable everywhere |
| **Tier 2** | | | | | | |
| 6 | **Thobe construction** (collar, placket buttons, pocket stitch, cuff, hem, inside seam, side seam) | stills 1:1 macro at 45 degrees; hanging thobe 85 mm with a slow tilt down | single soft key from camera left, small fill | detail fills the frame; the tilt covers collar to hem | 8 stills at 2000 px; one 8 s tilt clip | product pages, craft story, scroll detail beat |
| 7 | **Kufi detail and turntable** | band and stitching 1:1 macro at 45 degrees; turntable at 50 mm, camera at mid-height | two soft sources at 45 degrees, black ground | kufi on a neutral head form, one slow turn | 3 stills; 10 s turntable, 4K | scroll-scrub 360 spin, product page |
| 8 | **Packaging and gifting** (real packed sample) | overhead and 3/4 at 50 mm | one large soft source from above | box closed, lid opening, tissue unfolding, handwritten card, ribbon or seal | stills 2000 px; open sequence 6 s, 4K | `gifts.box`, `gifts.editorial`, gift opening sequence |
| 9 | **Light sweep on product** | locked off, 85 mm, same framing as plate 1 | two lights, one moved slowly across so the light travels over the product | product on black, centred | 6 s, 4K | real "light moves, product does not" sequence (concept D), no generation needed |

Priorities: items 1 to 5 are one half-day and unlock the hero, the product reveal and the transitions. If time is short, do **1, 2 and 3** only. Real footage here also removes the need to generate any product fabric.
