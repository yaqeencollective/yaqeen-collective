-- Rollback for 036 (manual, founder-approved only; drops referral data).
drop table if exists public.referral_rewards;
drop table if exists public.referral_codes;
