-- 035: Yaqeen Community (member details and topic preferences), WhatsApp click log, and a reusable giveaway system.
-- Additive and re-runnable. Personal data lives only in admin-only tables (RLS on, no anon policy). No DELETE statements.

alter table public.subscribers
  add column if not exists first_name text check (first_name is null or length(first_name) between 1 and 40),
  add column if not exists interests text[] not null default '{}',
  add column if not exists topics jsonb not null default '{"collections":true,"offers":true,"giveaways":true,"restocks":true,"behind_the_scenes":false}'::jsonb,
  add column if not exists consent_version text,
  add column if not exists ref_code text check (ref_code is null or length(ref_code) <= 40),
  add column if not exists utm jsonb,
  add column if not exists confirm_token uuid not null default gen_random_uuid();
create unique index if not exists subscribers_confirm_token_idx on public.subscribers (confirm_token);

-- Outbound WhatsApp clicks. No personal data: a click is not a membership and the website cannot see who joins.
create table if not exists public.community_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('whatsapp_channel_click','whatsapp_group_click','community_view')),
  source text check (source is null or length(source) <= 40),
  campaign text check (campaign is null or length(campaign) <= 60),
  created_at timestamptz not null default now()
);
create index if not exists community_events_kind_idx on public.community_events (kind, created_at desc);
alter table public.community_events enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='community_events' and policyname='community_events_admin_all') then
    create policy community_events_admin_all on public.community_events for all using (private.is_admin()) with check (private.is_admin());
  end if;
end $$;
revoke all on public.community_events from anon;

-- Giveaways. Nothing is public until approved, with a prize, terms and dates.
create table if not exists public.giveaways (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9][a-z0-9-]{0,40}$'),
  name text not null check (length(name) between 3 and 120),
  prize text not null default '' check (length(prize) <= 300),
  prize_confirmed boolean not null default false,
  eligibility text not null default 'UK residents aged 18 or over.' check (length(eligibility) <= 600),
  instructions text not null default '' check (length(instructions) <= 1200),
  terms text not null default '' check (length(terms) <= 12000),
  opens_at timestamptz,
  closes_at timestamptz,
  entry_limit integer not null default 1 check (entry_limit between 1 and 10),
  keyword text check (keyword is null or length(keyword) <= 60),
  status text not null default 'draft' check (status in ('draft','approved','closed','drawn')),
  approved_at timestamptz,
  cost_pence integer not null default 0 check (cost_pence >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.giveaway_entries (
  id uuid primary key default gen_random_uuid(),
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  reference text not null unique check (reference ~ '^[A-Z0-9-]{6,20}$'),
  email text not null check (email = lower(email)),
  first_name text check (first_name is null or length(first_name) between 1 and 40),
  route text not null default 'web' check (route in ('web','instagram')),
  ig_handle text check (ig_handle is null or length(ig_handle) <= 40),
  status text not null default 'valid' check (status in ('pending','valid','invalid')),
  note text check (note is null or length(note) <= 300),
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now(),
  unique (giveaway_id, email)
);
create index if not exists giveaway_entries_gw_idx on public.giveaway_entries (giveaway_id, status);
create table if not exists public.giveaway_draws (
  id bigint generated always as identity primary key,
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  eligible_count integer not null,
  winner_entry_id uuid references public.giveaway_entries(id),
  randomness text not null,
  drawn_by text,
  drawn_at timestamptz not null default now(),
  notified_at timestamptz,
  fulfilment text not null default 'not_started' check (fulfilment in ('not_started','contacted','address_received','dispatched','delivered','forfeited'))
);
alter table public.giveaways enable row level security;
alter table public.giveaway_entries enable row level security;
alter table public.giveaway_draws enable row level security;
do $$ declare t text; begin
  foreach t in array array['giveaways','giveaway_entries','giveaway_draws'] loop
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=t and policyname=t||'_admin_all') then
      execute format('create policy %I on public.%I for all using (private.is_admin()) with check (private.is_admin())', t||'_admin_all', t);
    end if;
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
