-- 006: role-tagged product photography (front, back, detail, worn, flat, film) plus focal point and fit.
-- Layouts choose by role, so replacing or adding photographs in the dashboard needs no code change.
alter table product_images add column if not exists role text check (role in ('front','back','detail','worn','flat','film'));
alter table product_images add column if not exists focal_x numeric check (focal_x between 0 and 100);
alter table product_images add column if not exists focal_y numeric check (focal_y between 0 and 100);
alter table product_images add column if not exists framed boolean default false;  -- supplied poster with branding baked in: never crop
alter table product_images add column if not exists fit text check (fit in ('cover','contain'));
alter table product_images add column if not exists ground text;                   -- background colour when fit = contain
