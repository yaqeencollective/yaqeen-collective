-- 027: engagement events for personalised links, and database-level duplicate gift protection (roadmap 1B.2, 1B.5).
-- NOT APPLIED: needs the founder's approval. Additive only (one new table, one new partial unique index; no delete, drop, truncate or column change). Needs 026.
-- Rollback: supabase/rollback/027_rollback.sql.
-- Why: a link must stay usable when an email scanner or preview opens it, so a GET never records or consumes anything. A person's browser sends a small
-- 'view' event after the page has loaded and run, and the founder sees real engagement. Only one gift request can ever exist per link, enforced here too.
begin;
create table if not exists crm_link_events (
  id bigint generated always as identity primary key,
  link_id uuid not null references crm_landing_links(id) on delete cascade,
  event text not null check (event in ('view','cta_open','form_start')),
  occurred_at timestamptz not null default now()
);
create index if not exists crm_link_events_link_idx on crm_link_events (link_id, occurred_at desc);
create unique index if not exists crm_leads_one_gift_claim_per_link on crm_leads (link_id) where kind = 'gift_claim';
alter table crm_link_events enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'crm_link_events' and policyname = 'crm_link_events_admin_all') then
    create policy crm_link_events_admin_all on crm_link_events for all using (private.is_admin()) with check (private.is_admin());
  end if;
end $$;
revoke all on crm_link_events from anon;
commit;
