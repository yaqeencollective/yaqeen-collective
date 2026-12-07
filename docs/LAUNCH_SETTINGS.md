# Launch settings and policy review (7 Dec 2026)

Provisional until you approve them in `/admin/settings` (`approved` stays false). One source: `data/site.json` shipping, overridden by the dashboard `config.shipping`.

## Settings now in place (provisional)
| Setting | Value | Where |
|---|---|---|
| Delivery | UK only; international off | `config.shipping` |
| UK standard delivery | £3.95 | `site.json` |
| Free UK delivery | orders of **£50 or more** (was £60 placeholder) | `site.json`; copy says "of £50 or more" to match the code (the code treats exactly £50 as free) |
| Dispatch | 1 to 3 working days | policy and FAQ text |
| Currency | GBP only | checkout |
| VAT | none charged, not registered, tax code dormant | `docs/VAT.md` |
| Automatic introductory discount | none; the 10% incentive stays off | `config.newsletter.incentive` |
| Winter, gift boxes, upcoming essentials | not purchasable; gift boxes also need `purchasingEnabled` | `lib/availability.ts`, `/api/checkout` (409) |
| Uncounted stock | not purchasable until counted | new in this checkpoint |

## Review of the policy text (not changed: needs your approval)
Checked against the Consumer Contracts Regulations 2013 and the Consumer Rights Act 2015. These are consistency and compliance observations, not legal advice; have the final text checked by someone qualified.

| # | Current text | Issue | Suggested direction |
|---|---|---|---|
| 1 | Returns: "Original shipping fees are non-refundable." | On a cancellation within the 14-day period the standard delivery charge must be refunded. | Say the standard delivery charge is refunded when you cancel; only extra costs of a more expensive delivery chosen are kept |
| 2 | Returns: item "must be unused and unworn" | Customers may handle goods as they would in a shop; only loss in value from careless handling may be deducted. | "Please take reasonable care of the item" |
| 3 | Returns: "Items marked as final sale" non-returnable | The cancellation right cannot be removed for ordinary goods. Exceptions are narrow (made to your specification or personalised; sealed hygiene goods once unsealed). | Remove, or limit to genuinely personalised items |
| 4 | Refunds "5 to 10 business days" | The legal limit is 14 days from receiving the goods back (or proof of return). | "Within 14 days of receiving your return" |
| 5 | Returns: 14 days "of receiving your order" | Correct start (delivery). Missing: you then have a further 14 days to send it back, and how to cancel. | Add both |
| 6 | Shipping: "not responsible for delays caused by courier" | Goods stay at the seller's risk until delivered; delivery is due within 30 days unless agreed. | Remove the disclaimer |
| 7 | Returns: buyer pays return postage unless faulty | Allowed if told before the order (it is stated) | Keep; also say faulty or wrongly sent goods are refunded including postage |
| 8 | Faulty goods | Statutory rights (30-day right to reject etc.) not mentioned | Add one line that these rights are not affected |
| 9 | No privacy policy, no terms of sale, no business identity page | Required for online selling (UK GDPR notice; trader name and address) | **Needs your approved text and legal entity details.** Privacy must name Supabase, Vercel, Stripe and Resend as processors, not Shopify. Not drafted |
| 10 | FAQ and policy dispatch wording | Consistent (1 to 3 working days) | None |
| 11 | Shopify's old policy said free over £40 and £50 | Superseded; the site uses one figure | None |

## Still yours to decide
Final shipping price and courier, the returns text above, business identity details, privacy and terms text, and clicking Approve in `/admin/settings`.
