# Sugam Construction Portal

**Tagline:** *Building Trust, One Home at a Time.*

A full-stack construction management portal built with **React + Vite + Tailwind CSS + Supabase (PostgreSQL, Auth, Row Level Security, Private Storage)**.

---

## Features

### Admin / Owner Portal (`/admin`)
- **Dashboard:** Overview of clients, properties, active constructions, average completion percentage, and recent site updates.
- **Client Management (`/admin/clients`):** Add, edit, search, filter, and delete clients, plus optionally create initial login credentials.
- **Property Management (`/admin/properties`):** Create and manage houses/projects, update specifications, and assign or reassign any house to a client.
- **Construction Progress (`/admin/progress`):** Log construction updates across 8 standard building stages and automatically sync property progress.
- **Progress Photos (`/admin/photos`):** Upload site photos to a private Supabase Storage bucket with stage tagging and milestone linking.
- **Profile & Settings (`/admin/settings`):** Update admin profile and password.

### Client Portal (`/client`)
- **Dashboard (`/client`):** Overall build completion hero card, stage stepper, recent timeline milestones, and recent site photos.
- **My House (`/client/house`):** Full property specifications, timeline dates, and build status for the assigned home only.
- **Progress Timeline (`/client/timeline`):** Chronological milestone history with inspector notes and attached milestone photos.
- **Progress Photos (`/client/photos`):** Filterable photo gallery with lightbox viewer.
- **Account & Profile (`/client/profile`):** Update contact details and password.

---

## Setup Guide (Step-by-Step)

### 1. Configure Environment Variables
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Open your **Supabase Dashboard -> Project Settings -> API** and copy:
   - `Project URL` -> `VITE_SUPABASE_URL`
   - `anon` / `publishable` key -> `VITE_SUPABASE_ANON_KEY`
3. **Never** put your `service_role` key in `.env` or any frontend code.

### 2. Set Up Supabase Database & Storage
Run these SQL files in **Supabase Dashboard -> SQL Editor -> New Query** in order:
1. `supabase/01_schema_and_rls.sql` (creates tables, triggers, RLS policies, and `promote_to_admin`)
2. `supabase/02_storage_policies.sql` (creates private `construction-photos` bucket and storage policies)
3. *(Optional)* `supabase/03_seed_demo_data.sql` (inserts sample demo clients, houses, and updates)

### 3. Create Your First Admin Account
1. Start the app locally (`npm run dev`) and open `/login`.
2. Switch to **Activate Client**, create an account using your admin email & password (if email confirmation is enabled in Supabase, confirm your email first).
3. In **Supabase Dashboard -> SQL Editor**, run:
   ```sql
   select public.promote_to_admin('your-admin-email@example.com');
   ```
4. Sign in at `/login` — you will be routed to the **Admin Portal** (`/admin`).

### 4. Local Development
```bash
npm install
npm run dev
```

### 5. Deploy to Vercel
1. Push your repository to GitHub (`.env` is gitignored so secrets stay safe).
2. Import the repository in **Vercel**.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Vercel -> Project Settings -> Environment Variables**.
4. Deploy (`vercel.json` is already configured for React Router SPA rewrites).
