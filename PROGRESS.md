# PROGRESS.md — Yaqeen Collective

Last updated: 2026-12-02 (phase 2: v3 monochrome editorial)
Working branch: `claude/youthful-edison-vkgmg0` (premium redesign, **awaiting owner approval**)
Preserved version: `main` @ `35efa42` (light v1 design) — untouched.

---

## Redesign v3 "Monochrome editorial" — status: built, verified in browser, awaiting approval

Phase 2 brief: the v2 redesign "still does not achieve the visual sophistication" wanted. Benchmarks studied directly in Chromium (typography, spacing, nav, media, responsive): thekic.org, squareup.com/gb, revolut.com, apple.com/uk. Findings that drove the rebuild: full-bleed edge-to-edge media; huge tight display type at weight 500–600 with ~0.9 line-height and negative tracking; almost no chrome (tiny logo, 3–5 links); single pill CTAs; hairlines/space instead of cards; tiny footers.

### What changed (v2 → v3)
- **Typography**: Inter now uses its **optical-size axis** (Display cut at large sizes), weight 500, tracking −0.045…−0.055em, leading 0.9–1.0, a fixed `.t-*` scale. Serif only for hadith. Noto Kufi removed.
- **Visual system**: pure black + white type; gold reduced to focus ring / selection / progress line / "Added" tick. **Removed**: mihrab arch, lattice, Arabic glyph watermarks, rounded cards, glass cards, glow blobs, scroll-lit text, bento tiles, stat blocks. Photography is edge-to-edge with square corners; separation by space and hairlines.
- **Logo & icons**: SVG outlined wordmark (+ lockup) and a consistent 1.5px SVG icon set.
- **Navigation**: one minimal bar (wordmark · centred links · search · bag · menu). **Floating dock removed** (rationale in CLAUDE.md). Announcement strip (configurable, collapses on scroll). Full-screen mobile menu; bag = bottom sheet / right panel; product pages get a pinned buy bar on phones.
- **Search (new)**: instant overlay (title/type/tag/summary ranking, plurals, prefixes) + `/search?q=` page. Unit-tested.
- **Homepage = configurable sections** (hero, statement, feature, products, collections, values, closing) from `data/content.json` / Supabase `config.home.sections`; announcement and nav also config. See `docs/MEDIA.md`.
- **Cinematic hero**: full-bleed video, poster-first fade-in, muted/loop/inline, separate desktop/phone sources, optional WebM, focal points, overlay strength, text + CTAs from config, reduced-motion / Data Saver / slow-network poster fallback, pause control. `scripts/encode-hero.sh` turns a 4K master into optimised renditions (tested on the current hero).
- **Shop / collections / product / bag / cart / about / FAQ / policies / success / 404** all restyled to the same system. Product page: edge-to-edge gallery (swipe on phones), sticky purchase column, hairline accordion.
- Image delivery via `next/image` AVIF/WebP at quality 85–90.

### Verified (this phase)
- `next build` clean (39 pages), `tsc`, `eslint`, `vitest` (**45 tests**: +search, +sections, content merge rewritten).
- Chromium, 1440×900 and iPhone 14 Pro: home (video playing), shop + filters, collection, product (+ pinned buy bar), search overlay and results, menu, bag via quick-add and product page, cart, about, FAQ. No console/page errors, no hydration errors on 11 routes, **no horizontal overflow**.
- **axe-core (WCAG 2.0/2.1 A+AA + best-practice): 0 violations** on home, shop, collection, product, cart, FAQ, about, search (desktop) and home, product (mobile). Contrast raised (`ash` 42%→56%), heading order and search `h1` fixed.
- Layout shift 0, FCP ≈ 90–130 ms locally, ~225 KB raw first-load JS. (Local run serves remote images unoptimised because the sandbox can't reach Shopify from Node; Vercel's optimiser handles them in preview.)
- Real product photographs were reviewed this time (sandbox now reaches the CDN).

### Honest caveats
- The current hero video is a bright 1080p/15 MB drone clip *with an audio track*, hosted on Shopify. It plays well under the scrim but is not 4K, not portrait, and heavy for phones — **supply the real master and run `scripts/encode-hero.sh`**.
- The feature/collection/story media slots are empty by design (they fall back to product photos). Product photos have the brand's gold frame baked in, so they read as framed artwork on black.
- Not verified in a real Safari/iOS device; Lighthouse was not run (axe + manual metrics only).
- Supabase adapter / migration 002 / Stripe live checkout still unexercised (no credentials) — unchanged from v2.
- Hero/product media is still on Shopify's CDN → re-upload to Supabase Storage before cancelling Shopify. `next.config.ts` still allows the Shopify hosts for that reason.

### Dashboard foundation (unchanged architecture, extended content model)
`media.<slot>` assets now carry `mobileUrl`, `poster`, `webmUrl`, `focal`; section/announcement/nav config rows added. Slot registry: `src/lib/content/slots.ts`.

---

## v4 (Dec 2026) — world-class upgrade
Done: Calibri/Carlito type system + fluid scale; Arabic-mark-only branding; hero = owner's video (lossless desktop remux + mobile crop); Radix dialogs, Embla rails/gallery + zoom viewer, sheet drag, route fade; ShopBrowser sort/filter; colour swatches; brand section; collections index; SEO icons/OG image. QA: tsc, eslint, vitest (47), `next build` green; Playwright sweep at 375/390/430/768/1024/1440/1920 (no horizontal overflow, no console errors); axe-core 0 violations on 10 page/device pairs; flows verified (sort, tabs, swatch, bag, Esc, zoom, search).
Not done / limits: Lighthouse and Vercel preview couldn't be run from the sandbox (proxy-blocked) — LCP/CLS/INP targets are **unmeasured**; product photos still carry baked gold frames (owner to replace); Supabase adapter still untested live; Carlito used instead of true Calibri (licence).

## v5 (Dec 2026) — typography, hero loop, discovery, growth foundations
Done: typography returned to **Inter** (original Shopify font, measured from computed styles) on a new, calmer bold scale; authentic copy restored (see CLAUDE.md v5); 5.5 s seamless hero loop + master preserved; single hero CTA; Bestsellers-first homepage; collections as visible-photo tiles; CSS scroll-driven hero drift + photo reveals; redesigned Our Story; newsletter form/landing/quiet prompt/API; migration 003; CRM event model + consent gate; Organization JSON-LD; docs/ROADMAP.md (CRM comparison, dashboard, AI agents, Ramadan). QA: tsc, eslint, vitest 54, build; axe 0 violations (11 page/device pairs); width sweep 375–1920 no overflow/console errors; prompt timing/cooldown verified with a fake clock.
Not done: dashboard UI, email sending/double-opt-in (needs provider), discount issuing, Stripe webhook/abandoned checkout, Ramadan pages, cookie banner, product feed, Lighthouse/real CWV (sandbox cannot reach the preview). Newsletter API returns 503 until Supabase is configured.

## Needs owner action (nothing here was done without you)

| Task | Notes |
|---|---|
| **Review the Vercel preview** of this branch | Push creates a Preview deployment if the Vercel↔GitHub integration is on. Approve → merge to `main`. |
| Create Supabase project, run migrations 001 + 002, add yourself to `admins` | See `docs/SETUP.md` |
| Seed catalogue, set `COMMERCE_PROVIDER=supabase` | `node scripts/seed-supabase.mjs` |
| Stripe test keys → Vercel env vars | Live keys only when you approve go-live |
| Upload photos/videos | Slots listed in `src/lib/content/slots.ts` |

## Next phases

1. **Founder dashboard `/admin`** — Supabase Auth login (gated by `admins`), products/variants/prices/stock, image + video upload to Storage, collections ordering, site-content + media-slot editor, read-only orders.
2. Stripe webhook `/api/webhooks/stripe` → record paid orders, decrement stock.
3. Judge.me reviews (API only — never hard-coded text).
4. Gift boxes / personalised gifts (use `products.kind` + `metadata`), customer accounts + CRM, TikTok Shop feed, marketing automation, AI agents.
5. Go-live (owner approval): live Stripe, DNS → Vercel, verify redirects, then cancel Shopify.

---

## Security notes (never break)
- No secret keys with `NEXT_PUBLIC_`; `.env*` git-ignored except `.env.example`.
- Never trust client prices/availability. Writes to the catalogue are admin-only (RLS via `is_admin()`).
- Preview deployments are `noindex` (`robots.ts`).
- Review content: only `site.json` aggregates; real reviews via Judge.me API only.

## v6 — Commerce, revenue & automation (branch `claude/youthful-edison-vkgmg0`)
**Built & verified locally** (tsc, eslint, 67 vitest tests, `next build`, 74-page crawl on desktop+mobile, axe 0 violations): new homepage journey; occasion collections + tiles (Ramadan Nights shown as "Coming soon"); aggregate reviews section + Judge.me import pipeline; compact trust row; Stripe claims made conditional; community sign-up copy/CTA + `/community` landing; type scale nudge; footer rebuilt; `/partnerships`; `/ramadan`; private `/gift/[token]`; `/feeds/google.xml`; migration 004; pure libs (`incentive`, `enquiry`, `gift`, `reviews`, `signup`) with tests.
**Needs your accounts to go live (code complete, untested against live services):** Supabase (run migrations 003 + 004; set `COMMERCE_PROVIDER=supabase` + keys) for sign-ups, enquiries, interest, gift claims; Stripe key for checkout + welcome codes.
**Awaiting owner decisions:** approve the 10% incentive (enter real COGS/margin floor first); export Judge.me CSV for real review text/photos; supply copy for Nikah Edit / Give with Intention; choose email provider.
**Not built (planned in ROADMAP):** /admin command centre, email sending / double opt-in, abandoned-checkout, referrals, giveaways, AI agents, AI-commerce protocol integrations (UK availability unverified).
**Not changed:** `main`, DNS, Shopify, payments activation, paid services.

## v7 — Final craftsmanship & commerce foundations
**Built & verified locally** (tsc, eslint, 77 tests, build, Playwright flows at 390/768/1440): Complete the Look; one-item smart bag suggestion; size guide sheet; delivery/returns facts at the buy button; threshold £60 enforced in checkout; footer social icons; Ramadan Reserve options; shared Landing frame; hero re-encode (+WebM); DESIGN.md; INTEGRATIONS.md; consent-aware measurement (off by default) + migration 005.
**Needs you:** confirm £60 threshold and a real UK shipping price (currently placeholder £3.95); give a YouTube URL; supply a real 4K original if you want 4K delivery (the upload this session was identical to the existing 1080p master); Supabase/Stripe credentials to run forms, codes, analytics live.
**Not built:** /admin, Stripe webhook → orders, email sending, bundles/gift thresholds in checkout, Gift Studio, shoppable video, referrals, abandoned-checkout, agents.

## v7.1 (Dec 2026)
Built: variant image switching, product reviews block (import-driven), button polish, shop filter-row fix, trust/reviews/community spacing, gift page restructure (flow per owner reference, within our design system).
Unverified: the iOS glyph glitch in the trust row could not be reproduced locally; `.route-in` fill-mode change is a hypothesis fix — re-check on a real phone.
Needs owner: confirm £60 threshold and real UK shipping price (£3.95 placeholder), YouTube URL, Supabase/Stripe credentials, approval of the 10% incentive after margin check, Judge.me CSV export.

## Step 5 — permanent dev toolkit (Dec 2026)
Verified/installed: Taste, Impeccable, emil-design-eng, animate, review-animations, improve-animations, break-ui (all from official repos, licences checked), Figma connector (View seat), Playwright MCP 0.0.86. Persistence: committed skills + `scripts/restore-dev-toolkit.sh` + SessionStart hook. Details: `docs/THIRD_PARTY_SKILLS.md`, CLAUDE.md. Open: Vercel preview still behind Deployment Protection (owner action); Figma quota/write access unverified.

## Rollback checkpoints (commit hashes on `claude/youthful-edison-vkgmg0`)
| Hash | Milestone |
|---|---|
| `5aa8f62` | v6 — commerce, revenue & automation foundations |
| `3667b96` | v7 — measurement, Complete the Look, £60 threshold, social, hero re-encode |
| `9c94f3f` | v7.1 — variant images, reviews block, button/shop/trust/gift refinements |
| `f3dd351` | PRODUCT.md (Impeccable init) |
| `0ea3c1a` | Figma integration documented (CLAUDE.md) |
| `82e1f24` | Playwright MCP pinned (`.mcp.json`) + browser workflow |
| `2663689` | Third-party skills committed (Emil MIT, Impeccable Apache-2.0) |
| `0cf27a9` | Dev toolkit v1 — restore script, SessionStart hook, THIRD_PARTY_SKILLS.md |
| `dc31950` | Checkpoint wording fix |
| `eae3c70` | Toolkit restore v2 — skip-if-pinned, SHA-256 verify, loud failures, `--check` |
| `9bdff2f` | Step 7 benchmark findings (docs) |
| `2ec76dd` | Step 8 implementation (type, header, media roles, collections, cards, config numbers, gifting gate) |
| `d7cbd34` | Step 8 round 2: homepage de-duplication, footer, skeletons, collection chips, 404 |
| `a3cf9d9` | Step 10: critique-driven refinements |
| `37f5ce3` | Step 11: accessibility and touch-target audit fixes |
| `69876b5` | Step 12: type, spacing and layout system (DESIGN.md section 12) |
| `e1d6144` | Step 13/14 checkpoint 1: motion system, overlay engine, nav, bag, hero, shop, view transitions |
| `2a645d3` | Step 13/14/15 checkpoint 2: states, forms, e2e suite, fixes, docs |
| `7bc3701` | PROGRESS hashes for Steps 13 to 15 |
| `ba8893b` | Step 16: motion finale (hero develop, morph, bag gesture, magnet, no-JS content) |
Roll back one step: `git revert <hash>`; inspect: `git show <hash> --stat`.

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

## Winter Collection, Yaqeen Gifting and the Ramadan launch foundation (Dec 2026)
Brief: the heavyweight Moroccan hooded djellaba (Winter Collection), a Build Your Own Gift Box configurator, availability states, a waiting list and an admin "Ramadan Launch" dashboard, with **no payment for anything upcoming and no unfinished purchasing deployed**. Audit and staged plan: `docs/WINTER_GIFTING_PLAN.md`. Commits `be61dfd`, `164aa71`, `f6af11b`, `1f2ee6a`, `beb9f78` (plus the docs commit that follows) on `claude/youthful-edison-vkgmg0`.

### Implemented
- **Brand architecture (owner's message):** Yaqeen Clothing (thobes, winter djellabas, eventually abayas), Yaqeen Essentials (Qurans, prayer mats, practical accessories), Yaqeen Heritage (premium shemaghs and kufis), Yaqeen Gifting (personalised and curated gift boxes). `lib/ranges.ts` + three range collections in `catalogue.json` (descriptions are the owner's purpose lines) + footer "Ranges" column. Gifting links to `/gifts`.
- **Availability states** (`lib/availability.ts`, derived, never stored): Coming Soon, Launching Soon, In Stock, Low Stock, Sold Out, Pre-order. Sold Out is only reachable from a *live* product, so a product that has never launched cannot read Sold Out. Pre-order only when `preorderEnabled` is explicitly true. Applied to cards, the product page, search, the sitemap (upcoming products omitted), the Google feed (omitted), JSON-LD (no offers) and `noindex` on upcoming product pages.
- **Upcoming products:** Heavyweight Moroccan Hooded Djellaba (Obsidian Black, Charcoal Grey, Desert Taupe; provisional £54.99 to £59.99, labelled provisional), a Premium Hardcover Quran and a Turkish prayer mat (gift-box pieces). Product page shows colour/size choice plus the early-access form; **no price commitment, no Add to bag, no delivery promise**.
- **Waiting list:** `POST /api/waitlist` (validated server-side, honeypot, separate marketing-consent tick, dedupe, identical answer for repeats, 503 when Supabase is absent, never claims an email was sent). Captures email, product, colour, size, gift selections, date, consent. `lib/email.ts` queues to `email_outbox` and sends through Resend only if `RESEND_API_KEY` + `EMAIL_FROM` are set (neither is).
- **`/winter`:** Coming Soon landing, three colour concepts, early access. **`/gifts`:** four curated boxes (The Essentials, The Gentleman, The Heritage, The Royal; women's and couples' marked "Planned"). **`/gifts/build`:** configurator (box, Quran, prayer mat, kufi, shemagh, Saudi thobe, winter djellaba; sizes, colours, personal message up to 240 characters, preview, instant total, capacity bar with "Switch to the Large" suggestion). Hijab and abaya categories exist in the model and render "Coming later".
- **Gift engine** (`lib/gifts/engine.ts`): one pure module run in the browser (preview) and on the server (authoritative). Genuine savings only (configured discount; default 0 so no saving is shown). Bundle components expand to variant ids and merge with single lines for shared-SKU stock.
- **Checkout is gated, not built out:** `purchasingEnabled` (gift settings, default **false**) and each box's `purchasable` are enforced server-side; a bundle with either off gets 409, and unknown or tampered boxes never get 200. The Stripe webhook route exists but is inert (no secret, no commit). Add-to-bag for a box appears only when everything is purchasable and available; today the summary offers early access instead.
- **Stock (migration 007, tested in real Postgres via PGlite):** `reserve_stock` / `commit_reservation` / `release_reservation` / `commit_checkout` / `available_units`, `checkout_holds`, `order_bundles` (components, variants, quantities and message stored with the order), `waitlist_entries`, `gift_boxes`, `gift_presets`, `gift_settings`, `launch_items`, `launch_settings`, `email_outbox`. RLS admin-only; functions `service_role` only.
- **Admin `/admin/launch`:** Supabase Auth sign-in; every API route verifies the bearer token and the `admins` allow-list server-side (`requireAdmin`); writes validated (`admin-validate.ts`) and written to `audit_log`; `/admin` is `noindex` and disallowed in robots. Sections: waiting list (view, filter, CSV export), popular colours/sizes/gift combinations, estimated demand (people x an *assumed* conversion %, labelled as an assumption), supplier and quote tracking, landed cost, proposed retail, gross and contribution margin, incoming vs actual stock, budget against the £300 plan (committed vs planned), gift boxes/presets/settings, availability switches.
- **Photography slots** (`winter.hero|studio|editorial|detail`, `gifts.hero|box|editorial|detail`; briefs in `docs/PHOTOGRAPHY_BRIEF.md`). `Media` shows a "Concept preview" label whenever an asset is flagged `preview`. **No concept photography was supplied and none was generated**, so every slot is empty and the optional bands render nothing (no empty rectangles).

### Tested
- Unit: **250/250** (availability, gift engine incl. browser/server parity, waitlist API, bundle checkout, launch maths, adapter mapping, stock SQL in PGlite). `tsc` clean, eslint 0 errors.
- Browser (local production build, no database, no Stripe): new `tests/e2e/winter.cjs` **55/55** (`npm run e2e -- winter`): upcoming PDP never sold out and not buyable, colour/size registration and the honest 503, `/winter`, range collection, `/gifts`, configurator preset, capacity refusal and upgrade, message counter, bag stays empty, admin closed without a session, tampered bundle refused, bad waitlist bodies 400, sitemap/feed/robots. Also green: journey + motion + resilience **242/242**, seo **22/22**, a11y + layout **35/35** across 24 routes (two real axe findings fixed: gallery tile name, builder label mismatch).
- Lighthouse (mobile, simulated, median of 3): `/winter` 96, `/gifts/build` 94, djellaba page 89. The djellaba figure is low only because its LCP is a text element and the simulation adds render delay (observed LCP 0.86 s in the same run); it has no photograph. Lab data only.

### Not verified (be explicit)
- **Live Supabase, Stripe, Resend: never exercised.** SQL is tested in PGlite (a real Postgres engine, but single-connection, so true parallel contention is not exercised; the row-lock design is by construction). Waitlist, admin, holds and the webhook have unit/route tests with mocks only.
- Gift box add-to-bag and Stripe checkout with a bundle were **not** run in a browser (purchasing is off by design); they are covered by unit tests.
- Admin was only visually checked through a temporary fixture (since deleted); it cannot render data without Supabase Auth.

### Remaining work
1. Supabase project: run migrations 001 to 007 (007 edits the `orders` shape from 005; reconcile if 005 was applied with data), set env vars, verify admin sign-in and waitlist end to end.
2. Resend (or chosen provider) account, sender domain (SPF/DKIM), then confirmation email copy.
3. Real photography (slots above), then optionally flag any interim image `preview: true`.
4. Pre-order UI on the product page (the state exists; the purchase path is deliberately not built).
5. Women's and couples' presets (data-ready, marked Planned), hijab and abaya products.
6. Stripe test-mode run of the webhook, then stock holds under real concurrency.
7. Measure real box and product sizes, replace the provisional capacities.

### Decisions needing owner approval
- **Placeholder data to confirm or replace:** djellaba price range £54.99 to £59.99, colours, size run; Quran and prayer mat products (titles, prices, pack units); box capacities (Medium 10 / Large 16 / Grand 22 units, max 5/7/9 pieces) and per-piece pack units (**provisional, unmeasured**); gift box packaging price £0; preset contents.
- **Assumptions in the launch maths:** card fee (bps + fixed), packaging and postage per order, demand conversion %. All editable in the admin; all labelled as assumptions.
- **Navigation:** "Gifts" is in the primary nav; Winter is in the footer only (it is not buyable). Confirm.
- **Switching purchasing on** is a deliberate, separate step (`purchasingEnabled`, per-box `purchasable`, per-product lifecycle `live` + `purchasable`, `preorderEnabled`). Nothing here switches any of them on.
- **Email provider** choice (Resend is what the adapter speaks).
- **Migration 007 changes** to the `orders` table and to `002` (admin write policies); review before running on a live project.
- Whether to commission concept imagery (it would always be labelled "Concept preview", never confirmed stock).


## Part 4 (Steps 22-23): independent commerce, founder dashboard, Shopify exit (Dec 2026)
Branch `claude/youthful-edison-vkgmg0`. Nothing was purchased, no live payment, order, email, DNS or Shopify change was made, and purchasing switches are all still off.

### Checkpoints
| Hash | Milestone |
|---|---|
| `433654f` | Migration 008 + real-PostgreSQL concurrency and RLS suites |
| `396e324` | Stripe checkout + webhook (idempotent), shipping config, rate limits, email templates |
| `69e9fef` | Founder dashboard (overview, orders, stock, products, photography, people, settings) |
| `16530f1` | Live shipping settings drive all copy; contact flow; safe seed; Shopify import tooling; DB-backed reviews |
| `9065c2b` `60912aa` | Health check; Shopify exit, founder setup, database, domain, costs, policy, operations docs |
| `ec9f411` | Overview shows failed payment events and email status |
| `c9e9a58` | CLAUDE.md and DESIGN.md Part 4 standards |

### Test results on the final code (measured this session)
| Level | Result |
|---|---|
| `tsc --noEmit` | clean |
| `eslint` | 0 errors, 24 warnings (test files only) |
| Unit (`npx vitest run`) | 22 files, **292 passed**, 56 skipped (the real-Postgres files, which need `PG_TEST_URL`) |
| Real local PostgreSQL (`bash scripts/pg-test.sh --mutate`) | **56/56** (concurrency, RLS as real roles, webhook idempotency); mutation check: removing the `reserve_stock` row lock makes the concurrency tests fail |
| Browser, local production build, no database/Stripe (`npm run e2e -- journey layout a11y motion resilience gesture step17 winter seo hero`) | **430/430** |
| Browser, fixture builds (`admin` on :3102 with a fake Supabase URL and fabricated session; `stress-*` on :3101 plus real catalogue) | **219/219** |
| `npm run health` (no credentials) | 0 errors; database layer reported as skipped, not passed |
Not run: Firefox/WebKit (not installed here); real iPhone/Android; Vercel preview (behind login); anything against live Supabase, Stripe or Resend. **No Safari or iPhone compatibility is claimed.**

### Verification levels, per area
| Area | Verified at | Not verified |
|---|---|---|
| Stock and orders SQL, concurrency | Real local Postgres, parallel connections | Supabase's own Postgres build; populated-data upgrade 007→008 |
| Webhook handler | Real Postgres + synthetic Stripe events, signature path unit-tested | Real Stripe delivery, test-mode run |
| Checkout validation, shipping, gift bundles | Unit + route tests, local browser | Stripe Checkout session creation with real keys |
| Dashboard | Unit (parsers), fixture-backed browser (screens, a11y, mobile fit), RLS tests | Real Supabase Auth sign-in; real data |
| Email | Templates unit-tested; outbox behaviour; Resend adapter by contract | Any real send; SPF/DKIM/DMARC; deliverability |
| Shopify import and seed | Unit tests on synthetic CSVs; dry-run default | Run on the real exports |
| Media independence | 19/19 images local, sha256 verified (`npm run health`) | Supabase Storage upload |
| Policies | Consistency audit (`docs/POLICY_AUDIT.md`) | Legal review (owner) |

### Outstanding (owner or later), none is silently assumed done
1. Owner: Shopify exports, Supabase project and migrations 001-008, admin user, Stripe test keys and webhook, email domain (`docs/FOUNDER_SETUP.md`, in order).
2. Owner: Privacy policy and Terms text; confirm returns/shipping wording (`docs/POLICY_AUDIT.md` P1-P11); real shipping price, threshold, delivery estimate (`/admin/settings`); real stock counts and SKUs.
3. Dev after 1: dry-run migrations on a staging project, test-mode order end to end (`docs/OPERATIONS.md` section 3), populated-data upgrade test, add privacy/terms pages, scheduled `npm run health`.
4. Still placeholders: gift capacities (10/16/22) and £0 box price; djellaba price/colours; £60 / £3.95.
5. Real-device pass (`docs/DEVICE_CHECKLIST.md`); Firefox/WebKit run if available.


## Part 4B (6 Dec 2026): infrastructure connection audit
**Outcome: blocked on connectors, nothing external was changed.** Full state and activation path: `docs/INTEGRATION_STATUS.md`.
- Audited: only the Figma connector is installed. Official Supabase, Vercel, Stripe, Resend, Cloudflare and Shopify connectors exist in the directory but are not installed; no provider CLI is installed; provider API hosts are unreachable from the container; no secrets are saved; the Vercel preview still redirects to Vercel login.
- Added (tested): `npm run env:check` (variable inventory per environment, test vs live Stripe, never prints a value; `tests/env-check.test.ts`, 6 tests), optional scoped `E2E_BYPASS_TOKEN` for browser suites and `npm run health -- --url`, clearer "behind Vercel login" health message.
- Costs re-checked against provider pages by web search (confirmed vs assumed figures in `docs/COSTS.md`): minimum compliant launch is about $20/month (Vercel Pro; Hobby is non-commercial), recommended with Supabase Pro backups about $45/month.
- Not done because blocked: Supabase project verification and migrations, admin sign-in against real Supabase, catalogue seeding, Storage, Stripe test mode and webhook, Resend domain, deployed-preview verification, Vercel env configuration.
- Next for the owner: connect the Supabase, Vercel, Stripe and Resend connectors at claude.ai (OAuth) and start a new session; make the preview reachable; answer the three questions in `docs/INTEGRATION_STATUS.md`.


### Stripe integration review (6 Dec 2026)
- Verification level: real Stripe **test-mode sandbox** (Checkout Session creation only). Not exercised: webhook delivery, a paid test payment, Stripe Tax collection, live mode.
- Changed: dropped `payment_method_types`, `adaptive_pricing` off, idempotency key, optional `STRIPE_AUTOMATIC_TAX` (`src/lib/stripe-tax.ts`, `tests/stripe-tax.test.ts`).
- Owner decisions open: VAT registration, Tax head office + default tax code, payment methods in the Dashboard, receipts/branding, webhook endpoint URL. See `docs/STRIPE.md`.


## VAT, payment methods and Checkout branding (6 Dec 2026)
Founder decisions: **not VAT-registered**; Stripe Tax stays off; cards, Apple Pay, Google Pay, Link and Revolut Pay only; Klarna, Bacs, SEPA and Amazon Pay off; GBP only; Checkout in the brand's black and white. References: `docs/VAT.md`, `docs/STRIPE.md`.

### Implemented
- **VAT wording:** audited `src/`, `data/` and pages: no "prices include VAT" claim existed; the bag line "Delivery and taxes are calculated at checkout" now says "Delivery is calculated at checkout". `src/lib/stripe-tax.ts` comments rewritten (dormant, inclusive-only; exclusive deliberately not offered). No price changed. No VAT number or VAT invoice anywhere.
- **Stripe Tax:** unchanged behaviour, still dormant. Review result: the `tax_behavior: "inclusive"` path needs no change now (it is sent only with `STRIPE_AUTOMATIC_TAX=on`); the inclusive-versus-on-top decision belongs to registration time.
- **VAT turnover monitor** (`/admin/vat`, overview tile; `src/lib/vat-monitor.ts` pure, `src/lib/vat-data.ts`, `src/app/api/admin/vat/route.ts`, migration `009`): rolling 12-month taxable turnover across website (paid live orders, `cs_test_` excluded), Shopify history, and a ledger for TikTok Shop, wholesale, in person and other. Duplicate prevention (one source per channel, DB-forbidden "website" ledger rows, unique channel+reference, cross-channel same-amount flag, Shopify post-go-live overlap flag). Editable thresholds (default £60k, £75k, £85k, £90k; registration £90k, deregistration £88k), the 12 month-end tests, the separate 30-day expected-turnover test with due date, stale-estimate marking. It never registers anything or switches anything on; the "registered" box only records a fact.
- **Product costing:** supplier VAT and import VAT per unit on launch items (irrecoverable while unregistered) flow into landed cost, margin, contribution and budget; recoverable once registration is recorded.
- **Payment methods:** `allowed_payment_method_types: [card, link, revolut_pay]` (`src/lib/payment-methods.ts`), a fail-closed check on the created session, `payment_method_types` gone (removed by Stripe API 2026-09-30), Adaptive Pricing off.
- **Branding:** `branding_settings` (`src/lib/checkout-branding.ts`): black, white button, pill, Inter, display name; logo from `STRIPE_CHECKOUT_LOGO_URL` (white mark `public/brand/checkout-mark.png`). Gold deliberately not used.
- **SDK:** `stripe` 17.7.0 to 23.2.0 (API `2026-11-18.endive`); promotion codes use `promotion: { type: "coupon", coupon }`.

### Tested (measured this session)
- `npx vitest run`: 26 files passed, 342 tests passed, 63 skipped (the real-Postgres suites run separately). New: `tests/vat-monitor.test.ts` (28), `tests/payment-methods.test.ts` (9), VAT cost cases in `tests/launch.test.ts`. `npx tsc --noEmit` and eslint on the changed files clean.
- Real PostgreSQL (`tests/pg/vat.test.ts`, `tests/pg/security.test.ts`): ledger constraints, RLS and private-table checks (63 passing in the earlier run).
- `npm run e2e -- admin` (fixture-backed local browser, 390/768/1440, axe): 44/44 passed, 0 axe violations, no overflow, no console errors.
- Real Stripe test-mode sandbox: session creation accepted with the allowlist, branding and adaptive pricing off; Stripe echoed the colours; methods returned were exactly card, link, revolut_pay; total equal to price plus delivery.

### Not verified (be explicit)
- How Checkout looks on `checkout.stripe.com` and whether the logo loads (host blocked here; never rendered).
- Google Pay (unavailable in the sandbox) and Apple Pay on real devices.
- The VAT API route and migration 009 against a real Supabase project; no real orders or Shopify export have been fed through the monitor.
- The webhook against Stripe. Anything live.

### Owner actions
Switch off Klarna, Amazon Pay, Bacs and SEPA in the Stripe Dashboard (the sandbox default still has Klarna and Amazon Pay on; the code blocks them regardless); set `STRIPE_CHECKOUT_LOGO_URL`; approve applying migration 009; feed the ledger; enter a 30-day estimate when relevant; ask an accountant about thresholds and the TikTok Shop turnover figure. `docs/FOUNDER_SETUP.md` V1-V7.


## Part 4B-2 (6 Dec 2026): Supabase and Vercel connected, Stripe webhook registered
Connectors now available in the session: **Supabase, Vercel, Stripe (sandbox), Figma**. **Resend** answered "requires additional permissions" (reconnect with full access; sending-only cannot create or verify domains). **Shopify** answered "sign in again". Details and levels: `docs/INTEGRATION_STATUS.md` (Part 4B-2).

### Done (verification level in brackets)
- **Supabase project created** (London, with approval) and **migrations 001-011 applied** [real Supabase project]. Two new migrations came out of it: `010_function_search_path.sql` (advisor warning) and `011_collection_occasion.sql` (schema gap found by comparing the catalogue with the adapter).
- **Security** [real project, SQL role simulation in rolled-back transactions, nothing left behind]: advisor re-run leaves only the two accepted `is_admin()` warnings; anon and signed-in non-admins cannot read or write private tables; a seeded admin can; service-role-only functions are not callable by anon or authenticated; `inventory_integrity()` clean.
- **Catalogue seeded** add-only [real project]: 17 products, 48 variants, 19 images (role, framed, fit, ground preserved), 13 collections (occasion flag preserved), size guides. No stock, no SKUs, nothing purchasable that was not already.
- **Provider parity fixed** [unit tests]: Supabase adapter now maps collection `occasion` (extracted `mapSupabaseCollection`, tested); seed script keeps image presentation fields and tags.
- **Vercel** [real project via connector]: project found; Preview env set (public Supabase URL and anon key, site URL, alert email, rate-limit salt); an automation-bypass secret exists for protected previews; the latest preview deployment built and answers 200 with the expected content (home only, fetched through the connector).
- **Stripe test webhook registered** (`we_1UjnnUHVbnK0DpH7sDXfLlFb`, sandbox) [real Stripe sandbox, registration only]. VAT/Tax untouched, GBP only.
- `npx vitest run`: 26 files, 344 passed, 63 skipped; `npx tsc --noEmit` clean; real-Postgres chain `bash scripts/pg-test.sh`: 63 passed (applies 001-011).

### Not done and why
- **Preview still runs the old environment** (local catalogue, no checkout): `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` (sk_test) and `STRIPE_WEBHOOK_SECRET` are not in Vercel. The connectors cannot read the service-role key and Stripe redacts the webhook secret, so these are owner entries (as sensitive variables).
- **End-to-end test purchase, order creation, stock decrement, dashboard visibility:** blocked on the three secrets above, `checkout.stripe.com` being outside the sandbox allowlist, and real stock counts. Not attempted, not claimed.
- **Real admin sign-in:** no Auth user exists yet (the connector cannot create one); Supabase Auth Site URL and redirect URLs must include the preview URL.
- **Resend** domain and test emails; **Shopify** exports (see above).
- **Storage uploads:** the connector has no file upload; images are served by the site.

### Minimum owner actions
1. Vercel, Project, Settings, Environment Variables (Preview, mark Sensitive): `SUPABASE_SERVICE_ROLE_KEY` (Supabase, Settings, API), `STRIPE_SECRET_KEY` (sk_test), `STRIPE_WEBHOOK_SECRET` (reveal in Stripe Dashboard, Developers, Webhooks, the endpoint above). Then tell Claude; it sets `COMMERCE_PROVIDER=supabase`, redeploys and verifies.
2. Supabase, Authentication: add your admin user (invite by email) and set Site URL and Redirect URLs to the preview address. Then Claude adds the `admins` row.
3. Reconnect Resend with full access and re-authenticate Shopify at claude.ai, Settings, Connectors; start a new session if the tools do not appear.
4. Approve allowlisting `checkout.stripe.com` when asked, and give real per-variant stock (or approve a clearly labelled TEST count on one variant that is reset afterwards).
5. Decisions still open: public stock visibility (`docs/DATABASE.md`), shipping figures and approval, second Supabase project for production.

## Part 4B-3 (6 Dec 2026): connected infrastructure verified through the deployed preview
Preview URL: `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app` (Deployment Protection stays on; a share link or the bypass is needed). Checkpoints: `0a8affc` (private stock), `e6d3ce4` (generic stock message, migration 013, Shopify export docs), plus the commit that carries this section. Verification levels: **deployed preview + real Supabase + Stripe sandbox**, unless stated.

### Done and externally verified
- **Vercel:** the three secrets are present as branch-scoped Preview entries (sensitive, unreadable); branch-scoped `COMMERCE_PROVIDER=supabase` added; production-targeted entries untouched and empty; `main` not redeployed. Duplicate general-Preview copies of the secrets exist and cannot be deleted by the connector (owner clean-up, see `docs/FOUNDER_SETUP.md`). The `sb_secret_` key works with supabase-js 2.120 and `scripts/lib/env-check.mjs` now fails if a publishable key is pasted as the service key.
- **Supabase connectivity:** the deployed product page rendered a TEST product that exists only in the database; collections, variants, availability read from Supabase; `inventory_integrity()` clean (two accepted warnings: untracked stock and missing SKUs on 27 real variants, expected until the founder enters stock).
- **Exact stock is private** (migration 012): column privileges over the real REST API (anon and customer get "permission denied" for `inventory_quantity`, `sku`, `stripe_price_id`, and for `select *`), redacted product-page payload (no `inventory` key), copy "Low stock in this size", and the checkout over-quantity message no longer states a count (live-verified).
- **Admin boundary:** admin 200, non-admin 403, no token or bad token 401, on `/api/admin/*`; admin price, stock and media writes and image upload worked; originals bucket private; anon upload denied.
- **Stripe test purchase through the deployed site** (hosted Checkout, official test cards): decline recorded (`card_declined`); 4242 payment `paid`; **genuine webhook** `processed` on attempt 1; order #1001 created by the webhook only; stock 5 to 4; hold `completed`; reservation `committed`; order visible via the admin API. Server re-pricing proven (UI GBP 1.00, charged GBP 1.50 plus GBP 3.95 shipping); GBP only; no tax line; methods card, Link, Revolut Pay; branding rendered (black, white pill button, Inter).
- **Cancel:** the hosted Checkout back link lands on `/cart`; the hold is kept until the session expires (by design).
- **Duplicate protection:** replaying the real event id returns `duplicate`; a second `commit_checkout` is `idempotent` (no second order, stock unchanged). This is a database-level proof; Stripe's API cannot redeliver an event.
- **Gating:** coming-soon products refused (400), gift boxes refused (409 "not on sale yet"), unknown or tampered variants refused (400), over-quantity refused (409) with no count.
- **Waiting list:** accepted (200), duplicate answered identically and stored once, honeypot refused, a live product refused, no subscriber created without the separate consent tick. The confirmation email is recorded in `email_outbox` as `skipped: No email provider configured` (honest; nothing sent).
- **Shopify (read-only):** customers (19, consent as recorded), orders (4), products and inventory, collections, discounts, policies, pages, shipping rates, analytics (sales, sessions, sources, countries) exported to the git-ignored `/private-exports/shopify/` and archived in the private bucket `private-exports` (migration 013; admin-only, verified). No customer email, no stock change, no write to Shopify. See `docs/SHOPIFY_EXIT.md` for the one consolidated checklist.
- **Design preserved:** home hero and product page at 390 px on the Supabase provider rendered correctly (screenshots viewed).
- Tests: `npx tsc --noEmit` clean; `npx vitest run` 348 passed, 64 skipped; `bash scripts/pg-test.sh` 64 passed on real Postgres (applies 001 to 013).

### Findings worth the owner's attention
1. **Shopify's own settings conflict:** free UK shipping is "over GBP 40" in the policy text and GBP 50 in the delivery profile; the FAQ promises international shipping while the policy says UK only. The new site is provisionally GBP 3.95, free over GBP 60, UK only. These are commercial decisions.
2. **Shopify holds real stock** (for example 15 Al-Mukallah, 270 pocket prayer mats); the database has none. Enter stock from a physical count before any real order.
3. Shopify's `YAQEENREVIEW15` code is active (50 uses allowed, 0 used): do not rely on it after cancelling; it is not recreated.
4. Sessions: about 1,500 in 2026, 44% US and 29% UK, conversion under 0.5%; four orders, GBP 102.44.

### Not done, and why (no claim beyond this)
- **Real founder sign-in:** the founder's Auth user now exists (`support@yaqeencollective.com`, in `admins`, no password). The Supabase Auth Site URL and redirect list cannot be edited through any connector, and Supabase's built-in mailer only reaches project team members. Magic-link delivery and real sign-in are therefore **untested**; the admin boundary was proven with a test admin (since deleted).
- **Resend:** still "requires additional permissions". No domain, DNS records, or test emails. Order, waiting-list and contact emails are queued in the outbox and skipped honestly.
- **Judge.me review texts, payouts, finance reports, Shopify billing invoices:** outside the connector's scopes; manual steps are in the checklist.
- **Stripe event types not exercised from Stripe:** `charge.refunded` and async payment events (no refund was made). The expiry path is verified (see Part 4B-4).
- **Second Supabase project:** recommended before the first real order (free tier allows two); not created (no purchase or paid project without approval). Preview and production stay separate because Production env vars are empty.
- Apple Pay and Google Pay on the hosted page, real phones and Safari: not verified (Chromium only).

## Part 4B-4 (6 Dec 2026): expiry verified, test data removed, security and archive checks
Verification level: **deployed preview + real Supabase + Stripe sandbox**.

### Stripe expiry (real webhook, not a timer)
- Hold `hold_c52a207f…` (2 units) was left unpaid; Stripe expired the session naturally (the MCP has no expire call). Stripe API afterwards: `status: expired`.
- Genuine `checkout.session.expired` event arrived at 23:39:15 UTC (13 s after expiry), `processed`, attempts 1, no error.
- Hold `released`; reservation `released`; stock unchanged at 4 (a reservation never decrements stock); orders still 1 (the earlier paid test), so **no order was created by the expiry**; `inventory_integrity()` had no errors.
- **Duplicate protection:** `claim_webhook_event` replay of both real event ids returned `duplicate`; no order, stock or reservation change.

### Test data removed (deleted, not flagged)
Order #1001 with items, the test customer and event, holds, reservations, inventory adjustments, webhook events, outbox rows, the waiting-list row, rate limits, the 3 audit rows, the test product with its variant, images and options, both test Auth users and the test admin row, and the scratch tokens. Verified after: **17 products, 48 variants, 0 orders, 0 order items, 0 customers, 0 holds, 0 reservations, 0 adjustments, 0 webhook events, 0 outbox, 0 waitlist, 0 audit rows, `sales_ledger` 0, `historical_orders` 0, admins 1 (founder), Auth users 1 (founder)**, no integrity errors. Revenue, VAT turnover (reads only paid live orders and the ledgers), customer counts and analytics therefore contain no test data. Stripe sandbox objects (test session, payment, event) remain in the sandbox account only; they carry no revenue and never reach live mode.

### Customer data security
- No Shopify customer, order, address, financial or export data in the working tree or any commit on any branch (checked by path and content patterns). The ignore rules cover `/private-exports/`, `*.customers.csv`, `*.orders.csv`. **No history rewrite is needed or proposed.**
- The archive lives in the private bucket `private-exports` (not public; admin-only policy). Verified: anonymous reads of the public and authenticated object URLs are refused, anonymous listing returns nothing, a non-admin customer was refused. It is not independent of the Supabase account: see the backup step in `docs/SHOPIFY_ARCHIVE_MANIFEST.md`.

### Shopify archive
`docs/SHOPIFY_ARCHIVE_MANIFEST.md`: 23 items, counts only. Exported: products (16), variants (29), inventory, collections (6), customers (19), consent, orders (4), sales, sessions, conversion, analytics, policies, pages, discounts, shipping, redirects (none exist). Partial: payment transactions, Judge.me (aggregate only), originals (repo copies). Not available: financial reports, payouts, billing invoices, theme zip. All manual steps are named.

### Founder authentication, Resend, production
- Founder user created and in `admins`. Dashboard: `/admin` and `/admin/launch` on the preview. Remaining owner steps: Auth Site URL and redirect URLs, a mailable path (team member or Resend SMTP), then the first magic link.
- Resend: blocked at the connector ("requires additional permissions"); smallest fix is to reconnect it with full access and start a new session. No domain, DNS or email was touched.
- Production separation, credentials, commercial decisions and launch order: `docs/PART4C_PREP.md`.

## Part 4C-1 (7 Dec 2026): Resend connected, sending domain created, email path wired (not yet verified)
Verification level: **deployed preview + real Supabase + real Resend account**; no email has been delivered.
- **Resend permissions:** working after the owner's reconnect (`list-domains` answers).
- **Sending domain:** `yaqeencollective.com` created in Resend (eu-west-1, open and click tracking off). Status **not verified**: the four records (`resend._domainkey`, `send` MX and TXT, `rsend` CNAME) are not in DNS because DNS changes need the owner's approval, and the domain is not on Vercel DNS. Records, Google Workspace safeguards (no change to root MX, root SPF or `google._domainkey`) and a conditional `_dmarc` are in `docs/EMAIL_SETUP.md`. Existing public DNS could not be read from the sandbox (proxy blocks DNS lookups), so the owner checks for an existing `_dmarc` and screenshots DNS before and after.
- **Adapter configured:** sending-only Resend key restricted to the domain, stored as a sensitive branch-scoped Preview variable; `EMAIL_FROM=Yaqeen Collective <support@yaqeencollective.com>`. The first copy of the key had two stray characters (my copy error); corrected.
- **Failure handling proven on the preview:** a waiting-list sign-up with a reserved fake address returned success to the visitor and the outbox recorded `failed` with the provider's message (not a crash, not a false "sent"). Test row removed afterwards.
- **Not done and why:** Supabase SMTP and Auth Site URL (no connector can edit Auth settings); founder magic link (needs SMTP, Site URL and the verified domain); order-confirmation and waiting-list delivery (needs the verified domain). All are in `docs/OWNER_CHECKLIST.md`.
- **Production project:** not created (could change the bill); plan in `docs/PART4C_PREP.md`.

## Part 4C-2 (7 Dec 2026): stock count, Shopify preservation, launch settings, AI foundations

| Area | State | Verification level |
|---|---|---|
| DNS provider | **GoDaddy** (ns13/ns14.domaincontrol.com); not Cloudflare/Vercel. Records not added (needs your go-ahead). Steps: `docs/EMAIL_SETUP.md` section 0 | DNS lookup |
| Resend key | Exposed key **revoked**. Vercel `RESEND_API_KEY` still holds the dead key, so nothing sends; you create a new sending-only key and paste it into Vercel. Domain not verified (waits for DNS) | Resend API |
| Founder sign-in | Needs your Supabase SMTP, Site URL and Redirect URL settings (checklist A). Not verified on a real device | none yet |
| Stock count | Mobile **Count stock** tab (photos, SKU, counted, filters, bulk save, history, CSV export/import preview). Uncounted variants are never purchasable. Pure helpers unit-tested (366 tests pass); admin e2e incl. axe at 390/768/1440 passes against fixtures | unit + local browser with fixtures. Bulk path not yet run against live Supabase |
| Catalogue reconciliation | Prices match Shopify; only quantities are missing (you supply them) | export comparison |
| Shopify archive | Judge.me 31/32 reviews, 50 store files listed, monthly finance summary, plus earlier exports. Payouts blocked (scope), invoices have no API. Encrypted backup script `scripts/backup-private-exports.sh` (you run it locally) | connector |
| Launch settings | UK only, 3.95, **free from 50** (copy now says "of £50 or more"), dispatch 1 to 3 working days, still `approved:false`. Policy review: `docs/LAUNCH_SETTINGS.md` (policy text not changed; 3 conflicts with UK rules, privacy and terms pages missing) | unit tests |
| AI foundations | Migration 014 (agents paused, caps 0, approvals one-way, attribution), `docs/AI_OPERATIONS.md`. No agent, no model call, no spend | real local Postgres (71 tests, mutation check passes) |
| Costs | Refreshed in `docs/COSTS.md`; minimum about £15-16, recommended about £34-36, against £25 Shopify | web search |

Nothing was purchased, no live payment, no DNS change, no merge to main, no Shopify cancellation, no customer email.

## Part 4C-3 (7 Dec 2026, evening): email live, redeploy, sign-in link sent

| Check | Result | Level |
|---|---|---|
| Resend domain `yaqeencollective.com` | **verified**; DKIM, SPF (MX + TXT on `send`) and the `rsend` CNAME all verified | Resend API |
| DMARC | **no `_dmarc` record was added** (it was the optional fifth). Public DNS lookups are blocked from the sandbox, so not independently checked. Add `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:support@yaqeencollective.com` (docs/EMAIL_SETUP.md section 1) | not verified |
| Redeploy | `RESEND_API_KEY` was updated after the last build, so the same commit was redeployed (READY) | Vercel API |
| Delivery to support@ | direct test, "Your sign-in link" (Supabase SMTP) and both app emails (contact acknowledgement and owner alert, outbox `sent`) all show **delivered** in Resend. SPF/DKIM/DMARC "PASS" in the mailbox headers is yours to eyeball ("Show original"): I cannot read the mailbox | deployed preview + Resend |
| Magic link | requested for support@yaqeencollective.com, redirect to the preview `/admin`; **delivered**. Sign-in itself needs you to click it | pending you |
| Database | Supabase London reachable from the deployed app; 17 products, 48 variants, **all 48 uncounted** (no Shopify quantities imported, as instructed); 0 orders; migrations 001 to 013 applied (014 deliberately not applied) | live database |
| Bulk stock path (DB side) | `adjust_inventory` run live inside a transaction that was rolled back: set from uncounted to 7, ledger row written, negative refused; afterwards still 48 uncounted, 0 ledger rows | live database, rolled back |
| Public availability | product page on the preview shows "Launching soon" and no "Add to bag"; delivery line reads "of £50 or more" | deployed preview |
| Not yet verified | the screen itself with a real sign-in and a real save (waits for your sign-in) | |

Test rows (one contact message, two outbox rows) were deleted afterwards. **Finding:** Vercel reports the team is on the **Hobby plan**, which is non-commercial; Pro ($20) is needed before real orders.

## Part 4D (7 Dec 2026, night): legal drafts, Insights, Growth, referral attribution

Full requirement-by-requirement status for Steps 24 to 27 (dashboard vs backend vs operational) and the preserved Steps 28 to 33 notes: **`docs/ROADMAP_24_33.md`**. Steps 28 to 33 were never written into the repo; the founder must paste the original text.

| Area | State | Verification level |
|---|---|---|
| Legal pages | Drafts in `data/legal.json` (privacy, terms, cookies, returns, shipping), `approved:false`; nothing public changes until you supply legal name, address, retention periods, date and approve. `docs/POLICIES_FOR_APPROVAL.md` | unit |
| Insights `/admin/insights` | revenue, months, channels, margin readiness, reviews, AI agents/approvals/spend limit with Approve/Reject and caps. Margin honestly "cannot be shown" (no costs entered); Shopify baseline empty live (`historical_orders` has 0 rows) | unit + fixture browser |
| Growth `/admin/growth` | creators (add, status), plan to Ramadan (add, done), per-creator orders/revenue/commission due. Wired to real tables via `/api/admin/growth`; **needs migration 015 applied** | unit + fixture browser; not live |
| Referral attribution | `?ref=code` stored 30 days in the browser (`ReferralCapture`), sent at checkout, passed to Stripe metadata, credited by the webhook only for Agreed/Active creators, once per order, never fails the webhook; revenue after refunds | unit (in-memory db); **not run against live Stripe** |
| Migration 015 | **Rewritten without any removal statements.** The first version used `drop policy if exists` inside a dynamic block, which is what the database tool flagged as destructive. Now: `create table if not exists`, `enable row level security`, policies created only if absent (checked in `pg_policies`), `revoke ... from anon`, seed `insert ... on conflict do nothing`. `tests/migration-safety.test.ts` fails if any drop/delete/truncate/update/cascade appears | real local Postgres (76 pass, re-run twice: no duplicate policies, no lost rows) |
| Backup before 015 | live tables checked (17 products, 48 variants, 31 reviews, 1 admin, 0 orders, 0 customers); rows the repo cannot recreate saved to git-ignored `private-exports/supabase/pre-015-snapshot.json`. Free tier has **no automatic backups**; everything else is reproducible from the repo (`seed-supabase.mjs`) and `private-exports/shopify/` | live read-only queries |
| Reviews | 31 of 32 Judge.me reviews in the database as **pending** (not shown) | live database |
| Shopify cancellation | gates and options in `docs/SHOPIFY_CANCELLATION.md`; connector needs re-sign-in | docs |
| Growth playbook | `docs/GROWTH_PLAYBOOK.md` (Ramadan timeline, creator terms, disclosure, outreach draft, cost control) | docs |

**Not built (honest list):** AI video/carousel generation, posting to Instagram/TikTok, Islamic reminders library (needs sourced, approved content), creator discovery tooling, personalised outreach agent, per-creator discount codes, expenses ledger, UTM visit attribution, any running agent or scheduler. No spend, no email, no payout.


## Part 4E (7 Dec 2026, night): unified reviews system, milestones M1 and M2
Full table in `docs/REVIEWS.md`. Added: migration 016 (additive; review_settings, review_requests, review_optouts, review_product_suggestions, review columns, private review-photos bucket) with real-Postgres tests (88 pass); pure libraries and 16 unit tests (rating maths, token hashing, request scheduling and suppression, moderation screen, product suggestions, Google links); `/reviews` page (distribution, filters, expandable text, how we handle reviews, Google buttons only when `GOOGLE_PLACE_ID` is set); product page rating now product-specific and "Verified purchase" only where genuine; home band wording corrected; "Publish all imported reviews" button in People. Verified in a local production build with temporary sample reviews at 390 and 1440 (no overflow, no console errors, filters and `?product=` deep link work); sample data removed afterwards. **Not applied to the live database, not deployed, no Google call, no email.** Official Google profile not found: needs your Place ID.


## Part 4F (7 Dec 2026, night): migrations 015 and 016 applied, reviews published, Google deferred, first operational agent

**Owner decisions applied:** Google Reviews deferred (no Google work, buttons stay hidden); 015 and 016 applied; the 31 recovered reviews published after privacy and moderation checks; the product review system and post-delivery requests preserved; Shopify not reconnected.

| Item | State | Verification level |
|---|---|---|
| Migration 015 (creators, content plan, 11 Ramadan checkpoints) | **applied live**; re-run safe; no removal statements | live database + real Postgres |
| Migration 016 (review system tables, private photo bucket) | **applied live**; requests stay off (`requests_enabled=false`) | live database + real Postgres |
| Backup before applying | git-ignored snapshot `private-exports/supabase/pre-015-snapshot.json` (settings, admin, size guide, counts) | live read-only queries |
| Reviews | **29 published, 2 held**: one with a single-letter body ("H") and one exact store-level duplicate (Suleiman). Both stay pending for your decision; none was held for being critical. The 32nd Judge.me review needs a CSV | live database; audit_log records the publish |
| Public display | the deployed preview's `/reviews` (commit 00903c2) shows **29 customer reviews, 28 five-star and 1 four-star (displayed as 5.0)**, the product filter and the "how we handle reviews" text; no "Verified purchase" label appears (none were marked verified at source). The 2 held reviews are not shown | deployed preview (fetched through the Vercel bypass) |
| **Weekly insights agent** | **operational by rules, £0**: `lib/agents/{schedule,digest,data,runner}.ts`, `/api/cron/agents`, `vercel.json`, Insights Run now / On-Off / "Run every Monday" / reports with a to-do list | unit (15), real Postgres (row shapes, one-way approval, zero spend), fixture browser (admin e2e 62 of 62). **Not run on the live database; the cron has not fired** |
| Model agents (content, creators, wholesale, ramadan) | **not operational**: labelled "Needs an AI model", refuse to run, cannot be scheduled; need a provider key and a spend cap you approve | unit |

**What the weekly agent honestly does today:** with 0 orders, 0 subscribers and 48 uncounted variants, it will tell you to count stock, approve legal pages and shipping, and finish the plan tasks due, and it will say there are no sales. It becomes more useful with real orders and enquiries. It is a workload reducer, not yet a revenue generator; revenue agents (creator outreach, content, wholesale) need a model and approved spend, and the shop must be live to convert anything.

**Owner actions:** add `CRON_SECRET` in Vercel (**Production only**, see `docs/CRON_SETUP.md`) and redeploy; press On and "Run every Monday" in Insights; decide the model provider and a monthly cap for content/outreach agents; Vercel Hobby to Pro before real orders; `_dmarc` TXT at GoDaddy; legal details to approve `data/legal.json`; count stock; paste the original Steps 28 to 33 text; decide the 2 held reviews.


## Part 5 (8 Dec 2026): Steps 24 to 25, Part 1 of the three-part plan (financial intelligence, AI infrastructure, command centre)
Master plan and standing decisions: `docs/ROADMAP_24_33.md`. Verification levels: **unit** (vitest), **pg** (real local PostgreSQL, `bash scripts/pg-test.sh`), **fixture** (browser against fake API data), **live DB** (read/apply via Supabase), **deployed** (Vercel preview), **external** (real third-party call), **scheduled** (observed cron run).

| # | Item | State | Level |
|---|---|---|---|
| 1 | Expense ledger (`/admin/finance` Expenses, API with audit history, CSV, monthly equivalents, renewals) | built, migration 017 applied | unit + fixture; **not exercised against the live DB with the service role** |
| 2 | Product costs with history snapshots (SKU row beats product row; unknown cost is never zero) | built | unit + fixture |
| 3 | Financial engine (revenue, refunds, COGS, fees, contribution, net operating only when costs complete, cash, inventory value counting only counted stock, planning scenarios) | built | unit (18+) |
| 4 | UTM attribution (5 UTM tags + creator ref, consent-gated, first-touch, tags carried in Stripe metadata, one row per order, refunds net, test excluded, events stored only in production) | built, migration 018 applied | unit + **pg (webhook, 8 parallel deliveries -> 1 row)** + fixture; `docs/ATTRIBUTION.md` |
| 5 | AI layer `src/lib/ai/*`: single `generate()`, verified Anthropic price table, high FX assumption, reserve-then-reconcile through the DB spend guard, retry only 429/5xx/connection, timeout keeps reservation, refund on rejection, fallback only to allowed models and never past a cap, JSON schema validation, untrusted-content wrapper, key from server env only | built | unit (mocked network) + **pg (real guard: 20 concurrent calls never pass the cap)** |
| 6 | Agent registry (`lib/agents/registry.ts`, 15 agents: 13 required + weekly insights + Ramadan), autonomy ceiling 2, prohibited actions, readiness states derived honestly (never "Operational" because a row exists) | built | unit |
| 7 | Spending controls (global/daily/per-agent/per-run/requests/provider caps, allowed models, emergency pause, agent stop), screen at `/admin/agents` | built; defaults all £0 and agents paused | pg + fixture |
| 8 | Durable queue `ai_jobs` (idempotent enqueue, one-winner claim, lease, backoff 5m/20m/80m cap 6h, dead jobs, stale-lease recovery, blocked jobs cancelled not retried, missed-run detection), cron now enqueues then processes | built | **pg (20 racing workers claim 5 jobs once each)**; **not yet run by a real scheduled call** |
| 9 | Approvals bound to the exact action (SHA-256, edit changes hash, revise, reject, batch for low/normal risk only, DB trigger enforces) | built | **pg** + fixture |
| 10 | First model workflow: weekly content plan from the real catalogue (real products only, no prices/hype/dashes, drafts become hashed approvals) | built | pg with a **mocked** provider. **BLOCKED**: no key, no budget approved, no real model call ever made |
| 11 | Cron security: closed without `CRON_SECRET` (503), 401 for any wrong credential, skips preview deployments | built | unit + **deployed** (preview answers 503 "Not configured"; `/api/admin/agents` answers 401 anonymously) |
| 12 | Weekly insights agent | code unchanged. **Live DB check:** every table and column its digest reads exists in the live database (read-only probe); 15 agents, none active, 0 schedules, 0 runs, 0 jobs. **Not run live**: needs you signed in to press Run now (or CRON_SECRET set in production) | live DB (schema only) |
| 13 | VAT monitor | unchanged; GOV.UK thresholds only partly corroborated (see `docs/VAT.md` note) | unit + search snippets |
| 14 | Grouped admin navigation (Overview, Orders, Finance, Growth, Agents, More) | built | fixture |

**Overlap with "Yaqeen Founder Briefing":** that task is not visible to this account's scheduled-task list, so I could not inspect it. The weekly insights email is once a week (dedupe key per ISO week) and goes only to the owner. If your Founder Briefing is daily, keep it for urgent items and treat the weekly insights as the review; if both are weekly, switch one off. Your call.

**Totals at this checkpoint:** vitest 508 pass (+126 pg tests skipped without a database); pg suite 131 pass; admin browser fixture 76/76.

**Blocked, honestly:** real model calls (provider approval + key), scheduled execution (CRON_SECRET + a production deployment), live run of the weekly agent, live-DB use of the new finance/attribution/agents routes with a signed-in admin, data-handling terms of the provider, 2026-27 VAT figures, physical stock count, legal identity and policies, Vercel Pro, live Stripe.

**Founder actions, in order:** (1) approve or change the AI plan in `docs/AI_PROVIDERS.md`; (2) set `CRON_SECRET` per `docs/CRON_SETUP.md` at go-live; (3) sign in, open `/admin/agents`, press Run now on Weekly insights and tell me what it says; (4) enter expenses and product costs in `/admin/finance` so profit becomes real; (5) confirm the 2026-27 VAT threshold on GOV.UK.


## Part 5b: Finalise Part 1, cost optimisation and operational AI (8 Dec 2026)
Checkpoint before: `0dd4402`. Verification levels: **unit** (vitest, 515 pass), **local Postgres** (tests/pg incl. content workflow with a mocked provider, backup round trip), **live schema** (read-only catalogue checks on the Supabase project), **deployed** (earlier: cron answers 401/503 unauthenticated). **No model call has ever been made; no money has been spent; nothing was bought.**
| Item | State |
|---|---|
| Cost principle saved (CLAUDE.md, `docs/COST_PRINCIPLE.md`) | Done |
| Provider verification (terms, prices, IDs, alternatives), `docs/AI_PROVIDERS.md` | Done at search-result level; full data-processing terms still to read by founder |
| Spending limits (£8/£1, Anthropic £4, Content £3/50p/20p, Haiku only) | **Applied live 8 Dec** by a transactional update with row-count assertions and an `audit_log` entry; all agents still paused (Content waits for the key) |
| Content workflow (7-day plan, 3 videos, 3 carousels, education) | Built, deterministic honesty rules, 9 unit + 5 pg tests. Live catalogue today: 14 live products with **no counted stock** (all `showcase`, none may be called available) and 3 coming soon |
| First real model run | **Blocked** on the founder's $5 credit and key (see `docs/AI_PROVIDERS.md`) |
| Value for money (per agent cost, approved outputs, cost per approved output; service register) | Built and tested; shown in `/admin/agents` |
| Infra cost assessment, hosting comparison, scheduler, backup | Written: `docs/INFRA_COSTS.md`, `docs/HOSTING.md`, `docs/CRON_SETUP.md`, `docs/BACKUP.md`; backup round trip verified locally; pg_cron SQL prepared not applied |
| Content production pipeline | Carousel renderer good for text-led slides; reel from existing footage judged not premium (documented) |
| Live Part 1 verification | **Behavioural, on the live database, in rolled-back transactions (8 Dec):** paused agent cannot spend; within caps allowed; per-run 20p cap, agent daily 50p cap, overall daily £1 cap and Anthropic provider cap each refuse the next penny with their own message; emergency pause and per-agent emergency stop refuse; a different paused agent is refused; approval with a wrong hash is refused, with the exact hash accepted, and a decided action or hash cannot be edited; a duplicate scheduled slot is refused. Afterwards: 0 usage rows, 0 jobs, 0 approvals, all agents paused, limits unchanged. **Still not verified:** a real model call, the Weekly Insights run through the app (needs the founder signed in), scheduled execution |
| Content library (migration 019, applied live) | Built: private bucket, rights and approval rules, upload API, `/admin/content-library`, agent reuse with code-level checks, 22 unit + 6 Postgres tests. Browser upload not yet exercised (needs signed-in founder). `docs/CONTENT_LIBRARY.md` |
| Security review | `docs/SECURITY_REVIEW.md`: **`is_admin()` moved to the `private` schema on 9 Dec 2026 (migration `020_private_is_admin`, applied live on the founder's approval)**; SQL identical to the tested file; 76 policies and 129 dependencies unchanged; anonymous, signed-in non-admin and founder boundaries re-verified in a rolled-back transaction; rollback rehearsed; advisors now show only the deferred leaked-password warning; deployed preview `/shop` renders the catalogue and admin API answers 401 without sign-in. Not verified: a real browser magic-link sign-in after the change. Leaked-password protection stays deferred |
| Public repository finding | The GitHub repo is **public**, so the weekly backup workflow (encrypted artifacts) was **deleted**; backups run from the founder's computer with a read-only role (`docs/BACKUP.md`). **9 Dec audit:** no credentials, customer or supplier data, backups or exports ever committed; 0 Actions runs/artifacts; nothing to rotate. Founder wants it private: exact steps and effects in `docs/SECURITY_REVIEW.md` section 3 (owner is a personal account, so Vercel Hobby should still deploy; watch the next deployment; only the founder can change visibility) |
| Hosting | Stay on Vercel; no Pro yet. Railway terms re-checked 9 Dec (`docs/RAILWAY_TRIAL.md`): Hobby $5 minimum, realistic $8 to $15, saving roughly £4 to £9 not a certain £10; trial **not run** (no Railway access from this session; needs the founder's account) |
| Anthropic activation (9 Dec) | **Still blocked:** `ANTHROPIC_API_KEY` is not in Vercel (checked 9 Dec). No model call has been made, so the first Content Agent run, cost record and Weekly Insights live run have **not** happened. Nothing was redeployed (no new commit or env change to deploy) |
| Backups (9 Dec) | MacBook steps, passphrase, two copies, row-count verification command (logic tested on a fake dump), and the storage/auth/private-archive answer added to `docs/BACKUP.md`; not yet run against the real project (needs the founder) |
