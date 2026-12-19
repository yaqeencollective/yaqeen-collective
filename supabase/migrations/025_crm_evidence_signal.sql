-- 025: record which buying signal each piece of evidence supports (roadmap 1C.3). Additive: one nullable column on crm_evidence (024). Safe to run twice.
-- Rollback: supabase/rollback/025_rollback.sql
begin;
alter table crm_evidence add column if not exists signal text check (signal is null or signal in ('audience','gifting_occasion','buys_apparel','uk_based','contact_published','recent_activity'));
commit;
