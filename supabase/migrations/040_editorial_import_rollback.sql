-- Rollback for 040 (drops only the three editorial tables; nothing else depends on them).
drop table if exists public.editorial_item_revisions; drop table if exists public.editorial_items; drop table if exists public.editorial_packages;
