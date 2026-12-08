# Marketing attribution: rules and limits

What it answers: which channels, campaigns and creators lead to paid orders. What it cannot answer: exact causation. It is a guide, not a ledger.

## Rules (also in `src/lib/attribution.ts`)
1. **Revenue comes only from Stripe-written orders** (paid, non-test, net of refunds). Browser events supply visits and funnel steps only. The browser cannot send a `purchase` or `refund` event (the server rejects them), so a sale cannot be double-counted or forged.
2. **Consent first.** Tags are stored only when `NEXT_PUBLIC_ANALYTICS=on` and the visitor accepted analytics (`yaqeen-consent`). Without consent nothing is stored or sent at checkout, so the order is reported as **Unattributed**. It is never guessed.
3. **Tags captured:** `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, and `?ref=<creator code>`. Each is lower-cased and kept only if it is a short label (letters, digits, space, `. _ + -`, up to 80). Anything containing `@`, a URL, quotes or markup is dropped, so personal data cannot arrive through a link.
4. **First touch for the visit.** The first tagged landing in a browser session is kept for that session (`sessionStorage`).
5. **Checkout carries the tags** into the Stripe Checkout Session metadata (validated again on the server). The signature-verified webhook writes **one** `attribution_touches` row per order (unique on the order), so a retried or repeated webhook cannot add a second.
6. **Creator referral wins the channel.** A code naming an agreed or active creator sets the channel to `Creator <code>`; UTM tags are kept too. An unapproved or unknown code is ignored.
7. **Refunds** reduce the order's net revenue in its channel. Test orders (`cs_test_…`) and unpaid orders are excluded.
8. **Previews and local builds never record events** (events are stored only when `VERCEL_ENV=production`, or `ANALYTICS_ALLOW_NON_PRODUCTION=1`), so test traffic cannot contaminate real figures.
9. **Privacy.** Events hold a random first-party id, path, referrer hostname and campaign tags. No email, name, IP address or fingerprint. The admin API returns aggregates only.

## Reading the numbers
- *Visits* count recorded sessions (people who accepted analytics). *Conversion* = attributed orders ÷ recorded visits for that channel. Visitors who declined are in neither number.
- *Unattributed* orders are real sales with an unknown source (declined, untagged, or a different device).
- *Cost per order* is blended: all marketing, advertising, gifting and creator commission in the period ÷ all paid orders. Spend is not tied to a single campaign yet; that needs a campaign tag on expenses (a Part 2 refinement).

## For future agents
`attribution_touches` (order, source, medium, campaign, content, term, creator) joined to `orders` and `analytics_events` is the shared record of what generates sales; agents read the aggregate report, not raw rows.

## Verification level
Unit tests (`tests/finance.test.ts`), real PostgreSQL webhook tests (one row per order under 8 parallel deliveries, no row without tags, creator priority), admin browser fixtures. Not yet observed on the deployed site with analytics switched on.
