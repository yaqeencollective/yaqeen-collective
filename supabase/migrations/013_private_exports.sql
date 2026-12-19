-- 013: durable, private archive for business exports (Shopify history, customer and order data, analytics).
-- Never public: only an administrator (admins allow-list) can list, read or write. Objects here are personal data;
-- they must never be committed to Git, and the service role is the only other reader.

insert into storage.buckets (id, name, public) values ('private-exports', 'private-exports', false) on conflict (id) do nothing;
update storage.buckets set public = false where id = 'private-exports';

drop policy if exists "exports_admin_all" on storage.objects;
create policy "exports_admin_all" on storage.objects for all
  using (bucket_id = 'private-exports' and is_admin())
  with check (bucket_id = 'private-exports' and is_admin());
