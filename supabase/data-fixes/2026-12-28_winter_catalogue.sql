-- Winter Collection catalogue correction (data fix; UPDATE only, no DELETE, no new rows, every statement has a WHERE).
-- Verified before writing: the djellaba has 0 order lines (no historical record references any of its variants), and "Desert Taupe" exists only on this product (5 variants).
-- Variant ids, product id, SKUs and positions are all preserved. Nothing is hidden or deleted.
-- 1) Desert Taupe becomes Navy Blue (the campaign is Black, Grey, Navy Blue).
update public.product_variants v set title = replace(v.title, 'Desert Taupe', 'Navy Blue'), options = jsonb_set(v.options, '{Colour}', '"Navy Blue"')
  from public.products p where p.id = v.product_id and p.handle = 'heavyweight-moroccan-djellaba' and v.title like 'Desert Taupe / %';
-- 2) One list price across all sizes (the planned general release price); no XL/XXL surcharge.
update public.product_variants v set price_amount = 54.99
  from public.products p where p.id = v.product_id and p.handle = 'heavyweight-moroccan-djellaba' and v.price_amount <> 54.99;
-- Rollback (only if needed): restore titles/options/prices with the reverse updates; XL/XXL were 59.99.
