# Shopify archive manifest (6 Dec 2026)

What was exported from the Yaqeen Collective Shopify store before it is cancelled, what was **not**, and where each file lives. This document holds counts and status only: **no personal data**. The data files are in the private Supabase bucket `private-exports` (`shopify/2026-12-06/`, admin-only, verified not readable by the public, anonymous users or customers) and, until this session ends, in the git-ignored `/private-exports/shopify/`. Nothing here was ever committed to GitHub (checked in the tree and across every commit on every branch; see `PROGRESS.md`).

Method: read-only Shopify Admin GraphQL (2026-10) and ShopifyQL through the connected Shopify connector. Nothing was written to Shopify, no email was triggered, no stock changed.

Legend: **Exported** = complete and reconciled. **Partial** = some of it. **Not available** = the connector cannot read it; a manual step is named.

| # | Item | Status | Records / detail | File or manual step |
|---|---|---|---|---|
| 1 | Products | **Exported** | 16 (14 active, 2 drafts never on the new site); title, handle, status, publish date, media count | `products-inventory.json` |
| 2 | Variants | **Exported** | 29 variants with option titles and prices (compare-at where set). No SKUs and no barcodes exist in Shopify | `products-inventory.json` |
| 3 | Inventory | **Exported** | Quantity per variant at 6 Dec 2026 (for example 270 pocket prayer mats across 3 colours, 1 to 2 per thobe size). No unit costs exist | `products-inventory.json` (not loaded into Supabase; enter after a physical count) |
| 4 | Collections | **Exported** | 6 collections with their product lists (descriptions and images are empty in Shopify) | `discounts-collections.json` |
| 5 | Customers | **Exported** | 19 records: name, email, phone where present, city and postcode where present, order count, amount spent, tags | `customers.json` |
| 6 | Marketing consent | **Exported** | Email consent state per customer as Shopify recorded it: 2 `SUBSCRIBED`, 16 `NOT_SUBSCRIBED`, 1 with no email. SMS: 1 phone, `NEVER_SUBSCRIBED`. Opt-in level and timestamps included where present | `customers.json` (consent is reported, never assumed; no one may be emailed without the owner's approval) |
| 7 | Historical orders | **Exported** | 4 orders (#1001 to #1004), with line items, shipping, discounts, payment gateway and status, all fulfilled | `orders.json` |
| 8 | Sales reports | **Exported** | Monthly total and net sales, orders, customers, sales by product (ShopifyQL, 2026-01-01 to 2026-12-06); reconciles with item 7 (GBP 102.44 gross paid) | `analytics.json` |
| 9 | Website analytics | **Exported** | Sessions by month, by traffic source and by country | `analytics.json` |
| 10 | Sessions | **Exported** | About 1,500 sessions in 2026, by month | `analytics.json` |
| 11 | Conversion rates | **Exported** | Monthly conversion rate (under 0.5% in the two months with orders) | `analytics.json` |
| 12 | Financial reports | **Not available** | Summaries and tax/finance reports are not exposed to the connector. Order-level money is in item 7 | **Manual:** Shopify admin, Analytics, Reports, Finances: export CSV for 2026 |
| 13 | Payment transactions | **Partial** | The 4 orders' transactions (gateway, kind, status, amount) are in item 7. Card-level detail, fees and fee-adjusted net are not readable | Payment fees per transaction: **manual**, Finances, Transactions CSV |
| 14 | Payouts | **Not available** | The connector lacks the Shopify Payments scope (`read_shopify_payments`), so payouts and balance cannot be read | **Manual:** Finances, Payouts: export CSV for all dates; confirm the last payout has reached the bank |
| 15 | Invoices (Shopify billing) | **Not available** | Billing invoices are outside the Admin API | **Manual:** Settings, Billing, Bills: download each PDF (needed for the accounts) |
| 16 | Genuine Judge.me reviews | **Partial** | The shop metafields confirm 32 reviews, average 4.97 (matches `site.json`). The review texts, names and dates were **not** exported: they live in Judge.me | **Manual:** Judge.me dashboard, Reviews, Export CSV, then `node scripts/import-judgeme.mjs <file>` (dry run first; imported reviews arrive `pending`; never scrape) |
| 17 | Original photographs and videos | **Already preserved** | The 19 catalogue photographs and the cinematic hero film are in the repository and served by the site itself; Shopify CDN is no longer a dependency. Shopify's own copies at original resolution are **not** exported | Optional: Shopify admin, Content, Files, select all, download (only if originals are not held elsewhere) |
| 18 | Policies | **Exported** (privacy summarised) | Contact, refund, shipping and terms captured in full as data; the Shopify-generated privacy policy (about 10,000 characters, names Shopify as processor) is summarised, not re-keyed | `policies-pages-shipping.json` |
| 19 | Pages | **Exported** | About, Contact, FAQ, Reviews, Privacy choices | `policies-pages-shipping.json` |
| 20 | Theme backup | **Not exported** | Live theme is Shopify's stock **Horizon** (updated 17 Oct 2026); the file list is large and the new site does not use it. Only a file inventory was read | **Manual:** Online Store, Themes, the three dots on Horizon, Download theme file (one zip). Optional; the design was rebuilt, not ported |
| 21 | Discount codes | **Exported** | 4: RAMADAN (expired), YAQEENREVIEW15 (active, 50 uses allowed, 0 used; its value could not be read through the 2026-10 schema), and 2 automatic prayer-mat bundle prices. None are recreated | `discounts-collections.json` |
| 22 | Shipping settings | **Exported** | UK standard GBP 4.99 (free from GBP 50), express GBP 6.99, EU GBP 16.99, rest of world GBP 23.99. Policy text says free over GBP 40 and FAQ implies international: conflicts recorded | `policies-pages-shipping.json` |
| 23 | URLs and redirects | **Exported** | Shopify has **no** URL redirects configured. The site's own old-to-new map is `data/redirects.json` (committed) | `data/redirects.json` |

## Retaining an independent backup
The bucket is in your Supabase account, which is not independent of this project. Keep a second copy elsewhere:
1. Supabase, Storage, `private-exports`, open `shopify/2026-12-06/`, select all, Download. Or ask Claude to attach the files to this conversation.
2. Store them in an encrypted location you control (an encrypted drive or the password manager's file vault), **never** in Git, email or a shared drive.
3. Keep the manual exports from the checklist (items 12 to 17) beside them, then tick the gate in `docs/SHOPIFY_EXIT.md` Section A.

## For future business intelligence
Orders, customers, consent, sales, sessions and shipping history are the baseline for the AI business-intelligence work. They load into the existing `historical_orders`, `customers` and `sales_ledger` structures through `scripts/shopify-import.mjs` (dry run first, add-only, consent reported never assumed, no email triggered). Loading is a later, approved step; this archive is the source.


## Update 7 Dec 2026 (Part 4C)
- **Judge.me reviews: 31 of 32 recovered** from Shopify's cached Judge.me data (private file `judgeme-reviews.json`; not in Git; not shown on the site; not imported). One review is missing: the Judge.me CSV export still closes the gap.
- **Store files:** 50 files (47 images, 3 videos, about 113 MB) listed in `files-manifest.json`. The sandbox cannot reach Shopify's CDN, so you download them with `bash scripts/backup-private-exports.sh` on your own computer; it also packs everything into one AES-256 encrypted archive (passphrase typed locally).
- **Finance:** monthly sales summary saved (`finance-monthly-summary.json`; three months with sales, about GBP 102 total sales, no returns, no tax). **Payouts:** blocked, the connector lacks the `read_shopify_payments` scope; export from Shopify, Finances, Payouts. **Billing invoices:** no API; download the PDFs from Settings, Billing.
