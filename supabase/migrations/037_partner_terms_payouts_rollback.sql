-- Rollback for 037 (manual, founder-approved only).
drop table if exists public.partner_payouts;
alter table public.creators drop column if exists commission_model, drop column if exists commission_fixed_pence, drop column if exists share_of_contribution_bps, drop column if exists discount_code;
