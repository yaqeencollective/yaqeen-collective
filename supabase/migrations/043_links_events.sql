-- 043: link-in-bio measurement. Widens the allowed event kinds on community_events (anonymous: kind, link id as campaign, traffic source, time; no personal data).
-- link_click = a tap on one destination of /links; links_view = the page was opened. Taps are not followers, sign-ups or orders. Additive; no DELETE.
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.community_events'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%whatsapp_channel_click%' loop
    execute format('alter table public.community_events drop constraint %I', c);
  end loop;
  alter table public.community_events add constraint community_events_kind_check
    check (kind in ('whatsapp_channel_click','whatsapp_group_click','community_view','popup_impression','popup_dismiss','popup_details_click','link_click','links_view'));
end $$;
