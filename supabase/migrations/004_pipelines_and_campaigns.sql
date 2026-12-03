-- 004 — separate pipelines: wholesale enquiries, private creator gifting, Ramadan interest, campaigns.
-- Server routes write with the service role; everything is admin-only for reads/writes otherwise. No public access.
-- Marketing consent is NEVER implied by an enquiry, a gift claim or a giveaway entry (see subscribers/consent_events in 003).

create table if not exists wholesale_enquiries (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  organisation  text not null,
  email         text not null,
  audience      text,
  products      text[] not null default '{}',
  quantity      text not null,
  needed_by     date,
  notes         text,
  marketing_opt_in boolean not null default false,
  status        text not null default 'new' check (status in ('new','contacted','quoted','won','lost','archived')),
  internal_notes text,
  created_at    timestamptz not null default now()
);

-- Private, invitation-only gifting. Only the SHA-256 hash of the link token is stored.
create table if not exists gift_invites (
  id            uuid primary key default gen_random_uuid(),
  token_hash    text not null unique,
  recipient_label text not null,                 -- internal: who we invited (never shown publicly)
  recipient_email text,
  campaign      text,
  allowed_handles text[] not null default '{}',  -- products they may choose from
  value_cap_pence integer not null default 6000, -- per-invite spending ceiling (cost price recommended)
  status        text not null default 'issued' check (status in ('issued','claimed','void')),
  expires_at    timestamptz,
  claimed_at    timestamptz,
  created_by    uuid,
  created_at    timestamptz not null default now()
);

create table if not exists gift_claims (
  id            uuid primary key default gen_random_uuid(),
  invite_id     uuid not null unique references gift_invites(id) on delete cascade,  -- unique ⇒ one claim per invite
  product_handle text not null,
  variant_id    text not null,
  address       jsonb not null,                  -- protect: admin-only, purge after delivery
  message       text,
  status        text not null default 'claimed' check (status in ('claimed','dispatched','delivered','cancelled')),
  carrier       text,
  tracking      text,
  dispatched_at timestamptz,
  delivered_at  timestamptz,
  ad_disclosure_note text,                       -- e.g. creator confirmed they will label posts #gifted/#ad
  created_at    timestamptz not null default now()
);

create table if not exists product_interest (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  campaign      text not null default 'ramadan',
  interests     text[] not null default '{}',     -- colours / sizes / categories
  created_at    timestamptz not null default now(),
  unique (email, campaign)
);

-- Reusable campaign / giveaway definitions. Nothing is activated by creating a row (status stays 'draft').
create table if not exists campaigns (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique,
  kind          text not null check (kind in ('landing','giveaway','wholesale','creator','seasonal')),
  title         text not null,
  status        text not null default 'draft' check (status in ('draft','scheduled','live','ended')),
  starts_at     timestamptz,
  ends_at       timestamptz,
  terms         jsonb not null default '{}',      -- promoter, prize, free-entry route, closing date, draw method, eligibility
  budget_pence  integer,
  created_at    timestamptz not null default now()
);

alter table wholesale_enquiries enable row level security;
alter table gift_invites enable row level security;
alter table gift_claims enable row level security;
alter table product_interest enable row level security;
alter table campaigns enable row level security;

do $$ declare t text; begin
  foreach t in array array['wholesale_enquiries','gift_invites','gift_claims','product_interest','campaigns'] loop
    execute format('drop policy if exists "%1$s_admin_all" on %1$s', t);
    execute format('create policy "%1$s_admin_all" on %1$s for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;
