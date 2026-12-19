-- Rollback for 024 (drops only the tables 024 created; no earlier table is touched).
begin;
drop table if exists crm_campaigns, supplier_quotes, suppliers, crm_drafts, crm_suppressions, crm_communications, crm_opportunities, crm_evidence, crm_contacts, crm_organisations cascade;
commit;
