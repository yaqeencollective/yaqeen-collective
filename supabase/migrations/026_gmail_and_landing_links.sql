-- 026: Gmail connection (sealed tokens), OAuth state, personalised landing links and captured leads (roadmap 1C.2, 1B.2, 1B.5).
-- NOT APPLIED to any live project: needs the founder's approval. Additive only, safe to run twice. Needs 024 (crm_organisations, crm_contacts, crm_campaigns) and 020.
-- Rollback: supabase/rollback/026_rollback.sql. Admin-only under RLS; public visitors never touch these tables directly (the server validates the link token).
begin;

create table if not exists integration_connections (
  provider text primary key check (provider in ('gmail')),
  account_email text not null, sealed_refresh_token text not null, scopes text[] not null,
  status text not null default 'connected' check (status in ('connected','needs_reauth','disconnected')),
  connected_by uuid, connected_at timestamptz not null default now(), last_sync_at timestamptz, last_error text check (last_error is null or length(last_error) <= 300)
);

create table if not exists oauth_states (
  state_hash text primary key, user_id uuid not null, expires_at timestamptz not null, used_at timestamptz
);

create table if not exists crm_landing_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (length(token_hash) = 64),
  organisation_id uuid not null references crm_organisations(id) on delete cascade,
  contact_id uuid references crm_contacts(id) on delete set null,
  campaign_id uuid references crm_campaigns(id) on delete set null,
  kind text not null check (kind in ('wholesale','creator_gift','affiliate','event_sponsorship','nikah_gifting','corporate_gifting')),
  headline text not null check (length(headline) between 5 and 120),
  intro text check (intro is null or length(intro) <= 600),
  featured_handles text[] not null default '{}',
  gift_handle text, gift_max_qty int not null default 0 check (gift_max_qty between 0 and 20),
  qty_options int[] not null default '{}',
  expires_at timestamptz not null, status text not null default 'active' check (status in ('active','revoked')),
  views int not null default 0, created_at timestamptz not null default now(),
  check ((gift_handle is null) = (gift_max_qty = 0))
);

create table if not exists crm_leads (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references crm_landing_links(id) on delete cascade,
  organisation_id uuid not null references crm_organisations(id) on delete cascade,
  kind text not null check (kind in ('interest','quote_request','gift_claim','callback')),
  quantity int check (quantity is null or quantity between 1 and 100000), needed_by date,
  message text check (message is null or length(message) <= 1000),
  contact_name text check (contact_name is null or length(contact_name) <= 120), contact_email text check (contact_email is null or contact_email = lower(contact_email)),
  claim_address jsonb, status text not null default 'new' check (status in ('new','handled','spam')),
  created_at timestamptz not null default now()
);
create index if not exists crm_leads_org_idx on crm_leads (organisation_id, created_at desc);

do $$ declare t text; begin
  foreach t in array array['integration_connections','oauth_states','crm_landing_links','crm_leads'] loop
    execute format('alter table %I enable row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_all') then
      execute format('create policy %I on %I for all using (private.is_admin()) with check (private.is_admin())', t || '_admin_all', t);
    end if;
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;
commit;
