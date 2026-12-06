-- 010 — pin the search_path of every public function (Supabase security advisor: function_search_path_mutable).
-- Hardening only: no behaviour change. Every function here references tables in `public` unqualified, so `public` is what it needs;
-- pg_catalog is always searched first. Re-runnable. Apply after 009.
--
-- NOT changed on purpose: is_admin() stays executable by anon and authenticated. Row-level-security policies call it with the
-- caller's own privileges, so revoking execute would break every policy. It returns only whether the caller is an admin.

alter function public._set_updated_at() set search_path = public;
alter function public.orders_sync_status() set search_path = public;
alter function public.available_units(uuid, text) set search_path = public;
alter function public.reserve_stock(text, jsonb, integer) set search_path = public;
alter function public.release_reservation(text) set search_path = public;
alter function public.expire_reservations() set search_path = public;
alter function public.commit_reservation(text) set search_path = public;
alter function public.commit_checkout(text, text, jsonb) set search_path = public;
alter function public.adjust_inventory(uuid, text, integer, text, text, text, text) set search_path = public;
alter function public.receive_incoming(uuid, text, integer) set search_path = public;
alter function public.record_refund(text, integer) set search_path = public;
alter function public.set_fulfilment(uuid, text, text, text, text, text) set search_path = public;
alter function public.claim_webhook_event(text, text, text, jsonb) set search_path = public;
alter function public.finish_webhook_event(text, text, boolean, text) set search_path = public;
alter function public.hit_rate_limit(text, integer, integer) set search_path = public;
alter function public.purge_gift_messages(integer) set search_path = public;
alter function public.inventory_integrity() set search_path = public;
