-- 038: content delivery status (what has actually been published) and the Creative Intelligence Library. Additive, admin-only, no DELETE.
create table if not exists public.content_status (
  item_id text primary key check (length(item_id) between 1 and 120),
  status text not null check (status in ('draft','ready','published','skipped')),
  published_url text check (published_url is null or length(published_url) <= 500),
  updated_by text, updated_at timestamptz not null default now()
);
create table if not exists public.creative_references (
  id uuid primary key default gen_random_uuid(),
  url text check (url is null or length(url) <= 600),
  category text not null default 'uncategorised' check (length(category) <= 40),
  title text check (title is null or length(title) <= 160),
  note text check (note is null or length(note) <= 2000),
  important boolean not null default false,
  added_by text, created_at timestamptz not null default now()
);
create index if not exists creative_references_cat_idx on public.creative_references (category, created_at desc);
alter table public.content_status enable row level security; alter table public.creative_references enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='content_status' and policyname='content_status_admin_all') then
    create policy content_status_admin_all on public.content_status for all using (private.is_admin()) with check (private.is_admin()); end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='creative_references' and policyname='creative_references_admin_all') then
    create policy creative_references_admin_all on public.creative_references for all using (private.is_admin()) with check (private.is_admin()); end if;
end $$;
revoke all on public.content_status from anon; revoke all on public.creative_references from anon;
