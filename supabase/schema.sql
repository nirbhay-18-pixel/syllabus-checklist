-- =============================================================================
-- Syllabus Checklist — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Fresh installation script: Dashboard -> SQL Editor -> New query
-- For existing installations, apply supabase/migrations/20261219_harden_rls_and_grants.sql
-- =============================================================================

-- 1. User profiles table (synced automatically on signup)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Least-privilege table grants: no anonymous/public access; authenticated cannot DELETE profiles
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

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

-- 2. Per-user syllabus progress snapshot (matches OrbitStorageState JSON shape)
create table if not exists public.user_tracker_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_tracker_state enable row level security;

-- Least-privilege table grants: no anonymous/public access; authenticated gets CRUD scoped by RLS
revoke all on table public.user_tracker_state from public, anon, authenticated;
grant select, insert, update, delete on table public.user_tracker_state to authenticated;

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

-- 3. Keep updated_at current automatically (fixed search_path for safety)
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

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_tracker_state_updated_at on public.user_tracker_state;
create trigger trg_user_tracker_state_updated_at
  before update on public.user_tracker_state
  for each row execute function public.set_updated_at();

-- 4. Automatically create a profile row when a new Auth user signs up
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

-- Restrict direct invocation; only the auth.users trigger owner needs to run this function.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
