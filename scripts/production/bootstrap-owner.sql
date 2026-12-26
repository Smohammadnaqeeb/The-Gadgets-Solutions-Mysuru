-- =============================================================================
-- PRODUCTION first-owner bootstrap. Run in the Supabase Dashboard → SQL Editor
-- of the PRODUCTION project. Never put this in supabase/migrations.
--
-- Why the SQL Editor: the first owner cannot be created from the app, because
-- RLS (administrators_owner_write) only lets an existing owner write that table.
-- The SQL Editor runs as a privileged role inside Supabase, so no service-role
-- key has to be copied to a laptop, a shell history or a file.
--
-- Before running: replace every s.md.naqeeb@gmail.com below with the account email
-- (Find & Replace; it appears once in each STEP). Run each STEP on its own,
-- in order, and read the output before going on.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- STEP 1: READ-ONLY CHECK. Changes nothing.
-- Expected: schema_ready = true, exactly one row for the account,
-- email_confirmed = true, has_profile = true. active_owners is normally 0.
-- -----------------------------------------------------------------------------
with target as (select lower('s.md.naqeeb@gmail.com') as email)
select
  to_regclass('public.administrators') is not null       as schema_ready,
  u.id                                                    as user_id,
  u.email,
  u.email_confirmed_at is not null                        as email_confirmed,
  u.deleted_at is not null                                as deleted,
  u.created_at,
  u.last_sign_in_at,
  exists (select 1 from public.profiles p where p.id = u.id)            as has_profile,
  (select a.is_owner  from public.administrators a where a.profile_id = u.id) as is_owner_now,
  (select a.is_active from public.administrators a where a.profile_id = u.id) as is_active_now,
  (select count(*) from public.administrators a where a.is_owner and a.is_active) as active_owners
from target t
left join auth.users u on lower(u.email) = t.email;
-- If user_id is NULL: the account does not exist in THIS project. Register on
-- the live site first (and check you opened the right project).


-- -----------------------------------------------------------------------------
-- STEP 2: GRANT OWNER. One transaction: it either fully succeeds or changes
-- nothing. Refuses unless the account exists exactly once, is confirmed, not
-- deleted, and no OTHER active owner exists (bootstrap only).
-- Only ever writes one profiles row (if missing) and one administrators row.
-- -----------------------------------------------------------------------------
do $$
declare
  v_email     constant text := lower('s.md.naqeeb@gmail.com');
  v_matches   int;
  v_uid       uuid;
  v_auth_mail text;
  v_confirmed timestamptz;
  v_deleted   timestamptz;
begin
  if to_regclass('public.administrators') is null then
    raise exception 'Schema missing: apply the migrations to this project first (supabase db push).';
  end if;

  select count(*) into v_matches from auth.users where lower(email) = v_email;
  if v_matches = 0 then
    raise exception 'No account with email % in this project. Register on the live site first.', v_email;
  elsif v_matches > 1 then
    raise exception 'More than one account matches %. Resolve that manually.', v_email;
  end if;

  select id, email, email_confirmed_at, deleted_at
    into v_uid, v_auth_mail, v_confirmed, v_deleted
    from auth.users where lower(email) = v_email;

  if v_deleted is not null then
    raise exception 'Account % is deleted.', v_email;
  end if;
  if v_confirmed is null then
    raise exception 'Account % has not confirmed its email yet. Click the confirmation link first.', v_email;
  end if;

  if exists (
    select 1 from public.administrators
     where is_owner and is_active and profile_id <> v_uid
  ) then
    raise exception 'An active owner already exists. This bootstrap only creates the FIRST owner; aborting.';
  end if;

  -- The signup trigger normally creates the profile. It is missing only if the
  -- account was registered before the migrations were applied.
  insert into public.profiles (id, email)
  values (v_uid, v_auth_mail)
  on conflict (id) do nothing;

  insert into public.administrators (profile_id, is_owner, is_active)
  values (v_uid, true, true)
  on conflict (profile_id) do update set is_owner = true, is_active = true;

  raise notice 'Owner granted to % (user id %).', v_auth_mail, v_uid;
end;
$$;


-- -----------------------------------------------------------------------------
-- STEP 3: VERIFY with the app's own authorization functions. Impersonates the
-- account inside a transaction that is ROLLED BACK, so it changes nothing.
-- Expected: app_role = 'admin', is_admin = true, is_owner = true.
-- (src/lib/auth/session.ts calls current_app_role(); /admin requires 'admin';
-- owner-only actions call is_owner().)
-- -----------------------------------------------------------------------------
begin;
select set_config(
  'request.jwt.claims',
  (select json_build_object('sub', id::text, 'role', 'authenticated')::text
     from auth.users where lower(email) = lower('s.md.naqeeb@gmail.com')),
  true
);
set local role authenticated;
select public.current_app_role() as app_role,
       public.is_admin()         as is_admin,
       public.is_owner()         as is_owner;
rollback;
