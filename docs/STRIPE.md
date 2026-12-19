# Stripe integration (Payments + Tax)

**Verification level (6 Dec 2026):**
- **Real Stripe test-mode sandbox** (official Stripe MCP server): the Checkout Session parameters in `src/app/api/checkout/route.ts` were created and accepted, including the payment-method allowlist, `branding_settings` and `adaptive_pricing: { enabled: false }`. The session reported exactly `card`, `link`, `revolut_pay`, GBP, `livemode: false`, and a total equal to price plus delivery (no tax line).
- **Local HTTP server:** the pinned SDK (`stripe` 23.2.0, API `2026-11-18.endive`) sends the expected wire format (no removed `payment_method_types`, branding and allowlist present).
- **NOT verified:** how Stripe's hosted page looks (the build sandbox blocks `checkout.stripe.com`, so the page was never rendered, and the logo has never been fetched by Stripe); Google Pay and Apple Pay on a real device; the webhook (no reachable URL yet: the preview is behind Vercel login); anything live. No live key exists in the build environment, nothing was paid, no live orders or customer emails were made.

## Integration plan (Stripe implementation planner)
Hosted **Stripe Checkout** (Sessions, `mode: payment`) with a server-computed cart, a signature-verified webhook as the only writer of orders, and Stripe Tax as an optional layer that is **dormant** because Yaqeen is not VAT-registered (`docs/VAT.md`).

## Review: what was already right
- Prices, availability and shipping are recomputed on the server; the browser sends only variant ids and quantities.
- Stock is held before the session is created and released if Stripe fails; `expires_at` (31 min) is shorter than the hold (45 min).
- Orders are created only by the verified webhook, idempotently (`claim_webhook_event`, `commit_checkout`); a failure answers 500 so Stripe retries.
- Orders are created only when `payment_status === "paid"`; async payment events are handled.
- Test keys only in preview; secrets never `NEXT_PUBLIC_`.

## Changes made
| Change | Why |
|---|---|
| `payment_method_types` removed, replaced by `allowed_payment_method_types: ["card","link","revolut_pay"]` (`src/lib/payment-methods.ts`) | Stripe removed `payment_method_types` in API 2026-09-30. The allowlist narrows whatever the Dashboard offers, so a Dashboard toggle can never add a method the code does not allow |
| Fail-closed check after create: if Stripe returns any method outside the allowlist, the session is expired, the stock hold released and the buyer gets a friendly 502 | Defence in depth if the allowlist were ever ignored |
| `branding_settings` (`src/lib/checkout-branding.ts`) | Black page, white button, pill corners, Inter, display name "Yaqeen Collective", the genuine mark as logo (see Branding) |
| `adaptive_pricing: { enabled: false }` | Stripe turns Adaptive Pricing **on** by default; it can show buyers converted currencies. Prices are server-computed GBP and the webhook checks the paid GBP total |
| `idempotencyKey: checkout-<hold ref>` | A retried request can never create a second session for one stock hold |
| `stripe` 17.7.0 to 23.2.0 | The old SDK had no `allowed_payment_method_types` or `branding_settings`. The only type break was the promotion-code shape in `lib/welcome-code.ts` (`promotion: { type: "coupon", coupon }`) |
| Stripe Tax stays behind `STRIPE_AUTOMATIC_TAX=on` (unset) | Not VAT-registered: nothing tax-related is sent. Details and the registration checklist in `docs/VAT.md` |

## Payment methods
Founder decision: debit and credit cards, Apple Pay, Google Pay, Stripe Link and Revolut Pay on; Bacs, SEPA debit and Klarna off; Amazon Pay off; Adaptive Pricing off; everything in GBP.

| Method | In the allowlist | Confirms | Fee (UK, 6 Dec 2026 search snapshot) | Fit with the 45-minute stock hold |
|---|---|---|---|---|
| Cards (Visa, Mastercard, Amex; debit and credit) | yes (`card`) | at payment | 1.5% + 20p standard UK cards; EU 2.5% + 20p; +2% if conversion needed | yes |
| Apple Pay, Google Pay | yes, they are shown on top of `card` (no separate type) | at payment | same as cards | yes |
| Stripe Link | yes (`link`) | at payment | no separate UK fee found; treat as the card rate and confirm on the live pricing page | yes |
| Revolut Pay | yes (`revolut_pay`) | at payment (instant, customer-initiated wallet) | 1.5% + 20p; +2% if currency conversion is needed (not here: GBP only) | yes |
| Klarna | **no** (`OFF_BY_DECISION`) | instant | 4.99% + 35p, much dearer, and pay-later is a policy and returns decision | would work, but off by decision |
| Amazon Pay | **no** (`OFF_BY_DECISION`) | instant | not confirmed | off: no compelling commercial reason found |
| Bacs Direct Debit, SEPA debit and the other delayed methods | **no** (`DELAYED_SETTLEMENT`) | days later | n/a | **incompatible**: stock is held 45 minutes, those settle in days |

Notes:
- The fees are from a web search of Stripe's pages, not a read of your own contract. Check the live pricing page and your Stripe account's pricing before relying on them (`docs/COSTS.md`).
- **Google Pay showed as unavailable in the sandbox.** Google Pay depends on the buyer's browser and wallet, on the domain (the preview is behind login) and on the Stripe account. It must be checked on a real Android device against a deployed test-mode preview before launch. Apple Pay has the same device requirement (Safari on an Apple device with a card in Wallet; the production domain must be registered in the Dashboard). Chromium emulation proves neither.
- **The Dashboard's default payment-method configuration is read-only to the key available here**, and in the sandbox it still shows Klarna and Amazon Pay switched on. The in-code allowlist already stops them reaching the buyer, but **please switch them off in the Dashboard too** (Settings, Payment methods: turn off Klarna, Amazon Pay, Bacs Direct Debit, SEPA Direct Debit and any other you do not want), so the two never disagree. Revolut Pay and Link are on by default; check them.
- Adding a method later means: add it to `CHECKOUT_PAYMENT_METHODS`, confirm it confirms at payment time (not days later), update this table and the tests in `tests/payment-methods.test.ts`.

## Branding
`branding_settings` sent with every session:

| Setting | Value | Why |
|---|---|---|
| `display_name` | Yaqeen Collective | brand name |
| `background_color` | `#000000` | the site's pure black |
| `button_color` | `#ffffff` | one primary action: white pill (the site's `btn()`) |
| `border_style` | `pill` | matches the site's pill controls |
| `font_family` | `inter` | the site's font |
| `logo` | `STRIPE_CHECKOUT_LOGO_URL`, if set | the genuine mark, white on transparent (`public/brand/checkout-mark.png`, 512 px, made from the alpha of the genuine mark) |

- **Logo URL:** Stripe fetches it when it renders the page and does **not** validate it when the session is created, so a wrong URL shows no logo and no error. It must be a public `https` address. Today the site is behind Vercel login on preview, so Stripe cannot fetch the logo from there. Options: (a) after the domain cutover set `STRIPE_CHECKOUT_LOGO_URL=https://yaqeencollective.com/brand/checkout-mark.png`; (b) before then, upload `checkout-mark.png` to the public `site-media` Supabase Storage bucket and use that URL; (c) upload it in Dashboard, Settings, Branding (this affects receipts and other Stripe pages too). If unset, the Checkout shows the display name only.
- **Gold:** the Stripe settings offer only a background and a button colour. Gold on a button would be a fill, which the design rules forbid (gold is a whisper: focus ring, selection, free-delivery line, the added tick), and Checkout has no quiet slot for it. So Checkout is black and white only, with the white mark. If you want a gold accent in Checkout, say where and we can reconsider.
- **Not verified visually:** colours, logo and layout have not been seen on the hosted page from here. Check a test-mode checkout on a deployed preview and tell us what you see.

## Observed in the sandbox
`automatic_tax` on reports `status: requires_location_inputs` until the buyer enters an address, which is expected; Tax settings in the sandbox are still "pending" (no head-office address) and there is no tax registration. It is off, so none of this applies today.

## Stripe Tax: dormant, for later
Yaqeen is not VAT-registered (decision 6 Dec 2026): `STRIPE_AUTOMATIC_TAX` stays unset, no VAT is charged, no VAT number or VAT invoice is shown. The integration (`src/lib/stripe-tax.ts`) is kept so it can be turned on after registration and your approval. The step-by-step checklist, the inclusive-versus-on-top decision and the turnover monitor are in `docs/VAT.md`. Do not set `STRIPE_AUTOMATIC_TAX` without that.

## Webhook (registered and verified end to end, 6 Dec 2026, test mode)
Endpoint `POST /api/stripe/webhook` on the Preview deployment (sandbox endpoint `we_1UjnnUHVbnK0DpH7`). Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. The signing secret is stored as a sensitive Preview variable. The endpoint URL carries Vercel's automation-bypass token so Stripe can reach it through Deployment Protection without opening admin pages; the token is a secret (never print or commit it) and the admin API stays protected by its own bearer-token check.

**Verified through the deployed site** (hosted Checkout, official test cards only): a declined card (`card_declined` recorded), a paid 4242 payment, a genuine Stripe webhook delivered and processed on the first attempt (`webhook_events` status `processed`, attempts 1), order #1001 written by the webhook only, stock 5 to 4 through `commit_checkout`, hold `completed`, order visible through the admin API (200; no token 401; bad token 401), the cancel link returning to `/cart` with the hold kept, over-quantity refused (409) with no count disclosed, coming-soon products refused (400), gift boxes refused (409), server re-pricing proven (browser showed GBP 1.00, Stripe charged GBP 1.50 plus GBP 3.95 shipping), no tax line, GBP only, methods card, Link and Revolut Pay. **Duplicate protection** proven at database level on the live project: replaying the real event id returns `duplicate`; a second `commit_checkout` for the same session returns `idempotent`, creating no order and moving no stock (Stripe's API cannot replay events, so this part is a database-level proof, not a Stripe redelivery).

## Keys
Restricted keys are enough for the MCP/test work. The site needs `STRIPE_SECRET_KEY` (server only) and, if used, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. Test keys (`sk_test_`, `pk_test_`) for Preview and Development; live keys only in Production, only at launch, and only with the owner's go-ahead. `npm run env:check` refuses a live key on a preview target.

## Dashboard checklist (test mode)
1. Payment methods: switch off Klarna, Amazon Pay, Bacs, SEPA and any other not in the table above; keep cards, Link, Revolut Pay; confirm Apple Pay and Google Pay are enabled and register the domain for Apple Pay.
2. Branding: public business name, support email, optionally the logo (see Branding). Receipts: Stripe receipts or our own email, your choice (receipts show a total only, no VAT line).
3. Adaptive Pricing off (the code also sets it per session). Radar defaults. Shipping countries: UK only until international is approved.
4. Do **not** add a tax registration or turn on Stripe Tax.
