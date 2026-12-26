-- =============================================================================
-- 0010 catalog_prices.is_demo reflects the PRICE row only. A real price entered
-- by the business on a demo-seeded model/service is a real price; demo
-- catalogue entries are covered by the site-wide demo notice instead.
-- =============================================================================
create or replace view public.catalog_prices
with (security_invoker = true) as
select
  sp.id                    as price_id,
  b.id                     as brand_id,
  b.slug                   as brand_slug,
  b.name                   as brand_name,
  m.id                     as model_id,
  m.slug                   as model_slug,
  m.name                   as model_name,
  s.id                     as service_id,
  s.slug                   as service_slug,
  s.name                   as service_name,
  o.id                     as option_id,
  o.slug                   as option_slug,
  o.name                   as option_name,
  o.part_grade             as part_grade,
  sp.price_paise,
  sp.price_max_paise,
  coalesce(sp.duration_minutes, s.default_duration_minutes) as duration_minutes,
  coalesce(sp.warranty_days, s.default_warranty_days)       as warranty_days,
  sp.in_stock,
  mrs.is_available,
  sp.is_demo               as is_demo
from public.service_prices sp
join public.model_repair_services mrs on mrs.id = sp.model_repair_service_id
join public.phone_models m on m.id = mrs.model_id and m.is_active
join public.phone_brands b on b.id = m.brand_id and b.is_active
join public.repair_services s on s.id = mrs.service_id and s.is_active
left join public.repair_options o on o.id = sp.repair_option_id
where sp.is_active and (o.id is null or o.is_active);
