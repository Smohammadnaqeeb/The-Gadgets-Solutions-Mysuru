-- =============================================================================
-- 0005 Row Level Security
-- =============================================================================
-- Model
--   anon           : read active catalogue + published content + public settings
--   customer       : the above + their own customer/booking/repair/quotation/
--                    invoice/payment/warranty rows (never internal notes)
--   technician     : catalogue, inventory (read), jobs assigned to them and the
--                    records needed to work on them
--   admin          : full management access
--   service_role   : bypasses RLS (server-only; used by API routes for guest
--                    bookings, tracking, webhooks). Never exposed to browsers.
-- Writes that need cross-table consistency (bookings, tracking) go through
-- SECURITY DEFINER functions in 0006 that are executable by service_role only.
-- =============================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'customers', 'administrators', 'technicians',
    'phone_brands', 'phone_models', 'repair_services', 'model_repair_services',
    'repair_options', 'service_prices', 'business_settings', 'faqs', 'reviews',
    'bookings', 'repair_jobs', 'repair_status_history', 'repair_notes',
    'diagnosis_reports', 'inventory', 'inventory_compatible_models',
    'inventory_transactions', 'repair_parts', 'quotations', 'quotation_items',
    'invoices', 'payments', 'warranties', 'gallery_images', 'contact_enquiries',
    'notification_logs', 'audit_logs', 'rate_limits'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Helper predicate: is the given job assigned to the current technician?
create or replace function public.is_assigned_technician(p_job_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.repair_jobs j
    where j.id = p_job_id
      and j.technician_id is not null
      and j.technician_id = public.current_technician_id()
  );
$$;

-- Helper predicate: does the given job belong to the current customer?
create or replace function public.owns_repair_job(p_job_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.repair_jobs j
    join public.customers c on c.id = j.customer_id
    where j.id = p_job_id and c.profile_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());
-- Inserts happen only through the handle_new_user trigger.

-- Users must not be able to mark their own phone as verified.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() and current_setting('role', true) in ('anon', 'authenticated')
     and new.phone_verified_at is distinct from old.phone_verified_at then
    raise exception 'phone_verified_at can only be changed by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_protect_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- customers
-- ---------------------------------------------------------------------------
create policy customers_select on public.customers for select to authenticated
  using (
    profile_id = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.repair_jobs j
      where j.customer_id = customers.id
        and j.technician_id = public.current_technician_id()
    )
  );
create policy customers_update_own on public.customers for update to authenticated
  using (profile_id = (select auth.uid()) or public.is_admin())
  with check (profile_id = (select auth.uid()) or public.is_admin());
create policy customers_admin_insert on public.customers for insert to authenticated
  with check (public.is_admin());
create policy customers_admin_delete on public.customers for delete to authenticated
  using (public.is_admin());

-- Customers may not re-point their record to another account.
create or replace function public.protect_customer_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() and current_setting('role', true) in ('anon', 'authenticated') then
    if new.profile_id is distinct from old.profile_id or new.is_demo is distinct from old.is_demo then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if new.whatsapp_opt_in and not old.whatsapp_opt_in then
      new.whatsapp_opt_in_at := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger customers_protect_columns before update on public.customers
  for each row execute function public.protect_customer_columns();

-- ---------------------------------------------------------------------------
-- administrators / technicians
-- ---------------------------------------------------------------------------
create policy administrators_select on public.administrators for select to authenticated
  using (profile_id = (select auth.uid()) or public.is_admin());
-- Only owners grant or revoke administrator access.
create policy administrators_owner_write on public.administrators for all to authenticated
  using (public.is_owner())
  with check (public.is_owner());

create policy technicians_select on public.technicians for select to authenticated
  using (profile_id = (select auth.uid()) or public.is_staff());
create policy technicians_admin_write on public.technicians for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Catalogue & content: public read of active/published rows; admin write.
-- ---------------------------------------------------------------------------
create policy phone_brands_read on public.phone_brands for select to anon, authenticated
  using (is_active or public.is_staff());
create policy phone_brands_admin on public.phone_brands for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy phone_models_read on public.phone_models for select to anon, authenticated
  using (is_active or public.is_staff());
create policy phone_models_admin on public.phone_models for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy repair_services_read on public.repair_services for select to anon, authenticated
  using (is_active or public.is_staff());
create policy repair_services_admin on public.repair_services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy model_repair_services_read on public.model_repair_services for select to anon, authenticated
  using (true);
create policy model_repair_services_admin on public.model_repair_services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy repair_options_read on public.repair_options for select to anon, authenticated
  using (is_active or public.is_staff());
create policy repair_options_admin on public.repair_options for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy service_prices_read on public.service_prices for select to anon, authenticated
  using (is_active or public.is_staff());
create policy service_prices_admin on public.service_prices for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy business_settings_read on public.business_settings for select to anon, authenticated
  using (is_public or public.is_admin());
create policy business_settings_admin on public.business_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy faqs_read on public.faqs for select to anon, authenticated
  using (is_published or public.is_admin());
create policy faqs_admin on public.faqs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy reviews_read on public.reviews for select to anon, authenticated
  using (is_published or public.is_admin());
create policy reviews_admin on public.reviews for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy gallery_read on public.gallery_images for select to anon, authenticated
  using (is_published or public.is_staff());
create policy gallery_admin on public.gallery_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- bookings (insert only via create_booking(); no direct insert policy)
-- ---------------------------------------------------------------------------
create policy bookings_select on public.bookings for select to authenticated
  using (
    public.is_admin()
    or customer_id = public.current_customer_id()
    or exists (
      select 1 from public.repair_jobs j
      where j.booking_id = bookings.id and j.technician_id = public.current_technician_id()
    )
  );
create policy bookings_admin_update on public.bookings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy bookings_admin_delete on public.bookings for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- repair_jobs
-- ---------------------------------------------------------------------------
create policy repair_jobs_select on public.repair_jobs for select to authenticated
  using (
    public.is_admin()
    or customer_id = public.current_customer_id()
    or (technician_id is not null and technician_id = public.current_technician_id())
  );
create policy repair_jobs_admin_insert on public.repair_jobs for insert to authenticated
  with check (public.is_admin());
create policy repair_jobs_staff_update on public.repair_jobs for update to authenticated
  using (public.is_admin() or (technician_id is not null and technician_id = public.current_technician_id()))
  with check (public.is_admin() or (technician_id is not null and technician_id = public.current_technician_id()));
create policy repair_jobs_admin_delete on public.repair_jobs for delete to authenticated
  using (public.is_admin());

-- Technicians may update progress fields but not reassign jobs or change the
-- customer/payment fields.
create or replace function public.protect_repair_job_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() and current_setting('role', true) in ('anon', 'authenticated') then
    if new.technician_id is distinct from old.technician_id
       or new.customer_id is distinct from old.customer_id
       or new.payment_status is distinct from old.payment_status
       or new.reference is distinct from old.reference
       or new.booking_id is distinct from old.booking_id then
      raise exception 'technicians cannot change assignment, customer, reference or payment fields'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger repair_jobs_protect_columns before update on public.repair_jobs
  for each row execute function public.protect_repair_job_columns();

-- ---------------------------------------------------------------------------
-- repair_status_history (written by trigger)
-- ---------------------------------------------------------------------------
create policy repair_status_history_select on public.repair_status_history for select to authenticated
  using (
    public.is_admin()
    or public.is_assigned_technician(repair_job_id)
    or public.owns_repair_job(repair_job_id)
  );
create policy repair_status_history_staff_note on public.repair_status_history for update to authenticated
  using (public.is_admin() or public.is_assigned_technician(repair_job_id))
  with check (public.is_admin() or public.is_assigned_technician(repair_job_id));

-- ---------------------------------------------------------------------------
-- repair_notes: customers only see customer-visible notes
-- ---------------------------------------------------------------------------
create policy repair_notes_select on public.repair_notes for select to authenticated
  using (
    public.is_admin()
    or public.is_assigned_technician(repair_job_id)
    or (is_customer_visible and public.owns_repair_job(repair_job_id))
  );
create policy repair_notes_staff_insert on public.repair_notes for insert to authenticated
  with check (
    (public.is_admin() or public.is_assigned_technician(repair_job_id))
    and author_id = (select auth.uid())
  );
create policy repair_notes_admin_modify on public.repair_notes for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy repair_notes_admin_delete on public.repair_notes for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- diagnosis_reports: staff only (customers see the approved summary via the
-- tracking function / quotation, never technician_notes)
-- ---------------------------------------------------------------------------
create policy diagnosis_select on public.diagnosis_reports for select to authenticated
  using (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy diagnosis_insert on public.diagnosis_reports for insert to authenticated
  with check (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy diagnosis_update on public.diagnosis_reports for update to authenticated
  using (public.is_admin() or public.is_assigned_technician(repair_job_id))
  with check (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy diagnosis_delete on public.diagnosis_reports for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- inventory
-- ---------------------------------------------------------------------------
create policy inventory_staff_read on public.inventory for select to authenticated
  using (public.is_staff());
create policy inventory_admin on public.inventory for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy inventory_models_staff_read on public.inventory_compatible_models for select to authenticated
  using (public.is_staff());
create policy inventory_models_admin on public.inventory_compatible_models for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy inventory_txn_staff_read on public.inventory_transactions for select to authenticated
  using (public.is_staff());
create policy inventory_txn_admin_insert on public.inventory_transactions for insert to authenticated
  with check (public.is_admin() and created_by = (select auth.uid()));
-- Transactions are immutable history: no update/delete policies.

create policy repair_parts_select on public.repair_parts for select to authenticated
  using (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy repair_parts_insert on public.repair_parts for insert to authenticated
  with check (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy repair_parts_delete on public.repair_parts for delete to authenticated
  using (public.is_admin() or public.is_assigned_technician(repair_job_id));

-- ---------------------------------------------------------------------------
-- quotations
-- ---------------------------------------------------------------------------
create policy quotations_select on public.quotations for select to authenticated
  using (
    public.is_admin()
    or public.is_assigned_technician(repair_job_id)
    or (status <> 'draft' and public.owns_repair_job(repair_job_id))
  );
create policy quotations_staff_write on public.quotations for insert to authenticated
  with check (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy quotations_staff_update on public.quotations for update to authenticated
  using (public.is_admin() or public.is_assigned_technician(repair_job_id))
  with check (public.is_admin() or public.is_assigned_technician(repair_job_id));
create policy quotations_admin_delete on public.quotations for delete to authenticated
  using (public.is_admin());

create policy quotation_items_select on public.quotation_items for select to authenticated
  using (exists (select 1 from public.quotations q where q.id = quotation_items.quotation_id));
create policy quotation_items_staff_write on public.quotation_items for all to authenticated
  using (exists (
    select 1 from public.quotations q
    where q.id = quotation_items.quotation_id
      and q.status = 'draft'
      and (public.is_admin() or public.is_assigned_technician(q.repair_job_id))
  ))
  with check (exists (
    select 1 from public.quotations q
    where q.id = quotation_items.quotation_id
      and q.status = 'draft'
      and (public.is_admin() or public.is_assigned_technician(q.repair_job_id))
  ));

-- ---------------------------------------------------------------------------
-- invoices & payments
-- ---------------------------------------------------------------------------
create policy invoices_select on public.invoices for select to authenticated
  using (public.is_admin() or (status <> 'draft' and customer_id = public.current_customer_id()));
create policy invoices_admin on public.invoices for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy payments_select on public.payments for select to authenticated
  using (public.is_admin() or customer_id = public.current_customer_id());
-- Admins may record offline payments (cash/UPI/card). Online payments are
-- recorded by the server after verifying the provider signature/webhook.
create policy payments_admin_insert on public.payments for insert to authenticated
  with check (public.is_admin() and method <> 'razorpay' and recorded_by = (select auth.uid()));
create policy payments_admin_update on public.payments for update to authenticated
  using (public.is_admin() and method <> 'razorpay')
  with check (public.is_admin() and method <> 'razorpay');

-- ---------------------------------------------------------------------------
-- warranties
-- ---------------------------------------------------------------------------
create policy warranties_select on public.warranties for select to authenticated
  using (public.is_admin() or customer_id = public.current_customer_id());
create policy warranties_admin on public.warranties for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Enquiries, notifications, audit, rate limits
-- ---------------------------------------------------------------------------
create policy contact_enquiries_admin on public.contact_enquiries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy notification_logs_admin_read on public.notification_logs for select to authenticated
  using (public.is_admin());

create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());

-- rate_limits: no policies → no client access at all.

-- ---------------------------------------------------------------------------
-- Function execution grants: helpers are callable; internals are not.
-- ---------------------------------------------------------------------------
revoke execute on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
revoke execute on function public.generate_reference(text) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.audit_trigger() from public, anon, authenticated;
