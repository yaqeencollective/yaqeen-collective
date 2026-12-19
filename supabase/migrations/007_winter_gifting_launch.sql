-- 007 — Winter collection, Build Your Own Gift Box, waiting list, shared-SKU stock, Ramadan launch planning.
-- Run after 001-006. Safe to re-run. Nothing here switches purchasing on: lifecycle defaults to 'live' only for rows that
-- already exist; every new launch product is inserted as 'coming_soon' with purchasable = false.
-- All tables are server/admin only (RLS on, admin policy). Public pages read through server routes with the service role.

-- ─── 1. Catalogue: lifecycle, pre-order switch, gifting attributes ──────────────────────────────────────────────

alter table products
  add column if not exists lifecycle          text    not null default 'live'  check (lifecycle in ('concept','coming_soon','launching_soon','live')),
  add column if not exists purchasable        boolean not null default true,    -- hard gate: false keeps even a live product un-buyable
  add column if not exists preorder_enabled   boolean not null default false,   -- pre-order only ever when explicitly true
  add column if not exists low_stock_threshold integer not null default 3,
  add column if not exists provisional_price  jsonb,                            -- { "min": "54.99", "max": "59.99" } while unsourced
  add column if not exists preview            boolean not null default false,   -- photographs are concept previews
  add column if not exists gift_category      text check (gift_category in ('quran','prayer_mat','kufi','shemagh','thobe','djellaba','hijab','abaya')),
  add column if not exists pack_units         numeric(6,2) check (pack_units is null or pack_units > 0);

-- ─── 2. Waiting list ────────────────────────────────────────────────────────────────────────────────────────────

create table if not exists waitlist_entries (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('product','gift_box')),
  email         text not null check (email = lower(email)),
  product_handle text,
  product_title text,
  colour        text,
  size          text,
  gift          jsonb,                           -- server-resolved selection: box, preset, items, message, provisional total, capacity
  consent       boolean not null default false,  -- marketing consent, a SEPARATE explicit tick. Registering interest never implies it.
  consent_text  text,
  source        text not null default 'other',
  dedupe_key    text not null,
  status        text not null default 'active' check (status in ('active','notified','converted','unsubscribed','removed')),
  created_at    timestamptz not null default now(),
  notified_at   timestamptz,
  unique (email, dedupe_key)
);
create index if not exists waitlist_product_idx on waitlist_entries (product_handle, created_at desc);
create index if not exists waitlist_created_idx on waitlist_entries (created_at desc);

-- ─── 3. Gift boxes, presets and settings (dashboard-editable) ───────────────────────────────────────────────────

create table if not exists gift_boxes (
  id             text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,40}$'),
  title          text not null,
  blurb          text,
  price_pence    integer not null default 0 check (price_pence >= 0),
  capacity_units integer not null check (capacity_units > 0),
  max_items      integer check (max_items is null or max_items > 0),
  purchasable    boolean not null default false,
  stock_variant_id uuid references product_variants(id) on delete set null,   -- optional packaging SKU
  measured       boolean not null default false,  -- false until checked against real samples
  dimensions     text,
  position       integer not null default 0,
  active         boolean not null default true
);

create table if not exists gift_presets (
  key        text primary key check (key ~ '^[a-z0-9][a-z0-9-]{0,40}$'),
  title      text not null,
  blurb      text,
  audience   text not null default 'men' check (audience in ('men','women','couples')),
  status     text not null default 'coming_soon' check (status in ('live','coming_soon')),
  box_id     text not null references gift_boxes(id) on delete restrict,
  items      jsonb not null default '[]',        -- [{ category, productHandle?, options?, quantity? }]
  sort       integer not null default 100,
  updated_at timestamptz not null default now()
);

create table if not exists gift_settings (
  id                 boolean primary key default true check (id),     -- single row
  purchasing_enabled boolean not null default false,                   -- master switch for gift boxes
  message_max        integer not null default 240 check (message_max between 40 and 600),
  tiers              jsonb not null default '[]',                      -- [{ minItems, percent }]; empty = no bundle saving is ever shown
  categories         jsonb not null default '[]'                       -- per-category limits
);
insert into gift_settings (id) values (true) on conflict do nothing;

-- ─── 4. Shared-SKU stock: reservations, checkout holds, order bundles ───────────────────────────────────────────

create table if not exists checkout_holds (
  ref               text primary key,
  cart              jsonb not null,               -- the fully re-priced cart: { lines: [...], bundles: [{ boxId, presetKey, copies, components, message, unitPence, savingPence }] }
  total_pence       integer not null check (total_pence >= 0),
  currency          text not null default 'GBP',
  status            text not null default 'held' check (status in ('held','completed','expired','released')),
  stripe_session_id text unique,
  expires_at        timestamptz not null,
  created_at        timestamptz not null default now()
);

create table if not exists stock_reservations (
  id          bigint generated always as identity primary key,
  ref         text not null,
  variant_id  uuid not null references product_variants(id),
  quantity    integer not null check (quantity > 0),
  status      text not null default 'held' check (status in ('held','committed','released','expired')),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now(),
  unique (ref, variant_id)
);
create index if not exists stock_res_held_idx on stock_reservations (variant_id) where status = 'held';

-- 001 created `orders` with other column names, so 005's `create table if not exists orders` was a silent no-op. The webhook path
-- (commit_checkout) writes the 005 shape, so make sure those columns exist whichever migration created the table.
alter table orders
  add column if not exists total_pence    integer not null default 0,
  add column if not exists shipping_pence integer not null default 0,
  add column if not exists discount_pence integer not null default 0,
  add column if not exists items          jsonb   not null default '[]',
  add column if not exists first_order    boolean,
  add column if not exists creator_ref    text;

create table if not exists order_bundles (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders(id) on delete cascade,
  box_id      text not null,
  preset_key  text,
  copies      integer not null default 1 check (copies > 0),
  components  jsonb not null,                    -- [{ variantId, productHandle, title, variantTitle, category, quantity, unitPence }]
  message     text,                              -- the personal gift message (personal data: admin only, purge after delivery)
  unit_pence  integer not null,
  saving_pence integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists order_bundles_order_idx on order_bundles (order_id);

-- Units a variant can still sell: tracked stock minus unexpired holds. NULL = untracked (not limited).
create or replace function available_units(p_variant uuid, p_exclude_ref text default null)
returns integer language sql stable as $$
  select case when v.inventory_quantity is null then null
              else v.inventory_quantity - coalesce((
                select sum(r.quantity) from stock_reservations r
                where r.variant_id = v.id and r.status = 'held' and r.expires_at > now()
                  and (p_exclude_ref is null or r.ref <> p_exclude_ref)), 0)::integer
         end
  from product_variants v where v.id = p_variant
$$;

-- Reserves stock for a whole cart atomically: all lines or none. Variant rows are locked in id order, so two carts that
-- share a SKU (a shemagh alone and a shemagh inside a gift box) serialise instead of both succeeding. Idempotent per ref.
create or replace function reserve_stock(p_ref text, p_items jsonb, p_ttl_minutes integer default 30)
returns jsonb language plpgsql as $$
declare
  want record; v record; avail integer; shortfalls jsonb := '[]'::jsonb;
begin
  if p_ref is null or length(p_ref) = 0 then return jsonb_build_object('ok', false, 'error', 'missing_ref'); end if;
  if exists (select 1 from stock_reservations where ref = p_ref and status = 'held' and expires_at > now()) then
    return jsonb_build_object('ok', true, 'ref', p_ref, 'idempotent', true);
  end if;

  for want in
    select (i->>'variant_id')::uuid as variant_id, sum((i->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) i group by 1 order by 1
  loop
    if want.quantity is null or want.quantity < 1 then
      return jsonb_build_object('ok', false, 'error', 'bad_quantity');
    end if;
    select pv.id, pv.inventory_quantity, pv.available, p.lifecycle, p.purchasable, p.status, p.preorder_enabled
      into v
      from product_variants pv join products p on p.id = pv.product_id
      where pv.id = want.variant_id
      for update of pv;
    if not found then
      shortfalls := shortfalls || jsonb_build_array(jsonb_build_object('variant_id', want.variant_id, 'wanted', want.quantity, 'available', 0, 'reason', 'unknown'));
    elsif v.lifecycle <> 'live' or not v.purchasable or v.status <> 'active' then
      shortfalls := shortfalls || jsonb_build_array(jsonb_build_object('variant_id', want.variant_id, 'wanted', want.quantity, 'available', 0, 'reason', 'not_for_sale'));
    elsif not v.available and not v.preorder_enabled then
      shortfalls := shortfalls || jsonb_build_array(jsonb_build_object('variant_id', want.variant_id, 'wanted', want.quantity, 'available', 0, 'reason', 'sold_out'));
    elsif v.inventory_quantity is not null and not v.preorder_enabled then
      avail := available_units(v.id);
      if avail < want.quantity then
        shortfalls := shortfalls || jsonb_build_array(jsonb_build_object('variant_id', want.variant_id, 'wanted', want.quantity, 'available', greatest(avail, 0), 'reason', 'insufficient'));
      end if;
    end if;
  end loop;

  if jsonb_array_length(shortfalls) > 0 then
    return jsonb_build_object('ok', false, 'shortfalls', shortfalls);
  end if;

  -- A stale, expired hold for the same ref must not block a fresh one.
  delete from stock_reservations where ref = p_ref and status in ('expired','released');
  insert into stock_reservations (ref, variant_id, quantity, expires_at)
    select p_ref, (i->>'variant_id')::uuid, sum((i->>'quantity')::integer)::integer, now() + make_interval(mins => greatest(1, p_ttl_minutes))
    from jsonb_array_elements(p_items) i group by 1, 2;
  return jsonb_build_object('ok', true, 'ref', p_ref);
end $$;

create or replace function release_reservation(p_ref text)
returns integer language sql as $$
  with r as (update stock_reservations set status = 'released' where ref = p_ref and status = 'held' returning 1)
  select count(*)::integer from r
$$;

create or replace function expire_reservations()
returns integer language sql as $$
  with r as (update stock_reservations set status = 'expired' where status = 'held' and expires_at <= now() returning 1)
  select count(*)::integer from r
$$;

-- Turns held stock into sold stock (decrements tracked inventory). Idempotent. A hold that expired before payment finished is
-- re-checked against current stock instead of being trusted: if the units went elsewhere the result says so (needs a refund).
create or replace function commit_reservation(p_ref text)
returns jsonb language plpgsql as $$
declare
  r record; avail integer; oversold jsonb := '[]'::jsonb; committed integer := 0;
begin
  for r in
    select sr.id, sr.variant_id, sr.quantity, sr.status, sr.expires_at
    from stock_reservations sr where sr.ref = p_ref order by sr.variant_id
  loop
    if r.status = 'committed' then continue; end if;
    perform 1 from product_variants where id = r.variant_id for update;
    if (select inventory_quantity from product_variants where id = r.variant_id) is null then
      update stock_reservations set status = 'committed' where id = r.id;
      committed := committed + 1;
      continue;
    end if;
    if (select p.preorder_enabled from products p join product_variants pv on pv.product_id = p.id where pv.id = r.variant_id) then
      update stock_reservations set status = 'committed' where id = r.id;  -- pre-order demand is counted, never drawn from stock
      committed := committed + 1;
      continue;
    end if;
    if r.status = 'held' and r.expires_at > now() then
      avail := 1;  -- our own live hold already reserves these units
    else
      avail := available_units(r.variant_id, p_ref) - r.quantity;  -- expired/released: needs fresh stock
    end if;
    if avail < 0 then
      oversold := oversold || jsonb_build_array(jsonb_build_object('variant_id', r.variant_id, 'quantity', r.quantity));
      continue;
    end if;
    update product_variants set inventory_quantity = inventory_quantity - r.quantity,
      available = (inventory_quantity - r.quantity) > 0 where id = r.variant_id;
    update stock_reservations set status = 'committed' where id = r.id;
    committed := committed + 1;
  end loop;
  if not exists (select 1 from stock_reservations where ref = p_ref) then
    return jsonb_build_object('ok', false, 'error', 'no_reservation');
  end if;
  return jsonb_build_object('ok', jsonb_array_length(oversold) = 0, 'committed', committed, 'oversold', oversold);
end $$;

-- Webhook entry point: commits stock, writes the order and each bundle's components, variants, quantities and message. Idempotent
-- on the Stripe session id. Called only by the signature-verified Stripe webhook (service role).
create or replace function commit_checkout(p_ref text, p_stripe_session text, p_email text, p_total_pence integer, p_shipping_pence integer default 0)
returns jsonb language plpgsql as $$
declare
  hold checkout_holds%rowtype; res jsonb; oid uuid; b jsonb;
begin
  select * into hold from checkout_holds where ref = p_ref for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown_hold'); end if;
  select id into oid from orders where stripe_session_id = p_stripe_session;
  if oid is not null then return jsonb_build_object('ok', true, 'order_id', oid, 'idempotent', true); end if;

  res := commit_reservation(p_ref);
  insert into orders (stripe_session_id, email, total_pence, shipping_pence, items)
    values (p_stripe_session, p_email, p_total_pence, p_shipping_pence, hold.cart)
    returning id into oid;
  for b in select * from jsonb_array_elements(coalesce(hold.cart->'bundles', '[]'::jsonb)) loop
    insert into order_bundles (order_id, box_id, preset_key, copies, components, message, unit_pence, saving_pence)
      values (oid, b->>'boxId', nullif(b->>'presetKey', ''), coalesce((b->>'copies')::integer, 1), b->'components', nullif(b->>'message', ''),
              (b->>'unitPence')::integer, coalesce((b->>'savingPence')::integer, 0));
  end loop;
  update checkout_holds set status = 'completed', stripe_session_id = p_stripe_session where ref = p_ref;
  return jsonb_build_object('ok', coalesce((res->>'ok')::boolean, false), 'order_id', oid, 'oversold', res->'oversold');
end $$;

-- ─── 5. Ramadan launch planning (purchasing decisions) ──────────────────────────────────────────────────────────

create table if not exists launch_items (
  product_handle text primary key,
  supplier_name  text,
  supplier_contact text,
  supplier_url   text,
  quote_notes    text,
  quote_date     date,
  unit_cost_pence        integer check (unit_cost_pence is null or unit_cost_pence >= 0),   -- supplier price per unit
  shipping_per_unit_pence integer not null default 0 check (shipping_per_unit_pence >= 0),
  duty_per_unit_pence    integer not null default 0 check (duty_per_unit_pence >= 0),
  other_per_unit_pence   integer not null default 0 check (other_per_unit_pence >= 0),
  proposed_retail_pence  integer check (proposed_retail_pence is null or proposed_retail_pence >= 0),
  moq            integer check (moq is null or moq >= 0),
  planned_order_qty integer not null default 0 check (planned_order_qty >= 0),
  incoming_qty   integer not null default 0 check (incoming_qty >= 0),
  incoming_eta   date,
  stage          text not null default 'researching' check (stage in ('researching','quoted','sample_ordered','approved','ordered','in_transit','received','dropped')),
  notes          text,
  updated_at     timestamptz not null default now()
);

create table if not exists launch_settings (
  id                      boolean primary key default true check (id),
  budget_pence            integer not null default 30000,          -- the £300 starting budget
  payment_fee_bps         integer not null default 150,            -- ASSUMPTION: set to your real card fee
  payment_fee_fixed_pence integer not null default 20,             -- ASSUMPTION
  packaging_per_order_pence integer not null default 0,
  postage_per_order_pence integer not null default 0,
  waitlist_conversion_pct integer not null default 10 check (waitlist_conversion_pct between 0 and 100)  -- ASSUMPTION used only for the demand estimate
);
insert into launch_settings (id) values (true) on conflict do nothing;

-- ─── 6. Email outbox (nothing is sent until a provider key is configured; the row records what happened) ───────

create table if not exists email_outbox (
  id          uuid primary key default gen_random_uuid(),
  to_email    text not null,
  template    text not null,
  payload     jsonb not null default '{}',
  status      text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  provider_id text,
  error       text,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);

-- ─── 7. Access: server and admins only ──────────────────────────────────────────────────────────────────────────

do $$ declare t text; begin
  foreach t in array array['waitlist_entries','gift_boxes','gift_presets','gift_settings','checkout_holds','stock_reservations','order_bundles','launch_items','launch_settings','email_outbox'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "%1$s_admin_all" on %1$s', t);
    execute format('create policy "%1$s_admin_all" on %1$s for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- The stock functions mutate inventory: never callable with the public anon key.
revoke all on function reserve_stock(text, jsonb, integer), release_reservation(text), expire_reservations(),
  commit_reservation(text), commit_checkout(text, text, text, integer, integer), available_units(uuid, text) from public, anon, authenticated;
grant execute on function reserve_stock(text, jsonb, integer), release_reservation(text), expire_reservations(),
  commit_reservation(text), commit_checkout(text, text, text, integer, integer), available_units(uuid, text) to service_role;
