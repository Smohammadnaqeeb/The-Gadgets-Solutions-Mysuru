-- pgTAP tests: RLS isolation, role escalation, booking RPC, tracking privacy.
-- Run with: npm run test:db   (wraps `supabase test db`)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(42);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.local', '{"full_name":"Cust A"}', 'authenticated', 'authenticated'),
  -- Tries to self-assign admin through metadata: must be ignored.
  ('00000000-0000-0000-0000-0000000000b1', 'b@test.local', '{"full_name":"Cust B","role":"admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c1', 't@test.local', '{"full_name":"Tech"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d1', 'admin@test.local', '{"full_name":"Admin"}', 'authenticated', 'authenticated');

select is((select count(*)::int from profiles where id in (
    '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1',
    '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1')), 4,
  'handle_new_user creates one profile per auth user');

insert into administrators (profile_id, is_owner) values ('00000000-0000-0000-0000-0000000000d1', true);
insert into technicians (id, profile_id, display_name)
  values ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000c1', 'Tech');

-- ---------------------------------------------------------------------------
-- Seed sanity
-- ---------------------------------------------------------------------------
select is((select count(*)::int from phone_brands), 9, 'nine brands seeded');
select ok((select count(*) from phone_models) >= 30, 'demo models seeded');
select is((select count(*)::int from repair_services), 17, 'seventeen repair services seeded');
select ok((select coalesce(bool_and(sp.is_demo), true) from service_prices sp
             join model_repair_services mrs on mrs.id = sp.model_repair_service_id where mrs.is_demo),
  'every seeded price is flagged demo');
select is((select count(*)::int from reviews), 0, 'no reviews are seeded (never fake reviews)');
select is((select value ->> 'phone' from business_settings where key = 'business.contact'), '+917090520418',
  'contact phone is the owner-supplied number');

select ok((select value ->> 'email' is null and value ->> 'whatsapp' is null from business_settings where key = 'business.contact'),
  'email and WhatsApp stay unset (not supplied, never invented)');
select is((select jsonb_array_length(value) from business_settings where key = 'business.hours'), 7, 'opening hours configured for all seven days');

-- ---------------------------------------------------------------------------
-- Anonymous access
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select ok((select count(*) from phone_brands) = 9, 'anon can read brands');
select ok((select count(*) from catalog_prices) > 0, 'anon can read the price catalogue');
select is((select count(*)::int from bookings), 0, 'anon cannot read bookings');
select is((select count(*)::int from customers), 0, 'anon cannot read customers');
select is((select count(*)::int from inventory), 0, 'anon cannot read inventory');
select is((select count(*)::int from business_settings where key = 'booking.reference_prefix'), 0,
  'anon cannot read private settings');
select throws_ok($$ select create_booking('{}'::jsonb, null) $$, '42501', null, 'anon cannot call create_booking');
select throws_ok($$ select track_repair('TGS-DEMO-0003', '9000000003') $$, '42501', null, 'anon cannot call track_repair');
select throws_ok($$ insert into bookings (reference, customer_id, contact_name, contact_phone, issue_description,
                     preferred_date, preferred_slot, idempotency_key, device_label)
                   values ('X', gen_random_uuid(), 'x', '+919999999999', 'hello world', current_date, 'slot-1', gen_random_uuid(), 'x') $$,
  '42501', null, 'anon cannot insert bookings directly');
reset role;

-- ---------------------------------------------------------------------------
-- create_booking (service role, as the Next.js server calls it)
-- ---------------------------------------------------------------------------
set local role service_role;
create temporary table t_booking as
select create_booking(jsonb_build_object(
  'idempotency_key', '11111111-1111-1111-1111-111111111111',
  'full_name', 'Cust A',
  'phone', '98765 43210',
  'model_id', (select id from phone_models where slug = 'iphone-14'),
  'service_id', (select id from repair_services where slug = 'display-repair'),
  'repair_option_id', (select o.id from repair_options o join repair_services s on s.id = o.service_id
                        where s.slug = 'display-repair' and o.slug = 'premium-compatible'),
  'issue_description', 'Screen cracked, touch works',
  'preferred_date', ((now() at time zone 'Asia/Kolkata')::date + 1)::text,
  'preferred_slot', 'slot-1',
  'service_method', 'in_store'
), '00000000-0000-0000-0000-0000000000a1') as r;

select ok((select (r ->> 'ok')::boolean from t_booking), 'create_booking succeeds with valid input');
select matches((select r ->> 'reference' from t_booking), '^TGS-[0-9]{4}-[2-9A-Z]{6}$', 'reference has the expected format');
select is((select quoted_price_paise from bookings where reference = (select r ->> 'reference' from t_booking)),
  (select price_paise from catalog_prices where model_slug = 'iphone-14' and service_slug = 'display-repair' and option_slug = 'premium-compatible'),
  'booking snapshots the configured price');

select is((select (create_booking(jsonb_build_object(
  'idempotency_key', '11111111-1111-1111-1111-111111111111', 'full_name', 'Cust A', 'phone', '9876543210'), null)) ->> 'idempotent_replay'),
  'true', 'same idempotency key replays instead of creating a duplicate');

select is((select (create_booking(jsonb_build_object(
  'idempotency_key', gen_random_uuid(),
  'full_name', 'Cust A', 'phone', '+91 98765 43210',
  'model_id', (select id from phone_models where slug = 'iphone-14'),
  'service_id', (select id from repair_services where slug = 'display-repair'),
  'repair_option_id', (select o.id from repair_options o join repair_services s on s.id = o.service_id
                        where s.slug = 'display-repair' and o.slug = 'premium-compatible'),
  'issue_description', 'Screen cracked again',
  'preferred_date', ((now() at time zone 'Asia/Kolkata')::date + 2)::text,
  'preferred_slot', 'slot-2'), null)) ->> 'code'),
  'DUPLICATE_BOOKING', 'an open booking for the same phone/device/problem is rejected');

select is((select (create_booking(jsonb_build_object(
  'idempotency_key', gen_random_uuid(), 'full_name', 'Guest', 'phone', '9123456780',
  'device_label', 'Nokia 3310', 'issue_description', 'Will not turn on',
  'preferred_date', ((now() at time zone 'Asia/Kolkata')::date + 1)::text,
  'preferred_slot', 'slot-1', 'service_method', 'pickup', 'pickup_address', 'Somewhere'), null)) ->> 'code'),
  'PICKUP_UNAVAILABLE', 'pickup is refused while the feature flag is off');

select is((select (create_booking(jsonb_build_object(
  'idempotency_key', gen_random_uuid(), 'full_name', 'Guest', 'phone', '9123456780',
  'device_label', 'Nokia 3310', 'issue_description', 'Will not turn on',
  'preferred_date', ((now() at time zone 'Asia/Kolkata')::date - 1)::text,
  'preferred_slot', 'slot-1'), null)) ->> 'field'),
  'preferred_date', 'past dates are rejected');

select is((select (create_booking(jsonb_build_object(
  'idempotency_key', gen_random_uuid(), 'full_name', 'Guest', 'phone', '9123456780',
  'device_label', 'Nokia 3310', 'issue_description', 'Will not turn on',
  'preferred_date', ((now() at time zone 'Asia/Kolkata')::date + 1)::text,
  'preferred_slot', 'slot-99'), null)) ->> 'field'),
  'preferred_slot', 'unknown time slots are rejected');

select is((select (create_booking(jsonb_build_object(
  'idempotency_key', gen_random_uuid(), 'full_name', 'Inspection Only', 'phone', '9555512345',
  'model_id', (select id from phone_models where slug = 'oneplus-12'),
  'issue_description', 'Not sure what is wrong',
  'preferred_date', ((now() at time zone 'Asia/Kolkata')::date + 1)::text,
  'preferred_slot', 'slot-1'), null)) ->> 'ok'),
  'true', 'a model without a selected repair (inspection only) can be booked');

-- ---------------------------------------------------------------------------
-- Tracking privacy
-- ---------------------------------------------------------------------------
select is((track_repair('tgs-demo-0003', '90000 00003')) ->> 'status', 'diagnosis_in_progress',
  'tracking works with reference + matching phone (case/format-insensitive)');
select is(track_repair('TGS-DEMO-0003', '9000000001'), null, 'tracking refuses a non-matching phone');
select ok(not (track_repair('TGS-DEMO-0003', '9000000003')::text like '%INTERNAL%'),
  'tracking never returns internal notes');
select is(jsonb_array_length(track_repair('TGS-DEMO-0003', '9000000003') -> 'history'), 2,
  'tracking returns the status history (insert + one update)');
reset role;

-- ---------------------------------------------------------------------------
-- Customer isolation and escalation
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from bookings), 1, 'customer A sees only their own booking');
select is(current_app_role(), 'customer', 'customer A resolves to the customer role');
select throws_ok($$ insert into administrators (profile_id) values ('00000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'a customer cannot make themselves an administrator');
select throws_ok($$ update profiles set phone_verified_at = now() where id = '00000000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'a customer cannot mark their own phone as verified');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is(current_app_role(), 'customer', 'role in user metadata is ignored (B is still a customer)');
select is((select count(*)::int from bookings), 0, 'customer B cannot see customer A''s booking');

-- ---------------------------------------------------------------------------
-- Technician scope
-- ---------------------------------------------------------------------------
reset role;
update repair_jobs set technician_id = '00000000-0000-0000-0000-00000000aaaa' where reference = 'TGS-DEMO-0003';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from repair_jobs), 1, 'technician sees only assigned jobs');
select throws_ok($$ update repair_jobs set technician_id = null where reference = 'TGS-DEMO-0003' $$,
  '42501', null, 'technician cannot reassign a job');
select lives_ok($$ update repair_jobs set status = 'diagnosis_completed' where reference = 'TGS-DEMO-0003' $$,
  'technician can progress an assigned job');

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select ok((select count(*) from bookings) >= 4, 'admin sees all bookings');
select ok((select count(*) from audit_logs where table_name = 'repair_jobs') > 0, 'admin can read the audit log');

select * from finish();
rollback;
