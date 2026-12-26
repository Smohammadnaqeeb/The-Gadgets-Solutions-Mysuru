-- =============================================================================
-- 0002 Identity: profiles, customers, administrators, technicians, role helpers
-- =============================================================================

-- One profile per auth user. Contains NO role column: roles live in the
-- membership tables below, which only administrators can write.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  email extensions.citext,
  avatar_url text,
  phone_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_len check (full_name is null or char_length(full_name) <= 120)
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- A customer is a person who has brought or booked a device. Guests (no
-- account) are customers with profile_id NULL; when they later register with
-- the same phone number the record can be linked.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text not null,
  email extensions.citext,
  address text,
  whatsapp_opt_in boolean not null default false,
  whatsapp_opt_in_at timestamptz,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_phone_normalized check (phone = public.normalize_phone(phone))
);
-- Not unique: an account holder and an unverified guest may share a number,
-- and records are never merged automatically without proof of ownership.
create index customers_phone_idx on public.customers (phone);
create index customers_profile_idx on public.customers (profile_id);
create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

create table public.administrators (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  -- Owners can grant/revoke administrator access; other admins cannot.
  is_owner boolean not null default false,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger administrators_updated_at before update on public.administrators
  for each row execute function public.set_updated_at();

create table public.technicians (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  display_name text not null,
  specialisations text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger technicians_updated_at before update on public.technicians
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER so they can read membership tables without
-- recursive RLS evaluation. STABLE so Postgres caches them per statement.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.administrators a
    where a.profile_id = (select auth.uid()) and a.is_active
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.administrators a
    where a.profile_id = (select auth.uid()) and a.is_active and a.is_owner
  );
$$;

create or replace function public.current_technician_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id from public.technicians t
  where t.profile_id = (select auth.uid()) and t.is_active;
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or public.current_technician_id() is not null;
$$;

create or replace function public.current_customer_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.customers c where c.profile_id = (select auth.uid());
$$;

-- Returns 'admin' | 'technician' | 'customer' | 'anonymous' for UI routing.
-- The server re-checks permissions for every action; this is a convenience.
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then 'anonymous'
    when public.is_admin() then 'admin'
    when public.current_technician_id() is not null then 'technician'
    else 'customer'
  end;
$$;

-- ---------------------------------------------------------------------------
-- New auth user → profile (+ link to an existing guest customer by phone).
-- Never derives any role from raw_user_meta_data.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_phone text := public.normalize_phone(coalesce(new.phone, new.raw_user_meta_data ->> 'phone'));
begin
  insert into public.profiles (id, full_name, phone, email)
  values (new.id, left(v_name, 120), v_phone, new.email);

  -- Link guest history only when phone ownership is proven (OTP-confirmed phone
  -- sign-up), and only one guest row (the most recent), since profile_id is unique.
  if v_phone is not null and new.phone_confirmed_at is not null then
    update public.customers
       set profile_id = new.id
     where id = (
       select c.id from public.customers c
        where c.phone = v_phone and c.profile_id is null
        order by c.created_at desc
        limit 1
     );
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
