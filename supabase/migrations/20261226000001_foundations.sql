-- =============================================================================
-- 0001 Foundations: extensions, enum types, shared helper functions
-- =============================================================================
-- Conventions
--   * All money is stored as integer paise (INR * 100) in bigint columns.
--   * Every table has created_at / updated_at (where rows can change).
--   * Rows seeded for demonstration carry is_demo = true and must never be shown
--     as real business data. The UI labels them.
--   * Authorization source of truth: membership in public.administrators /
--     public.technicians. Any authenticated user without membership is a
--     customer. Roles are never read from the client or from JWT user metadata.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Enum types
-- ---------------------------------------------------------------------------
create type public.device_component as enum (
  'screen', 'battery', 'camera', 'charging_port', 'speaker', 'back_panel',
  'microphone', 'earpiece', 'buttons', 'motherboard', 'network', 'sensors',
  'software', 'water_damage', 'data', 'other'
);

create type public.part_grade as enum ('original', 'oem', 'premium', 'compatible', 'refurbished', 'not_applicable');

create type public.service_method as enum ('in_store', 'pickup');

create type public.booking_status as enum ('pending', 'confirmed', 'converted', 'cancelled', 'no_show');

-- The 10 customer-visible repair stages, plus cancelled.
create type public.repair_status as enum (
  'booking_confirmed',
  'device_received',
  'diagnosis_in_progress',
  'diagnosis_completed',
  'quotation_sent',
  'awaiting_approval',
  'repair_in_progress',
  'quality_testing',
  'ready_for_pickup',
  'delivered',
  'cancelled'
);

create type public.payment_status as enum ('unpaid', 'partially_paid', 'paid', 'refunded');

create type public.quotation_status as enum ('draft', 'sent', 'approved', 'rejected', 'expired');

create type public.invoice_status as enum ('draft', 'issued', 'paid', 'void');

create type public.payment_method as enum ('cash', 'upi', 'card', 'bank_transfer', 'razorpay');

create type public.payment_txn_status as enum ('created', 'authorized', 'captured', 'failed', 'refunded');

create type public.warranty_status as enum ('active', 'claimed', 'void', 'expired');

create type public.inventory_reason as enum ('purchase', 'used_in_repair', 'returned_from_repair', 'adjustment', 'damaged', 'supplier_return');

create type public.enquiry_status as enum ('new', 'in_progress', 'responded', 'closed');

create type public.notification_channel as enum ('whatsapp', 'email', 'sms', 'internal');

create type public.notification_status as enum ('queued', 'sent', 'failed', 'skipped');

create type public.review_source as enum ('google', 'manual');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Phone normalisation (India-first). Returns +91XXXXXXXXXX for 10-digit Indian
-- mobiles, otherwise '+' followed by the digits. NULL for unusable input.
-- Mirrors src/lib/validations/phone.ts — keep the two in sync.
-- ---------------------------------------------------------------------------
create or replace function public.normalize_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if length(digits) = 10 then
    return '+91' || digits;
  elsif length(digits) = 12 and left(digits, 2) = '91' then
    return '+' || digits;
  elsif length(digits) = 11 and left(digits, 1) = '0' then
    return '+91' || right(digits, 10);
  elsif length(digits) between 8 and 15 then
    return '+' || digits;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Human-friendly reference generator, e.g. TGS-2612-7KQ4MZ
-- Alphabet excludes ambiguous characters (0/O, 1/I/L).
-- ---------------------------------------------------------------------------
create or replace function public.generate_reference(p_prefix text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  suffix text := '';
  bytes bytea := extensions.gen_random_bytes(6);
  i int;
begin
  for i in 0..5 loop
    suffix := suffix || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return upper(p_prefix) || '-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMM') || '-' || suffix;
end;
$$;
