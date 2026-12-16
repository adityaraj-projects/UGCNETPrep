# NETPrep – Phase 6 SQL Verification Script Corrections

**Audit Target:** [PHASE_6_MULTI_USER_SECURITY_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md)  
**Correction Date:** 2026-12-16  
**Status:** Corrected script authored and cross-checked against migrations `0001`–`0018`; **live owner execution against Supabase remains Pending**.

---

## 1. Critical False-Positive Bug Fixed (`clone_mock_test` & Exception Swallowing)

### Historical Defective Pattern (Present in `048d080` Lines 87–92; Replaced in `dbb7d0a` & `1aee2a3`)
*(Non-executable historical bug example — do NOT run; kept only to document why the original script failed audit):*
```text
-- HISTORICAL BUGGY SNIPPET (REMOVED FROM PHASE_6_MULTI_USER_SECURITY_REPORT.md):
-- PERFORM public.clone_mock_test(gen_random_uuid(), 'Hack');
-- RAISE EXCEPTION 'SECURITY FAILURE: Student executed clone_mock_test';
-- EXCEPTION WHEN raise_exception THEN NULL;
```
- **Why It Produced a False Positive:** `RAISE EXCEPTION 'SECURITY FAILURE: ...'` raises PostgreSQL SQLSTATE `P0001` (`raise_exception`), which was immediately caught and ignored by `EXCEPTION WHEN raise_exception THEN NULL;` inside the very same `BEGIN ... EXCEPTION` block. Even if a student successfully executed `clone_mock_test`, the test passed silently. Similarly, any unrelated runtime error (e.g., `'Source mock test not found'`) also raised `P0001` and passed silently!
- **Sibling `DO $$` Blocks Audited & Verified Fixed:** All 11 negative tests (`3b` `questions.explanation`, `3c` `question_options.is_correct`, `3d` `UPDATE test_attempts`, `3e` `INSERT test_attempts`, `3f` `UPDATE test_answers` & `INSERT test_answers`, `3g` `INSERT user_roles`, `3h` `clone_mock_test`, `4b` cross-student `save_mock_answer` & `submit_mock_attempt`, and `5` immutability trigger) wrap **only** the statement under test in an inner `BEGIN ... EXCEPTION ... END;` block and execute `IF NOT v_denied THEN RAISE EXCEPTION 'SECURITY FAILURE: ...'; END IF;` (or `IF NOT v_locked`) strictly **outside** the exception handler — matching [PHASE_6_MULTI_USER_SECURITY_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md) Section 4 identically.

### Corrected Pattern Used Across All Negative Security Assertions
1. **Expected Permission Denial:** Caught specifically via `WHEN insufficient_privilege` (SQLSTATE `42501`) or exact expected error message match (`GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT`), setting `v_denied := TRUE`.
2. **Unrelated Errors:** Any other exception re-raises immediately (`RAISE EXCEPTION 'UNEXPECTED SQL ERROR ...'`), failing the script instead of masking broken queries or missing fixtures.
3. **Unexpected Success:** Evaluated strictly outside the inner `BEGIN ... EXCEPTION ... END;` block (`IF NOT v_denied THEN RAISE EXCEPTION 'SECURITY FAILURE: ...'; END IF;`), guaranteeing an unblocked call cannot be swallowed.

---

## 2. Coverage Expansion Added to the Corrected Script

| Verification Check | Coverage in Original Report | Corrected Coverage |
|---|---|---|
| `clone_mock_test` student denial | Swallowed `P0001` (False Positive) | Exact `'Admin privileges required to clone mock tests'` message check outside assertion scope |
| Direct `UPDATE`/`INSERT` on `test_attempts` & `test_answers` + `user_roles` escalation | Only tested `UPDATE test_attempts` | Tests `UPDATE` & `INSERT` on `test_attempts` & `test_answers`, plus `INSERT user_roles ('super_admin')` under isolated `insufficient_privilege` checks |
| Cross-student `test_attempts` isolation (`A` vs `B`) | Omitted | Symmetric checks: Student B reads `0` rows of A's attempts, Student A reads `0` rows of B's attempts |
| Cross-student `test_answers` isolation (`A` vs `B`) | Omitted | Symmetric checks + cross-student `save_mock_answer` & `submit_mock_attempt` RPC denial |
| `student_topic_progress` ownership (`A` vs `B`) | Omitted | Both students insert progress rows; cross-student `SELECT` counts verified `= 0` and cross-user `UPDATE` affects `0` rows |
| `auth.users` & `0002` `handle_new_user()` + dual JWT claims | Single `claim.sub` only | Verifies `v_profile_cnt = 3` from `handle_new_user()` trigger and sets both `request.jwt.claim.sub` and `request.jwt.claims` |
| `question_answer_keys` protection | Omitted | Verified student `SELECT COUNT(*) FROM public.question_answer_keys = 0` even when Admin has inserted keys |
| Separate Admin functional verification | Stubbed comment only | Tests Admin question/key creation, mock publish, `clone_mock_test`, immutability lock after attempt #1, archival, and historical read by Student A |
| Execution model distinction | Brief note | Explicit section separating PostgreSQL SQL Editor role simulation (`SET LOCAL ROLE`) from real PostgREST HTTP + GoTrue JWT verification |

---

## 3. Execution Boundary & Safety Note
- The entire test runs inside `BEGIN; ... ROLLBACK;` with synthetic UUIDs (`bbbbbbbb-0000-4000-8000-...`) so zero test records remain in PostgreSQL.
- This script was **not** executed live against `rafoyxeodoawqbdhfdgb.supabase.co` from the local workspace (no DB password or `service_role` secret is stored here). Run it directly inside Supabase Dashboard → **SQL Editor**.
