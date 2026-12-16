# NETPrep Row Level Security (RLS) & Access Control

Row Level Security is enabled on **all 34 tables** in `supabase/migrations/0006_row_level_security.sql`.

## 1. Security Principles

1. **Zero Client Trust**: React `ProtectedRoute` handles UI routing only. All authorization checks are enforced inside PostgreSQL RLS policies and `SECURITY DEFINER` helper functions (`has_role`, `is_admin`, `is_super_admin`).
2. **No Self-Privilege Escalation**:
   - The `handle_new_user()` signup trigger ignores any client-supplied role metadata and inserts strictly `'student'` into `public.user_roles`.
   - `user_roles` allows `SELECT` for own rows (`auth.uid() = user_id`) or admins, and restricts `INSERT`/`UPDATE`/`DELETE` strictly to `is_super_admin()`.
   - Role changes run through `public.assign_user_role(target_user_id, new_role)`, which throws `Forbidden` unless `public.is_super_admin()` is true.
3. **No Service-Role Key in Frontend**: Frontend uses strictly `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## 2. Policy Matrix

| Table Group | Public (`anon`) | Student (`authenticated`) | Admin (`admin` / `super_admin`) |
|---|---|---|---|
| `profiles` | None | Read/Update own row | Read all; `super_admin` full manage |
| `user_roles` | None | Read own roles | Read all; `super_admin` only write |
| `user_preferences` | None | Full CRUD own row | Own row only |
| `official_sources`, `exam_cycles`, `exam_subjects`, `exam_information`, `exam_notifications`, `eligibility_criteria`, `papers`, `syllabus_*` | Read `published` rows only | Read `published` rows only | Full CRUD (including `draft`/`review`/`archived`) |
| `study_materials`, `youtube_resources`, `question_banks`, `questions`, `previous_year_questions`, `mock_tests`, `mock_test_questions` | None | Read `published` rows only | Full CRUD |
| `student_topic_progress`, `student_paper_progress`, `study_sessions`, `student_weak_topics`, `revision_schedules`, `study_targets`, `user_notifications` | None | Full CRUD strictly where `auth.uid() = user_id` | No access to other students' private records |
| `test_attempts`, `test_answers` | None | Own attempts/answers only | Read for oversight; cannot forge student answers |
| `admin_activity_logs`, `content_approval_logs` | None | None | Read & Insert (`actor_id = auth.uid()`) |

## 3. Verification Status

- SQL policy verification script authored at `supabase/tests/rls_verification.sql` (tests Student A vs Student B isolation and role-escalation denial).
- **Important**: Because no live Supabase project or local Docker PostgreSQL instance is linked in this workspace yet, live database execution of `rls_verification.sql` against real Student & Admin JWTs is **pending manual Supabase project setup**. Client-side service error propagation and role-assignment RPC guards have been verified with unit tests in `src/services/__tests__/supabaseServices.test.ts`.
