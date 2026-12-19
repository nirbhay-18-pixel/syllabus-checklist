-- =============================================================================
-- Migration: 20261219_harden_rls_and_grants.sql
-- Purpose:   Safely align existing Supabase installations with hardened RLS
--            policies (targeting `authenticated` only), minimal table grants,
--            and locked-down trigger function permissions.
-- Safety:    Non-destructive. Does NOT drop tables, truncate data, or delete rows.
-- =============================================================================

begin;

-- Ensure RLS remains enabled on both tables
alter table if exists public.profiles enable row level security;
alter table if exists public.user_tracker_state enable row level security;

-- Lock down table-level grants: remove public/anon access; keep only required ops
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

revoke all on table public.user_tracker_state from public, anon, authenticated;
grant select, insert, update, delete on table public.user_tracker_state to authenticated;

-- Recreate `profiles` policies explicitly targeting `authenticated`
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Recreate `user_tracker_state` policies explicitly targeting `authenticated`
drop policy if exists "Users can view own tracker state" on public.user_tracker_state;
create policy "Users can view own tracker state"
  on public.user_tracker_state for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own tracker state" on public.user_tracker_state;
create policy "Users can insert own tracker state"
  on public.user_tracker_state for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own tracker state" on public.user_tracker_state;
create policy "Users can update own tracker state"
  on public.user_tracker_state for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own tracker state" on public.user_tracker_state;
create policy "Users can delete own tracker state"
  on public.user_tracker_state for delete
  to authenticated
  using (auth.uid() = user_id);

-- Harden trigger function search_path and sanitize display_name length
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80), ''),
      nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 80), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do update
  set email = excluded.email,
      display_name = coalesce(nullif(excluded.display_name, ''), public.profiles.display_name);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

commit;
