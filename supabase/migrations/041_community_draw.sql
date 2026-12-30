-- 041: Community Draw. Extends the giveaway system (035) additively; nothing existing is changed or removed.
-- Adds: admin-only entry mode, a conditional closing rule, per-prize winners, normalised duplicate keys, community-registration matching,
-- manual WhatsApp-follow verification (a yes/no and a note; screenshots are never stored) and a dated follower-count log.
-- All personal data stays in admin-only tables (RLS on, no anon policy). No DELETE statements.

alter table public.giveaways
  add column if not exists entry_mode text not null default 'web' check (entry_mode in ('web','admin')),
  add column if not exists prizes jsonb not null default '[]'::jsonb,
  add column if not exists close_rule jsonb;

alter table public.giveaway_entries
  add column if not exists email_key text,
  add column if not exists ig_key text,
  add column if not exists draw_status text not null default 'pending' check (draw_status in ('pending','confirmed','missing_info','duplicate')),
  add column if not exists duplicate_of text,
  add column if not exists community_match boolean not null default false,
  add column if not exists community_matched_at timestamptz,
  add column if not exists whatsapp_verified boolean not null default false,
  add column if not exists whatsapp_verified_at timestamptz,
  add column if not exists whatsapp_note text check (whatsapp_note is null or length(whatsapp_note) <= 300),
  add column if not exists entered_at timestamptz not null default now(),
  add column if not exists confirmed_at timestamptz;

-- One person, one entry: normalised email and normalised Instagram username are each unique per giveaway, except for rows already flagged as duplicates.
create unique index if not exists giveaway_entries_email_key_uq on public.giveaway_entries (giveaway_id, email_key) where email_key is not null and draw_status <> 'duplicate';
create unique index if not exists giveaway_entries_ig_key_uq on public.giveaway_entries (giveaway_id, ig_key) where ig_key is not null and draw_status <> 'duplicate';
create index if not exists giveaway_entries_draw_status_idx on public.giveaway_entries (giveaway_id, draw_status);

-- A confirmed entry must be complete, matched to the community list and WhatsApp-verified: enforced in the database, not only in the app.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'giveaway_entries_confirmed_complete') then
    alter table public.giveaway_entries add constraint giveaway_entries_confirmed_complete
      check (draw_status <> 'confirmed' or (email_key is not null and ig_key is not null and community_match and whatsapp_verified)) not valid;
  end if;
end $$;

-- One winner per prize. The original single-winner draws keep prize_key null.
alter table public.giveaway_draws add column if not exists prize_key text check (prize_key is null or length(prize_key) <= 40);
create unique index if not exists giveaway_draws_prize_uq on public.giveaway_draws (giveaway_id, prize_key) where prize_key is not null;

-- Follower counts, typed in by hand from the WhatsApp app (WhatsApp gives the website no way to read them). as_at is when the count was true.
create table if not exists public.community_follower_counts (
  id bigint generated always as identity primary key,
  channel text not null default 'whatsapp' check (channel in ('whatsapp')),
  followers integer not null check (followers between 0 and 10000000),
  as_at timestamptz not null default now(),
  note text check (note is null or length(note) <= 300),
  recorded_by text,
  recorded_at timestamptz not null default now()
);
create index if not exists community_follower_counts_idx on public.community_follower_counts (channel, as_at desc);
alter table public.community_follower_counts enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='community_follower_counts' and policyname='community_follower_counts_admin_all') then
    create policy community_follower_counts_admin_all on public.community_follower_counts for all using (private.is_admin()) with check (private.is_admin());
  end if;
end $$;
revoke all on public.community_follower_counts from anon;
