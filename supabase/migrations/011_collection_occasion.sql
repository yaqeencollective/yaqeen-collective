-- 011 — collections.occasion: merchandising / gift groupings (Jumu'ah, Eid, Winter) are not product categories, so they must stay out
-- of category filters and get their launch gate. The local catalogue already carried this flag; the database did not, so switching
-- COMMERCE_PROVIDER to supabase would have turned every occasion into a plain category. Additive and re-runnable. Apply after 010.
alter table collections add column if not exists occasion boolean not null default false;
