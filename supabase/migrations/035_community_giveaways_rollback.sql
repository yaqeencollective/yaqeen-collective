drop table if exists public.giveaway_draws; drop table if exists public.giveaway_entries; drop table if exists public.giveaways; drop table if exists public.community_events;
drop index if exists public.subscribers_confirm_token_idx;
alter table public.subscribers drop column if exists confirm_token, drop column if exists utm, drop column if exists ref_code, drop column if exists consent_version, drop column if exists topics, drop column if exists interests, drop column if exists first_name;
