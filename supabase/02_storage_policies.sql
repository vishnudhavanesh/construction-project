-- ============================================================================
-- Sugam Construction Portal - Supabase Storage Bucket & Policies
-- ============================================================================
-- Run this script SECOND (after 01_schema_and_rls.sql) in Supabase SQL Editor.
-- It creates a PRIVATE storage bucket named 'construction-photos' and secures
-- it so:
--   - Only Admins can upload, update, or delete photos.
--   - Clients can ONLY view/sign photos inside their own assigned property folder
--     (<property_id>/<filename>).
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'construction-photos',
  'construction-photos',
  false,
  5242880, -- 5 MB limit per image
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Helper that safely checks if the first path segment (<property_id>/...)
-- belongs to a property assigned to the current user (or if user is admin).
create or replace function public.can_access_storage_photo(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  first_folder text;
  prop_id uuid;
begin
  if public.is_admin() then
    return true;
  end if;

  first_folder := split_part(object_name, '/', 1);
  if first_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  prop_id := first_folder::uuid;
  return public.owns_property(prop_id);
end;
$$;

grant execute on function public.can_access_storage_photo(text) to authenticated;

-- Storage RLS Policies on storage.objects
drop policy if exists "Authorized users can view construction photos" on storage.objects;
create policy "Authorized users can view construction photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'construction-photos'
    and public.can_access_storage_photo(name)
  );

drop policy if exists "Admins can upload construction photos" on storage.objects;
create policy "Admins can upload construction photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'construction-photos'
    and public.is_admin()
  );

drop policy if exists "Admins can update construction photos" on storage.objects;
create policy "Admins can update construction photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'construction-photos'
    and public.is_admin()
  )
  with check (
    bucket_id = 'construction-photos'
    and public.is_admin()
  );

drop policy if exists "Admins can delete construction photos" on storage.objects;
create policy "Admins can delete construction photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'construction-photos'
    and public.is_admin()
  );
