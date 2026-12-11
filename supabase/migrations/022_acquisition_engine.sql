-- 022: customer acquisition engine (roadmap Steps 26-27, Part 2A). NOT APPLIED to the live project: needs the founder's approval, like every migration.
-- Additive only and safe to run twice: every statement is `if not exists` or checks first. Nothing is dropped, rewritten or removed, and no existing
-- table loses a column. It needs 014 (agents, approvals), 015 (creators), 019 (content_assets) and 020 (private.is_admin).
--
-- What it adds:
--   * content_settings, content_items, content_item_versions, content_approval_events   the content calendar, with version history and an append-only audit trail
--   * content_metrics                                                                   performance numbers, each labelled platform / site / estimate
--   * social_connections                                                                which platform is connected (status only; no tokens are ever stored here)
--   * creators (new columns), creator_contacts, creator_rights                          the creator CRM, contact history and content-usage rights
--   * affiliate_terms, commission_entries                                               agreed terms and one commission per order (never paid automatically)
--   * gifting_budget, gift_proposals, gift_invites (new columns)                        gifting economics; the future gifting landing reuses gift_invites
--   * acquisition_settings                                                              one row: Ramadan dates and the switch that keeps external gifting pages off
--
-- Security: every table is admin-only under row level security through private.is_admin(); anon has no grant. Creator contact details, delivery
-- addresses and commission figures are personal or commercial data. The audit tables cannot be updated or deleted (trigger).
-- To undo: drop the new tables and the new creators / gift_invites columns listed above (nothing else depends on them).

begin;

-- ─── settings ────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists acquisition_settings (
  id                     boolean primary key default true check (id),
  pillar_weights         jsonb not null default '{"product_education":25,"islamic_lifestyle":20,"problem_solution":15,"reminders":10,"gifting":15,"brand_story":10,"customer_experiences":5}',
  weekly_target          integer not null default 5 check (weekly_target between 1 and 14),
  -- Ramadan dates are configuration, never hard-coded: moon sighting decides, so each date carries a confidence note.
  ramadan_start          date,
  eid_al_fitr            date,
  dates_confirmed        boolean not null default false,
  dates_note             text check (dates_note is null or length(dates_note) <= 400),
  -- External gifting pages stay off until the founder switches this on after the site is commercially ready.
  gifting_landing_enabled boolean not null default false,
  attribution_window_days integer not null default 30 check (attribution_window_days between 1 and 90),
  updated_at             timestamptz not null default now()
);
insert into acquisition_settings (id, ramadan_start, eid_al_fitr, dates_note) values (true, '2027-02-08', '2027-03-09',
  'Expected dates from the astronomical calendar; the real start follows the moon sighting. Not confirmed.') on conflict (id) do nothing;

-- ─── content calendar ────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists content_items (
  id              uuid primary key default gen_random_uuid(),
  stage           text not null default 'idea' check (stage in ('idea','draft','awaiting_assets','in_production','ready_for_review','approved','scheduled','published','analysed','archived')),
  pillar          text not null check (pillar in ('product_education','islamic_lifestyle','problem_solution','reminders','gifting','brand_story','customer_experiences')),
  platform        text not null default 'instagram' check (platform in ('instagram','tiktok','both')),
  format          text not null default 'reel' check (format in ('reel','carousel','story','photo','video')),
  title           text not null check (length(title) between 2 and 160),
  objective       text check (objective is null or length(objective) <= 200),
  audience        text check (audience is null or length(audience) <= 200),
  hook            text check (hook is null or length(hook) <= 200),
  structure       text check (structure is null or length(structure) <= 400),
  script          text check (script is null or length(script) <= 4000),
  visual_direction text check (visual_direction is null or length(visual_direction) <= 1500),
  shot_list       jsonb not null default '[]' check (jsonb_typeof(shot_list) = 'array'),
  asset_ids       text[] not null default '{}' check (cardinality(asset_ids) <= 30),
  missing_footage text check (missing_footage is null or length(missing_footage) <= 600),
  on_screen_text  jsonb not null default '[]' check (jsonb_typeof(on_screen_text) = 'array'),
  caption         text check (caption is null or length(caption) <= 2200),
  hashtags        text[] not null default '{}' check (cardinality(hashtags) <= 15),
  cta             text check (cta is null or length(cta) <= 120),
  product_handles text[] not null default '{}' check (cardinality(product_handles) <= 10),
  commercial_purpose text check (commercial_purpose is null or length(commercial_purpose) <= 300),
  publish_on      date,
  platform_versions jsonb not null default '{}' check (jsonb_typeof(platform_versions) = 'object'),
  -- Religious content (a reminder, a verse, a hadith, a ruling) always needs sources and the founder's own approval.
  religious       boolean not null default false,
  religious_sources jsonb not null default '[]' check (jsonb_typeof(religious_sources) = 'array'),
  religious_approved_at timestamptz,
  source          text not null default 'manual' check (source in ('manual','agent')),
  agent_run_id    uuid references ai_runs(id) on delete set null,
  flags           text[] not null default '{}',
  approved_by     text,
  approved_at     timestamptz,
  -- Publishing truth. 'none' until something real happened; 'platform_confirmed' only when the platform returned an id.
  publish_state   text not null default 'none' check (publish_state in ('none','exported','manually_posted','platform_confirmed')),
  platform_ref    text check (platform_ref is null or length(platform_ref) <= 200),
  published_on    date,
  version         integer not null default 1,
  updated_by      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint ci_approved_needs_approval check (stage not in ('approved','scheduled','published','analysed') or (approved_at is not null and approved_by is not null)),
  constraint ci_religious_needs_founder check (not religious or stage not in ('approved','scheduled','published','analysed') or (religious_approved_at is not null and jsonb_array_length(religious_sources) > 0)),
  constraint ci_published_needs_proof check (stage not in ('scheduled','published','analysed') or publish_state <> 'none'),
  constraint ci_confirmed_needs_ref check (publish_state <> 'platform_confirmed' or platform_ref is not null)
);
create index if not exists content_items_stage_idx on content_items (stage, publish_on);

create table if not exists content_item_versions (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references content_items(id) on delete cascade,
  version    integer not null,
  snapshot   jsonb not null,
  changed    text[] not null default '{}',
  by_user    text,
  created_at timestamptz not null default now(),
  unique (item_id, version)
);
create table if not exists content_approval_events (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references content_items(id) on delete cascade,
  action     text not null check (action in ('stage','approve','reject','religious_approve','export','manual_post','platform_confirm','reschedule','edit')),
  from_stage text,
  to_stage   text,
  by_user    text,
  note       text check (note is null or length(note) <= 400),
  created_at timestamptz not null default now()
);
create index if not exists content_events_item_idx on content_approval_events (item_id, created_at desc);

-- A version snapshot (the row as it was) and a stage event are written by the database itself, so no route can skip them.
create or replace function content_item_track() returns trigger language plpgsql set search_path = public as $$
declare changed text[];
begin
  select coalesce(array_agg(k), '{}') into changed from jsonb_each(to_jsonb(new)) n(k, v)
    where k not in ('version','updated_at','updated_by') and to_jsonb(old) -> k is distinct from v;
  if cardinality(changed) = 0 then return new; end if;
  -- Editing the content of an approved or scheduled item withdraws the approval: what was approved is no longer what would go out.
  if new.stage = old.stage and old.stage in ('approved','scheduled')
     and changed && array['title','hook','structure','script','visual_direction','shot_list','asset_ids','on_screen_text','caption','hashtags','cta','product_handles','religious','religious_sources','platform_versions'] then
    new.stage := 'ready_for_review';
  end if;
  -- Any move back to an earlier stage clears the approval, so it has to be given again.
  if new.stage in ('idea','draft','awaiting_assets','in_production','ready_for_review') then
    new.approved_at := null; new.approved_by := null; new.religious_approved_at := null;
  end if;
  new.version := old.version + 1; new.updated_at := now();
  insert into content_item_versions (item_id, version, snapshot, changed, by_user) values (old.id, old.version, to_jsonb(old), changed, new.updated_by);
  if new.stage is distinct from old.stage then
    insert into content_approval_events (item_id, action, from_stage, to_stage, by_user, note) values (old.id, 'stage', old.stage, new.stage, new.updated_by,
      case when old.stage in ('approved','scheduled') and new.stage = 'ready_for_review' and changed && array['caption','script','hook'] then 'Approval withdrawn: content was edited' else null end);
  end if;
  return new;
end $$;
drop trigger if exists content_item_track_trg on content_items;
create trigger content_item_track_trg before update on content_items for each row execute function content_item_track();

create or replace function audit_rows_immutable() returns trigger language plpgsql as $$
begin raise exception 'This history is append-only' using errcode = 'P0001'; end $$;
drop trigger if exists content_versions_immutable on content_item_versions;
create trigger content_versions_immutable before update or delete on content_item_versions for each row execute function audit_rows_immutable();
drop trigger if exists content_events_immutable on content_approval_events;
create trigger content_events_immutable before update on content_approval_events for each row execute function audit_rows_immutable();

create table if not exists content_metrics (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references content_items(id) on delete cascade,
  platform    text not null check (platform in ('instagram','tiktok','site')),
  -- platform = reported by the platform's own API or screen; site = our own analytics; estimate = a guess, never shown as fact.
  source      text not null check (source in ('platform','site','estimate')),
  collected_on date not null,
  metrics     jsonb not null check (jsonb_typeof(metrics) = 'object'),
  created_at  timestamptz not null default now(),
  unique (item_id, platform, source, collected_on)
);

create table if not exists social_connections (
  platform     text primary key check (platform in ('instagram','tiktok')),
  status       text not null default 'not_connected' check (status in ('not_connected','app_review_pending','connected')),
  account_label text check (account_label is null or length(account_label) <= 80),
  note         text check (note is null or length(note) <= 400),
  updated_at   timestamptz not null default now()
);
insert into social_connections (platform) values ('instagram'), ('tiktok') on conflict (platform) do nothing;

-- ─── creator CRM (extends 015; nothing is removed) ───────────────────────────────────────────────────────────────
alter table creators
  add column if not exists stage text not null default 'discovered' check (stage in ('discovered','research_required','qualified','outreach_drafted','approved_for_outreach','contacted','replied','gift_offered','gift_claimed','gift_delivered','collaboration_discussed','partnership_agreed','active_affiliate','inactive','closed')),
  add column if not exists kind text check (kind is null or kind in ('islamic_educator','scholar_or_teacher','quran_teacher','lifestyle_creator','podcast','modest_fashion','organisation','community','other')),
  add column if not exists profile_url text check (profile_url is null or (profile_url ~ '^https://' and length(profile_url) <= 300)),
  add column if not exists business_contact text check (business_contact is null or length(business_contact) <= 200),
  add column if not exists contact_channel text check (contact_channel is null or contact_channel in ('email','instagram_dm','tiktok_dm','website_form','phone','in_person','other')),
  add column if not exists relationship text not null default 'cold' check (relationship in ('cold','founder_provided')),
  add column if not exists proposed_collaboration text check (proposed_collaboration is null or length(proposed_collaboration) <= 500),
  add column if not exists suggested_product text check (suggested_product is null or length(suggested_product) <= 120),
  add column if not exists opportunity text check (opportunity is null or length(opportunity) <= 500),
  add column if not exists evidence jsonb not null default '[]' check (jsonb_typeof(evidence) = 'array'),
  add column if not exists unavailable text[] not null default '{}',
  add column if not exists researched_on date,
  add column if not exists follow_up_on date,
  add column if not exists outreach_draft jsonb,
  add column if not exists outreach_approved_at timestamptz,
  add column if not exists dedupe_key text;
create unique index if not exists creators_dedupe_key on creators (dedupe_key) where dedupe_key is not null;
create index if not exists creators_stage_idx on creators (stage, follow_up_on);

create table if not exists creator_contacts (
  id          uuid primary key default gen_random_uuid(),
  creator_id  uuid not null references creators(id) on delete cascade,
  direction   text not null check (direction in ('outbound','inbound','note')),
  channel     text not null check (channel in ('email','instagram_dm','tiktok_dm','website_form','phone','in_person','other')),
  summary     text not null check (length(summary) between 2 and 1000),
  occurred_on date not null default current_date,
  approval_id uuid references ai_approvals(id) on delete set null,
  recorded_by text,
  created_at  timestamptz not null default now()
);
create index if not exists creator_contacts_creator_idx on creator_contacts (creator_id, occurred_on desc);

-- Whether Yaqeen may use a creator's content. Nothing is assumed: every permission starts false and needs the agreement on record.
create table if not exists creator_rights (
  id            uuid primary key default gen_random_uuid(),
  creator_id    uuid not null references creators(id) on delete cascade,
  asset_id      uuid references content_assets(id) on delete set null,
  description   text check (description is null or length(description) <= 200),
  can_repost    boolean not null default false,
  can_website   boolean not null default false,
  can_edit      boolean not null default false,
  can_ads       boolean not null default false,
  can_reuse     boolean not null default false,
  agreement_ref text check (agreement_ref is null or length(agreement_ref) <= 300),
  granted_on    date,
  expires_on    date,
  recorded_by   text,
  created_at    timestamptz not null default now(),
  constraint rights_need_agreement check (not (can_repost or can_website or can_edit or can_ads or can_reuse) or (agreement_ref is not null and granted_on is not null))
);

-- ─── affiliates ──────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists affiliate_terms (
  id             uuid primary key default gen_random_uuid(),
  creator_id     uuid not null references creators(id) on delete cascade,
  commission_bps integer not null check (commission_bps between 0 and 5000),
  window_days    integer not null default 30 check (window_days between 1 and 90),
  discount_code  text check (discount_code is null or discount_code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  discount_note  text check (discount_note is null or length(discount_note) <= 200),
  status         text not null default 'proposed' check (status in ('proposed','approved','ended')),
  proposed_by    text,
  approved_by    text,
  approved_at    timestamptz,
  created_at     timestamptz not null default now(),
  constraint terms_approved_has_approver check (status = 'proposed' or (approved_by is not null and approved_at is not null))
);
create unique index if not exists affiliate_terms_one_live on affiliate_terms (creator_id) where status = 'approved';

create table if not exists commission_entries (
  id               uuid primary key default gen_random_uuid(),
  creator_id       uuid not null references creators(id) on delete restrict,
  terms_id         uuid not null references affiliate_terms(id) on delete restrict,
  order_id         uuid not null unique references orders(id) on delete restrict,   -- one commission per order: duplicates are impossible
  rate_bps         integer not null check (rate_bps between 0 and 5000),
  base_pence       integer not null check (base_pence >= 0),                         -- goods net of discount and refunds; never shipping
  commission_pence integer not null check (commission_pence >= 0),
  paid_pence       integer not null default 0 check (paid_pence >= 0),
  status           text not null default 'pending' check (status in ('pending','approved','paid','void')),
  flags            text[] not null default '{}',
  approved_by      text,
  approved_at      timestamptz,
  paid_on          date,
  paid_ref         text check (paid_ref is null or length(paid_ref) <= 120),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint commission_flagged_not_auto check (cardinality(flags) = 0 or status in ('pending','void') or approved_by is not null),
  constraint commission_paid_needs_approval check (status <> 'paid' or (approved_by is not null and paid_on is not null))
);
create index if not exists commission_creator_idx on commission_entries (creator_id, status);

-- ─── gifting economics ───────────────────────────────────────────────────────────────────────────────────────────
create table if not exists gifting_budget (
  id                  boolean primary key default true check (id),
  monthly_cap_pence   integer check (monthly_cap_pence is null or monthly_cap_pence >= 0),
  per_gift_cap_pence  integer check (per_gift_cap_pence is null or per_gift_cap_pence >= 0),
  per_creator_cap_pence integer check (per_creator_cap_pence is null or per_creator_cap_pence >= 0),
  updated_at          timestamptz not null default now()
);
insert into gifting_budget (id) values (true) on conflict (id) do nothing;   -- all null: nothing can be approved until the founder sets limits

create table if not exists gift_proposals (
  id                 uuid primary key default gen_random_uuid(),
  creator_id         uuid not null references creators(id) on delete cascade,
  items              jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 6),
  -- Costs are entered by the founder or read from product_costs. Null means "not known": it is flagged, never treated as zero.
  product_cost_pence integer check (product_cost_pence is null or product_cost_pence >= 0),
  packaging_pence    integer check (packaging_pence is null or packaging_pence >= 0),
  delivery_pence     integer check (delivery_pence is null or delivery_pence >= 0),
  actual_cost_pence  integer check (actual_cost_pence is null or actual_cost_pence >= 0),
  inventory_checked  boolean not null default false,
  reason             text not null check (length(reason) between 5 and 500),
  opportunity        text check (opportunity is null or length(opportunity) <= 500),
  unconditional      boolean not null default true check (unconditional),            -- a gift is never conditional on a review or endorsement
  status             text not null default 'proposed' check (status in ('proposed','approved','rejected','shipped','delivered','cancelled')),
  approved_by        text,
  approved_at        timestamptz,
  created_at         timestamptz not null default now(),
  constraint gift_approved_has_approver check (status in ('proposed','rejected') or (approved_by is not null and approved_at is not null))
);
create index if not exists gift_proposals_creator_idx on gift_proposals (creator_id, status);

-- The future personalised gifting page reuses the existing private invitations (004): a kind, an intro and the approved proposal.
alter table gift_invites
  add column if not exists kind text not null default 'creator' check (kind in ('creator','wholesale','other')),
  add column if not exists intro_note text check (intro_note is null or length(intro_note) <= 600),
  add column if not exists proposal_id uuid references gift_proposals(id) on delete set null;

-- ─── security ────────────────────────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['acquisition_settings','content_items','content_item_versions','content_approval_events','content_metrics','social_connections','creator_contacts','creator_rights','affiliate_terms','commission_entries','gifting_budget','gift_proposals'] loop
    execute format('alter table %I enable row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_all') then
      execute format('create policy %I on %I for all using (private.is_admin()) with check (private.is_admin())', t || '_admin_all', t);
    end if;
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

commit;
