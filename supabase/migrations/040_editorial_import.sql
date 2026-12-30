-- 040: editorial import (ChatGPT weekly packages). Additive, admin-only, no DELETE. Four independent statuses per item (verification, creative, approval, publishing) and full revision history.
create table if not exists public.editorial_packages (
  id text primary key check (length(id) between 1 and 120),
  week_start date, generated_by text check (generated_by is null or length(generated_by) <= 120), notes text check (notes is null or length(notes) <= 4000),
  item_count integer not null default 0, raw_hash text, imported_by text, imported_at timestamptz not null default now()
);
create table if not exists public.editorial_items (
  item_id text primary key check (length(item_id) between 1 and 120),
  package_id text references public.editorial_packages(id),
  revision integer not null default 1,
  payload jsonb not null,
  religious_hash text not null, content_hash text not null,
  verification text not null default 'pending' check (verification in ('pending','verified','needs_research','needs_scholar','needs_fact_check','needs_permission','rejected')),
  creative text not null default 'not_started' check (creative in ('not_started','in_production','done')),
  approval text not null default 'pending' check (approval in ('pending','approved','revision_requested','rejected')),
  publishing text not null default 'unpublished' check (publishing in ('unpublished','published','skipped')),
  note text check (note is null or length(note) <= 2000),
  scheduled_date date, scheduled_time text check (scheduled_time is null or scheduled_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  published_url text check (published_url is null or length(published_url) <= 500),
  updated_by text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.editorial_item_revisions (
  id uuid primary key default gen_random_uuid(),
  item_id text not null, revision integer not null, payload jsonb not null,
  religious_changed boolean not null default false, changed_by text, changed_at timestamptz not null default now()
);
create index if not exists editorial_items_date_idx on public.editorial_items (scheduled_date);
create index if not exists editorial_revisions_item_idx on public.editorial_item_revisions (item_id, revision desc);
alter table public.editorial_packages enable row level security; alter table public.editorial_items enable row level security; alter table public.editorial_item_revisions enable row level security;
do $$ declare t text; begin
  foreach t in array array['editorial_packages','editorial_items','editorial_item_revisions'] loop
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=t and policyname=t||'_admin_all') then
      execute format('create policy %I on public.%I for all using (private.is_admin()) with check (private.is_admin())', t||'_admin_all', t); end if;
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
