-- =============================================================================
-- RLS Verification Queries (NON-DESTRUCTIVE — always ends in ROLLBACK)
-- Run in Supabase Dashboard -> SQL Editor on a staging/dev database or safely
-- wrapped in BEGIN ... ROLLBACK so no test rows are persisted.
-- =============================================================================

-- 1. Inspect active policies on both tables (verify roles = {authenticated} only)
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles', 'user_tracker_state')
order by tablename, cmd, policyname;

-- 2. Verify RLS is enabled on both tables
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('profiles', 'user_tracker_state');

-- 3. Inspect table-level grants for anon, authenticated, and PUBLIC
select
  table_name,
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('profiles', 'user_tracker_state')
  and grantee in ('anon', 'authenticated', 'PUBLIC')
order by table_name, grantee, privilege_type;

-- 4. Inspect SECURITY DEFINER functions in public schema
select
  p.proname as function_name,
  p.prosecdef as security_definer,
  p.proconfig as config_settings
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname;

-- 5. Simulated two-user isolation test (replace UUIDs with 2 dedicated TEST users)
--    Always wrapped in ROLLBACK so nothing is written permanently.
/*
begin;

-- Impersonate Student A
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

-- Expect: Student A sees ONLY their own row(s)
select user_id from public.user_tracker_state;
select id from public.profiles;

-- Expect: ERROR (violates row-level security policy for insert)
insert into public.user_tracker_state (user_id, state)
values ('00000000-0000-0000-0000-00000000000b', '{}'::jsonb);

-- Expect: 0 rows updated when targeting Student B
update public.user_tracker_state
set state = '{"tampered":true}'::jsonb
where user_id = '00000000-0000-0000-0000-00000000000b';

-- Expect: 0 rows deleted when targeting Student B
delete from public.user_tracker_state
where user_id = '00000000-0000-0000-0000-00000000000b';

-- Impersonate anon
reset "request.jwt.claims";
set local role anon;

-- Expect: ERROR (permission denied for table user_tracker_state)
select count(*) from public.user_tracker_state;
select count(*) from public.profiles;

rollback;
*/
