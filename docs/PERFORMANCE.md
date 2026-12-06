# Performance (Part 2, Step 19)

**Everything here is lab data** from a headless Chromium on a cloud container, not field data. Real-user INP, LCP and CLS at the 75th percentile can only come from the deployed site after launch (Search Console Core Web Vitals, or Vercel Speed Insights if the owner enables it). Targets for the field: LCP 2.5 s, INP 200 ms, CLS 0.1.

## Method
- **Lighthouse 12** (npm, scratch folder only; not a project dependency): mobile form factor, simulated slow-4G and 4x CPU slowdown, performance category only, **median of 3 runs** per page, against local production builds (`next start`).
- **Before** = the build at the start of Part 2 (catalogue photographs hosted on Shopify's CDN, served unoptimised). **After** = the same code with the Part 2 changes (photographs local and optimised to AVIF/WebP at the right size). **Final** = after the hero poster change below. Conditions differ in where images come from, which is the point of the change, but it means the image numbers are not a like-for-like code comparison.
- **Scroll smoothness and interaction latency:** Chromium with 4x CPU throttle, 390x844 at 2x, three runs, medians (`requestAnimationFrame` deltas, Long Animation Frames, Event Timing).

## Lighthouse (mobile, simulated), medians of 3
| Page | Score | LCP | CLS | TBT | JS (gz) | Images | Total |
|---|---|---|---|---|---|---|---|
| Home, before | 97 | 2.58 s | 0 | 65 ms | 196 KB | 863 KB | 3.85 MB |
| Home, final | **99** | **2.11 s** | 0 | 66 ms | 197 KB | **94 KB** | **3.08 MB** |
| Shop, before | 89 | 3.83 s | 0 | 45 ms | 210 KB | 2,563 KB | 2.93 MB |
| Shop, final | **100** | **1.21 s** | 0 | 50 ms | 211 KB | **173 KB** | **0.55 MB** |
| Collection, before | 89 | 3.80 s | 0 | 59 ms | 210 KB | 721 KB | 1.10 MB |
| Collection, final | **100** | **1.21 s** | 0 | 77 ms | 211 KB | **77 KB** | **0.45 MB** |
| Product, before | 94 | 3.07 s | 0 | 46 ms | 198 KB | 505 KB | 0.86 MB |
| Product, final | **100** | **1.52 s** | 0 | 83 ms | 198 KB | **82 KB** | **0.44 MB** |

The home total is dominated by the hero video (2.6 MB on phones, 5.1 MB as WebM or 7.8 MB as MP4 on desktop); it is loaded after the poster, skipped entirely for Save-Data, reduced-motion and 2G/3G, and stopped once the page covers it.

## Scroll and interaction (4x CPU throttle, lab)
- **Scrolling** home, shop, a collection and a product down and back at 4x CPU: 60 fps, median and p95 frame 16.7 ms, **no Long Animation Frames**, at most one 33 ms frame (home) in any run. Before and after are equivalent.
- **Interaction latency** (worst Event Timing duration per action, an INP proxy): open menu 112 ms, close menu 40 ms, open search 96 ms, type 72 ms, close search 24 ms, shop tab/sort 96 ms, pick size 40 ms, **add to bag 152 ms** (slowest: it mounts the bag sheet), bag quantity 48 ms, close bag 32 ms. All below 200 ms under 4x CPU slowdown. Before: the same within 24 ms (add to bag 176 ms).

## What was found and changed
1. **Hero posters downloaded twice.** Both the phone and desktop frames were fetched on every device (two `<Image priority>` elements, one hidden by CSS). Now a single `<picture>` chooses by orientation: phones fetch one 47 KB frame, no preload of the other (home image bytes 134 KB to 94 KB, home LCP 2.68 s to 2.11 s in the lab).
2. **Catalogue photographs** moved from Shopify's CDN (unoptimised) to local files served through the Next.js optimiser (AVIF/WebP, responsive `sizes`, first product image prioritised): shop image weight 2.5 MB to 173 KB.
3. **A real defect found by looking, not measuring:** the phone buy bar on product pages was re-parented by a filled transform animation (`.pdp-in`) and sat off-screen above the viewport. Fixed (fill mode `backwards`) and regression-tested at three phone widths on three products. See `docs/part2/pdp-phone-before-scrolled.jpg` against `pdp-phone-after-scrolled.jpg`.
4. **Taps during page transitions:** the browser sends pointer events to the transition snapshot while it paints (about 300 ms), so the whole page ignored taps. `::view-transition { pointer-events: none }` keeps the page live; only the header (its own captured group) cannot be tapped in that window.

## Not changed, with reasons
- **JS (about 200 KB gz, mostly React and the Next runtime) and long tasks:** no bottleneck measured (TBT 45 to 83 ms simulated; no long animation frames). Embla, Radix and the bag stay; they power signature interactions.
- **Hero video bitrate:** measured alternatives with ffmpeg SSIM against the H.264 reference: mobile WebM CRF 30 is 1.7 MB (now 2.7 MB) for an SSIM change of 0.002, and desktop WebM CRF 35 is 3.2 MB (now 5.1 MB) for 0.005, but fine texture (paving, grass) is visibly softer side by side. Kept at current quality because the hero is the brand's first impression; this is the owner's call and a one-line re-encode (`scripts/encode-hero.sh`).
- **Home LCP element:** Chromium reports the small header mark, not the poster, as the LCP candidate (the poster fades in under a veil), so lab LCP is a lower bound on when the hero looks complete; Lighthouse's simulation gives 2.1 s for the same element. The hero poster itself is visible within 1.5 s on a throttled slow-4G phone profile (`docs/part2/home-phone-slow4g-*.jpg`).
- **No field data exists yet.** Nothing here is a real-user score.

## Reproduce
```bash
npx next build && npx next start -p 3100
# Lighthouse: install it in a scratch folder (not the repo) and run with --form-factor=mobile, three rounds, take medians
npm run e2e -- stress-pinned-bar        # regression for the buy bar
```


## Part 3 remeasure (lab, same method, medians of 3)
Shop 100 (LCP 1.21 s), collection 100 (1.21 s), product 99 (1.51 s), home 96 (2.6 s). Home varies run to run (96-100; LCP 0.9-2.6 s) because Chrome ignores the full-viewport hero poster as an LCP candidate and the small logo mask is chosen instead; the committed build before the Part 3 changes gave 96, 100, 98. The logo mark is now preloaded (paints at ~150 ms instead of ~500 ms in a local trace). Hero video weight is unchanged.
