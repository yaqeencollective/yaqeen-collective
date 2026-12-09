-- APPLIED to the live project on 9 Dec 2026 on the founder's approval and verified (docs/SECURITY_REVIEW.md). Not safe to run twice.
-- Purpose: stop `public.is_admin()` (SECURITY DEFINER) being callable through the public API as /rest/v1/rpc/is_admin
-- (the Supabase advisor warning), without touching a single policy.
--
-- Why this is safe: policies store the function by object id, so moving the function keeps all 61 public policies
-- and the storage policies working. Anonymous and signed-in roles still need USAGE on the schema and EXECUTE on the
-- function so row-level security can evaluate it; they just can no longer reach it through the REST API, which only
-- exposes the `public` schema.
--
-- Tested 8 Dec 2026 on the live project inside a transaction that was rolled back deliberately: before and after
-- counts were identical for anonymous reads (products 17, reviews 29, product_images 19), the founder's admin check
-- stayed true, the admins table and storage objects stayed readable for the founder, anonymous storage stayed at 0.
-- Afterwards the live database was confirmed unchanged (function still in public, no `private` schema).
--
-- To undo: alter function private.is_admin() set schema public;

create schema if not exists private;
alter function public.is_admin() set schema private;
grant usage on schema private to anon, authenticated;
