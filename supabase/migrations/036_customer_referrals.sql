-- 036: customer referral infrastructure. Additive and re-runnable; admin-only tables (RLS on, no anon policy); no DELETE statements.
-- Nothing here issues money or discounts: a reward is a proposal row that a human approves, and only after the promotion engine margin check.
create table if not exists public.referral_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^FRIEND-[A-Z0-9]{6,10}$'),
  owner_email text not null check (position('@' in owner_email) > 1),
  created_at timestamptz not null default now()
);
create unique index if not exists referral_codes_owner_idx on public.referral_codes (lower(owner_email));

create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.referral_codes(code),
  friend_email text not null,
  order_id uuid references public.orders(id) on delete set null,
  friend_discount_pence integer not null default 0 check (friend_discount_pence >= 0),
  referrer_credit_pence integer not null default 0 check (referrer_credit_pence >= 0),
  status text not null default 'pending' check (status in ('pending','qualified','approved','rejected','void')),
  reasons text[] not null default '{}',
  decided_by uuid, decided_at timestamptz,
  created_at timestamptz not null default now()
);
-- One reward per friend: a person can only ever be referred once.
create unique index if not exists referral_rewards_friend_idx on public.referral_rewards (lower(friend_email));
create index if not exists referral_rewards_code_idx on public.referral_rewards (code, status);

alter table public.referral_codes enable row level security;
alter table public.referral_rewards enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='referral_codes' and policyname='referral_codes_admin_all') then
    create policy referral_codes_admin_all on public.referral_codes for all using (private.is_admin()) with check (private.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='referral_rewards' and policyname='referral_rewards_admin_all') then
    create policy referral_rewards_admin_all on public.referral_rewards for all using (private.is_admin()) with check (private.is_admin());
  end if;
end $$;
revoke all on public.referral_codes from anon; revoke all on public.referral_rewards from anon;
