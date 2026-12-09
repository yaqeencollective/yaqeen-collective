# Archive 2: creative direction, benchmarking, critique, audit, motion, Part 2 and Part 3

Verbatim archive of the old PROGRESS.md (lines 122-264 at the 9 Dec 2026 commit). Current state is in `PROGRESS.md`; nothing here was reworded.

## Step 5 — complete (Dec 2026)
Requirements met: efficient restore (only when missing/differs), loud failure reporting, pins + checksums + licence record preserved, start-of-session verification procedure documented, checkpoints recorded, Figma optional, Playwright for visual inspection. Redesign NOT started; next: structured creative direction → design refinement stages.

## Step 6: creative direction (Dec 2026)
`DIRECTION.md` written and committed: critical evaluation, three refinements (A Quiet Gallery, B Editorial Cut, C Precise Instrument), recommendation (A with C's discipline in the buying flow; variance 6, motion 4/2, density 3/4), proposed DESIGN.md amendments, stages. **Status: direction APPROVED by the owner with modifications (50/35/15 blend, weights 500 to 600, selective cards, config-only shipping numbers, gifting hidden until validated). No visual change implemented. Next: Step 7 benchmarking.**

## Step 7: benchmarking (Dec 2026)
Playwright inspection at 1440 and 390 of Apple, Linear, Stripe, The KIC, Represent, East Essence, Amsons and the Yaqeen build; computed type, buttons, headers, easing, spacing recorded. Revolut, COS, Aesop (403) and Loro Piana (502) are bot-protected and were not circumvented; Hifdh Club could not be confirmed. Findings, confirmed type roles and the ten highest-impact actions are in `DIRECTION.md` section 14. **No implementation started; awaiting owner approval of the ten actions.**

## Step 8: implementation (Dec 2026)
Approved Step 7 actions implemented: type roles and scale, compact header with larger mark, announcement off by default, motion tokens, role-tagged media (framed posters never cropped), cleaner cards with real option availability, hybrid image-led collections (chosen from rendered A/B comparison), bag duplicate removed, hidden gifting gate, config-only shipping numbers with tests, em dashes removed. Details and limitations: `DIRECTION.md` section 15, `DESIGN.md` section 11, `docs/PHOTOGRAPHY_BRIEF.md`.

## Step 8 round 2: professional refinement (Dec 2026)
Audit-driven polish: homepage de-duplication, compact footer, signup hidden on commerce pages, collection chips fixed, loading skeletons, richer 404. Playwright-verified at 390/768/1440; before/after in `docs/step8/round2-*.jpg`; 89 tests, lint and typecheck clean. Still open: Vercel preview access, photography shoot (one poster per product), real reviews, Supabase/Stripe live, final shipping values, Step 14 motion.

## Step 10: independent critique (Dec 2026)
Dual-assessment Impeccable critique (about 20/32) and fixes: honest review gating, email-order bag state, rails, PDP two-column and sticky image, banded Shop, collection breadcrumb, About photography, nav and menu, footer signup scope. Before/after in `docs/step10/`; 92 tests, lint, typecheck and detector clean. See `DIRECTION.md` section 16.

**Outstanding, by milestone**
- *Commercial / owner:* import the Judge.me CSV (`scripts/import-judgeme.mjs`) so the rating returns; supply fit, fabric, composition and care copy for the Details accordion (none is invented); photography shoot (worn, back, detail, fit per product; An-Nur and Al-Layl are unbranded supplier shots); final shipping values (still provisional); gift supplier validation and the Ramadan decision; YouTube URL; 10% incentive approval.
- *Integration:* Supabase and Stripe credentials, then exercise `/api/checkout`, webhook, welcome codes and forms live; the bag then switches from "Email us to order" to Checkout automatically (`STRIPE_SECRET_KEY`); Vercel preview access for owner review; Merchant feed submission.
- *Colour and size on cards:* colour variants are separate products, so cards show no swatches; decide whether to merge variants into one product (Supabase model) before launch.
- *Accessibility milestone:* signup checkbox contrast on black, 44px targets for footer and nav links, card title link size.
- *Typography milestone:* fractional fluid sizes, rail card title balance (detector advisory).
- *Motion milestone (Step 14):* sticky PDP image and banded Shop entrance, menu and bag choreography.

## Step 11: professional audit (Dec 2026)
Impeccable audit run on the local production build with Playwright at 390, 768 and 1440, plus axe-core 4.10 (WCAG 2.0 to 2.2 AA and best practice; run from outside the repo, no new dependency): 18 routes x 3 viewports, then dynamic states (mobile menu, search with results, bag with item, size guide, cart, image zoom, form submit). Also keyboard traversal, link crawl (33 internal pages), tap-target and overflow measurement, hero text contrast over imagery, video and reduced-motion behaviour, console.

**Audit health score: about 17/20 (Good).** A11y 3, Performance (not scored here; own milestone) 3, Theming 4, Responsive 3, Integrity 4.

| Priority | Issue | Status |
|---|---|---|
| High | Search results nested a link inside `role=option` (axe nested-interactive, serious) | fixed |
| High | Bag "Goes well with" thumbnail link had no accessible name (axe link-name) | fixed |
| Medium | Menu, search and bag did not return focus to the opener on close (WCAG 2.4.3) | fixed (`lib/use-return-focus.ts`) |
| Medium | Tap targets under 44px: logo link 28px wide, footer links 17px tall, bag steppers and Remove, FAQ summaries 27px, size chips 43px, pieces count, sort select, size guide, breadcrumb, delivery facts, header nav links 23px | fixed |
| Medium | Unchecked checkboxes were near-invisible on black | fixed (white 1.5px edge, checked = white with tick) |
| Low | Native browser form validation messages (no inline errors) | documented |
| Low | Card title links are 19 to 40px tall (the photo link is the 44px target) | documented |
| Low | Size fieldset legend includes the selected size and the Size guide trigger | documented |

**Verified clean:** zero axe violations on every route and viewport, and in every overlay state; no horizontal overflow at 390/768/1440; no broken internal links or anchors; no broken or alt-less images; zero console errors or warnings; visible focus on every tabbable element; skip link first; one h1 per page and ordered headings; landmarks present; hero video has a pause control, is poster-only under reduced motion; hero copy contrast 3.7 to 12.9 (large text over video 3.7, small text 5.8); honest 503 messages on all forms without Supabase.

**Not changed (own milestones):** typography refinement, advanced motion, comprehensive Playwright suite, performance (LCP/bundle). The audit scripts are throwaway; the suite milestone should turn them into committed specs. Colour contrast over moving video can dip on bright frames: re-check when the 4K hero arrives.

**Still outstanding (not operational, not claimed as such):** Supabase never exercised live; Stripe Checkout not connected (bag shows "Email us to order"); no genuine reviews imported (rating hidden); one poster per product (photography shoot); shipping prices provisional; Vercel preview behind Deployment Protection (owner action).

Before/after: `docs/step11/`. Tests 96, lint and typecheck clean.

## Step 12: layout and typography (Dec 2026)
Rendered review at 390/768/1440 plus a computed font inventory (19 distinct sizes down to 13, from 12 to 17 ad-hoc steps) drove a consolidation, not a redesign.
- **Type system:** named tokens `text-fine/meta/ui/row` replace about 130 hand-sized values; nothing on content is under 14px; weight 600 limited to buttons and hero (trust, review and collection titles moved to 500); body tracking neutral and line-height 1.62 for light-on-dark; prices 500 white tabular with ash options; hyphenated names stay whole ("Ad-Daffa"); PDP price reduced so title leads.
- **Spacing system:** `--space-section/head/block` replace ten ad-hoc clamps; homepage is about 8% shorter on phone (3895 to about 3600px) with an even rhythm; Bestsellers heading and "Shop all" share a baseline; footer brand block compacted.
- **Kept:** Inter, black and white identity, hero, copy, commercial behaviour, Step 11 targets/focus/contrast.
- **Checks:** 100 tests (new: no sub-14px content text, weight rule, token presence, name wrapping), lint and typecheck clean, zero axe violations across 18 routes x 3 viewports and all overlays, no overflow at three widths, no console errors. Before/after in `docs/step12/`. Standards recorded in `DESIGN.md` section 12.
- **Still outstanding:** same commercial list (Supabase, Stripe, reviews, photography, provisional shipping, protected preview). Type for the 4K hero and real worn photography should be re-judged when they arrive; motion remains Step 14.


## Steps 13, 14 and 15: interactive design, advanced motion, browser regression (Dec 2026)
Standard: `DESIGN.md` section 13. Before/after stills, filmstrips and recordings: `docs/step14/` (`compare-*.jpg`, `filmstrip-*.jpg`, five `.webm` clips). Note the stills differ modestly because the work is motion; the clips and filmstrips are the evidence.

**Built (Steps 13 and 14).** One token set (strong easings, two CSS `linear()` springs, ten durations) replaced every ad-hoc curve; interruption-safe overlay engine (`usePresence` + `[data-shown]`) for menu, search, bag and viewer, origin-aware from the trigger, with focus restored; sliding indicators for nav, shop tabs and options; cinematic hero (words, CTA, scroll drift, curtain into the next band) and scroll-driven collection and feature reveals (CSS only, no hijacking); card to product shared-element morph with a graceful fallback; bag as the signature instrument (spring sheet and panel, drag and flick dismiss, line insert and fold, rolling digits, gold free-delivery line); animated disclosures, zoom viewer from the tap point; press scale 0.97 everywhere; loading, success and failure states for every form, the global error boundary; gold stars only where genuine review data exists. `improve-animations` was used for the audit (findings fixed directly: scale(0) radio dot, blur on large surfaces, leftover `ease` curves).

**Step 15 (verification).** Committed suite `tests/e2e/` (`npm run e2e`), run against the production build at 375/390/430/768/1024/1440: **275 browser checks pass** (journey and layout 227, a11y, motion and resilience 48) plus **115 unit tests** (new `tests/step14.test.ts`); tsc and eslint clean. Axe: zero violations on 17 routes x 3 widths and every overlay state. Hero contrast 4.5:1 or better across the loop on phone and desktop.

**Real defects found by the suite and fixed:**
| Issue | Fix |
|---|---|
| Header crashed to the error page when Search or Menu was clicked again while the first state update was still pending (event geometry read inside a state updater) | read the rect first (`nav.tsx`), plus a guard test |
| Photo viewer did not return focus on close | `useReturnFocus` in `product-gallery.tsx` |
| Touch targets under 44px: "Shop all", footer email, short footer links (27 to 33px wide), consent labels, search page input | min sizes added; test honours the WCAG 2.5.8 equivalent-control exemption (duplicate card title link, checkbox inside a tall label) |
| Bag line vanished: custom `.collapse` collided with Tailwind's `collapse` | renamed `.fold`, test guards it |
| Hero contrast measurement flagged the empty padding above the headline | measured from the headline down; scrim unchanged |
| Morph blur 3px | 2px |

**Remaining limitations (honest list):**
- Supabase never exercised live; Stripe Checkout not connected (bag shows "Email us to order"; checkout interruptions cannot be tested); forms answer 503 by design without Supabase.
- No genuine reviews imported: no rating shown, gold stars appear only with Judge.me data. 10% incentive and gifting stay off.
- One poster per product, so gallery richness and variant imagery are limited until real photography arrives; shipping prices provisional (`site.json`).
- (Resolved in Step 16) Without JavaScript every route now shows real content; `loading.tsx` was removed from shop, collections and product pages.
- View Transitions morph needs Chromium 125+/Safari 18+; others get the fade fallback.
- Recordings are headless Chromium clips (no audio, no real touch device); gesture feel (drag and flick on the sheet) should be checked once on a physical phone.
- The Vercel preview is behind Deployment Protection and was not opened from the sandbox; verification is on the local production build.
- animations.dev course content was not accessible (paid, closed enrolment); `/review-animations` must be run by the owner.
- Steps 16 to 19 not started.

**Next action:** owner reviews the preview and the clips in `docs/step14/`; then Step 16 onward.

## Step 16: motion finale (Dec 2026)
Standard: `DESIGN.md` 13.8. Evidence: `docs/step16/` (six `.webm` clips, hero and morph before/after filmstrips, mobile menu filmstrip, mid-drag frame).
**Signature moments:** (1) hero that develops under a masked headline; (2) card-to-product morph without ghosting or stretching; (3) mobile full-screen menu (surface opaque first, then staggered links from the opener); (4) bag sheet as a gesture surface (follow, backdrop release, velocity, handle tap, springs back); (5) product imagery (gliding indicator, slow hover push-in) plus magnetic pull on the hero CTA and header icons.
**Fixed:** product, shop and collection pages showed an indefinite skeleton without JavaScript (`loading.tsx` removed); the "Close bag" X could be swallowed by drag capture on touch (now exempt and tested); no accessible twin for drag-to-dismiss (handle button, Enter/Space, Escape).
**Tests:** unit 120; targeted browser run: gesture 16 (new), motion, resilience (no-JS now asserts real visible content on four routes), a11y (axe, overlay states incl. bag and menu) and layout/journey re-run clean (293 checks in total across this pass). Not repeated: nothing else.
**Needs the owner on a real phone (not claimed as tested):** drag and flick feel of the bag sheet with a thumb; menu and search open from the icon on iOS Safari and Android Chrome; hero footage and veil on a real device (battery saver, low-power mode); card-to-product morph on Safari 18+ (Chromium verified); safe-area insets on a notched phone; any jank on an older phone. Manual skill review: run `/review-animations` yourself.
**Remaining limitations:** unchanged from Step 15 (Supabase and Stripe not live, no genuine reviews, one poster per product, provisional shipping, protected preview not opened from the sandbox, animations.dev not accessible). Steps 17 to 19 (and Part 2) not started.

## Step 17: next-level interaction and creative motion (Dec 2026)
Standard: `DESIGN.md` 13.9. Evidence: `docs/step17/` (clips: product click and return, cursor across imagery, homepage scroll, collection filter change, variant selection, mobile bag, mobile navigation; filmstrips for product enter, shop reflow and Back restore; a homepage frame showing collection depth).
**New signature moments:** (1) product title that is revealed word by word through a mask while the photograph morphs and the purchase information arrives in a staggered sequence; (2) section headings that emerge word by word as they scroll into view (CSS scroll timeline); (3) Back returns to the exact scroll position with no flash of the top; (4) shop tabs, sort and filters reflow as a FLIP (cards slide to their new places, new ones rise in, removed ones leave) instead of re-mounting; (5) cursor drift on product photography (7px, fine pointers only); (6) layered depth between the collection tiles (translate only, nothing cropped).
**Improved:** colour swatch ring entrance; card photographs and the desktop gallery use the same Pan primitive (replaces the earlier hover scale).
**Fixed during the step:** Back used to land at the top (Next scrolls traversals to the top; the site's `scroll-behavior: smooth` also made a naive restore animate from the top); the first restore attempt recorded the scroll-to-top as the saved position.
**Tested:** tsc and eslint clean; unit 127 (7 new guards); browser: journey, layout, a11y (axe), motion, resilience, gesture re-run clean plus the new `step17` suite (13 checks: Back restore on desktop and phone, title words settle, cursor drift on and off, FLIP leaves no stuck transform or fade, no console errors, reduced motion shows plain headings): 306 checks in total.
**Not built, with reasons:** reverse photograph morph on browser Back (Next runs no view transition on traversal); search-to-product shared element (name collision with the cards underneath); swatch ring travel (did not take part in Next's navigation transition); fly-to-bag (the bag opens on add).
**Needs the owner on a real device (not claimed as tested):** touch feel of the bag, gallery swipe and menu on iOS Safari and Android Chrome; Back restore on iOS Safari (its own swipe-back gesture); scroll-driven headings and depth on Safari (no `animation-timeline` support before Safari 26 falls back to plain text); cursor effects only on a desktop mouse or trackpad; safe-area insets on a notched phone. Manual skill review: run `/review-animations` (optionally with a path, for example `/review-animations src/components/shop-browser.tsx`).
**Research note:** motion.dev, gsap.com, awwwards and framer were blocked from the sandbox and animations.dev is a paid course, so the techniques were taken from the Emil Kowalski material already documented, the installed skills, and first-principles work in the browser; no animation library was added.
**Remaining limitations:** unchanged (Supabase and Stripe not live, no genuine reviews, one poster per product, provisional shipping, protected preview not opened from the sandbox). Steps 18 to 19 and Part 2 not started.

**Step 17 follow-up (owner feedback on iPhone):** the hero showed the wide landscape footage cropped to the centre, so the model was out of frame. Cause: the cut was chosen by a width breakpoint, and the phone was served the desktop cut (for example "desktop site" mode, or a portrait tablet). Fix: choose by orientation (see DESIGN 13.9), with a script fallback; unit guard and four e2e checks added. Still to confirm on the owner's phone.



## Part 2: stress testing, SEO, cinematic media and performance (Dec 2026)
Brief: `docs/PART2.md`. Checkpoints: `6b16835` (SEO, Shopify image independence), `8934a20` (stress suite and hardening), plus the closing commit recorded in the final report. Not started, by instruction: Steps 20 to 23.

**Implemented and tested locally (production build, headless Chromium):**
- *Stress (Step 16):* isolated fixture build and `tests/e2e/stress.cjs`: product/content edge cases at 375/390/768/1440 (long names, no photo, 1 vs 12 photos, sold-out sizes, empty/large collections, huge price), bag integrity (many lines, rapid quantity, three removals under animation, instant reopen, reload, cap at 10), interaction abuse (quick clicks, Back during a transition, menus, search, 70 pointer moves, resize with the bag open), failures (all photos failing; sign-up dropped / 500 / 503 / HTML error / slow / interrupted; invalid input sends nothing; never a false success), compatibility (no View Transitions API, phone and tablet landscape, 1920/2560, 150% and 200% text, keyboard purchase path), checkout API negative tests.
- *Defects found and fixed:* (1) **the phone buy bar on product pages never appeared on screen** (a filled transform animation made the product block its containing block; present since Step 17); (2) checkout answered 503 to malformed requests (now validates first, 400); (3) search reopened during its exit kept the previous query; (4) menu social links overflowed at 150% text; (5) hero action fell below the fold on short landscape phones; (6) the whole page ignored taps during page transitions; (7) hero downloaded both posters on every device.
- *SEO (Step 17):* see `docs/SEO.md`. Titles, descriptions, canonicals, OG, dynamic sitemap, robots, truthful JSON-LD, redirect map with loop guard, preview noindex.
- *Media (Step 18):* 19 Shopify photographs now local with a hash manifest; gallery adapts to any count; audit and shoot priorities in `docs/MEDIA.md`; optional genuine-4K hero path (not upscaled).
- *Performance (Step 19):* `docs/PERFORMANCE.md`: lab Lighthouse before and after (shop 89 to 100, LCP 3.8 s to 1.2 s; home 97 to 99, LCP 2.6 s to 2.1 s), 60 fps scroll and worst interaction 152 ms at 4x CPU.
- *Tests at close:* see the final report for the exact counts.

**Not verified / outstanding (do not claim):**
- Firefox and WebKit/Safari: not installed here, so cross-browser behaviour beyond Chromium is unverified; no real iPhone or Android testing (`docs/DEVICE_CHECKLIST.md`).
- Field performance (INP, real LCP/CLS): no real-user data; lab only.
- Rich results eligibility, Search Console, Merchant Center, redirects in production: need the live domain (owner actions in `docs/SEO.md`).
- Supabase live and Stripe live (checkout failure and expired-session paths therefore not applicable here); genuine reviews; better photography; a genuine 4K master; the real shipping strategy (£60 and £3.95 stay provisional and centralised); Vercel preview inspection (behind login).
- Supabase Storage upload of the migrated photographs (needs credentials); Shopify is untouched and not cancelled.
- Privacy policy, terms and legal-notice pages (and their redirects) need owner copy.
- Hero video bitrate trade-off awaits an owner decision (`docs/PERFORMANCE.md`).


## Part 3 (Steps 20-21): final design and interaction craftsmanship (Dec 2026)
- **Step 20 Figma: deliberately skipped.** No Figma file exists, the connector is a View seat (write tools likely restricted), and duplicating a finished coded site into Figma gives no practical benefit; `PRODUCT.md` + `DESIGN.md` remain the design source. Revisit only if the owner supplies a Figma file.
- **Step 21 critique (rendered at 390/768/1440, product, collection, menu, bag, search):** strong hero, bag, menu and PDP; the weak point was a short, flat middle of the homepage with no moment that says what Yaqeen is. Fixes: (1) data-driven **brand statement** between Bestsellers and the trust strip (authentic About sentence, scroll-scrubbed word cascade, Quality / Modesty / Purpose rows linking to collections, Our story link); (2) header surface raised to 98% black so content no longer reads through it; (3) logo mark preloaded.
- **Interaction review:** judged from recordings and frame strips in `docs/part3/`. Only the new statement cascade needed tuning (first version fired in a ~120px window); everything else left alone on purpose.
- **Hero playback:** re-verified on the final build (`npm run e2e -- hero`, decoded frames change, correct cut per orientation, blocked-autoplay and reduced-motion paths, 49/49 with a11y). Chromium only; Playwright's Chromium has no H.264, so MP4 decode was not exercised.
- **Tests:** 559/559 browser checks (full `npm run e2e`, stress fixture build on :3101), 155/155 unit, tsc clean, eslint 0 errors (build output and `.claude` now ignored), axe 0 violations on 17 routes x 3 widths and overlays.
- **Performance (lab, Lighthouse mobile, median of 3):** shop 100 / LCP 1.21 s, collection 100 / 1.21 s, product 99 / 1.51 s, home 96 / 2.6 s. Home is bimodal: at the previous commit the same test gave 96, 100, 98 (LCP 2.5, 0.9, 2.2 s), because Chrome excludes the full-viewport hero poster from LCP and the 28 px logo mask becomes the candidate. Not a regression from Part 3; still lab data only.
- **Launch blockers:** `docs/LAUNCH.md` (essential vs optional, with owners).
- **Not verified:** real iOS/Android, Safari, Firefox, the deployed (login-protected) preview, field performance.
