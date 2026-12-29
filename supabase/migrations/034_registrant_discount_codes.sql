-- 034: one personal, single-use £5 code per Winter Collection registrant (redeemable against the standard price only; never on pre-order pricing).
-- Additive and re-runnable. The code is stored on the registration row (admin-only table, RLS already on). No data is deleted.
alter table public.waitlist_entries
  add column if not exists discount_code text check (discount_code is null or discount_code ~ '^[A-Z0-9-]{8,40}$'),
  add column if not exists discount_pence integer check (discount_pence is null or discount_pence between 1 and 100000),
  add column if not exists discount_started_at timestamptz,
  add column if not exists discount_redeemed_at timestamptz,
  add column if not exists discount_order_id uuid references public.orders(id) on delete set null;
create unique index if not exists waitlist_discount_code_idx on public.waitlist_entries (discount_code) where discount_code is not null;

-- Existing live registrations get a personal code (nothing is emailed by this statement).
update public.waitlist_entries
   set discount_code = 'WINTER-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5)) || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5)),
       discount_pence = 500
 where campaign = 'winter-drop' and discount_code is null and erased_at is null and email is not null;
