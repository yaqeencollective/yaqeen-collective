# Shopify cancellation gate

**Cancel only when every gate is green and the founder approves.** Cancelling earlier loses the live shop. Claude does not cancel anything.

| Gate | State on 7 Dec 2026 |
|---|---|
| Production code on `main` and deployed (founder merges) | not done |
| Production Supabase project (the current one is a preview database on the free tier) | decision pending |
| Vercel Pro ($20/mo; Hobby is non-commercial) | approval pending |
| Live Stripe keys + webhook + one real small test order refunded | not done |
| Stock counted in `/admin/inventory` for every product you will sell | pending your count |
| DNS cut-over from GoDaddy (website records only; keep Google Workspace mail records; Resend records stay) | not done |
| Legal pages approved (`data/legal.json`, `docs/POLICIES_FOR_APPROVAL.md`) | pending your details |
| Archive complete and encrypted backup made (`scripts/backup-private-exports.sh`, run on your computer) | script ready; Judge.me 31 of 32 reviews, 50 store files listed, monthly summary saved; **payout reports and invoices cannot be fetched by the connector: download them yourself from Shopify admin** |
| Remaining review, billing date, payouts check | **blocked: the Shopify connector needs signing in again** (claude.ai connector settings) |
| Redirects from old Shopify URLs verified on the new domain | map in `data/redirects.json`; verify after cut-over |

## Options once the gates are green
1. **Cancel** (clean; export first). 2. **Pause and Build**: reported at about $9 a month by secondary sources; not confirmed by Shopify, and what the storefront shows while paused is conflicting. Confirm on Shopify's page before relying on it. 3. **Keep** until the next billing date if it is soon: a month of overlap is cheaper than a failed cut-over.

## To avoid another charge
Find the next billing date in Shopify admin (Settings, Billing). The connector cannot read it right now. If it falls before the gates can be green, the overlap cost is the price of a safe launch. Decide with that date in front of you.
