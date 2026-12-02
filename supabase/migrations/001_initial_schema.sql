-- Yaqeen Collective — initial Supabase schema
-- Run this in Supabase Dashboard → SQL Editor

-- ─── Products ─────────────────────────────────────────────────────────────────

create table if not exists products (
  id              uuid primary key default gen_random_uuid(),
  handle          text unique not null,
  title           text not null,
  subtitle        text,
  type            text,
  summary         text,
  body            text,
  specs           jsonb  default '{}',
  highlights      jsonb  default '[]',
  hadith          jsonb,                -- { text, source }
  size_guide      text,                 -- key into size_guides table or jsonb
  available       boolean default true,
  featured        boolean default false,
  position        integer default 0,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- ─── Product variants ─────────────────────────────────────────────────────────

create table if not exists product_variants (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid references products(id) on delete cascade not null,
  title            text not null,
  price_amount     numeric(10,2) not null,
  price_currency   text default 'GBP',
  compare_at_price numeric(10,2),
  options          jsonb default '{}',  -- { "Size": "M", "Color": "Natural" }
  available        boolean default true,
  stripe_price_id  text,               -- set after creating Stripe price
  position         integer default 0
);

-- ─── Product images ───────────────────────────────────────────────────────────

create table if not exists product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid references products(id) on delete cascade not null,
  storage_path text,                   -- Supabase Storage path
  url          text,                   -- direct URL (for migrated images)
  alt          text,
  width        integer,
  height       integer,
  position     integer default 0
);

-- ─── Product options ──────────────────────────────────────────────────────────

create table if not exists product_options (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid references products(id) on delete cascade not null,
  name       text not null,            -- e.g. "Size", "Style"
  values     jsonb not null default '[]',  -- ["S", "M", "L", "XL"]
  position   integer default 0
);

-- ─── Collections ──────────────────────────────────────────────────────────────

create table if not exists collections (
  id           uuid primary key default gen_random_uuid(),
  handle       text unique not null,
  title        text not null,
  description  text,
  storage_path text,                   -- hero image in Supabase Storage
  url          text,                   -- direct image URL
  position     integer default 0,
  created_at   timestamptz default now()
);

-- ─── Collection membership ────────────────────────────────────────────────────

create table if not exists collection_products (
  collection_id uuid references collections(id) on delete cascade not null,
  product_id    uuid references products(id) on delete cascade not null,
  position      integer default 0,
  primary key   (collection_id, product_id)
);

-- ─── Site content (CMS) ───────────────────────────────────────────────────────

create table if not exists site_content (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz default now(),
  updated_by uuid references auth.users(id)
);

insert into site_content (key, value) values
  ('hero_heading',           '"Worn With Yaqeen"'),
  ('hero_subheading',        '"Designed with intention. Worn with purpose."'),
  ('hero_video_url',         'null'),
  ('announcement_bar',       '"Free UK delivery on orders over £40"'),
  ('announcement_bar_active','true')
on conflict (key) do nothing;

-- ─── Orders (Stripe is source of truth) ──────────────────────────────────────

create table if not exists orders (
  id                      uuid primary key default gen_random_uuid(),
  stripe_session_id       text unique,
  stripe_payment_intent   text unique,
  email                   text,
  total_amount            numeric(10,2),
  currency                text default 'GBP',
  status                  text default 'pending',
  -- pending | paid | processing | shipped | delivered | refunded | cancelled
  line_items              jsonb default '[]',
  shipping_address        jsonb,
  created_at              timestamptz default now(),
  updated_at              timestamptz default now()
);

-- ─── Size guides ──────────────────────────────────────────────────────────────

create table if not exists size_guides (
  key   text primary key,
  rows  jsonb not null  -- [{ height: string, size: string }]
);

-- ─── Updated-at trigger ───────────────────────────────────────────────────────

create or replace function _set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_updated_at
  before update on products
  for each row execute function _set_updated_at();

create trigger orders_updated_at
  before update on orders
  for each row execute function _set_updated_at();

-- ─── Row Level Security ───────────────────────────────────────────────────────

alter table products           enable row level security;
alter table product_variants   enable row level security;
alter table product_images     enable row level security;
alter table product_options    enable row level security;
alter table collections        enable row level security;
alter table collection_products enable row level security;
alter table site_content       enable row level security;
alter table orders             enable row level security;
alter table size_guides        enable row level security;

-- Public read (catalogue)
create policy "products_public_read"            on products            for select using (true);
create policy "variants_public_read"            on product_variants    for select using (true);
create policy "images_public_read"              on product_images      for select using (true);
create policy "options_public_read"             on product_options     for select using (true);
create policy "collections_public_read"         on collections         for select using (true);
create policy "collection_products_public_read" on collection_products for select using (true);
create policy "site_content_public_read"        on site_content        for select using (true);
create policy "size_guides_public_read"         on size_guides         for select using (true);

-- Authenticated admin write (service role key bypasses RLS entirely)
create policy "products_admin_write"            on products            for all using (auth.role() = 'authenticated');
create policy "variants_admin_write"            on product_variants    for all using (auth.role() = 'authenticated');
create policy "images_admin_write"              on product_images      for all using (auth.role() = 'authenticated');
create policy "options_admin_write"             on product_options     for all using (auth.role() = 'authenticated');
create policy "collections_admin_write"         on collections         for all using (auth.role() = 'authenticated');
create policy "coll_products_admin_write"       on collection_products for all using (auth.role() = 'authenticated');
create policy "site_content_admin_write"        on site_content        for all using (auth.role() = 'authenticated');
create policy "orders_admin_read"               on orders              for select using (auth.role() = 'authenticated');
create policy "size_guides_admin_write"         on size_guides         for all using (auth.role() = 'authenticated');

-- ─── Storage buckets ──────────────────────────────────────────────────────────
-- Create these in Supabase Dashboard → Storage:
--   bucket: product-images   (public)
--   bucket: site-media       (public)
-- Then add policies to allow public read + authenticated write.
