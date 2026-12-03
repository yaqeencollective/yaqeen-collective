-- 003 — growth foundation: newsletter, consent log, discounts/offers, customer events.
-- Writes come ONLY from server routes (service role) or admins; nothing here is publicly readable.

create table if not exists subscribers (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(email)),
  status            text not null default 'pending' check (status in ('pending','subscribed','unsubscribed','bounced')),
  source            text not null default 'footer',
  consent_text      text not null,            -- the exact wording shown when they agreed
  consent_at        timestamptz not null default now(),
  confirmed_at      timestamptz,              -- double opt-in (set when the confirmation link is clicked)
  unsubscribed_at   timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid(),
  tags              text[] not null default '{}',
  created_at        timestamptz not null default now()
);

-- Append-only audit trail of every consent change (UK GDPR accountability).
create table if not exists consent_events (
  id            bigint generated always as identity primary key,
  subscriber_id uuid references subscribers(id) on delete cascade,
  action        text not null check (action in ('opt_in','confirm','opt_out')),
  channel       text not null default 'email',
  text_shown    text,
  source        text,
  created_at    timestamptz not null default now()
);

-- Configurable incentives: percent / fixed discounts, free gift, spend thresholds. Dashboard-editable.
create table if not exists offers (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique,         -- e.g. 'first_order', 'free_uk_delivery', 'gift_prayer_mat'
  kind          text not null check (kind in ('percent','fixed','free_gift','free_shipping','bundle')),
  value         numeric,                      -- percent or £ amount
  min_spend     numeric,
  gift_handle   text,                         -- product given free (e.g. a prayer mat) — subject to stock + margin
  min_margin    numeric,                      -- guard: refuse if estimated margin falls below this
  active        boolean not null default false,
  starts_at     timestamptz,
  ends_at       timestamptz,
  stackable     boolean not null default false,
  notes         text,
  created_at    timestamptz not null default now()
);

create table if not exists discount_codes (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  offer_id        uuid references offers(id) on delete set null,
  subscriber_id   uuid references subscribers(id) on delete set null,
  max_redemptions integer not null default 1,
  redemptions     integer not null default 0,
  stripe_coupon_id text,
  status          text not null default 'issued' check (status in ('issued','redeemed','expired','void')),
  expires_at      timestamptz,
  created_at      timestamptz not null default now()
);

-- Lifecycle events (see src/lib/crm/events.ts). anon_id only exists with analytics consent.
create table if not exists customer_events (
  id            bigint generated always as identity primary key,
  type          text not null,
  subscriber_id uuid references subscribers(id) on delete set null,
  email         text,
  anon_id       uuid,
  payload       jsonb not null default '{}',
  occurred_at   timestamptz not null default now()
);
create index if not exists customer_events_type_time on customer_events (type, occurred_at desc);
create index if not exists customer_events_email on customer_events (email);

alter table subscribers enable row level security;
alter table consent_events enable row level security;
alter table offers enable row level security;
alter table discount_codes enable row level security;
alter table customer_events enable row level security;

do $$ declare t text; begin
  foreach t in array array['subscribers','consent_events','offers','discount_codes','customer_events'] loop
    execute format('drop policy if exists "%1$s_admin_all" on %1$s', t);
    execute format('create policy "%1$s_admin_all" on %1$s for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;
