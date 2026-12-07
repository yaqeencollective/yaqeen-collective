# Policy and legal-copy audit

**This is a consistency and gap audit, not legal advice.** Claude is not a solicitor. Wherever consumer law, data protection or tax is involved, the wording below is flagged for the owner to confirm with a qualified adviser (for UK distance selling: Consumer Contracts Regulations 2013, Consumer Rights Act 2015; for data: UK GDPR and PECR; both are summarised by GOV.UK and the ICO, free). No legal guarantee has been written or invented.

All policy text lives in `data/site.json` (shipping, returns, FAQ) and is shown through `/pages/<slug>`. Delivery claims resolve from the dashboard's shipping settings (`/admin/settings`) through `{{tokens}}` (`src/lib/settings.ts`), so the site cannot promise a delivery time or overseas delivery that the owner has not entered and approved.

## What was changed in this audit

| Was | Problem | Now |
|---|---|---|
| FAQ "Do you ship internationally? Yes, we ship to the EU, the US and Canada, and Australia" | Contradicts the platform default (UK only, international off). The Stripe session is UK-only until enabled | `{{internationalAnswer}}`: "Not at the moment. We currently deliver within the United Kingdom only." until international is switched on with a price |
| FAQ "UK Standard delivery takes 2-5 business days" and shipping policy "UK Standard: 2-5 business days" | An unapproved delivery promise | `{{deliveryAnswer}}` / `{{ukDeliveryLine}}`: appears only when the owner enters a delivery estimate; otherwise the line is dropped |
| Shipping policy "International delivery times and prices are shown at checkout." | Untrue while international is off | `{{internationalLine}}` |
| Product page delivery row "UK standard: <2-5 business days>" | Same | Shows the estimate if set, otherwise the standard price |
| `site.shipping.markets` / `ukStandard` | Unused stale claims (EU/US/CA/AU, "Express") | Removed |
| Hero/free-delivery numbers | Were literals in places | Single source: dashboard settings (default from `data/site.json`) |

Tests: `tests/growth.test.ts` ("delivery copy follows the shipping settings"), plus the existing token tests.

## Needs the owner's decision (not changed by Claude)

| # | Text | Why it needs confirmation | Suggested action |
|---|---|---|---|
| P1 | "Orders are processed within 1-3 business days" and the product-page "Dispatched in 1-3 working days" | This is the owner's original Shopify claim. It is only a promise if the business can meet it | Confirm you can meet it, or edit `data/site.json → shipping.processing` |
| P2 | Returns: "within 14 days of receiving your order" | UK law gives consumers a statutory right to cancel distance contracts within 14 days **of receiving the goods**, and then up to a further 14 days to send them back. The wording is compatible with the first period but does not describe the second | Have it checked and reworded by an adviser |
| P3 | Returns: "item must be unused and unworn, in original packaging" | The statutory right allows a consumer to handle goods to inspect them as in a shop; a blanket "unworn" condition may be stricter than the law for non-faulty goods. Hygiene exceptions exist for some items | Adviser to confirm what you may refuse |
| P4 | "Customers are responsible for return shipping costs unless the item is faulty or incorrect" | Permitted for change-of-mind returns only if clearly stated before purchase (this page counts); faulty goods are different | Confirm; keep the statement visible at checkout |
| P5 | "Original shipping fees are non-refundable" | UK rules generally require the **standard delivery cost** to be refunded when a consumer cancels within the cancellation period | **Most important to check.** Likely needs rewording |
| P6 | "Refund within 5-10 business days" | The legal maximum for a refund after cancellation is 14 days from the date you receive the goods back or proof of postage | Confirm the period you will honour |
| P7 | "Yaqeen Collective is not responsible for delays caused by courier services" and "if your order has not arrived within the estimated timeframe" | The seller remains responsible for goods until they are delivered to the customer. A blanket disclaimer may be unenforceable. Also refers to an "estimated timeframe" that may not be published | Adviser to reword; remove "estimated" if no estimate is shown |
| P8 | "Items marked as final sale" non-returnable | There is no statutory "final sale" exception for ordinary goods | Remove or have it checked |
| P9 | Contact page hours "Monday to Friday 9am-6pm" and "24-48 hours" reply | Operational promise | Confirm you will meet it |
| P10 | International shipping text | Platform default is UK only; the original Shopify store served EU/US/CA/AU | Decide whether to launch with UK only (recommended; simpler VAT/duties) |
| P11 | "Free UK delivery on orders of £50 or more" and "UK standard £3.95" | **Provisional placeholders** | Confirm your real carrier cost, set in `/admin/settings`, tick approved |

## Missing pages (blocking for accepting orders)

| Page | Status | Must cover (non-exhaustive; adviser to finalise) |
|---|---|---|
| **Privacy policy** | **Not on the new site.** Shopify's existed | Who you are (business name, address, contact), what you collect (orders, email, address, contact messages, waiting list, optional analytics), lawful basis for each, retention, processors (Supabase, Vercel, Stripe, the email provider, couriers), international transfers, user rights and how to exercise them, ICO complaint route, cookies/analytics if enabled |
| **Terms of sale / terms and conditions** | **Not on the new site** | Price and VAT, order acceptance, payment, delivery, cancellation rights, returns, faulty goods, liability, governing law, personalised gift items and made-to-order exceptions, contact details |
| Cookie / consent notice | Analytics are off by default and consent-gated; no cookies are set by the storefront beyond essential storage | Required only if analytics or marketing tags are enabled |
| Business information (legal entity, registered address, company number, VAT number if registered) | **Not on the site** | Online sellers are expected to identify themselves |

How to add: create `privacy` and `terms` entries in the `pages` object of `src/app/pages/[slug]/page.tsx` (same structure as `returns`), link them from the footer (`src/app/layout.tsx` (the footer columns, `FooterCol`)) and from the bag/cart ("By ordering you agree to the Terms"), and add them to `data/redirects.json` if old Shopify paths (`/policies/privacy-policy`, `/policies/terms-of-service`) exist. **Wait for the owner's approved text; do not draft legal content.**

## Rules kept

- No invented guarantees, delivery promises, certifications or "secure" claims. Payment claims are conditional on Stripe being live (`SiteFlagsProvider`).
- No fixed delivery date or "arrives by" claim anywhere; no urgency or scarcity copy; the 10% welcome incentive is off and can only appear when `enabled && approved` and the issuance prerequisites exist.
- Policy numbers (£50, £3.95) are never literals in components or copy.


## VAT status (6 Dec 2026)
Yaqeen is not VAT-registered. The site makes no VAT claim (no "VAT-inclusive", no VAT number, no VAT invoice); the bag line now says only that delivery is calculated at checkout. When the policies and terms of sale are written, say nothing about VAT until registration, then add the VAT number and invoice wording as the rules require. Business information should not list a VAT number until HMRC has issued one. See `docs/VAT.md`.
