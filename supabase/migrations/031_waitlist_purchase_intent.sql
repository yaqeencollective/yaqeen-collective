-- 031: optional purchase-intent answer on a waiting-list entry (additive, NOT APPLIED until the founder approves). Re-runnable. No data changed or removed.
-- The visitor may answer "Would you be interested in securing yours before general release?" (definite / maybe / wait). It is a non-binding signal, kept
-- beside colour and size so demand can be split into general interest and strong intent. It is never a payment or a reservation.
-- A random token chosen in the visitor's browser at registration (only its hash is stored) lets that same browser attach the answer to its own entry.
alter table public.waitlist_entries
  add column if not exists purchase_intent text check (purchase_intent is null or purchase_intent in ('definite','maybe','wait')),
  add column if not exists intent_at timestamptz,
  add column if not exists intent_token_hash text;
create unique index if not exists waitlist_intent_token_idx on public.waitlist_entries (intent_token_hash) where intent_token_hash is not null;
