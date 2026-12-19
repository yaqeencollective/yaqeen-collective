---
name: motion-spec-verify
description: Specify an animation as numbers, build it in our own stack, then verify it frame by frame against the spec in headless Chromium. Use for hero, product-reveal, scroll and overlay motion QA, or to reproduce a reference motion the owner has rights to. Method distilled from the reanimate skill; never clone another site's code or assets.
---

# Motion spec and verify

Use alongside `emil-design-eng` and `DESIGN.md` section 13 (tokens, no `ease-in`, no `scale(0)`, reduced-motion guards).

1. **Choose the fidelity and say it:** motion-faithful (trigger, order, stagger, timing within about 80 ms, easing family, distance relative to element size), pixel-faithful (also fonts, colours, spacing, mismatch <= 2 %), or mixed.
2. **Write a spec before code**, one row per element per property: trigger, start, duration, delay or stagger, from -> to, easing. A row still marked "?" means the frames have not been read.
3. **Capture with identical settings** for reference and build: viewport, crop, trigger, duration, fps. Otherwise you measure the setup, not the work.
4. **Bounded loop:** change the smallest thing the evidence points at, re-capture, re-compare. Two to five rounds; after five, report residual differences with numbers instead of loosening thresholds.
5. **Pitfalls:** judge easing from middle frames; compare scroll-driven motion per `scrollY`, not per second; use a virtual clock for canvas/WebGL; ignore text pixels for motion-only checks.
6. **Rights:** only reproduce motion we own or are licensed to copy. Do not download third-party scripts, models or fonts. Playwright and Chromium are already installed here; do not install anything else.
