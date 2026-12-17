# NETPrep – Phase 6 Final SQL Execution-Readiness Audit

**Audit Date:** 2026-12-16  
**Repository (`origin`):** `https://github.com/adityaraj-projects/UGCNETPrep.git` *(Prompt noted `aditya-projects/UGCNETPrep`; verified remote owner is `adityaraj-projects`)*  
**Audited Branch & HEAD SHA:** `origin/main` at `55edf01188b4cfc1da84179a6d6ae3a2b6a94448`  
**Audit Target:** `origin/main:docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md` (503 lines total; executable SQL in lines `58–502`)  
**Execution Status:** **NOT EXECUTED** against production or live PostgreSQL (read-only static and schema verification only).

---

## Final Verdict: **SAFE WITH CONDITIONS**

Section 4 of [PHASE_6_MULTI_USER_SECURITY_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md) (`58–502`) is technically accurate against migrations `0001`–`0018`, contains **zero** exception-swallowing bugs across all `7` `DO $$` blocks and `11` negative security assertions, and runs inside a zero-trace `BEGIN; ... ROLLBACK;` transaction. It is safe to run in Supabase Dashboard → **SQL Editor** provided the operational and scope conditions in Section 6 are followed.

---

## 1. Files and Migrations Reviewed Directly

- **GitHub `origin/main` blob (`55edf01188b4cfc1da84179a6d6ae3a2b6a94448`):**
  - `docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md` (lines `1–503`)
- **Database Migrations (`supabase/migrations/0001`–`0018`):**
  - [0001_extensions_and_types.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0001_extensions_and_types.sql) through [0018_phase6_audit_remediation.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0018_phase6_audit_remediation.sql)
- **Reference Tests & Docs:**
  - [rls_verification.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/tests/rls_verification.sql), [PHASE_6_SQL_VERIFICATION_CORRECTIONS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_VERIFICATION_CORRECTIONS.md), [PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md)
- **Supabase Linked Metadata:**
  - `supabase/.temp/postgres-version` (`17.12.0.002`), `supabase/.temp/gotrue-version` (`v2.199.0`)

---

## 2. DO-Block & Assertion-by-Assertion Audit

Every `DO $$` block (`7` total) and every negative assertion (`11` total) in `PHASE_6_MULTI_USER_SECURITY_REPORT.md` was inspected for handler specificity, subtransaction isolation, error-swallowing risk, and expected PostgreSQL SQLSTATE/message matching:

| Block / Check | Lines | Tested Operation / Assertion | Exception Handler & Guard Pattern | Verdict |
|---|---|---|---|---|
| **Pre-step A** | `58–61` | `SELECT` admin role for `hackeraddi2003@gmail.com` | Read-only query as `postgres` | **PASS** *(Run separately; see Condition 1)* |
| **Setup** | `66–79` | `BEGIN;`, synthetic `auth.users` (`...0001`–`...0003`), promote `...0003` to `'admin'` | Executes as `postgres` owner before `SET LOCAL ROLE` | **PASS** |
| **DO #1** | `82–174` | Asserts `v_profile_cnt = 3`; checks `exam_cycles`/`papers`; switches role/JWT to Admin (`...0003`); creates unit/topic fallback if empty; inserts question, options, answer key, mock, section, question link; calls `clone_mock_test` | No `EXCEPTION` handler; any error aborts and triggers failure | **PASS** |
| **DO #2** | `183–199` | Under `SET LOCAL ROLE authenticated` + Student A (`...0001`): calls `start_mock_attempt`, `save_mock_answer` (`["A"]`), inserts `student_topic_progress` | No `EXCEPTION` handler; validates positive Student A workflow | **PASS** |
| **DO #3 (`3a`)** | `214–217` | `SELECT COUNT(*) FROM public.question_answer_keys` = `0` | Blocked by `0011` `question_answer_keys_admin_only` | **PASS** |
| **DO #3 (`3b`, Neg #1)** | `220–231` | `PERFORM explanation FROM public.questions LIMIT 1` | Catches **only** `WHEN insufficient_privilege` (`42501`); `WHEN OTHERS` re-raises `'UNEXPECTED SQL ERROR'`; `IF NOT v_denied` sits outside `BEGIN...EXCEPTION` | **PASS** *(Matches `0015` column-SELECT lockdown)* |
| **DO #3 (`3c`, Neg #2)** | `234–245` | `PERFORM is_correct FROM public.question_options LIMIT 1` | Catches **only** `WHEN insufficient_privilege` (`42501`); `IF NOT v_denied` outside | **PASS** *(Matches `0015` column-SELECT lockdown)* |
| **DO #3 (`3d`, Neg #3)** | `248–261` | `UPDATE public.test_attempts SET total_score = 999, status = 'submitted', expires_at = ...` | Catches **only** `WHEN insufficient_privilege` (`42501`); `IF NOT v_denied` outside | **PASS** *(Matches `0017` `REVOKE UPDATE`)* |
| **DO #3 (`3e`, Neg #4)** | `264–276` | `INSERT INTO public.test_attempts (user_id, mock_test_id, status, total_score)` | Catches **only** `WHEN insufficient_privilege` (`42501`); `IF NOT v_denied` outside | **PASS** *(Matches `0017` `REVOKE INSERT`)* |
| **DO #3 (`3f`, Neg #5)** | `279–290` | `UPDATE public.test_answers SET is_correct = TRUE, marks_awarded = 50` | Catches **only** `WHEN insufficient_privilege` (`42501`); `IF NOT v_denied` outside | **PASS** *(Matches `0017` `REVOKE UPDATE`)* |
| **DO #3 (`3f`, Neg #6)** | `292–304` | `INSERT INTO public.test_answers (attempt_id, question_id, is_correct, marks_awarded)` | Catches **only** `WHEN insufficient_privilege` (`42501`); `IF NOT v_denied` outside | **PASS** *(Matches `0017` `REVOKE INSERT`)* |
| **DO #3 (`3g`, Neg #7)** | `307–319` | `INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), 'super_admin')` | Catches **only** `WHEN insufficient_privilege` (`42501` — PostgreSQL RLS `WITH CHECK` violation SQLSTATE); `IF NOT v_denied` outside | **PASS** *(Matches `0006` `user_roles_super_admin_only`)* |
| **DO #3 (`3h`, Neg #8)** | `322–338` | `PERFORM public.clone_mock_test(v_mock_id, 'Student Hijack')` | Catches `WHEN insufficient_privilege` OR `WHEN OTHERS` only when `MESSAGE_TEXT ILIKE '%Admin privileges required to clone mock tests%'`; other errors re-raise `'UNEXPECTED RPC ERROR'`; `IF NOT v_denied` outside | **PASS** *(Matches `0017` line `853`)* |
| **DO #4 (`4a`)** | `360–386` | Student B (`...0002`) checks `COUNT(*) = 0` on A's `test_attempts`, `test_answers`, `student_topic_progress`; `UPDATE student_topic_progress` `ROW_COUNT = 0` | No `EXCEPTION` handler; enforces strict isolation | **PASS** |
| **DO #4 (`4b`, Neg #9)** | `385–399` | Student B calls `save_mock_answer(v_att_a, ...)` | Catches `WHEN OTHERS` only when `MESSAGE_TEXT ILIKE '%attempt not found or access denied%'`; other errors re-raise; `IF NOT v_denied` outside | **PASS** *(Matches `0018` line `109`)* |
| **DO #4 (`4b`, Neg #10)** | `401–415` | Student B calls `submit_mock_attempt(v_att_a, FALSE)` | Catches `WHEN OTHERS` only when `MESSAGE_TEXT ILIKE '%attempt not found or access denied%'`; other errors re-raise; `IF NOT v_denied` outside | **PASS** *(Matches `0018` line `235`)* |
| **DO #4 (`4c`)** | `418–422` | Student B starts own attempt (`v_att_b`), saves `"B"`, inserts own `student_topic_progress` | Validates independent Student B attempt creation (`uq_test_attempts_active_per_user_mock` is per `(user_id, mock_test_id)`) | **PASS** |
| **DO #5** | `429–453` | Switched to Student A (`...0001`): checks `COUNT(*) = 0` on B's `test_attempts`, `test_answers`, `student_topic_progress`; submits A's attempt and asserts `total_score = 2.00` | Matches `0018` `submit_mock_attempt` scoring (`positive_mark = 2.00`, `ARRAY['A']`) | **PASS** |
| **DO #6 (Neg #11 + Archive)** | `461–484` | Switched to Admin (`...0003`): `UPDATE mock_tests SET duration_minutes = 99` rejected by immutability trigger (`'%cannot be altered after attempts exist%'`); `UPDATE mock_tests SET status = 'archived'` succeeds | `WHEN OTHERS` checks exact `0016` line `159` message; `IF NOT v_locked` sits outside exception block; `status` is permitted by `guard_mock_test_immutability()` | **PASS** |
| **DO #7** | `490–499` | Switched to Student A (`...0001`): `SELECT COUNT(*) FROM public.mock_tests WHERE id = v_mock_id` = `1` | Verifies `0018` `mock_tests_published_read` preserves historical examinee access after archive | **PASS** |
| **Cleanup** | `502` | `ROLLBACK;` | Discards all synthetic users, fixtures, attempts, answers, and progress rows | **PASS** |

---

## 3. Schema, Trigger, Role & RPC Compatibility Results (`0001`–`0018`)

- **Synthetic `auth.users` & `0002` `handle_new_user()` Trigger:**
  - `INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)` provides valid JSON `full_name` strings (`"Student A"`, `"Student B"`, `"Admin Gate"` — all `>= 2` characters, satisfying `profiles_full_name_check` in `0002` line `5`) and unique `.test.local` emails (`profiles.email UNIQUE`).
  - `confirmed_at` (GoTrue `v2.199.0` generated column) is omitted cleanly; nullable `encrypted_password` is omitted cleanly.
  - `on_auth_user_created` (`0002` lines `134–137`) runs `SECURITY DEFINER SET search_path = public`, populating `public.profiles`, default `'student'` in `public.user_roles`, and `public.user_preferences`.
- **Role Transitions & Dual JWT Claim Simulation:**
  - `DO #1` line `115` sets `role = 'authenticated'` via `set_config('role', 'authenticated', true)`, and line `183` sets `SET LOCAL ROLE authenticated;`. Because `SESSION_USER` in Supabase SQL Editor is `postgres` (which holds membership in `authenticated`), both transitions succeed cleanly without losing role-switch authority.
  - Every simulated identity switch (`116–117`, `184–185`, `344–345`, `426–427`, `458–459`, `487–488`) sets **both** `request.jwt.claim.sub` and `request.jwt.claims` JSON (`{"sub":"...","role":"authenticated"}`), ensuring `auth.uid()` compatibility across PostgreSQL/GoTrue versions.
- **Enums, Tables, Constraints & Triggers Verified:**
  - `public.question_type`: `'single_correct'` (`0001` line `61`).
  - `public.topic_mastery_status`: `'in_progress'`, `'completed'` (`0001` lines `49–50`).
  - `public.questions`: `source_type = 'verified_practice'`, `difficulty_level = 'moderate'`, `marks = 2.00`, `negative_marks = 0.50`, `status = 'published'` satisfy `0004`, `0012`, and `0014` (`chk_ai_draft_requires_verification`). Even though `0015` revoked `SELECT (explanation)` from `authenticated`, `0015` line `42` grants `INSERT` at table level and `RETURNING id` only reads granted `id`.
  - `public.mock_tests`, `public.mock_test_sections`, `public.mock_test_questions`: all columns, `CHECK` constraints (`test_mode = 'paper_1'`, `duration_minutes = 30`, `total_marks = 2.00`, `positive_mark = 2.00`, `schedule_mode` default `'practice'`), and `0016` triggers (`guard_mock_test_immutability`, `guard_mock_child_immutability`) match.
- **RPC Signatures Verified:**
  - `public.clone_mock_test(UUID, TEXT)` (`0017` line `835`)
  - `public.start_mock_attempt(UUID)` (`0017` line `515`)
  - `public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER)` (`0018` line `69`)
  - `public.submit_mock_attempt(UUID, BOOLEAN)` (`0018` line `179`)

---

## 4. Transaction Safety Analysis

- **Zero-Trace Rollback:** All fixture provisioning (`auth.users`, `user_roles`, optional `syllabus_units`/`syllabus_topics`, `questions`, `question_options`, `question_answer_keys`, `mock_tests` + clone, `mock_test_sections` + clone, `mock_test_questions` + clone, `test_attempts`, `test_answers`, `student_topic_progress`) occurs strictly between `BEGIN;` (line `66`) and `ROLLBACK;` (line `502`).
- **Transaction-Local State:** All `set_config(..., ..., true)` calls (`role`, `request.jwt.claim.sub`, `request.jwt.claims`, `netprep.test_*`) and `SET LOCAL ROLE authenticated` use transaction-local scope (`is_local = true`), leaving no persistent GUC or role side effects after `ROLLBACK;`.

---

## 5. Identified Non-Blocking Risks & Coverage Boundaries

| ID | Category | Exact Line / Target | Explanation & Impact |
|---|---|---|---|
| **COND-01** | SQL Editor UI | Lines `58–66` & `502` | Running `STEP A` (`SELECT`) and `STEP B` (`BEGIN; ... ROLLBACK;`) in one click in Supabase Dashboard SQL Editor displays only the final statement's result (`ROLLBACK;` → `"Success. No rows returned"`), hiding `STEP A`'s admin-role query output. |
| **COND-02** | Seed Precondition | Lines `104–129` | Requires `0007` seed rows (`exam_cycles`, `papers`). If `syllabus_topics` is empty while `PAPER-1-2027` somehow already has `unit_number = 99`, line `122` would hit `uq_syllabus_units_paper_num`. Also, if a prior run inserted `@test.local` emails without `BEGIN; ... ROLLBACK;`, `users_email_partial_key` / `profiles_email_key` would fail on email conflict. |
| **OBS-01** | Coverage Gap | `guard_mock_child_immutability` | Script tests `mock_tests.duration_minutes` lock (`DO #6`), but does not explicitly issue a negative `INSERT`/`UPDATE`/`DELETE` on `mock_test_sections` or `mock_test_questions` after attempts exist. |
| **OBS-02** | Coverage Gap | `get_mock_attempt_review` & Archive Isolation | Script does not test `get_mock_attempt_review` (pre-submit denial, `after_window`/`manual_release` gating, post-submit reveal), `previous_year_questions.verified_answer_key` / `question_options.match_pair_key` column locks, or non-examinee (`Student C`) exclusion from archived mocks. |
| **OBS-03** | Simulation Limit | Section 3 / 4 | `SET LOCAL ROLE` + `set_config` validates PostgreSQL RLS, column grants, triggers, and RPCs — **not** GoTrue authentication, real JWT signing, PostgREST HTTP serialization/status codes, or Supabase Storage signed URLs. |

---

## 6. Execution Conditions Required Before Verdict Applies

1. **Run `STEP A` (`58–61`) separately first** in Supabase Dashboard SQL Editor to inspect `hackeraddi2003@gmail.com`'s `'super_admin'` role before running `STEP B`.
2. **Confirm prerequisites:** Migrations `0001`–`0018` (including `0007` seeds) are applied, and no leftover uncommitted `@test.local` rows exist in `auth.users` or `public.profiles`.
3. **Run `STEP B` (`66–502`) as a single uninterrupted selection.** If any assertion raises an exception mid-execution, run `ROLLBACK;` before retrying.
4. **Follow up with real JWT + HTTP tests:** After `STEP B` passes cleanly, complete real confirmed-user PostgREST/Storage checks (`Student A`, `Student B`, `Admin`) using [PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md) before claiming full end-to-end live verification.
