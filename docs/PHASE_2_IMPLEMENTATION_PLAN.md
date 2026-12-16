# NETPrep – Phase 2 Implementation Plan

## 1. Existing Codebase Audit Summary

- **Frontend Stack**: React 19, TypeScript 7, Vite 8, Tailwind CSS v4, React Router v7, TanStack Query, React Hook Form + Zod, Lucide Icons, Recharts, Vitest + React Testing Library.
- **Demo Data Isolation**: All Phase 1 sample records reside in `src/data/demo/` (`officialExamFramework.ts`, `studentDemoData.ts`, `adminDemoData.ts`) and are served via `src/services/dashboardService.ts`.
- **Current Auth Flow**: `src/contexts/AuthContext.tsx` currently persists a local Phase 1 demo profile in `localStorage` (`netprep-phase1-session`).
- **Supabase Configuration**: None existed prior to Phase 2 (`@supabase/supabase-js`, `.env.example`, and `supabase/` are newly introduced in Phase 2).

## 2. Phase 2 Scope & Architecture Changes

1. **PostgreSQL Schema & Migrations (`supabase/migrations/`)**:
   - `0001_extensions_and_types.sql`: Extensions, enums, `set_updated_at()` trigger helper.
   - `0002_users_and_rbac.sql`: `profiles`, `user_roles`, `user_preferences`, `auth.users` signup trigger (assigns `student` role only), `has_role()` / `is_admin()` / `is_super_admin()` helpers, `assign_user_role()` RPC.
   - `0003_examination_and_syllabus.sql`: `official_sources`, `exam_cycles`, `exam_subjects`, `exam_information`, `exam_notifications`, `eligibility_criteria`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics`.
   - `0004_content_and_assessments.sql`: `material_categories`, `study_materials`, `youtube_resources`, `question_banks`, `questions`, `question_options`, `previous_year_questions`, `mock_tests`, `mock_test_questions`, `test_attempts`, `test_answers`.
   - `0005_student_progress_notifications_audit.sql`: `student_topic_progress`, `student_paper_progress`, `study_sessions`, `student_weak_topics`, `revision_schedules`, `study_targets`, `notifications`, `user_notifications`, `admin_activity_logs`, `content_approval_logs`.
   - `0006_row_level_security.sql`: RLS enabled on all tables with strict student isolation, public read-only published exam info, protected answer keys, and admin/super_admin policies.
   - `0007_seed_initial_framework.sql`: Non-fabricated NTA 2027 pre-bulletin framework and Paper 1 / configurable Paper 2 seed records.

2. **Supabase Client & Auth Integration**:
   - `src/lib/supabase/client.ts` & `src/lib/supabase/types.ts` (strongly typed database contract matching migrations, with documented CLI regeneration command).
   - `src/services/`: `authService.ts`, `profileService.ts`, `examService.ts`, `syllabusService.ts`, `notificationService.ts`, `adminService.ts`.
   - Update `src/contexts/AuthContext.tsx` to use real Supabase Auth (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`, `signOut`, `onAuthStateChange`) when configured, while keeping explicit **Demo Mode** cleanly isolated when opted in or when Supabase env vars are absent.
   - Add `/reset-password` route and page (`src/pages/auth/ResetPasswordPage.tsx`) for Supabase recovery links.

3. **Persistent Admin CRUD Modules**:
   - Upgrade `/admin/exam-info` and `/admin/syllabus` (plus nested tabs/sub-views) to deliver full Supabase-backed Create, Read, Update, Delete, Search, Filter, Pagination, Validation, Confirmation Dialogs, and Activity Logging across all 9 required initial modules:
     1. Examination cycles
     2. Examination information
     3. Examination notifications
     4. Official source records
     5. Paper 1 and Paper 2 subjects
     6. Syllabus papers
     7. Syllabus units
     8. Syllabus topics
     9. Syllabus subtopics
   - Update public `ExamInfoPreviewPage` to read live published Supabase records in production mode and fall back explicitly to demo framework only in demo/unconfigured mode.

## 3. Files Modified vs. Created

- **Modified**: `.gitignore`, `package.json`, `src/types/domain.ts`, `src/lib/validation.ts`, `src/contexts/AuthContext.tsx`, `src/pages/auth/LoginPage.tsx`, `src/pages/auth/RegisterPage.tsx`, `src/pages/auth/ForgotPasswordPage.tsx`, `src/pages/public/ExamInfoPreviewPage.tsx`, `src/pages/admin/AdminDashboardPage.tsx`, `src/pages/admin/AdminModulePage.tsx`, `src/App.tsx`, `docs/ARCHITECTURE.md`.
- **Preserved**: All Phase 1 demo datasets (`src/data/demo/*`), layouts, design system, and `progress.ts` calculations.
