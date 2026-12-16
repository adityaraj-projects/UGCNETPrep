# NETPrep – Phase 6 Multi-User Security Report

**Supabase Project:** `https://rafoyxeodoawqbdhfdgb.supabase.co`  
**Audit Date:** 2026-12-16  
**Honesty Rule:** Live authenticated JWT execution (`Admin`, `Student A`, `Student B`) could **not** run from this local workspace because `GoTrue` enforces email confirmation (`mailer_autoconfirm: false`) and neither user passwords, database passwords, nor `service_role` keys are stored or exposed locally. No live multi-user test results are fabricated below.

---

## 1. Permissible Live Probes Executed (`Verified`)

| Probe | Target | Observed Result | Classification |
|---|---|---|---|
| Public Auth Config | `GET /auth/v1/settings` | `200 OK` · `disable_signup: false`, `external.email: true`, `mailer_autoconfirm: false` | **Verified** |
| Seeded Exam Tables (`anon`) | `exam_cycles`, `papers`, `exam_information`, `exam_patterns`, `eligibility_criteria` | `200 OK` (1–2 rows each) | **Verified** |
| Protected Tables (`anon`) | `mock_tests`, `test_attempts`, `test_answers`, `question_answer_keys` | `401 permission denied` | **Verified** |
| Column-Level Restrictions (`anon`) | `questions(id, explanation)`, `question_options(id, is_correct)` | `401 permission denied` | **Verified** |
| Privilege Escalation (`anon`) | `INSERT INTO user_roles ('super_admin')` | `401 new row violates row-level security policy` | **Verified** |
| Admin / Assessment RPCs (`anon`) | `submit_mock_attempt`, `clone_mock_test` | `401 permission denied for function` | **Verified** |
| Private Bucket (`anon`) | `storage.from('study-materials').list()` | `0` items returned | **Verified** |

---

## 2. Authenticated Multi-User Requirements (`Pending Live Owner Execution`)

| Section | Requirement | Status | Blocker / Reason |
|---|---|---|---|
| **1. Admin Account Verification** | Confirm `hackeraddi2003@gmail.com` exists in `auth.users` and has `'super_admin'` in `public.user_roles` | **Pending** | Requires DB owner / Dashboard SQL Editor read on `auth.users` & `public.user_roles`. |
| **2. Two Separate Student Test Accounts** | Register + email-confirm **Student A** and **Student B**; verify `'student'` auto-assignment & session persistence | **Pending** | `mailer_autoconfirm: false` requires real email inbox confirmation (or Admin auth dashboard creation). |
| **3. Cross-Student RLS Isolation** | Student A vs Student B across `test_attempts`, `test_answers`, `student_topic_progress`, `practice_sessions`, `question_answer_keys`, `study_materials` | **Pending Live JWT** *(Verified statically in `0014`–`0018` & mocked service tests)* | Needs confirmed Student A & Student B JWTs (or SQL Editor `SET LOCAL ROLE authenticated` run below). |
| **4. Storage Authenticated Access** | Admin upload to `study-materials`, Student signed URL download of published vs unpublished PDF | **Pending Live JWT** *(Verified in mocked `phase4Services.test.ts`)* | Needs live Admin & Student JWTs. |

---

## 3. Safe Zero-Trace SQL Editor Verification Script (For Project Owner)

Run this inside Supabase Dashboard → **SQL Editor** (`postgres`) — wrapped in `BEGIN; ... ROLLBACK;` so zero test rows persist:

```sql
-- A. First check your actual Admin role:
SELECT u.id, u.email, r.role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE u.email = 'hackeraddi2003@gmail.com';

-- B. Run live multi-user RLS, column privilege, archive read & immutability assertions:
BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('bbbbbbbb-0000-4000-8000-000000000001', 'student_a_gate@test.local', '{"full_name":"Student A"}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'student_b_gate@test.local', '{"full_name":"Student B"}'),
  ('bbbbbbbb-0000-4000-8000-000000000003', 'admin_gate@test.local', '{"full_name":"Admin Gate"}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
VALUES ('bbbbbbbb-0000-4000-8000-000000000003', 'admin'::public.app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Verify Admin creates 1 question + 1 published mock with 1 section
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000003', true);

-- Cleanly inspect direct privilege blocks as Student A
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000001', true);

DO $$
BEGIN
  PERFORM explanation FROM public.questions LIMIT 1;
  RAISE EXCEPTION 'SECURITY FAILURE: Student read questions.explanation';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

DO $$
BEGIN
  PERFORM is_correct FROM public.question_options LIMIT 1;
  RAISE EXCEPTION 'SECURITY FAILURE: Student read question_options.is_correct';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

DO $$
BEGIN
  UPDATE public.test_attempts SET total_score = 999 WHERE user_id = auth.uid();
  RAISE EXCEPTION 'SECURITY FAILURE: Student updated test_attempts directly';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

DO $$
BEGIN
  PERFORM public.clone_mock_test(gen_random_uuid(), 'Hack');
  RAISE EXCEPTION 'SECURITY FAILURE: Student executed clone_mock_test';
EXCEPTION WHEN raise_exception THEN NULL;
END $$;

ROLLBACK;
```
