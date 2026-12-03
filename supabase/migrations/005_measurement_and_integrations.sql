-- 005 — consent-aware measurement + integration plumbing (dedupe, retries, audit). Admin-only; written by server routes.

create table if not exists analytics_events (
  id            bigint generated always as identity primary key,
  event_id      text not null unique,            -- client-generated → idempotent inserts (dedupe)
  name          text not null,
  anon_id       text not null,                   -- random first-party id; only exists after analytics consent
  session_id    text not null,
  path          text not null,
  product_handle text,
  value_pence   integer,
  referrer      text,
  utm_source    text, utm_medium text, utm_campaign text,
  creator_ref   text,                            -- ?ref=<creator> for creator-attributed sales
  occurred_at   timestamptz not null default now()
);
create index if not exists analytics_events_name_time on analytics_events (name, occurred_at desc);

-- Orders written ONLY by the Stripe webhook (signature-verified). Revenue/margin figures come from here, never the browser.
create table if not exists orders (
  id            uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  email         text,
  total_pence   integer not null,
  shipping_pence integer not null default 0,
  discount_pence integer not null default 0,
  items         jsonb not null,
  first_order   boolean,
  creator_ref   text,
  created_at    timestamptz not null default now()
);

-- Every inbound webhook (Stripe, email provider, TikTok Shop, …): dedupe on (provider, event_id), retry with backoff.
create table if not exists webhook_events (
  id            bigint generated always as identity primary key,
  provider      text not null,
  event_id      text not null,
  status        text not null default 'received' check (status in ('received','processed','failed','dead')),
  attempts      integer not null default 0,
  next_attempt_at timestamptz,
  last_error    text,
  payload       jsonb not null,
  received_at   timestamptz not null default now(),
  unique (provider, event_id)
);

-- Append-only record of who/what did what (admins, automations, AI agents). Agents act only through approved drafts.
create table if not exists audit_log (
  id            bigint generated always as identity primary key,
  actor         text not null,                   -- 'admin:<uid>' | 'system:<job>' | 'agent:<name>'
  action        text not null,
  subject       text,
  detail        jsonb not null default '{}',
  approved_by   uuid,
  created_at    timestamptz not null default now()
);

alter table analytics_events enable row level security;
alter table orders enable row level security;
alter table webhook_events enable row level security;
alter table audit_log enable row level security;
do $$ declare t text; begin
  foreach t in array array['analytics_events','orders','webhook_events','audit_log'] loop
    execute format('drop policy if exists "%1$s_admin_all" on %1$s', t);
    execute format('create policy "%1$s_admin_all" on %1$s for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;
