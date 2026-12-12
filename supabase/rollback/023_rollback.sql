-- Rolls back migration 023 only (seven nullable columns and one index). No other table is touched.
begin;
drop index if exists content_assets_rights_expiry_idx;
alter table content_assets
  drop column if exists rights_owner, drop column if exists can_repost, drop column if exists can_edit, drop column if exists can_website,
  drop column if exists can_advertise, drop column if exists restrictions, drop column if exists rights_expires_on;
commit;
