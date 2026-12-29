# Winter Collection activation checklist (one list; nothing opens until each line is ticked)
## A. To make the page public and open FREE registration
1. Trading status, correspondence address, ICO fee paid or exempt, retention (12 months agreed): then privacy notice approved in `data/legal.json`.
2. Approve deploying the branch (sizing, pre-order UI, purchasing plan). I then set the campaign public and `COLLECT_WINTER_WAITLIST=on` only on your word.
3. Decide whether the public page may show prices (tick "Show prices" in Winter Drop settings).
## B. To open PAID pre-orders (test mode first)
4. Supplier written confirmation: garment lengths per size (the dashboard holds your latest proposal as DRAFT: S134/166cm, M140/172, L146/178, XL152/184, XXL158/190 (29 Dec: +2 cm so the hem sits 6 cm above the ankle, was 8 cm); tick Confirmed per size once the supplier agrees), fabric composition, lead time, production capacity.
5. Apply migration 032 (reviewed above). Set per-variant pre-order limits in the dashboard.
6. Catalogue data fix (approve): rename Desert Taupe to Navy Blue, align variant titles to Black / Grey / Navy Blue, price XL and XXL like the others, set the product to live + purchasable + pre-order enabled ONLY at opening.
7. Final prices (introductory pre-order £49.99, planned general £59.99; the £44.99 tier is retired), confirmed delivery window, delivery charge, cancellation and refund wording approved and linked (returns page).
8. Stripe: test-mode full run reviewed by you; then live keys and webhook (separate approval). A Stripe test key on Production can never open checkout.
## C. Stock
9. Order the 13-garment plan only after the supplier confirms; mark units RECEIVED in the dashboard when they physically arrive (modelling samples never become sellable stock).

---
## Final activation list (28 Dec 2026): only what genuinely needs you

**Before public browsing:** nothing. `/winter-drop` is live and was checked in a real browser on desktop and mobile (colours, 4 photos per colour, zoom, sizes, size guide, Find my size).

**Before free registration (collecting email addresses):**
1. Trading status (sole trader or company) and the name on the privacy notice.
2. A correspondence address.
3. ICO data protection fee outcome (pay, or confirm exempt).
4. Approval of the privacy notice wording (`docs/WINTER_PRIVACY.md`). Then I set it approved in `data/legal.json` and switch `COLLECT_WINTER_WAITLIST` on in Vercel.
Sizing, supplier delivery dates and Stripe live are NOT required for this.

**Before paid pre-orders:**
1. Everything above, plus `COLLECT_CUSTOMER_DATA` on.
2. Supplier confirmation of each size row (the page labels them provisional until then), fabric composition, lead time and capacity per colour and size.
3. Final unit cost (to confirm £49.99 introductory and £59.99 planned general) and a confirmed delivery date.
4. Cancellation and refund wording approved.
5. Live Stripe keys and webhook (a test key can never open checkout on Production, by design), after I have run the test-mode journey on a preview.

**After launch (optional):** real product photography to replace concept images; measurements for chest and shoulder; Reviews import; Google Reviews.

### Update 28 Dec 2026 (founder answers)
- ICO fee: **exempt** (self-assessment done). Recorded in `data/legal.json` `entity.icoFeeStatus`.
- Entity: an individual trading as Yaqeen Collective, **not registered**. No company or registration number is used anywhere.
- Free registration no longer needs a postal address. Only your approval of `docs/PRIVACY_NOTICE_FOR_REVIEW.md` remains.
- Terms of sale and paid orders still need a correspondence address (distance-selling rules and Stripe verification).
