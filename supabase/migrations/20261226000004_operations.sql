-- =============================================================================
-- 0004 Operations: bookings, repairs, diagnosis, quotations, inventory,
--      invoices, payments, warranties, gallery, enquiries, notifications,
--      audit log, rate limiting
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Bookings (customer requests). Created only through public.create_booking().
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_id uuid not null references public.customers (id) on delete restrict,
  created_by uuid references public.profiles (id) on delete set null,
  -- Snapshot of contact details at booking time (used for tracking verification).
  contact_name text not null,
  contact_phone text not null check (contact_phone = public.normalize_phone(contact_phone)),
  contact_email extensions.citext,
  brand_id uuid references public.phone_brands (id) on delete set null,
  model_id uuid references public.phone_models (id) on delete set null,
  -- Free text when the customer's model is not in the catalogue.
  device_label text,
  service_id uuid references public.repair_services (id) on delete set null,
  repair_option_id uuid references public.repair_options (id) on delete set null,
  issue_description text not null check (char_length(issue_description) between 5 and 2000),
  preferred_date date not null,
  preferred_slot text not null,
  service_method public.service_method not null default 'in_store',
  pickup_address text,
  notes text check (notes is null or char_length(notes) <= 1000),
  -- Indicative quote shown at booking time (snapshot; may change after inspection).
  quoted_price_paise bigint,
  quoted_price_max_paise bigint,
  status public.booking_status not null default 'pending',
  cancel_reason text,
  whatsapp_consent boolean not null default false,
  idempotency_key uuid not null unique,
  source text not null default 'website',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_pickup_address check (service_method <> 'pickup' or nullif(trim(pickup_address), '') is not null),
  constraint bookings_device check (model_id is not null or nullif(trim(device_label), '') is not null)
);
create index bookings_customer_idx on public.bookings (customer_id);
create index bookings_status_date_idx on public.bookings (status, preferred_date);
create index bookings_created_idx on public.bookings (created_at desc);
create index bookings_phone_idx on public.bookings (contact_phone);
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Repair jobs (a device physically in the workshop's care)
-- ---------------------------------------------------------------------------
create table public.repair_jobs (
  id uuid primary key default gen_random_uuid(),
  -- Same reference as the originating booking, or a new one for walk-ins.
  reference text not null unique,
  booking_id uuid unique references public.bookings (id) on delete set null,
  customer_id uuid not null references public.customers (id) on delete restrict,
  model_id uuid references public.phone_models (id) on delete set null,
  device_label text,
  service_id uuid references public.repair_services (id) on delete set null,
  imei_last4 text check (imei_last4 is null or imei_last4 ~ '^[0-9]{4}$'),
  device_condition_on_receipt text,
  accessories_received text,
  technician_id uuid references public.technicians (id) on delete set null,
  status public.repair_status not null default 'booking_confirmed',
  payment_status public.payment_status not null default 'unpaid',
  expected_completion_date date,
  received_at timestamptz,
  completed_at timestamptz,
  delivered_at timestamptz,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint repair_jobs_device check (model_id is not null or nullif(trim(device_label), '') is not null)
);
create index repair_jobs_customer_idx on public.repair_jobs (customer_id);
create index repair_jobs_technician_idx on public.repair_jobs (technician_id);
create index repair_jobs_status_idx on public.repair_jobs (status);
create trigger repair_jobs_updated_at before update on public.repair_jobs
  for each row execute function public.set_updated_at();

create table public.repair_status_history (
  id bigint generated always as identity primary key,
  repair_job_id uuid not null references public.repair_jobs (id) on delete cascade,
  status public.repair_status not null,
  -- Optional note shown to the customer alongside this status change.
  customer_note text,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index repair_status_history_job_idx on public.repair_status_history (repair_job_id, created_at);

-- Internal and customer-visible notes. Internal notes are NEVER exposed to
-- customers; only rows with is_customer_visible = true are.
create table public.repair_notes (
  id uuid primary key default gen_random_uuid(),
  repair_job_id uuid not null references public.repair_jobs (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  is_customer_visible boolean not null default false,
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index repair_notes_job_idx on public.repair_notes (repair_job_id);

-- Automatically log status changes.
create or replace function public.log_repair_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.repair_status_history (repair_job_id, status, changed_by)
    values (new.id, new.status, (select auth.uid()));
    if new.status = 'device_received' and new.received_at is null then
      new.received_at := now();
    elsif new.status = 'ready_for_pickup' and new.completed_at is null then
      new.completed_at := now();
    elsif new.status = 'delivered' and new.delivered_at is null then
      new.delivered_at := now();
    end if;
  end if;
  return new;
end;
$$;
-- BEFORE so timestamps can be set; history insert references new.id, which
-- exists for UPDATE. For INSERT we use an AFTER trigger instead.
create trigger repair_jobs_status_update before update of status on public.repair_jobs
  for each row execute function public.log_repair_status_change();

create or replace function public.log_repair_status_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.repair_status_history (repair_job_id, status, changed_by)
  values (new.id, new.status, (select auth.uid()));
  return null;
end;
$$;
create trigger repair_jobs_status_insert after insert on public.repair_jobs
  for each row execute function public.log_repair_status_insert();

-- ---------------------------------------------------------------------------
-- Diagnosis
-- ---------------------------------------------------------------------------
create table public.diagnosis_reports (
  id uuid primary key default gen_random_uuid(),
  repair_job_id uuid not null references public.repair_jobs (id) on delete cascade,
  technician_id uuid references public.technicians (id) on delete set null,
  reported_issue text not null,
  inspection_findings text not null,
  physical_condition text,
  recommended_repairs text,
  parts_required text,
  estimated_cost_paise bigint check (estimated_cost_paise >= 0),
  expected_completion_date date,
  -- Internal; never shown to customers.
  technician_notes text,
  -- Approved summary that customers may see.
  customer_summary text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index diagnosis_reports_job_idx on public.diagnosis_reports (repair_job_id);
create trigger diagnosis_reports_updated_at before update on public.diagnosis_reports
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------------
create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  category text not null,
  part_grade public.part_grade not null default 'not_applicable',
  purchase_cost_paise bigint not null default 0 check (purchase_cost_paise >= 0),
  selling_price_paise bigint not null default 0 check (selling_price_paise >= 0),
  quantity int not null default 0 check (quantity >= 0),
  min_stock int not null default 0 check (min_stock >= 0),
  supplier text,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger inventory_updated_at before update on public.inventory
  for each row execute function public.set_updated_at();

create table public.inventory_compatible_models (
  inventory_id uuid not null references public.inventory (id) on delete cascade,
  model_id uuid not null references public.phone_models (id) on delete cascade,
  primary key (inventory_id, model_id)
);
create index inventory_compatible_models_model_idx on public.inventory_compatible_models (model_id);

create table public.inventory_transactions (
  id bigint generated always as identity primary key,
  inventory_id uuid not null references public.inventory (id) on delete restrict,
  quantity_change int not null check (quantity_change <> 0),
  reason public.inventory_reason not null,
  repair_job_id uuid references public.repair_jobs (id) on delete set null,
  unit_cost_paise bigint,
  note text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index inventory_transactions_item_idx on public.inventory_transactions (inventory_id, created_at desc);

-- Stock is changed only via transactions; this keeps history complete.
create or replace function public.apply_inventory_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.inventory
     set quantity = quantity + new.quantity_change
   where id = new.inventory_id;
  -- The quantity >= 0 check raises if stock would go negative.
  return new;
end;
$$;
create trigger inventory_transactions_apply after insert on public.inventory_transactions
  for each row execute function public.apply_inventory_transaction();

create table public.repair_parts (
  id uuid primary key default gen_random_uuid(),
  repair_job_id uuid not null references public.repair_jobs (id) on delete cascade,
  inventory_id uuid not null references public.inventory (id) on delete restrict,
  quantity int not null default 1 check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index repair_parts_job_idx on public.repair_parts (repair_job_id);

create or replace function public.sync_repair_part_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.inventory_transactions (inventory_id, quantity_change, reason, repair_job_id, created_by)
    values (new.inventory_id, -new.quantity, 'used_in_repair', new.repair_job_id, (select auth.uid()));
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.inventory_transactions (inventory_id, quantity_change, reason, repair_job_id, created_by)
    values (old.inventory_id, old.quantity, 'returned_from_repair', old.repair_job_id, (select auth.uid()));
    return old;
  end if;
  return null;
end;
$$;
create trigger repair_parts_stock after insert or delete on public.repair_parts
  for each row execute function public.sync_repair_part_stock();

create view public.inventory_low_stock
with (security_invoker = true) as
  select i.* from public.inventory i
  where i.is_active and i.quantity <= i.min_stock;

-- ---------------------------------------------------------------------------
-- Quotations
-- ---------------------------------------------------------------------------
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  repair_job_id uuid not null references public.repair_jobs (id) on delete cascade,
  status public.quotation_status not null default 'draft',
  subtotal_paise bigint not null default 0,
  tax_paise bigint not null default 0,
  discount_paise bigint not null default 0,
  total_paise bigint not null default 0,
  valid_until date,
  notes text,
  sent_at timestamptz,
  responded_at timestamptz,
  -- How approval was recorded: 'online', 'phone', 'in_person', 'whatsapp'.
  approval_channel text,
  approved_by_staff uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quotations_job_idx on public.quotations (repair_job_id);
create trigger quotations_updated_at before update on public.quotations
  for each row execute function public.set_updated_at();

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  description text not null,
  service_id uuid references public.repair_services (id) on delete set null,
  inventory_id uuid references public.inventory (id) on delete set null,
  quantity int not null default 1 check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  line_total_paise bigint generated always as (quantity * unit_price_paise) stored,
  sort_order int not null default 0
);
create index quotation_items_quotation_idx on public.quotation_items (quotation_id);

create or replace function public.recalc_quotation_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := coalesce(new.quotation_id, old.quotation_id);
begin
  update public.quotations q
     set subtotal_paise = coalesce((select sum(line_total_paise) from public.quotation_items where quotation_id = v_id), 0),
         total_paise = greatest(coalesce((select sum(line_total_paise) from public.quotation_items where quotation_id = v_id), 0)
                       + q.tax_paise - q.discount_paise, 0)
   where q.id = v_id;
  return null;
end;
$$;
create trigger quotation_items_totals after insert or update or delete on public.quotation_items
  for each row execute function public.recalc_quotation_totals();

-- ---------------------------------------------------------------------------
-- Invoices & payments
-- ---------------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  repair_job_id uuid references public.repair_jobs (id) on delete set null,
  customer_id uuid not null references public.customers (id) on delete restrict,
  quotation_id uuid references public.quotations (id) on delete set null,
  status public.invoice_status not null default 'draft',
  line_items jsonb not null default '[]'::jsonb,
  subtotal_paise bigint not null default 0 check (subtotal_paise >= 0),
  tax_paise bigint not null default 0 check (tax_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  total_paise bigint not null default 0 check (total_paise >= 0),
  amount_paid_paise bigint not null default 0 check (amount_paid_paise >= 0),
  issued_at timestamptz,
  due_date date,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invoices_customer_idx on public.invoices (customer_id);
create index invoices_job_idx on public.invoices (repair_job_id);
create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.invoices (id) on delete set null,
  quotation_id uuid references public.quotations (id) on delete set null,
  booking_id uuid references public.bookings (id) on delete set null,
  repair_job_id uuid references public.repair_jobs (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  amount_paise bigint not null check (amount_paise > 0),
  currency char(3) not null default 'INR',
  method public.payment_method not null,
  status public.payment_txn_status not null default 'created',
  purpose text not null default 'invoice' check (purpose in ('advance', 'quotation', 'invoice')),
  provider text,
  provider_order_id text unique,
  provider_payment_id text unique,
  -- Verified webhook payload (no card data is ever stored).
  provider_payload jsonb,
  recorded_by uuid references public.profiles (id) on delete set null,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_invoice_idx on public.payments (invoice_id);
create index payments_customer_idx on public.payments (customer_id);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Keep invoice.amount_paid / status and repair_jobs.payment_status in step
-- with captured payments.
create or replace function public.sync_invoice_payments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_paid bigint;
  v_total bigint;
  v_job uuid;
begin
  if v_invoice is null then
    return null;
  end if;
  select coalesce(sum(amount_paise), 0) into v_paid
    from public.payments where invoice_id = v_invoice and status = 'captured';
  update public.invoices
     set amount_paid_paise = v_paid,
         status = case when status = 'void' then status
                       when v_paid >= total_paise and total_paise > 0 then 'paid'::public.invoice_status
                       when status = 'paid' then 'issued'::public.invoice_status
                       else status end
   where id = v_invoice
   returning total_paise, repair_job_id into v_total, v_job;
  if v_job is not null then
    update public.repair_jobs
       set payment_status = case when v_paid <= 0 then 'unpaid'::public.payment_status
                                 when v_paid >= v_total then 'paid'::public.payment_status
                                 else 'partially_paid'::public.payment_status end
     where id = v_job;
  end if;
  return null;
end;
$$;
create trigger payments_sync_invoice after insert or update or delete on public.payments
  for each row execute function public.sync_invoice_payments();

-- ---------------------------------------------------------------------------
-- Warranties
-- ---------------------------------------------------------------------------
create table public.warranties (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  repair_job_id uuid not null references public.repair_jobs (id) on delete restrict,
  customer_id uuid not null references public.customers (id) on delete restrict,
  invoice_id uuid references public.invoices (id) on delete set null,
  coverage text not null,
  terms text not null,
  start_date date not null,
  end_date date not null,
  status public.warranty_status not null default 'active',
  status_note text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint warranties_dates check (end_date >= start_date)
);
create index warranties_customer_idx on public.warranties (customer_id);
create index warranties_job_idx on public.warranties (repair_job_id);
create trigger warranties_updated_at before update on public.warranties
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Gallery (actual uploaded repair photos only)
-- ---------------------------------------------------------------------------
create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  repair_job_id uuid references public.repair_jobs (id) on delete set null,
  model_id uuid references public.phone_models (id) on delete set null,
  service_id uuid references public.repair_services (id) on delete set null,
  title text not null,
  problem text,
  result text,
  description text,
  before_path text,
  after_path text,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gallery_has_image check (before_path is not null or after_path is not null)
);
create trigger gallery_images_updated_at before update on public.gallery_images
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Contact enquiries & notifications
-- ---------------------------------------------------------------------------
create table public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  phone text,
  email extensions.citext,
  subject text,
  message text not null check (char_length(message) between 5 and 4000),
  status public.enquiry_status not null default 'new',
  handled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_enquiries_reachable check (phone is not null or email is not null)
);
create index contact_enquiries_status_idx on public.contact_enquiries (status, created_at desc);
create trigger contact_enquiries_updated_at before update on public.contact_enquiries
  for each row execute function public.set_updated_at();

create table public.notification_logs (
  id bigint generated always as identity primary key,
  channel public.notification_channel not null,
  recipient text not null,
  template text not null,
  payload jsonb not null default '{}'::jsonb,
  status public.notification_status not null default 'queued',
  error text,
  provider_message_id text,
  booking_id uuid references public.bookings (id) on delete set null,
  repair_job_id uuid references public.repair_jobs (id) on delete set null,
  created_at timestamptz not null default now()
);
create index notification_logs_created_idx on public.notification_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Audit log (written by trigger; readable by admins only)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  table_name text not null,
  record_id text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_table_idx on public.audit_logs (table_name, created_at desc);

create or replace function public.audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  insert into public.audit_logs (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    (select auth.uid()),
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'key', v_old ->> 'key', v_new ->> 'profile_id', v_old ->> 'profile_id'),
    tg_op,
    v_old,
    v_new
  );
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'administrators', 'technicians', 'phone_brands', 'phone_models', 'repair_services',
    'model_repair_services', 'repair_options', 'service_prices', 'business_settings',
    'bookings', 'repair_jobs', 'quotations', 'invoices', 'payments', 'warranties',
    'inventory', 'reviews', 'faqs', 'gallery_images'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_trigger()',
      t || '_audit', t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window, shared across serverless instances)
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);

-- Returns true if the request is allowed. Called by the server with the
-- service role only.
create or replace function public.check_rate_limit(p_bucket text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, v_window, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;

  -- Opportunistic cleanup of old windows.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;
