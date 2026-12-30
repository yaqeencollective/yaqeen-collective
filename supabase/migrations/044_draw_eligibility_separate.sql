-- 044: Community Draw: marketing consent is separate from giveaway eligibility (founder, 31 Dec 2026).
-- Being on the email community list (and whether the address is confirmed) is now INFORMATION shown to the admin, never a condition of entry.
-- A confirmed entry needs: Instagram username, email address (to contact the winner and stop duplicates) and a manually verified WhatsApp Channel follow.
-- Also records the community subscription state seen at entry time and why a duplicate was flagged. Additive; no DELETE.
alter table public.giveaway_entries drop constraint if exists giveaway_entries_confirmed_complete;
alter table public.giveaway_entries
  add column if not exists community_status text check (community_status is null or community_status in ('subscribed','pending','unsubscribed','bounced')),
  add column if not exists duplicate_reason text check (duplicate_reason is null or duplicate_reason in ('email','username','both'));
alter table public.giveaway_entries add constraint giveaway_entries_confirmed_complete
  check (draw_status <> 'confirmed' or (email_key is not null and ig_key is not null and whatsapp_verified)) not valid;
