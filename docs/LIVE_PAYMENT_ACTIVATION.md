# Live payment and paid pre-order activation: one checklist (28 Dec 2026)
Nothing here is switched on. Live payments need your explicit "go". A Stripe TEST key on Production can never open checkout (built-in guard), so the order below is safe.

## A. Stripe account verification (you, in Stripe; not website work)
1. Activate the account for live payments: business type (individual or sole trader, matching your real circumstances), your legal name and date of birth, identity document if asked, a correspondence address, a UK bank account for payouts, two-step sign-in on.
2. Public details: statement descriptor (for example YAQEEN COLLECTIVE), support email support@yaqeencollective.com, website, short product description (Islamic clothing and gifts).
3. Payment methods (Settings, Payment methods): cards, Apple Pay, Google Pay, Link, Revolut Pay as the site requests. Apple Pay needs the domain yaqeencollective.com verified in Stripe.
4. Branding (logo, black and gold) for the Checkout page.

## B. Live keys and webhook (you paste, in Vercel; I never see them)
1. Stripe (live mode) > Developers > API keys: a secret key `sk_live_…`, or a restricted key with write access to Checkout Sessions and read access to PaymentIntents and Charges. Vercel > Environment Variables: set `STRIPE_SECRET_KEY` to it, Sensitive, **Production only**. Do not change Preview.
2. Stripe (live) > Developers > Webhooks > Add endpoint `https://yaqeencollective.com/api/stripe/webhook`, events: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`. Copy its signing secret `whsec_…` into `STRIPE_WEBHOOK_SECRET`, Sensitive, Production only. (Each one goes in its own variable; the sandbox run found the two swapped.)
3. Vercel: add `COLLECT_CUSTOMER_DATA` = `on` for Production (this opens the bag and checkout). The mailing list and restock forms use a separate switch and stay as they are.

## C. Business and legal (you decide, I implement)
1. Correspondence address (needed for the terms of sale and Stripe). A PO box or mail-forwarding address is fine.
2. Approve the Terms of sale and the cancellation and refund wording. I then add the address to `data/legal.json`; the terms page appears automatically.
3. Prices (set 29 Dec 2026 on Production, hidden until opening): introductory pre-order £49.99, planned general price £59.99; the £44.99 and separate early-access tiers are retired. Confirm the supplier cost covers this.
4. Delivery: a confirmed estimated date (shown at checkout and in the confirmation email) and the dispatch promise.

## D. Product readiness (you confirm, I enter)
1. Supplier-confirmed size rows (the page labels sizes provisional until confirmed; paid pre-orders stay blocked for unconfirmed sizes).
2. Pre-order capacity per colour and size (units you can actually fulfil). The plan so far: 13 units, of which 3 are modelling samples that are never sold: Black 6, Grey 2, Navy Blue 2.
3. Fabric composition and care wording, only as the supplier confirms it.

## E. What I do on your "go" (about 30 minutes)
1. Enter capacity rows, mark the product `preorder_enabled`, live and purchasable; set the campaign to `preorder_open` with `showPrices` on (prices already stored), `redemptionEnabled`, `datesConfirmed` and the delivery date in Admin > Winter Drop.
2. Redeploy Production and check: the guard no longer blocks, the pre-order panel opens, prices come from the dashboard.
3. One real £44.99 order with your own card, then refund it from Stripe, and confirm: confirmation email, order in Admin, capacity used then released, no duplicates.
4. Then, and only then, send the pre-order launch email to people who registered (it needs your approval of the final text and audience).

## F. Already tested in the sandbox on the isolated staging database
Colour and size selection, pre-order pricing, capacity allocation and release, duplicate webhook, expiry, full and partial refund (real PostgreSQL with synthetic Stripe events), registration and confirmation email (staging). Stripe-hosted payment pages, real card success and failure, and live webhook delivery are tested in the sandbox run described in the master report.

## G. General (in-stock) products: what is actually missing (29 Dec 2026)
Production has 14 live, purchasable products and 48 variants, but **0 variants have a counted stock quantity**, so none can be bought: by design an uncounted variant is never sold, and I will not invent quantities. To sell ordinary products: Admin > Stock count, enter the units you physically hold for each variant. Anything you do not count stays unavailable. Add product weights at the same time if you want accurate international shipping. Then, with the live keys in section B, the shop sells counted products immediately; no code change is needed.


## Status 29 Dec 2026 (evening)
- Live Stripe account acct_1UjmsFHDXWoHiIfM: charges and payouts enabled, no requirements due, descriptor YAQEEN COLLECTIVE, individual/GBP. Live webhook we_1UrjxmHDXWoHiIfM enabled with the 5 events; its signing secret is already in Vercel Production (Sensitive).
- STILL BLOCKING: Vercel `STRIPE_SECRET_KEY` for Production is still the shared sandbox key. The live secret/restricted key cannot be created or read through the Stripe connector; the founder must create it in the Stripe dashboard and paste it in Vercel, Production only (keep the Preview branch variable on the sandbox key). Then set `COLLECT_CUSTOMER_DATA=on` for Production and redeploy.
- Djellaba: 15 variants given placeholder pre-order capacity 2 each (founder instruction); not counted stock; pre-orders stay disabled.
- Business address set to Kensal Rise Post Office, 87 Chamberlayne Road, London NW10 3ND (founder instruction); confirm it is a genuine mail-receiving arrangement. Terms, returns and shipping pages become public with this commit.


## Winter pricing and registration reward (29 Dec 2026)
- Pre-order 54.99, standard 64.99 (single source: `config.campaigns` winter-drop and the variant prices). Free registration earns a personal single-use 5.00 code (migration 034, `waitlist_entries.discount_code`), redeemable only against the standard price, one unit, never with pre-order pricing, early-access links or Stripe promotion codes. Switch off, or change the value, in Admin > Winter Drop (registration reward). Redemption is marked by the Stripe webhook; expired checkouts free the code.
- The djellaba product page redirects to /winter-drop while pre-orders are on, so the price cannot differ between pages.
- Existing registrations received codes at migration time; nothing was emailed (only 1 registration existed, unsubscribed).
