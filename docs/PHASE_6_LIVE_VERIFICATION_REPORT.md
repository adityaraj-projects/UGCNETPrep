# NETPrep – Phase 6 Live Verification Report
## Final Database, Migration 0018 & Multi-User Gate Check

**Gate Decision:** **B. CONDITIONALLY APPROVED** — *Local implementation complete; live PostgreSQL & multi-JWT verification remain pending due to absent database runtime.*

---

## 1. Environment Inspection (Database Availability)

Checked directly on `2026-12-16` in `C:\Users\LALIT\Desktop\NETPrep`:
- `.env` / `.env.local`: **Absent** (only `.env.example` exists).
- `psql`: **Not installed (`False`)**
- `supabase` CLI: **Not installed (`False`)**
- `docker`: **Not installed (`False`)**
- `pg_ctl`: **Not installed (`False`)**
- Live Supabase URL / credentials: **Not configured**.

**Honesty Boundary:** Because no PostgreSQL engine or live Supabase project exists in this environment, **0 real PostgreSQL migration runs, 0 multi-user JWT/RLS queries, and 0 end-to-end headless browser tests against Supabase** were executed. Every runtime PostgreSQL check in Sections 2–4 of the gate specification remains **PENDING LIVE SUPABASE**.

---

## 2. Independent Migration 0018 Specific Review — Defect Caught & Fixed

Inspecting `supabase/migrations/0018_phase6_audit_remediation.sql` against `0014`–`0017` uncovered **1 Critical/High SQL scoping regression (`P6-GATE-01`)**, which was remediated immediately prior to sign-off:

- **`P6-GATE-01` (Critical/High — Caught & Remediated Locally):**
  - **File & Lines:** `supabase/migrations/0018_phase6_audit_remediation.sql` lines 16, 28, 46 (`mock_tests_published_read`, `mock_test_sections_read`, `mock_test_questions_read`).
  - **Root Cause:** Unqualified `id` in `WHERE ta.mock_test_id = id` (`mock_tests_published_read`) and unqualified `mock_test_id` in `WHERE ta.mock_test_id = mock_test_id` (`mock_test_sections_read`, `mock_test_questions_read`) shadowed onto inner table `public.test_attempts ta` (`ta.id` and `ta.mock_test_id`) under PostgreSQL column-resolution rules.
  - **Actual Impact (Pre-Fix):**
    1. `mock_tests_published_read` evaluated `ta.mock_test_id = ta.id` (false), failing to restore archived mock visibility for historical attempts.
    2. `mock_test_sections_read` and `mock_test_questions_read` evaluated `ta.mock_test_id = ta.mock_test_id` (tautologically `TRUE` for any student owning >= 1 row in `test_attempts`), allowing an authenticated student with any prior attempt to read section structures and question memberships of unpublished (`draft`) or pre-window (`scheduled`) mock tests.
  - **Remediation:** Explicitly table-qualified outer references (`public.mock_tests.id`, `public.mock_test_sections.mock_test_id`, `public.mock_test_questions.mock_test_id`) in [0018_phase6_audit_remediation.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0018_phase6_audit_remediation.sql) lines 14–56.
  - **Verification Evidence:** Static SQL check passed (`0018 qualified mock_tests.id: True`, `0018 qualified mock_test_sections.mock_test_id: True`, `0018 qualified mock_test_questions.mock_test_id: True`). Live PostgreSQL execution pending.

All other `0018` remediations verified statically:
- `save_mock_answer` rejects non-object `p_submitted_answer` (`jsonb_typeof(v_safe_payload) <> 'object'`) and assigns `current_section_id` authoritatively from server `v_q_section_id`.
- `submit_mock_attempt` checks `jsonb_typeof(... -> 'pairs') = 'object'` and deduplicates trimmed uppercase non-empty keys (`exp_pairs` / `sub_pairs`) identically to TypeScript `questionEvaluation.ts`.
- Explicit `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon` and `GRANT EXECUTE ON FUNCTION ... TO authenticated` re-applied on replaced RPCs; both functions preserve `SECURITY DEFINER` and `SET search_path = public`.
- Verified `0015` column-level `SELECT` restrictions on `questions` (omits `explanation`), `question_options` (omits `is_correct`, `match_pair_key`), and `previous_year_questions` (omits `verified_answer_key`) remain untouched and intact.

---

## 3. Honest Classification of All Verification Tests Executed After Final Edit

- **`vitest run`**: **15/15 files passed, 70/70 tests passed**
- **`oxlint`**: **0 errors** (3 pre-existing warnings), 121 files scanned
- **`tsc -b && vite build`**: **Passed** (`dist/assets/index-BSE723MW.js`, 3.10s)
- **SQL Static Checks (`0001`–`0018`)**: **Passed** across all 18 files

| Test Category | Executed Count | Exact Files | Honest Scope & Limitations |
|---|---|---|---|
| **1. Pure Unit Tests** | 38 tests (7 files + shuffle unit) | `phase2Validation.test.ts` (4), `phase3.test.ts` (4), `phase4.test.ts` (4), `phase5.test.ts` (7), `phase5Hardening.test.ts` (6), `phase6.test.ts` (7), `progress.test.ts` (3), plus `deterministicMockShuffle` & helpers | Runs directly against real TypeScript logic (5-state NTA palette, 7-format evaluator + tolerances + negative/partial marking, mock analytics isolation, Zod schemas). |
| **2. Mocked Service Tests** | 19 tests (4 files) | `supabaseServices.test.ts` (5), `phase3Services.test.ts` (4), `phase4Services.test.ts` (4), `phase5Services.test.ts` (5), `phase6Services.test.ts` (4 RPC/client tests) | Stubs `supabase.from` / `supabase.rpc` in Vitest to verify request shapes, column whitelists, and error handling. Does **not** execute PostgreSQL triggers, RLS, or PL/pgSQL. |
| **3. Component Integration Tests (RTL / JSDOM)** | 12 tests (3 files) | `StudentPracticeSessionAutosave.test.tsx` (1), `StudentMockSimulator.test.tsx` (3), `AppRoutes.test.tsx` (8) | Uses JSDOM + mocked Supabase/service calls to verify CBT palette updates, section lock, reload index recovery, immediate expired auto-submit, and RBAC demo routes. |
| **4. Real PostgreSQL Tests** | **0** | None (`psql`/`supabase`/`docker` unavailable) | Pending deployment to Supabase / PostgreSQL. |
| **5. Multi-User JWT/RLS Tests** | **0** | None (no configured Supabase Auth users) | Pending live verification with separate Student A, Student B, and Admin JWT sessions. |
| **6. End-to-End Browser Tests** | **0** | None against live backend | Pending Playwright/browser E2E against live Supabase + deployed Vite build. |
