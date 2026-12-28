-- Rollback for 032 (founder approval needed). Removes only what 032 added; pre-order counts are lost.
drop function if exists public.preorder_release(text);
drop function if exists public.preorder_allocate(text, jsonb);
drop table if exists public.preorder_allocations;
drop table if exists public.preorder_capacity;
