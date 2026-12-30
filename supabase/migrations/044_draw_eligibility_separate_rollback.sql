-- Rollback for 044 (never applied automatically).
alter table public.giveaway_entries drop constraint if exists giveaway_entries_confirmed_complete;
alter table public.giveaway_entries drop column if exists community_status, drop column if exists duplicate_reason;
alter table public.giveaway_entries add constraint giveaway_entries_confirmed_complete check (draw_status <> 'confirmed' or (email_key is not null and ig_key is not null and community_match and whatsapp_verified)) not valid;
