# Media & content guide

Everything visual on the storefront is configured as **data**, not code — so the founder dashboard (and, until it exists, a JSON edit or a Supabase row) can change it.

## Where content lives

| What | Local default | Live (Supabase `site_content` row) |
|---|---|---|
| Media assets (images / videos) | `data/content.json` → `media["<slot>"]` | key `media.<slot>`, value = asset JSON |
| Homepage sections (order, copy, buttons, which media) | `config.sections` | key `config.home.sections`, value = JSON array |
| Announcement strip | `config.announcement` | key `config.announcement` |
| Header navigation | `config.nav` | key `config.nav` |

Types: `src/lib/content/types.ts`. Slot registry (what the dashboard builds upload tiles from): `src/lib/content/slots.ts`. Invalid rows are ignored (`normalizeSections`), so a bad edit can never break the homepage. Content is cached for a few minutes (`cacheTag("content")` — call `revalidateTag("content")` from the dashboard for instant updates).

### Media asset

```jsonc
{
  "kind": "video",                 // "image" | "video"
  "url": "…/hero-desktop.mp4",     // desktop / default
  "webmUrl": "…/hero-desktop.webm",// optional, smaller VP9 rendition
  "mobileUrl": "…/hero-mobile.mp4",// portrait cut for phones
  "mobileWebmUrl": "…",            // optional
  "poster": "…/hero-poster.jpg",   // crisp still: shown first, and kept on slow/data-saver/reduced-motion
  "mobilePoster": "…",
  "alt": "Description for screen readers (video is otherwise decorative)",
  "focal": { "x": 50, "y": 40 },        // where the crop anchors on desktop (% from left/top)
  "mobileFocal": { "x": 50, "y": 35 }   // …and on phones
}
```

Images use the same shape (`kind: "image"`, `url`, optional `mobileUrl`, `focal`, `mobileFocal`, `alt`). A slot with no asset shows an understated dark placeholder (or the linked product's photo), so missing media never blocks a layout.

### Homepage sections

`config.sections` is an ordered array. Reorder it, set `"enabled": false`, or edit any field.

| `type` | Fields |
|---|---|
| `hero` | `media` (slot), `eyebrow?`, `heading`, `sub?`, `ctas[] {label,href,style: primary\|outline}`, `overlay` (0–100 scrim), `align` (left\|center) |
| `statement` | `eyebrow?`, `text`, `cta?` |
| `feature` | `layout` (split \| split-reverse \| overlay), `media?` (slot), `product?` (handle — photo + price fallback), `eyebrow?`, `heading`, `body?`, `cta?` |
| `products` | `eyebrow?`, `heading`, `collection` (handle), `cta?`, `limit?` |
| `collections` | `heading?`, `items[] {handle,title,blurb?,media?}` |
| `values` | `items[] {title,text}` |
| `closing` | `heading`, `cta?` |

## Video: from 4K master to optimised delivery

Upload the **original 4K master once** (keep it as the archive), then produce the renditions the site serves:

```bash
scripts/encode-hero.sh master.mov hero-out      # needs ffmpeg
```

It writes a 1080p desktop MP4 (+ optional WebM), a 720×1280 portrait MP4 for phones, and two near-lossless posters. Upload them to the `site-media` bucket and point the `home.hero` asset at them. Why not serve 4K directly? A 4K file is 4–10× the bytes with no visible gain on a hero that is rarely wider than 1920 CSS px, and it stalls on mobile; the 1080p rendition is encoded at CRF 19 (visually lossless for this kind of footage), so quality is preserved without compression artefacts. For 2×/ultra-wide displays you may add a 2560 rendition and list it first.

Playback behaviour (`src/components/ui/hero-video.tsx`): muted, looped, inline autoplay (`playsInline`); the poster is rendered first and the video fades in when it actually starts; phones get the portrait source via `<source media>`; reduced-motion, Data Saver and ≤3G connections get the poster only; a pause control is provided (WCAG 2.2.2). Keep the video under ~8 MB for phones — the mobile rendition above averages ~3 Mbit/s.

Images are delivered through `next/image` (AVIF/WebP, responsive widths, quality 85–90) — upload one high-quality original and the site serves right-sized versions per device.

## Logo & icons

The wordmark is an SVG path component (`src/components/logo.tsx`, outlined from Inter Display — no webfont dependency, `currentColor`); the icon set is `src/components/ui/icons.tsx` (one 1.5px line style, 24px grid). Both are vector and recolour with CSS.


## Shipped hero files (v4)
`public/media/hero/`: `hero-desktop.mp4` is a **lossless stream-copy (remux)** of the supplied 1920×1080 master — no re-encode, so quality is identical; `hero-mobile.mp4` is a 608×1080 portrait crop (focal x≈85%) at CRF 21; `hero-poster*.jpg` are first-frame stills. Re-crop with: `ffmpeg -i master.mp4 -an -vf "crop=608:1080:(in_w-608)*0.85:0,format=yuv420p" -c:v libx264 -preset slow -crf 21 -movflags +faststart hero-mobile.mp4`. Brand mark: `public/brand/mark.svg` (traced vector of the supplied calligraphy).


## Hero loop (v5)
Source master: `media-masters/hero-master-1080p.mp4` (original upload, untouched, not served). Delivery files in `public/media/hero/`: `hero-desktop.mp4` (5.5 s, 1920×1080, H.264 CRF 18 ≤8 Mbps, faststart, no audio), `hero-mobile.mp4` (608×1080 crop, focal x≈85%), posters. Loop recipe (seamless dissolve): keep clip C = master 2.4→8.8 s; output = C[3.3→7.9] + xfade(C[7.9→8.8] → C[2.4→3.3], 0.9 s), so the last frame flows into the first. Re-run with ffmpeg `split/trim/xfade/concat` (see git history of this file's commit message) when swapping footage.


## Hero renditions (v7)
Loop re-cut from the 1080p master (recipe above) via a lossless intermediate, then: `hero-desktop.mp4` (H.264 high, preset veryslow, CRF16, ≤10 Mbps), `hero-desktop.webm` (VP9 CRF31, ~5 MB, higher SSIM than the MP4 at lower size), `hero-mobile.mp4` (608×1080 crop at focal x≈85%, CRF18) and `hero-mobile.webm` (VP9 CRF26). `content.json → media.home.hero.webmUrl / mobileWebmUrl`. The master is only 1920×1080: a 4K file would be an upscale (bigger, not sharper). When a genuine 4K original is supplied, keep it in `media-masters/` and add a 2560/3840 rendition listed first.

## 4K readiness (Part 2)
`HeroVideo` and the `MediaAsset` type accept optional `url4k` / `webm4kUrl`. They are used only by landscape screens 2200px or wider and are absent today because the master is 1080p. When a genuine 4K original arrives: save it in `media-masters/`, run `scripts/encode-hero.sh <master> hero-out` (it makes the 2160 renditions only if the source is at least 3600px wide and never upscales), upload, and set the two fields in `data/content.json` (or the `media.home.hero` row). Everything else (posters, mobile cut, reduced motion, Data Saver) is unchanged. Budget: expect about 10 to 14 MB for a 6 s 4K loop, so it is fetched only by large landscape screens that are not on Data Saver or a slow connection (those get the poster), never by phones.

## Image audit and photography priorities (Part 2, Step 18)
**State (verified):** 14 active products, 22 image slots, 19 distinct files, all at most about 1206px, none a hi-res original. 10 products have one supplied square campaign poster (marked `framed`, shown whole, never cropped); `an-nur-collection` has 2 detail shots; `al-layl-collection` and the prayer mat have 3 flat shots each. The gallery adapts automatically: 1 photograph = one slide, no pagination; 12 = twelve distinct slides, snapping verified under 15 rapid swipes; 0 = a composed placeholder (`tests/e2e/stress.cjs`, fixture build). Nothing is padded or duplicated. Delivery: AVIF/WebP, responsive `sizes`, the first product image is prioritised, dimensions come from the catalogue so space is reserved (CLS 0).

**Photograph, in priority order (see `docs/PHOTOGRAPHY_BRIEF.md` for the spec):**
1. The three bestsellers on the home page: Al-Mukallah (shemagh), White and Black Saudi thobe: `front` (clean, no baked-in frame), `worn` (three-quarter and full length), `detail` (embroidery, collar, buttons, weave). 2000px wide minimum, one light direction.
2. A genuine 4K hero master (see below), shot portrait-safe with the subject in the centre third.
3. Each colourway of the Masri kufi (white, black, grey): `front` + `detail`, so the swatch swaps the picture.
4. One hero image per collection tile in the same style (home collections).
5. Remaining shemaghs (Ar-Rawdah, Al-Qafsah, As-Sayyani, Ath-Thalib, Al-Bahiyyah): `front`, `worn`, `detail`.
6. A 6 to 12 s `film` loop for the best-selling thobe (4:5 and 9:16).
No code changes are needed when these arrive: add `images[]` entries with roles (or upload through the future dashboard) and the gallery, swatches, cards and zoom viewer pick them up.

**4K hero:** the current master is 1920x1080 (`media-masters/hero-master-1080p.mp4`); a 4K file made from it would be an upscale. A genuine 3840x2160 master of 6 to 10 s, shot at 25 or 30 fps, 10-bit if possible, with the subject centred, plugs into `scripts/encode-hero.sh` (see "4K readiness").

**Shopify media independence (done for the catalogue):** all 19 product photographs were downloaded with their original bytes and hashes recorded in `data/media-manifest.json` (source URL, size, sha256, dimensions, where used) by `scripts/migrate-shopify-media.mjs`, served from `public/media/products/`, and `data/catalogue.json` points at the local files. The original Shopify URLs are kept as `originalImageBase` for provenance. **Remaining Shopify-hosted media: none referenced by the site.** Nothing was deleted from Shopify. Upload to Supabase Storage (`node scripts/migrate-shopify-media.mjs --supabase`) needs `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SUPABASE_URL`, which are not available here. Until then the files ship with the site (7.5 MB). The Judge.me image hosts stay allowed in `next.config.ts` for imported review photos.

## Replacing photography without touching code (admin, `/admin/media`)

Everything here is done in the founder dashboard. No deploy is needed; the shop refreshes within a minute.

1. Choose the product (the picker shows the current names, e.g. Al Sitr Shemagh, Black).
2. **Add a photo:** pick the role (front, back, detail, worn, flat, lifestyle, film), add a short description, choose the file. JPEG, PNG or WebP up to 25 MB. The file goes straight from your browser to storage (the old 8 MB route through the web server failed above about 4.5 MB on Vercel), is checked by its bytes server-side, and the untouched original is kept in the private `media-originals` bucket.
3. **Replace a photo:** press Replace under the picture. The new file takes the same position, role and description; the old picture is only detached from the product and both files stay in storage, so nothing is lost and it can be re-attached by support if needed.
4. **Reorder:** Earlier / Later. **Remove:** detaches only.
5. Fabric close-ups use role `detail`, campaign and lifestyle use `lifestyle`, catalogue front/back use `front`/`back`.

Rules that stay in force (see `docs/PHOTO_AUDIT.md`): upload only real photographs of the real product, or an enhanced version you have compared with the original and approved. Never upload generated imagery as the product. Nothing generated is swapped in without approval.

**Not supported in the product gallery (by design, the storefront is frozen):** video. Campaign and social video live in the content library (`/admin/growth`) and the hero video is configured in `content.json` (`scripts/encode-hero.sh`). The `film` role is stored but the product gallery does not play it.

**Verification level:** parsers and guards unit-tested; type-checked. The signed-upload round trip needs an admin sign-in and has NOT been exercised against live Storage; do one test upload on the preview before relying on it.
