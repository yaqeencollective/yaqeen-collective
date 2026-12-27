-- 032: pre-order capacity per variant (additive; NOT APPLIED; needs founder approval). Prepares paid pre-orders in Stripe TEST mode only.
-- The existing stock system already treats a product with preorder_enabled = true as "demand counted, never drawn from stock". What it lacks is a LIMIT.
-- This adds one: the founder sets how many units of each exact variant (colour and size) may be pre-ordered. Counting and checking happen in one
-- locked statement per variant, all-or-nothing for a basket, idempotent per checkout reference, so two buyers can never both take the last unit and a
-- retried request never counts twice. Nothing here takes money. No existing table, column or function is modified or replaced.
create table if not exists public.preorder_capacity (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  capacity integer not null default 0 check (capacity >= 0),
  allocated integer not null default 0 check (allocated >= 0 and allocated <= capacity),
  updated_at timestamptz not null default now()
);
create table if not exists public.preorder_allocations (
  checkout_ref text not null check (length(checkout_ref) between 8 and 120),     -- the stock-hold reference: makes allocation idempotent
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity between 1 and 5),
  status text not null default 'held' check (status in ('held','released')),
  created_at timestamptz not null default now(),
  primary key (checkout_ref, variant_id)
);
alter table public.preorder_capacity enable row level security;
alter table public.preorder_allocations enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='preorder_capacity' and policyname='preorder_capacity_admin_all') then
    create policy preorder_capacity_admin_all on public.preorder_capacity for all using (private.is_admin()) with check (private.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='preorder_allocations' and policyname='preorder_allocations_admin_all') then
    create policy preorder_allocations_admin_all on public.preorder_allocations for all using (private.is_admin()) with check (private.is_admin());
  end if;
end $$;
revoke all on public.preorder_capacity, public.preorder_allocations from anon, authenticated;

-- p_items: [{"variant_id": "...", "quantity": n}]. Returns {"ok": true} or {"ok": false, "reason": "no_capacity_set"|"no_room"|"bad_input", "variant_id": "..."}.
-- Only variants of products with preorder_enabled are limited; any other variant in the basket is ignored here (the normal stock hold covers it).
create or replace function public.preorder_allocate(p_ref text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare want record; cap record; n integer;
begin
  if p_ref is null or length(p_ref) < 8 or p_items is null or jsonb_typeof(p_items) <> 'array' then return jsonb_build_object('ok', false, 'reason', 'bad_input'); end if;
  if exists (select 1 from preorder_allocations where checkout_ref = p_ref and status = 'held') then return jsonb_build_object('ok', true); end if;   -- idempotent
  for want in
    select (i->>'variant_id')::uuid as variant_id, sum((i->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) i group by 1 order by 1                                                       -- fixed order: no deadlocks
  loop
    if want.quantity is null or want.quantity < 1 or want.quantity > 5 then return jsonb_build_object('ok', false, 'reason', 'bad_input', 'variant_id', want.variant_id); end if;
    if not coalesce((select p.preorder_enabled from products p join product_variants pv on pv.product_id = p.id where pv.id = want.variant_id), false) then continue; end if;
    select * into cap from preorder_capacity where variant_id = want.variant_id for update;
    if not found then raise exception 'no_capacity_set:%', want.variant_id using errcode = 'P0001'; end if;
    if cap.allocated + want.quantity > cap.capacity then raise exception 'no_room:%', want.variant_id using errcode = 'P0001'; end if;
    update preorder_capacity set allocated = allocated + want.quantity, updated_at = now() where variant_id = want.variant_id;
    insert into preorder_allocations (checkout_ref, variant_id, quantity) values (p_ref, want.variant_id, want.quantity)
      on conflict (checkout_ref, variant_id) do update set status = 'held', quantity = excluded.quantity;
  end loop;
  return jsonb_build_object('ok', true);
exception when sqlstate 'P0001' then
  -- the raise rolls back every update made in this call, so a refused basket changes nothing
  return jsonb_build_object('ok', false, 'reason', split_part(sqlerrm, ':', 1), 'variant_id', split_part(sqlerrm, ':', 2));
end $$;

-- Returns the units for a checkout (expired checkout, refund, cancellation). Safe to call twice.
create or replace function public.preorder_release(p_ref text) returns integer
language plpgsql security definer set search_path = public as $$
declare a record; n integer := 0;
begin
  for a in select * from preorder_allocations where checkout_ref = p_ref and status = 'held' order by variant_id for update loop
    update preorder_capacity set allocated = greatest(0, allocated - a.quantity), updated_at = now() where variant_id = a.variant_id;
    update preorder_allocations set status = 'released' where checkout_ref = a.checkout_ref and variant_id = a.variant_id;
    n := n + a.quantity;
  end loop;
  return n;
end $$;
revoke all on function public.preorder_allocate(text, jsonb), public.preorder_release(text) from public, anon, authenticated;
grant execute on function public.preorder_allocate(text, jsonb), public.preorder_release(text) to service_role;
