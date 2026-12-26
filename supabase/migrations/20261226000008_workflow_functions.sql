-- =============================================================================
-- 0008 Workflow functions: quotation response, guest-history linking,
--      invoices from quotations, warranty issue, dashboard statistics
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Customer approves/rejects their own sent quotation.
-- ---------------------------------------------------------------------------
create or replace function public.respond_to_quotation(p_quotation_id uuid, p_approve boolean)
returns public.quotation_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quotations;
begin
  select * into v_q from public.quotations where id = p_quotation_id for update;
  if not found or not public.owns_repair_job(v_q.repair_job_id) then
    raise exception 'quotation not found' using errcode = 'P0002';
  end if;
  if v_q.status <> 'sent' then
    raise exception 'quotation is %', v_q.status using errcode = '22023';
  end if;
  if v_q.valid_until is not null and v_q.valid_until < (now() at time zone 'Asia/Kolkata')::date then
    update public.quotations set status = 'expired' where id = v_q.id;
    raise exception 'quotation has expired' using errcode = '22023';
  end if;

  update public.quotations
     set status = case when p_approve then 'approved'::public.quotation_status else 'rejected'::public.quotation_status end,
         responded_at = now(),
         approval_channel = 'online'
   where id = v_q.id;

  insert into public.repair_notes (repair_job_id, body, is_customer_visible, author_id)
  values (v_q.repair_job_id,
          'Customer ' || case when p_approve then 'approved' else 'declined' end || ' quotation ' || v_q.number || ' online.',
          false, (select auth.uid()));

  return case when p_approve then 'approved'::public.quotation_status else 'rejected'::public.quotation_status end;
end;
$$;
revoke execute on function public.respond_to_quotation(uuid, boolean) from public, anon;
grant execute on function public.respond_to_quotation(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Link guest history to a signed-in account, with proof: the caller must know
-- a booking reference AND the phone number used for it. Service role only
-- (the server rate-limits and passes the verified user id).
-- ---------------------------------------------------------------------------
create or replace function public.link_guest_booking(p_profile_id uuid, p_reference text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text := public.normalize_phone(p_phone);
  v_guest uuid;
  v_mine uuid;
  v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = p_profile_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NO_PROFILE');
  end if;

  select c.id into v_guest
    from public.bookings b join public.customers c on c.id = b.customer_id
   where b.reference = upper(trim(p_reference)) and b.contact_phone = v_phone and c.profile_id is null;
  if v_guest is null then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  select id into v_mine from public.customers where profile_id = p_profile_id;
  if v_mine is null then
    update public.customers set profile_id = p_profile_id where id = v_guest;
    return jsonb_build_object('ok', true, 'merged', false);
  end if;

  -- Move the guest's records onto the account's customer record.
  update public.bookings set customer_id = v_mine where customer_id = v_guest;
  update public.repair_jobs set customer_id = v_mine where customer_id = v_guest;
  update public.invoices set customer_id = v_mine where customer_id = v_guest;
  update public.payments set customer_id = v_mine where customer_id = v_guest;
  update public.warranties set customer_id = v_mine where customer_id = v_guest;
  delete from public.customers where id = v_guest;
  return jsonb_build_object('ok', true, 'merged', true);
end;
$$;
revoke execute on function public.link_guest_booking(uuid, text, text) from public, anon, authenticated;
grant execute on function public.link_guest_booking(uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Create a draft invoice from an approved quotation (admin).
-- ---------------------------------------------------------------------------
create or replace function public.create_invoice_from_quotation(p_quotation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quotations;
  v_job public.repair_jobs;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'quotation not found' using errcode = 'P0002'; end if;
  if v_q.status <> 'approved' then raise exception 'quotation must be approved first' using errcode = '22023'; end if;
  select * into v_job from public.repair_jobs where id = v_q.repair_job_id;

  select id into v_id from public.invoices where quotation_id = p_quotation_id and status <> 'void';
  if v_id is not null then return v_id; end if;

  insert into public.invoices (number, repair_job_id, customer_id, quotation_id, status, line_items,
                               subtotal_paise, tax_paise, discount_paise, total_paise, created_by)
  values (
    public.next_document_number('invoice'), v_job.id, v_job.customer_id, v_q.id, 'draft',
    coalesce((select jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity,
                                                 'unit_price_paise', i.unit_price_paise, 'line_total_paise', i.line_total_paise)
                               order by i.sort_order)
                from public.quotation_items i where i.quotation_id = v_q.id), '[]'::jsonb),
    v_q.subtotal_paise, v_q.tax_paise, v_q.discount_paise, v_q.total_paise, (select auth.uid())
  ) returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.create_invoice_from_quotation(uuid) from public, anon;
grant execute on function public.create_invoice_from_quotation(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Issue a warranty for a completed repair (admin). Terms are business-set.
-- ---------------------------------------------------------------------------
create or replace function public.issue_warranty(p_job_id uuid, p_days int, p_coverage text, p_terms text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.repair_jobs;
  v_id uuid;
  v_start date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_days is null or p_days < 1 or p_days > 3650 then
    raise exception 'warranty days must be between 1 and 3650' using errcode = '22023';
  end if;
  if nullif(trim(p_coverage), '') is null or nullif(trim(p_terms), '') is null then
    raise exception 'coverage and terms are required' using errcode = '22023';
  end if;
  select * into v_job from public.repair_jobs where id = p_job_id;
  if not found then raise exception 'repair not found' using errcode = 'P0002'; end if;
  if v_job.status not in ('ready_for_pickup', 'delivered') then
    raise exception 'warranty can only be issued for completed repairs' using errcode = '22023';
  end if;

  insert into public.warranties (reference, repair_job_id, customer_id, invoice_id, coverage, terms, start_date, end_date, created_by)
  values (
    public.next_document_number('warranty'), v_job.id, v_job.customer_id,
    (select id from public.invoices where repair_job_id = v_job.id and status <> 'void' order by created_at desc limit 1),
    trim(p_coverage), trim(p_terms), v_start, v_start + p_days, (select auth.uid())
  ) returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.issue_warranty(uuid, int, text, text) from public, anon;
grant execute on function public.issue_warranty(uuid, int, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin dashboard statistics (real data only; demo rows can be excluded).
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_stats(p_include_demo boolean default true)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'bookings_total', (select count(*) from public.bookings where p_include_demo or not is_demo),
    'bookings_pending', (select count(*) from public.bookings where status = 'pending' and (p_include_demo or not is_demo)),
    'bookings_today', (select count(*) from public.bookings where created_at >= date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' and (p_include_demo or not is_demo)),
    'repairs_active', (select count(*) from public.repair_jobs where status not in ('delivered', 'cancelled') and (p_include_demo or not is_demo)),
    'repairs_ready', (select count(*) from public.repair_jobs where status = 'ready_for_pickup' and (p_include_demo or not is_demo)),
    'repairs_completed', (select count(*) from public.repair_jobs where status = 'delivered' and (p_include_demo or not is_demo)),
    'repairs_cancelled', (select count(*) from public.repair_jobs where status = 'cancelled' and (p_include_demo or not is_demo))
                         + (select count(*) from public.bookings where status = 'cancelled' and (p_include_demo or not is_demo)),
    'customers_total', (select count(*) from public.customers where p_include_demo or not is_demo),
    'revenue_month_paise', (select coalesce(sum(amount_paise), 0) from public.payments where status = 'captured' and captured_at >= v_month_start),
    'revenue_total_paise', (select coalesce(sum(amount_paise), 0) from public.payments where status = 'captured'),
    'outstanding_paise', (select coalesce(sum(greatest(total_paise - amount_paid_paise, 0)), 0) from public.invoices where status = 'issued'),
    'low_stock', (select count(*) from public.inventory where is_active and quantity <= min_stock),
    'new_enquiries', (select count(*) from public.contact_enquiries where status = 'new'),
    'popular_services', coalesce((
      select jsonb_agg(x order by x.count desc) from (
        select s.name, count(*)::int as count
          from public.bookings b join public.repair_services s on s.id = b.service_id
         where p_include_demo or not b.is_demo
         group by s.name order by count(*) desc limit 5) x), '[]'::jsonb),
    'recent_activity', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select a.table_name, a.action, a.record_id, a.created_at, p.full_name as actor
          from public.audit_logs a left join public.profiles p on p.id = a.actor_id
         where a.table_name in ('bookings', 'repair_jobs', 'quotations', 'invoices', 'payments', 'warranties')
         order by a.created_at desc limit 12) x), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.dashboard_stats(boolean) from public, anon;
grant execute on function public.dashboard_stats(boolean) to authenticated;
