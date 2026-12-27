-- 032: pre-order capacity ledger (additive; NOT APPLIED; needs founder approval). Prepares paid pre-orders in Stripe TEST mode only.
-- A pre-order may only be accepted while the capacity the founder set for that exact colour and size has room. The count and the check happen in ONE
-- statement (a row lock), so two buyers can never both take the last unit. Allocation is released when a checkout expires or an order is refunded or
-- cancelled. Nothing here takes money; it only counts. Customer-facing availability is never promised for free waiting-list registrations.
create table if not exists public.preorder_capacity (
  campaign text not null check (campaign ~ '^[a-z0-9][a-z0-9-]{0,40}$'),
  colour text not null check (length(colour) between 1 and 30),
  size text not null check (length(size) between 1 and 10),
  capacity integer not null default 0 check (capacity >= 0),
  allocated integer not null default 0 check (allocated >= 0 and allocated <= capacity),
  updated_at timestamptz not null default now(),
  primary key (campaign, colour, size)
);
create table if not exists public.preorder_allocations (
  id bigint generated always as identity primary key,
  campaign text not null, colour text not null, size text not null,
  quantity integer not null check (quantity between 1 and 5),
  checkout_ref text not null check (length(checkout_ref) between 8 and 120),     -- the hold / Stripe session reference: makes allocation idempotent
  status text not null default 'held' check (status in ('held','confirmed','released')),
  created_at timestamptz not null default now(),
  unique (checkout_ref)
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

-- Atomically take `qty` units. Returns true if allocated (or if this checkout_ref already holds them: idempotent), false if there is no room.
create or replace function public.preorder_allocate(p_campaign text, p_colour text, p_size text, p_qty integer, p_ref text) returns boolean
language plpgsql security definer set search_path = public as $$
declare existing text; ok integer;
begin
  select status into existing from preorder_allocations where checkout_ref = p_ref;
  if existing in ('held','confirmed') then return true; end if;
  update preorder_capacity set allocated = allocated + p_qty, updated_at = now()
   where campaign = p_campaign and colour = p_colour and size = p_size and allocated + p_qty <= capacity;
  get diagnostics ok = row_count;
  if ok = 0 then return false; end if;
  insert into preorder_allocations (campaign, colour, size, quantity, checkout_ref) values (p_campaign, p_colour, p_size, p_qty, p_ref)
    on conflict (checkout_ref) do update set status = 'held';
  return true;
end $$;
create or replace function public.preorder_release(p_ref text) returns boolean
language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select * into a from preorder_allocations where checkout_ref = p_ref and status in ('held','confirmed') for update;
  if not found then return false; end if;
  update preorder_capacity set allocated = greatest(0, allocated - a.quantity), updated_at = now() where campaign = a.campaign and colour = a.colour and size = a.size;
  update preorder_allocations set status = 'released' where id = a.id;
  return true;
end $$;
revoke all on function public.preorder_allocate(text, text, text, integer, text), public.preorder_release(text) from public, anon, authenticated;
