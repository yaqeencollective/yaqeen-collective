-- Rollback for 043 (never applied automatically). Only possible once no link_click or links_view rows exist.
alter table public.community_events drop constraint if exists community_events_kind_check;
alter table public.community_events add constraint community_events_kind_check check (kind in ('whatsapp_channel_click','whatsapp_group_click','community_view','popup_impression','popup_dismiss','popup_details_click'));
