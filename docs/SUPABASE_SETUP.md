# NETPrep Supabase Setup Guide

## 1. Create Supabase Project

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy your **Project URL** and **Anon (public) API Key** from **Project Settings → API**.
3. Never copy the `service_role` key into frontend `.env` files.

## 2. Configure Local Environment

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Fill in:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
3. Ensure `.env` remains gitignored (`.gitignore` already excludes `.env` and `.env.*` while preserving `.env.example`).

## 3. Apply Database Migrations

Using the Supabase CLI:
```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```
Or run the SQL files inside `supabase/migrations/` in numeric order (`0001` through `0007`) via the Supabase Dashboard **SQL Editor**.

## 4. Configure Authentication Redirects

In **Authentication → URL Configuration**:
- Set **Site URL** to `http://localhost:5173` (or your production domain).
- Add Redirect URLs:
  - `http://localhost:5173/reset-password`
  - `https://your-domain.com/reset-password`

## 5. Promote the Initial Super Admin Account

1. Register your owner account via `/register` in the running app (the signup trigger assigns `'student'` by default).
2. In the Supabase Dashboard **SQL Editor** (running as `postgres`), promote that user once:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'super_admin'::public.app_role
   FROM auth.users
   WHERE email = 'your-owner-email@example.com'
   ON CONFLICT (user_id, role) DO NOTHING;
   ```
3. Future role assignments can then be performed securely inside `/admin/users` via `assign_user_role()`.

## 6. Regenerate TypeScript Database Types

Once linked to your live Supabase project, regenerate `src/lib/supabase/types.ts`:
```bash
npx supabase gen types typescript --project-id YOUR_PROJECT_REF --schema public > src/lib/supabase/types.ts
```

## 7. Verify RLS Policies

Run `supabase/tests/rls_verification.sql` inside a local Supabase test environment (`supabase test db` or SQL transaction) to verify Student A/B isolation and privilege-escalation protections.
