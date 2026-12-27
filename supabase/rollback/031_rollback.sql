-- Rollback for 031 (founder approval needed): removes the intent answers.
drop index if exists public.waitlist_intent_token_idx;
alter table public.waitlist_entries drop column if exists intent_token_hash, drop column if exists intent_at, drop column if exists purchase_intent;
