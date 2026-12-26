-- pgTAP: migration 0014 (profile backfill, trigger functions not callable as RPC).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

-- An account whose profile is missing, as happens when it registered before
-- the schema was applied (the production admin account was in this state).
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('40000000-0000-0000-0000-0000000000a1', 'orphan4@test.local', now(), '{"full_name":"Orphan"}', 'authenticated', 'authenticated');
delete from profiles where id = '40000000-0000-0000-0000-0000000000a1';
select is((select count(*)::int from profiles where id = '40000000-0000-0000-0000-0000000000a1'), 0, 'precondition: profile missing');

-- Re-run the backfill statement exactly as the migration does.
insert into public.profiles (id, full_name, phone, email)
select u.id, left(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 120),
       public.normalize_phone(coalesce(u.phone, u.raw_user_meta_data ->> 'phone')), u.email
  from auth.users u
 where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

select results_eq(
  $$select full_name, email::text from profiles where id = '40000000-0000-0000-0000-0000000000a1'$$,
  $$values ('Orphan'::text, 'orphan4@test.local'::text)$$,
  'backfill recreates the missing profile from auth.users');

select is(
  (select count(*)::int from auth.users u where not exists (select 1 from profiles p where p.id = u.id)),
  0, 'every auth user has a profile after the backfill');

select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
       and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))),
  'no public trigger function is executable by anon or authenticated');

select ok(has_function_privilege('authenticated', 'public.is_admin()', 'EXECUTE'), 'role helpers used by RLS stay executable');

-- Triggers still fire for an API caller after the revoke.
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
update profiles set full_name = 'Renamed', updated_at = '2000-01-01' where id = '40000000-0000-0000-0000-0000000000a1';
select isnt((select updated_at from profiles where id = '40000000-0000-0000-0000-0000000000a1'), '2000-01-01'::timestamptz,
  'set_updated_at trigger still fires for authenticated users');
select throws_ok($$update profiles set email = 'x@test.local' where id = '40000000-0000-0000-0000-0000000000a1'$$, '42501', null,
  'protect_profile_columns trigger still fires for authenticated users');

select * from finish();
rollback;
