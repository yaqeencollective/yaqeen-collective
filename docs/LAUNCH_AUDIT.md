# Commercial launch audit: mandatory versus optional (12 Dec 2026)

Verification levels used below: **unit** (vitest), **real local Postgres** (`scripts/pg-test.sh`), **local browser (mocked API)**, **deployed preview, Stripe test mode**, **real device** (never done), **live** (never done: no live key, no real customer, no real order, no email to a customer).

Live database today (read 12 Dec 2026): 17 products (14 live, 3 never-launched), every variant **uncounted** (0 counted, 0 SKUs), 0 orders, 1 admin. Migrations 001 to 021 applied. **022 and 023 were declined by the execution environment when I tried to apply them; I stopped as instructed.** They are optional acquisition features and are not needed for launch.

## Mandatory for launch
| # | Item | State today | Verified at | What is left |
|---|---|---|---|---|
| 1 | **Production hosting** (Vercel Pro) | Project is on **Hobby**, which is non-commercial. Only `COMMERCE_PROVIDER` exists in Production; **Supabase, Stripe, Resend and site-URL variables exist for Preview only** | read from Vercel today | Buy Pro (about $20/month, **needs your approval**), add the Production variables (checklist step 8) |
| 2 | **Domain** | `yaqeencollective.com` still points at Shopify (GoDaddy DNS). Vercel project has only the `.vercel.app` address | docs and Vercel read | Add domain in Vercel, change two DNS records, **needs your approval** (`docs/DOMAIN_CUTOVER.md`) |
| 3 | **Accurate stock** | All 17 products uncounted. Nothing can be bought. This is the intended safe state | database read | You count (checklist step 1). Old Shopify figures are **not** imported |
| 4 | **Pricing** | Prices are in the database (for example shemaghs £20.99 to £24.99, thobes £29.99, kufis £14.99, pocket mat £4.99) | database read | Confirm each price is what you want to charge |
| 5 | **Stripe live** | Test mode verified end to end on the deployed preview (declined card, paid card, webhook, order, stock deduction). Live account activation and live keys not done | deployed preview, test mode | Step 6 to 9 of the checklist; live payments need your approval |
| 6 | **Bag and checkout** | Server re-prices everything; uncounted, upcoming and gift items refused with 409; the browser is never trusted | unit, real local Postgres, preview test mode | Real-device run (Apple Pay, Google Pay) |
| 7 | **Shipping calculation** | £3.95 standard, free from £50 (one source: `site.json` and `/admin/settings`). **Marked not approved** | unit, preview | You approve the figures in `/admin/settings` |
| 8 | **Order creation and inventory** | Only the verified webhook creates orders; duplicates change nothing; 40 simultaneous buyers for 7 units gave exactly 7 orders; expired holds stop blocking and a late payment re-checks stock; failed or expired checkouts release their hold | **real local Postgres, 176 of 176 pass today** | None for logic; first live order is the real proof |
| 9 | **Transactional emails** | Resend domain `yaqeencollective.com` shows **verified, sending enabled** (read from Resend today; earlier docs said unverified). Order confirmation, founder alert, contact acknowledgement, dispatch notice exist. **No live send was made to a customer.** Production needs its own sending-only API key | Resend status read; sends unit tested | Production key, one test send to yourself |
| 10 | **Founder order management** | `/admin/orders` (addresses, dispatch, tracking, cancel, refund records), `/admin/inventory`, `/admin/settings`, product readiness | local browser (mocked API) and preview | Try one test order through every step |
| 11 | **Legal policies** | Drafted for your approval and gated; returns wording conflicts with UK law in three places | `docs/LAUNCH_SETTINGS.md`, `docs/POLICIES_FOR_APPROVAL.md` | You approve text and supply business details (checklist step 5) |
| 12 | **Privacy and security** | RLS on every table, admin routes behind `withAdmin`, no secrets in git (history scan clean), repository still **public** | security audit, history scan | Make the repository private (your decision; `docs/REPO_PRIVATE.md`) |
| 13 | **Backups** | Script and restore procedure exist and passed on a local database. **Never run against the real project**; free Supabase has no automatic backups | real local Postgres | One backup plus one restore test before the first real order |

## Optional (nothing here blocks launch)
Acquisition migrations 022 and 023 and the Creator, Content, Carousel and Affiliate screens; every AI agent (all paused, £0 spent, no model call ever made); Anthropic connection; Higgsfield (nothing bought); Google Reviews (deferred); Part 2B SEO and retention; wholesale and supplier intelligence; gifting landing pages; Instagram and TikTok automation; the 10% newsletter incentive (off); Supabase Pro (recommended, not required); Judge.me and customer import.

## What I changed in this pass
- One switch `data/site.json → launch.futureFeaturesPublic = false` hides every unconfirmed announcement (winter, gifting, Ramadan, coming-soon product pages, their nav and footer links, search results). Catalogue records are untouched.
- An existing product awaiting its count now reads **Currently unavailable** (it used to read "Sold out" on the product button and "Launching soon" elsewhere). Genuinely sold-out items still read **Sold out**.
- Newsletter and community wording no longer promises "exclusive Ramadan releases". The range blurbs no longer mention winter djellabas or gift boxes.
- Product readiness pipeline and publication gate (`docs/PRODUCT_READINESS.md`).
- A contingency "order by enquiry" mode, **prepared and off** (`launch.mode = "store"`).
- Photography audit and standard (`docs/PHOTO_AUDIT.md`).

## What is not yet verified (be sceptical of anything I imply otherwise)
No real device has opened the site. Apple Pay and Google Pay are unproven. No live Stripe key exists in any environment I can reach. No production webhook exists. No email has reached a real customer. The custom domain has never served this site. The backup has never been restored from the real database. The deployed preview is behind Vercel login, so a customer-facing journey on the real domain has not been run.


## Migrations 022 and 023 are not needed for launch (proved 13 Dec 2026)
Decision (founder, 13 Dec): leave 022 and 023 unapplied until after launch; do not retry or route around the environment's decline.
- **What they add:** 022 = 12 acquisition tables (content calendar, creator contacts and rights, affiliate terms and commissions, gifting budgets and proposals) plus additive columns on `creators` and `gift_invites`; 023 = 7 nullable rights columns on `content_assets`.
- **Code that touches them:** only `/api/admin/acquisition*`, `/api/admin/affiliates`, `/api/admin/content-library`, the agent workflows and `/api/cron/agents` (which only acts on enabled schedules; every agent is paused). Reads go through a "soft" wrapper that returns an empty list and a "migration not applied" flag; the content library falls back to its pre-023 columns. `/api/checkout`, `/api/stripe/webhook`, orders, stock, emails and every public page never reference these tables.
- **Evidence (real local PostgreSQL 16, migrations 001 to 021 only, `PG_MAX_MIGRATION=021`):** concurrency (40 buyers, 7 units: exactly 7; last-unit race; expiry and release), webhook (paid, duplicate, expired, refund, mismatch), security, VAT ledger, AI ops, queue and content-library suites: **121 of 121 pass**. Unit suite: 655 pass. This is database-and-code level evidence, not a live-deployment test.
- **Effect:** the acquisition screens show "tables are not set up" instead of data; nothing public changes.
