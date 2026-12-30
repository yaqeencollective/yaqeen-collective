-- 042: welcome pop-up measurement. Widens the allowed event kinds on community_events (anonymous counts: kind, source, campaign, time; no personal data).
-- Impressions, dismissals and "giveaway details" taps are logged separately from WhatsApp link clicks (which /go/whatsapp already logs) and from giveaway entries (giveaway_entries).
-- A WhatsApp click is never a follower: the website cannot see who joins the Channel. Additive; no DELETE.
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.community_events'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%whatsapp_channel_click%' loop
    execute format('alter table public.community_events drop constraint %I', c);
  end loop;
  alter table public.community_events add constraint community_events_kind_check
    check (kind in ('whatsapp_channel_click','whatsapp_group_click','community_view','popup_impression','popup_dismiss','popup_details_click'));
end $$;
