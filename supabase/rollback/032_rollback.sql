-- Rollback for 032 (founder approval needed).
drop function if exists public.preorder_release(text);
drop function if exists public.preorder_allocate(text, text, text, integer, text);
drop table if exists public.preorder_allocations;
drop table if exists public.preorder_capacity;
