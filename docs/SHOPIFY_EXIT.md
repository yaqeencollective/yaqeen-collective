# Shopify exit plan

Status: prepared Dec 2026. **Nothing here has been executed against Shopify.** Shopify is not cancelled and must not be until the owner approves, after the Section A gate below is signed off.

The goal is not "leave Shopify as fast as possible". It is: **never again pay a Shopify renewal for a shop that no longer sells, and never lose data we are legally or commercially obliged to keep.** The mid-December renewal is the decision point. If Section A cannot be finished in time, the cheapest safe fallback is to downgrade or pause the plan (see "If the renewal date arrives first").

How to read this: B and C are about the new shop being ready to *take orders*. A is about being able to *switch Shopify off*. They overlap but are different gates: you can cancel Shopify while the new shop is still not taking orders (the old shop has 0 orders in 30 days per `MIGRATION_MANIFEST.md`), as long as A is done.

---

## Export status (6 Dec 2026, Shopify connector now signed in, read-only)

The store is small (16 products, 6 collections, 19 customers, 4 orders, 4 discounts), so the connector exported almost everything itself. Files are in the git-ignored `/private-exports/shopify/` **and** in the private Supabase bucket `private-exports` under `shopify/2026-12-06/` (admin-only; verified that anon, the public URL and a non-admin customer are refused). Nothing was written to Shopify, no email was triggered, no stock was touched.

| Data | State | Where / note |
|---|---|---|
| Customers (19) with marketing consent | **Exported** | `customers.json`. Two are `SUBSCRIBED`; consent is reported as Shopify recorded it, never assumed. Several look like bots or relay addresses (flagged in the file). |
| Orders (4), line items, payments, shipping, discounts | **Exported** | `orders.json`. Gross paid GBP 102.44; two were draft orders with a custom discount (one fully complimentary). Reconciles with the sales report. |
| Products, variants, prices, inventory | **Exported** | `products-inventory.json`. Prices match the site catalogue. **Stock is Shopify's recorded quantity and is not loaded into Supabase** (see decisions below). No SKUs, no unit costs exist in Shopify. |
| Collections (6) and discount codes (4) | **Exported** | `discounts-collections.json`. None recreated. YAQEENREVIEW15's value could not be read through the 2026-10 schema: check it in admin. |
| Policies, pages, shipping rates | **Exported** (privacy policy summarised, not re-keyed) | `policies-pages-shipping.json`. Found conflicts: free-shipping threshold is GBP 40 in the policy text and GBP 50 in the delivery profile; the FAQ says international shipping, the policy says UK only. |
| Analytics (sales, sessions, conversion, sources, countries, products) | **Exported** | `analytics.json`. About 1,500 sessions in 2026, conversion under 0.5%. |
| URL redirects | **None exist** | Shopify has no redirects configured. The site's own map is `data/redirects.json`. |
| Product and hero media | **Already preserved** | 19 catalogue photographs and the hero film are in the repository and served locally. |
| Judge.me review texts | **Manual** | The shop metafields confirm 32 reviews, average 4.97 (matches `site.json`), but the individual reviews need Judge.me's own CSV export. Do not scrape the widget. |
| Payouts, payment-provider invoices, financial/tax reports | **Manual** | The connector lacks the Shopify Payments scope (`read_shopify_payments`). Download in Shopify admin: Finances, Payouts (CSV), and Reports. |
| Shopify billing invoices | **Manual** | Shopify admin, Settings, Billing, Bills (PDF per invoice). |
| Shopify Payments / Shop Pay balance | **Manual** | Confirm the final payout has landed before cancelling. |

### The one consolidated checklist (owner, about 20 minutes)
1. **Judge.me:** Judge.me dashboard, Reviews, Export (CSV). Save it to a private folder, never into Git; then run `node scripts/import-judgeme.mjs <file>` (dry run first).
2. **Payouts and finance:** Shopify admin, Finances, Payouts: export CSV for all dates. Reports, Finances summary and Taxes: export CSV for 2026.
3. **Billing invoices:** Settings, Billing, Bills: download each PDF (needed for accounts).
4. **Final payout:** make sure the last payout has been paid out to the bank before cancelling.
5. **Privacy policy:** copy the full text (Settings, Policies) into your records if you want the old wording; the new site has its own page naming Supabase, Stripe and Resend.
6. Put items 1 to 3 into the private bucket (Supabase, Storage, `private-exports`, upload) or any private folder. Never Git.
7. **Then tell Claude.** Cancelling is your decision, in Shopify admin, after Section A below is ticked.

### Decisions this export surfaced (yours, not made for you)
- **Opening stock:** Shopify says e.g. Al-Mukallah 15, Ar-Rawdah 12, pocket prayer mats 270, thobes 1 to 2 per size. Our database has untracked stock. After a physical count, enter the numbers in `/admin/inventory`. Until then nothing is invented and checkout treats untracked sellable variants as available, so **do not switch purchasing on before stock is entered**.
- **Shipping numbers:** Shopify charges GBP 4.99 standard (free over GBP 50), express GBP 6.99, EU GBP 16.99, rest of world GBP 23.99. The new site is provisionally GBP 3.95, free over GBP 60, UK only, no express. Confirm real courier costs.
- **Returns wording** is Shopify's (14 days, buyer pays return shipping unless faulty, refund within 5 to 10 business days). The new Returns page must say the same or you must change the policy deliberately.

## A. Before Shopify can be cancelled (data is safe)

| # | Item | Why | State | Who |
|---|---|---|---|---|
| A1 | Full **Shopify data export archive** taken and stored off GitHub (section "Exact exports") | Orders, customers and money records are legal records (UK businesses typically keep records for at least 6 years; confirm with your accountant) | **Not done. Needs owner login.** | Owner |
| A2 | Product catalogue, variants, prices, descriptions, SKUs | The new shop must serve the same products | ✅ `data/catalogue.json` snapshot (14 active) + `scripts/shopify-import.mjs products` reads Shopify's own CSV to compare | Done; owner re-exports to confirm nothing changed since |
| A3 | Product images and brand media independent of Shopify's CDN | The CDN stops serving when the plan ends | ✅ 19 of 19 product images are local files (`public/media/products/`), sha256 verified by `data/media-manifest.json` and `npm run health`; the catalogue references no Shopify URL. Originals on Shopify are untouched. Hero video/posters are local (`public/media/hero/`). **Still owner-held:** the original logo file and the 4K/original hero master (see A7) | ✅ images; owner for masters |
| A4 | Customers and **marketing consent** | We may only market to people who consented; consent is lost if not exported | Importer ready, dry-run by default; reports consent, never assumes it. **Needs the owner's customer export** | Owner exports, owner runs import |
| A5 | Historical **orders** | Needed for accounts, VAT/tax records, returns, support | Importer ready (`orders`); archive copy is the legal record | Owner exports |
| A6 | Genuine **reviews** (Judge.me) | Ratings are only shown from genuine reviews | Importer ready (`reviews`, lands as `pending` until approved in `/admin/people`). Never authored by us | Owner exports from Judge.me |
| A7 | Brand assets (logo originals, hero master, any Shopify Files) | Shopify "Content → Files" disappears with the store | 19 product images + hero are safe. Logo is `public/brand/mark.svg` (vector). **Check Settings → Files for anything else** | Owner |
| A8 | Policies and pages (Privacy, Terms, Returns, Shipping, About, Contact, FAQ) | Legal pages must exist before cut-over | Returns/Shipping/About/Contact/FAQ migrated. **Privacy policy and Terms are NOT on the new site** (see `docs/POLICY_AUDIT.md`) | Owner supplies/approves, ideally legal review |
| A9 | Discount codes | Existing codes customers may hold | Export list, decide which to keep (Stripe promotion codes are created in the Stripe dashboard) | Owner |
| A10 | URL redirects | Old links and search rankings | ✅ `data/redirects.json` (tested). Re-verify after DNS cut-over | Done |
| A11 | Financial reports (Payments payouts, sales, tax) | Accounts | Export, store off GitHub | Owner |
| A12 | Analytics history (Shopify Analytics, Meta Pixel, Klaviyo, HubSpot) | History is not portable; keep reports | Export reports as PDF/CSV | Owner |
| A13 | Apps and subscriptions inventory | Avoid paying for apps after exit | See "Shopify dependency inventory" | Owner |
| A14 | Domain control (registrar login, DNS records backup) | The domain is what actually matters | `docs/DOMAIN_CUTOVER.md` | Owner |
| A15 | Outstanding payouts/balance and open orders settled | Shopify Payments holds money until paid out | Check Settings → Payments before closing | Owner |

**Gate A is passed when A1, A4, A5, A9, A11, A12 exports are saved in two places off GitHub, A8 is decided, and the owner has opened each file once.**

## B. Before the new shop accepts a real order

Everything in `docs/FOUNDER_SETUP.md` marked **Mandatory**, in order. In short: Supabase project with migrations 001-008 applied and tested, a signed-in administrator, Stripe **test-mode** end-to-end run (checkout, webhook, order, stock, email), then live keys; `support@yaqeencollective.com` sending with SPF/DKIM/DMARC; shipping values approved; Privacy and Terms published; stock counts and SKUs entered. Purchasing switches (`lifecycle`, `purchasable`, gift `purchasingEnabled`) stay off until the owner turns each on.

## C. Optional, after launch

Wholesale pricing, back-in-stock alerts, welcome incentive (only if approved), Merchant Center, analytics with consent, TikTok Shop (eligibility unverified), a second carrier, abandoned-checkout email.

---

## Shopify dependency inventory

Found by auditing the repository and the earlier Shopify admin audit (`docs/MIGRATION_MANIFEST.md`).

| Dependency | In the code? | State |
|---|---|---|
| Storefront API / cart / checkout cookies | No. Removed | ✅ |
| Product data | Local snapshot or Supabase | ✅ |
| Product images | Local files | ✅ (hash-verified) |
| Hero video / posters | Local | ✅ |
| `cdn.shopify.com` in `next.config.ts` | Allowed host only | Harmless; remove when convenient (after A3 sign-off) |
| `catalogue.json._meta.originalImageBase` | Provenance note, not served | Harmless |
| Judge.me reviews | Import only | Owner export |
| Klaviyo + HubSpot (two CRMs) | Not integrated | Owner decision: export both; new shop's subscribers live in Supabase |
| Shopify Forms / Messaging | Not integrated | Export submissions; contact/newsletter forms now ours |
| Meta Pixel on old storefront | Not on the new site | Gone at cut-over; add back only with consent (`docs/INTEGRATIONS.md`) |
| Shopify Payments + PayPal | Replaced by Stripe | Needs new Stripe account verification (business details, bank) |
| Shopify Flow, ChatGPT MCP app, VLG-APP, Trustpilot app | Not used by the new site | Review, uninstall before cancelling |
| Shopify email (order confirmations) | Replaced by our transactional email | Needs email domain set-up first |
| Domain DNS (A/CNAME to Shopify) | Not changed | `docs/DOMAIN_CUTOVER.md` |

## What the repository already preserves (no action)

Products (14 active, 2 drafts excluded on purpose), variants, options, prices, compare-at prices (two invalid ones hidden by code), descriptions, collections, navigation, About/FAQ/Contact/Returns/Shipping copy, size guide, SEO metadata, 308 redirects, 19 product images with hashes, hero video renditions, brand mark. Not preserved in git by design: customers, orders, payment data (privacy).

---

## Exact exports (owner does these in Shopify admin; nothing is deleted)

Save everything into a folder **outside the repository** (e.g. an encrypted drive and one cloud copy). The repository ignores `/private-exports/` and `*.customers.csv`, `*.orders.csv` in case you drop files there by mistake, but do not rely on that: keep them out of the project folder.

| # | Where in Shopify admin | What to choose | Date range / format | Why | Then |
|---|---|---|---|---|---|
| 1 | **Products → Export** | "All products", "CSV for Excel, Numbers, or other spreadsheet programs" | n/a | Authoritative copy of titles, variants, SKUs, prices, inventory, images | `node scripts/shopify-import.mjs products <file>` (dry run) to compare against the catalogue; archive |
| 2 | **Customers → Export** | "All customers", CSV | all time | Names, emails, addresses, **marketing consent** | Archive. Import only the consent-confirmed ones (see below) |
| 3 | **Orders → Export** | "All orders", plain CSV | **All time** (not "last 30 days") | Legal/financial record, support history | Archive. Optional import for customer order history |
| 4 | **Orders → Export** (again) | Transaction history CSV (Settings → Payments → Shopify Payments → Transactions → Export) | all time | Payment-level record for accounting | Archive only |
| 5 | **Analytics → Reports** | Sales over time, Sales by product, Customers over time, Acquisition, Returns | all time, CSV or PDF | History that cannot be exported later | Archive only |
| 6 | **Finances → Payouts** (Shopify Payments) | Export payouts | all time, CSV | Accounts / HMRC | Archive only |
| 7 | **Finances → Taxes / Settings → Taxes and duties** | Tax report if available; screenshot of tax settings | all time | VAT position | Archive only |
| 8 | **Discounts** | List all codes (names, type, value, usage count, dates). Screenshot or "Export" where offered | n/a | Decide which survive | Create the survivors as Stripe promotion codes manually |
| 9 | **Content → Files** | Download each file you uploaded (logo originals, videos) | originals, not previews | Shopify Files are deleted with the store | Archive; repository already holds product images and hero |
| 10 | **Content → Pages**, **Online Store → Navigation**, **Settings → Policies** | Copy text of each page and policy; screenshot navigation | n/a | Wording for legal pages | See `docs/POLICY_AUDIT.md` |
| 11 | **Judge.me** (Apps → Judge.me → Reviews → Export) | "Export reviews as CSV" | all time | Genuine reviews | `node scripts/shopify-import.mjs reviews <file>` (dry run; imports as `pending`) |
| 12 | **Klaviyo → Profiles/Lists** and **HubSpot → Contacts** | Export subscribed lists with **consent source and date** | all time | Consent is a legal basis; without evidence we cannot email them | Archive; import only with evidence |
| 13 | **Settings → Domains**; registrar DNS page | Screenshot every DNS record | n/a | Rollback and email safety | `docs/DOMAIN_CUTOVER.md` |
| 14 | **Settings → Apps and sales channels** | Screenshot installed apps and the billing page | n/a | Stop double-paying | Uninstall unused apps |
| 15 | **Settings → Billing** | Screenshot plan, renewal date, invoices (download PDFs) | all | Accounting and the renewal decision | n/a |
| 16 | Shopify's own **store backup**: Settings → Plan → "Export store data"/data request where offered, or the Admin API export | If available on your plan | n/a | Belt and braces | Archive |

Rules for the importer (`scripts/shopify-import.mjs`):
- Default is a **dry run**. Nothing is written without `--apply` and the Supabase credentials in your shell.
- It prints the target project first. Check it is the project you mean.
- **Marketing consent is reported, never assumed.** A customer is imported as subscribed only if Shopify says `Accepts Marketing = yes`; `--as-subscribed` exists for the case where you have written evidence and confirm it yourself.
- Imported reviews are `pending`; you approve each in the dashboard.
- Private customer/order files are never committed (`.gitignore`) and the health check fails if one is tracked.

## If the renewal date arrives first

1. Do **not** let Shopify auto-renew an annual plan if you are not sure. Check Settings → Billing for the exact date and whether the plan is monthly or annual.
2. If A is incomplete, the lowest-risk move is to **pause the store** (Shopify "Pause and build" plan is a fixed low monthly fee, check current price on Shopify's pricing page; keeps data, stops selling) rather than cancel. Verify the current price and terms at the time; they change.
3. Cancelling deletes the store after a grace period. Do not cancel until Gate A is signed.

## Order of operations (recommended)

1. Owner: take exports 1-16 (about 1-2 hours).
2. Owner: send the *Products* CSV path to the developer session, or run the dry-run locally, to confirm the catalogue matches.
3. Owner: create Supabase project (FOUNDER_SETUP step 2-3). Developer: run migrations, dry-run seed, dry-run imports.
4. Owner approves each import (`--apply`).
5. Stripe test-mode run, email test with isolated addresses, shipping/settings approved, policies published.
6. Preview inspected with a real phone (`docs/DEVICE_CHECKLIST.md`).
7. Owner decides: go live on the new host (DNS, `docs/DOMAIN_CUTOVER.md`).
8. Only after the new site has been live and verified, cancel Shopify (or let the paused plan lapse).
