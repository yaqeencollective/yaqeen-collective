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
3. Final prices: pre-order £44.99, registered early access £49.99, general £54.99, after you confirm the supplier cost.
4. Delivery: a confirmed estimated date (shown at checkout and in the confirmation email) and the dispatch promise.

## D. Product readiness (you confirm, I enter)
1. Supplier-confirmed size rows (the page labels sizes provisional until confirmed; paid pre-orders stay blocked for unconfirmed sizes).
2. Pre-order capacity per colour and size (units you can actually fulfil). The plan so far: 13 units, of which 3 are modelling samples that are never sold: Black 6, Grey 2, Navy Blue 2.
3. Fabric composition and care wording, only as the supplier confirms it.

## E. What I do on your "go" (about 30 minutes)
1. Enter capacity rows, mark the product `preorder_enabled`, live and purchasable; set the campaign to `preorder_open` with price, early-access price, general price, `redemptionEnabled`, `datesConfirmed` and the delivery date in Admin > Winter Drop.
2. Redeploy Production and check: the guard no longer blocks, the pre-order panel opens, prices come from the dashboard.
3. One real £44.99 order with your own card, then refund it from Stripe, and confirm: confirmation email, order in Admin, capacity used then released, no duplicates.
4. Then, and only then, send the pre-order launch email to people who registered (it needs your approval of the final text and audience).

## F. Already tested in the sandbox on the isolated staging database
Colour and size selection, pre-order pricing, capacity allocation and release, duplicate webhook, expiry, full and partial refund (real PostgreSQL with synthetic Stripe events), registration and confirmation email (staging). Stripe-hosted payment pages, real card success and failure, and live webhook delivery are tested in the sandbox run described in the master report.
