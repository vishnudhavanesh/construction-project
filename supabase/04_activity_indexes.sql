-- ============================================================================
-- Sugam Construction Portal - Activity Date Filter Performance Index
-- ============================================================================
-- Safe, non-destructive migration for "Last 7 Days Construction Activity".
-- Existing tables (construction_updates, progress_photos) and RLS policies
-- already support daily work activities, remarks, and linked photos.
-- ============================================================================

create index if not exists idx_updates_property_update_date
  on public.construction_updates(property_id, update_date desc, created_at desc);
