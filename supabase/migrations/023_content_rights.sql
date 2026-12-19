-- 023: usage permissions on the content library (Part 2A). ADDITIVE ONLY: seven nullable columns on content_assets, nothing dropped or rewritten.
-- STATUS: NOT APPLIED to any live project. Needs the founder's separate approval. Rollback: supabase/rollback/023_rollback.sql.
--
-- Why: 019 records how we hold the right to use a file (own / licensed / creator permission). It does not record WHAT the permission covers.
-- These columns do. NULL means "not recorded", and not recorded is never treated as permitted: third-party media is used in production only
-- where the specific permission is a recorded `true` and has not expired. Our own footage is unaffected. Existing rows stay valid as they are.
begin;

alter table content_assets
  add column if not exists rights_owner       text    check (rights_owner is null or length(rights_owner) <= 120),
  add column if not exists can_repost         boolean,
  add column if not exists can_edit           boolean,
  add column if not exists can_website        boolean,
  add column if not exists can_advertise      boolean,
  add column if not exists restrictions       text    check (restrictions is null or length(restrictions) <= 500),
  add column if not exists rights_expires_on  date;

comment on column content_assets.rights_owner      is 'Who owns the file (a person, studio or "Yaqeen"). Not a contact detail.';
comment on column content_assets.can_repost        is 'Permission to post the file as it is. NULL = not recorded = not permitted.';
comment on column content_assets.can_edit          is 'Permission to cut, crop or caption it. NULL = not recorded = not permitted.';
comment on column content_assets.can_website       is 'Permission to show it on the website. NULL = not recorded = not permitted.';
comment on column content_assets.can_advertise     is 'Permission to use it in paid advertising. NULL = not recorded = not permitted.';
comment on column content_assets.rights_expires_on is 'After this date the file is not used. NULL = no expiry recorded.';

create index if not exists content_assets_rights_expiry_idx on content_assets (rights_expires_on) where rights_expires_on is not null;

commit;
