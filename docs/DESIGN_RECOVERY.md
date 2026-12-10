> **Status: cancelled by the founder on 10 Dec 2026. The original site (commit 9f2e214) is kept exactly as it is. Nothing in this document is applied, and the preview routes it describes were removed. Kept as a record only.**

# Design recovery (9 Dec 2026)

Status: **implemented and locally browser-tested (desktop 1440, mobile 390); production build passes; not merged, not on production.** Previews: `/preview`, `/preview/type`, `/preview/hero`, `/preview/inter`, `/preview/geist`, `/preview/instrument` (noindex).

## 1. The preferred original is intact

- Baseline tag: `baseline/preferred-original-9f2e214` (local tag; remote push of the tag was refused once by a connection drop and is to be retried). Immutable deployment of that commit: `yaqeen-collective-3y11iiw7f-yaqeen13.vercel.app`.
- `git diff 9f2e214..HEAD` outside the lab, concept and preview routes touches only: the slow hero pointer drift (`hero-pointer.tsx`, 7 CSS lines, 2 lines in `sections/index.tsx`). The storefront at `/` is otherwise identical. The "worse" look was the separate `/lab` and `/concept` experiments, which replaced the footage hero with an empty dark stage. Those stay isolated and are not the direction.
- Rollback: delete `src/app/preview`, `src/components/preview`, `public/fonts/preview`; nothing else depends on them.

## 2. References (observed vs not)

| Reference | Observed (real Chromium) | Not observed |
|---|---|---|
| Apple UK | SF Pro Display/Text. Section heads 56/60 weight 600 tracking -0.005em; product names 40/44 weight 600; subhead 28/32 weight 400; body 17; nav 12 weight 400 tracking -0.01em; CTA 17 weight 400. Weight is 400/600, never thin. | Product pages, mobile |
| CUPRA Raval | One continuous rendered dusk-street world; the camera moves around the product between numbered detail stops (01 Rear lights, 02 Door handles); interior cut at the end; persistent bottom sub-nav and Test drive / Offers buttons; one video, one canvas, GSAP present; page height ~21k px. Custom face (cupra-screen) light 300 uppercase with +1px tracking. | How the camera sequence is driven (scrubbed video or canvas is inferred), mobile, timings |
| SoundHound, Starburst, Elliptic | See `docs/CREATIVE_A_PROTOTYPE.md` | as there |

Principle taken from CUPRA: one world, the product as protagonist, camera stations with a small numbered label, shopping actions always reachable. Not taken: uppercase light tracking, automotive styling.

## 3. Typography (rendered on real content: `/preview/type`)

Three OFL faces self-hosted from Fontsource files (no purchase, no Apple fonts): Inter (current, optical-size axis), Geist, Instrument Sans. Same scale and weights, tracking tuned per face.

- Finding: the previous scale was already close to Apple's (weights 550 to 600) but tracked tighter (-0.028em) than Apple's observed -0.005em. Refined: -0.022em Inter, -0.026em Geist, -0.016em Instrument; hero capped at 72px (was 64, Apple 56 to 80), weights 500 to 600, body line height 1.55, paragraphs capped at 62ch, lead at 34ch.
- Result by eye: differences are real but small. Inter reads closest to Apple in rhythm and is already the identity; Geist is cooler and crisper; Instrument Sans is warmer and more editorial.
- **Recommendation: keep Inter, with the refined scale.** The gain comes from scale, tracking, weight and copy, not from a face swap. Instrument Sans is the credible alternative if a more fashion feel is wanted; it can be tried by pointing `--font-sans` at it.

## 4. Copy (only where it improved the page)

Hero: "Designed with intention." / "Worn with Yaqeen." / Shop the collection, Shop shemaghs. Collections: "For the masjid, Jumu'ah, Eid and every day." Story: "Yaqeen is a British Muslim brand for menswear and everyday Islamic essentials, chosen for quality, modesty and purpose." Close-up: "Look closer." Everything commercial (links, shipping lines, trust items) unchanged. "Bestsellers" heading left as is; the founder item to confirm that wording remains open.

## 5. Hero directions (`/preview/hero`, real assets only, nothing generated)

A. The product in darkness: real embroidered cloth lit by a travelling light that follows the pointer. B. The living scene: your footage with a scroll-controlled camera push and pointer depth. C. The editorial campaign: a real campaign frame, type on black, slow push. 

Assessment: C looks most like a fashion campaign, A most like a product reveal, B is the original with a camera. **Recommendation: B as the hero (it is what you liked and the only real motion of a person wearing the product), handed into A's material close-up.** A genuinely CUPRA-level reveal is limited by the assets: the macro photos are 1206 px wide, the campaign posters carry baked-in frames and calligraphy, and there is no clean studio plate or fabric footage.

## 6. Refined homepage (`/preview/inter`)

Original sections and order unchanged. One addition: the material station after the hero. The footage hero (kept as the pinned curtain) is followed by a framed window onto a real embroidered cloth, a light travels across it, then the window opens to full bleed with a small "01 / 02" detail label and "Choose yours / Shop the collection" before the unchanged collection section. 220vh pinned (190vh mobile), native scrolling, compositor-only properties, reduced motion shows a static finished frame, pointer effects fine-pointer only. Captions state only what is visible. No fabric simulation.

## 7. Verified and not verified

Verified locally: desktop and mobile renders, scroll states of the station, label overlap fixed, 0 console errors, no horizontal overflow, `tsc`, `eslint`, 550 unit tests, production build. Not verified: real devices, keyboard-only pass, contrast measurement, performance comparison against the baseline deployment, product pages and navigation redesign (not started), Safari behaviour of `clip-path` and `min()` (modern engines only assumed).

## 8. Next (only after a visual decision)

1. Choose the face (default Inter) and promote the refined scale to `globals.css` for the whole site (one targeted change, tests re-run).
2. Choose the hero (default B) and whether the material station goes to `/`.
3. Better source imagery: one clean evenly lit capture of the cloth (higher resolution) or, if you approve a specific plan and cost, one generated dark studio environment plate. No generation, purchase or top-up has been made.
