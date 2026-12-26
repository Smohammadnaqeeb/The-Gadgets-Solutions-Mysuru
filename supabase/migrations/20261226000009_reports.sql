-- =============================================================================
-- 0009 Reports (admin only). All figures are computed from live tables.
-- =============================================================================
create or replace function public.report_data(p_days int default 30, p_include_demo boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 7), 366);
  v_from date := (now() at time zone 'Asia/Kolkata')::date - (v_days - 1);
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'range_days', v_days,
    'daily_bookings', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'count', coalesce(c.count, 0)) order by d.day), '[]'::jsonb)
      from generate_series(v_from, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') as d(day)
      left join (
        select (created_at at time zone 'Asia/Kolkata')::date as day, count(*)::int as count
          from public.bookings
         where (created_at at time zone 'Asia/Kolkata')::date >= v_from and (p_include_demo or not is_demo)
         group by 1) c on c.day = d.day::date),
    'monthly_revenue', (
      select coalesce(jsonb_agg(jsonb_build_object('month', m.month, 'paise', coalesce(r.paise, 0)) order by m.month), '[]'::jsonb)
      from generate_series(date_trunc('month', now() at time zone 'Asia/Kolkata') - interval '11 months',
                           date_trunc('month', now() at time zone 'Asia/Kolkata'), interval '1 month') as m(month)
      left join (
        select date_trunc('month', captured_at at time zone 'Asia/Kolkata') as month, sum(amount_paise)::bigint as paise
          from public.payments where status = 'captured' group by 1) r on r.month = m.month),
    'by_category', (
      select coalesce(jsonb_agg(x order by x.count desc), '[]'::jsonb) from (
        select coalesce(s.name, 'Inspection / unspecified') as name, count(*)::int as count,
               count(*) filter (where j.status = 'delivered')::int as completed
          from public.repair_jobs j left join public.repair_services s on s.id = j.service_id
         where j.created_at >= v_from and (p_include_demo or not j.is_demo)
         group by 1) x),
    'technicians', (
      select coalesce(jsonb_agg(x order by x.completed desc), '[]'::jsonb) from (
        select t.display_name as name,
               count(j.*) filter (where j.status not in ('delivered', 'cancelled', 'ready_for_pickup'))::int as active,
               count(j.*) filter (where j.status in ('delivered', 'ready_for_pickup') and j.completed_at >= v_from)::int as completed,
               round(avg(extract(epoch from (j.completed_at - j.received_at)) / 3600)
                     filter (where j.completed_at is not null and j.received_at is not null and j.completed_at >= v_from))::int as avg_hours
          from public.technicians t left join public.repair_jobs j on j.technician_id = t.id and (p_include_demo or not j.is_demo)
         group by t.id, t.display_name) x),
    'inventory', jsonb_build_object(
      'items', (select count(*) from public.inventory where is_active),
      'units', (select coalesce(sum(quantity), 0) from public.inventory where is_active),
      'value_cost_paise', (select coalesce(sum(quantity * purchase_cost_paise), 0) from public.inventory where is_active),
      'value_retail_paise', (select coalesce(sum(quantity * selling_price_paise), 0) from public.inventory where is_active),
      'low_stock', (select count(*) from public.inventory where is_active and quantity <= min_stock),
      'used_in_range', (select coalesce(-sum(quantity_change), 0) from public.inventory_transactions where reason = 'used_in_repair' and created_at >= v_from)),
    'retention', (
      select jsonb_build_object(
        'customers', count(*),
        'repeat', count(*) filter (where n > 1),
        'rate', case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where n > 1) / count(*), 1) end)
      from (select customer_id, count(*) as n from public.repair_jobs where (p_include_demo or not is_demo) group by customer_id) t)
  );
end;
$$;
revoke execute on function public.report_data(int, boolean) from public, anon;
grant execute on function public.report_data(int, boolean) to authenticated;
