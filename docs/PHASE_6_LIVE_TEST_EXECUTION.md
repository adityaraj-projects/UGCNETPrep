# NETPrep – Phase 6 Live Verification Test Plan

Execute these 13 reproducible checks **only against your provisioned Supabase / PostgreSQL project** after applying migrations `0001`–`0018`. Every SQL snippet below runs safely inside `BEGIN; ... ROLLBACK;` or via real authenticated JWT API calls from separate accounts (`Student A`, `Student B`, `Admin`).

> **Note:** Record actual command/query outputs when executing; do not check off any test until directly observed on the live database.

---

## 1. Migration Execution & Structural Integrity
Run in Supabase SQL Editor (`postgres`):
```sql
SELECT table_name, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY table_name;

SELECT proname, prosecdef, proconfig
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND proname IN (
    'start_mock_attempt', 'save_mock_answer', 'submit_mock_attempt',
    'get_mock_attempt_review', 'clone_mock_test',
    'guard_mock_test_immutability', 'guard_mock_child_immutability'
  );
```
**Expected:** All 50 `public` tables have `rowsecurity = true`; all 7 functions show `prosecdef = true` and `proconfig = {search_path=public}`.

---

## 2. Student A vs Student B Data Isolation (Live JWT / SQL Impersonation)
1. First run existing Phase 2 isolation suite [rls_verification.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/tests/rls_verification.sql).
2. As **Student A** JWT (`REST GET /rest/v1/test_attempts` & `/rest/v1/test_answers`), start a mock via `start_mock_attempt`, save an answer via `save_mock_answer`.
3. Switch to **Student B** JWT:
   - Query `GET /rest/v1/test_attempts?id=eq.<STUDENT_A_ATTEMPT_ID>` -> **Expected:** `[]` (0 rows).
   - Query `GET /rest/v1/test_answers?attempt_id=eq.<STUDENT_A_ATTEMPT_ID>` -> **Expected:** `[]` (0 rows).
   - Call `POST /rest/v1/rpc/save_mock_answer` with `p_attempt_id = <STUDENT_A_ATTEMPT_ID>` -> **Expected:** Error `Mock test attempt not found or access denied`.
   - Call `POST /rest/v1/rpc/submit_mock_attempt` with `p_attempt_id = <STUDENT_A_ATTEMPT_ID>` -> **Expected:** Error `Mock test attempt not found or access denied`.

---

## 3. Admin Permissions & Privilege Escalation Prevention
- **Student A** calls `POST /rest/v1/rpc/clone_mock_test` -> **Expected:** Error `Admin privileges required to clone mock tests`.
- **Student A** sends `POST /rest/v1/mock_tests` or `PATCH /rest/v1/user_roles` -> **Expected:** PostgreSQL RLS permission failure (`42501`).
- **Admin** calls `clone_mock_test` & creates/publishes a mock test via `/admin/mocks` -> **Expected:** Persists cleanly and logs `admin_activity_logs`.

---

## 4. Protected Answer-Key & Privilege Lockdown Verification
As **Student A** JWT:
1. Direct query `GET /rest/v1/question_answer_keys?select=*` -> **Expected:** `[]` (`0` rows via `question_answer_keys_admin_only`).
2. Direct query `GET /rest/v1/questions?select=id,explanation` -> **Expected:** PostgreSQL permission denied (`42501`) on column `explanation` (`0015`).
3. Direct query `GET /rest/v1/question_options?select=id,is_correct,match_pair_key` -> **Expected:** PostgreSQL permission denied (`42501`) (`0015`).
4. Call `get_mock_attempt_review(<IN_PROGRESS_ATTEMPT_ID>)` before submission -> **Expected:** Error `Answer key review is locked until the mock attempt is submitted`.
5. On a mock with `answer_release_policy = 'manual_release'` and `answers_released_at = NULL`, call `get_mock_attempt_review(<SUBMITTED_ATTEMPT_ID>)` -> **Expected:** Error `Detailed answers have not been released by the administrator yet`.

---

## 5. Mock Archival & Historical Access (`0018` Qualification Check)
1. **Student A** completes an attempt on **Published Mock M1**.
2. **Admin** creates **Draft Mock M2** (`status = 'draft'`) and **Archived Mock M3** (`status = 'archived'`, never attempted by Student A), and updates **Mock M1** to `status = 'archived'`.
3. As **Student A** JWT:
   - Query `GET /rest/v1/mock_tests?id=eq.<M1_ID>`, `mock_test_sections?mock_test_id=eq.<M1_ID>`, `mock_test_questions?mock_test_id=eq.<M1_ID>` -> **Expected:** Returns M1 rows cleanly (historical scorecard loads).
   - Query M2 (`draft`) and M3 (`archived` without Student A attempt) across all 3 tables -> **Expected:** `0` rows (`P6-GATE-01` verified).

---

## 6. All Seven Question Formats & Malformed Payload Guard
Create a live draft mock containing 1 published question per format with `positive_mark = 4`, `negative_mark = 1`, `negative_marking_enabled = true` (plus `multiple_correct` configured as `partial_credit` with keys `["A","C"]`, and `numerical` with `value = 12.5, tolerance = 0.05`):
1. `single_correct`: Submit correct -> `+4.00`; submit wrong -> `-1.00`.
2. `multiple_correct` (`partial_credit`): Submit `["A"]` -> `+2.00`; submit `["A","D"]` -> `-1.00`; submit `["A","C"]` -> `+4.00`.
3. `match_following`:
   - Submit valid matching pairs `{"a":" 2 ","b":"1"}` -> `+4.00`.
   - Submit malformed `save_mock_answer` payload `'[]'::jsonb` -> **Expected:** Rejected cleanly (`JSON object required`).
   - Submit `{"pairs": []}` or `{"pairs": {"A": "2", "B": ""}}` via SQL edge test -> **Expected:** Does **NOT** crash `submit_mock_attempt`; grades as incorrect (`-1.00`) safely (`P6-AUD-02`).
4. `assertion_reason`: Submit matching label -> `+4.00`.
5. `statement_based`: Submit matching label -> `+4.00`.
6. `sequence_ordering`: Submit exact order array -> `+4.00`; swapped order -> `-1.00`.
7. `numerical`: Submit `"12.55"` (boundary) -> `+4.00`; `"abc"` -> controlled incorrect `-1.00` without SQL error.

---

## 7. Server-Side Grading & Direct Score Tampering Prevention
As **Student A** JWT:
1. Attempt `PATCH /rest/v1/test_attempts?id=eq.<ATTEMPT_ID>` with `{"total_score": 300, "status": "submitted"}` -> **Expected:** PostgreSQL `42501` permission denied (`REVOKE UPDATE` in `0017`).
2. Attempt `PATCH /rest/v1/test_answers?attempt_id=eq.<ATTEMPT_ID>` with `{"is_correct": true, "marks_awarded": 100}` -> **Expected:** PostgreSQL `42501` permission denied.
3. Confirm final `total_score`, `max_marks`, `percentage_pct`, and `section_breakdown` match authoritative RPC calculations in PostgreSQL.

---

## 8. Timer Recovery, Refresh & Expiry Auto-Submit
1. Open `/student/mocks/:attemptId` in Chrome, answer Q1 & navigate to Q3 (`current_question_index = 2`), wait for `Autosaved` badge.
2. Refresh browser (`F5`) -> **Expected:** Resumes directly at Q3 with remaining countdown computed from PostgreSQL `expires_at` (`P6-AUD-03`).
3. Disconnect network, answer Q4 (shows `Offline — saved locally & queued to sync`), reconnect -> **Expected:** Queued draft syncs to `test_answers`.
4. Let countdown hit `00:00` (or reconnect after expiry) -> **Expected:** `submit_mock_attempt(p_attempt_id, TRUE)` persists `status = 'auto_submitted'`.
5. Try calling `save_mock_answer` after `expires_at` -> **Expected:** Auto-submits attempt and raises expiry notice (`400`/exception).

---

## 9. Duplicate Submissions
Execute `submit_mock_attempt` twice sequentially and concurrently (2 browser tabs or Promise.all):
- **Expected:** Row lock (`FOR UPDATE`) ensures single scoring pass; second response returns `"already_submitted": true` without modifying `total_score` or `submitted_at`.

---

## 10. Concurrent / Out-of-Order Answer Saves & Multi-Tab Behavior
1. Rapidly toggle options across Q1 -> Q2 -> Q3 and click `Submit Exam` immediately before debounce fires -> **Expected:** Pre-submission flush sends all dirty local drafts before calling `submit_mock_attempt`.
2. Open two tabs on the same `attemptId`: confirm server retains valid `ON CONFLICT (attempt_id, question_id)` upsert and reloads consistent server state.

---

## 11. Scheduled Mock Cutoff & Late Join (`LEAST` Rule)
1. **Admin** creates a scheduled mock with `duration_minutes = 60`, `available_from = NOW() + 5 min`, `available_until = NOW() + 10 min`.
2. **Student A** attempts to start before `available_from` -> **Expected:** Rejected (`Scheduled mock test opens at ... UTC`).
3. Wait until 2 minutes before `available_until` and start -> **Expected:** `attempt.expires_at` equals `available_until` (`LEAST(started_at + 60m, available_until)`), giving ~2 minutes remaining rather than 60.
4. **Student B** attempts to start after `available_until` -> **Expected:** Rejected (`Scheduled mock test availability window has closed`).

---

## 12. Section Navigation & Sequential Lock Restrictions
1. Create a 2-section mock with `allow_section_switching = false`.
2. **Student A** answers Section 1 Q1, clicks Next into Section 2 Q2, and refreshes (`F5`) -> **Expected:** Reloads on Q2, Section 1 palette buttons & Previous button are disabled, and direct RPC call attempting to save Section 1 Q1 raises `Backward section switching is restricted`.

---

## 13. Historical Immutability, Cloning & Scorecard Separation
1. Once Student A has Attempt #1 on Mock M1, **Admin** attempts to change `duration_minutes` or remove a question in `/admin/mocks` -> **Expected:** Blocked by `trg_guard_mock_test_immutability` / `trg_guard_mock_questions_immutability`.
2. **Admin** clicks `Clone` -> **Expected:** Creates editable `draft` copy with remapped `mock_test_sections` & `mock_test_questions` (`cloned_from_id` set).
3. Verify `/student/mocks` Analytics tab displays Mock scores/trends independently from `/student/analytics` (Phase 5 Practice) and `/student/practice` (Phase 4 PYQs).
