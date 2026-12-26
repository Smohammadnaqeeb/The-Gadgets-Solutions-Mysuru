-- =============================================================================
-- 0011 Security hardening (findings from the pre-launch audit)
-- =============================================================================
-- H-1  Users could change profiles.email; staff were granted by matching that
--      column, so a user could pre-claim a future staff member's email and
--      receive their role. → email is now owned by auth.users (synced by
--      trigger) and staff lookup uses a confirmed auth email.
-- M-1  Technicians could set quotation status/approval/total directly via the
--      API (forging customer approval or altering totals). → column/transition
--      rules enforced in the database; totals always computed from items.
-- M-2  Technicians could rewrite repair status history. → only customer_note
--      is editable by non-admins.
-- M-3  Demo purge ran as many non-transactional statements and could delete
--      real prices attached to demo models. → single owner-only transaction.
-- L-1  Customers could edit internal customers.notes. → blocked.
--
-- Trigger guards use current_user (not the role GUC): inside trusted
-- SECURITY DEFINER functions current_user is the function owner, so those
-- functions (respond_to_quotation, convert_booking_to_job, …) still work,
-- while direct API calls run as anon/authenticated and are checked.
-- =============================================================================

create or replace function public.is_api_caller()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('anon', 'authenticated');
$$;

-- ---------------------------------------------------------------------------
-- H-1: profile email is managed by Auth only
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_api_caller() and not public.is_admin() then
    if new.phone_verified_at is distinct from old.phone_verified_at then
      raise exception 'phone_verified_at can only be changed by the server' using errcode = '42501';
    end if;
  end if;
  -- Nobody changes the email through the API (admins included): it mirrors auth.users.
  if public.is_api_caller() and new.email is distinct from old.email then
    raise exception 'email is managed by the sign-in system' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- Re-sync any drift (e.g. edits made before this migration).
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is distinct from u.email;

-- Admin-only lookup of a CONFIRMED account by email (for granting staff roles).
create or replace function public.find_confirmed_user(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    select u.id from auth.users u
     where lower(u.email) = lower(trim(p_email))
       and u.email_confirmed_at is not null
       and u.deleted_at is null
     limit 1
  );
end;
$$;
revoke execute on function public.find_confirmed_user(text) from public, anon;
grant execute on function public.find_confirmed_user(text) to authenticated;

-- ---------------------------------------------------------------------------
-- M-1: quotation integrity
-- ---------------------------------------------------------------------------
create or replace function public.guard_quotation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_subtotal bigint;
begin
  if public.is_api_caller() and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'draft';
      new.approval_channel := null;
      new.responded_at := null;
      new.approved_by_staff := null;
    else
      if new.number is distinct from old.number
         or new.repair_job_id is distinct from old.repair_job_id
         or new.approval_channel is distinct from old.approval_channel
         or new.responded_at is distinct from old.responded_at
         or new.approved_by_staff is distinct from old.approved_by_staff
         or new.created_by is distinct from old.created_by then
        raise exception 'not allowed to change these quotation fields' using errcode = '42501';
      end if;
      if new.status is distinct from old.status and not (old.status = 'draft' and new.status = 'sent') then
        raise exception 'only the customer or an administrator can change a sent quotation' using errcode = '42501';
      end if;
      if old.status <> 'draft' and (new.tax_paise is distinct from old.tax_paise or new.discount_paise is distinct from old.discount_paise) then
        raise exception 'a sent quotation cannot be repriced' using errcode = '42501';
      end if;
    end if;
  end if;

  -- Totals are always derived from the line items (never trusted from input).
  select coalesce(sum(line_total_paise), 0) into v_subtotal from public.quotation_items where quotation_id = new.id;
  new.subtotal_paise := v_subtotal;
  new.total_paise := greatest(v_subtotal + coalesce(new.tax_paise, 0) - coalesce(new.discount_paise, 0), 0);
  return new;
end;
$$;

drop trigger if exists quotations_guard on public.quotations;
create trigger quotations_guard before insert or update on public.quotations
  for each row execute function public.guard_quotation();

-- The item trigger now only needs to touch the parent row; the guard recomputes.
create or replace function public.recalc_quotation_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quotations set updated_at = now() where id = coalesce(new.quotation_id, old.quotation_id);
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- M-2: status history is append-only except the customer-facing note
-- ---------------------------------------------------------------------------
create or replace function public.guard_status_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_api_caller() and not public.is_admin() then
    if new.status is distinct from old.status
       or new.repair_job_id is distinct from old.repair_job_id
       or new.changed_by is distinct from old.changed_by
       or new.created_at is distinct from old.created_at then
      raise exception 'status history can only be annotated' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists repair_status_history_guard on public.repair_status_history;
create trigger repair_status_history_guard before update on public.repair_status_history
  for each row execute function public.guard_status_history();

-- ---------------------------------------------------------------------------
-- L-1 + consistency: switch the existing column guards to current_user
-- ---------------------------------------------------------------------------
create or replace function public.protect_customer_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_api_caller() and not public.is_admin() then
    if new.profile_id is distinct from old.profile_id
       or new.is_demo is distinct from old.is_demo
       or new.notes is distinct from old.notes then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if new.whatsapp_opt_in and not old.whatsapp_opt_in then
      new.whatsapp_opt_in_at := now();
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.protect_repair_job_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_api_caller() and not public.is_admin() then
    if new.technician_id is distinct from old.technician_id
       or new.customer_id is distinct from old.customer_id
       or new.payment_status is distinct from old.payment_status
       or new.reference is distinct from old.reference
       or new.booking_id is distinct from old.booking_id
       or new.is_demo is distinct from old.is_demo then
      raise exception 'technicians cannot change assignment, customer, reference or payment fields'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- M-3: transactional, owner-only demo purge that never deletes real data
-- ---------------------------------------------------------------------------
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
  delete from public.repair_parts where repair_job_id = any(v_jobs);          -- returns stock via trigger
  delete from public.warranties where repair_job_id = any(v_jobs);
  delete from public.invoices where repair_job_id = any(v_jobs);
  delete from public.repair_jobs where id = any(v_jobs);
  get diagnostics n = row_count; v := v || jsonb_build_object('repair_jobs', n);

  delete from public.bookings where is_demo;
  get diagnostics n = row_count; v := v || jsonb_build_object('bookings', n);

  -- Demo customers still referenced by real records become ordinary customers.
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

  -- Options with real prices are kept (deleting would cascade to those prices).
  delete from public.repair_options o
   where o.is_demo and not exists (select 1 from public.service_prices sp where sp.repair_option_id = o.id);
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

  -- Catalogue: remove demo entries the business hasn't built on; keep the rest.
  delete from public.phone_models m
   where m.is_demo and not exists (select 1 from public.model_repair_services x where x.model_id = m.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('models', n);
  update public.phone_models set is_demo = false where is_demo;

  delete from public.repair_services s
   where s.is_demo and not exists (select 1 from public.model_repair_services x where x.service_id = s.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('services', n);
  update public.repair_services set is_demo = false where is_demo;

  delete from public.phone_brands b
   where b.is_demo and not exists (select 1 from public.phone_models m where m.brand_id = b.id);
  get diagnostics n = row_count; v := v || jsonb_build_object('brands', n);
  update public.phone_brands set is_demo = false where is_demo;

  insert into public.business_settings (key, value, is_public) values ('site.demo_mode', 'false', true)
  on conflict (key) do update set value = 'false';

  return v;
end;
$$;
revoke execute on function public.purge_demo_data() from public, anon;
grant execute on function public.purge_demo_data() to authenticated;

-- ---------------------------------------------------------------------------
-- Owner-configurable branding and legal text (public settings)
-- ---------------------------------------------------------------------------
insert into public.business_settings (key, value, is_public, description) values
  ('business.logo_path', '""', true, 'Path of the uploaded logo in the public-media bucket; empty = text wordmark.'),
  ('legal.terms', '""', true, 'Terms of service text written/approved by the business. Empty = not yet published.'),
  ('legal.privacy', '""', true, 'Privacy notice text approved by the business. Empty = the default factual notice is shown.')
on conflict (key) do nothing;
