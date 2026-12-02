-- ============================================================================
-- Sugam Construction Portal - Database Schema, Triggers & Row Level Security
-- ============================================================================
-- Run this script FIRST in your Supabase Dashboard -> SQL Editor -> New Query.
-- It creates:
--   1. Tables: profiles, clients, properties, construction_updates, progress_photos
--   2. Helpful indexes & automatic updated_at triggers
--   3. Auth user signup trigger (creates profile & links pre-added client record)
--   4. Row Level Security (RLS) policies enforcing strict Admin vs Client access
--   5. Safe admin promotion function (only runnable in Supabase SQL Editor)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text,
  company_name text default 'Sugam Construction',
  role text not null default 'client' check (role in ('admin', 'client')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text,
  address text,
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  title text not null,
  property_code text unique,
  property_type text not null default 'Residential House',
  address text not null,
  city text,
  area_sqft numeric(10, 2),
  bedrooms integer,
  bathrooms integer,
  floors integer default 1,
  budget numeric(14, 2),
  start_date date,
  expected_completion_date date,
  current_stage text not null default 'Site Preparation',
  overall_progress integer not null default 0 check (overall_progress >= 0 and overall_progress <= 100),
  status text not null default 'planning' check (status in ('planning', 'in_progress', 'on_hold', 'completed')),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.construction_updates (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  stage_name text not null,
  title text not null,
  description text,
  progress_percentage integer not null default 0 check (progress_percentage >= 0 and progress_percentage <= 100),
  status text not null default 'in_progress' check (status in ('pending', 'in_progress', 'completed', 'delayed')),
  update_date date not null default current_date,
  inspector_notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  update_id uuid references public.construction_updates(id) on delete set null,
  storage_path text not null,
  caption text,
  stage_name text,
  taken_at date default current_date,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Indexes for common queries
create index if not exists idx_clients_user_id on public.clients(user_id);
create index if not exists idx_clients_email_lower on public.clients(lower(email));
create index if not exists idx_properties_client_id on public.properties(client_id);
create index if not exists idx_updates_property_id on public.construction_updates(property_id);
create index if not exists idx_updates_date on public.construction_updates(update_date desc);
create index if not exists idx_photos_property_id on public.progress_photos(property_id);
create index if not exists idx_photos_update_id on public.progress_photos(update_id);

-- ----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS & TRIGGERS
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_clients_updated_at on public.clients;
create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

drop trigger if exists trg_properties_updated_at on public.properties;
create trigger trg_properties_updated_at
  before update on public.properties
  for each row execute function public.set_updated_at();

drop trigger if exists trg_updates_updated_at on public.construction_updates;
create trigger trg_updates_updated_at
  before update on public.construction_updates
  for each row execute function public.set_updated_at();

-- Security helper: checks if the current authenticated user is an admin.
-- Uses SECURITY DEFINER to avoid infinite RLS recursion on profiles.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Security helper: checks if the current user is the client assigned to a property.
create or replace function public.owns_property(p_property_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.properties p
    join public.clients c on c.id = p.client_id
    where p.id = p_property_id
      and c.user_id = auth.uid()
  );
$$;

-- Prevent non-admin users from escalating their own role in profiles
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    -- Allow privileged SQL Editor / postgres sessions where auth.uid() is null
    if auth.uid() is not null then
      raise exception 'Only administrators can change user roles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- Automatically create a profile & link matching client record when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  extracted_name text;
  extracted_phone text;
begin
  extracted_name := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));
  extracted_phone := nullif(trim(new.raw_user_meta_data->>'phone'), '');

  insert into public.profiles (id, full_name, email, phone, role)
  values (new.id, extracted_name, new.email, extracted_phone, 'client')
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;

  -- If the admin already added this client by email, link their auth user_id automatically
  update public.clients
  set user_id = new.id,
      updated_at = now()
  where lower(email) = lower(new.email)
    and user_id is null;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Safe helper for promoting a user to admin (run ONLY from Supabase SQL Editor)
create or replace function public.promote_to_admin(target_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set role = 'admin',
      updated_at = now()
  where lower(email) = lower(trim(target_email));

  if not found then
    raise exception 'No profile found for email: %', target_email;
  end if;
end;
$$;

revoke all on function public.promote_to_admin(text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.properties enable row level security;
alter table public.construction_updates enable row level security;
alter table public.progress_photos enable row level security;

-- PROFILES policies
drop policy if exists "Users view own profile or admin views all" on public.profiles;
create policy "Users view own profile or admin views all"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Users insert own client profile" on public.profiles;
create policy "Users insert own client profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'client');

drop policy if exists "Users update own profile or admin updates all" on public.profiles;
create policy "Users update own profile or admin updates all"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- CLIENTS policies
drop policy if exists "Admins manage all clients" on public.clients;
create policy "Admins manage all clients"
  on public.clients for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients can view their own client record" on public.clients;
create policy "Clients can view their own client record"
  on public.clients for select
  to authenticated
  using (user_id = auth.uid());

-- PROPERTIES policies
drop policy if exists "Admins manage all properties" on public.properties;
create policy "Admins manage all properties"
  on public.properties for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view only their assigned properties" on public.properties;
create policy "Clients view only their assigned properties"
  on public.properties for select
  to authenticated
  using (
    exists (
      select 1
      from public.clients c
      where c.id = properties.client_id
        and c.user_id = auth.uid()
    )
  );

-- CONSTRUCTION UPDATES policies
drop policy if exists "Admins manage all construction updates" on public.construction_updates;
create policy "Admins manage all construction updates"
  on public.construction_updates for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view updates for their assigned property" on public.construction_updates;
create policy "Clients view updates for their assigned property"
  on public.construction_updates for select
  to authenticated
  using (public.owns_property(property_id));

-- PROGRESS PHOTOS policies
drop policy if exists "Admins manage all progress photos" on public.progress_photos;
create policy "Admins manage all progress photos"
  on public.progress_photos for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view photos for their assigned property" on public.progress_photos;
create policy "Clients view photos for their assigned property"
  on public.progress_photos for select
  to authenticated
  using (public.owns_property(property_id));

-- ----------------------------------------------------------------------------
-- 4. REQUIRED TABLE & FUNCTION GRANTS (RLS STILL ENFORCED ON EVERY ROW)
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.clients to authenticated;
grant select, insert, update, delete on public.properties to authenticated;
grant select, insert, update, delete on public.construction_updates to authenticated;
grant select, insert, update, delete on public.progress_photos to authenticated;

grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_property(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. SAFE NON-DESTRUCTIVE BACKFILL FOR EXISTING AUTH USERS
-- ----------------------------------------------------------------------------
-- Creates missing 'client' profiles for users who signed up before this script
-- was executed, and links matching pre-created client records by email.
insert into public.profiles (id, full_name, email, phone, role)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),
  u.email,
  nullif(trim(u.raw_user_meta_data->>'phone'), ''),
  'client'
from auth.users u
where not exists (
  select 1 from public.profiles p where p.id = u.id
)
on conflict (id) do nothing;

update public.clients c
set user_id = u.id,
    updated_at = now()
from auth.users u
where lower(c.email) = lower(u.email)
  and c.user_id is null;
