# Archive 4: Part 4B to 4F, VAT, connection audit, email, legal drafts, reviews, first agents

Verbatim archive of the old PROGRESS.md (lines 355-561 at the 9 Dec 2026 commit). Current state is in `PROGRESS.md`; nothing here was reworded.

## Part 4B (6 Dec 2026): infrastructure connection audit
**Outcome: blocked on connectors, nothing external was changed.** Full state and activation path: `docs/INTEGRATION_STATUS.md`.
- Audited: only the Figma connector is installed. Official Supabase, Vercel, Stripe, Resend, Cloudflare and Shopify connectors exist in the directory but are not installed; no provider CLI is installed; provider API hosts are unreachable from the container; no secrets are saved; the Vercel preview still redirects to Vercel login.
- Added (tested): `npm run env:check` (variable inventory per environment, test vs live Stripe, never prints a value; `tests/env-check.test.ts`, 6 tests), optional scoped `E2E_BYPASS_TOKEN` for browser suites and `npm run health -- --url`, clearer "behind Vercel login" health message.
- Costs re-checked against provider pages by web search (confirmed vs assumed figures in `docs/COSTS.md`): minimum compliant launch is about $20/month (Vercel Pro; Hobby is non-commercial), recommended with Supabase Pro backups about $45/month.
- Not done because blocked: Supabase project verification and migrations, admin sign-in against real Supabase, catalogue seeding, Storage, Stripe test mode and webhook, Resend domain, deployed-preview verification, Vercel env configuration.
- Next for the owner: connect the Supabase, Vercel, Stripe and Resend connectors at claude.ai (OAuth) and start a new session; make the preview reachable; answer the three questions in `docs/INTEGRATION_STATUS.md`.


### Stripe integration review (6 Dec 2026)
- Verification level: real Stripe **test-mode sandbox** (Checkout Session creation only). Not exercised: webhook delivery, a paid test payment, Stripe Tax collection, live mode.
- Changed: dropped `payment_method_types`, `adaptive_pricing` off, idempotency key, optional `STRIPE_AUTOMATIC_TAX` (`src/lib/stripe-tax.ts`, `tests/stripe-tax.test.ts`).
- Owner decisions open: VAT registration, Tax head office + default tax code, payment methods in the Dashboard, receipts/branding, webhook endpoint URL. See `docs/STRIPE.md`.


## VAT, payment methods and Checkout branding (6 Dec 2026)
Founder decisions: **not VAT-registered**; Stripe Tax stays off; cards, Apple Pay, Google Pay, Link and Revolut Pay only; Klarna, Bacs, SEPA and Amazon Pay off; GBP only; Checkout in the brand's black and white. References: `docs/VAT.md`, `docs/STRIPE.md`.

### Implemented
- **VAT wording:** audited `src/`, `data/` and pages: no "prices include VAT" claim existed; the bag line "Delivery and taxes are calculated at checkout" now says "Delivery is calculated at checkout". `src/lib/stripe-tax.ts` comments rewritten (dormant, inclusive-only; exclusive deliberately not offered). No price changed. No VAT number or VAT invoice anywhere.
- **Stripe Tax:** unchanged behaviour, still dormant. Review result: the `tax_behavior: "inclusive"` path needs no change now (it is sent only with `STRIPE_AUTOMATIC_TAX=on`); the inclusive-versus-on-top decision belongs to registration time.
- **VAT turnover monitor** (`/admin/vat`, overview tile; `src/lib/vat-monitor.ts` pure, `src/lib/vat-data.ts`, `src/app/api/admin/vat/route.ts`, migration `009`): rolling 12-month taxable turnover across website (paid live orders, `cs_test_` excluded), Shopify history, and a ledger for TikTok Shop, wholesale, in person and other. Duplicate prevention (one source per channel, DB-forbidden "website" ledger rows, unique channel+reference, cross-channel same-amount flag, Shopify post-go-live overlap flag). Editable thresholds (default £60k, £75k, £85k, £90k; registration £90k, deregistration £88k), the 12 month-end tests, the separate 30-day expected-turnover test with due date, stale-estimate marking. It never registers anything or switches anything on; the "registered" box only records a fact.
- **Product costing:** supplier VAT and import VAT per unit on launch items (irrecoverable while unregistered) flow into landed cost, margin, contribution and budget; recoverable once registration is recorded.
- **Payment methods:** `allowed_payment_method_types: [card, link, revolut_pay]` (`src/lib/payment-methods.ts`), a fail-closed check on the created session, `payment_method_types` gone (removed by Stripe API 2026-09-30), Adaptive Pricing off.
- **Branding:** `branding_settings` (`src/lib/checkout-branding.ts`): black, white button, pill, Inter, display name; logo from `STRIPE_CHECKOUT_LOGO_URL` (white mark `public/brand/checkout-mark.png`). Gold deliberately not used.
- **SDK:** `stripe` 17.7.0 to 23.2.0 (API `2026-11-18.endive`); promotion codes use `promotion: { type: "coupon", coupon }`.

### Tested (measured this session)
- `npx vitest run`: 26 files passed, 342 tests passed, 63 skipped (the real-Postgres suites run separately). New: `tests/vat-monitor.test.ts` (28), `tests/payment-methods.test.ts` (9), VAT cost cases in `tests/launch.test.ts`. `npx tsc --noEmit` and eslint on the changed files clean.
- Real PostgreSQL (`tests/pg/vat.test.ts`, `tests/pg/security.test.ts`): ledger constraints, RLS and private-table checks (63 passing in the earlier run).
- `npm run e2e -- admin` (fixture-backed local browser, 390/768/1440, axe): 44/44 passed, 0 axe violations, no overflow, no console errors.
- Real Stripe test-mode sandbox: session creation accepted with the allowlist, branding and adaptive pricing off; Stripe echoed the colours; methods returned were exactly card, link, revolut_pay; total equal to price plus delivery.

### Not verified (be explicit)
- How Checkout looks on `checkout.stripe.com` and whether the logo loads (host blocked here; never rendered).
- Google Pay (unavailable in the sandbox) and Apple Pay on real devices.
- The VAT API route and migration 009 against a real Supabase project; no real orders or Shopify export have been fed through the monitor.
- The webhook against Stripe. Anything live.

### Owner actions
Switch off Klarna, Amazon Pay, Bacs and SEPA in the Stripe Dashboard (the sandbox default still has Klarna and Amazon Pay on; the code blocks them regardless); set `STRIPE_CHECKOUT_LOGO_URL`; approve applying migration 009; feed the ledger; enter a 30-day estimate when relevant; ask an accountant about thresholds and the TikTok Shop turnover figure. `docs/FOUNDER_SETUP.md` V1-V7.


## Part 4B-2 (6 Dec 2026): Supabase and Vercel connected, Stripe webhook registered
Connectors now available in the session: **Supabase, Vercel, Stripe (sandbox), Figma**. **Resend** answered "requires additional permissions" (reconnect with full access; sending-only cannot create or verify domains). **Shopify** answered "sign in again". Details and levels: `docs/INTEGRATION_STATUS.md` (Part 4B-2).

### Done (verification level in brackets)
- **Supabase project created** (London, with approval) and **migrations 001-011 applied** [real Supabase project]. Two new migrations came out of it: `010_function_search_path.sql` (advisor warning) and `011_collection_occasion.sql` (schema gap found by comparing the catalogue with the adapter).
- **Security** [real project, SQL role simulation in rolled-back transactions, nothing left behind]: advisor re-run leaves only the two accepted `is_admin()` warnings; anon and signed-in non-admins cannot read or write private tables; a seeded admin can; service-role-only functions are not callable by anon or authenticated; `inventory_integrity()` clean.
- **Catalogue seeded** add-only [real project]: 17 products, 48 variants, 19 images (role, framed, fit, ground preserved), 13 collections (occasion flag preserved), size guides. No stock, no SKUs, nothing purchasable that was not already.
- **Provider parity fixed** [unit tests]: Supabase adapter now maps collection `occasion` (extracted `mapSupabaseCollection`, tested); seed script keeps image presentation fields and tags.
- **Vercel** [real project via connector]: project found; Preview env set (public Supabase URL and anon key, site URL, alert email, rate-limit salt); an automation-bypass secret exists for protected previews; the latest preview deployment built and answers 200 with the expected content (home only, fetched through the connector).
- **Stripe test webhook registered** (`we_1UjnnUHVbnK0DpH7sDXfLlFb`, sandbox) [real Stripe sandbox, registration only]. VAT/Tax untouched, GBP only.
- `npx vitest run`: 26 files, 344 passed, 63 skipped; `npx tsc --noEmit` clean; real-Postgres chain `bash scripts/pg-test.sh`: 63 passed (applies 001-011).

### Not done and why
- **Preview still runs the old environment** (local catalogue, no checkout): `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` (sk_test) and `STRIPE_WEBHOOK_SECRET` are not in Vercel. The connectors cannot read the service-role key and Stripe redacts the webhook secret, so these are owner entries (as sensitive variables).
- **End-to-end test purchase, order creation, stock decrement, dashboard visibility:** blocked on the three secrets above, `checkout.stripe.com` being outside the sandbox allowlist, and real stock counts. Not attempted, not claimed.
- **Real admin sign-in:** no Auth user exists yet (the connector cannot create one); Supabase Auth Site URL and redirect URLs must include the preview URL.
- **Resend** domain and test emails; **Shopify** exports (see above).
- **Storage uploads:** the connector has no file upload; images are served by the site.

### Minimum owner actions
1. Vercel, Project, Settings, Environment Variables (Preview, mark Sensitive): `SUPABASE_SERVICE_ROLE_KEY` (Supabase, Settings, API), `STRIPE_SECRET_KEY` (sk_test), `STRIPE_WEBHOOK_SECRET` (reveal in Stripe Dashboard, Developers, Webhooks, the endpoint above). Then tell Claude; it sets `COMMERCE_PROVIDER=supabase`, redeploys and verifies.
2. Supabase, Authentication: add your admin user (invite by email) and set Site URL and Redirect URLs to the preview address. Then Claude adds the `admins` row.
3. Reconnect Resend with full access and re-authenticate Shopify at claude.ai, Settings, Connectors; start a new session if the tools do not appear.
4. Approve allowlisting `checkout.stripe.com` when asked, and give real per-variant stock (or approve a clearly labelled TEST count on one variant that is reset afterwards).
5. Decisions still open: public stock visibility (`docs/DATABASE.md`), shipping figures and approval, second Supabase project for production.

## Part 4B-3 (6 Dec 2026): connected infrastructure verified through the deployed preview
Preview URL: `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app` (Deployment Protection stays on; a share link or the bypass is needed). Checkpoints: `0a8affc` (private stock), `e6d3ce4` (generic stock message, migration 013, Shopify export docs), plus the commit that carries this section. Verification levels: **deployed preview + real Supabase + Stripe sandbox**, unless stated.

### Done and externally verified
- **Vercel:** the three secrets are present as branch-scoped Preview entries (sensitive, unreadable); branch-scoped `COMMERCE_PROVIDER=supabase` added; production-targeted entries untouched and empty; `main` not redeployed. Duplicate general-Preview copies of the secrets exist and cannot be deleted by the connector (owner clean-up, see `docs/FOUNDER_SETUP.md`). The `sb_secret_` key works with supabase-js 2.120 and `scripts/lib/env-check.mjs` now fails if a publishable key is pasted as the service key.
- **Supabase connectivity:** the deployed product page rendered a TEST product that exists only in the database; collections, variants, availability read from Supabase; `inventory_integrity()` clean (two accepted warnings: untracked stock and missing SKUs on 27 real variants, expected until the founder enters stock).
- **Exact stock is private** (migration 012): column privileges over the real REST API (anon and customer get "permission denied" for `inventory_quantity`, `sku`, `stripe_price_id`, and for `select *`), redacted product-page payload (no `inventory` key), copy "Low stock in this size", and the checkout over-quantity message no longer states a count (live-verified).
- **Admin boundary:** admin 200, non-admin 403, no token or bad token 401, on `/api/admin/*`; admin price, stock and media writes and image upload worked; originals bucket private; anon upload denied.
- **Stripe test purchase through the deployed site** (hosted Checkout, official test cards): decline recorded (`card_declined`); 4242 payment `paid`; **genuine webhook** `processed` on attempt 1; order #1001 created by the webhook only; stock 5 to 4; hold `completed`; reservation `committed`; order visible via the admin API. Server re-pricing proven (UI GBP 1.00, charged GBP 1.50 plus GBP 3.95 shipping); GBP only; no tax line; methods card, Link, Revolut Pay; branding rendered (black, white pill button, Inter).
- **Cancel:** the hosted Checkout back link lands on `/cart`; the hold is kept until the session expires (by design).
- **Duplicate protection:** replaying the real event id returns `duplicate`; a second `commit_checkout` is `idempotent` (no second order, stock unchanged). This is a database-level proof; Stripe's API cannot redeliver an event.
- **Gating:** coming-soon products refused (400), gift boxes refused (409 "not on sale yet"), unknown or tampered variants refused (400), over-quantity refused (409) with no count.
- **Waiting list:** accepted (200), duplicate answered identically and stored once, honeypot refused, a live product refused, no subscriber created without the separate consent tick. The confirmation email is recorded in `email_outbox` as `skipped: No email provider configured` (honest; nothing sent).
- **Shopify (read-only):** customers (19, consent as recorded), orders (4), products and inventory, collections, discounts, policies, pages, shipping rates, analytics (sales, sessions, sources, countries) exported to the git-ignored `/private-exports/shopify/` and archived in the private bucket `private-exports` (migration 013; admin-only, verified). No customer email, no stock change, no write to Shopify. See `docs/SHOPIFY_EXIT.md` for the one consolidated checklist.
- **Design preserved:** home hero and product page at 390 px on the Supabase provider rendered correctly (screenshots viewed).
- Tests: `npx tsc --noEmit` clean; `npx vitest run` 348 passed, 64 skipped; `bash scripts/pg-test.sh` 64 passed on real Postgres (applies 001 to 013).

### Findings worth the owner's attention
1. **Shopify's own settings conflict:** free UK shipping is "over GBP 40" in the policy text and GBP 50 in the delivery profile; the FAQ promises international shipping while the policy says UK only. The new site is provisionally GBP 3.95, free over GBP 60, UK only. These are commercial decisions.
2. **Shopify holds real stock** (for example 15 Al-Mukallah, 270 pocket prayer mats); the database has none. Enter stock from a physical count before any real order.
3. Shopify's `YAQEENREVIEW15` code is active (50 uses allowed, 0 used): do not rely on it after cancelling; it is not recreated.
4. Sessions: about 1,500 in 2026, 44% US and 29% UK, conversion under 0.5%; four orders, GBP 102.44.

### Not done, and why (no claim beyond this)
- **Real founder sign-in:** the founder's Auth user now exists (`support@yaqeencollective.com`, in `admins`, no password). The Supabase Auth Site URL and redirect list cannot be edited through any connector, and Supabase's built-in mailer only reaches project team members. Magic-link delivery and real sign-in are therefore **untested**; the admin boundary was proven with a test admin (since deleted).
- **Resend:** still "requires additional permissions". No domain, DNS records, or test emails. Order, waiting-list and contact emails are queued in the outbox and skipped honestly.
- **Judge.me review texts, payouts, finance reports, Shopify billing invoices:** outside the connector's scopes; manual steps are in the checklist.
- **Stripe event types not exercised from Stripe:** `charge.refunded` and async payment events (no refund was made). The expiry path is verified (see Part 4B-4).
- **Second Supabase project:** recommended before the first real order (free tier allows two); not created (no purchase or paid project without approval). Preview and production stay separate because Production env vars are empty.
- Apple Pay and Google Pay on the hosted page, real phones and Safari: not verified (Chromium only).

## Part 4B-4 (6 Dec 2026): expiry verified, test data removed, security and archive checks
Verification level: **deployed preview + real Supabase + Stripe sandbox**.

### Stripe expiry (real webhook, not a timer)
- Hold `hold_c52a207f…` (2 units) was left unpaid; Stripe expired the session naturally (the MCP has no expire call). Stripe API afterwards: `status: expired`.
- Genuine `checkout.session.expired` event arrived at 23:39:15 UTC (13 s after expiry), `processed`, attempts 1, no error.
- Hold `released`; reservation `released`; stock unchanged at 4 (a reservation never decrements stock); orders still 1 (the earlier paid test), so **no order was created by the expiry**; `inventory_integrity()` had no errors.
- **Duplicate protection:** `claim_webhook_event` replay of both real event ids returned `duplicate`; no order, stock or reservation change.

### Test data removed (deleted, not flagged)
Order #1001 with items, the test customer and event, holds, reservations, inventory adjustments, webhook events, outbox rows, the waiting-list row, rate limits, the 3 audit rows, the test product with its variant, images and options, both test Auth users and the test admin row, and the scratch tokens. Verified after: **17 products, 48 variants, 0 orders, 0 order items, 0 customers, 0 holds, 0 reservations, 0 adjustments, 0 webhook events, 0 outbox, 0 waitlist, 0 audit rows, `sales_ledger` 0, `historical_orders` 0, admins 1 (founder), Auth users 1 (founder)**, no integrity errors. Revenue, VAT turnover (reads only paid live orders and the ledgers), customer counts and analytics therefore contain no test data. Stripe sandbox objects (test session, payment, event) remain in the sandbox account only; they carry no revenue and never reach live mode.

### Customer data security
- No Shopify customer, order, address, financial or export data in the working tree or any commit on any branch (checked by path and content patterns). The ignore rules cover `/private-exports/`, `*.customers.csv`, `*.orders.csv`. **No history rewrite is needed or proposed.**
- The archive lives in the private bucket `private-exports` (not public; admin-only policy). Verified: anonymous reads of the public and authenticated object URLs are refused, anonymous listing returns nothing, a non-admin customer was refused. It is not independent of the Supabase account: see the backup step in `docs/SHOPIFY_ARCHIVE_MANIFEST.md`.

### Shopify archive
`docs/SHOPIFY_ARCHIVE_MANIFEST.md`: 23 items, counts only. Exported: products (16), variants (29), inventory, collections (6), customers (19), consent, orders (4), sales, sessions, conversion, analytics, policies, pages, discounts, shipping, redirects (none exist). Partial: payment transactions, Judge.me (aggregate only), originals (repo copies). Not available: financial reports, payouts, billing invoices, theme zip. All manual steps are named.

### Founder authentication, Resend, production
- Founder user created and in `admins`. Dashboard: `/admin` and `/admin/launch` on the preview. Remaining owner steps: Auth Site URL and redirect URLs, a mailable path (team member or Resend SMTP), then the first magic link.
- Resend: blocked at the connector ("requires additional permissions"); smallest fix is to reconnect it with full access and start a new session. No domain, DNS or email was touched.
- Production separation, credentials, commercial decisions and launch order: `docs/PART4C_PREP.md`.

## Part 4C-1 (7 Dec 2026): Resend connected, sending domain created, email path wired (not yet verified)
Verification level: **deployed preview + real Supabase + real Resend account**; no email has been delivered.
- **Resend permissions:** working after the owner's reconnect (`list-domains` answers).
- **Sending domain:** `yaqeencollective.com` created in Resend (eu-west-1, open and click tracking off). Status **not verified**: the four records (`resend._domainkey`, `send` MX and TXT, `rsend` CNAME) are not in DNS because DNS changes need the owner's approval, and the domain is not on Vercel DNS. Records, Google Workspace safeguards (no change to root MX, root SPF or `google._domainkey`) and a conditional `_dmarc` are in `docs/EMAIL_SETUP.md`. Existing public DNS could not be read from the sandbox (proxy blocks DNS lookups), so the owner checks for an existing `_dmarc` and screenshots DNS before and after.
- **Adapter configured:** sending-only Resend key restricted to the domain, stored as a sensitive branch-scoped Preview variable; `EMAIL_FROM=Yaqeen Collective <support@yaqeencollective.com>`. The first copy of the key had two stray characters (my copy error); corrected.
- **Failure handling proven on the preview:** a waiting-list sign-up with a reserved fake address returned success to the visitor and the outbox recorded `failed` with the provider's message (not a crash, not a false "sent"). Test row removed afterwards.
- **Not done and why:** Supabase SMTP and Auth Site URL (no connector can edit Auth settings); founder magic link (needs SMTP, Site URL and the verified domain); order-confirmation and waiting-list delivery (needs the verified domain). All are in `docs/OWNER_CHECKLIST.md`.
- **Production project:** not created (could change the bill); plan in `docs/PART4C_PREP.md`.

## Part 4C-2 (7 Dec 2026): stock count, Shopify preservation, launch settings, AI foundations

| Area | State | Verification level |
|---|---|---|
| DNS provider | **GoDaddy** (ns13/ns14.domaincontrol.com); not Cloudflare/Vercel. Records not added (needs your go-ahead). Steps: `docs/EMAIL_SETUP.md` section 0 | DNS lookup |
| Resend key | Exposed key **revoked**. Vercel `RESEND_API_KEY` still holds the dead key, so nothing sends; you create a new sending-only key and paste it into Vercel. Domain not verified (waits for DNS) | Resend API |
| Founder sign-in | Needs your Supabase SMTP, Site URL and Redirect URL settings (checklist A). Not verified on a real device | none yet |
| Stock count | Mobile **Count stock** tab (photos, SKU, counted, filters, bulk save, history, CSV export/import preview). Uncounted variants are never purchasable. Pure helpers unit-tested (366 tests pass); admin e2e incl. axe at 390/768/1440 passes against fixtures | unit + local browser with fixtures. Bulk path not yet run against live Supabase |
| Catalogue reconciliation | Prices match Shopify; only quantities are missing (you supply them) | export comparison |
| Shopify archive | Judge.me 31/32 reviews, 50 store files listed, monthly finance summary, plus earlier exports. Payouts blocked (scope), invoices have no API. Encrypted backup script `scripts/backup-private-exports.sh` (you run it locally) | connector |
| Launch settings | UK only, 3.95, **free from 50** (copy now says "of £50 or more"), dispatch 1 to 3 working days, still `approved:false`. Policy review: `docs/LAUNCH_SETTINGS.md` (policy text not changed; 3 conflicts with UK rules, privacy and terms pages missing) | unit tests |
| AI foundations | Migration 014 (agents paused, caps 0, approvals one-way, attribution), `docs/AI_OPERATIONS.md`. No agent, no model call, no spend | real local Postgres (71 tests, mutation check passes) |
| Costs | Refreshed in `docs/COSTS.md`; minimum about £15-16, recommended about £34-36, against £25 Shopify | web search |

Nothing was purchased, no live payment, no DNS change, no merge to main, no Shopify cancellation, no customer email.

## Part 4C-3 (7 Dec 2026, evening): email live, redeploy, sign-in link sent

| Check | Result | Level |
|---|---|---|
| Resend domain `yaqeencollective.com` | **verified**; DKIM, SPF (MX + TXT on `send`) and the `rsend` CNAME all verified | Resend API |
| DMARC | **no `_dmarc` record was added** (it was the optional fifth). Public DNS lookups are blocked from the sandbox, so not independently checked. Add `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:support@yaqeencollective.com` (docs/EMAIL_SETUP.md section 1) | not verified |
| Redeploy | `RESEND_API_KEY` was updated after the last build, so the same commit was redeployed (READY) | Vercel API |
| Delivery to support@ | direct test, "Your sign-in link" (Supabase SMTP) and both app emails (contact acknowledgement and owner alert, outbox `sent`) all show **delivered** in Resend. SPF/DKIM/DMARC "PASS" in the mailbox headers is yours to eyeball ("Show original"): I cannot read the mailbox | deployed preview + Resend |
| Magic link | requested for support@yaqeencollective.com, redirect to the preview `/admin`; **delivered**. Sign-in itself needs you to click it | pending you |
| Database | Supabase London reachable from the deployed app; 17 products, 48 variants, **all 48 uncounted** (no Shopify quantities imported, as instructed); 0 orders; migrations 001 to 013 applied (014 deliberately not applied) | live database |
| Bulk stock path (DB side) | `adjust_inventory` run live inside a transaction that was rolled back: set from uncounted to 7, ledger row written, negative refused; afterwards still 48 uncounted, 0 ledger rows | live database, rolled back |
| Public availability | product page on the preview shows "Launching soon" and no "Add to bag"; delivery line reads "of £50 or more" | deployed preview |
| Not yet verified | the screen itself with a real sign-in and a real save (waits for your sign-in) | |

Test rows (one contact message, two outbox rows) were deleted afterwards. **Finding:** Vercel reports the team is on the **Hobby plan**, which is non-commercial; Pro ($20) is needed before real orders.

## Part 4D (7 Dec 2026, night): legal drafts, Insights, Growth, referral attribution

Full requirement-by-requirement status for Steps 24 to 27 (dashboard vs backend vs operational) and the preserved Steps 28 to 33 notes: **`docs/ROADMAP_24_33.md`**. Steps 28 to 33 were never written into the repo; the founder must paste the original text.

| Area | State | Verification level |
|---|---|---|
| Legal pages | Drafts in `data/legal.json` (privacy, terms, cookies, returns, shipping), `approved:false`; nothing public changes until you supply legal name, address, retention periods, date and approve. `docs/POLICIES_FOR_APPROVAL.md` | unit |
| Insights `/admin/insights` | revenue, months, channels, margin readiness, reviews, AI agents/approvals/spend limit with Approve/Reject and caps. Margin honestly "cannot be shown" (no costs entered); Shopify baseline empty live (`historical_orders` has 0 rows) | unit + fixture browser |
| Growth `/admin/growth` | creators (add, status), plan to Ramadan (add, done), per-creator orders/revenue/commission due. Wired to real tables via `/api/admin/growth`; **needs migration 015 applied** | unit + fixture browser; not live |
| Referral attribution | `?ref=code` stored 30 days in the browser (`ReferralCapture`), sent at checkout, passed to Stripe metadata, credited by the webhook only for Agreed/Active creators, once per order, never fails the webhook; revenue after refunds | unit (in-memory db); **not run against live Stripe** |
| Migration 015 | **Rewritten without any removal statements.** The first version used `drop policy if exists` inside a dynamic block, which is what the database tool flagged as destructive. Now: `create table if not exists`, `enable row level security`, policies created only if absent (checked in `pg_policies`), `revoke ... from anon`, seed `insert ... on conflict do nothing`. `tests/migration-safety.test.ts` fails if any drop/delete/truncate/update/cascade appears | real local Postgres (76 pass, re-run twice: no duplicate policies, no lost rows) |
| Backup before 015 | live tables checked (17 products, 48 variants, 31 reviews, 1 admin, 0 orders, 0 customers); rows the repo cannot recreate saved to git-ignored `private-exports/supabase/pre-015-snapshot.json`. Free tier has **no automatic backups**; everything else is reproducible from the repo (`seed-supabase.mjs`) and `private-exports/shopify/` | live read-only queries |
| Reviews | 31 of 32 Judge.me reviews in the database as **pending** (not shown) | live database |
| Shopify cancellation | gates and options in `docs/SHOPIFY_CANCELLATION.md`; connector needs re-sign-in | docs |
| Growth playbook | `docs/GROWTH_PLAYBOOK.md` (Ramadan timeline, creator terms, disclosure, outreach draft, cost control) | docs |

**Not built (honest list):** AI video/carousel generation, posting to Instagram/TikTok, Islamic reminders library (needs sourced, approved content), creator discovery tooling, personalised outreach agent, per-creator discount codes, expenses ledger, UTM visit attribution, any running agent or scheduler. No spend, no email, no payout.


## Part 4E (7 Dec 2026, night): unified reviews system, milestones M1 and M2
Full table in `docs/REVIEWS.md`. Added: migration 016 (additive; review_settings, review_requests, review_optouts, review_product_suggestions, review columns, private review-photos bucket) with real-Postgres tests (88 pass); pure libraries and 16 unit tests (rating maths, token hashing, request scheduling and suppression, moderation screen, product suggestions, Google links); `/reviews` page (distribution, filters, expandable text, how we handle reviews, Google buttons only when `GOOGLE_PLACE_ID` is set); product page rating now product-specific and "Verified purchase" only where genuine; home band wording corrected; "Publish all imported reviews" button in People. Verified in a local production build with temporary sample reviews at 390 and 1440 (no overflow, no console errors, filters and `?product=` deep link work); sample data removed afterwards. **Not applied to the live database, not deployed, no Google call, no email.** Official Google profile not found: needs your Place ID.


## Part 4F (7 Dec 2026, night): migrations 015 and 016 applied, reviews published, Google deferred, first operational agent

**Owner decisions applied:** Google Reviews deferred (no Google work, buttons stay hidden); 015 and 016 applied; the 31 recovered reviews published after privacy and moderation checks; the product review system and post-delivery requests preserved; Shopify not reconnected.

| Item | State | Verification level |
|---|---|---|
| Migration 015 (creators, content plan, 11 Ramadan checkpoints) | **applied live**; re-run safe; no removal statements | live database + real Postgres |
| Migration 016 (review system tables, private photo bucket) | **applied live**; requests stay off (`requests_enabled=false`) | live database + real Postgres |
| Backup before applying | git-ignored snapshot `private-exports/supabase/pre-015-snapshot.json` (settings, admin, size guide, counts) | live read-only queries |
| Reviews | **29 published, 2 held**: one with a single-letter body ("H") and one exact store-level duplicate (Suleiman). Both stay pending for your decision; none was held for being critical. The 32nd Judge.me review needs a CSV | live database; audit_log records the publish |
| Public display | the deployed preview's `/reviews` (commit 00903c2) shows **29 customer reviews, 28 five-star and 1 four-star (displayed as 5.0)**, the product filter and the "how we handle reviews" text; no "Verified purchase" label appears (none were marked verified at source). The 2 held reviews are not shown | deployed preview (fetched through the Vercel bypass) |
| **Weekly insights agent** | **operational by rules, £0**: `lib/agents/{schedule,digest,data,runner}.ts`, `/api/cron/agents`, `vercel.json`, Insights Run now / On-Off / "Run every Monday" / reports with a to-do list | unit (15), real Postgres (row shapes, one-way approval, zero spend), fixture browser (admin e2e 62 of 62). **Not run on the live database; the cron has not fired** |
| Model agents (content, creators, wholesale, ramadan) | **not operational**: labelled "Needs an AI model", refuse to run, cannot be scheduled; need a provider key and a spend cap you approve | unit |

**What the weekly agent honestly does today:** with 0 orders, 0 subscribers and 48 uncounted variants, it will tell you to count stock, approve legal pages and shipping, and finish the plan tasks due, and it will say there are no sales. It becomes more useful with real orders and enquiries. It is a workload reducer, not yet a revenue generator; revenue agents (creator outreach, content, wholesale) need a model and approved spend, and the shop must be live to convert anything.

**Owner actions:** add `CRON_SECRET` in Vercel (**Production only**, see `docs/CRON_SETUP.md`) and redeploy; press On and "Run every Monday" in Insights; decide the model provider and a monthly cap for content/outreach agents; Vercel Hobby to Pro before real orders; `_dmarc` TXT at GoDaddy; legal details to approve `data/legal.json`; count stock; paste the original Steps 28 to 33 text; decide the 2 held reviews.
