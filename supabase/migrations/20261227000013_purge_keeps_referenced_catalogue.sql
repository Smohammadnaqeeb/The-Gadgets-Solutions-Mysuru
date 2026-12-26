-- =============================================================================
-- 0013 Demo purge: never delete catalogue rows that real records reference
-- =============================================================================
-- Found in audit: purging a demo model referenced by a real booking set the
-- booking's model_id to NULL, violating bookings_device, so the whole purge
-- failed. Demo models/services/brands referenced by any booking, repair job,
-- gallery item or inventory compatibility row are now kept (marked real).
-- =============================================================================
create or replace function public.purge_demo_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v jsonb := '{}'::jsonb;
  n int;
  v_jobs uuid[];
begin
  if not public.is_owner() then
    raise exception 'only an owner can remove demo data' using errcode = '42501';
  end if;

  select coalesce(array_agg(id), '{}') into v_jobs from public.repair_jobs where is_demo;
  delete from public.repair_parts where repair_job_id = any(v_jobs);
  delete from public.warranties where repair_job_id = any(v_jobs);
  delete from public.invoices where repair_job_id = any(v_jobs);
  delete from public.repair_jobs where id = any(v_jobs);
  get diagnostics n = row_count; v := v || jsonb_build_object('repair_jobs', n);

  delete from public.bookings where is_demo;
  get diagnostics n = row_count; v := v || jsonb_build_object('bookings', n);

  delete from public.customers c
   where c.is_demo
     and not exists (select 1 from public.bookings b where b.customer_id = c.id)
     and not exists (select 1 from public.repair_jobs j where j.customer_id = c.id)
     and not exists (select 1 from public.invoices i where i.customer_id = c.id)
     and not exists (select 1 from public.warranties w where w.customer_id = c.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('customers', n);
  update public.customers set is_demo = false where is_demo;

  delete from public.service_prices where is_demo;
  get diagnostics n = row_count; v := v || jsonb_build_object('prices', n);
  delete from public.model_repair_services m
   where m.is_demo and not exists (select 1 from public.service_prices sp where sp.model_repair_service_id = m.id);
  update public.model_repair_services set is_demo = false where is_demo;

  delete from public.repair_options o
   where o.is_demo
     and not exists (select 1 from public.service_prices sp where sp.repair_option_id = o.id)
     and not exists (select 1 from public.bookings b where b.repair_option_id = o.id);
  update public.repair_options set is_demo = false where is_demo;

  delete from public.faqs where is_demo;
  get diagnostics n = row_count; v := v || jsonb_build_object('faqs', n);

  delete from public.inventory_transactions t
   using public.inventory i
   where t.inventory_id = i.id and i.is_demo
     and not exists (select 1 from public.repair_parts rp where rp.inventory_id = i.id);
  delete from public.inventory i
   where i.is_demo and not exists (select 1 from public.repair_parts rp where rp.inventory_id = i.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('inventory', n);
  update public.inventory set is_demo = false where is_demo;

  -- Catalogue: delete only demo entries nothing real depends on.
  delete from public.phone_models m
   where m.is_demo
     and not exists (select 1 from public.model_repair_services x where x.model_id = m.id)
     and not exists (select 1 from public.bookings b where b.model_id = m.id)
     and not exists (select 1 from public.repair_jobs j where j.model_id = m.id)
     and not exists (select 1 from public.gallery_images g where g.model_id = m.id)
     and not exists (select 1 from public.inventory_compatible_models c where c.model_id = m.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('models', n);
  update public.phone_models set is_demo = false where is_demo;

  delete from public.repair_services s
   where s.is_demo
     and not exists (select 1 from public.model_repair_services x where x.service_id = s.id)
     and not exists (select 1 from public.bookings b where b.service_id = s.id)
     and not exists (select 1 from public.repair_jobs j where j.service_id = s.id)
     and not exists (select 1 from public.gallery_images g where g.service_id = s.id)
     and not exists (select 1 from public.faqs f where f.service_id = s.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('services', n);
  update public.repair_services set is_demo = false where is_demo;

  delete from public.phone_brands b
   where b.is_demo and not exists (select 1 from public.phone_models m where m.brand_id = b.id)
     and not exists (select 1 from public.bookings bk where bk.brand_id = b.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('brands', n);
  update public.phone_brands set is_demo = false where is_demo;

  insert into public.business_settings (key, value, is_public) values ('site.demo_mode', 'false', true)
  on conflict (key) do update set value = 'false';

  return v;
end;
$$;
revoke execute on function public.purge_demo_data() from public, anon;
grant execute on function public.purge_demo_data() to authenticated;
