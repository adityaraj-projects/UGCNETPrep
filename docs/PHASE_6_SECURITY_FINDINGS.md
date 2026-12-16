# NETPrep – Phase 6 Security Findings Register

**Audit Scope:** Migrations `0016`–`0018`, `mockTestService.ts`, `mockAttemptService.ts`, `StudentMockSimulatorPage.tsx`, `StudentMocksHubPage.tsx`, `AdminMockBuilderPage.tsx`, `StudentDashboardPage.tsx`.

---

## Findings Catalog

### `P6-AUD-01` — Archived Mock Tests Lock Out Historical Student Scorecards & Reviews
- **Severity:** **High**
- **File & Lines:** `supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql` lines 9–48; `src/services/mockAttemptService.ts` lines 78–91.
- **Reproduction Scenario:**
  1. Student A completes Attempt #1 on Published Mock M.
  2. Admin archives Mock M (`status = 'archived'`) after the exam cycle ends.
  3. Student A opens `/student/mocks/<attemptId>` (`fetchMockAttemptDetail`), which queries `mock_tests`, `mock_test_sections`, and `mock_test_questions`.
- **Actual Impact:** RLS `mock_tests_published_read` rejected non-admin `SELECT` whenever `status <> 'published'`, breaking historical scorecards and answer review for past examinees.
- **Recommended Fix:** Update `mock_tests_published_read`, `mock_test_sections_read`, and `mock_test_questions_read` to permit `SELECT` when an existing `test_attempts` record belongs to `auth.uid()`.
- **Verification Evidence:** Fixed in [0018_phase6_audit_remediation.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0018_phase6_audit_remediation.sql) lines 7–56; verified via SQL static check (`0018 Archive historical read fix: True`). **Live multi-JWT execution pending.**

---

### `P6-AUD-02` — Unchecked Non-Object JSONB & Duplicate/Blank Pairs Crash `submit_mock_attempt`
- **Severity:** **High**
- **File & Lines:** `supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql` lines 265–279 (`match_following`), lines 735–756 (`save_mock_answer`).
- **Reproduction Scenario:**
  1. Authenticated caller invokes `save_mock_answer` with malformed JSON (`p_submitted_answer := '{"pairs": []}'::jsonb` or `'[]'::jsonb`) for a `match_following` question.
  2. On submission, `submit_mock_attempt` executes `jsonb_each_text(COALESCE(v_rec.submitted_answer -> 'pairs', '{}'::jsonb))`.
- **Actual Impact:** PostgreSQL throws an uncaught runtime exception (`cannot call jsonb_each_text on an array`), rolling back `submit_mock_attempt` and preventing grading for the entire mock attempt; additionally, empty string values in partial match entries skew `v_sub_pairs_count`.
- **Recommended Fix:** Enforce `jsonb_typeof(v_safe_payload) = 'object'` in `save_mock_answer`, sanitize `submitted_answer` shape in `submit_mock_attempt`, wrap `-> 'pairs'` in `CASE WHEN jsonb_typeof(...) = 'object'`, and deduplicate trimmed uppercase non-empty pairs.
- **Verification Evidence:** Fixed in [0018_phase6_audit_remediation.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0018_phase6_audit_remediation.sql) lines 90–94 & 296–329; verified via SQL static check (`0018 Non-object JSONB guard: True`). **Live PostgreSQL test pending.**

---

### `P6-AUD-03` — Client `p_current_section_id` Trust, Reload Index Reset & Offline Deadline Auto-Submit Lockout
- **Severity:** **High**
- **File & Lines:** `supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql` line 759; `src/pages/student/StudentMockSimulatorPage.tsx` lines 98, 120, 364–401, 457–480.
- **Reproduction Scenario:**
  1. Student on a sequential-section mock (`allow_section_switching = FALSE`) advances to Section 2 (`Q2`) and refreshes the browser: `currentIndex` reset to `0` (`Q1`), displaying Section 1 even though server rejected saves.
  2. Timer expires (`diff === 0`) while offline: `autoSubmittedRef.current = true` remained stuck `true` after `submitMutation` failed, never retrying when network reconnected.
  3. `save_mock_answer` accepted client `p_current_section_id` directly in `UPDATE test_attempts`.
- **Actual Impact:** Examinees lost resume position, hit contradictory section lock states on reload, or missed automatic submission recovery on transient network drops at deadline.
- **Recommended Fix:** Derive `current_section_id` strictly from server `v_q_section_id` inside `save_mock_answer`; hydrate `currentIndex` from `attempt.current_question_index` on simulator load; block backward section jumps in `navigateToQuestion`; reset `autoSubmittedRef` on `onError` and attach `online` auto-submit retry listener.
- **Verification Evidence:** Fixed in [0018_phase6_audit_remediation.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0018_phase6_audit_remediation.sql) lines 155–160 and [StudentMockSimulatorPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentMockSimulatorPage.tsx); verified by two new RTL tests in [StudentMockSimulator.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentMockSimulator.test.tsx) (`3/3` passing).

---

### `P6-AUD-04` — Admin Read Visibility Omitted from `test_attempts_own_select`
- **Severity:** **Medium**
- **File & Lines:** `supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql` lines 55–58 vs `0006_row_level_security.sql` lines 280–283.
- **Reproduction Scenario:** Admin queries `test_attempts` to inspect aggregate attempt counts/operations; `test_attempts_own_select` filtered strictly `auth.uid() = user_id`, blocking Admin read access that Phase 2 previously permitted (`OR public.is_admin()`).
- **Actual Impact:** Admin progress/attempt monitoring could not read non-answer `test_attempts` summaries.
- **Recommended Fix:** Restore `auth.uid() = user_id OR public.is_admin()` on `test_attempts_own_select` while keeping `test_answers_own_select` strictly owner-only (`auth.uid() = user_id`).
- **Verification Evidence:** Fixed in [0018_phase6_audit_remediation.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0018_phase6_audit_remediation.sql) lines 59–62. **Live Admin vs Student JWT verification pending.**

---

### `P6-AUD-05` — `shuffle_questions` Configuration Ignored During CBT Execution
- **Severity:** **Medium**
- **File & Lines:** `src/services/mockAttemptService.ts` lines 85–89, 159–165.
- **Reproduction Scenario:** Admin creates a mock with `shuffle_questions = true`; students see questions in fixed global `sort_order`.
- **Actual Impact:** Randomization setting in Admin Mock Builder had no runtime effect.
- **Recommended Fix:** Apply deterministic per-section FNV-1a seeded shuffle (`deterministicMockShuffle(questions, attempt.id)`) preserving section grouping order and page-reload consistency per attempt.
- **Verification Evidence:** Fixed in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) lines 68–97 & 193–204; verified by new unit test in [phase6Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase6Services.test.ts).

---

### `P6-AUD-06` — Dashboard Query Key Mismatch & Static Scheduled Clock Snapshot
- **Severity:** **Medium**
- **File & Lines:** `src/pages/student/StudentDashboardPage.tsx` lines 142–150; `src/pages/student/StudentMocksHubPage.tsx` line 49.
- **Reproduction Scenario:** Student completes a mock and navigates back to `/student`: dashboard cached old `mock_attempts` key instead of invalidated `test_attempts` key; leaving `/student/mocks` open past `available_from` kept `"Not Open Yet"` frozen until full page reload.
- **Actual Impact:** Stale UI counts right after mock submission or scheduled start time.
- **Recommended Fix:** Unify dashboard React Query keys to `['student', 'test_attempts', user?.id]` / `['student', 'test_answers_meta', user?.id]` and refresh `mountNowMs` every 30s on `StudentMocksHubPage`.
- **Verification Evidence:** Fixed in [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) lines 143–153 and [StudentMocksHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentMocksHubPage.tsx) lines 49–55; lint/build clean.

---

### `P6-AUD-07` — Exact Halfway Decimal Rounding & Multi-Tab Simultaneous Draft Editing Semantics
- **Severity:** **Low**
- **File & Lines:** `supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql` line 369; `src/lib/questionEvaluation.ts` line 218; `src/pages/student/StudentMockSimulatorPage.tsx` lines 96–119.
- **Explanation:**
  1. For `multiple_correct` with `partial_credit`, PostgreSQL `ROUND(numeric, 2)` rounds half-away-from-zero (`0.125 -> 0.13`), matching JS `.toFixed(2)` on non-float-skewed binary numbers, though rare binary float representations can round differently if odd fractional marks like `1.005` are configured. Standard UGC NET marks (`2` or `4` per 2–4 options) produce exact decimals (`0.50`, `1.00`, `2.00`).
  2. Opening the exact same `attemptId` simultaneously in two browser tabs causes independent per-tab `latestSeqRef` counters with last-writer-wins upsert semantics on `save_mock_answer` (`response_time_seconds` accumulates incrementally). Cross-tab state synchronizes cleanly on reload via server DB fetch.
- **Status:** Documented operational boundary; server scoring authority remains unaffected.
