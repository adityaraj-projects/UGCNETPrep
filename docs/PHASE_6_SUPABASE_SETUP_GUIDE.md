# NETPrep – Phase 6 Live Supabase Setup Guide

This guide prepares NETPrep Phases 1–6 (migrations `0001` through `0018`) for genuine live PostgreSQL, Supabase Auth, Storage, RLS, and multi-JWT verification.

> **Security Rule:** Never copy the Supabase `service_role` secret key or database password into `.env`, Vite config, or any `src/` browser file. Frontend code may only consume `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

---

## 1. Required Environment Variables & Key Separation

Inspected from [`.env.example`](file:///c:/Users/LALIT/Desktop/NETPrep/.env.example), [`client.ts`](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/client.ts), and [`.gitignore`](file:///c:/Users/LALIT/Desktop/NETPrep/.gitignore):

| Variable / Secret | Where Used | Exposure Safety | Purpose |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Frontend `.env` | **Frontend-Safe** (Public project URL) | Identifies your Supabase project (`https://<ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Frontend `.env` | **Frontend-Safe** (Public/anon publishable key constrained by PostgreSQL RLS) | Authenticates browser requests under `anon` or logged-in `authenticated` JWTs. |
| `service_role` key | Server / Edge Functions / Manual verification scripts **only** | **SERVER-ONLY SECRET (Never expose in `VITE_*` or frontend)** | Bypasses RLS for server scripts; **never** commit or pass to Vite. |
| Postgres DB Password / Connection URI | Supabase CLI (`supabase db push`) / `psql` | **SERVER-ONLY SECRET** | Applies migrations `0001`–`0018` sequentially. |

---

## 2. Create the Supabase Project & Obtain Keys

1. Sign in at [Supabase Dashboard](https://supabase.com/dashboard) and click **New Project** (PostgreSQL 15+ recommended).
2. Choose a region near your target examinees and store the database password in your password manager.
3. Wait for project provisioning, then navigate to **Project Settings → API**:
   - Copy **Project URL** (`https://YOUR_PROJECT_REF.supabase.co`).
   - Copy the **anon / publishable** key (do **not** copy `service_role` into `.env`).

---

## 3. Configure Local Environment Variables

1. In `c:\Users\LALIT\Desktop\NETPrep`, create `.env` from `.env.example` (already excluded by `.gitignore` lines 13–14):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Populate `.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
   ```
3. Configure Auth URL allowlists in Supabase Dashboard **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:5173` (update to your Vercel/Netlify URL for production)
   - **Redirect URLs:** `http://localhost:5173/reset-password`

---

## 4. Database Connection & Applying Migrations `0001`–`0018` in Order

### Option A: Supabase CLI (`npx supabase` or global CLI)
*(Note: `supabase/config.toml` does not exist yet in the repository; `supabase init` initializes local config without touching existing `supabase/migrations/` files.)*

```powershell
npx supabase init
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

### Option B: Supabase Dashboard SQL Editor (Exact Order)
Run each file sequentially **without skipping** (`0001` through `0018`):
1. `0001_extensions_and_types.sql` (`pgcrypto` + core enums)
2. `0002_users_and_rbac.sql` (`profiles`, `user_roles`, `is_admin()`, signup trigger)
3. `0003_examination_and_syllabus.sql`
4. `0004_content_and_assessments.sql`
5. `0005_student_progress_notifications_audit.sql`
6. `0006_row_level_security.sql`
7. `0007_seed_initial_framework.sql`
8. `0008_phase3_eligibility_patterns_progress.sql`
9. `0009_phase3_rls_and_seed.sql`
10. `0010_phase4_materials_youtube_pyq.sql` *(Extends `question_type` enum)*
11. `0011_phase4_rls_storage_rpc.sql` *(Creates private `study-materials` bucket + storage policies + PYQ RPCs)*
12. `0012_phase5_question_bank_practice_engine.sql`
13. `0013_phase5_rls_and_practice_rpcs.sql`
14. `0014_phase5_hardening.sql`
15. `0015_phase5_column_privilege_lockdown.sql`
16. `0016_phase6_mock_exam_system.sql`
17. `0017_phase6_rls_and_mock_rpcs.sql`
18. `0018_phase6_audit_remediation.sql` *(Qualified historical archive read, malformed JSONB guards, authoritative section tracking)*

> **Do NOT disable RLS** or reset/drop existing tables when applying sequentially on a provisioned database.

---

## 5. Storage Bucket & Policy Verification

Migration `0011_phase4_rls_storage_rpc.sql` automatically creates:
- Bucket **`study-materials`** (`public = FALSE`, `file_size_limit = 26214400` / 25 MB, PDF/TXT/MD/DOCX allowed).
- Storage RLS policies on `storage.objects`:
  - `study_materials_storage_admin_all` (`public.is_admin()`)
  - `study_materials_storage_student_published_read` (authenticated `SELECT` strictly for published public/authenticated materials)

Verify in **Storage → Buckets** that `study-materials` is marked **Private** (never Public).

---

## 6. Create Separate Test Accounts (Student A, Student B, Admin)

1. Start the dev server locally (`npm.cmd run dev`) with `.env` configured.
2. Register three separate accounts via `/register` (each automatically receives `'student'` via `0002` signup trigger):
   - `student.a+netprep@example.com` (**Student A**)
   - `student.b+netprep@example.com` (**Student B**)
   - `admin.test+netprep@example.com` (**Admin**)
3. In Supabase Dashboard **SQL Editor** (running as `postgres` owner), promote only the Admin account:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'super_admin'::public.app_role
   FROM auth.users
   WHERE email = 'admin.test+netprep@example.com'
   ON CONFLICT (user_id, role) DO NOTHING;
   ```
4. Optionally regenerate live TypeScript types once linked:
   ```powershell
   npx supabase gen types typescript --project-id YOUR_PROJECT_REF --schema public > src/lib/supabase/types.ts
   ```

---

## 7. Verify Live Connectivity

1. Sign in via `/login` using **Admin**, navigate to `/admin` -> confirm banner changes from Demo Mode to **Live Supabase Admin Mode**.
2. Sign in via `/login` using **Student A** -> confirm `/student/mocks` loads live published mock catalog instead of Demo Notice.
3. Proceed immediately to [PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md) to run all 13 live verification scenarios.
