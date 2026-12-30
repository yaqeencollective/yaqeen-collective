-- Rollback for 042 (never applied automatically). Only possible once no popup_* rows exist.
alter table public.community_events drop constraint if exists community_events_kind_check;
alter table public.community_events add constraint community_events_kind_check check (kind in ('whatsapp_channel_click','whatsapp_group_click','community_view'));
