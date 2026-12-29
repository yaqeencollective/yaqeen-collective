drop index if exists public.waitlist_discount_code_idx;
alter table public.waitlist_entries drop column if exists discount_order_id, drop column if exists discount_redeemed_at, drop column if exists discount_started_at, drop column if exists discount_pence, drop column if exists discount_code;
