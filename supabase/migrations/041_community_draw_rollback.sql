-- Rollback for 041 (never applied automatically). Drops only what 041 added.
drop table if exists public.community_follower_counts;
drop index if exists public.giveaway_draws_prize_uq;
alter table public.giveaway_draws drop column if exists prize_key;
alter table public.giveaway_entries drop constraint if exists giveaway_entries_confirmed_complete;
drop index if exists public.giveaway_entries_email_key_uq; drop index if exists public.giveaway_entries_ig_key_uq; drop index if exists public.giveaway_entries_draw_status_idx;
alter table public.giveaway_entries drop column if exists email_key, drop column if exists ig_key, drop column if exists draw_status, drop column if exists duplicate_of, drop column if exists community_match,
  drop column if exists community_matched_at, drop column if exists whatsapp_verified, drop column if exists whatsapp_verified_at, drop column if exists whatsapp_note, drop column if exists entered_at, drop column if exists confirmed_at;
alter table public.giveaways drop column if exists entry_mode, drop column if exists prizes, drop column if exists close_rule;
