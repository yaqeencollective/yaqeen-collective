# Profitability, cash and inventory (26 Dec 2026)

## What can and cannot be reported today (live database)
Orders: 1 (a labelled TEST order, excluded). Expenses: 0. Product costs: 0. Supplier quotes: 0. Sales: £0. So **turnover, profit and cash cannot be reported yet and none is estimated.** The existing Finance screen already separates turnover from profit once costs and expenses exist (goods, delivery, card fees, packaging, commissions, refunds, expenses, VAT monitor).
## What to enter, in order (each takes minutes)
1. Landed cost per product as quotes arrive (`/admin/readiness`, "Supplier and costs").
2. Every real spend as an expense with category `sourcing`, `samples` or `packaging` (`/admin/finance`): **this is what the weekly executive report counts as budget committed.**
3. Hosting, Vercel Pro, domain and other running costs as recurring expenses, so break-even is real.
## Break-even (formula, computed once data exists)
Break-even orders per month = fixed monthly costs / average contribution per order, where contribution = price - landed cost - card fee - packaging - average delivery subsidy - commission. Today's known figures: Vercel Pro about £18 to £20 a month, Supabase and Resend free tiers, AI at most £8. Example only (assumes landed cost at the 60% ceilings): a £22.99 shemagh contributes about £11.50 after fee and 10% commission, so roughly 2 orders cover £25 of fixed costs; this example is not a forecast.
## Budget
£300 total (`data/commercial.json`, `docs/BUDGET_300.md`): djellabas 140, shemagh and kufi 90, gift-box components 40, kit samples 20, contingency 10. Committed: £0 (nothing ordered). The allocations are flexible once real quotes exist.
## Inventory rules (all in the code already)
Counted stock only is sellable; uncounted variants read as unavailable and are never advertised as purchasable; reservations hold stock during payment; low-stock thresholds and reorder logic exist in `/admin/inventory` and the operations agent. Never invent a count or a weight.
## Restock priorities (when counts exist)
1. Proven black and white shemaghs. 2. Premium Masri kufis. 3. Djellaba pilot after a sample. Reorder when sell-through suggests under 3 weeks of stock **and** the margin check passes; order small; keep lead time (supplier-stated, unconfirmed) in mind before Ramadan (about 8 Feb).
## Simple fulfilment checklist (per paid order)
1. Check the order in `/admin/orders` (flagged orders first). 2. Pick the counted items; confirm size and colour. 3. Pack (outer mailer weighed once for international). 4. Print or write the address from the order detail (audited view). 5. Post within 1 to 3 working days; record the postage cost paid (estimate vs actual is tracked) and the tracking number. 6. Mark shipped (sends the shipping email) and later delivered. 7. Refunds only from the order screen, then check the refund webhook marked it.
