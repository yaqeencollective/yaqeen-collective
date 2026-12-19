# VAT: position, monitor and what to do next

**This is not tax advice.** Claude is not an accountant. Everything below describes what the platform does and the published GOV.UK rules as of 6 Dec 2026 (https://www.gov.uk/register-for-vat, https://www.gov.uk/how-vat-works/vat-thresholds). Confirm decisions with an accountant or HMRC.

## The founder's decision (6 Dec 2026)

Yaqeen is **not VAT-registered** and will not register unless the turnover rules require it.

| Rule | How the platform follows it |
|---|---|
| Stripe Tax stays off | `STRIPE_AUTOMATIC_TAX` is unset. With it unset the checkout sends no tax fields at all (`src/lib/stripe-tax.ts`, tested) |
| No VAT charged separately | Checkout totals are the displayed GBP prices plus delivery, nothing else. Tested against a real Stripe test-mode session: the total was exactly price plus delivery |
| No wording that prices include VAT | Searched `src/`, `data/` and all pages: no "VAT-inclusive", "includes VAT" or similar claim existed. The one tax-adjacent line, "Delivery and taxes are calculated at checkout" in the bag, now reads "Delivery is calculated at checkout" |
| No VAT number, no VAT invoices | None is displayed or generated. Order emails and Stripe receipts show a total only. Do not add a VAT number anywhere until HMRC has issued one |
| Final GBP prices preserved | No price changed |
| Stripe Tax kept available | The code stays, dormant, so it can be activated without new engineering after registration and your approval |

### Does the internal "VAT-inclusive" behaviour need changing now?
**No.** `tax_behavior: "inclusive"` is sent only when `STRIPE_AUTOMATIC_TAX=on`, so today it is inactive and affects nothing. It is the right setting for the future: Stripe would carve VAT out of today's final prices and the customer's total would not change. The comments in `stripe-tax.ts` were rewritten so they no longer describe prices as "VAT-inclusive" today. Two things to decide at registration time, not now:
1. **Inclusive** (keep today's prices; VAT then comes out of your revenue, one sixth of each price at 20%), or **on top** (prices rise 20%; not offered by the code because it would also trip the order-amount check in `commit_checkout`). It is a pricing decision for you and your accountant.
2. Whether some items are zero-rated or exempt, which changes the tax code per product.

## What the monitor watches (`/admin/vat`, overview tile)

The two registration tests on GOV.UK:
1. **Historic:** at the end of any month, taxable turnover for the previous 12 months is **over** £90,000. Registration is due within 30 days of that month end and takes effect from the first day of the second month after.
2. **Forward-looking:** you expect taxable turnover in the **next 30 days alone** to go over £90,000. Registration is due by the end of that 30-day period.

Deregistration threshold: £88,000 (for later). Both thresholds rose on 1 April 2024. I found no announced change for 2026, but **Budgets change them, so every figure is editable** in the dashboard (nothing is hard-coded in components; the defaults live in `DEFAULT_VAT`, `src/lib/vat-monitor.ts`).

**Taxable turnover** = standard-rated plus zero-rated sales (delivery charges included), without VAT. Exempt and out-of-scope sales are excluded (the ledger has a treatment column for this).

### Early-warning levels
Default levels, all editable (up to 8): **£60,000 Watch, £75,000 Prepare, £85,000 Act soon, £90,000 At the threshold.** "Over" means strictly above the registration threshold, as the rule says, so exactly £90,000.00 is a warning, £90,000.01 is over. The status also turns "Over" if any recent month-end 12-month total is over, or if your 30-day estimate is over.

### The 30-day test
Only you can know it, so it is an input: an estimate in pounds, the date you made it, and what it is based on (for example a confirmed large wholesale order). The dashboard shows whether it is over, the date registration would be due by, and marks the estimate stale once it is older than the window. It is never guessed from sales history.

### Where each sale comes from, and how double counting is prevented
| Channel | Source | Notes |
|---|---|---|
| Website | `orders` | Paid, partially refunded or refunded, net of refunds. **Stripe test-mode orders (`cs_test_...`) are always excluded** so test runs cannot inflate turnover |
| Shopify (history) | `historical_orders` (filled by `scripts/shopify-import.mjs orders`) | Refunded, voided and cancelled orders are left out. Partly refunded or unknown-status orders are counted in full and reported, so turnover is never understated. Non-GBP orders are reported, not counted |
| TikTok Shop, wholesale, in person, other | `sales_ledger` (paste a CSV on the VAT page) | One line per sale or per day's total. Refunds and credit notes are negative lines with their own reference |

Safeguards:
- **One source per channel.** The ledger cannot hold a "website" row (a database check), so a website sale cannot be typed in on top of its order.
- Every row has a key `channel|reference` (case, spaces and a leading # ignored). Duplicates collapse to the highest-priority source (orders, then imported history, then the ledger) and are reported.
- The same reference **and** amount in two different channels is flagged for you to look at, never silently merged.
- Shopify sales dated after the website go-live date (a setting) are flagged as a possible overlap.
- Adding the same lines twice is harmless: existing channel and reference pairs are skipped.

### Ledger line format
```
date, channel, reference, amount, [treatment], [note]
2026-03-14, tiktok_shop, TT-2026-03-14, "1,234.50"
14/03/2026, in_person, market-14-mar, 312.00, standard, Brick Lane market
2026-03-15, wholesale, INV-77, -120.00, standard, credit note
```
Dates are YYYY-MM-DD or DD/MM/YYYY. Channels: `shopify`, `tiktok_shop`, `wholesale`, `in_person`, `other`. Amounts are pounds without VAT; put thousands-comma amounts in quotes (a spreadsheet paste with tabs works as is). Treatment is `standard` (default), `zero`, `exempt` or `outside`.

## What to do at each level (a suggestion, not advice)
| Level | Suggested action |
|---|---|
| Watch (£60k) | Keep the ledger current monthly. Tell your accountant the trend |
| Prepare (£75k) | Ask your accountant how and when to register, what the effective date would be, and the pricing choice above. Read about the Flat Rate Scheme and Making Tax Digital for VAT |
| Act soon (£85k) | Decide the pricing approach. Have the Stripe Tax Dashboard settings ready (head-office address, default tax code). Plan the registration date |
| At / over the threshold | Speak to your accountant or HMRC immediately. The deadline is 30 days from the month end |

## If and when you register (checklist, all your decisions)
1. HMRC registers the business and gives a VAT number (you apply; Claude does not).
2. In the dashboard, tick "HMRC has registered Yaqeen" (this only records the fact; it changes costing, below).
3. Stripe Dashboard: Tax settings (head-office address, default product tax code from your accountant) and the UK registration with the VAT number. **Test mode first.**
4. Decide inclusive vs on top (above). Update prices if on top.
5. Set `STRIPE_AUTOMATIC_TAX=on` in Preview with test keys, run a test checkout, and confirm a VAT line appears and the total is what you expect. Only then Production.
6. Show the VAT number and issue VAT invoices as the rules require. Update the policy pages (`docs/POLICY_AUDIT.md`).
7. Re-check `docs/COSTS.md` margins (revenue net of output VAT).

## VAT in product costs
While unregistered, VAT on supplier invoices and import VAT **cannot be reclaimed**, so it is a real cost. The Ramadan Launch purchasing screen now has **Supplier VAT per unit** and **Import VAT per unit** fields (migration 009). Landed cost, gross margin, contribution and the budget all include them, and the screen shows "includes £x VAT". Once the dashboard records that the business is registered, recoverable input VAT is left out of cost automatically. Existing items with no VAT entered cost exactly what they did before. Import duty was already a field and is unchanged.

## Limits and honest caveats
- **Verification level:** unit tests for the rules and maths (`tests/vat-monitor.test.ts`, 28 cases), real PostgreSQL for the ledger constraints and RLS (`tests/pg/vat.test.ts`, `tests/pg/security.test.ts`), local browser with fixtures for the screen (`npm run e2e -- admin`). **Not run against a live Supabase project or real orders.** No real sales have been fed through it.
- Orders have no refund dates, so a refund reduces the sale on the sale's date, not the refund's date. That slightly overstates turnover in the month of the sale and is the cautious direction.
- Dates use UTC calendar days, not the UK clock. Around midnight on the last day of a month a sale could fall on the neighbouring day.
- TikTok Shop and other marketplaces: whether turnover is the gross sale or net of marketplace fees depends on how the marketplace is treated for VAT. The ledger takes whatever amount you enter; ask your accountant which figure counts.
- The month-end table shows the last 13 month ends. The "last 12 months" figure uses today's date as the end, which is an earlier warning than HMRC's month-end test.
- Thresholds were checked 6 Dec 2026 and the setting records that date. Re-check at each Budget.


## Threshold verification note (8 Dec 2026)
GOV.UK pages were not directly readable from the build sandbox (host not allowlisted). A web search of GOV.UK results corroborated **£90,000 registration and £88,000 deregistration** (in force since 1 April 2024; the VAT Notice 700/1 supplement lists them for 2025 to 2026). GOV.UK shows the supplement was updated on 5 August 2026 for 1 April 2026 to 31 March 2027, **but the 2026-27 figures were not visible**. They are very likely unchanged, but this is **not confirmed**. Before relying on the alert levels, open https://www.gov.uk/register-for-vat and confirm, then set `verifiedOn` in `config.vat`. The monitor only warns; it registers nothing and never turns on Stripe Tax.
