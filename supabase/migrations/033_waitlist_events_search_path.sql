-- 033: security hardening (Supabase advisor): pin the search_path of the append-only trigger function. Additive, no data change.
alter function public.waitlist_events_append_only() set search_path = public;
