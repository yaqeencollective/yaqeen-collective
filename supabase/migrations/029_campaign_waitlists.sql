-- 029: campaign waitlists (Winter Drop first; the same tables serve a later gift-box waitlist).
-- Additive and re-runnable. Needs 020 (private.is_admin). Extends waitlist_entries (migration 007) with the registration details, attribution, retention and
-- early-access redemption fields, and adds an append-only event log for consent and contact history. No data is changed or deleted.
-- Personal data lives only in admin-only tables (RLS on, no anon policy). Erasure is an UPDATE that scrubs the personal fields.

alter table public.waitlist_entries
  add column if not exists campaign text check (campaign is null or campaign ~ '^[a-z0-9][a-z0-9-]{0,40}$'),
  add column if not exists first_name text check (first_name is null or length(first_name) between 1 and 40),
  add column if not exists height_cm integer check (height_cm is null or height_cm between 120 and 230),
  add column if not exists second_colour text check (second_colour is null or length(second_colour) <= 30),
  add column if not exists utm jsonb,
  add column if not exists ref_code text check (ref_code is null or length(ref_code) <= 40),
  add column if not exists consent_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists privacy_version text,
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists unsubscribe_token_hash text,
  add column if not exists retention_until date,
  add column if not exists erased_at timestamptz,
  add column if not exists invite_token_hash text,
  add column if not exists redeem_expires_at timestamptz,
  add column if not exists redeem_started_at timestamptz,
  add column if not exists redeemed_at timestamptz,
  add column if not exists redeemed_order_id uuid references public.orders(id) on delete set null;

create unique index if not exists waitlist_invite_token_idx on public.waitlist_entries (invite_token_hash) where invite_token_hash is not null;
create unique index if not exists waitlist_unsub_token_idx on public.waitlist_entries (unsubscribe_token_hash) where unsubscribe_token_hash is not null;
create index if not exists waitlist_campaign_idx on public.waitlist_entries (campaign, created_at desc);
create index if not exists waitlist_retention_idx on public.waitlist_entries (retention_until) where erased_at is null;

-- Append-only history of consent and contact for each entry. It survives erasure without personal data (entry_id is kept, notes are not personal).
create table if not exists public.waitlist_events (
  id bigint generated always as identity primary key,
  entry_id uuid references public.waitlist_entries(id) on delete set null,
  campaign text,
  kind text not null check (kind in ('registered','consent_given','consent_withdrawn','invite_drafted','invite_approved','invite_link_issued','redeemed','erased','retention_purge','status_change')),
  note text check (note is null or length(note) <= 300),
  actor text,
  created_at timestamptz not null default now()
);
create index if not exists waitlist_events_entry_idx on public.waitlist_events (entry_id, created_at);
alter table public.waitlist_events enable row level security;
drop policy if exists waitlist_events_admin_all on public.waitlist_events;
create policy waitlist_events_admin_all on public.waitlist_events for all using (private.is_admin()) with check (private.is_admin());
revoke all on public.waitlist_events from anon;

create or replace function public.waitlist_events_append_only() returns trigger language plpgsql as $$
begin raise exception 'waitlist_events is append-only'; end $$;
drop trigger if exists waitlist_events_no_update on public.waitlist_events;
create trigger waitlist_events_no_update before update or delete on public.waitlist_events for each row execute function public.waitlist_events_append_only();
