-- 014 — AI operations foundation (Steps 24-25): agent registry, schedules, approval centre, activity log, AI spend caps,
-- marketing attribution. Additive and re-runnable. Apply after 013.
--
-- NOTHING here runs an agent, calls a model or spends money. It is the ledger and the guard rails that a future agent must work through:
--   * every agent starts PAUSED; `ai_budget.monthly_cap_pence` starts at 0, so ANY recorded spend is refused until the founder raises it;
--   * an agent can only PROPOSE: an approval row moves proposed -> approved|rejected by an admin, and only approved -> executed afterwards;
--   * all of it is admin-only under RLS (the same `is_admin()` allow-list as the rest of the dashboard); anon and customers see nothing.

begin;

create table if not exists ai_agents (
  key            text primary key check (key ~ '^[a-z][a-z0-9_]{2,39}$'),
  name           text not null check (length(name) between 2 and 80),
  purpose        text not null check (length(purpose) between 2 and 300),
  status         text not null default 'paused' check (status in ('paused','active','retired')),
  -- Fixed on purpose: no agent may act without a human decision. Loosening this is a code and migration change, not a setting.
  autonomy       text not null default 'propose_only' check (autonomy = 'propose_only'),
  monthly_cap_pence integer not null default 0 check (monthly_cap_pence between 0 and 100000000),
  updated_at     timestamptz not null default now()
);

create table if not exists ai_budget (
  id                boolean primary key default true check (id),            -- single row
  monthly_cap_pence integer not null default 0 check (monthly_cap_pence between 0 and 100000000),
  note              text check (note is null or length(note) <= 300),
  updated_at        timestamptz not null default now()
);
insert into ai_budget (id) values (true) on conflict (id) do nothing;

create table if not exists ai_schedules (
  id         uuid primary key default gen_random_uuid(),
  agent_key  text not null references ai_agents(key) on delete cascade,
  label      text not null check (length(label) between 2 and 120),
  cron       text not null check (length(cron) between 5 and 60),
  enabled    boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists ai_runs (
  id          uuid primary key default gen_random_uuid(),
  agent_key   text not null references ai_agents(key) on delete cascade,
  trigger     text not null default 'manual' check (trigger in ('manual','schedule','event')),
  status      text not null default 'running' check (status in ('running','succeeded','failed','cancelled')),
  summary     text check (summary is null or length(summary) <= 1000),
  error       text check (error is null or length(error) <= 1000),
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists ai_runs_agent_idx on ai_runs (agent_key, started_at desc);

create table if not exists ai_usage (
  id            uuid primary key default gen_random_uuid(),
  agent_key     text not null references ai_agents(key) on delete cascade,
  run_id        uuid references ai_runs(id) on delete set null,
  provider      text not null check (length(provider) between 2 and 40),
  model         text not null check (length(model) between 2 and 80),
  input_tokens  integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost_pence    integer not null check (cost_pence >= 0),
  occurred_at   timestamptz not null default now()
);
create index if not exists ai_usage_month_idx on ai_usage (occurred_at);

-- The hard stop. Spend this calendar month (UTC), per agent and overall, may never pass its cap. A cap of 0 refuses everything.
create or replace function ai_usage_guard() returns trigger language plpgsql set search_path = public as $$
declare
  month_start timestamptz := date_trunc('month', new.occurred_at at time zone 'UTC') at time zone 'UTC';
  total_cap integer; agent_cap integer; total_spent bigint; agent_spent bigint;
begin
  select monthly_cap_pence into total_cap from ai_budget where id;
  select monthly_cap_pence into agent_cap from ai_agents where key = new.agent_key;
  select coalesce(sum(cost_pence),0) into total_spent from ai_usage where occurred_at >= month_start and occurred_at < month_start + interval '1 month';
  select coalesce(sum(cost_pence),0) into agent_spent from ai_usage where agent_key = new.agent_key and occurred_at >= month_start and occurred_at < month_start + interval '1 month';
  if total_spent + new.cost_pence > coalesce(total_cap,0) then raise exception 'AI spending cap reached (overall)' using errcode = 'P0001'; end if;
  if agent_spent + new.cost_pence > coalesce(agent_cap,0) then raise exception 'AI spending cap reached (agent)' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists ai_usage_guard_trg on ai_usage;
create trigger ai_usage_guard_trg before insert on ai_usage for each row execute function ai_usage_guard();

create table if not exists ai_approvals (
  id          uuid primary key default gen_random_uuid(),
  agent_key   text not null references ai_agents(key) on delete cascade,
  run_id      uuid references ai_runs(id) on delete set null,
  kind        text not null check (kind in ('email_draft','social_post','creator_outreach','wholesale_outreach','price_change','product_copy','report','other')),
  title       text not null check (length(title) between 2 and 160),
  payload     jsonb not null default '{}'::jsonb check (pg_column_size(payload) <= 65536),
  status      text not null default 'proposed' check (status in ('proposed','approved','rejected','executed','expired')),
  decided_by  text,
  decided_at  timestamptz,
  created_at  timestamptz not null default now(),
  check (status = 'proposed' or status = 'expired' or (decided_by is not null and decided_at is not null))
);
create index if not exists ai_approvals_status_idx on ai_approvals (status, created_at desc);

-- A decision is one-way: proposed -> approved | rejected | expired; approved -> executed. Nothing else, and nothing skips approval.
create or replace function ai_approval_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'proposed' then raise exception 'An agent can only propose' using errcode = 'P0001'; end if;
    return new;
  end if;
  if old.status = new.status then return new; end if;
  if not ((old.status = 'proposed' and new.status in ('approved','rejected','expired')) or (old.status = 'approved' and new.status = 'executed')) then
    raise exception 'Invalid approval transition % -> %', old.status, new.status using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists ai_approval_guard_trg on ai_approvals;
create trigger ai_approval_guard_trg before insert or update on ai_approvals for each row execute function ai_approval_guard();

-- Marketing attribution: which source brought a visit or an order. Hashed session id only; no IP, no name, no email.
create table if not exists attribution_touches (
  id           uuid primary key default gen_random_uuid(),
  session_hash text not null check (length(session_hash) between 16 and 128),
  source       text check (source is null or length(source) <= 60),
  medium       text check (medium is null or length(medium) <= 60),
  campaign     text check (campaign is null or length(campaign) <= 80),
  creator_code text check (creator_code is null or length(creator_code) <= 40),
  landing_path text check (landing_path is null or length(landing_path) <= 200),
  order_id     uuid references orders(id) on delete set null,
  occurred_at  timestamptz not null default now()
);
create index if not exists attribution_touches_time_idx on attribution_touches (occurred_at desc);
create index if not exists attribution_touches_campaign_idx on attribution_touches (campaign, creator_code);

do $$ declare t text; begin
  foreach t in array array['ai_agents','ai_budget','ai_schedules','ai_runs','ai_usage','ai_approvals','attribution_touches'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_admin_all', t);
    execute format('create policy %I on %I for all using (is_admin()) with check (is_admin())', t || '_admin_all', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

-- The planned agents, all paused with a zero cap. Names and purposes only; no prompt, key or schedule is stored here.
insert into ai_agents (key, name, purpose) values
  ('content',   'Content drafts',     'Drafts social posts and captions from real product data for approval.'),
  ('creators',  'Creator outreach',   'Finds and drafts partnership messages to creators for approval.'),
  ('wholesale', 'Wholesale prospects','Lists prospective stockists and drafts introductions for approval.'),
  ('insights',  'Weekly insights',    'Summarises revenue, margin, stock and attribution into a weekly report.'),
  ('ramadan',   'Ramadan planning',   'Prepares the Ramadan launch checklist, copy drafts and stock questions.')
on conflict (key) do nothing;

commit;
