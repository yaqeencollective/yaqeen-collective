# Founder status: actions, completed work, limitations (updated 30 Dec 2026)

## Founder actions (only you can do these)
1. **Test admin screens** (I cannot log in): Admin > Community (queue, link builder, QR downloads, giveaway drafts), Admin > Finance > Product costs.
2. **Enter product costs** for every product you sell. The promotion engine refuses any offer while a cost is unknown (it never guesses).
3. **Giveaway prizes:** confirm stock and cost for the January shemagh; choose the Eid prize (gift box, or shemagh and kufi bundle) once costs are known; approve each giveaway in Admin before it opens.
4. **Religious content:** check the references on the WhatsApp plan (`data/whatsapp-plan.json`); anything unverifiable stays unapproved.
5. **Real data:** WhatsApp follower count (self-reported), Instagram handle check, business address choice (Kensal Rise Post Office is in use).
6. **Switches that need your approval:** `futureFeaturesPublic` (publishes Ramadan/gifting pages), referral programme (`config.referrals`: enabled AND approved), journeys (`config.journeys`: off / propose / auto), any discount, any bulk email.
7. **Photography:** Winter product marketing stays on hold until authentic photography exists.

## Completed (verified level in brackets)
- Refined Heritage design language and tokens (`docs/BRAND_HERITAGE.md`): community, WhatsApp, link-in-bio, ivory trust band on the homepage [production, rendered 390/820/1440].
- Giveaway and reminder artwork, five directions; defects fixed [local render].
- Eleven distinct share-preview images wired in (home, shop, community, WhatsApp, links, giveaway, Winter, Ramadan, Partnerships; Eid and gifting ready) [local render; platform caches cannot be inspected].
- Ivory email theme for heroless marketing mail; dark kept for photographic and transactional mail [unit + local render].
- Promotion engine safeguards: `src/lib/promotions.ts`, admin check `POST /api/admin/promotions` against recorded costs [unit].
- Customer referral rules and tables (migration 036 applied to staging and production, empty, inactive) [unit].
- Journeys scheduler (welcome, post-purchase, win-back), off by default, proposals only [unit].
- Partner commission terms on contribution margin, payable after the refund window [unit].
- Commercial view `GET /api/admin/commercial` [typecheck only; needs your login to view].

## Limitations (not done or not verifiable)
- No journey sends anything yet: no worker is wired to `dueSteps`; proposals UI not built.
- No UI yet for referrals, promotions test or the commercial view (APIs exist).
- Referral codes are not yet shown to customers or redeemed at checkout.
- Ramadan page remains hidden by the launch flag; Eid and gifting pages not rebuilt.
- Checkout, payments and stock code were not changed in this phase; production pages were inspected visually, a live checkout was not re-run.
