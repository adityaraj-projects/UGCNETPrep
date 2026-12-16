# NETPrep – Phase 6 Security Audit Report
## NTA-Style Mock Examination Simulator (Migrations 0016 & 0017)

**Audit Scope:** Migrations `0016_phase6_mock_exam_system.sql` and `0017_phase6_rls_and_mock_rpcs.sql`, Phase 6 services (`mockTestService.ts`, `mockAttemptService.ts`), and Student/Admin mock exam pages.

**Verification Honesty Statement:** No local PostgreSQL instance (`psql`/`supabase`/`docker`) or live `.env` Supabase project is configured in this workspace. All database policies, column-level privilege grants, and triggers below are verified via **SQL static analysis** and **mocked unit/service/RTL tests** (`vitest`), while **live multi-JWT PostgreSQL execution** remains explicitly marked **Pending Live Supabase**.

---

## 1. Security Controls Summary Matrix

| Area | Control / Policy / Object | Verification Classification | Details & Evidence |
|---|---|---|---|
| **Score & Timer Tampering** | `REVOKE INSERT, UPDATE, DELETE` on `test_attempts` & `test_answers` from `authenticated`, `anon`, `PUBLIC`; `SELECT`-only policies (`test_attempts_own_select`, `test_answers_own_select`) | **SQL Static Verified / Pending Live DB** | Replaces Phase 2 `test_attempts_own_manage` / `test_answers_own_manage` `FOR ALL` policies in `0017`. Students can no longer PostgREST `UPDATE` `total_score`, `max_marks`, `percentage_pct`, `accuracy_pct`, `expires_at`, `status`, or `marks_awarded`. |
| **Attempt Ownership & Isolation** | `auth.uid()` enforcement inside RLS (`auth.uid() = user_id`) and inside every RPC (`start_mock_attempt`, `save_mock_answer`, `submit_mock_attempt`, `get_mock_attempt_review`) | **SQL Static Verified + Mocked Service Verified / Pending Live DB** | Every RPC validates `v_user_id := auth.uid()` and verifies `v_attempt.user_id = v_user_id`. Cross-student access throws permission errors. |
| **SECURITY DEFINER Hardening** | `SET search_path = public` + explicit `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon` + `GRANT EXECUTE ... TO authenticated` across all 5 RPCs | **SQL Static Verified** | Python static check confirmed `5/5` `SECURITY DEFINER`, `5/5` `SET search_path = public`, `5/5` `REVOKE ALL ON FUNCTION`, and `5/5` `GRANT EXECUTE ON FUNCTION`. |
| **Answer-Key Isolation** | Whitelisted column selection (`SAFE_MOCK_QUESTION_COLS` & safe `question_options` cols) + release-gated `get_mock_attempt_review` RPC | **Mocked Service Verified + SQL Static Verified** | `mockAttemptService.ts` never requests `explanation`, `verified_answer_key`, `is_correct`, or `match_pair_key` (verified by `phase6Services.test.ts`). `0015` column-level `SELECT` restrictions remain intact. `get_mock_attempt_review` enforces `answer_release_policy` (`on_submit`, `after_window`, `manual_release`) unless caller is admin. |
| **Scheduled Window & Expiry Enforcement** | `chk_mock_tests_schedule_window` + UTC `TIMESTAMPTZ` checks in `start_mock_attempt` (`expires_at = LEAST(started_at + duration, available_until)`) | **SQL Static Verified + Mocked Service Verified / Pending Live DB** | Attempts before `available_from` or after `available_until` are rejected server-side; `save_mock_answer` rejects writes after `expires_at`. |
| **Historical Attempt Immutability** | 3 immutability triggers (`trg_mock_tests_immutability`, `trg_mock_test_sections_immutability`, `trg_mock_test_questions_immutability`) | **SQL Static Verified + Mocked Service Verified / Pending Live DB** | Once `test_attempts` has >= 1 row for `mock_test_id`, structural/scoring/duration/marking changes raise PostgreSQL exceptions. Controlled non-scoring metadata (`status`, `answer_release_policy`, `answers_released_at`, `description`, `instructions`) remains editable. |
| **Idempotent Submission & Auto-Submit** | `submit_mock_attempt` checks `v_attempt.status IN ('submitted', 'auto_submitted')` and returns `already_submitted: true` without double-scoring | **SQL Static Verified + Mocked Service Verified** | Duplicate manual submits or concurrent expiry auto-submits cannot alter final score or attempt counts. |
| **Section Navigation Lock** | `save_mock_answer` rejects answers on earlier `sort_order` sections when `allow_section_switching = FALSE` | **SQL Static Verified + Mocked UI Verified** | Enforced both in DB RPC and UI palette/section tabs. |
| **Admin Clone Privilege Gate** | `clone_mock_test` validates `public.is_admin()` inside `SECURITY DEFINER` function | **SQL Static Verified + Mocked Service Verified** | Students cannot clone published mocks into drafts; non-admins receive explicit authorization error. |
| **Frontend Secret Hygiene** | No `service_role` key anywhere in `src/` | **Verified Locally** | All browser clients use `VITE_SUPABASE_ANON_KEY` and authenticated JWTs. |

---

## 2. Live PostgreSQL & Multi-JWT Verification Checklist (Pending Execution Against Linked Supabase Project)

Once `0001`–`0017` are applied to a live Supabase project, execute and record the following live checks:

1. Authenticate as **Student A** and **Student B** (`authenticated` role):
   - Confirm `PATCH /rest/v1/test_attempts` and `PATCH /rest/v1/test_answers` fail with PostgreSQL permission denied (`REVOKE INSERT, UPDATE, DELETE`).
   - Confirm Student A querying `test_attempts` or calling `get_mock_attempt_review` on Student B's `attempt_id` returns 0 rows / raises unauthorized exception.
   - Confirm direct `SELECT` on `questions` / `question_options` cannot access `explanation`, `verified_answer_key`, `is_correct`, or `match_pair_key`.
   - Confirm calling `clone_mock_test` as Student returns admin authorization error.
2. Scheduled Cutoff Test:
   - Attempt `start_mock_attempt` before `available_from` -> expect rejection.
   - Join 10 minutes before `available_until` on a 60-minute scheduled mock -> verify `expires_at = available_until`.
   - Call `save_mock_answer` 1 second after `expires_at` -> expect rejection.
3. Immutability Trigger Test:
   - Start 1 attempt on a published mock; as Admin try `UPDATE mock_tests SET duration_minutes = 120` -> expect immutability exception.
   - As Admin update `status = 'archived'` or `answer_release_policy = 'manual_release'` + `answers_released_at` -> expect success.
   - Call `clone_mock_test` as Admin -> verify new `draft` copy includes sections & question links and `cloned_from_id` points to original mock.
