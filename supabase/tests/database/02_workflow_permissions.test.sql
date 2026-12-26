-- pgTAP: permission boundaries of workflow functions (0008/0009).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('10000000-0000-0000-0000-0000000000a1', 'owner2@test.local', '{"full_name":"Owner"}', 'authenticated', 'authenticated'),
  ('10000000-0000-0000-0000-0000000000b1', 'cust2@test.local', '{"full_name":"Cust"}', 'authenticated', 'authenticated'),
  ('10000000-0000-0000-0000-0000000000c1', 'other2@test.local', '{"full_name":"Other"}', 'authenticated', 'authenticated'),
  ('10000000-0000-0000-0000-0000000000d1', 'tech2@test.local', '{"full_name":"Tech"}', 'authenticated', 'authenticated');
insert into administrators (profile_id, is_owner) values ('10000000-0000-0000-0000-0000000000a1', true);
insert into technicians (id, profile_id, display_name) values ('10000000-0000-0000-0000-00000000aaaa', '10000000-0000-0000-0000-0000000000d1', 'Tech');

-- A guest booking for the customer, converted to a job with a sent quotation.
set local role service_role;
create temporary table t as select create_booking(jsonb_build_object(
  'idempotency_key', gen_random_uuid(), 'full_name', 'Cust', 'phone', '9811122233',
  'model_id', (select id from phone_models where slug = 'iphone-12'),
  'issue_description', 'Workflow test', 'preferred_date', ((now() at time zone 'Asia/Kolkata')::date + 1)::text,
  'preferred_slot', 'slot-1'), null) as r;
grant select on t to authenticated;
reset role;

-- link_guest_booking requires the matching phone (service role only).
set local role service_role;
select is((link_guest_booking('10000000-0000-0000-0000-0000000000b1', (select r ->> 'reference' from t), '9000000000')) ->> 'code', 'NOT_FOUND',
  'linking a guest booking with the wrong phone fails');
select is((link_guest_booking('10000000-0000-0000-0000-0000000000b1', (select r ->> 'reference' from t), '98111 22233')) ->> 'ok', 'true',
  'linking with reference + matching phone succeeds');
reset role;
select throws_ok($$ set local role authenticated; select link_guest_booking('10000000-0000-0000-0000-0000000000c1', 'X', 'Y') $$, '42501', null,
  'clients cannot call link_guest_booking directly');
reset role;

-- Owner converts and quotes.
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
create temporary table j as select convert_booking_to_job((select (r ->> 'booking_id')::uuid from t), '10000000-0000-0000-0000-00000000aaaa') as id;
insert into quotations (number, repair_job_id, status, valid_until)
  values (next_document_number('quotation'), (select id from j), 'sent', (now() at time zone 'Asia/Kolkata')::date + 7);
select throws_ok(format('insert into quotation_items (quotation_id, description, unit_price_paise) values (%L, %L, 150000)',
  (select id from quotations where repair_job_id = (select id from j)), 'Battery'), '42501', null,
  'items cannot be added once a quotation is sent (only drafts are editable)');
reset role;
update quotations set status = 'draft' where repair_job_id = (select id from j);
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into quotation_items (quotation_id, description, unit_price_paise)
  select id, 'Battery', 150000 from quotations where repair_job_id = (select id from j);
update quotations set status = 'sent' where repair_job_id = (select id from j);
select is((select total_paise from quotations where repair_job_id = (select id from j)), 150000::bigint, 'quotation totals are recalculated by trigger');
select matches((select number from quotations where repair_job_id = (select id from j)), '^QT-\d{4}-\d{5}$', 'quotation numbers are sequential and formatted');

-- Another customer cannot respond to it.
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok(format('select respond_to_quotation(%L, true)', (select id from quotations where repair_job_id = (select id from j))), 'P0002', null,
  'a different customer cannot approve the quotation');
select throws_ok($$ select dashboard_stats() $$, '42501', null, 'customers cannot read dashboard stats');
select throws_ok($$ select report_data(30) $$, '42501', null, 'customers cannot read reports');
select throws_ok(format('select issue_warranty(%L, 90, %L, %L)', (select id from j), 'x cover', 'terms terms terms'), '42501', null,
  'customers cannot issue warranties');

-- The owning customer can.
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is(respond_to_quotation((select id from quotations where repair_job_id = (select id from j)), true), 'approved'::quotation_status,
  'the owning customer can approve their quotation');

-- Technician cannot change payment status or reassign.
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select throws_ok(format('update repair_jobs set payment_status = %L where id = %L', 'paid', (select id from j)), '42501', null,
  'technicians cannot mark a job as paid');

-- Owner: warranty requires a completed repair.
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok(format('select issue_warranty(%L, 90, %L, %L)', (select id from j), 'Battery', 'Covers defects in the battery.'), '22023', null,
  'warranty cannot be issued before the repair is completed');
update repair_jobs set status = 'ready_for_pickup' where id = (select id from j);
create temporary table w as select issue_warranty((select id from j), 90, 'Battery', 'Covers defects in the battery.') as id;
select matches((select reference from warranties where id = (select id from w)), '^WR-\d{4}-\d{5}$',
  'warranty issued after completion with a formatted reference');

select * from finish();
rollback;
