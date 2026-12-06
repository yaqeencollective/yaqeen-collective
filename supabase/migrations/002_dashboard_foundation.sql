-- Yaqeen Collective — migration 002: founder-dashboard foundation
-- Run in Supabase Dashboard → SQL Editor (after 001). Safe to re-run.
--
-- What this does
--   1. Introduces an `admins` allow-list. Migration 001 let ANY authenticated user write to the
--      catalogue; that becomes unsafe the moment customer accounts exist. Writes are now admin-only.
--   2. Adds stock tracking, publish status, tags/kind/metadata (gifting boxes, personalised gifts,
--      TikTok Shop feeds later) and a media library for photos + videos.
--   3. Creates the public storage buckets and locks uploads to admins.

-- ─── 1. Admins ────────────────────────────────────────────────────────────────

create table if not exists admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  role       text not null default 'owner',   -- owner | editor (future)
  created_at timestamptz default now()
);
alter table admins enable row level security;

create or replace function is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;

drop policy if exists "admins_read_self" on admins;
create policy "admins_read_self" on admins for select using (user_id = auth.uid());

-- Replace the over-broad "any authenticated user" write policies from 001.
do $$
declare t text;
begin
  foreach t in array array['products','product_variants','product_images','product_options','collections','collection_products','site_content','size_guides']
  loop
    execute format('drop policy if exists %I on %I', t || '_admin_write', t);
  end loop;
end $$;
drop policy if exists "coll_products_admin_write" on collection_products;
drop policy if exists "orders_admin_read" on orders;

-- Drop by the names migration 001 (and a previous run of this file) actually used. The loop above builds names from table names
-- ("product_variants_admin_write"), which do not match 001's short names, so the creates below failed with "already exists".
drop policy if exists "products_admin_write"      on products;
drop policy if exists "variants_admin_write"      on product_variants;
drop policy if exists "images_admin_write"        on product_images;
drop policy if exists "options_admin_write"       on product_options;
drop policy if exists "collections_admin_write"   on collections;
drop policy if exists "coll_products_admin_write" on collection_products;
drop policy if exists "site_content_admin_write"  on site_content;
drop policy if exists "size_guides_admin_write"   on size_guides;
drop policy if exists "orders_admin_read"         on orders;

create policy "products_admin_write"            on products            for all using (is_admin()) with check (is_admin());
create policy "variants_admin_write"            on product_variants    for all using (is_admin()) with check (is_admin());
create policy "images_admin_write"              on product_images      for all using (is_admin()) with check (is_admin());
create policy "options_admin_write"             on product_options     for all using (is_admin()) with check (is_admin());
create policy "collections_admin_write"         on collections         for all using (is_admin()) with check (is_admin());
create policy "coll_products_admin_write"       on collection_products for all using (is_admin()) with check (is_admin());
create policy "site_content_admin_write"        on site_content        for all using (is_admin()) with check (is_admin());
create policy "size_guides_admin_write"         on size_guides         for all using (is_admin()) with check (is_admin());
create policy "orders_admin_read"               on orders              for select using (is_admin());

-- ─── 2. Catalogue extensions ──────────────────────────────────────────────────

alter table products
  add column if not exists status   text   not null default 'active',   -- draft | active | archived
  add column if not exists kind     text   not null default 'product',  -- product | gift_box | personalised (future)
  add column if not exists tags     text[] not null default '{}',
  add column if not exists metadata jsonb  not null default '{}';

alter table product_variants
  add column if not exists sku                text,
  add column if not exists inventory_quantity integer;   -- null = not tracked (always available)

alter table product_images
  add column if not exists kind text not null default 'image';  -- image | video

alter table collections
  add column if not exists published boolean not null default true;

create index if not exists products_status_position_idx on products (status, position);
create index if not exists product_variants_product_idx on product_variants (product_id, position);

-- Public read should only expose published products / collections.
drop policy if exists "products_public_read" on products;
create policy "products_public_read" on products for select using (status = 'active' or is_admin());
drop policy if exists "collections_public_read" on collections;
create policy "collections_public_read" on collections for select using (published or is_admin());

-- Media library (dashboard uploads: product photos, homepage videos, promotional content)
create table if not exists media_assets (
  id         uuid primary key default gen_random_uuid(),
  bucket     text not null,
  path       text not null,
  url        text not null,
  kind       text not null default 'image',  -- image | video
  alt        text,
  width      integer,
  height     integer,
  created_at timestamptz default now(),
  unique (bucket, path)
);
alter table media_assets enable row level security;
drop policy if exists "media_public_read" on media_assets;
create policy "media_public_read" on media_assets for select using (true);
drop policy if exists "media_admin_write" on media_assets;
create policy "media_admin_write" on media_assets for all using (is_admin()) with check (is_admin());

-- ─── 3. Storage ───────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public) values
  ('product-images', 'product-images', true),
  ('site-media',     'site-media',     true)
on conflict (id) do nothing;

drop policy if exists "media_objects_public_read" on storage.objects;
create policy "media_objects_public_read" on storage.objects
  for select using (bucket_id in ('product-images', 'site-media'));

drop policy if exists "media_objects_admin_write" on storage.objects;
create policy "media_objects_admin_write" on storage.objects
  for all using (bucket_id in ('product-images', 'site-media') and is_admin())
  with check (bucket_id in ('product-images', 'site-media') and is_admin());

-- ─── Make yourself the owner (run ONCE, after creating your Auth user) ────────
-- insert into admins (user_id, email) select id, email from auth.users where email = 'you@example.com';
