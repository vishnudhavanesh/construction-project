-- ============================================================================
-- Sugam Construction Portal - Optional Demo Seed Data
-- ============================================================================
-- OPTIONAL: Run this after creating your admin account if you want sample
-- clients, properties, and timeline updates for demonstrating the portal.
-- ============================================================================

with inserted_clients as (
  insert into public.clients (full_name, email, phone, address, notes, status)
  values
    (
      'Aarav Sharma',
      'aarav.sharma@example.com',
      '+91 98765 43210',
      '42 Green Park Avenue, New Delhi',
      'Prefers weekly Friday site photo updates.',
      'active'
    ),
    (
      'Priya Nair',
      'priya.nair@example.com',
      '+91 98111 22334',
      '18 Lakeside Residency, Bengaluru',
      'Requested eco-friendly rainwater harvesting setup.',
      'active'
    )
  on conflict (email) do update
    set full_name = excluded.full_name
  returning id, email
),
c1 as (
  select id from inserted_clients where email = 'aarav.sharma@example.com'
),
c2 as (
  select id from inserted_clients where email = 'priya.nair@example.com'
),
inserted_props as (
  insert into public.properties (
    client_id,
    title,
    property_code,
    property_type,
    address,
    city,
    area_sqft,
    bedrooms,
    bathrooms,
    floors,
    budget,
    start_date,
    expected_completion_date,
    current_stage,
    overall_progress,
    status,
    description
  )
  values
    (
      (select id from c1),
      'Plot 14 - Villa Horizon',
      'SGM-2026-014',
      'Villa',
      'Plot 14, Palm Meadows Enclave',
      'Bengaluru',
      3200,
      4,
      4,
      2,
      14500000,
      '2026-02-01',
      '2026-12-15',
      'Plumbing & Electrical',
      65,
      'in_progress',
      'Modern 4BHK contemporary villa with landscaped courtyard and solar-ready roof.'
    ),
    (
      (select id from c2),
      'Oakwood Courtyard Home',
      'SGM-2026-021',
      'Residential House',
      'Plot 7, Oakwood Enclave, Sector 12',
      'Pune',
      2450,
      3,
      3,
      2,
      9800000,
      '2026-04-10',
      '2027-02-28',
      'Framing & Structure',
      40,
      'in_progress',
      '3BHK family residence featuring vaulted living area and rainwater harvesting.'
    )
  on conflict (property_code) do update
    set title = excluded.title
  returning id, property_code
),
p1 as (
  select id from inserted_props where property_code = 'SGM-2026-014'
)
insert into public.construction_updates (
  property_id,
  stage_name,
  title,
  description,
  progress_percentage,
  status,
  update_date,
  inspector_notes
)
values
  (
    (select id from p1),
    'Site Preparation',
    'Site Clearing & Soil Testing Approved',
    'Plot boundary marking, excavation layout, and geotechnical soil bearing tests passed.',
    15,
    'completed',
    '2026-02-15',
    'Soil compaction meets structural engineer specifications.'
  ),
  (
    (select id from p1),
    'Foundation',
    'RCC Footing & Plinth Beam Completed',
    'Reinforced concrete foundation poured, cured for 14 days, and waterproofing applied.',
    30,
    'completed',
    '2026-03-28',
    'Cube strength test passed at 28 days.'
  ),
  (
    (select id from p1),
    'Framing & Structure',
    'First & Second Floor Slab Casting Done',
    'Columns, beams, and main structural brick masonry completed across both floors.',
    50,
    'completed',
    '2026-06-12',
    'Leveling and structural alignment verified.'
  ),
  (
    (select id from p1),
    'Plumbing & Electrical',
    'Concealed Conduit & Piping Rough-In',
    'Electrical PVC conduits and UPVC plumbing lines are being pressure-tested before plastering.',
    65,
    'in_progress',
    '2026-08-20',
    'Pressure test scheduled for all bathroom lines this week.'
  );
