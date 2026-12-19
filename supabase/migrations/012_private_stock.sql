-- 012: exact stock quantities are private.
-- The public (anon) and signed-in (authenticated) roles could read product_variants.inventory_quantity through the
-- API because the table-level SELECT grant covers every column. Customers need availability *states*, not counts.
-- Table-level SELECT is revoked and a column-level grant restores only what the storefront contract needs.
-- Server-side code (service_role) and the SQL stock functions are unaffected; admin writes still pass through RLS
-- (is_admin()). The founder dashboard reads exact counts through /api/admin/* (service role), never the browser.
-- NOTE: a column added to product_variants later is NOT public until it is granted here on purpose.
revoke select on public.product_variants from anon, authenticated;
grant select (id, product_id, title, price_amount, price_currency, compare_at_price, options, available, position)
  on public.product_variants to anon, authenticated;
-- Private columns kept off the public grant: inventory_quantity, sku, stripe_price_id.
