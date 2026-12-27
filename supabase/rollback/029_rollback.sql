-- Rollback for migration 029 (campaign waiting lists). NOT applied automatically; run only if the founder approves.
-- Destroys any campaign registrations and the append-only waitlist_events log. Export them first (Admin > Winter Drop > full export).
-- Existing waitlist_entries rows and columns from earlier migrations are untouched: only columns added by 029 are removed.
drop table if exists public.waitlist_events;
drop function if exists public.waitlist_events_append_only();
drop index if exists public.waitlist_invite_token_idx, public.waitlist_unsub_token_idx, public.waitlist_campaign_idx, public.waitlist_retention_idx;
alter table public.waitlist_entries
  drop column if exists campaign, drop column if exists first_name, drop column if exists height_cm, drop column if exists second_colour,
  drop column if exists utm, drop column if exists ref_code, drop column if exists consent_at, drop column if exists consent_version,
  drop column if exists privacy_version, drop column if exists unsubscribed_at, drop column if exists unsubscribe_token_hash,
  drop column if exists retention_until, drop column if exists erased_at, drop column if exists invite_token_hash,
  drop column if exists redeem_expires_at, drop column if exists redeem_started_at, drop column if exists redeemed_at, drop column if exists redeemed_order_id;
