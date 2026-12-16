# NETPrep – Phase 5 Final Independent Security Gate

**Verification Date:** 2026-12-16  
**Scope:** Independent PostgreSQL privilege, column-level security, RLS, RPC, and student/admin retrieval audit following [0014_phase5_hardening.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0014_phase5_hardening.sql) and corrective forward migration [0015_phase5_column_privilege_lockdown.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql).

> **CRITICAL FINDING FIXED DURING THIS GATE:** Migration `0014` previously executed column-level `REVOKE SELECT (explanation)` / `REVOKE SELECT (is_correct)` / `REVOKE SELECT (verified_answer_key)` without first revoking table-level `SELECT`. Because PostgreSQL permits access whenever *either* table-level or column-level privilege is present, a column-only `REVOKE` leaves default Supabase table-level `SELECT` active. Forward migration [0015_phase5_column_privilege_lockdown.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql) remedies this via `REVOKE SELECT` at table scope followed by explicit `GRANT SELECT (<safe_columns>)` to `authenticated` (plus scrubbing/omitting `match_pair_key` on `question_options` so `match_following` pairings cannot leak pre-submission).

---

## 1. Existing Table-Level Grants & Final Column-Level Permissions

| Table | Pre-0015 State | Post-0015 Table Privileges | Post-0015 Safe `GRANT SELECT` Columns (`authenticated`) | Protected / Excluded Columns | Gate Status |
| --- | --- | --- | --- | --- | --- |
| `public.questions` | Default `SELECT` table-level active (`0014` col-only `REVOKE` insufficient) | `REVOKE ALL ON public.questions FROM PUBLIC, anon`; `REVOKE SELECT` on table from `authenticated`; `INSERT, UPDATE, DELETE` gated by `questions_admin_write` | 26 safe columns (`id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, difficulty_level, marks, negative_marks, evaluation_mode, numerical_tolerance, duplicated_from_id, language, source_reference, verification_status, status, created_by, created_at, updated_at`) | **`explanation`** (also scrubbed `NULL` in `0014`; `verified_answer_key` is on `previous_year_questions` and `question_answer_keys`, not `questions`) | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |
| `public.question_options` | Default `SELECT` table-level active + `match_pair_key` fetched by student queries | `REVOKE ALL ON public.question_options FROM PUBLIC, anon`; `REVOKE SELECT` on table from `authenticated`; `INSERT, UPDATE, DELETE` gated by `question_options_admin_write` | 7 safe columns (`id, question_id, option_label, option_text, sort_order, created_at, updated_at`) | **`is_correct`**, **`match_pair_key`** (reconstructed for Admin UI from protected `question_answer_keys`) | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |
| `public.previous_year_questions` | Default `SELECT` table-level active | `REVOKE ALL ON public.previous_year_questions FROM PUBLIC, anon`; `REVOKE SELECT` on table from `authenticated`; `INSERT, UPDATE, DELETE` gated by `pyq_admin_write` | 9 safe columns (`id, question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, created_at, updated_at`) | **`verified_answer_key`** (backfilled & scrubbed in `0014`) | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |
| `public.question_answer_keys` | Default grants present; `is_admin()` RLS active (`0011`) | `REVOKE ALL ON public.question_answer_keys FROM PUBLIC, anon`; `SELECT, INSERT, UPDATE, DELETE` for `authenticated` strictly gated by `question_answer_keys_admin_only` | Accessible only when `public.is_admin()` evaluates `TRUE` | **`correct_option_labels`, `structured_answer`, `explanation`, `verified_answer_key`** | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |
| `public.practice_sessions` | `UPDATE, DELETE` revoked in `0014` | `REVOKE ALL FROM PUBLIC, anon`; `GRANT SELECT, INSERT TO authenticated`; mutations strictly via RPC | Session ownership (`auth.uid() = user_id`), initial insert constrained to zeroed `status = 'active'` | `marks_obtained`, `accuracy_pct`, `expires_at`, `submitted_at` locked against client `UPDATE` | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |
| `public.practice_session_questions` | `FOR ALL` RLS without `status = 'active'` check on `INSERT` | `REVOKE ALL FROM PUBLIC, anon`; `REVOKE UPDATE, DELETE FROM authenticated`; `GRANT SELECT, INSERT` | Own session read (`ps.user_id = auth.uid()`) & insert restricted to `ps.status = 'active'` | Tampering after submission/expiration blocked | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |
| `public.practice_session_answers` | `INSERT, UPDATE, DELETE` revoked in `0014` | `REVOKE ALL FROM PUBLIC, anon`; `GRANT SELECT TO authenticated` | `SELECT` scoped to `auth.uid() = user_id` | `is_correct`, `marks_awarded`, `submitted_answer` writable only via RPCs | **PASS (Static SQL)** · **PENDING LIVE VERIFICATION** |

---

## 2. RLS Status Verification

- **PASS (Static SQL):** RLS is explicitly enabled on all question, answer-key, practice session, answer, bookmark, preference, and import audit tables across [0006_row_level_security.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql), [0011_phase4_rls_storage_rpc.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0011_phase4_rls_storage_rpc.sql), [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql), [0014_phase5_hardening.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0014_phase5_hardening.sql), and [0015_phase5_column_privilege_lockdown.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql).
- **PENDING LIVE VERIFICATION:** Cross-account RLS tests with separate `student` and `admin` JWTs cannot execute until live Supabase credentials are configured.

---

## 3. Student & Admin Access Verification

- **Student Safe Retrieval — PASS (Code + Mocked Service Tests):**
  - [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts) (`createPracticeSession`, `fetchPracticeSessionDetail`, `listStudentPracticeAnswersWithMeta`) queries only safe columns on `questions` and `question_options` (never `*`, `explanation`, `is_correct`, `match_pair_key`, or `question_answer_keys`).
  - [pyqService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqService.ts) (`listStudentPyqs`) selects explicit `SAFE_QUESTION_PUBLIC_COLS`, `SAFE_PYQ_PUBLIC_COLS`, and `id, question_id, option_label, option_text, sort_order` on options.
  - [PracticeQuestionCard.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/practice/PracticeQuestionCard.tsx) renders `match_following` choices without consuming `match_pair_key`.
  - Pre-submission answer-key access is gated exclusively behind `get_practice_session_review` (`status IN ('submitted', 'expired')` OR `reveal_policy = 'immediate' AND is_answered = TRUE`) and `get_pyq_solution` / `submit_pyq_attempt`.
- **Admin Access & Preview Preservation — PASS (Code + Mocked Service Tests):**
  - [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts) (`listAdminBankQuestions`, `createBankQuestion`) and [pyqService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqService.ts) (`listAdminPyqs`, `createPyqRecord`) query `SAFE_QUESTION_PUBLIC_COLS`, `SAFE_OPTION_PUBLIC_COLS`, `SAFE_PYQ_PUBLIC_COLS` (never triggering `42501` against revoked legacy columns) and read/write authoritative keys & `match_following` pairs from `question_answer_keys` under Admin RLS.
  - Verified across `src/` via grep search: zero remaining client `.select('*')` queries exist on `questions`, `question_options`, or `previous_year_questions`.

---

## 4. RPC Security Verification

Verified across `0011`, `0013`, `0014`:
- **PASS — Fixed `search_path = public`:** Every `SECURITY DEFINER` RPC (`save_practice_answer`, `submit_practice_session`, `get_practice_session_review`, `pause_practice_session`, `resume_practice_session`, `bulk_import_bank_questions`, `submit_pyq_attempt`, `get_pyq_solution`) declares `SET search_path = public`.
- **PASS — Least-Privilege `EXECUTE` Grants (`0014`):** All 8 functions explicitly run `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;`.
- **PASS — `auth.uid()` & Ownership / Role Checks:**
  - `save_practice_answer`, `submit_practice_session`, `get_practice_session_review`, `pause_practice_session`, `resume_practice_session` validate `v_user_id IS NOT NULL` and lock/filter `WHERE id = p_session_id AND user_id = v_user_id`.
  - `bulk_import_bank_questions` requires `public.is_admin()`.
  - `submit_pyq_attempt` & `get_pyq_solution` validate `v_user_id IS NOT NULL`, and `get_pyq_solution` requires `public.is_admin()` or an existing row in `pyq_attempts` for `(user_id, question_id)`.

---

## 5. Migration Safety (`0014` & `0015`)

- **PASS (Static Inspection):**
  - **Legacy Answer-Key Backfill (`0014` L47–73):** Non-destructive `INSERT INTO public.question_answer_keys ... ON CONFLICT (question_id) DO UPDATE` preserves any historical `questions.explanation`, `previous_year_questions.verified_answer_key`, and `question_options.is_correct = TRUE` labels into `question_answer_keys` **before** scrubbing public columns (`explanation = NULL`, `is_correct = FALSE`, `verified_answer_key = NULL`).
  - **Forward-Only Privilege Lockdown (`0015`):** Replaces table-level `SELECT` with column-scoped `GRANT SELECT (...)` matching exact columns used by `pyqService.ts`, `questionBankService.ts`, `practiceSessionService.ts`, and `adminService.ts`.
  - **All 15 SQL Files (`0001`–`0015`):** Verified sequential ordering and balanced `$$` dollar-quoting across every migration file.

---

## 6. Tests, Build, Lint & SQL Static Check Results

| Check | Result | Scope & Evidence |
| --- | --- | --- |
| **Oxlint (`npm.cmd run lint`)** | **PASS** | `0` errors across `109` files (`3` pre-existing warnings in unrelated files `ThemeContext.tsx`, `AuthContext.tsx`, `AdminPyqManagementPage.tsx`). |
| **TypeScript & Vite Build (`npm.cmd run build`)** | **PASS** | `tsc -b && vite build` transformed `3621` modules and built cleanly in `3.12s`. |
| **Vitest Suite (`npm.cmd test`)** | **PASS** | **12 test files passed (12), 55 tests passed (55)** — including `phase5.test.ts` (7), `phase5Hardening.test.ts` (6), `phase5Services.test.ts` (5 mocked-client security & service tests), `StudentPracticeSessionAutosave.test.tsx` (1 RTL integration test), and `AppRoutes.test.tsx` (8 routing/RBAC tests). |
| **SQL Privilege & Migration Checks** | **PASS** | Static regex verification confirmed `0001`–`0015` balanced `$$`, exact `REVOKE SELECT ON public.<table_name>` before `GRANT SELECT (<safe_cols>)`, and zero answer columns (`explanation`, `is_correct`, `match_pair_key`, `verified_answer_key`) in granted lists. |
| **Live PostgreSQL / Supabase Multi-Role Tests** | **PENDING LIVE VERIFICATION** | No `.env`, `psql`, `supabase`, or `docker` PostgreSQL server is present in the workspace. |

---

## 7. Remaining Live Verification Requirements (Before Production Launch / Live Integration)

1. Apply migrations `0001` through `0015` to your Supabase PostgreSQL project (`supabase db push` or SQL Editor).
2. Execute live verification queries with separate `anon`, `authenticated (student)`, `authenticated (other student)`, and `authenticated (admin)` JWTs confirming:
   - `SELECT explanation FROM public.questions` → `42501 permission denied for column/table` (`anon` & `student`).
   - `SELECT is_correct, match_pair_key FROM public.question_options` → `42501 permission denied`.
   - `SELECT verified_answer_key FROM public.previous_year_questions` → `42501 permission denied`.
   - `SELECT * FROM public.question_answer_keys` → empty / blocked for students, full access for admins.
   - `PATCH /rest/v1/practice_sessions` and `PATCH /rest/v1/practice_session_answers` → `42501 permission denied` for students.
   - Legitimate student reads (`SAFE_QUESTION_PUBLIC_COLS`, `question_options` safe cols, `practice_sessions`, `save_practice_answer`, `pause_practice_session`, `resume_practice_session`, `submit_practice_session`, `get_practice_session_review`) and Admin CRUD previews all succeed end-to-end.
