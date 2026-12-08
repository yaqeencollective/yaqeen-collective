-- 017 — Finance records, agent controls, durable job queue, approval binding, attribution columns (Part 1, Steps 24-25).
-- ADDITIVE AND RE-RUNNABLE. Adds new tables and new columns only. Nothing is removed, renamed or rewritten; no existing row is changed.
-- The one replaced object is the spend-guard function (create or replace): same trigger, stricter checks (daily caps, emergency pause,
-- per-run cap, provider cap, serialised so two concurrent requests cannot both pass). Caps stay at £0 by default, so nothing can be spent.

begin;

-- 1. Business expenses (recurring and one-off). Amounts are GBP pence; a foreign-currency amount is recorded as stated plus its GBP value.
create table if not exists expenses (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(name) between 2 and 120),
  category      text not null check (category in ('hosting','database','ai','video','email','domains','software','sourcing','samples','packaging','shipping','marketing','gifting','advertising','professional','other')),
  amount_pence  integer not null check (amount_pence >= 0 and amount_pence <= 100000000),
  currency      text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  original_minor integer check (original_minor is null or original_minor >= 0),
  frequency     text not null default 'one_off' check (frequency in ('one_off','monthly','annual')),
  paid_on       date not null,
  next_renewal  date,
  merchant      text check (merchant is null or length(merchant) <= 120),
  notes         text check (notes is null or length(notes) <= 1000),
  receipt_url   text check (receipt_url is null or (length(receipt_url) <= 500 and receipt_url ~ '^https://')),
  status        text not null default 'active' check (status in ('active','cancelled')),
  cancelled_on  date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists expenses_paid_idx on expenses (paid_on);

-- 2. Product cost history. One row per change; an order is costed with the latest row effective on its date, never today's cost.
create table if not exists product_costs (
  id               uuid primary key default gen_random_uuid(),
  product_handle   text not null,
  variant_sku      text,
  effective_from   date not null,
  supplier_unit_minor integer not null check (supplier_unit_minor >= 0),      -- in the purchase currency, minor units
  purchase_currency text not null default 'GBP' check (purchase_currency ~ '^[A-Z]{3}$'),
  fx_rate          numeric(12,6) not null default 1 check (fx_rate > 0),       -- GBP per 1 unit of purchase currency, as used
  intl_shipping_pence integer not null default 0 check (intl_shipping_pence >= 0),
  duty_pence       integer not null default 0 check (duty_pence >= 0),
  irrecoverable_tax_pence integer not null default 0 check (irrecoverable_tax_pence >= 0),
  customs_pence    integer not null default 0 check (customs_pence >= 0),
  packaging_pence  integer not null default 0 check (packaging_pence >= 0),
  delivery_pence   integer not null default 0 check (delivery_pence >= 0),     -- domestic delivery allocated per unit
  wholesale_pence  integer check (wholesale_pence is null or wholesale_pence >= 0),
  note             text check (note is null or length(note) <= 300),
  created_at       timestamptz not null default now()
);
create unique index if not exists product_costs_unique_key on product_costs (product_handle, coalesce(variant_sku, ''), effective_from);
create index if not exists product_costs_handle_idx on product_costs (product_handle, effective_from desc);

-- 3. Agent controls. Definitions (objective, scope, tools) live in code (lib/agents/registry.ts); only changeable state lives here.
alter table ai_agents add column if not exists autonomy_level integer not null default 0 check (autonomy_level between 0 and 4);
alter table ai_agents add column if not exists daily_cap_pence integer not null default 0 check (daily_cap_pence between 0 and 100000000);
alter table ai_agents add column if not exists max_cost_per_run_pence integer check (max_cost_per_run_pence is null or max_cost_per_run_pence between 0 and 100000000);
alter table ai_agents add column if not exists max_requests_per_run integer not null default 5 check (max_requests_per_run between 0 and 100);
alter table ai_agents add column if not exists allowed_models text[] not null default '{}';
alter table ai_agents add column if not exists emergency_stopped boolean not null default false;
alter table ai_budget add column if not exists daily_cap_pence integer not null default 0 check (daily_cap_pence between 0 and 100000000);
alter table ai_budget add column if not exists emergency_pause boolean not null default false;
alter table ai_budget add column if not exists provider_caps jsonb not null default '{}'::jsonb check (jsonb_typeof(provider_caps) = 'object');
alter table ai_usage add column if not exists kind text not null default 'model' check (kind in ('model','search','image','video','email'));
alter table ai_usage add column if not exists actual_cost_pence integer check (actual_cost_pence is null or actual_cost_pence >= 0);
alter table ai_usage add column if not exists calls integer not null default 1 check (calls >= 0);
alter table ai_runs add column if not exists workflow text check (workflow is null or length(workflow) <= 80);
alter table ai_runs add column if not exists data_sources text[] not null default '{}';
alter table ai_runs add column if not exists output jsonb check (output is null or pg_column_size(output) <= 65536);
alter table ai_runs add column if not exists est_cost_pence integer not null default 0 check (est_cost_pence >= 0);
alter table ai_runs add column if not exists job_id uuid;

-- Thirteen agents (the original five stay as they are). All paused, level 0, £0.
insert into ai_agents (key, name, purpose) values
  ('social',     'Social media',          'Schedules and publishes approved content through authorised Instagram and TikTok integrations.'),
  ('affiliate',  'Affiliates',            'Manages creator referral links, attribution, commissions and collaboration profitability.'),
  ('seo',        'SEO',                   'Finds organic search opportunities and prepares product-page improvements.'),
  ('retention',  'Customer retention',    'Prepares repeat-purchase journeys and approved email campaigns for consenting customers.'),
  ('reviews',    'Review intelligence',   'Analyses genuine customer feedback and recommends product improvements.'),
  ('supplier',   'Supplier intelligence', 'Researches suppliers, compares quotations and surfaces product opportunities.'),
  ('operations', 'Inventory and operations', 'Monitors stock, fulfilment and operational risks, and suggests reorders.'),
  ('support',    'Customer support',      'Prepares accurate replies from approved policies and authorised order information.'),
  ('finance',    'Financial intelligence','Monitors profitability, expenses, cash flow, marketing cost and VAT turnover.'),
  ('founder',    'Founder intelligence',  'Provides concise, prioritised business briefings.')
on conflict (key) do nothing;

-- The spend guard, replaced in place. Serialised with an advisory lock so concurrent requests cannot both pass. A cap of 0 refuses everything.
create or replace function ai_usage_guard() returns trigger language plpgsql set search_path = public as $$
declare
  month_start timestamptz := date_trunc('month', new.occurred_at at time zone 'UTC') at time zone 'UTC';
  day_start   timestamptz := date_trunc('day', new.occurred_at at time zone 'UTC') at time zone 'UTC';
  b ai_budget%rowtype; a ai_agents%rowtype;
  spent bigint; pcap integer; pspent bigint;
begin
  perform pg_advisory_xact_lock(hashtext('ai_usage_guard'));
  select * into b from ai_budget where id;
  select * into a from ai_agents where key = new.agent_key;
  if coalesce(b.emergency_pause, false) then raise exception 'AI emergency pause is on' using errcode = 'P0001'; end if;
  if coalesce(a.emergency_stopped, false) then raise exception 'This agent is emergency-stopped' using errcode = 'P0001'; end if;
  if a.status <> 'active' then raise exception 'This agent is not active' using errcode = 'P0001'; end if;
  select coalesce(sum(cost_pence),0) into spent from ai_usage where occurred_at >= month_start and occurred_at < month_start + interval '1 month';
  if spent + new.cost_pence > coalesce(b.monthly_cap_pence,0) then raise exception 'AI spending cap reached (overall)' using errcode = 'P0001'; end if;
  select coalesce(sum(cost_pence),0) into spent from ai_usage where agent_key = new.agent_key and occurred_at >= month_start and occurred_at < month_start + interval '1 month';
  if spent + new.cost_pence > coalesce(a.monthly_cap_pence,0) then raise exception 'AI spending cap reached (agent)' using errcode = 'P0001'; end if;
  select coalesce(sum(cost_pence),0) into spent from ai_usage where occurred_at >= day_start and occurred_at < day_start + interval '1 day';
  if spent + new.cost_pence > coalesce(b.daily_cap_pence,0) then raise exception 'AI daily cap reached (overall)' using errcode = 'P0001'; end if;
  select coalesce(sum(cost_pence),0) into spent from ai_usage where agent_key = new.agent_key and occurred_at >= day_start and occurred_at < day_start + interval '1 day';
  if spent + new.cost_pence > coalesce(a.daily_cap_pence,0) then raise exception 'AI daily cap reached (agent)' using errcode = 'P0001'; end if;
  if new.run_id is not null and a.max_cost_per_run_pence is not null then
    select coalesce(sum(cost_pence),0) into spent from ai_usage where run_id = new.run_id;
    if spent + new.cost_pence > a.max_cost_per_run_pence then raise exception 'AI cost limit for this run reached' using errcode = 'P0001'; end if;
  end if;
  pcap := (b.provider_caps ->> new.provider)::integer;
  if pcap is not null then
    select coalesce(sum(cost_pence),0) into pspent from ai_usage where provider = new.provider and occurred_at >= month_start and occurred_at < month_start + interval '1 month';
    if pspent + new.cost_pence > pcap then raise exception 'AI provider cap reached' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;

-- 4. Durable job queue. Claimed by the app with a conditional update (one winner), leased, retried with backoff, never run twice for one key.
create table if not exists ai_jobs (
  id              uuid primary key default gen_random_uuid(),
  agent_key       text not null references ai_agents(key) on delete restrict,
  kind            text not null default 'scheduled' check (kind in ('scheduled','manual','event','approval')),
  workflow        text not null default 'weekly_report' check (length(workflow) between 2 and 80),
  payload         jsonb not null default '{}'::jsonb check (pg_column_size(payload) <= 16384),
  status          text not null default 'queued' check (status in ('queued','running','succeeded','failed','dead','cancelled')),
  run_after       timestamptz not null default now(),
  attempts        integer not null default 0 check (attempts >= 0),
  max_attempts    integer not null default 3 check (max_attempts between 1 and 10),
  locked_by       text,
  locked_until    timestamptz,
  idempotency_key text not null check (length(idempotency_key) between 6 and 160),
  last_error      text check (last_error is null or length(last_error) <= 500),
  run_id          uuid,
  created_at      timestamptz not null default now(),
  finished_at     timestamptz
);
create unique index if not exists ai_jobs_idem_key on ai_jobs (idempotency_key);
create index if not exists ai_jobs_due_idx on ai_jobs (status, run_after);

-- 5. Approval binding. The reviewed action is stored with its SHA-256; an approval records the hash it approved and the action cannot change afterwards.
alter table ai_approvals add column if not exists action_type text check (action_type is null or length(action_type) <= 60);
alter table ai_approvals add column if not exists action jsonb check (action is null or pg_column_size(action) <= 65536);
alter table ai_approvals add column if not exists action_hash text check (action_hash is null or length(action_hash) = 64);
alter table ai_approvals add column if not exists approved_hash text check (approved_hash is null or length(approved_hash) = 64);
alter table ai_approvals add column if not exists reason text check (reason is null or length(reason) <= 1000);
alter table ai_approvals add column if not exists evidence jsonb check (evidence is null or pg_column_size(evidence) <= 16384);
alter table ai_approvals add column if not exists expected_benefit text check (expected_benefit is null or length(expected_benefit) <= 500);
alter table ai_approvals add column if not exists estimated_cost_pence integer check (estimated_cost_pence is null or estimated_cost_pence >= 0);
alter table ai_approvals add column if not exists inventory_impact text check (inventory_impact is null or length(inventory_impact) <= 300);
alter table ai_approvals add column if not exists risks text check (risks is null or length(risks) <= 500);
alter table ai_approvals add column if not exists deadline date;
alter table ai_approvals add column if not exists revision_requested boolean not null default false;
alter table ai_approvals add column if not exists revision_note text check (revision_note is null or length(revision_note) <= 500);
alter table ai_approvals add column if not exists supersedes uuid;
alter table ai_approvals add column if not exists risk_level text not null default 'normal' check (risk_level in ('low','normal','high'));

create or replace function ai_approval_binding() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    -- once decided, the reviewed action can never change
    if old.status <> 'proposed' and (new.action is distinct from old.action or new.action_hash is distinct from old.action_hash or new.payload is distinct from old.payload) then
      raise exception 'An approved or decided action cannot be changed' using errcode = 'P0001';
    end if;
    -- an approval is bound to the exact action that was on screen
    if new.status = 'approved' and old.status = 'proposed' then
      if new.action_hash is not null and new.approved_hash is distinct from new.action_hash then
        raise exception 'Approval must name the exact reviewed action' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'ai_approval_binding_trg') then
    create trigger ai_approval_binding_trg before update on ai_approvals for each row execute function ai_approval_binding();
  end if;
end $$;

-- 6. Attribution: UTM content/term, a test flag, and exactly one attribution row per order.
alter table analytics_events add column if not exists utm_content text check (utm_content is null or length(utm_content) <= 80);
alter table analytics_events add column if not exists utm_term text check (utm_term is null or length(utm_term) <= 80);
alter table attribution_touches add column if not exists utm_content text check (utm_content is null or length(utm_content) <= 80);
alter table attribution_touches add column if not exists utm_term text check (utm_term is null or length(utm_term) <= 80);
create unique index if not exists attribution_touches_order_key on attribution_touches (order_id) where order_id is not null;

-- 7. Row level security: admin only; anon revoked.
alter table expenses enable row level security;
alter table product_costs enable row level security;
alter table ai_jobs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'expenses' and policyname = 'expenses_admin_all') then
    create policy expenses_admin_all on expenses for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'product_costs' and policyname = 'product_costs_admin_all') then
    create policy product_costs_admin_all on product_costs for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ai_jobs' and policyname = 'ai_jobs_admin_all') then
    create policy ai_jobs_admin_all on ai_jobs for all using (is_admin()) with check (is_admin());
  end if;
end $$;
revoke all on expenses from anon;
revoke all on product_costs from anon;
revoke all on ai_jobs from anon;

commit;
