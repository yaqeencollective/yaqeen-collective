-- 028: actual postage cost per order, to compare with the estimate recorded at checkout (orders.items->'intl'->>'postagePence').
-- Additive only: two nullable columns. No data is changed.
alter table public.orders
  add column if not exists shipping_cost_actual_pence integer check (shipping_cost_actual_pence is null or shipping_cost_actual_pence between 0 and 100000),
  add column if not exists shipping_cost_note text;
