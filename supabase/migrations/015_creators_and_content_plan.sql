-- 015 — Creator partnerships and the content plan (Steps 26-27). Additive and re-runnable. Apply after 014.
--
-- Records only: nothing here emails a creator, posts anything, pays anyone or tracks a visitor. Creator contact details are personal data,
-- so the tables are admin-only under RLS. Commission is stored per creator as basis points and is only ever a number to agree: no payout runs.

begin;

create table if not exists creators (
  id             uuid primary key default gen_random_uuid(),
  code           text not null check (code ~ '^[a-z0-9][a-z0-9_-]{1,31}$'),
  name           text not null check (length(name) between 1 and 120),
  platform       text not null default 'instagram' check (platform in ('instagram','tiktok','youtube','other')),
  handle         text check (handle is null or length(handle) <= 80),
  audience_note  text check (audience_note is null or length(audience_note) <= 300),
  status         text not null default 'prospect' check (status in ('prospect','contacted','agreed','active','paused','ended')),
  commission_bps integer check (commission_bps is null or commission_bps between 0 and 5000),
  gifted_item    text check (gifted_item is null or length(gifted_item) <= 160),
  contact_email  text check (contact_email is null or length(contact_email) <= 200),
  notes          text check (notes is null or length(notes) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists creators_code_key on creators (lower(code));

create table if not exists content_plan (
  id         uuid primary key default gen_random_uuid(),
  due_on     date not null,
  channel    text not null check (channel in ('instagram','tiktok','email','site','creators','wholesale','ops')),
  title      text not null check (length(title) between 2 and 160),
  notes      text check (notes is null or length(notes) <= 1000),
  status     text not null default 'planned' check (status in ('planned','drafted','approved','done','skipped')),
  created_at timestamptz not null default now(),
  unique (due_on, channel, title)
);
create index if not exists content_plan_due_idx on content_plan (due_on, status);

-- Row level security: admin-only. Written without any removal statements: each policy is created only if it does not exist yet,
-- so re-running this file never replaces or removes anything.
alter table creators enable row level security;
alter table content_plan enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'creators' and policyname = 'creators_admin_all') then
    create policy creators_admin_all on creators for all using (is_admin()) with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'content_plan' and policyname = 'content_plan_admin_all') then
    create policy content_plan_admin_all on content_plan for all using (is_admin()) with check (is_admin());
  end if;
end $$;

-- Customers and the public never see these tables (RLS already denies them; this also removes the default grant to the anon role).
revoke all on creators from anon;
revoke all on content_plan from anon;

-- A starting Ramadan plan: tasks and checkpoints only, no marketing copy. Ramadan 1448 is expected to begin on 8 February 2027 and Eid al-Fitr
-- on 9 or 10 March (moon sighting decides; confirm the week before). Every row can be edited or moved from the Growth screen.
insert into content_plan (due_on, channel, title, notes) values
  ('2026-12-21','ops','Count stock and decide which products launch for Ramadan','Uncounted products stay unavailable until counted.'),
  ('2026-12-28','site','Approve legal pages and shipping settings','data/legal.json and /admin/settings.'),
  ('2027-01-04','ops','Go-live checks: production database, live Stripe keys, Vercel Pro, DNS cut-over plan','Each needs the founder to approve.'),
  ('2027-01-11','creators','Shortlist 15 to 20 creators and agree terms for the first 5','Gifted item and commission must be agreed in writing. Disclosure rules apply.'),
  ('2027-01-18','email','Open the Ramadan waiting list to the existing subscribers who opted in','Only people who ticked marketing consent.'),
  ('2027-01-25','instagram','Plan the four weeks of Ramadan posts from real product photography','Drafts go through the approval queue.'),
  ('2027-02-01','wholesale','Send introductions to a first list of stockists','Draft for approval first.'),
  ('2027-02-07','ops','Confirm Ramadan start date from the moon sighting','Expected 8 February 2027; may be 9 February.'),
  ('2027-02-08','site','Ramadan begins (expected): winter and gifting pages reviewed','Check nothing unavailable is promoted.'),
  ('2027-02-22','ops','Order cut-off review for Eid delivery','Set from the real courier times, never promised before they are known.'),
  ('2027-03-09','instagram','Eid al-Fitr (expected 9 or 10 March): thank-you and reviews request','Ask only genuine customers for reviews.')
on conflict (due_on, channel, title) do nothing;

commit;
