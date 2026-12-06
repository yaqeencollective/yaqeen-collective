# Stripe integration (Payments + Tax)

**Verification level:** the Checkout Session parameters in `src/app/api/checkout/route.ts` were created against a real Stripe **test-mode sandbox** on 6 Dec 2026 (via the official Stripe MCP server) and accepted: GBP total £28.94 for £24.99 + £3.95 delivery, hosted Checkout URL on `checkout.stripe.com`, `livemode: false`. Nothing was paid, no live key exists in the build environment, and the webhook has **not** been run against Stripe (no reachable URL yet: the preview is behind Vercel login). No live payments, orders or customer emails were made.

## Integration plan (Stripe implementation planner)
Hosted **Stripe Checkout** (Sessions, `mode: payment`) with a server-computed cart, a signature-verified webhook as the only writer of orders, and Stripe Tax as an optional layer. This is what the site already did; the review below lists the changes made.

## Review: what was already right
- Prices, availability and shipping are recomputed on the server; the browser sends only variant ids and quantities.
- Stock is held before the session is created and released if Stripe fails; `expires_at` (31 min) is shorter than the hold (45 min).
- Orders are created only by the verified webhook, idempotently (`claim_webhook_event`, `commit_checkout`); a failure answers 500 so Stripe retries.
- Orders are created only when `payment_status === "paid"`; async payment events are handled.
- Test keys only in preview; secrets never `NEXT_PUBLIC_`.

## Changes made in this review
| Change | Why |
|---|---|
| Removed `payment_method_types: ["card"]` | Stripe removes this Checkout parameter in API version 2026-09-30. Methods now come from the Dashboard (dynamic payment methods) |
| `adaptive_pricing: { enabled: false }` | Stripe turns Adaptive Pricing **on** by default; it can show buyers converted currencies. Prices here are server-computed GBP and the webhook checks the paid GBP total |
| `idempotencyKey: checkout-<hold ref>` | A retried request can never create a second session for one stock hold |
| Optional Stripe Tax behind `STRIPE_AUTOMATIC_TAX=on` (`src/lib/stripe-tax.ts`) | Off by default so nothing changes what a customer pays until the owner has set Tax up. Prices and delivery are marked `tax_behavior: inclusive`, so the total never changes and the webhook's paid-amount check stays valid |

## Observed in the sandbox (default Dashboard settings)
With no `payment_method_types`, Stripe offered: card, Klarna, Link, Revolut Pay, Amazon Pay. The owner decides which stay on in the Dashboard (Settings, Payment methods). **Keep delayed-settlement methods (Bacs Direct Debit, SEPA debit) off:** stock is held for 45 minutes and those settle in days.

With `automatic_tax` on, the session reports `status: requires_location_inputs` until the buyer enters an address, which is expected. The Tax settings in the sandbox are still "pending" (no head-office address) and there is no tax registration, so Stripe would currently collect no tax.

## Stripe Tax: owner decisions needed (not code)
1. **Is Yaqeen VAT-registered?** (UK threshold is on taxable turnover; ask your accountant or HMRC.) Stripe Tax only collects where a registration is added. If you are not registered, leave `STRIPE_AUTOMATIC_TAX` off.
2. In the Stripe Dashboard: Tax, Settings, set the **head-office address** and a **default product tax code** (apparel; ask your accountant which). Claude did not choose a tax code.
3. Add the **UK registration** (with your VAT number) under Tax, Registrations.
4. Then set `STRIPE_AUTOMATIC_TAX=on` in Vercel (test mode first), run a test checkout and confirm the VAT line appears and the total is unchanged.

Prices on the site are VAT-inclusive; that is what `tax_behavior: inclusive` encodes. If you would rather add VAT on top, that changes every displayed price and needs a separate decision.

## Webhook (still to do)
Endpoint `POST /api/stripe/webhook`, events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Needs a reachable URL (a preview with Vercel protection bypass or the production domain). Create it in test mode first; its signing secret (`whsec_...`) goes into Vercel as `STRIPE_WEBHOOK_SECRET` (never in git). Local alternative: `stripe listen --forward-to localhost:3100/api/stripe/webhook`.

## Keys
Restricted keys are enough for the MCP/test work. The site needs `STRIPE_SECRET_KEY` (server only) and, if used, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. Test keys (`sk_test_`, `pk_test_`) for Preview and Development; live keys only in Production, only at launch, and only with the owner's go-ahead. `npm run env:check` refuses a live key on a preview target.

## Dashboard checklist (test mode)
Branding (logo, colour), public business name, support email, receipts on/off (Stripe receipts vs our own email), payment methods as above, Radar defaults, shipping countries (UK only until international is approved).
