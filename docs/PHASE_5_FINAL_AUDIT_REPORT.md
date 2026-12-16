# NETPrep – Phase 5 Final Pre-Phase-6 Audit Report

**Audit Date:** 2026-12-16  
**Scope:** Phase 5 Advanced MCQ Practice Engine & Intelligent Question Bank System (Migrations `0012`–`0013`, TypeScript evaluation, practice sessions, analytics, Admin Question Bank CRUD & bulk import, automated verification gates).  
**Constraint:** Inspection & verification only — no Phase 6 features were started and no application features were rebuilt during this audit.

---

## Executive Summary Matrix

| Audit Area | `PASS` | `ISSUE FOUND` | `PARTIALLY VERIFIED` | `PENDING LIVE SUPABASE` |
| --- | :---: | :---: | :---: | :---: |
| 1. Database Security (`0012` & `0013`) | 3 | 3 | 1 | 2 |
| 2. Question Evaluation (TS vs SQL) | 2 | 4 | 1 | 1 |
| 3. Practice Session Integrity | 2 | 4 | 1 | 1 |
| 4. Analytics Integrity | 3 | 1 | 1 | 1 |
| 5. Admin Question Bank | 2 | 3 | 1 | 1 |
| 6. Automated Tests, Build, Lint & SQL Checks | 4 | 0 | 0 | 1 |

**Gate Recommendation Before Phase 6:** Fix the **High** severity issues (**ISSUE-1**, **ISSUE-4**, **ISSUE-5**, **ISSUE-8**) and apply a hardening migration (`0014`) + session autosave fix before sharing `questions`, `question_answer_keys`, and evaluation patterns with Phase 6 Mock Examinations.

---

## 1. Database Security (`0012` & `0013`)

### Findings Summary

- **PASS — RLS Enabled on All 7 Phase 5 Tables**  
  Verified statically and by inspection of [0012_phase5_question_bank_practice_engine.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0012_phase5_question_bank_practice_engine.sql) and [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql) lines 3–9: `practice_sessions`, `practice_session_questions`, `practice_session_answers`, `question_bookmarks`, `student_practice_preferences`, `question_import_jobs`, and `question_import_errors` all have `ENABLE ROW LEVEL SECURITY`.

- **PASS — Fixed `search_path`, `auth.uid()`, and Session Ownership Inside RPCs**  
  Verified in [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql) lines 62–375: all three `SECURITY DEFINER` RPCs (`save_practice_answer`, `submit_practice_session`, `get_practice_session_review`) declare `SET search_path = public`, reject `v_user_id IS NULL`, and validate `WHERE id = p_session_id AND user_id = v_user_id`.

- **PASS — Strict Admin Protection on Answer Keys & Bulk Import Audit Logs**  
  Verified in [0011_phase4_rls_storage_rpc.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0011_phase4_rls_storage_rpc.sql) lines 38–41 (`question_answer_keys_admin_only`) and [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql) lines 48–56 (`question_import_jobs_admin_only`, `question_import_errors_admin_only`): all enforce `public.is_admin()`.

- **ISSUE FOUND (`ISSUE-1`) — Direct Client Mutation Allowed on Score/Status Columns via `FOR ALL` Policies**
  - **Severity:** **HIGH**
  - **File:** [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L12-L35)
  - **Affected SQL Objects:** Policies `practice_sessions_own` and `practice_session_answers_own`.
  - **Explanation:** Both policies grant `FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)` without restricting columns or limiting direct table `UPDATE`/`INSERT`. A student holding a valid JWT can bypass the UI and send direct PostgREST `PATCH` requests to overwrite `marks_obtained`, `max_marks`, `accuracy_pct`, `correct_count`, `status`, or `expires_at` on `practice_sessions`, or `is_correct` and `marks_awarded` on `practice_session_answers`.
  - **Recommended Fix:** Restrict `practice_session_answers` to `FOR SELECT` only for students (forcing all writes through `save_practice_answer` and `submit_practice_session` `SECURITY DEFINER` RPCs), and either move session creation/pause/resume into `SECURITY DEFINER` RPCs or apply column-level `REVOKE UPDATE (...)` on grading/timing columns (`marks_obtained`, `max_marks`, `accuracy_pct`, `correct_count`, `incorrect_count`, `submitted_at`, `expires_at`) on `practice_sessions`.

- **ISSUE FOUND (`ISSUE-2`) — Missing Explicit `REVOKE EXECUTE` / `GRANT EXECUTE` on Phase 5 `SECURITY DEFINER` Functions**
  - **Severity:** **MEDIUM**
  - **File:** [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L62-L375)
  - **Affected SQL Objects:** `public.save_practice_answer`, `public.submit_practice_session`, `public.get_practice_session_review`.
  - **Explanation:** Static SQL inspection confirmed `REVOKE/GRANT count: 0`. PostgreSQL grants `EXECUTE` on newly created functions to `PUBLIC` (including Supabase's `anon` role) by default. Although internal `IF v_user_id IS NULL` guards block execution at runtime, explicit privilege restriction is missing.
  - **Recommended Fix:** Add `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION ... TO authenticated;` for all three functions.

- **ISSUE FOUND (`ISSUE-3`) — Legacy Columns `questions.explanation` and `question_options.is_correct` Readable via Direct PostgREST Select**
  - **Severity:** **MEDIUM**
  - **File:** [0006_row_level_security.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql#L207-L228)
  - **Affected SQL Objects:** Policies `questions_published_read` and `question_options_published_read`.
  - **Explanation:** While [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L68-L69) (`SAFE_QUESTION_COLUMNS`) and [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts#L153) keep `questions.explanation = null` and `question_options.is_correct = false` for newly created items, RLS policies cannot filter columns. A student querying PostgREST directly with `?select=*` on `questions` or `question_options` could read non-null legacy `explanation` or `is_correct` values if any exist.
  - **Recommended Fix:** Issue `REVOKE SELECT (explanation) ON public.questions FROM authenticated, anon;` (if safe after audit of existing views) and `REVOKE SELECT (is_correct) ON public.question_options FROM authenticated, anon;` (granting column access back only via RPCs or `service_role`/Admin RPCs).

- **PARTIALLY VERIFIED — Safe Question Selection in Services**  
  Verified in [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L68-L80) and [phase5Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase5Services.test.ts#L172-L220) (mocked client): client queries use `SAFE_QUESTION_COLUMNS` and omit `is_correct` on options and omit `question_answer_keys`. Direct PostgREST protection depends on applying `ISSUE-3` above.

- **PENDING LIVE SUPABASE — End-to-End RLS & Cross-Student Isolation Runtime Execution**  
  Neither `.env` credentials nor `psql`/`supabase` CLI are present locally, so live multi-JWT RLS execution against PostgreSQL has not been executed.

---

## 2. Question Evaluation (TypeScript vs. PostgreSQL RPC)

### Format-by-Format & Edge-Case Comparison

- **PASS — Positive/Negative Marking, `all_or_nothing`, `partial_credit` Formula, Numerical Tolerance, Duplicate Submission Labels & Score Bounds in TypeScript**  
  Verified by 7 tests in [phase5.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase5.test.ts) covering positive marking, negative marking (with `negativeMarks > 0 ? -negativeMarks : 0` avoiding `-0`), fractional `partial_credit` (`ROUND(marks * k / n, 2)`), `all_or_nothing`, numerical tolerance, empty responses, invalid option labels, duplicate labels (`Set`), and maximum score bounds.

- **PASS — `question_options` Uniqueness Constraint**  
  Verified in [0004_content_and_assessments.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0004_content_and_assessments.sql#L92): `CONSTRAINT uq_question_option_label UNIQUE (question_id, option_label)` prevents duplicate option labels per question in PostgreSQL.

- **ISSUE FOUND (`ISSUE-4`) — PostgreSQL RPC Diverges from TypeScript on `match_following`, `sequence_ordering`, and Label Normalization**
  - **Severity:** **HIGH**
  - **Files:** [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L230-L279) vs. [questionEvaluation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/questionEvaluation.ts#L69-L166)
  - **Affected Objects:** `public.submit_practice_session` vs. `evaluateQuestionResponse`.
  - **Explanation:** Three concrete divergences exist between immediate TypeScript preview and final server grading:
    1. **Case & whitespace normalization:** TS (`normalizeLabelArray`, L28; `match_following`, L78; `sequence_ordering`, L91–94) applies `.trim().toUpperCase()`, whereas SQL compares raw `jsonb_array_elements_text` and raw JSONB `(submitted_answer -> 'pairs') = (structured_answer -> 'pairs')` case-sensitively.
    2. **`sequence_ordering` fallback:** TS falls back to `correctOptionLabels` when `structuredAnswer.sequence` is absent (L91), whereas SQL checks only `structured_answer -> 'sequence'` (L235). If an Admin saves sequence labels in `correct_option_labels` without duplicating them into `structured_answer.sequence`, TS marks it correct in immediate review while SQL grades it incorrect (`0` / negative) on final submission!
    3. **Numeric `negative_marks` NULL-safety:** While `questions.negative_marks` has a default of `0`, SQL lacks `COALESCE(v_rec.negative_marks, 0)`.
  - **Recommended Fix:** Update `submit_practice_session` in a new migration (`0014`) to uppercase/trim labels, perform case-insensitive key/value pair comparison for `match_following`, fallback to `COALESCE(structured_answer -> 'sequence', to_jsonb(correct_option_labels))` for `sequence_ordering`, and store sequences uniformly in both fields on Admin save.

- **ISSUE FOUND (`ISSUE-5`) — Missing Answer Key (`ARRAY[] = ARRAY[]`) Evaluates as Correct in SQL RPC**
  - **Severity:** **HIGH**
  - **File:** [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L267-L278)
  - **Affected SQL Object:** `public.submit_practice_session` (`ELSE` branch).
  - **Explanation:** `practice_session_questions` uses `LEFT JOIN public.question_answer_keys`. If a published question has no `question_answer_keys` row (or `correct_option_labels = '{}'`), `v_expected_labels` is `ARRAY[]::TEXT[]`. If a student triggers `is_answered = TRUE` with `selected_labels: []`, SQL evaluates `ARRAY[] = ARRAY[]` as **`TRUE`** and awards full `marks`, whereas TS (`questionEvaluation.ts` L155) explicitly requires `expected.length > 0`.
  - **Recommended Fix:** Require `COALESCE(array_length(v_expected_labels, 1), 0) > 0` before grading `TRUE` in the SQL `ELSE` branch.

- **ISSUE FOUND (`ISSUE-6`) — Malformed Non-Numeric Input Crashes `submit_practice_session` Transaction in SQL**
  - **Severity:** **MEDIUM**
  - **File:** [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L219-L224)
  - **Affected SQL Object:** `public.submit_practice_session` (`numerical` branch).
  - **Explanation:** `NULLIF(v_rec.submitted_answer ->> 'value', '')::NUMERIC` throws a fatal PostgreSQL `22P02 invalid_text_representation` exception if `'value'` contains non-numeric characters (aborting the entire session submission), whereas TS (`Number(rawVal)`) returns `NaN` and grades safely as incorrect.
  - **Recommended Fix:** Validate numeric syntax via regex (`~ '^-?[0-9]+(\.[0-9]+)?$'`) or catch `invalid_text_representation` in a sub-block (`BEGIN ... EXCEPTION WHEN invalid_text_representation THEN v_submitted_num := NULL; END;`).

- **ISSUE FOUND (`ISSUE-7`) — Floating-Point Precision Discrepancy on Numerical Tolerance Boundaries (`IEEE 754` vs PostgreSQL `NUMERIC`)**
  - **Severity:** **LOW**
  - **File:** [questionEvaluation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/questionEvaluation.ts#L58)
  - **Affected Function:** `evaluateQuestionResponse`.
  - **Explanation:** PostgreSQL evaluates `ABS(submitted - expected) <= tolerance` in exact arbitrary-precision `NUMERIC` arithmetic (`|1.3 - 1.1| = 0.2 <= 0.2` → `TRUE`). JavaScript `Number` arithmetic uses IEEE-754 binary floats where `Math.abs(1.3 - 1.1) === 0.20000000000000018 > 0.2` → `FALSE`.
  - **Recommended Fix:** Apply a small epsilon or integer-scaled rounding (`Math.round(Math.abs(subNum - expNum) * 1e9) <= Math.round(tol * 1e9)`) in `evaluateQuestionResponse` to match PostgreSQL `NUMERIC` boundary comparisons.

- **PARTIALLY VERIFIED / PENDING LIVE SUPABASE — SQL Execution Parity**  
  TypeScript evaluation parity was verified via unit tests ([phase5.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase5.test.ts)); live PostgreSQL execution of `submit_practice_session` across all 7 formats could not run locally without PostgreSQL/`supabase`.

---

## 3. Practice Session Integrity

- **PASS — Idempotent Duplicate Submission Guard (`FOR UPDATE`)**  
  Verified in [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L165-L188) and mocked RPC tests ([phase5Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase5Services.test.ts#L222-L265)): `submit_practice_session` locks the session row with `FOR UPDATE` and returns `already_submitted: true` on duplicate submissions.

- **PASS — Server-Side Expiration Check in `save_practice_answer` & Refresh Restoration Query**  
  Verified in [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L95-L98) and [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx#L90-L120).

- **ISSUE FOUND (`ISSUE-8`) — Debounce Timer Race & Unflushed `localStorage` Answers Dropped on Submit / Offline Reconnect**
  - **Severity:** **HIGH**
  - **File:** [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx#L75-L270)
  - **Affected Functions:** `scheduleAutosave`, `submitMutation`, `flushAnswerToServer`.
  - **Explanation:** Three client persistence defects affect rapid navigation and reconnection:
    1. A single shared `autosaveTimerRef` cancels the prior timeout (`clearTimeout`) whenever a different question is edited within 450ms (lines 229–234), dropping the previous question's server save if the user switches questions rapidly.
    2. `submitMutation` only flushes `questions[currentIndex]` before calling `submitPracticeSessionRpc` and removes `localStorage` immediately (lines 251–263). Any other question sitting only in `draftAnswers`/`localStorage` (e.g., from rapid navigation or temporary offline state) is **never synced to the server before grading** and is deleted from `localStorage`.
    3. On reload or browser `online` reconnection after offline disconnects, `draftAnswers` initializes from `localStorage` into UI state, but no background sync flushes those unsaved drafts back to `savePracticeAnswerRpc`. Additionally, line 212 marks **any** error (not just network failures) as `saveStatus = 'offline'` (`"Saved locally — will sync when online"`), masking hard server rejections such as session expiration.
  - **Recommended Fix:** Maintain per-question debounce timers (`Map<string, number>`), flush **all** dirty/unsynced `draftAnswers` entries inside `submitMutation` (and on `online` event / mount recovery for active sessions) before clearing `localStorage`, and distinguish network errors from RPC rejections.

- **ISSUE FOUND (`ISSUE-9`) — Client-Driven Pause/Resume & Elapsed Time Enables Client Timer Extension**
  - **Severity:** **MEDIUM**
  - **File:** [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L238-L273)
  - **Affected Functions:** `pausePracticeSession`, `resumePracticeSession`.
  - **Explanation:** `resumePracticeSession` recalculates `nextExpiresAt = new Date(Date.now() + remainingSec * 1000)` on the client and updates `practice_sessions` directly using `elapsed_seconds` supplied by the browser (`elapsedSeconds`). Combined with `ISSUE-1`, a tampered client can extend or reset timed session deadlines.
  - **Recommended Fix:** Move pause and resume into `SECURITY DEFINER` RPCs (`pause_practice_session`, `resume_practice_session`) that derive elapsed/remaining seconds strictly from PostgreSQL `timezone('utc', now())`, `started_at`, `paused_at`, and `time_limit_seconds`.

- **ISSUE FOUND (`ISSUE-10`) — Countdown `useEffect` Churn & Per-Question `response_time_seconds` Overwrite**
  - **Severity:** **LOW**
  - **Files:** [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx#L285-L306) & [0013_phase5_rls_and_practice_rpcs.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L124)
  - **Affected Objects:** Timer `useEffect` (`[session, submitMutation]`) and `save_practice_answer` `ON CONFLICT` clause.
  - **Explanation:** `submitMutation` is recreated on every render by TanStack Query's `useMutation`, causing the countdown `setInterval` to tear down and re-subscribe each render (use `submitMutation.mutate` inside a `useEffectEvent` or ref). Separately, `save_practice_answer` sets `response_time_seconds = EXCLUDED.response_time_seconds` instead of `practice_session_answers.response_time_seconds + EXCLUDED.response_time_seconds`, overwriting earlier time spent whenever a student revisits and edits a question.
  - **Recommended Fix:** Accumulate `response_time_seconds` additively in `ON CONFLICT DO UPDATE` and stabilize the timer interval dependency via `useRef` for the submit trigger.

- **ISSUE FOUND (`ISSUE-11`) — Unanswered Marked-for-Review State Lost on Reload Before First Answer**
  - **Severity:** **LOW**
  - **File:** [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx#L173-L176)
  - **Affected Function:** `getEffectiveReviewFlag`.
  - **Explanation:** When `isMarkedForReview` is toggled cleanly via `save_practice_answer`, `practice_session_questions.is_marked_for_review` IS updated on the server (`0013` L107–109), and `practice_session_answers` gets a row (`is_answered = false`). That actually restores cleanly via `dbAnswerMap`! However, `fetchPracticeSessionDetail` does not merge `practice_session_questions.is_marked_for_review` onto `questions`, so if `practice_session_answers` row was absent for any reason, `is_marked_for_review` from `practice_session_questions` wouldn't be read.
  - **Recommended Fix:** Hydrate initial `is_marked_for_review` from both `practice_session_questions` and `practice_session_answers`.

- **PENDING LIVE SUPABASE — Concurrent Multi-Tab & Timer Expiration Runtime Verification**  
  Verified by code/SQL inspection and mocked RPC unit tests; live PostgreSQL row lock (`FOR UPDATE`) behavior under concurrent tabs requires live Supabase testing.

---

## 4. Analytics Integrity

- **PASS — Weak-Topic Threshold Separates `insufficient_data` From True Weak Topics**  
  Verified in [practiceAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceAnalytics.ts#L67-L72) and [phase5.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase5.test.ts): `MIN_ATTEMPTS_FOR_WEAK_TOPIC = 5` and `WEAK_TOPIC_ACCURACY_THRESHOLD_PCT = 60` prevent single mistakes from misclassifying topics as weak.

- **PASS — Strict Isolation From PYQ Archive (`pyq_attempts`) and Mock Tests (`test_attempts`)**  
  Verified across [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L307-L374), [StudentPracticeAnalyticsPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeAnalyticsPage.tsx), and [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx).

- **PASS — Repeated Mistakes & Multi-Dimension Breakdown Calculations**  
  Verified in [practiceAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceAnalytics.ts#L125-L184): flags `questionId` with `>= 2` incorrect submissions and builds deterministic paper/unit/topic/difficulty/format buckets without fabricated chart data. (Note: historical repeated mistakes persist in `repeatedMistakeQuestionIds` even after later remediation; consider adding an optional "unresolved" filter in future UI polish.)

- **ISSUE FOUND (`ISSUE-12`) — `listStudentPracticeAnswersWithMeta` Does Not Filter by Submitted Session Status**
  - **Severity:** **MEDIUM**
  - **File:** [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L319-L329)
  - **Affected Function:** `listStudentPracticeAnswersWithMeta`.
  - **Explanation:** The query filters `.eq('user_id', userId).eq('is_answered', true).not('is_correct', 'is', null)` without joining or checking `practice_sessions.status IN ('submitted', 'expired')`. While `save_practice_answer` leaves `is_correct = NULL` until submission, under `ISSUE-1` (or if partial per-question grading is ever introduced in immediate mode), incomplete active/paused sessions could contribute to cumulative analytics (`StudentPracticeAnalyticsPage` and `StudentPracticeHubPage`).
  - **Recommended Fix:** Inner-join `practice_sessions!inner(status)` and filter `.in('practice_sessions.status', ['submitted', 'expired'])`.

- **PARTIALLY VERIFIED / PENDING LIVE SUPABASE**  
  Analytics math is fully verified by deterministic unit tests; end-to-end PostgreSQL query execution with `!inner` join requires live Supabase.

---

## 5. Admin Question Bank (`questionBankService.ts` & `AdminQuestionBankPage.tsx`)

- **PASS — Question Duplication Preserves Source Integrity & Draft Status**  
  Verified in [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts#L267-L307) and [phase5Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase5Services.test.ts): `duplicateBankQuestion` forces `status: 'draft'`, records `duplicated_from_id`, and converts `'official_pyq'` clones to `'curated_learning'`.

- **PASS — Publication, Archival, Confirmation Guard & Protected Answer-Key Separation**  
  Verified in [AdminQuestionBankPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminQuestionBankPage.tsx) and [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts#L153): newly saved questions store `explanation: null` and `is_correct: false` on public tables while keeping keys in `question_answer_keys`.

- **ISSUE FOUND (`ISSUE-13`) — Admin Question Bank Bulk Import Hardcodes `2024` Duplicate Key & Forces PYQ Year Schema**
  - **Severity:** **MEDIUM**
  - **Files:** [AdminQuestionBankPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminQuestionBankPage.tsx#L426-L436) & [pyqImport.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/pyqImport.ts#L4-L23)
  - **Affected Functions:** `handleRunPreview`, `parseAndValidatePyqBulk`.
  - **Explanation:** `AdminQuestionBankPage.tsx` builds `existingKeys` with hardcoded `${2024}::${stem}`, whereas `parseAndValidatePyqBulk` builds duplicate lookup keys using `${item.exam_year}::${stem}` and mandates `exam_year` + restricts `difficulty_level` to `'easy' | 'moderate' | 'hard'`. Consequently: (1) non-PYQ Question Bank rows without `exam_year` fail validation, (2) rows with `exam_year: 2025` or `2026` **bypass duplicate detection** against existing questions in the bank, and (3) CSV/JSON rows with `difficult` or `advanced_jrf` fail validation.
  - **Recommended Fix:** Create a generalized Question Bank validator/normalizer (allowing optional `exam_year`, supporting `'difficult'` and `'advanced_jrf'`, and deduplicating Question Bank imports strictly on normalized stem + paper/subject when `source_type !== 'official_pyq'`).

- **ISSUE FOUND (`ISSUE-14`) — `updateBankQuestion` Lacks `ai_generated_draft` Auto-Publish Guard & `official_pyq` Integrity Check**
  - **Severity:** **MEDIUM**
  - **File:** [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts#L202-L231)
  - **Affected Function:** `updateBankQuestion`.
  - **Explanation:** `createBankQuestion` (lines 127–130) downgrades `ai_generated_draft` from `'published'` to `'review'`, whereas `updateBankQuestion` writes `payload.status` directly without guarding against publishing unreviewed AI drafts or relabeling arbitrary practice questions as `'official_pyq'` without a verified PYQ linkage.
  - **Recommended Fix:** Enforce the `ai_generated_draft` publish guard in `updateBankQuestion` (and enforce via DB `CHECK` constraint or trigger that `source_type = 'ai_generated_draft'` cannot have `status = 'published'`, and optionally validate `official_pyq` integrity).

- **ISSUE FOUND (`ISSUE-15`) — Non-Atomic Bulk Import Loop Can Commit Questions Without Audit Job & Drops Error-Insert Check**
  - **Severity:** **LOW**
  - **File:** [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts#L336-L404)
  - **Affected Function:** `bulkImportBankQuestionsWithAudit`.
  - **Explanation:** `bulkImportBankQuestionsWithAudit` inserts valid rows sequentially inside a client loop *before* creating `question_import_jobs`. If a row partway through fails (e.g. network error or DB constraint), partial rows stay in `questions` with no audit job recorded. Also `question_import_errors` insert at line 389 omits `.error` checking, and the UI displays recent job summary rows without a modal/drawer to inspect per-job `question_import_errors` rows after navigation.
  - **Recommended Fix:** Create the `question_import_jobs` row first (or run batch import inside a PostgreSQL RPC transaction), capture per-row runtime errors into `question_import_errors`, check `.error` on error-log insertion, and expose a "View Error Details" drawer in `AdminQuestionBankPage.tsx`.

- **PARTIALLY VERIFIED / PENDING LIVE SUPABASE**  
  Duplicate/invalid batch logging and job creation pass under mocked Supabase tests ([phase5Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase5Services.test.ts)); live PostgreSQL constraint verification awaits Supabase deployment.

---

## 6. Final Testing & Verification Outputs

All commands were executed after the final audit test additions:

| Check | Command | Result | Exact Observed Scope |
| --- | --- | --- | --- |
| Linter | `npm.cmd run lint` | **PASS** | `oxlint`: 0 errors, 3 pre-existing warnings (`ThemeContext.tsx`, `AuthContext.tsx`, `AdminPyqManagementPage.tsx`) across 106 files. |
| TypeScript & Bundle | `npm.cmd run build` | **PASS** | `tsc -b && vite build`: 3620 modules transformed, built cleanly in 2.82s (`dist/assets/index-Dax6a1Ig.js` 1,687.78 kB). |
| Automated Test Suite | `npm.cmd test` | **PASS** | `vitest run`: **10 test files passed (10), 47 tests passed (47)** — includes 7 tests in `phase5.test.ts`, 4 mocked-client tests in `phase5Services.test.ts`, and 8 route/RBAC tests in `AppRoutes.test.tsx`. |
| SQL Static Checks | PowerShell regex inspection | **PASS / FINDING** | All 7 tables in `0012` match `ENABLE ROW LEVEL SECURITY` in `0013`; all 3 RPCs define `SET search_path = public` with balanced `$$`; confirmed **`REVOKE/GRANT count: 0`** (`ISSUE-2`). Neither `psql` nor `supabase` CLI installed on PATH. |
| Live PostgreSQL / RLS | — | **PENDING LIVE SUPABASE** | Not executed — no live Supabase project URL or anon/service credentials configured in workspace. |

---

## Pre-Phase-6 Remediation Checklist

Before launching **Phase 6: Mock Examination Simulator** (which builds on `questions`, `question_answer_keys`, evaluation logic, and exam-grade timing):
1. Create migration `0014_phase5_security_and_evaluation_hardening.sql` to resolve **ISSUE-1** (narrow RLS / protect score & timer columns), **ISSUE-2** (`REVOKE/GRANT EXECUTE` on RPCs), **ISSUE-3** (`REVOKE SELECT` on legacy `questions.explanation` & `question_options.is_correct`), **ISSUE-4** (case/trim normalization + `sequence_ordering` fallback in SQL), **ISSUE-5** (empty expected key guard in SQL), **ISSUE-6** (safe numeric cast in SQL), **ISSUE-9** (server RPC pause/resume), and **ISSUE-10** (additive `response_time_seconds`).
2. Patch [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx) for per-question autosave timers, full dirty-draft flush on submit/reconnect, and accurate error status vs offline detection (**ISSUE-8**, **ISSUE-10**, **ISSUE-11**).
3. Update `evaluateQuestionResponse` (**ISSUE-7** float epsilon tolerance), `listStudentPracticeAnswersWithMeta` (**ISSUE-12** submitted session filter), and `AdminQuestionBankPage.tsx` / `questionBankService.ts` (**ISSUE-13**, **ISSUE-14**, **ISSUE-15**).
4. Configure live `.env`, push migrations `0001`–`0014` to Supabase, and run live multi-user JWT verification.
