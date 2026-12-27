# Sourcing comparison and research (26 Dec 2026)

Only facts the founder supplied or that were read from a published page are recorded; everything else is blank, not estimated. **No supplier has given a written quote and nothing is ordered.** The database `suppliers` table holds 5 records; the founder-named suppliers below are NOT yet in it (the founder declined that write, so this document is the record). Budget: £300 (`docs/BUDGET_300.md`). Margin ceilings come from the live retail prices at a 60% margin after card fees.

| Category | Retail now | Max landed cost (60% margin) | Existing supplier discussions (founder) | Other known options | Unknowns that decide it |
|---|---|---|---|---|---|
| Moroccan heavyweight hooded djellaba | 54.99 to 59.99 (Winter Drop plan: 44.99 early, 54.99 standard) | about £21 to £23 at 54.99 to 59.99; about £16 at the 44.99 early price | Wholesale Thobes (WhatsApp, number held by the founder), Zinxsouk (Birmingham), MenThobes, Al Khayat, Raheb, Jabador | Infinity Leather on Faire (about £100 minimum, unverified); a Casablanca couture house read on 19 Dec is a poor fit (silk and crepe, no heavyweight) | Written quote, fabric weight and lining, MOQ, sizes, sample cost, lead time before Ramadan |
| Premium shemaghs (black and white proven) | 20.99 to 24.99 | about £7.89 to £9.43 | The founder's existing supplier (name not in the repo: please tell me) | Womanscarf.com: polyester, MOQ 10, about US$8 list: not a match for cotton | Reorder price, MOQ, lead time |
| Masri banded kufi (premium) | 14.99 | about £5.57 | Existing supplier (as above) | none researched | Reorder price, colours |
| Gift-box components | box price not set | n/a | Packaging: Custom Box Point (£152 for 10, £289 for 25: rejected), BoxesGen (MOQ 100), Xiamen Usmile (about £100 sample, on hold), Plus Printers and LD Packaging (need dimensions) | Darussalam UK trade: £200 or 10 items minimum, 25 to 35% off its titles (does not fit £40) | Component dimensions first; custom packaging only after |
| Turkish prayer mat | 24.99 | about £9.43 | OBRNHOMEN: US$5 per chenille mat quoted EXCLUDING landed cost; Royal Sejadah named | Darussalam UK trade, The Islamic Establishment (Leicester wholesale arm, no terms read) | Shipping, duty, import VAT, MOQ, quality sample |
| Arabic-only Quran | 19.99 | about £7.50 | Taj Company, Oriental Trade, Darussalam named; preferred: Uthmani Mushaf, medium, 15 lines (13 acceptable) | Darussalam UK trade (UK stock, 25 to 35% off its own titles) | Edition availability, price at 10 units |
| Attar | draft | n/a | none | The Islamic Establishment (Persian perfumes), Darussalam trade lists attar | Regulations for fragrance (labelling) and per-country shipping limits abroad |
| Foldable travel accessories (Kit) | kit 14.99 to 19.99 target | about £5.57 to £7.50 for the whole kit | WuduMate bottles (founder: phase two); pocket mats already in stock (about 270, unverified count) | none researched | Bottle and pouch quotes, compact fold, leak test |

## Next steps (all draft-only)
1. Founder: confirm the existing shemagh and kufi supplier, and say who you have already spoken to on WhatsApp so the first quotes go to them.
2. Written quote request drafts (supplier lane) for the djellaba candidates that have an email or website; WhatsApp contacts are yours to message (I cannot).
3. As quotes arrive, record them in the Supplier quotes tool (`supplier_quotes`); landed cost and margin then compute automatically (`landedUnitPence`, `recommendPurchase`).
4. Order nothing until a quote clears the margin ceiling and you approve the exact order within the £300 allocation.
