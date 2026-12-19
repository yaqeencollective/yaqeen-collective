# Database runbook (Supabase / PostgreSQL)

Status (6 Dec 2026): migrations 001-013 run cleanly **in order on a stock PostgreSQL cluster** (`tests/db/supabase-stubs.sql` stands in for Supabase's `auth`/`storage` schemas and roles) **and have been applied to a real Supabase project** (London, ref `pfeabqpmnkjlfrkwynpc`, created for this purpose and empty beforehand) through the official Supabase connector. On that project: security advisor clean apart from two accepted warnings (below), RLS and admin permissions checked by role simulation, `inventory_integrity()` clean, catalogue seeded add-only (17 products, 48 variants, 19 images, 13 collections, no stock numbers). **Not yet verified through the running app** (real sign-in, service-role reads/writes from the deployed site): the service-role key has not been given to Vercel.

## What the tests do and do not prove

| Claim | Evidence | Limit |
|---|---|---|
| The 001→009 chain applies without error on an empty database | `tests/pg/helpers.ts` applies every file in order for every run | Stock Postgres, not Supabase's fork: extensions, `auth.users` columns and storage policies are stubbed |
| Stock can never be oversold under parallel checkouts | `tests/pg/concurrency.test.ts`: real parallel connections (pg pool) racing `reserve_stock`, `commit_checkout`, `adjust_inventory`; `bash scripts/pg-test.sh --mutate` removes the row lock and the tests **fail**, proving they can detect it | PGlite (the in-process engine in other tests) cannot prove concurrency and is not used for it |
| Webhook replays/duplicates/out-of-order events are safe | `tests/pg/webhook.test.ts` (idempotent orders, duplicate-event claim, lapsed hold release, partial/over refund) | Uses synthetic Stripe events, not Stripe itself |
| RLS: anonymous and signed-in non-admin users cannot read/write private tables | `tests/pg/security.test.ts` runs as the real roles with the migrations' own grants | The stubs reproduce Supabase's default grants; confirm once with the checks below on the live project |
| Upgrading a project that already holds data from 007 to 008 | 008 is written to be re-runnable and to refuse with a clear message rather than corrupt (see pre-flight) | **Not exercised against a populated database**: run it on a copy first |

## Apply order

Run each file in the Supabase **SQL Editor**, one at a time, in this order, reading any error before moving on. Each file is wrapped in a transaction where it can be; 008 is a single transaction, so it either fully applies or leaves nothing behind.

| File | Purpose |
|---|---|
| 001_initial_schema.sql | products, variants, images, collections, site content, size guides |
| 002_dashboard_foundation.sql | `admins` allow-list + `is_admin()`, admin-only writes, product status/kind/metadata, media tables, public buckets `product-images`, `site-media` |
| 003_growth_foundation.sql | subscribers, consent events, offers, discount codes |
| 004_pipelines_and_campaigns.sql | enquiries, ramadan interest, gift invites |
| 005_measurement_and_integrations.sql | analytics events, `webhook_events`, audit log |
| 006_image_roles.sql | image roles |
| 007_winter_gifting_launch.sql | waiting list, gift boxes, `reserve_stock` / `commit_reservation` / `release_reservation`, checkout holds, order bundles, email outbox, launch planning |
| 008_independent_commerce.sql | order lifecycle, order items, customers, stock ledger, incoming stock, refunds, reviews, contact messages, rate limits, private `media-originals` bucket, `inventory_integrity()` |
| 009_vat_monitoring.sql | `sales_ledger` (non-website sales for the VAT turnover monitor, admin-only RLS) and per-unit supplier VAT / import VAT columns on `launch_items`. Re-runnable, additive, touches no existing data. Applied to the Supabase project above |
| 010_function_search_path.sql | Pins `search_path = public` on the 17 stock/order/webhook/rate-limit functions (the security advisor's mutable-search-path warning). Leaves `is_admin()` alone on purpose |
| 011_collection_occasion.sql | `collections.occasion boolean default false` (the catalogue and adapter already had it; the schema did not, so occasion collections would have been lost on the Supabase provider) |
| 012_private_stock.sql | Exact stock is private. Revokes table-level `select` on `product_variants` from `anon` and `authenticated` and grants only the public columns (id, product_id, title, price, compare-at price, options, available, position). `inventory_quantity`, `sku` and `stripe_price_id` are readable by the service role and by administrators through the server only. A column added to `product_variants` later is **not** public until it is granted here on purpose. Applied to the live project and proven over the real REST API (permission denied for anon and customers) |
| 013_private_exports.sql | Private `private-exports` bucket (not public; admin-only policy `exports_admin_all`) for the Shopify history archive and other business exports. Verified: admin upload works; anon read, the public URL, anon upload and a non-admin customer are all refused |

Nothing in any migration switches purchasing on.

### Live-project notes (6 Dec 2026)
- **Advisor warnings accepted:** two `SECURITY DEFINER` warnings on `is_admin()`. It must run as definer to read the `admins` table inside RLS policies; it returns only a boolean for the caller's own `auth.uid()`. Every other function is service-role only (execute revoked from `anon` and `authenticated`).
- **Public variant stock (resolved, migration 012):** the public can read prices and an `available` flag, never `inventory_quantity`, `sku` or `stripe_price_id` (column privileges, verified over the live API). The product page shows availability states and a single "Low stock in this size" flag computed on the server (`publicProduct()` in `src/lib/commerce/public.ts`); the checkout 409 message no longer states a count. Exact counts exist only in server logic and the founder dashboard.
- **Stock is unset:** the seed writes no stock and no SKUs, so every variant is "untracked" (sellable if flagged available). Real counts come from the owner via the dashboard or `adjust_inventory`; none were invented.
- **Image URLs are relative** (`/media/products/...`) because the site serves them itself; there is no upload in the connector, so nothing is in Storage yet (`docs/SHOPIFY_EXIT.md`, media step).
- **One project for now:** preview and production would share this project. Production env vars are deliberately empty; create a second project at launch (the free tier allows two) rather than pointing production here.

### 008 pre-flight (only matters if the project already holds data)

008 raises a clear error and applies nothing if:
- two variants of the same product share a title (it adds a unique `(product, title)` index so a re-seed can never orphan stock). Find them: `select product_id, title, count(*) from product_variants group by 1,2 having count(*) > 1;` then rename.
- any variant has a negative `inventory_quantity` (it adds a check constraint). Find them: `select id, inventory_quantity from product_variants where inventory_quantity < 0;` then set the true count.

It also replaces the old 5-argument `commit_checkout` with a version taking the full Stripe details, and adds `fulfilment_status`/`payment_status` while back-filling them from the old `status`. If a deployed site is calling the old function at the moment you apply it, deploy the new code first or apply during a quiet moment: checkout is not live today, so there is no live traffic to break.

### Recommended dry run (isolated, free)

1. Create a **second** Supabase project called `yaqeen-staging` (free tier). Apply 001-008. Seed (`node scripts/seed-supabase.mjs --apply`). Run `npm run health` against it. Point the Vercel **Preview** environment at it.
2. When it behaves, repeat on the production project. Production never sees an untested migration.
3. To test an upgrade of populated data: in the production project take a backup first (Dashboard → Database → Backups; on the free tier use `pg_dump` from your terminal), restore it into the staging project, then apply the new migration there.

### Rollback

Migrations are additive; there is no automatic "down". Safe rollback is **restore from backup**: Supabase Pro has daily backups with point-in-time recovery as an optional add-on; on the free tier take a manual `pg_dump` before each migration. Because 008 is one transaction, a failed 008 needs no rollback.

## Verify after applying (copy into the SQL Editor)

```sql
-- every public table has row-level security ON (expect zero rows)
select tablename from pg_tables where schemaname = 'public' and not rowsecurity;

-- anonymous visitors can read only the public catalogue (expect no private tables listed)
select table_name from information_schema.role_table_grants
 where grantee = 'anon' and table_schema = 'public' and privilege_type in ('INSERT','UPDATE','DELETE');

-- the integrity report (expect zero rows with n > 0 on a fresh load)
select * from inventory_integrity();

-- you are the only admin
select email from admins;

-- buckets: product-images and site-media public, media-originals private
select id, public from storage.buckets order by id;
```
If the second query lists anything, or the first lists a table that stores customer or order data, stop and fix before connecting the site.

## Security model in one page

- **Browser** uses the anon key only. Row-level security allows reading the public catalogue, approved reviews and public site content; nothing else.
- **Server** (API routes, webhook) uses the service-role key from Vercel's environment. It is never `NEXT_PUBLIC_`, never in the repository, and `npm run health` fails if a secret-shaped value is committed.
- **Admin** = `admins` allow-list. Every `/api/admin/*` route calls `requireAdmin` (bearer token checked against `auth` and the allow-list). Writes go through validators and `audit_log`.
- **Sensitive functions** (`reserve_stock`, `commit_checkout`, `adjust_inventory`, `record_refund`, `claim_webhook_event`, `hit_rate_limit`, `inventory_integrity`) are revoked from `public`, `anon` and `authenticated` and callable only with the service role.
- **Inputs** are validated on the server (`parse*` functions, request-size caps on checkout, contact and waiting-list, field-length limits in the parsers of the other forms, UUID checks, byte-sniffed image uploads), then parameterised through the Supabase client or SQL functions; there is no string-built SQL.
- **Abuse:** DB-backed rate limits on public forms and checkout (fail open if the database is unreachable, so a database fault never blocks a customer from buying; the webhook and stock functions remain the integrity layer).
- **PII retention:** gift messages purge after 90 days (`purge_gift_messages`); customer exports never enter git.

## Backups and recovery

- Free tier: no automatic backups. Run `pg_dump` monthly and before each migration, store off GitHub.
- Pro tier: daily backups included (check current retention on Supabase's pricing page).
- Orders can also be rebuilt from Stripe (the source of payment truth) via the dashboard's event log if needed.

## Scripts that touch the database

| Script | Default | Writes? |
|---|---|---|
| `node scripts/seed-supabase.mjs` | dry run, prints target host | only with `--apply`; add-only; never deletes, never changes stock/SKU/availability of existing products |
| `node scripts/shopify-import.mjs <kind> <file>` | dry run | only with `--apply` |
| `node scripts/migrate-shopify-media.mjs --supabase` | local download only | uploads to Storage with `--supabase` |
| `npm run health` | read-only | never |
