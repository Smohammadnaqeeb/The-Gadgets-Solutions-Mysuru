-- =============================================================================
-- 0006 Server-side functions (RPC) and read views
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Settings helper
-- ---------------------------------------------------------------------------
create or replace function public.setting(p_key text, p_default jsonb default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select value from public.business_settings where key = p_key), p_default);
$$;
revoke execute on function public.setting(text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Price catalogue view used by the estimator and service pages.
-- security_invoker → RLS of the underlying tables applies to the caller.
-- ---------------------------------------------------------------------------
create view public.catalog_prices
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
  (sp.is_demo or mrs.is_demo or m.is_demo or s.is_demo)     as is_demo
from public.service_prices sp
join public.model_repair_services mrs on mrs.id = sp.model_repair_service_id
join public.phone_models m on m.id = mrs.model_id and m.is_active
join public.phone_brands b on b.id = m.brand_id and b.is_active
join public.repair_services s on s.id = mrs.service_id and s.is_active
left join public.repair_options o on o.id = sp.repair_option_id
where sp.is_active and (o.id is null or o.is_active);

-- ---------------------------------------------------------------------------
-- create_booking: the only way bookings are created.
-- Called by the Next.js server (service role) after zod validation and rate
-- limiting. p_profile_id is the server-verified auth user id (or NULL).
-- Returns jsonb { ok, code?, booking_id?, reference?, idempotent_replay? }.
-- ---------------------------------------------------------------------------
create or replace function public.create_booking(p jsonb, p_profile_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_key uuid := (p ->> 'idempotency_key')::uuid;
  v_phone text := public.normalize_phone(p ->> 'phone');
  v_name text := left(trim(p ->> 'full_name'), 120);
  v_email text := nullif(trim(lower(p ->> 'email')), '');
  v_model uuid := nullif(p ->> 'model_id', '')::uuid;
  v_brand uuid := nullif(p ->> 'brand_id', '')::uuid;
  v_service uuid := nullif(p ->> 'service_id', '')::uuid;
  v_option uuid := nullif(p ->> 'repair_option_id', '')::uuid;
  v_device_label text := nullif(trim(p ->> 'device_label'), '');
  v_method public.service_method := coalesce(nullif(p ->> 'service_method', ''), 'in_store')::public.service_method;
  v_date date := (p ->> 'preferred_date')::date;
  v_slot text := nullif(trim(p ->> 'preferred_slot'), '');
  v_consent boolean := coalesce((p ->> 'whatsapp_consent')::boolean, false);
  v_existing record;
  v_customer uuid;
  v_price_paise bigint;
  v_price_max_paise bigint;
  v_reference text;
  v_booking uuid;
  v_prefix text := coalesce(public.setting('booking.reference_prefix') #>> '{}', 'TGS');
  v_max_days int := coalesce((public.setting('booking.max_advance_days') #>> '{}')::int, 60);
  v_slots jsonb := public.setting('booking.time_slots', '[]'::jsonb);
  v_attempt int := 0;
begin
  if v_key is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'idempotency_key');
  end if;

  -- 1. Idempotent replay (double click / network retry).
  select id, reference into v_existing from public.bookings where idempotency_key = v_key;
  if found then
    return jsonb_build_object('ok', true, 'booking_id', v_existing.id, 'reference', v_existing.reference, 'idempotent_replay', true);
  end if;

  -- 2. Validation (defence in depth; the server validates too).
  if v_phone is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'phone');
  end if;
  if v_name is null or char_length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'full_name');
  end if;
  if v_date is null or v_date < v_today or v_date > v_today + v_max_days then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'preferred_date');
  end if;
  if v_slot is null or (jsonb_array_length(v_slots) > 0 and not exists (
      select 1 from jsonb_array_elements(v_slots) s where s ->> 'id' = v_slot)) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'preferred_slot');
  end if;
  if v_method = 'pickup' and not coalesce((public.setting('features') ->> 'pickup_enabled')::boolean, false) then
    return jsonb_build_object('ok', false, 'code', 'PICKUP_UNAVAILABLE', 'field', 'service_method');
  end if;
  if v_method = 'pickup' and nullif(trim(p ->> 'pickup_address'), '') is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'pickup_address');
  end if;

  if v_model is not null then
    select m.brand_id into v_brand from public.phone_models m where m.id = v_model and m.is_active;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'model_id');
    end if;
  elsif v_device_label is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'model_id');
  end if;

  if v_service is not null then
    perform 1 from public.repair_services s where s.id = v_service and s.is_active;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'service_id');
    end if;
    -- Explicitly unavailable for this model → refuse; unconfigured → allow as enquiry.
    if v_model is not null and exists (
        select 1 from public.model_repair_services
         where model_id = v_model and service_id = v_service and not is_available) then
      return jsonb_build_object('ok', false, 'code', 'SERVICE_UNAVAILABLE', 'field', 'service_id');
    end if;
  end if;

  if v_option is not null then
    perform 1 from public.repair_options o where o.id = v_option and o.service_id = v_service and o.is_active;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'field', 'repair_option_id');
    end if;
  end if;

  -- 3. Duplicate protection: an open booking for the same phone + device +
  --    problem in the last 24h. The existing reference is NOT returned because
  --    the caller has not proven they own this phone number.
  perform 1 from public.bookings b
   where b.contact_phone = v_phone
     and b.status in ('pending', 'confirmed')
     and b.created_at > now() - interval '24 hours'
     and b.model_id is not distinct from v_model
     and (v_model is not null or lower(b.device_label) = lower(v_device_label))
     and b.service_id is not distinct from v_service;
  if found then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_BOOKING');
  end if;

  -- 4. Resolve the customer record.
  if p_profile_id is not null then
    select id into v_customer from public.customers where profile_id = p_profile_id;
    if v_customer is null then
      insert into public.customers (profile_id, full_name, phone, email, whatsapp_opt_in, whatsapp_opt_in_at)
      values (p_profile_id, v_name, v_phone, v_email, v_consent, case when v_consent then now() end)
      returning id into v_customer;
    elsif v_consent then
      update public.customers set whatsapp_opt_in = true, whatsapp_opt_in_at = coalesce(whatsapp_opt_in_at, now())
       where id = v_customer;
    end if;
  else
    select id into v_customer from public.customers
     where phone = v_phone and profile_id is null
     order by created_at desc limit 1;
    if v_customer is null then
      insert into public.customers (full_name, phone, email, whatsapp_opt_in, whatsapp_opt_in_at)
      values (v_name, v_phone, v_email, v_consent, case when v_consent then now() end)
      returning id into v_customer;
    elsif v_consent then
      update public.customers set whatsapp_opt_in = true, whatsapp_opt_in_at = coalesce(whatsapp_opt_in_at, now())
       where id = v_customer;
    end if;
  end if;

  -- 5. Snapshot the indicative price (if configured).
  if v_model is not null and v_service is not null then
    select sp.price_paise, sp.price_max_paise into v_price_paise, v_price_max_paise
      from public.service_prices sp
      join public.model_repair_services mrs on mrs.id = sp.model_repair_service_id
     where mrs.model_id = v_model and mrs.service_id = v_service and mrs.is_available
       and sp.is_active and sp.repair_option_id is not distinct from v_option;
  end if;

  -- 6. Insert with a unique reference (retry on the rare collision).
  loop
    v_attempt := v_attempt + 1;
    v_reference := public.generate_reference(v_prefix);
    begin
      insert into public.bookings (
        reference, customer_id, created_by, contact_name, contact_phone, contact_email,
        brand_id, model_id, device_label, service_id, repair_option_id, issue_description,
        preferred_date, preferred_slot, service_method, pickup_address, notes,
        quoted_price_paise, quoted_price_max_paise, whatsapp_consent, idempotency_key
      ) values (
        v_reference, v_customer, p_profile_id, v_name, v_phone, v_email,
        v_brand, v_model, case when v_model is null then v_device_label end, v_service, v_option,
        trim(p ->> 'issue_description'), v_date, v_slot, v_method,
        case when v_method = 'pickup' then trim(p ->> 'pickup_address') end,
        nullif(trim(p ->> 'notes'), ''),
        v_price_paise, v_price_max_paise, v_consent, v_key
      ) returning id into v_booking;
      exit;
    exception when unique_violation then
      -- Concurrent replay of the same idempotency key.
      select id, reference into v_existing from public.bookings where idempotency_key = v_key;
      if found then
        return jsonb_build_object('ok', true, 'booking_id', v_existing.id, 'reference', v_existing.reference, 'idempotent_replay', true);
      end if;
      if v_attempt >= 5 then
        raise;
      end if;
    end;
  end loop;

  return jsonb_build_object('ok', true, 'booking_id', v_booking, 'reference', v_reference, 'idempotent_replay', false);
end;
$$;
revoke execute on function public.create_booking(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.create_booking(jsonb, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- track_repair: customer-facing tracking. Requires the reference AND the phone
-- number used for the booking. Returns only customer-safe fields; internal
-- notes and technician notes are never included. Service role only (the API
-- route applies rate limiting first).
-- ---------------------------------------------------------------------------
create or replace function public.track_repair(p_reference text, p_phone text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ref text := upper(trim(p_reference));
  v_phone text := public.normalize_phone(p_phone);
  v_job public.repair_jobs;
  v_booking public.bookings;
  v_device text;
  v_service text;
begin
  if v_ref is null or v_phone is null then
    return null;
  end if;

  select j.* into v_job
    from public.repair_jobs j
    join public.customers c on c.id = j.customer_id
    left join public.bookings b on b.id = j.booking_id
   where j.reference = v_ref
     and (c.phone = v_phone or b.contact_phone = v_phone);

  if found then
    select coalesce(br.name || ' ' || m.name, v_job.device_label) into v_device
      from (select 1) x
      left join public.phone_models m on m.id = v_job.model_id
      left join public.phone_brands br on br.id = m.brand_id;
    select s.name into v_service from public.repair_services s where s.id = v_job.service_id;

    return jsonb_build_object(
      'kind', 'repair',
      'reference', v_job.reference,
      'device', v_device,
      'service', v_service,
      'status', v_job.status,
      'payment_status', v_job.payment_status,
      'expected_completion_date', v_job.expected_completion_date,
      'last_updated', v_job.updated_at,
      'history', coalesce((
        select jsonb_agg(jsonb_build_object('status', h.status, 'at', h.created_at, 'note', h.customer_note) order by h.created_at)
          from public.repair_status_history h where h.repair_job_id = v_job.id), '[]'::jsonb),
      'notes', coalesce((
        select jsonb_agg(jsonb_build_object('body', n.body, 'at', n.created_at) order by n.created_at)
          from public.repair_notes n where n.repair_job_id = v_job.id and n.is_customer_visible), '[]'::jsonb),
      'diagnosis_summary', (
        select d.customer_summary from public.diagnosis_reports d
         where d.repair_job_id = v_job.id and d.customer_summary is not null
         order by d.created_at desc limit 1),
      'quotation', (
        select jsonb_build_object(
                 'number', q.number, 'status', q.status, 'total_paise', q.total_paise,
                 'valid_until', q.valid_until,
                 'items', coalesce((select jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity, 'line_total_paise', i.line_total_paise) order by i.sort_order)
                                      from public.quotation_items i where i.quotation_id = q.id), '[]'::jsonb))
          from public.quotations q
         where q.repair_job_id = v_job.id and q.status <> 'draft'
         order by q.created_at desc limit 1),
      'warranty', (
        select jsonb_build_object('reference', w.reference, 'status', w.status, 'start_date', w.start_date,
                                  'end_date', w.end_date, 'coverage', w.coverage, 'terms', w.terms)
          from public.warranties w where w.repair_job_id = v_job.id
         order by w.created_at desc limit 1)
    );
  end if;

  -- Not yet a repair job: show the booking.
  select b.* into v_booking from public.bookings b
   where b.reference = v_ref and b.contact_phone = v_phone;
  if found then
    select coalesce(br.name || ' ' || m.name, v_booking.device_label) into v_device
      from (select 1) x
      left join public.phone_models m on m.id = v_booking.model_id
      left join public.phone_brands br on br.id = m.brand_id;
    select s.name into v_service from public.repair_services s where s.id = v_booking.service_id;
    return jsonb_build_object(
      'kind', 'booking',
      'reference', v_booking.reference,
      'device', v_device,
      'service', v_service,
      'booking_status', v_booking.status,
      'preferred_date', v_booking.preferred_date,
      'preferred_slot', v_booking.preferred_slot,
      'service_method', v_booking.service_method,
      'last_updated', v_booking.updated_at
    );
  end if;

  return null;
end;
$$;
revoke execute on function public.track_repair(text, text) from public, anon, authenticated;
grant execute on function public.track_repair(text, text) to service_role;

-- ---------------------------------------------------------------------------
-- verify_warranty: public verification by warranty reference. Returns no
-- personal data (no name/phone).
-- ---------------------------------------------------------------------------
create or replace function public.verify_warranty(p_reference text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'reference', w.reference,
    'status', case when w.status = 'active' and w.end_date < (now() at time zone 'Asia/Kolkata')::date
                   then 'expired' else w.status::text end,
    'start_date', w.start_date,
    'end_date', w.end_date,
    'coverage', w.coverage,
    'terms', w.terms,
    'device', coalesce(br.name || ' ' || m.name, j.device_label),
    'service', s.name
  )
  from public.warranties w
  join public.repair_jobs j on j.id = w.repair_job_id
  left join public.phone_models m on m.id = j.model_id
  left join public.phone_brands br on br.id = m.brand_id
  left join public.repair_services s on s.id = j.service_id
  where w.reference = upper(trim(p_reference));
$$;
revoke execute on function public.verify_warranty(text) from public, anon, authenticated;
grant execute on function public.verify_warranty(text) to service_role;

-- ---------------------------------------------------------------------------
-- convert_booking_to_job: admin action when a device is received / confirmed.
-- ---------------------------------------------------------------------------
create or replace function public.convert_booking_to_job(p_booking_id uuid, p_technician_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.bookings;
  v_job uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking not found' using errcode = 'P0002';
  end if;
  if v_b.status in ('cancelled', 'no_show') then
    raise exception 'booking is %', v_b.status using errcode = '22023';
  end if;
  select id into v_job from public.repair_jobs where booking_id = p_booking_id;
  if v_job is not null then
    return v_job;
  end if;

  insert into public.repair_jobs (reference, booking_id, customer_id, model_id, device_label, service_id, technician_id, created_by, is_demo)
  values (v_b.reference, v_b.id, v_b.customer_id, v_b.model_id, v_b.device_label, v_b.service_id, p_technician_id, (select auth.uid()), v_b.is_demo)
  returning id into v_job;

  update public.bookings set status = 'converted' where id = p_booking_id;
  return v_job;
end;
$$;
revoke execute on function public.convert_booking_to_job(uuid, uuid) from public, anon;
grant execute on function public.convert_booking_to_job(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- next_document_number: sequential, human-readable numbers for quotations,
-- invoices and warranties (e.g. INV-2026-00042).
-- ---------------------------------------------------------------------------
create table public.document_counters (
  doc_type text not null,
  year int not null,
  last_value int not null default 0,
  primary key (doc_type, year)
);
alter table public.document_counters enable row level security;

create or replace function public.next_document_number(p_doc_type text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year int := extract(year from now() at time zone 'Asia/Kolkata')::int;
  v_val int;
  v_prefix text;
begin
  if not public.is_staff() and current_setting('role', true) in ('anon', 'authenticated') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_prefix := case p_doc_type when 'quotation' then 'QT' when 'invoice' then 'INV' when 'warranty' then 'WR'
                else null end;
  if v_prefix is null then
    raise exception 'unknown document type %', p_doc_type using errcode = '22023';
  end if;
  insert into public.document_counters as d (doc_type, year, last_value) values (p_doc_type, v_year, 1)
  on conflict (doc_type, year) do update set last_value = d.last_value + 1
  returning last_value into v_val;
  return v_prefix || '-' || v_year || '-' || lpad(v_val::text, 5, '0');
end;
$$;
revoke execute on function public.next_document_number(text) from public, anon;
grant execute on function public.next_document_number(text) to authenticated, service_role;
