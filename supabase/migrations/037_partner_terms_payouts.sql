-- 037: configurable partner commission and payout tracking. Additive and re-runnable; admin-only; no DELETE.
alter table public.creators
  add column if not exists commission_model text not null default 'percent' check (commission_model in ('percent','contribution','fixed')),
  add column if not exists commission_fixed_pence integer check (commission_fixed_pence is null or commission_fixed_pence between 0 and 100000),
  add column if not exists share_of_contribution_bps integer check (share_of_contribution_bps is null or share_of_contribution_bps between 0 and 10000),
  add column if not exists discount_code text check (discount_code is null or discount_code ~ '^[A-Z0-9-]{4,30}$');
create table if not exists public.partner_payouts (
  id uuid primary key default gen_random_uuid(),
  creator_code text not null,
  amount_pence integer not null check (amount_pence > 0 and amount_pence <= 10000000),
  paid_on date not null,
  note text check (note is null or length(note) <= 300),
  recorded_by text,
  created_at timestamptz not null default now()
);
create index if not exists partner_payouts_code_idx on public.partner_payouts (creator_code, paid_on desc);
alter table public.partner_payouts enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='partner_payouts' and policyname='partner_payouts_admin_all') then
    create policy partner_payouts_admin_all on public.partner_payouts for all using (private.is_admin()) with check (private.is_admin());
  end if;
end $$;
revoke all on public.partner_payouts from anon;
