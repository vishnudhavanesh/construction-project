-- ============================================================================
-- Sugam Construction Portal - Portal Upgrade Migration
-- Features:
--   1. In-App Client Notifications (notifications)
--   2. Client Feedback & Conversation History (feedback, feedback_replies)
--   3. Before & After Construction Gallery (photo_comparisons)
--   4. Private Storage Upload Policy for Client Feedback Attachments
-- ============================================================================
-- Safe & non-destructive: preserves all existing tables, data, and RLS.
-- Run in Supabase Dashboard -> SQL Editor -> New Query.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. HELPER FUNCTION FOR CLIENT OWNERSHIP
-- ----------------------------------------------------------------------------

create or replace function public.is_my_client(p_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clients c
    where c.id = p_client_id
      and c.user_id = auth.uid()
  );
$$;

grant execute on function public.is_my_client(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 1. NOTIFICATIONS TABLE & RLS
-- ----------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  update_id uuid references public.construction_updates(id) on delete set null,
  type text not null default 'activity' check (
    type in ('activity', 'progress', 'photo', 'stage_completed', 'announcement', 'feedback_reply')
  ),
  title text not null,
  message text not null,
  link_path text default '/client',
  dedup_key text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_client_created
  on public.notifications(client_id, created_at desc);
create index if not exists idx_notifications_unread
  on public.notifications(client_id, is_read) where is_read = false;
create unique index if not exists idx_notifications_dedup_key
  on public.notifications(dedup_key) where dedup_key is not null;

-- Prevent clients from modifying anything other than is_read / read_at on notifications
create or replace function public.protect_notification_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and auth.uid() is not null then
    if new.client_id is distinct from old.client_id
      or new.property_id is distinct from old.property_id
      or new.update_id is distinct from old.update_id
      or new.type is distinct from old.type
      or new.title is distinct from old.title
      or new.message is distinct from old.message
      or new.link_path is distinct from old.link_path
      or new.dedup_key is distinct from old.dedup_key then
      raise exception 'Clients can only mark notifications as read.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_notification_fields on public.notifications;
create trigger trg_protect_notification_fields
  before update on public.notifications
  for each row execute function public.protect_notification_fields();

alter table public.notifications enable row level security;

drop policy if exists "Admins manage all notifications" on public.notifications;
create policy "Admins manage all notifications"
  on public.notifications for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view own notifications" on public.notifications;
create policy "Clients view own notifications"
  on public.notifications for select
  to authenticated
  using (public.is_my_client(client_id));

drop policy if exists "Clients mark own notifications read" on public.notifications;
create policy "Clients mark own notifications read"
  on public.notifications for update
  to authenticated
  using (public.is_my_client(client_id))
  with check (public.is_my_client(client_id));

grant select, insert, update, delete on public.notifications to authenticated;

-- Enable Supabase Realtime on notifications if publication exists
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ----------------------------------------------------------------------------
-- 2. FEEDBACK & CONVERSATION REPLIES TABLES & RLS
-- ----------------------------------------------------------------------------

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  subject text not null,
  category text not null check (category in ('Feedback', 'Question', 'Suggestion', 'Complaint')),
  description text not null,
  status text not null default 'Pending' check (
    status in ('Pending', 'In Review', 'Responded', 'Resolved')
  ),
  attachment_path text,
  admin_last_read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.feedback_replies (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('admin', 'client')),
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_client_id on public.feedback(client_id, created_at desc);
create index if not exists idx_feedback_property_id on public.feedback(property_id, created_at desc);
create index if not exists idx_feedback_status on public.feedback(status);
create index if not exists idx_feedback_replies_feedback on public.feedback_replies(feedback_id, created_at asc);

drop trigger if exists trg_feedback_updated_at on public.feedback;
create trigger trg_feedback_updated_at
  before update on public.feedback
  for each row execute function public.set_updated_at();

alter table public.feedback enable row level security;
alter table public.feedback_replies enable row level security;

drop policy if exists "Admins manage all feedback" on public.feedback;
create policy "Admins manage all feedback"
  on public.feedback for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view own feedback" on public.feedback;
create policy "Clients view own feedback"
  on public.feedback for select
  to authenticated
  using (public.is_my_client(client_id) and public.owns_property(property_id));

drop policy if exists "Clients submit feedback for own property" on public.feedback;
create policy "Clients submit feedback for own property"
  on public.feedback for insert
  to authenticated
  with check (
    public.is_my_client(client_id)
    and public.owns_property(property_id)
    and status = 'Pending'
  );

drop policy if exists "Admins manage all feedback replies" on public.feedback_replies;
create policy "Admins manage all feedback replies"
  on public.feedback_replies for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view replies on own feedback" on public.feedback_replies;
create policy "Clients view replies on own feedback"
  on public.feedback_replies for select
  to authenticated
  using (
    exists (
      select 1
      from public.feedback f
      where f.id = feedback_id
        and public.is_my_client(f.client_id)
    )
  );

drop policy if exists "Clients reply to own feedback" on public.feedback_replies;
create policy "Clients reply to own feedback"
  on public.feedback_replies for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and sender_role = 'client'
    and exists (
      select 1
      from public.feedback f
      where f.id = feedback_id
        and public.is_my_client(f.client_id)
    )
  );

grant select, insert, update, delete on public.feedback to authenticated;
grant select, insert, update, delete on public.feedback_replies to authenticated;

-- Allow clients to upload private feedback attachments ONLY under `<own_property_id>/feedback/...`
create or replace function public.can_upload_feedback_photo(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  first_folder text;
  second_folder text;
  prop_id uuid;
begin
  if public.is_admin() then
    return true;
  end if;

  first_folder := split_part(object_name, '/', 1);
  second_folder := split_part(object_name, '/', 2);

  if second_folder <> 'feedback' then
    return false;
  end if;

  if first_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  prop_id := first_folder::uuid;
  return public.owns_property(prop_id);
end;
$$;

grant execute on function public.can_upload_feedback_photo(text) to authenticated;

drop policy if exists "Clients can upload feedback photos for own property" on storage.objects;
create policy "Clients can upload feedback photos for own property"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'construction-photos'
    and public.can_upload_feedback_photo(name)
  );

-- ----------------------------------------------------------------------------
-- 3. BEFORE & AFTER PHOTO COMPARISONS TABLE & RLS
-- ----------------------------------------------------------------------------

create table if not exists public.photo_comparisons (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  title text not null,
  description text,
  stage_name text not null,
  before_photo_id uuid not null references public.progress_photos(id) on delete cascade,
  after_photo_id uuid not null references public.progress_photos(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_distinct_comparison_photos check (before_photo_id <> after_photo_id)
);

create index if not exists idx_photo_comparisons_property
  on public.photo_comparisons(property_id, created_at desc);

drop trigger if exists trg_photo_comparisons_updated_at on public.photo_comparisons;
create trigger trg_photo_comparisons_updated_at
  before update on public.photo_comparisons
  for each row execute function public.set_updated_at();

-- Enforce that both selected photos belong to the comparison's property
create or replace function public.validate_photo_comparison_property()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  before_prop uuid;
  after_prop uuid;
begin
  select property_id into before_prop from public.progress_photos where id = new.before_photo_id;
  select property_id into after_prop from public.progress_photos where id = new.after_photo_id;

  if before_prop is null or after_prop is null then
    raise exception 'Selected comparison photos do not exist.';
  end if;

  if before_prop <> new.property_id or after_prop <> new.property_id then
    raise exception 'Both before and after photos must belong to the selected property.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_photo_comparison_property on public.photo_comparisons;
create trigger trg_validate_photo_comparison_property
  before insert or update on public.photo_comparisons
  for each row execute function public.validate_photo_comparison_property();

alter table public.photo_comparisons enable row level security;

drop policy if exists "Admins manage all photo comparisons" on public.photo_comparisons;
create policy "Admins manage all photo comparisons"
  on public.photo_comparisons for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Clients view comparisons for own property" on public.photo_comparisons;
create policy "Clients view comparisons for own property"
  on public.photo_comparisons for select
  to authenticated
  using (public.owns_property(property_id));

grant select, insert, update, delete on public.photo_comparisons to authenticated;
