-- 009 — VAT turnover monitoring and VAT in product costs.
--
-- Yaqeen is NOT VAT-registered. Nothing here registers the business, collects VAT or changes a price. It lets the founder watch rolling
-- 12-month taxable turnover against the VAT registration threshold and cost products honestly (supplier and import VAT are real costs
-- while unregistered). Thresholds live in site_content 'config.vat' (editable), never in SQL.
--
-- Additive and re-runnable. Apply after 008. Nothing in this file switches anything on.

begin;

-- Sales that are NOT already held elsewhere. Website sales are read from `orders`; Shopify history from `historical_orders`; this table
-- holds TikTok Shop, wholesale, in-person and other sales (and any Shopify total typed in before the order import has run).
create table if not exists sales_ledger (
  id            uuid primary key default gen_random_uuid(),
  channel       text not null,
  external_ref  text not null check (length(external_ref) between 1 and 120),
  sold_on       date not null,
  -- GBP pence the customer paid for goods and delivery, without VAT (there is none while unregistered). Negative = refund or credit note.
  amount_pence  integer not null check (amount_pence <> 0 and abs(amount_pence) <= 1000000000),
  -- standard and zero-rated count towards taxable turnover; exempt and outside-the-scope do not.
  treatment     text not null default 'standard' check (treatment in ('standard','zero','exempt','outside')),
  note          text check (note is null or length(note) <= 300),
  source        text not null default 'manual' check (source in ('manual','import')),
  created_by    text,
  created_at    timestamptz not null default now(),
  -- Website sales can never be typed in: they come from `orders`, so one sale can never be counted twice.
  constraint sales_ledger_channel_check check (channel in ('shopify','tiktok_shop','wholesale','in_person','other')),
  -- The same channel and reference is one sale. (The app also normalises case, spaces and a leading '#' before inserting.)
  constraint sales_ledger_channel_ref_key unique (channel, external_ref)
);
create index if not exists sales_ledger_sold_on_idx on sales_ledger (sold_on desc);

alter table sales_ledger enable row level security;
drop policy if exists "sales_ledger_admin_all" on sales_ledger;
create policy "sales_ledger_admin_all" on sales_ledger for all using (is_admin()) with check (is_admin());
revoke all on sales_ledger from anon;

-- Supplier VAT and import VAT per unit. While the business is unregistered neither can be reclaimed, so both are part of the real landed cost.
-- Once registered (config.vat.registered = true) recoverable input VAT is left out of cost by the application.
alter table launch_items
  add column if not exists supplier_vat_per_unit_pence integer not null default 0 check (supplier_vat_per_unit_pence >= 0),
  add column if not exists import_vat_per_unit_pence   integer not null default 0 check (import_vat_per_unit_pence >= 0);

commit;
