-- 016 — Independent reviews and customer trust (additive and re-runnable). Apply after 015.
--
-- Adds, never changes or removes: order-linked verified reviews, review-request scheduling, opt-outs, suggested product links for
-- Google reviews, and one settings row. Existing reviews, orders, products and customers are untouched. Nothing here sends an email:
-- `requests_enabled` is false until the founder approves and tests the workflow.
--
-- Google review TEXT is deliberately not stored anywhere: Google's terms restrict storing it. Only the Google review's own reference
-- and the founder-approved product link are kept; the text is fetched from Google when it is displayed.

begin;

alter table reviews add column if not exists order_id uuid references orders(id) on delete set null;
alter table reviews add column if not exists name_style text not null default 'first_initial' check (name_style in ('first_initial','first_name','anonymous'));
alter table reviews add column if not exists helpful_count integer not null default 0 check (helpful_count >= 0);
alter table reviews add column if not exists owner_reply text check (owner_reply is null or length(owner_reply) <= 2000);
alter table reviews add column if not exists owner_reply_at timestamptz;
alter table reviews add column if not exists moderation_reason text check (moderation_reason is null or length(moderation_reason) <= 300);
alter table reviews add column if not exists moderated_at timestamptz;
alter table reviews add column if not exists photos_approved boolean not null default false;
-- One review per product per order, whatever the source.
create unique index if not exists reviews_order_product_key on reviews (order_id, product_handle) where order_id is not null;

create table if not exists review_settings (
  id                      boolean primary key default true check (id),
  requests_enabled        boolean not null default false,
  request_delay_days      integer not null default 3 check (request_delay_days between 1 and 60),
  reminder_delay_days     integer not null default 7 check (reminder_delay_days between 1 and 60),
  -- Used only when no delivery confirmation exists; the date is then labelled as an estimate. Null means "do not send without confirmation".
  estimated_delivery_days integer check (estimated_delivery_days is null or estimated_delivery_days between 1 and 30),
  link_valid_days         integer not null default 60 check (link_valid_days between 7 and 365),
  google_place_id         text check (google_place_id is null or google_place_id ~ '^[A-Za-z0-9_-]{10,200}$'),
  updated_at              timestamptz not null default now()
);
insert into review_settings (id) values (true) on conflict (id) do nothing;

create table if not exists review_requests (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references orders(id) on delete restrict,
  product_handle    text not null,
  token_hash        text not null check (length(token_hash) = 64),
  status            text not null default 'scheduled' check (status in ('scheduled','sent','reminded','submitted','suppressed','expired','failed')),
  delivery_basis    text not null default 'confirmed' check (delivery_basis in ('confirmed','estimated')),
  send_after        timestamptz not null,
  reminder_after    timestamptz,
  expires_at        timestamptz not null,
  sent_at           timestamptz,
  reminder_sent_at  timestamptz,
  suppressed_reason text check (suppressed_reason is null or length(suppressed_reason) <= 120),
  failure            text check (failure is null or length(failure) <= 300),
  created_at        timestamptz not null default now(),
  unique (order_id, product_handle)
);
create unique index if not exists review_requests_token_key on review_requests (token_hash);
create index if not exists review_requests_due_idx on review_requests (status, send_after);

-- People who asked not to be invited to review. Only a hash of the address is kept.
create table if not exists review_optouts (
  email_hash text primary key check (length(email_hash) = 64),
  created_at timestamptz not null default now()
);

-- Proposed links between a Google review and a product. Only the founder's decision makes one count. No Google text is stored.
create table if not exists review_product_suggestions (
  id             uuid primary key default gen_random_uuid(),
  source         text not null default 'google' check (source in ('google')),
  source_ref     text not null check (length(source_ref) between 2 and 300),
  product_handle text not null,
  matched_on     text check (matched_on is null or length(matched_on) <= 80),
  status         text not null default 'proposed' check (status in ('proposed','approved','rejected')),
  decided_by     text,
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  unique (source, source_ref, product_handle)
);

alter table review_settings enable row level security;
alter table review_requests enable row level security;
alter table review_optouts enable row level security;
alter table review_product_suggestions enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'review_settings' and policyname = 'review_settings_admin_all') then
    create policy review_settings_admin_all on review_settings for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'review_requests' and policyname = 'review_requests_admin_all') then
    create policy review_requests_admin_all on review_requests for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'review_optouts' and policyname = 'review_optouts_admin_all') then
    create policy review_optouts_admin_all on review_optouts for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'review_product_suggestions' and policyname = 'review_product_suggestions_admin_all') then
    create policy review_product_suggestions_admin_all on review_product_suggestions for all using (is_admin()) with check (is_admin());
  end if;
end $$;

revoke all on review_settings from anon;
revoke all on review_requests from anon;
revoke all on review_optouts from anon;
revoke all on review_product_suggestions from anon;

-- Customer photographs: private until the founder approves them (the app serves approved ones through signed links).
insert into storage.buckets (id, name, public) values ('review-photos', 'review-photos', false) on conflict (id) do nothing;

commit;
