# Product register: every product discussed, where it lives, and what is missing

Compiled 20 Dec 2026 from the live database, `data/catalogue.json`, `data/gifts.json`, `data/media-manifest.json`, `docs/PRODUCT_READINESS.md`, `docs/WINTER_GIFTING_PLAN.md`, `docs/progress/03-winter-gifting-and-part4.md` and `docs/MASTER_ROADMAP.md`. Status words are the dashboard's (Published, Draft, Archived, Supplier sourcing, Sample testing, Ready to launch, Discontinued). Manage all of it at **/admin/readiness** ("Product pipeline"); nothing needs code or a redeploy. Nothing here invents a price, stock figure, supplier availability or date.

## Published (live in the catalogue; stock uncounted, so ordering is paused)
| Name | Handle | Notes |
|---|---|---|
| Al Sitr, Al Safa, Al Bahr, Al Raml, Al Zaytun, Al Fiddah | al-mukallah-royal-black, ar-rawdah, al-qafsah, as-sayyani, ath-thalib, al-bahiyyah | the six shemaghs (new names, old handles kept for reviews and redirects) |
| An-Nur Collection, Al-Layl Collection | an-nur-collection, al-layl-collection | Al-Layl has a Blue variant |
| White and Black Saudi Thobe Ad-Daffa | white-saudi-thobe-ad-daffa, black-saudi-thobe-ad-daffa | 5 sizes each |
| Masri Banded Kufi in White, Black, Grey | masri-banded-kufi-white, -black, -grey | £14.99 each |

## Private, kept, not sold publicly
| Name | Where | Notes |
|---|---|---|
| Portable Pocket Prayer Mat | database (live, purchasable, but private through `launch.privateProducts`) | about 270 units existed on Shopify, not verified; held for TikTok Shop, complimentary gifts and prospect gifts. A second private handle, `untitled-may21_11-49-46`, has a photograph in the media manifest but no database record |

## Coming soon (in the database, hidden until you approve)
| Name | Handle | Notes |
|---|---|---|
| Heavyweight Moroccan Djellaba | heavyweight-moroccan-djellaba | 3 colours, 15 variants, provisional £54.99 to £59.99; supplier candidates in `docs/PRODUCT_READINESS.md`, none verified |
| Premium Hardcover Quran (Mushaf) | premium-hardcover-quran-medium | 3 variants, from £19.99 |
| Turkish Prayer Mat | turkish-prayer-mat | 3 variants, from £24.99; a supplier quote of US$5 each exists, excluding landed cost |

## Private drafts added on 20 Dec 2026 (placeholders only: no price, variants, supplier or photograph)
| Name | Handle | Why it exists |
|---|---|---|
| Masri Banded Kufi, Blue | masri-banded-kufi-blue | You asked for it in the public collection. **No record of a blue Masri kufi exists anywhere I can read**: not in the database, the catalogue file, the media manifest, the docs or the reviews. I could not check the old Shopify store (its connector needs you to sign in again). It cannot go public without a photograph and a price from you |
| Winter Thobe | winter-thobe | on your list; the only winter item previously recorded was the djellaba |
| Wudu and Istinja Bottle | wudu-istinja-bottle | WuduMate is noted as phase two; nothing contacted or quoted |
| Attar and Fragrance | attar-fragrance | on your list; no earlier record |

## Gifting (separate gift system, hidden while `launch.futureFeaturesPublic` is false)
- **Boxes:** Medium, Large, Grand (capacities provisional; box prices 0 until samples are measured).
- **Presets in `data/gifts.json`:** The Essentials, The Gentleman, The Heritage, The Royal (marked live in data, purchasing off); Women's collection and Couples' collection (planned, empty).
- **Categories:** Qur'an, prayer mat, kufi, shemagh, Saudi thobe, winter djellaba, plus hijab and abaya ("Coming later").
- **Named by you but with no record yet:** "Al-Nur Gift Box" (nearest existing: The Essentials), "Qur'an and prayer mat gift sets" (The Essentials covers a Qur'an, a mat and a kufi), nikah and wedding, Qur'an graduation, Ramadan and Eid, corporate and wholesale gifting (these are occasions and B2B segments in `docs/MASTER_ROADMAP.md` 1B.2, 1B.5, 3.12 and 3.18, not products), personalised gift packaging (packaging suppliers researched in `docs/PRODUCT_READINESS.md`, none ordered).

## Other products mentioned in the docs
Abayas and hijabs (brand architecture: "eventually abayas"; gift categories exist, no product records). Brand ranges: Yaqeen Clothing, Yaqeen Essentials, Yaqeen Heritage, Yaqeen Gifting (`lib/ranges.ts`).

## How publishing works now
1. Prepare privately in the pipeline (stage, supplier, wholesale and landed cost, checks). Drafts and archived products are never returned to the public site at all.
2. A product tagged private stays hidden even if it is otherwise live; **Hide from the public / Make visible** in the pipeline toggles it with no redeploy.
3. Selling is switched on only through the readiness gate (all checks ticked and at least one counted variant) under Products, and stays impossible while the site is in catalogue-only mode.
