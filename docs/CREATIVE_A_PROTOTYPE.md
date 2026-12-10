> **Status: cancelled by the founder on 10 Dec 2026. The original site (commit 9f2e214) is kept exactly as it is. Nothing in this document is applied, and the preview routes it describes were removed. Kept as a record only.**

# Creative A: flagship hero prototype (isolated, 9 Dec 2026)

Status: **implemented and locally browser-tested** (dev server, Chromium, desktop 1440x900 and mobile 390x844, reduced-motion emulation). Not deployed to production, not merged. Route `/lab`, `/lab/a`, `/lab/b`, `/lab/c` (noindex, no storefront or commerce code touched, zero new dependencies). Preview deploys of the branch serve it behind Vercel login.

Everything here is lab-measured or observed locally. No field Core Web Vitals claims.

## 1. Reference study (real Chromium, desktop; observed vs inferred)

| Site | Observed | Inferred / not verified |
|---|---|---|
| SoundHound | Webflow, native scroll, no GSAP/Lenis/canvas. Hero is a hexagon-grid image with a glowing centre, two-tone headline, one CTA pill. Fixed header hides on scroll-down (top -125px after 250px) and returns on scroll-up (0.5s ease-out). Mega menu opens on hover as one white panel with a featured product card at left and a link grid at right. Six hidden mp4 lower on the page. | Pointer effects, mobile layout (not captured). |
| Starburst | Next.js, sticky nav, no canvas/video/GSAP. Black hero, orbit arcs, live product mock (typing prompt), vertical marquee of capability cards moved by translate. Mobile: type, CTAs, then compressed mock, hamburger menu. | Whether the marquee is scroll- or time-driven. |
| Elliptic | Perspective grid hero with network lines and floating labelled nodes, floating card, "SCROLL" hint, floating rounded nav over the hero, secondary nav pinned after scroll, 5 videos, many `will-change` layers. No custom cursor. | Pointer response, mobile. |

Not studied (permitted, not needed): Apple, Linear, Stripe, Loro Piana, Awwwards. Pointer paths were not observable (tool offers hover only).

**What we took (principles, not code or assets):** header that yields to content on scroll-down; one mega panel with a contextual preview; one hero idea with layered depth; native scroll under sticky tracks; compressed, differently composed mobile. **What we refused:** feature-card layouts, glow borders, particles, glass, generic gradients.

## 2. Three distinct concepts (all built, all using existing campaign images as provisional layers)

| | A. The Art of Intention (recommended) | B. A Day in Light | C. The Living Collection |
|---|---|---|---|
| Opening | Black stage, headline left, pleated cloth right | Sticky campaign poster under a dawn sky | Horizontal rail of six product posters |
| Emotion | Craft, restraint, quiet pride | Ritual, time, calm | Abundance, choice, discovery |
| Product presentation | Real embroidered cloth macro | Campaign poster | Six real range posters |
| Atmosphere | Dark architectural slabs (abstract, no arches), gold-whisper pointer light | Sun gradient dawn to dusk | Neutral black |
| Scroll | Cloth unfolds from pleated to open, parallax slabs, copy yields | Light travels, Fajr/Midday/Maghrib words cross-fade | Rail translates, nearest item scales |
| Pointer | Cloth tilts, gloss sheen follows, depth slabs shift | Lamp follows pointer | Depth-parallax per item |
| Signature | **Unfold** (cloth accordion-opens) | Light passing | Centre-scale rail |
| Collection transition | Cloth scrolls away into the ranges index | Fades into closing CTA | Rail into CTA |
| Mobile | Panel above headline, 250vh track, no pointer effects | 240vh track | 280vh, snap-friendly |
| Feasibility | High (pure CSS + one rAF writer) | High | High |
| Needs generation | One clean fabric plate + one environment plate | Per-hour environment plates | Clean product plates |
| Weakness | Cloth needs a clean photograph to look premium | Poster text baked in | Rail is a known pattern |

**Recommendation: A**, because the signature is original, it uses the one genuinely real asset (embroidery macro), and it needs the least generation. B suits a Ramadan campaign moment; C suits the shop entrance (Creative B).

## 3. Signature interaction: "Unfold"

22 vertical strips slice one real fabric photograph. Each strip is rotated about its edge in alternating directions (accordion fold). Scroll progress opens the fold from 18% to 100% (angle 34deg to 0), pointer tilts the cloth and moves a soft-light gloss. All values are CSS `calc/clamp/cos/sin` from two variables (`--p` scroll, `--px/--py` pointer) written by a single rAF loop, so only transforms and opacity animate. No invented product property: it shows cloth being unfolded, nothing about weave, origin or material.

## 4. Engineering notes

- Smallest combination: native scroll + sticky tracks + CSS variables. No GSAP, Lenis, Three or canvas needed for this prototype. Scroll Craft's method (scroll-scrubbed frame sequence) is re-implemented in principle only if image sequences are later generated; its engine source (~62 KB) has not been vendored and must be read before any use.
- Mobile is its own composition (panel above copy, shorter track, no cursor, no pointer effects). Touch and `prefers-reduced-motion` get a finished static layout, no pin.
- Navigation: hides on scroll-down, shows on scroll-up, hover/click mega panel with cross-fading preview, Escape and outside-click close, `aria-expanded`, full-screen mobile sheet.
- Contextual cursor ring (fine pointer only, label from `data-cursor`).

## 5. Verification record (local, observed)

| Check | Result |
|---|---|
| Desktop hero at rest, scroll p=0, 0.34, 0.70, 1.0 | Unfold progresses, copy yields, panel scrolls away into index; no dead scroll |
| Horizontal overflow | None at 1440 and 390 |
| Mobile 390x844 | Composition works; tag collision found and fixed |
| Reduced motion | Found broken (panel clipped), fixed, re-verified finished static layout |
| Console | Clean on reload (one transient dev hot-reload hydration error disappeared; `/shop` clean) |
| tsc, eslint | Clean |
| Unit tests | Found `linear` easing in lab CSS by the repo motion rule, fixed to token; rerun of that file passes |
| Not done | Mega-menu hover capture on the lab nav, keyboard-only pass, /lab/b and /lab/c visual captures at all states, contrast measurement, real device, Lighthouse comparison |

## 6. Cinematic storyboard and asset plan (proposed only, nothing generated)

Opening frame: dark hall of abstract planes, one band of warm side light. Mid frame: pleated white cloth unfolding in that light. End frame: cloth open, embroidered corner sharp, space to the left for type. Camera: slow push-in then settle; mobile framing: portrait crop with cloth centred in the upper 60%.

Real photography stays the source of truth. Generated plates are environments only and are labelled "Concept preview" until replaced.

Proposed prompts (original, no arches, no lattice, no calligraphy, no text, no logos):
1. Environment plate (Nano Banana, 1K): "A dark, quiet interior of tall abstract planes and a polished floor, one band of soft warm light from the left, deep black shadows, matte surfaces, cinematic, no people, no text, no symbols, no arches, no patterns."
2. Cloth lighting reference (only if the real photo lacks a clean plate): "White folded linen cloth on black, soft side light, embroidered corner in dark thread, studio, no text." Use only as lighting reference, never presented as the product.
3. Optional motion (Kling image-to-video, 5s): "Slow push-in, light drifts left to right across the planes, no new objects, no people." Only after plate 1 is accepted.

Budget (public list prices found earlier): plate 1 at 1K about $0.034, a 2K retry $0.050, a 5s Kling 2.6 clip about $0.21. Total plan ceiling under $1 even with retries. **Nothing is authorised beyond the conditional free-credit pilot (max 4 Higgsfield credits, one generation, all five pre-checks).** Those checks are not currently met (full connector not attached, cost/top-up not verifiable), so no generation has happened.

## 7. Founder inputs outstanding

1. One clean, evenly lit photograph of the embroidered cloth (and ideally each hero product) on a plain ground. See `docs/PHOTOGRAPHY_BRIEF.md`.
2. Pick the direction (A recommended) so Creative B can build the shop and product pages from it.
3. Attach the full Higgsfield connector if generation is wanted (separate approval).

## 8. Recommendation for Creative B

Build the real homepage section stack from Concept A: hero, ranges index, one editorial band, shop rail from Concept C, closing CTA. Replace provisional posters with clean plates, run the keyboard/contrast/real-device pass, then a measured performance comparison. Merge only on founder approval.
