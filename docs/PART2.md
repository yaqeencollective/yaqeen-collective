# Part 2 brief: stress testing, SEO, cinematic media, performance (Steps 16 to 19 as one milestone)

Owner brief, Dec 2026. Condensed so a future session can resume without the original message. Evidence and status live in `PROGRESS.md` ("Part 2").

## Non-negotiables
- **Do not turn the site into a static shop.** Keep every signature interaction (hero develop, masked type, scroll storytelling, depth, reveals, product morph, cursor-responsive imagery, magnet, FLIP grid, spring bag with velocity drag and flick, origin-aware zoom, sliding indicators, press feedback, interruptible overlays). Make them efficient, never delete them for a score.
- Brand: pure black, crisp white, champagne gold as a whisper, genuine photography and footage only, Arabic mark, natural British English, no unnecessary em dashes, no keyword stuffing, no generic AI copy. Motto: "Designed with intention. Worn with Yaqeen."
- Motion standards unchanged (`DESIGN.md` 13): press 0.97, 80-150 / 150-250 / 250-350 ms, ease-out, origin-aware, springs, velocity, interruption, 2px blur max, transform/opacity, reduced-motion alternatives. Use judgement from rendered frames, not mechanical values.
- Toolkit: Taste, Impeccable (harden, optimize, adapt, audit), emil-design-eng, animate, improve-animations, break-ui, Playwright. `/review-animations` is owner-run. No courses, no unnecessary libraries or paid services.
- Never: change DNS, merge to main, cancel Shopify, activate payments, activate the 10% incentive, publish invented ratings/reviews/addresses/hours/claims/stock, index gifting/Ramadan/future lines, claim disconnected services work, claim real iOS/Android testing from emulation, claim field Core Web Vitals from lab runs, fabricate scores, upscale footage and call it 4K, duplicate images to fake galleries, overwrite masters.
- GBP 60 free-delivery threshold and GBP 3.95 shipping stay provisional and centralised (`data/site.json`, `lib/settings.ts`).
- Do not start Steps 20 to 23.

## Step 16: break-ui stress testing (isolated fixtures only)
Product edge cases (long names/descriptions/reviews, missing images or descriptions, 1 vs many photos, OOS, unavailable sizes/colours, empty and large collections, long prices, large quantities). Bag edge cases (empty, many lines, rapid quantity, repeated add, many variants, remove during animation, open/close/reopen mid-exit, fast/slow/interrupted drag, flick, cancel, touch close, scroll in bag, totals, delivery progress, checkout interruption). Interaction stress (rapid navigation, interrupted shared-element transition, scroll memory, rapid filters/variants/search/menus, fast cursor, interrupted zoom, repeated gallery swipes, resize mid-interaction). Failures (slow network, failed images/APIs, delayed responses, invalid/interrupted forms, expired sessions, service down, checkout failure): honest error states, never a false success. Browsers: Chromium, Firefox, WebKit where the environment has them; VT fallbacks, reduced motion, no-JS content, touch vs pointer, safe areas, keyboard, focus restoration, larger text, mobile landscape. Widths 375/390/430/768/1024/1440 plus larger desktop and landscape. Keep a real-device checklist.

## Step 17: e-commerce SEO
Unique titles/descriptions, canonicals, Open Graph + share images, dynamic sitemap, robots, structured data (Product, Offer, availability, BreadcrumbList, Organization, WebSite) from genuine data only, alt text, heading hierarchy, internal links, indexable product/collection pages, pagination/filter policy, server-rendered essentials, Search Console and Merchant Center readiness (no inaccurate submission), Shopify to Next.js redirect map, previews noindex, production canonical ready, search-intent research from genuine evidence only (no invented volumes), natural copy improvements, analytics consent-aware. Document owner-side account setup.

## Step 18: media engineering
Keep masters; role-based galleries (front/back/detail/worn/flat lay/lifestyle) that adapt to the assets present (one photo must look exceptional; never duplicate or show empty slots); all interactions work automatically with richer photography; responsive sizes, AVIF/WebP, reserved dimensions, alt text, priorities, no destructive crops of framed posters; do not compress fabric photography blindly; photography brief priorities for a future shoot; media architecture ready for the founder dashboard.

## Hero video and Shopify independence
Audit renditions, posters, autoplay, reduced motion, data use, scroll rendering; shemagh/model central; ready to accept a genuine 4K master (keep original); readability across bright and dark frames with local scrims. SVG only for genuine vector (Arabic mark). Inventory and (where possible) complete migration of every Shopify-hosted asset; keep originals; document missing credentials.

## Step 19: performance
Measure first (LCP, CLS, TBT, INP proxies, JS and media bytes, main thread, hydration), then fix real bottlenecks: client boundaries, fonts, images, video, listeners, scroll handlers, layout reads, offscreen suspension, caching. Adapt expensive effects for weak phones without removing the premium feel. Comparable before/after numbers, lab vs field stated honestly; targets LCP 2.5 s, INP 200 ms, CLS 0.1 (p75 field).

## Final verification and report
Inspect the production build with Playwright (recordings or filmstrips), regression, a11y, lint, typecheck. Checkpoints in git, PROGRESS.md saved before limits. One concise report: steps, scenarios, defects fixed, browser findings, interaction and animation findings, SEO and structured data, redirects, image and video optimisation, remaining Shopify media, photography and 4K requirements, before/after numbers, tests, accessibility, device checklist, blockers, preview URL, hashes. Separate: implemented / tested locally / tested deployed / unverified.
