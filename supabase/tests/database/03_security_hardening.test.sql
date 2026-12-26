-- pgTAP: regression tests for the pre-launch audit findings (migration 0011)
-- and cross-customer isolation of every customer-facing table.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(28);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('30000000-0000-0000-0000-0000000000a1', 'owner3@test.local', now(), '{"full_name":"Owner"}', 'authenticated', 'authenticated'),
  ('30000000-0000-0000-0000-0000000000a2', 'admin3@test.local', now(), '{"full_name":"Admin"}', 'authenticated', 'authenticated'),
  ('30000000-0000-0000-0000-0000000000b1', 'alice3@test.local', now(), '{"full_name":"Alice"}', 'authenticated', 'authenticated'),
  ('30000000-0000-0000-0000-0000000000c1', 'bob3@test.local', now(), '{"full_name":"Bob"}', 'authenticated', 'authenticated'),
  ('30000000-0000-0000-0000-0000000000d1', 'tech3@test.local', now(), '{"full_name":"Tech"}', 'authenticated', 'authenticated'),
  ('30000000-0000-0000-0000-0000000000e1', 'unconfirmed3@test.local', null, '{}', 'authenticated', 'authenticated');
insert into administrators (profile_id, is_owner) values
  ('30000000-0000-0000-0000-0000000000a1', true),
  ('30000000-0000-0000-0000-0000000000a2', false);
insert into technicians (id, profile_id, display_name) values ('30000000-0000-0000-0000-00000000dddd', '30000000-0000-0000-0000-0000000000d1', 'Tech');

-- Alice: a full set of records (job, sent quotation, issued invoice, warranty).
insert into customers (id, profile_id, full_name, phone) values ('30000000-0000-0000-0000-00000000aaaa', '30000000-0000-0000-0000-0000000000b1', 'Alice', '+919811100001');
insert into customers (id, profile_id, full_name, phone) values ('30000000-0000-0000-0000-00000000bbbb', '30000000-0000-0000-0000-0000000000c1', 'Bob', '+919811100002');
insert into repair_jobs (id, reference, customer_id, device_label, technician_id, status)
  values ('30000000-0000-0000-0000-0000000000f1', 'TGS-SEC3-AAAAAA', '30000000-0000-0000-0000-00000000aaaa', 'Alice phone', '30000000-0000-0000-0000-00000000dddd', 'ready_for_pickup');
insert into quotations (id, number, repair_job_id, status) values ('30000000-0000-0000-0000-0000000000f2', 'QT-SEC3-1', '30000000-0000-0000-0000-0000000000f1', 'draft');
insert into quotation_items (quotation_id, description, unit_price_paise) values ('30000000-0000-0000-0000-0000000000f2', 'Screen', 400000);
update quotations set status = 'sent' where id = '30000000-0000-0000-0000-0000000000f2';
insert into invoices (id, number, repair_job_id, customer_id, status, total_paise) values ('30000000-0000-0000-0000-0000000000f3', 'INV-SEC3-1', '30000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-00000000aaaa', 'issued', 400000);
insert into warranties (reference, repair_job_id, customer_id, coverage, terms, start_date, end_date)
  values ('WR-SEC3-1', '30000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-00000000aaaa', 'Screen', 'Terms', current_date, current_date + 90);
insert into payments (invoice_id, customer_id, amount_paise, method, status) values ('30000000-0000-0000-0000-0000000000f3', '30000000-0000-0000-0000-00000000aaaa', 100000, 'cash', 'captured');

select is((select total_paise from quotations where id = '30000000-0000-0000-0000-0000000000f2'), 400000::bigint, 'quotation total derived from items');

-- ---------------------------------------------------------------------------
-- Cross-customer isolation (Bob looks at Alice's data)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from repair_jobs where id = '30000000-0000-0000-0000-0000000000f1'), 0, 'Bob cannot see Alice''s repair');
select is((select count(*)::int from quotations where id = '30000000-0000-0000-0000-0000000000f2'), 0, 'Bob cannot see Alice''s quotation');
select is((select count(*)::int from quotation_items where quotation_id = '30000000-0000-0000-0000-0000000000f2'), 0, 'Bob cannot see Alice''s quotation lines');
select is((select count(*)::int from invoices where id = '30000000-0000-0000-0000-0000000000f3'), 0, 'Bob cannot see Alice''s invoice');
select is((select count(*)::int from payments where invoice_id = '30000000-0000-0000-0000-0000000000f3'), 0, 'Bob cannot see Alice''s payments');
select is((select count(*)::int from warranties where reference = 'WR-SEC3-1'), 0, 'Bob cannot see Alice''s warranty');
select is((select count(*)::int from customers where id = '30000000-0000-0000-0000-00000000aaaa'), 0, 'Bob cannot see Alice''s customer record');
select is((select count(*)::int from profiles where id = '30000000-0000-0000-0000-0000000000b1'), 0, 'Bob cannot see Alice''s profile');
select is((select count(*)::int from repair_status_history where repair_job_id = '30000000-0000-0000-0000-0000000000f1'), 0, 'Bob cannot see Alice''s repair history');
update customers set full_name = 'hacked' where id = '30000000-0000-0000-0000-00000000aaaa';
select is((select full_name from customers where id = '30000000-0000-0000-0000-00000000bbbb'), 'Bob', 'Bob''s own row untouched');
select throws_ok($$ select respond_to_quotation('30000000-0000-0000-0000-0000000000f2', true) $$, 'P0002', null, 'Bob cannot approve Alice''s quotation');

-- H-1: profile email can't be changed through the API
select throws_ok($$ update profiles set email = 'future-tech@shop.example' where id = '30000000-0000-0000-0000-0000000000c1' $$, '42501', null,
  'a user cannot change their profile email (staff-grant hijack)');
select throws_ok($$ select find_confirmed_user('alice3@test.local') $$, '42501', null, 'non-admins cannot look up accounts by email');
-- L-1
select throws_ok($$ update customers set notes = 'x' where id = '30000000-0000-0000-0000-00000000bbbb' $$, '42501', null, 'customers cannot write internal notes');

-- ---------------------------------------------------------------------------
-- M-1 / M-2: technician limits
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select throws_ok($$ update quotations set status = 'approved', approval_channel = 'online' where id = '30000000-0000-0000-0000-0000000000f2' $$, '42501', null,
  'a technician cannot forge customer approval');
update quotations set total_paise = 1 where id = '30000000-0000-0000-0000-0000000000f2';
select is((select total_paise from quotations where id = '30000000-0000-0000-0000-0000000000f2'), 400000::bigint, 'a direct total edit is ignored (total recomputed from items)');
select throws_ok($$ update repair_status_history set status = 'delivered' where repair_job_id = '30000000-0000-0000-0000-0000000000f1' $$, '42501', null,
  'a technician cannot rewrite status history');
select lives_ok($$ update repair_status_history set customer_note = 'Polished' where repair_job_id = '30000000-0000-0000-0000-0000000000f1' $$,
  'a technician can still annotate history');

-- Alice (owner of the quotation) can still approve it through the trusted function.
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is(respond_to_quotation('30000000-0000-0000-0000-0000000000f2', true), 'approved'::quotation_status, 'the owner customer can approve');

-- ---------------------------------------------------------------------------
-- Admin lookups and purge
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is(find_confirmed_user('ALICE3@test.local'), '30000000-0000-0000-0000-0000000000b1'::uuid, 'admins find confirmed accounts (case-insensitive)');
select is(find_confirmed_user('unconfirmed3@test.local'), null, 'unconfirmed accounts are not returned');
select throws_ok($$ select purge_demo_data() $$, '42501', null, 'a non-owner admin cannot purge demo data');

-- A real price added by the business on a demo model must survive the purge.
reset role;
create temporary table real_price as
  select mrs.id as mrs_id, m.id as model_id from model_repair_services mrs
    join phone_models m on m.id = mrs.model_id
    join repair_services s on s.id = mrs.service_id
   where m.slug = 'narzo-70' and s.slug = 'charging-port-repair';
-- A real customer booking on a demo-seeded model that has no real prices.
create temporary table real_booking as
  select m.id as model_id from phone_models m where m.slug = 'redmi-13c';
insert into bookings (reference, customer_id, contact_name, contact_phone, model_id, issue_description, preferred_date, preferred_slot, idempotency_key)
  values ('TGS-SEC3-REAL01', '30000000-0000-0000-0000-00000000aaaa', 'Alice', '+919811100001', (select model_id from real_booking),
          'Real booking on a demo model', current_date + 1, 'slot-1', gen_random_uuid());
update model_repair_services set is_demo = false where id = (select mrs_id from real_price);
insert into service_prices (model_repair_service_id, price_paise, is_demo)
  select mrs_id, 77700, false from real_price
  on conflict (model_repair_service_id, repair_option_id) do update set price_paise = 77700, is_demo = false;

set local role authenticated;
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$ select purge_demo_data() $$, 'the owner can purge demo data');
reset role;
select is((select count(*)::int from service_prices where is_demo) + (select count(*)::int from bookings where is_demo), 0, 'no demo prices or bookings remain');
select is((select price_paise from service_prices where model_repair_service_id = (select mrs_id from real_price)), 77700::bigint, 'the real price survived');
select ok(exists (select 1 from phone_models where id = (select model_id from real_price)), 'the demo model carrying a real price was kept');
select is((select model_id from bookings where reference = 'TGS-SEC3-REAL01'), (select model_id from real_booking),
  'a real booking keeps its (demo-seeded) model after the purge');

select * from finish();
rollback;
