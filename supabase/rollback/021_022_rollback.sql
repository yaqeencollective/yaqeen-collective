-- Rollback for migrations 021 and 022 (NOT a migration: never applied automatically; lives outside supabase/migrations).
-- Both migrations are additive, so rolling back removes only what they added. Run it only if the founder asks, and only while the new tables hold
-- nothing that must be kept (export first). Nothing here touches products, reviews, orders, customers, finance, auth or AI configuration.
-- Order matters: dependants first.
begin;
drop table if exists commission_entries;
drop table if exists affiliate_terms;
drop table if exists creator_rights;
drop table if exists creator_contacts;
drop table if exists content_metrics;
drop table if exists content_approval_events;
drop table if exists content_item_versions;
alter table gift_invites drop column if exists proposal_id, drop column if exists intro_note, drop column if exists kind;
drop table if exists gift_proposals;
drop table if exists gifting_budget;
drop table if exists content_items;
drop table if exists social_connections;
drop table if exists acquisition_settings;
drop function if exists content_item_track();
drop function if exists audit_rows_immutable();
drop index if exists creators_dedupe_key; drop index if exists creators_stage_idx;
alter table creators drop column if exists dedupe_key, drop column if exists outreach_approved_at, drop column if exists outreach_draft, drop column if exists follow_up_on,
  drop column if exists researched_on, drop column if exists unavailable, drop column if exists evidence, drop column if exists opportunity, drop column if exists suggested_product,
  drop column if exists proposed_collaboration, drop column if exists relationship, drop column if exists contact_channel, drop column if exists business_contact,
  drop column if exists profile_url, drop column if exists kind, drop column if exists stage;
drop index if exists gift_invites_creator_idx;
alter table gift_invites drop column if exists creator_id;
commit;
