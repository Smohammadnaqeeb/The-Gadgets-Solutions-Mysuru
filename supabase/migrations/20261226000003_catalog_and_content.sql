-- =============================================================================
-- 0003 Catalogue (brands, models, services, options, prices) and site content
-- =============================================================================

create table public.phone_brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 60),
  logo_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger phone_brands_updated_at before update on public.phone_brands
  for each row execute function public.set_updated_at();

create table public.phone_models (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.phone_brands (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  series text,
  release_year int check (release_year between 2007 and 2100),
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, slug)
);
create index phone_models_brand_idx on public.phone_models (brand_id) where is_active;
create trigger phone_models_updated_at before update on public.phone_models
  for each row execute function public.set_updated_at();

create table public.repair_services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  component public.device_component not null default 'other',
  short_description text not null default '',
  description text not null default '',
  symptoms text[] not null default '{}',
  procedure_steps text[] not null default '{}',
  -- Defaults used when a model has no specific price row; NULL = not configured.
  default_duration_minutes int check (default_duration_minutes > 0),
  default_warranty_days int check (default_warranty_days >= 0),
  warranty_terms text,
  -- e.g. data recovery: never promise success before inspection.
  requires_inspection boolean not null default false,
  icon text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger repair_services_updated_at before update on public.repair_services
  for each row execute function public.set_updated_at();

-- Which services are offered for which model. Absence = not offered.
create table public.model_repair_services (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.phone_models (id) on delete cascade,
  service_id uuid not null references public.repair_services (id) on delete cascade,
  is_available boolean not null default true,
  availability_note text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (model_id, service_id)
);
create index model_repair_services_service_idx on public.model_repair_services (service_id);
create trigger model_repair_services_updated_at before update on public.model_repair_services
  for each row execute function public.set_updated_at();

-- Variants of a service, e.g. display: "Original", "Premium compatible".
create table public.repair_options (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.repair_services (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  part_grade public.part_grade not null default 'not_applicable',
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (service_id, slug)
);
create trigger repair_options_updated_at before update on public.repair_options
  for each row execute function public.set_updated_at();

-- A price for a (model, service[, option]). option NULL = base price.
create table public.service_prices (
  id uuid primary key default gen_random_uuid(),
  model_repair_service_id uuid not null references public.model_repair_services (id) on delete cascade,
  repair_option_id uuid references public.repair_options (id) on delete cascade,
  price_paise bigint not null check (price_paise >= 0),
  -- Optional upper bound for a range ("₹2,000 – ₹2,600").
  price_max_paise bigint check (price_max_paise is null or price_max_paise >= price_paise),
  duration_minutes int check (duration_minutes > 0),
  warranty_days int check (warranty_days >= 0),
  in_stock boolean not null default true,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (model_repair_service_id, repair_option_id)
);
create trigger service_prices_updated_at before update on public.service_prices
  for each row execute function public.set_updated_at();

-- Key/value settings. is_public rows are readable by anyone (contact details,
-- hours, feature flags); private rows (e.g. internal thresholds) admin only.
create table public.business_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value jsonb not null,
  is_public boolean not null default false,
  description text,
  updated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger business_settings_updated_at before update on public.business_settings
  for each row execute function public.set_updated_at();

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  category text not null default 'general',
  service_id uuid references public.repair_services (id) on delete cascade,
  sort_order int not null default 0,
  is_published boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index faqs_service_idx on public.faqs (service_id);
create trigger faqs_updated_at before update on public.faqs
  for each row execute function public.set_updated_at();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  source public.review_source not null default 'manual',
  external_id text unique,
  author_name text not null,
  rating smallint not null check (rating between 1 and 5),
  body text,
  review_date date,
  source_url text,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();
