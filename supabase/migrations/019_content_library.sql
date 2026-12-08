-- 019: content library. The founder's own genuine footage and photographs (vertical product video, lifestyle video, packaging,
-- demonstrations, authorised creator content) with rights and product links, so the Content agent can plan videos and carousels
-- from real material instead of the 16:9 hero. Additive only: nothing is dropped, rewritten or removed.
--
-- Files live in a PRIVATE bucket (admin-only). The agent never receives a file or a link: only a short code, the kind, the
-- orientation, the product links and the title. Only assets that are approved AND rights-cleared are ever offered to it.
-- Retired assets stay in storage; nothing is purged here.
-- Free-plan note: a single upload is capped at 50 MB by the platform, so footage is compressed first (docs/CONTENT_LIBRARY.md).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('content-library', 'content-library', false, 52428800,
  array['video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create table if not exists content_assets (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('vertical_video','lifestyle_video','packaging_video','demonstration_video','product_photo','lifestyle_photo','creator_content')),
  title            text not null check (length(title) between 2 and 120),
  description      text check (description is null or length(description) <= 500),
  product_handles  text[] not null default '{}' check (cardinality(product_handles) <= 20),
  tags             text[] not null default '{}' check (cardinality(tags) <= 20),
  storage_path     text not null unique check (length(storage_path) between 5 and 200),
  mime             text check (mime is null or mime in ('video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp')),
  bytes            bigint check (bytes is null or (bytes > 0 and bytes <= 52428800)),
  width            integer check (width is null or width between 1 and 20000),
  height           integer check (height is null or height between 1 and 20000),
  duration_seconds numeric(7,1) check (duration_seconds is null or (duration_seconds > 0 and duration_seconds <= 3600)),
  rights           text not null default 'unreviewed' check (rights in ('unreviewed','own','licensed','creator_permission')),
  rights_note      text check (rights_note is null or length(rights_note) <= 300),
  creator_handle   text check (creator_handle is null or length(creator_handle) <= 60),
  status           text not null default 'uploading' check (status in ('uploading','pending','approved','retired','rejected')),
  approved_at      timestamptz,
  approved_by      uuid,
  created_by       uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Approval needs a rights decision; authorised creator content needs the creator's permission on record.
  constraint content_assets_rights_before_approval check (status <> 'approved' or rights <> 'unreviewed'),
  constraint content_assets_creator_permission check (kind <> 'creator_content' or status not in ('approved') or (rights = 'creator_permission' and creator_handle is not null))
);
create index if not exists content_assets_status_idx on content_assets (status, kind);

alter table content_assets enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'content_assets' and policyname = 'content_assets_admin_all') then
    create policy content_assets_admin_all on content_assets for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'content_library_admin_all') then
    create policy content_library_admin_all on storage.objects for all
      using (bucket_id = 'content-library' and is_admin())
      with check (bucket_id = 'content-library' and is_admin());
  end if;
end $$;
