# Photography audit, standard and approval workflow

Audit date 12 Dec 2026. **Verification level:** catalogue and database metadata only (image counts, roles, pixel sizes, framing flags). I did not open or judge the image pixels in this pass, so lighting, backgrounds and distractions are described from the earlier visual audit in `docs/MEDIA.md` and `docs/PHOTOGRAPHY_BRIEF.md`, not re-observed. Live photography has not been changed.

## Current state (live database)
| Product | Photos | Roles | Pixel size | Notes |
|---|---|---|---|---|
| Al-Mukallah Edition (Royal Black) | 1 | front | 1206 x 1212 | supplied square campaign poster, frame and logo baked in |
| Ar-Rawdah Edition (Pristine White) | 1 | front | 1206 x 1203 | same |
| Al-Qafsah (Royal Navy) | 1 | front | 1206 x 1205 | same |
| As-Sayyani (Cream Gold) | 1 | front | 1206 x 1211 | same |
| Ath-Thalib (Deep Emerald) | 1 | front | 1206 x 1204 | same |
| Al-Bahiyyah (Grey) | 1 | front | 1199 x 1211 | same |
| An-Nur Collection (lightweight) | 2 | detail | 1206 x 1578 / 1593 | portrait; no whole-garment front |
| Al-Layl Collection (lightweight) | 3 | flat | up to 2702 x 3603 | highest resolution in the catalogue |
| White Saudi Thobe Ad-Daffa | 1 | front | 1206 x 1206 | poster |
| Black Saudi Thobe Ad-Daffa | 1 | front | 1206 x 1203 | poster |
| Masri Banded Kufi (white, black, grey) | 1 each | front | about 1206 square | posters |
| Portable Pocket Prayer Mat | 3 | flat | 1206 x 2144 | portrait |
| Djellaba, Quran, Turkish prayer mat | 0 | none | none | never launched; no imagery, correctly none |

Findings, all products: no close-up of the material (except An-Nur detail shots), no worn or lifestyle image, no packaging shot, no per-colour image for variant swatches, nothing above about 1206 px (a 2x screen shows them soft), posters carry baked-in frame and logo so the garment is hidden, mixed aspect ratios (square, 3:4 portrait, 4:7 portrait). The "Royal White" shemagh in your brief is listed as **Ar-Rawdah, Pristine White**; tell me if that is a different product.

## Priority order (what to shoot or replace first)
1. **Al-Mukallah (Royal Black) and Ar-Rawdah (Pristine White) shemaghs**: front on a clean ground, weave macro, worn, draped; these carry the brand.
2. White and Black Saudi thobes: front, collar and button detail, worn.
3. Masri kufis (three colours): front, band detail, worn.
4. An-Nur and Al-Layl lightweight shemaghs: one whole-piece front per colour.
5. Portable prayer mat: one in-use shot, one folded-in-pouch shot (only if you confirm what the stock really is).
6. Remaining shemagh editions (Qafsah, Sayyani, Thalib, Bahiyyah).

## The one standard
| Slot | What | Format |
|---|---|---|
| Main | Whole product, clean ground, no baked-in text, frame or logo | 4:5, at least 2000 px wide |
| Second angle | Back or three-quarter | 4:5 |
| Material close-up | Genuine weave, stitching, collar, embroidery, macro-sharp | 1:1, 1600 px or more |
| Lifestyle | Worn or styled, modest, natural | 4:5 (3:2 for wide slots) |
| Colour / variant | One main image per colour so the swatch swaps the picture | 4:5 |
| Packaging | The real packed product | 4:5 |
| Optional video | 6 to 12 s loop, 4:5 and 9:16 | 1080p minimum |
Consistency: one light direction, the same ground across a collection, the same framing and product scale. **4:5 is the pick for the existing grids and product pages** (the gallery adapts to any ratio, nothing needs redesigning). Full camera and light detail: `docs/PHOTOGRAPHY_BRIEF.md`.

## Asset categories (keep them apart)
Use the content library (`/admin/content-library`) and tag every file with exactly one of these, so a generated or enhanced picture can never be confused with the real product:
| Tag | Meaning | May appear on a product page |
|---|---|---|
| `prov:genuine` | Your own untouched photograph | Yes, once approved |
| `prov:enhanced` | A genuine photograph with light, crop, clean-up or upscaling only; original kept | Yes, once you have compared it with the original and approved it |
| `prov:lifestyle` | A real photograph of the product in use | Yes (lifestyle slot) |
| `prov:campaign` | Creative or composited marketing imagery | Never as the product; campaigns and social only |
| `prov:generated-video` | AI-generated video | Never as the product; campaigns only, labelled |

## Approval workflow (genuine to enhanced)
1. Upload the genuine original to the library. It is kept as uploaded and never overwritten (originals also stay on your own drive: `docs/BACKUP.md`).
2. Create an enhanced version with any tool you choose (only light, crop, clean-up, upscaling; no change to shape, texture, weave, embroidery or colour). Upload it as a separate asset tagged `prov:enhanced`, linked to the same product.
3. Compare the two side by side at full size, on a phone and on a laptop. Check colour (hold a physical item next to the screen), pattern, texture, stitching, proportions and packaging.
4. Approve only if nothing about the product has changed. Approval in the library records who and when. To replace live photography you then upload the approved file in `/admin/media`; I will not swap live images without your approval.
5. Anything that fails the check is retired, not deleted.
**Not built:** an automatic before-and-after viewer. The comparison is the two library previews opened together. **Higgsfield** stays a future option for campaign material only: nothing was purchased, no credits were used, and the launch does not depend on it.
