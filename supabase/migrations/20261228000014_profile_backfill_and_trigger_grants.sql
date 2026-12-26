-- =============================================================================
-- 0014 Repair accounts created before the schema existed, and stop exposing
-- trigger functions as RPC endpoints.
--
-- 1. Profile backfill. public.handle_new_user() creates a profile for every new
--    auth user, but an account registered BEFORE the migrations were applied
--    (or before a schema re-apply) has none. Without a profile the account
--    cannot be granted a staff role (administrators.profile_id references
--    profiles) and its customer records cannot be linked. Idempotent: inserts
--    only the missing rows, never changes an existing profile.
--
-- 2. Trigger functions are not meant to be called over /rest/v1/rpc. PostgreSQL
--    already refuses a direct call, but EXECUTE was still granted to anon and
--    authenticated (Supabase advisor: *_security_definer_function_executable).
--    EXECUTE on a trigger function is checked only at CREATE TRIGGER, so
--    revoking it does not affect triggers firing.
-- =============================================================================

insert into public.profiles (id, full_name, phone, email)
select
  u.id,
  left(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 120),
  public.normalize_phone(coalesce(u.phone, u.raw_user_meta_data ->> 'phone')),
  u.email
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
  end loop;
end;
$$;
