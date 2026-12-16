# NETPrep Architecture — UGC NET & JRF 2027 Ecosystem

## 1. Architectural Overview

NETPrep is structured as a modular, strongly-typed React + TypeScript single-page application (PWA-ready in Phase 8) backed by Supabase (PostgreSQL, Auth, Storage, and RLS) and organized around two strictly separated operational environments plus a public portal:

1. **Public Portal (`/`, `/about`, `/features`, `/exam-info`, `/login`, `/register`, `/forgot-password`, `/reset-password`)**
   - Introduces the NETPrep learning cycle (`LEARN → UNDERSTAND → PRACTICE → TEST → ANALYZE → REVISE → IMPROVE`).
   - Surfaces source-attributed UGC NET & JRF Examination Information (`exam_information` from Supabase in production; static Phase 1 framework fallback only when Supabase is unconfigured).
   - Provides Zod-validated authentication flows integrated with Supabase Auth (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`).

2. **Student Preparation Panel (`/student/*`)**
   - Individual learning workspace answering daily preparation questions: what to study today, Paper 1 & configurable Paper 2 completion, weak topics, revision queue, PYQ count, mock test trajectory, and planning milestones.

3. **Admin Management Panel (`/admin/*`)**
   - Operations console covering all 22 planned administrative modules, with Phase 2 PostgreSQL-backed CRUD implemented for Examination Governance (`exam_cycles`, `exam_information`, `exam_notifications`, `official_sources`), Curriculum Hierarchy (`exam_subjects`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics`), and RBAC User Management (`profiles`, `user_roles`, `assign_user_role` RPC).
   - Supports owner dual-hat workflow: an authenticated `super_admin` or `admin` can switch into `/student` for personal preparation without altering role permissions.

## 2. Role-Based Access Control (RBAC) & Security Boundary

- **Active Phase 2 Roles**: `super_admin`, `admin`, `student`.
- **Extensible Future Roles**: `manager`, `content_editor` (included in `public.app_role` PostgreSQL enum and `UserRole` TypeScript union).
- **Enforcement Model**:
  - Frontend `ProtectedRoute` (`src/components/auth/ProtectedRoute.tsx`) provides navigation UX isolation only.
  - Real authorization is enforced inside PostgreSQL via Row Level Security (`supabase/migrations/0006_row_level_security.sql`), `SECURITY DEFINER` helpers (`has_role()`, `is_admin()`, `is_super_admin()`), a signup trigger (`handle_new_user()`) that locks new registrations to `student`, and a `super_admin`-only `assign_user_role()` RPC.
  - Service-role keys are NEVER used or exposed in frontend code.

## 3. Supabase Client & Service Layer

- `src/lib/supabase/client.ts`: Singleton browser client initialized strictly from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- `src/lib/supabase/types.ts`: Strongly typed `Database` interface mirroring `supabase/migrations/0001`–`0005` (with documented `supabase gen types typescript` regeneration command).
- `src/services/`:
  - `authService.ts` — Supabase Auth sign-in, student signup, password recovery, session restoration, auth subscription.
  - `profileService.ts` — Profile + multi-role lookup and Paper 2 subject persistence.
  - `examService.ts` — CRUD for `official_sources`, `exam_cycles`, `exam_information`, `exam_notifications`, plus public read query.
  - `syllabusService.ts` — CRUD for `exam_subjects`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics`.
  - `notificationService.ts` — Platform & per-user notification read state.
  - `adminService.ts` — Admin overview counts, `admin_activity_logs` audit trail, user role listing, and `assign_user_role` RPC.
- `src/data/demo/` remains cleanly isolated for Demo Mode when Supabase env vars are unconfigured or when a user explicitly selects Demo preview.

## 4. Phased Delivery Roadmap

- **Phase 1 (Completed)**: Foundation, design system, responsive navigation, landing/about/features/exam-info, auth UI, Admin & Student dashboards.
- **Phase 2 (Completed)**: PostgreSQL schema & versioned migrations (34 tables), RLS policies, Supabase Auth & session restoration, RBAC, service layer, and persistent Admin CRUD for Exam & Syllabus modules.
- **Phase 3 (Next)**: Student-facing Exam Info & Notifications browser, Eligibility CRUD, and interactive Student Syllabus & Topic Progress tracking backed by PostgreSQL.
- **Phases 4–10**: Study materials & YouTube embeds, PYQ & 7-format MCQ engine, mock exam simulator, planner & spaced revision, analytics, PWA offline sync, modular server-side AI workflows, and deployment hardening.
