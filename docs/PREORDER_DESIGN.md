# Phased pre-order design (27 Dec 2026). Prepared, NOT enabled: no payment can be taken.
## Tiers (private, editable in Admin > Winter Drop; provisional)
| Tier | Field | Provisional | Who sees it |
|---|---|---|---|
| Pre-order, pay upfront | `preorderPence` | £44.99 | Only inside the optional question after registering; later the pre-order page |
| Waiting-list early access | `earlyAccessPence` | £49.99 | Invited registrants (existing private-link redemption) |
| General release | `standardPence` | £54.99 | Everyone, at launch |
Prices must rise in that order (enforced). Only quote £54.99 as a "future price" if you genuinely intend to charge it, and never as a former price (ASA). Nothing here is switched on.
## What is built vs prepared
- Built and tested: tier fields and validation; the optional intent question (yes, definitely / maybe / prefer to wait) saved with colour and size; dashboard split into General interest, Strong intent, Paid pre-orders, Confirmed sales; demand agent and supplier plan report the "yes, definitely" floor separately.
- Already present from earlier work (reuse, do not rebuild): single-use private invite links, price override at checkout, allocation limit (`allocationUnits`), per-customer limit, one product per link, atomic claim, webhook marks the entry converted, refund handling through the existing order refund tools.
- To build when you approve (each its own approval): a pre-order checkout path priced from `preorderPence` (not from the browser); stock allocation per colour and size against `allocationUnits` and per-variant caps; delivery estimate shown BEFORE payment (needs the supplier's confirmed lead time, which we do not have); order confirmation email stating it is a pre-order, the estimated delivery window and the cancellation/refund terms; admin refund and "cannot fulfil" tools; a hard stop when capacity is reached.
## Hard gates before any payment
Supplier confirmed with a written quote; sample inspected; size chart confirmed; landed cost known; delivery estimate confirmed; Stripe live account and webhook verified; terms and cancellation wording approved; stock caps set. Until all are true the state stays Register interest and the switch stays off. UK rules to respect: goods normally delivered within 30 days unless a later date is agreed clearly before purchase; 14-day cancellation right from delivery for online sales; pre-order terms stated before payment.
## Price check (illustrative, using your supplier-cost and extra-cost assumptions of about £19 a unit; NOT a quote)
£44.99 gives about £25.99 gross (57.8%), £49.99 about £30.99 (62.0%), £54.99 about £35.99 (65.4%), before card fees, returns and delivery. Enter a real quote in the order planner to replace these.
