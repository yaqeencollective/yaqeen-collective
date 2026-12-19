-- 024: Email, Sales and Procurement CRM (roadmap 1C.1). NOT APPLIED to any live project: needs the founder's approval, like every migration.
-- Additive only, safe to run twice. Needs 014 (ai_approvals) and 020 (private.is_admin). Rollback: supabase/rollback/024_rollback.sql.
-- Every table is admin-only under row level security; anon has no grant. No credentials or OAuth tokens are ever stored here.
begin;

create table if not exists crm_organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 160),
  segment text not null check (segment in ('masjid','academy','event','nikah_wedding','retailer','corporate_gifting','creator','other')),
  domain text check (domain is null or domain = lower(domain)),
  website text, country text default 'GB',
  qualification_score int check (qualification_score between 0 and 100),
  status text not null default 'identified' check (status in ('identified','researched','qualified','disqualified','contacted','replied','meeting','quoted','won','lost','suppressed')),
  next_action text, next_action_on date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists crm_organisations_domain_uidx on crm_organisations (domain) where domain is not null;

create table if not exists crm_contacts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references crm_organisations(id) on delete cascade,
  name text, role text, email text check (email is null or email = lower(email)),
  address_status text not null default 'guess' check (address_status in ('verified','risky','guess','invalid')),
  is_individual boolean not null default false, lawful_basis text check (lawful_basis is null or length(lawful_basis) <= 300),
  created_at timestamptz not null default now()
);
create unique index if not exists crm_contacts_email_uidx on crm_contacts (email) where email is not null;

create table if not exists crm_evidence (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references crm_organisations(id) on delete cascade,
  fact text not null check (length(fact) between 3 and 400),
  source_url text not null check (source_url ~ '^https?://'), retrieved_on date not null default current_date,
  inferred boolean not null default false
);

create table if not exists crm_opportunities (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references crm_organisations(id) on delete cascade,
  title text not null, stage text not null default 'prospect' check (stage in ('prospect','contacted','replied','meeting','quoted','won','lost')),
  value_pence bigint check (value_pence is null or value_pence >= 0), actual_revenue_pence bigint check (actual_revenue_pence is null or actual_revenue_pence >= 0),
  closed_on date, lost_reason text, created_at timestamptz not null default now()
);

create table if not exists crm_communications (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid references crm_organisations(id) on delete cascade, supplier_id uuid,
  contact_email text, direction text not null check (direction in ('outbound','inbound','note')),
  subject text, body text, gmail_thread_id text, gmail_message_id text unique,
  kind text not null default 'message' check (kind in ('message','reply','decline','opt_out','bounce','complaint','meeting')),
  approval_id uuid references ai_approvals(id) on delete set null, occurred_at timestamptz not null default now()
);
create index if not exists crm_comms_org_idx on crm_communications (organisation_id, occurred_at desc);

create table if not exists crm_suppressions (
  value text primary key check (value = lower(value)), reason text not null check (reason in ('opt_out','bounce','complaint','founder','decline')),
  created_at timestamptz not null default now()
);

create table if not exists crm_drafts (
  id uuid primary key default gen_random_uuid(), lane text not null check (lane in ('sales','supplier')),
  organisation_id uuid references crm_organisations(id) on delete cascade, supplier_id uuid,
  to_address text not null, subject text not null, body text not null, framework text not null,
  claims jsonb not null default '[]', gate_blockers jsonb not null default '[]', gate_holds jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending','approved','rejected','sent','failed')),
  body_hash text not null, approval_id uuid references ai_approvals(id) on delete set null,
  model_cost_pence int not null default 0, created_at timestamptz not null default now()
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 2 and 160),
  country text, website text, product_fit text, reliability_score int check (reliability_score between 0 and 100),
  status text not null default 'identified' check (status in ('identified','enquired','sampling','quoted','approved','rejected')),
  evidence_url text, created_at timestamptz not null default now()
);

create table if not exists supplier_quotes (
  id uuid primary key default gen_random_uuid(), supplier_id uuid not null references suppliers(id) on delete cascade,
  product_handle text, currency text not null check (currency in ('GBP','USD','EUR','TRY','PKR','AED')),
  unit_price_minor int not null check (unit_price_minor > 0), moq int not null check (moq > 0),
  shipping_minor int not null default 0, duty_bps int not null default 0 check (duty_bps between 0 and 10000), other_minor int not null default 0,
  fx_to_gbp numeric(12,6) not null check (fx_to_gbp > 0), lead_time_days int, payment_terms text,
  sample_status text not null default 'none' check (sample_status in ('none','requested','received','approved','rejected')),
  quote_source text not null check (length(quote_source) >= 3), quoted_on date not null default current_date
);

create table if not exists crm_campaigns (
  id uuid primary key default gen_random_uuid(), name text not null, lane text not null check (lane in ('sales','supplier')),
  segment text, framework text not null, daily_limit int not null default 5 check (daily_limit between 1 and 25),
  max_touches int not null default 3 check (max_touches between 1 and 4), min_gap_days int not null default 5 check (min_gap_days >= 3),
  active boolean not null default false, created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['crm_organisations','crm_contacts','crm_evidence','crm_opportunities','crm_communications','crm_suppressions','crm_drafts','suppliers','supplier_quotes','crm_campaigns'] loop
    execute format('alter table %I enable row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_all') then
      execute format('create policy %I on %I for all using (private.is_admin()) with check (private.is_admin())', t || '_admin_all', t);
    end if;
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;
commit;
