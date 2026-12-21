# NETPrep — Phase 7.0 Independent Review Remediation Report

**Report Date:** 2026-12-18  
**Project:** NETPrep — UGC NET & JRF 2027 Preparation Ecosystem (`UGCNETPrep`)  
**Specification:** [docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md) (Revision 11)  
**Status:** **REMEDIATION COMPLETE — PENDING INDEPENDENT REVIEW** *(Implementation completion is NOT acceptance; Phase 7.1 has NOT started; migration `0019` does NOT exist).*

---

## 1. Baseline Branch and Commit SHA

- **Branch:** `main` (tracking `origin/main`)
- **HEAD SHA:** `38ab3713e0f7c6a7796125205d2fa18717800fdf`

---

## 2. Initial Git Working-Tree Status (Pre-Remediation)

Before applying `P70-IR-01`–`P70-IR-08` fixes:
- **Modified tracked (`14` files):** `src/App.tsx`, `src/components/auth/ProtectedRoute.tsx`, `src/components/charts/AccuracyTrendChart.tsx`, `src/components/navigation/AppSidebar.tsx`, `src/components/navigation/TopBar.tsx`, `src/config/navigation.ts`, `src/contexts/AuthContext.tsx`, `src/pages/__tests__/AppRoutes.test.tsx`, `src/pages/student/StudentDashboardPage.tsx`, `src/services/mockAttemptService.ts`, `src/services/notificationService.ts`, `src/services/practiceSessionService.ts`, `src/services/pyqService.ts`, `supabase/migrations/0015_phase5_column_privilege_lockdown.sql` (pre-existing trailing EOF newline difference only).
- **Untracked files:** `docs/` (`NETPREP_COMPLETE_PRODUCT_ROADMAP.md`, `PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md`, `PHASE_7_1_*`, `PHASE_7_PRE_IMPLEMENTATION_AUDIT.md`) and Phase 7.0 files (`AuthQueryCacheBoundary.tsx`, `src/hooks/useStudentNotifications.ts`, `authIdentityStore.ts`, `studentDashboard.ts`, `queryUtils.ts`, `authIdentityStore.test.ts`, `queryUtils.test.ts`, `studentDashboard.test.ts`, `StudentDashboardPage.test.tsx`).

---

## 3. Complete List of Remediation Modified & Created Files

### Remediation-Modified Files (`16` tracked/untracked source & test files updated; `P70-IR-02` follow-up touched `queryUtils.ts` / `queryUtils.test.ts`; `P70-IR-01` follow-up touched `authIdentityStore.ts`, `AuthContext.tsx` / `authIdentityStore.test.ts`)
- [src/types/domain.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/types/domain.ts)
- [src/lib/authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts)
- [src/components/auth/AuthQueryCacheBoundary.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/auth/AuthQueryCacheBoundary.tsx)
- [src/contexts/AuthContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/AuthContext.tsx)
- [src/lib/supabase/queryUtils.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/queryUtils.ts)
- [src/lib/studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts)
- [src/hooks/useStudentNotifications.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/hooks/useStudentNotifications.ts)
- [src/services/pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts)
- [src/services/notificationService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/notificationService.ts)
- [src/services/practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts)
- [src/services/mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts)
- [src/pages/student/StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx)
- [src/lib/__tests__/authIdentityStore.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/authIdentityStore.test.ts)
- [src/lib/__tests__/queryUtils.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/queryUtils.test.ts)
- [src/lib/__tests__/studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts)
- [src/pages/__tests__/StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx)

### Reports & Packages Updated
- [docs/PHASE_7_0_REMEDIATION_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_REMEDIATION_REPORT.md)
- [docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md)

---

## 4. Findings, Original Problems, Remediations & Regression Tests

### P70-IR-01 — Authentication Transition Barrier & Pending/Commit Identity Hardening (CRITICAL) — **REMEDIATION COMPLETE; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Problem + Follow-Up Defect:**
  1. Initially, protected React Query `queryFn`s in [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) and [useStudentNotifications.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/hooks/useStudentNotifications.ts), interactive handlers (`handleMarkAllNotificationsRead`, `handleSaveSubject`, `updatePaper2Subject`), and cache cleanup relied on React `enabled` and component state without synchronous pre/post-execution barrier + epoch enforcement, leaving a window during delayed React commits where queries/mutations could dispatch or stale async responses could settle after an identity switch. In-flight boot controllers also lacked explicit per-attempt abort registration when superseded by `SIGNED_IN`/`SIGNED_OUT`, and `MutationCache` was not explicitly cleared alongside `QueryCache`.
  2. During follow-up review of [authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts), two additional coordinator defects were confirmed: (a) in `recordBootTokenRefreshed(userId)`, when `currentLiveUserId === null` but `pendingAuthUserId` was already set for user `B`, a `TOKEN_REFRESHED` event for a different user `C` fell through to `'recorded_boot'` instead of aborting `B`, advancing `authGeneration`/`mutationEpoch`, and establishing `C` as the new pending identity (or returning `'same_user'` when `TOKEN_REFRESHED` matched pending `B`); and (b) `commitAuthenticatedUser(userId, capturedEpoch)` checked only `mutationEpoch` and `needsCacheReset` (`currentLiveUserId !== null`), allowing a mismatched `userId` to commit using another user's current epoch whenever `currentLiveUserId === null`.
- **Exact Remediation Implemented:**
  - Added `getMutationEpoch()`, `registerBootAbortController()`, `abortInFlightBootOperations()`, `assertAuthBarrierUnlocked()`, `runBarrierGuardedQuery()`, and `canDispatchProtectedMutation()` in [authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts).
  - Hardened `recordBootTokenRefreshed(userId)` in [authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts) to cleanly distinguish: (i) settled live user or same already-pending user (`pendingAuthUserId === userId && currentIdentityKey === liveIdentityKey(userId)`) returning lightweight `'same_user'` with zero epoch/cache bump; (ii) initial boot window before any settled/pending/reconciling/conflicting-boot/unavailable state returning `'recorded_boot'`; and (iii) any differing live, pending, reconciling, conflicting-boot user, or non-initial-boot state calling `abortActiveBoot()`, incrementing `authGeneration` and `mutationEpoch`, resetting `inFlightBootReconciliation`, locking the barrier, and returning `'switched_user'`.
  - Hardened `commitAuthenticatedUser(userId, capturedEpoch)` in [authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts) to enforce non-empty `userId`, matching `mutationEpoch`, matching `inFlightBootReconciliation` (`userId` + `reconEpoch`), matching `currentIdentityKey === liveIdentityKey(userId)`, and matching expected user (`pendingAuthUserId === userId` during transitions, or `currentLiveUserId === userId` when `pendingAuthUserId === null` for legitimate same-user `USER_UPDATED`).
  - Updated [AuthContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/AuthContext.tsx) to avoid a duplicate epoch bump when `TOKEN_REFRESHED` returns `'switched_user'` (`switchedViaTokenRefresh ? snap.mutationEpoch : ...`), register dedicated boot/reconciliation `AbortController`s aborted synchronously on transitions, fix `activeAbortSignal` tracking across `restoreSession()`, and guard `updatePaper2Subject` with `canDispatchProtectedMutation`.
  - Inspected the one caller of `recordBootTokenRefreshed()` and all five callers of `commitAuthenticatedUser()` in `AuthContext.tsx`: boot reconciliation (`:147`), restored session (`:232`), auth-event handling including same-user `USER_UPDATED` (`:285`, `:323`), credential sign-in (`:387`), and registration (`:447`). Sign-in now throws rather than setting a profile when the coordinator rejects its commit; registration returns the existing non-verified/no-profile result on rejection. Stale sign-in failures only clear loading state when their epoch can still fail closed.
  - Updated [AuthQueryCacheBoundary.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/auth/AuthQueryCacheBoundary.tsx) to also run `queryClient.getMutationCache().clear()` when settling a transition.
  - Wrapped every protected `useQuery` in [useStudentNotifications.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/hooks/useStudentNotifications.ts) and [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) with `runBarrierGuardedQuery(renderUserId, renderEpoch, ...)` (pre- and post-`await` barrier/epoch/userId validation) and keyed queries on `(user?.id, renderEpoch)`, plus guarded `handleMarkAllNotificationsRead`, `markNotificationsMutation` (`mutationFn` + `onSuccess`), and `handleSaveSubject` with `canDispatchProtectedMutation`.
- **Regression Tests ([authIdentityStore.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/authIdentityStore.test.ts) — targeted `7/7` passing):** Actual coordinator behavior tests cover: pending `B` -> `TOKEN_REFRESHED(C)` advancing generation/epoch, aborting B's operation, and rejecting B's old commit; pending `B` -> `TOKEN_REFRESHED(B)` as a no-bump path; settled `A` -> `TOKEN_REFRESHED(A)` as a no-bump path; initial boot `TOKEN_REFRESHED(B)` and reconciliation; `A -> B -> A` rejecting both B's stale epoch and B using A's current epoch; mismatched-user rejection; legitimate same-user `USER_UPDATED`; and late async query rejection.

### P70-IR-02 — Pagination Completeness & Strict Row Identity Validation (HIGH) — **FIXED (FOLLOW-UP REMEDIATED)**
- **Root Cause (Initial + Follow-Up Defect):**
  1. Initially, `fetchAllPaginatedRows()` exited as complete on `if (rows.length < pageSize || collected.length >= expectedTotalCount)`, returning partial datasets on short intermediate pages or premature empty pages.
  2. During the subsequent independent review of `PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md`, a remaining fail-open defect was confirmed: `fetchAllPaginatedRows()` only recorded `seenIds` when `rowId !== null && rowId !== undefined` and gated the final identity check with `if (seenIds.size > 0 && seenIds.size !== expectedTotalCount)`. When every row had a missing, empty, or invalid identity, `seenIds.size` remained `0` and bypassed identity validation completely.
- **Exact Source Changes ([queryUtils.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/queryUtils.ts)):**
  - Updated default `getRowIdentity` to require `typeof val === 'string' && val.trim().length > 0` (`null` otherwise).
  - Enforced strict per-row identity validation inside `runSinglePass()`: every returned row must produce a non-empty string identity (`typeof rawId === 'string' && rawId.trim().length > 0`); otherwise `fetchAllPaginatedRows()` fails closed immediately (`throw new Error('Paginated row is missing a valid identity; failing closed.')`).
  - Rejected duplicate identities both within a single page and across offset pages (`seenIds.has(rawId)`) by signaling `snapshotDrift: true`, preserving the single bounded clean restart (`1` retry) and throwing `'Paginated dataset shifted across retry; failing closed.'` if drift persists.
  - Removed the `seenIds.size > 0 &&` bypass at completion (`if (collected.length === expectedTotalCount)`), requiring `seenIds.size === expectedTotalCount` unconditionally.
  - Preserved zero-row completion strictly for `expectedTotalCount === 0` at `offset === 0 && rows.length === 0`, and treated premature empty pages (`rows.length === 0 && collected.length < expectedTotalCount`) and short intermediate pages (`rows.length < pageSize && collected.length < expectedTotalCount`) as snapshot drift.
- **Caller Identity Validation (All `7` Actual Production Callers Verified):**
  - `mockAttemptService.ts` (`listStudentMockAttemptSummaries`, `test_attempts`): selects PK `id` (`SAFE_TEST_ATTEMPT_SUMMARY_COLS`), deterministic order `.order('started_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `mockAttemptService.ts` (`listStudentMockAnswerMetrics`, `test_attempts`): selects PK `id`, deterministic order `.order('started_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `notificationService.ts` (`listStudentNotificationsWithReadState`, `notifications`): selects PK `id` (`SAFE_NOTIFICATION_PUBLIC_COLS`), deterministic order `.order('created_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `notificationService.ts` (`listStudentNotificationsWithReadState`, `user_notifications`): selects PK `id` (`SAFE_USER_NOTIFICATION_COLS`), deterministic order `.order('created_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `practiceSessionService.ts` (`listStudentPracticeSummaryMeta`, `practice_sessions`): selects PK `id` (`SAFE_PRACTICE_SESSION_SUMMARY_COLS`), deterministic order `.order('started_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `pyqAttemptService.ts` (`listStudentPyqAttemptSummaries`, `pyq_attempts`): selects PK `id` (`SAFE_PYQ_ATTEMPT_SUMMARY_COLS`), deterministic order `.order('attempted_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `pyqService.ts` (`listStudentPyqSummaryMeta`, `previous_year_questions`): selects `question_id` (`NOT NULL UNIQUE` FK to `questions.id` in migration `0004`, `SAFE_PYQ_SUMMARY_META_COLS`), deterministic order `.order('question_id', { ascending: true })`, explicit `getRowIdentity: (row) => row.question_id`.
- **Regression Tests & Results ([queryUtils.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/queryUtils.test.ts) — `9/9` passing):**
  - All rows missing identity (`{ label }`), empty/whitespace `id` (`''`, `'   '`), and custom `getRowIdentity` returning `undefined`/`''`.
  - One row missing identity on a later paginated page (fails closed without returning partial data).
  - Duplicate identities within a single page and across offset pages (bounded restart = `2` passes, failing closed on persistence).
  - Empty results (`rows: []`) with a non-zero `expectedTotalCount` (retries once, fails closed).
  - Valid complete pagination with default `id`, zero-row dataset, `20,000`-row (`100 x 200`) ceiling, and custom `getRowIdentity: (row) => row.question_id` recovering cleanly from transient snapshot drift.

### P70-IR-03 — Invalid Mock Percentage (HIGH) — **REMEDIATION IMPLEMENTED; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Problem:** The mock history and analytics paths defaulted a missing or invalid `percentage_pct` to zero (including `percentagePct: validatedPercentagePct ?? 0`), allowing unavailable scores to appear as genuine zero-percent scores. The dashboard summary type also called this field `accuracyPct` even though it held `percentage_pct`.
- **Remediation Implemented:** Both `listStudentMockAttempts()` and `listStudentMockAttemptSummaries()` in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) now preserve `parseValidMockPercentage()` output, including `null`. `MockAttemptSummaryRow.percentagePct`, `MockTestResultSummary.percentagePct`, score trend percentages, and percentage aggregates represent nullability explicitly. `computeMockAnalytics()` excludes null percentages from average, best-score, and delta calculations while retaining null trend points; valid `0` remains an actual score. The recent-dashboard summary property was renamed from `accuracyPct` to `percentagePct` because it is sourced from `percentage_pct`; separate `accuracy_pct`, answer accuracy, practice accuracy, and weak-topic accuracy behavior was not changed. The dashboard and [MockAnalyticsPanel.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/mocks/MockAnalyticsPanel.tsx) display `—` for unavailable percentages. No percentages are reconstructed from raw score/max score or clamped.
- **Regression Tests:** [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) covers valid, genuine zero, null with raw score present, negative, above-100, and non-numeric values. [phase6Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase6Services.test.ts) verifies service mapping returns `[null, 0]`. [phase6.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase6.test.ts) verifies null is excluded from percentage aggregates/deltas and that accuracy aggregates retain their separate `accuracy_pct` inputs. [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx) verifies a null percentage with a raw score available renders `—`, not a reconstructed value or zero.

### P70-IR-04 — PYQ Retry Double Counting (HIGH) — **REMEDIATION IMPLEMENTED; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Defect & Root Cause:** The attempt row `id` identifies a submission; `question_id` is the authoritative UUID foreign key to `questions.id`. The originally reported `pyq:${pyq.id}` key made each retry distinct. The inspected worktree already had a dashboard-only `question_id` dedupe, but `computePyqAnalytics()` retained its own timestamp-only map, did not apply the `id DESC` tie-break, and neither path rejected malformed identities before grouping.
- **Data Flow & Ordering:** `listStudentPyqAttempts()` returns raw `pyq_attempts` rows including `question_id`; its student-practice consumer is `StudentPyqPracticePage` → `computePyqAnalytics()`. The dashboard uses `listStudentPyqAttemptSummaries()`, which selects `id, question_id, is_correct, attempted_at` and uses `fetchAllPaginatedRows()` with stable `attempted_at DESC, id DESC` order and the default row-`id` pagination identity. Both analytics paths now share the same dedupe utility. Raw rows remain available so `totalSubmissions` continues to mean submission count.
- **Remediation Implemented:** Added [pyqAttemptIdentity.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/pyqAttemptIdentity.ts) with a UUID question-ID guard (no `String()`/fallback conversion), case-normalized canonical question identity, invalid/missing identity exclusion, exact PostgreSQL fractional timestamp ordering, and descending attempt-ID tie-break. Reused it in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) and [pyqAnalyticsService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAnalyticsService.ts). Dashboard events use `pyq:${question_id}` and deduplicated records feed solved-question totals, recent PYQs, topic accuracy, and weak-topic calculations. Added `id DESC` to the raw attempt query in [pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts); existing paginated summary ordering is unchanged.
- **Regression Tests:** [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) covers latest timestamp selection, sub-millisecond timestamps, equal-time `id DESC`, distinct questions, missing/null/empty/whitespace/malformed/non-string IDs, canonical event keys, and a retry scenario yielding five topic attempts from six rows. [phase4.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase4.test.ts) verifies practice analytics picks the latest tie-broken attempt while preserving distinct-question results and raw submission totals. [phase4Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase4Services.test.ts) verifies raw service ordering. [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx) retains the end-to-end three-retry dashboard assertion using schema-valid UUID fixtures.

### P70-IR-05 — Unresolved Paper Classification (HIGH) — **REMEDIATION IMPLEMENTED; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Problem:** `StudentDashboardPage.tsx` (`p?.paper_number === 2 ? 'paper_2' : 'paper_1'`) and `studentDashboard.ts` (`=== 'paper_2' ? 'Paper 2' : 'Paper 1'`) coerced missing/unresolved/invalid paper mappings to Paper 1 across PYQs, practice answers, mock answers, syllabus topics, materials, videos, and weak topics.
- **Remediation Implemented:** Added `resolveExamPaperCode()` (`1 -> 'paper_1'`, `2 -> 'paper_2'`, else `null`) and `formatPaperDisplayLabel()` (`'Unassigned'` for `null`) in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts); widened `WeakTopicItem.paper` and `ContinueLearningItem.paper` in [domain.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/types/domain.ts) to `'Paper 1' | 'Paper 2' | 'Unassigned'`; replaced all coercive ternaries in [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) so unresolved records are excluded from Paper 1/Paper 2 specific metrics while preserving valid overall PYQ counts and topic metrics.
- **Regression Tests:** Added unit tests (`paper 1`, `paper 2`, `null`, `undefined`, `3`, mixed resolved + unresolved trajectory/weak topics) in [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) and UI assertions (`q-unresolved` excluded from Paper 1 totals while preserved in `/2` overall PYQ total) in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

### P70-IR-06 — Authoritative Timestamps (HIGH) — **FIXED**
- **Original Problem:** `resolvePracticeEventTimestampIso()` in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) fell back to `sessionUpdatedAt` and `answerUpdatedAt` and did not distinguish `submitted_at` vs `expires_at` by `sessionStatus`; [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts) selected `updated_at`; [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) substituted `att.submitted_at ?? att.started_at` in `listStudentMockAnswerMetrics`; and `buildRecentMockSummaries` substituted `started_at` for missing `submitted_at`.
- **Remediation Implemented:** Updated `resolvePracticeEventTimestampIso()` in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) to accept only `{ sessionStatus, answeredAt, submittedAt, expiresAt }` (dropping all `updated_at` fallbacks and returning `null` if missing/invalid); updated `practiceSessionService.ts` to select `expires_at` and drop `updated_at`; updated `mockAttemptService.ts` `listStudentMockAnswerMetrics` and `buildRecentMockSummaries` to require finite valid `submitted_at` (dropping mock answer events without `submitted_at` and showing `'Unavailable'` rather than `started_at`).
- **Regression Tests:** Tested across `answered_at`, `submitted`+`submitted_at`, `expired`+`expires_at`, missing/invalid timestamps, ignored `updated_at`, and mock `started_at` without `submitted_at` in [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) and [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

### P70-IR-07 — Explicit Safe Column Selection (HIGH) — **FIXED**
- **Original Problem:** Phase 7.0 summary paths in [notificationService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/notificationService.ts) (`notifications`, `user_notifications`), [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) (`test_attempts`, `test_answers`), and PYQ dashboard attempts in [pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts) still used `.select('*')` (unnecessarily transferring `submitted_answer` JSONB and unenumerated columns).
- **Remediation Implemented:** Replaced all `.select('*')` calls in Phase 7.0 summary fetchers with explicit Revision 11 safe-column constants (`SAFE_NOTIFICATION_PUBLIC_COLS`, `SAFE_USER_NOTIFICATION_COLS`, `SAFE_TEST_ATTEMPT_SUMMARY_COLS`, `SAFE_TEST_ANSWER_SUMMARY_COLS`, `SAFE_PRACTICE_SESSION_SUMMARY_COLS`, `SAFE_PRACTICE_ANSWER_SUMMARY_COLS`, and `SAFE_PYQ_ATTEMPT_SUMMARY_COLS` in new `listStudentPyqAttemptSummaries`), omitting `submitted_answer`, `explanation`, and `verified_answer_key` while preserving migration `0015` untouched. *(Note: Live database grant execution remains pending live Supabase verification.)*
- **Regression Tests & Static Verification:** Added per-table `.select()` inspection assertions in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx) (`zero '*'`, `zero 'submitted_answer'`) and verified via `Select-String` across Phase 7.0 service methods.

### P70-IR-08 — Mock Publication Status (HIGH) — **FIXED**
- **Original Problem:** `listStudentMockAttemptSummaries()` in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) omitted `status` when querying `mock_tests`, invented `'custom'` when `test_mode` was absent, and `buildRecentMockSummaries()` did not track or surface `published`/`draft`/`archived`/`unknown` status cleanly with `pattern_snapshot`.
- **Remediation Implemented:** Updated `listStudentMockAttemptSummaries` and `listStudentMockAnswerMetrics` in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) to select `'id, title, test_mode, status'` strictly scoped to the student's own `ownAttemptMockIds`, resolve `mockStatus` (`published | draft | archived | unknown`) and validated `resolvedTestMode` without inventing `'custom'`, and updated `buildRecentMockSummaries()` in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) to use `pattern_snapshot` for archived/unpublished historical attempts while keeping `listStudentPublishedMocks()` filtered strictly by `.eq('status', 'published').is('owner_id', null)` for Student discovery (even for dual-role Admins).
- **Regression Tests:** Added unit tests (`published`, `draft`, `archived`, missing metadata) in [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) and dual-role Admin `/student` + historical archived snapshot tests in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

---

## 5. Verification Outputs

### 5.0 Targeted Regression Suites
- `npx.cmd vitest run src/lib/__tests__/authIdentityStore.test.ts`: exit `0`, `1 passed (1)` file, `7 passed (7)` tests (`55ms` test time; `5.01s` total).
- `npx.cmd vitest run src/lib/__tests__/queryUtils.test.ts`: exit `0`, `1 passed (1)` file, `9 passed (9)` tests (`32ms` test time; `5.05s` total).

### 5.1 Complete Vitest Suite (`npm.cmd test`)
- **Exit Code:** `0`
- **Test Files:** `19 passed (19)` (`0` failed, `0` skipped)
- **Tests:** `98 passed (98)` (`0` failed, `0` skipped)
- **Duration:** `57.40s`
  - [authIdentityStore.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/authIdentityStore.test.ts): `7` passed
  - [queryUtils.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/queryUtils.test.ts): `9` passed
  - [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts): `6` passed
  - [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx): `6` passed
  - [AppRoutes.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/AppRoutes.test.tsx): `8` passed
  - Remaining 14 Phase 1–6 unit/service/simulator suites: `62` passed (`14/14` files)

### 5.2 TypeScript Typecheck (`npx.cmd tsc -b --noEmit` & `npx.cmd tsc --noEmit`)
- **Exit Code:** `0` on both commands (`0` errors)

### 5.3 Lint (`npm.cmd run lint` -> `oxlint`)
- **Exit Code:** `0` (`0` errors across `139` files / `116` rules in `593ms`)
- **Warnings (`3` pre-existing, `0` new):**
  - `src/contexts/ThemeContext.tsx:70` (`react(only-export-components)` on `useTheme`)
  - `src/contexts/AuthContext.tsx:552` (`react(only-export-components)` on `useAuth`)
  - `src/pages/admin/AdminPyqManagementPage.tsx:807` (`react(incompatible-library)` on `form.watch`)

### 5.4 Production Build (`npm.cmd run build` -> `tsc -b && vite build`)
- **Exit Code:** `0` (`BUILD_EXIT=0`)
- **Output:** `3647 modules transformed`, built in `3.47s`; Vite PWA (`generateSW`) precached `31 entries (2842.09 KiB)` producing `dist/sw.js` and `dist/workbox-2933a76c.js`.

---

## 6. Migration Immutability Verification

- `supabase/migrations/` contains strictly `0001_extensions_and_types.sql` through `0018_phase6_audit_remediation.sql` (`18` files).
- Migration `0019` **does not exist**.
- `git diff supabase/` shows only the pre-existing trailing EOF newline diff on [0015_phase5_column_privilege_lockdown.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql); zero SQL, RLS, grants, RPCs, Supabase configuration (`supabase/config.jsonc`, `client.ts`), or live Supabase data were altered.

---

## 7. Remaining Limitations

1. **Live Supabase Multi-User & Runtime Grant Verification:** All automated Vitest checks exercise mocked Supabase clients in jsdom; real PostgreSQL column grants (`pyq_attempts`, `user_notifications`), `0009` notification RLS evaluation, and live GoTrue token timing require runtime execution against the linked Supabase project (Final Gate).
2. **PostgREST Cross-Page `READ COMMITTED` Boundary (`R6-03`):** Under zero-SQL/zero-RPC constraints, rare concurrent same-rate inserts + deletes on already-read pages with matching final counts cannot be detected without a server-side snapshot RPC.
3. **Unimplemented Downstream Phases (`7.1–7.4`):** Target exam date persistence (`Phase 7.1`), saved study targets/streaks (`Phase 7.2`), spaced revision scheduling (`Phase 7.3`), and composite 4-pillar exam readiness (`Phase 7.4`) intentionally remain honest readiness-safe placeholders.

---

## 8. Final Git Working-Tree Status & Non-Commit Confirmation

- **No Git commit, push, reset, rebase, clean, or stash was executed.**
- **Final `git status --short` (`33` entries total: `16` modified tracked, `17` untracked):**
  - Modified (`16` tracked): `src/App.tsx`, `src/components/auth/ProtectedRoute.tsx`, `src/components/charts/AccuracyTrendChart.tsx`, `src/components/navigation/AppSidebar.tsx`, `src/components/navigation/TopBar.tsx`, `src/config/navigation.ts`, `src/contexts/AuthContext.tsx`, `src/pages/__tests__/AppRoutes.test.tsx`, `src/pages/student/StudentDashboardPage.tsx`, `src/services/mockAttemptService.ts`, `src/services/notificationService.ts`, `src/services/practiceSessionService.ts`, `src/services/pyqAttemptService.ts`, `src/services/pyqService.ts`, `src/types/domain.ts`, `supabase/migrations/0015_phase5_column_privilege_lockdown.sql`
  - Untracked (`17` entries): `docs/` (6 pre-existing docs + `PHASE_7_0_REMEDIATION_REPORT.md` + `PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md`), `src/components/auth/AuthQueryCacheBoundary.tsx`, `src/hooks/` (`useStudentNotifications.ts`), `src/lib/authIdentityStore.ts`, `src/lib/studentDashboard.ts`, `src/lib/supabase/queryUtils.ts`, `src/lib/__tests__/authIdentityStore.test.ts`, `src/lib/__tests__/queryUtils.test.ts`, `src/lib/__tests__/studentDashboard.test.ts`, `src/pages/__tests__/StudentDashboardPage.test.tsx`.

## 9. P70-IR-01 Follow-up Verification (2026-12-19)

This follow-up records the final coordinator and caller checks. **It does not constitute independent acceptance.**

| Check | Command | Result |
|---|---|---|
| Coordinator tests | `npm.cmd test -- src/lib/__tests__/authIdentityStore.test.ts` | Exit `0`; `1` file, `7/7` tests passed |
| Full Vitest suite, initial parallel run | `npm.cmd test` | Exit `1`; `95/98` passed; three unrelated 5-second UI test timeouts under parallel worker load |
| Full Vitest suite, serial rerun | `npm.cmd test -- --maxWorkers=1` | Exit `0`; `19/19` files, `98/98` tests passed |
| TypeScript | `npm.cmd exec -- tsc -b` | Exit `0` |
| Lint | `npm.cmd run lint` | Exit `0`; three existing warnings (`ThemeContext`, `AuthContext` fast refresh, `AdminPyqManagementPage` library compatibility) |
| Production build | `npm.cmd run build` | Exit `0`; TypeScript and Vite/PWA build succeeded; Vite reported the existing >500 KB chunk advisory |

No migration, database, RLS, grant, RPC, Storage, or Supabase configuration was changed for this follow-up. No commit, push, reset, rebase, clean, or stash was performed. P70-IR-01 remains pending independent review.

## 10. P70-IR-03 Invalid Mock Percentage Follow-up (2026-12-19)

The follow-up removes the remaining nullable-to-zero fallback from both mock attempt service mappings, makes score analytics null-aware, and distinguishes dashboard score percentage naming from answer accuracy. All percentage consumers under `src/` were searched and reviewed, including `MockAnalyticsPanel`, student dashboard summary/trend cards, demo summaries, and mock simulator/service types. `accuracyPct` consumers for answer accuracy, practice, PYQ, weak topics, and the separate `accuracy_pct` column remain unchanged.

- **P70-IR-03 source/test files in this follow-up:** `src/services/mockAttemptService.ts`, `src/lib/mockAnalytics.ts`, `src/components/mocks/MockAnalyticsPanel.tsx`, `src/pages/student/StudentDashboardPage.tsx`, `src/types/domain.ts`, `src/data/demo/studentDemoData.ts`, `src/lib/studentDashboard.ts`, `src/lib/__tests__/phase6.test.ts`, `src/lib/__tests__/studentDashboard.test.ts`, and `src/services/__tests__/phase6Services.test.ts`. The dashboard rendering regression in `src/pages/__tests__/StudentDashboardPage.test.tsx` was inspected and rerun; it was already present and was not changed in this follow-up.

| Validation | Command | Result |
|---|---|---|
| Focused regression tests | `npm.cmd test -- --maxWorkers=1 src/services/__tests__/phase6Services.test.ts src/lib/__tests__/phase6.test.ts src/lib/__tests__/studentDashboard.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | Exit `0`; `4/4` files, `27/27` tests passed |
| Full Vitest suite | `npm.cmd test -- --maxWorkers=1` | Exit `0`; `19/19` files, `101/101` tests passed; duration `63.49s` |
| TypeScript | `npm.cmd exec -- tsc -b` | Exit `0`; no diagnostics |
| Lint | `npm.cmd run lint` | Exit `0`; no errors; 3 warnings (`ThemeContext.tsx:70`, `AuthContext.tsx:557`, `AdminPyqManagementPage.tsx:807`) |
| Production build | `npm.cmd run build` | Exit `0`; TypeScript and Vite/PWA build passed; 3647 modules transformed, 31 precache entries; existing >500 KB chunk advisory remains |
| Whitespace / scope check | `git diff --check` and `git status --short` | `git diff --check` passed; existing unrelated Phase 7.0 worktree changes preserved |

No schema, migration, database, RLS, grants, RPCs, Storage, Supabase configuration, or Phase 7.1 work was changed for this follow-up. The worktree also contains a pre-existing EOF-only difference in migration `0015`; it was not edited as part of P70-IR-03. P70-IR-03 remains pending independent review and is not declared accepted.

**Schema limitation:** Existing migration `0016` defines `test_attempts.percentage_pct` as `NUMERIC(5,2) NOT NULL DEFAULT 0` with a 0–100 constraint, so a valid database row cannot persist null. The client behavior is still defensive: null, non-numeric, negative, and above-100 values from malformed/legacy/mock responses remain unavailable instead of being presented as zero. No migration or database change was made.

## 11. P70-IR-04 PYQ Retry Deduplication Follow-up (2026-12-19)

This follow-up closes the original identity defect across both PYQ analytics consumers. `pyq_attempts.id` identifies one submission; `pyq_attempts.question_id` is the UUID foreign key identifying the question. Canonical analytics records are now keyed by `pyq:${questionId}` after validating that question ID, and the latest attempt is selected by `attempted_at DESC`, then `id DESC`.

### Source and data-flow changes

- Added `src/lib/pyqAttemptIdentity.ts` as the shared pure analytics helper. It rejects missing, null, empty, whitespace, malformed UUID, and non-string question IDs without coercion; normalizes valid UUID case; discards invalid timestamps; and selects one latest attempt per question. Timestamp ordering preserves PostgreSQL's sub-millisecond fractional precision before using descending attempt ID as the tie-break.
- `src/lib/studentDashboard.ts` now imports/re-exports that helper. Dashboard PYQ solved-question counts, canonical `pyq:${question_id}` events, recent PYQs, topic accuracy, and weak-topic analytics all consume the deduplicated valid records.
- `src/services/pyqAnalyticsService.ts` now uses the same helper for `computePyqAnalytics()`, replacing its separate timestamp-only map. It still reports `totalSubmissions` from the original raw attempt array while question/topic metrics use one valid latest attempt per question.
- `src/services/pyqAttemptService.ts` adds `.order('id', { ascending: false })` after `attempted_at DESC` to the raw attempt query. The summary query already selected `id` and `question_id`, paginated via `fetchAllPaginatedRows()`, and ordered by `attempted_at DESC, id DESC`; that path is unchanged. The raw query remains unpaginated, as before.
- Regression files updated: `src/lib/__tests__/studentDashboard.test.ts`, `src/lib/__tests__/phase4.test.ts`, `src/services/__tests__/phase4Services.test.ts`, and `src/pages/__tests__/StudentDashboardPage.test.tsx` (schema-valid UUID fixtures for the existing dashboard integration regression).

### Regression and verification results

The focused regressions cover a later retry winning, sub-millisecond timestamp ordering, equal-time descending ID tie-break, distinct question identities, invalid/missing identity rejection, canonical event keys, deduplicated topic/weak-topic counts, practice analytics with retry rows, service query order, and the dashboard's three-retry flow. A test-development run initially exposed stale expected accuracy values after the latest attempt was changed from incorrect to correct; those expectations were corrected and the final focused run passed.

| Check | Exact command | Result |
|---|---|---|
| Focused PYQ service, analytics, and dashboard | `npm.cmd test -- --maxWorkers=1 src/services/__tests__/phase4Services.test.ts src/lib/__tests__/phase4.test.ts src/lib/__tests__/studentDashboard.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | Exit `0`; `4/4` files, `23/23` tests passed |
| Full serial Vitest suite | `npm.cmd test -- --maxWorkers=1` | Exit `0`; `19/19` files, `103/103` tests passed; `61.98s` |
| TypeScript | `npm.cmd exec -- tsc -b` | Exit `0`; no diagnostics |
| Lint | `npm.cmd run lint` | Exit `0`; no errors; three warnings at `ThemeContext.tsx:70`, `AuthContext.tsx:557`, and `AdminPyqManagementPage.tsx:807` |
| Production build | `npm.cmd run build` | Exit `0`; `3648` modules transformed; PWA precached `31` entries; existing >500 KB chunk advisory |
| Whitespace | `git diff --check` | Exit `0`; no whitespace errors |

### Git and scope evidence

The final worktree is intentionally not clean because it contains preserved Phase 7.0 work: `git status --short` reported `42` entries (`24` modified tracked paths and `18` untracked paths). The overall tracked `git diff --stat` is `24 files changed, 2584 insertions(+), 593 deletions(-)`; this includes unrelated/pre-existing Phase 7.0 changes and excludes untracked files. P70-IR-04 files are limited to the four source modules and four regression files listed above, plus this report and the review package. The only migration path reported by `git diff --name-only -- supabase/migrations` is the pre-existing EOF-only difference in `0015_phase5_column_privilege_lockdown.sql`; this follow-up did not modify it. No migration `0019` exists.

No migration `0001`–`0018`, SQL, schema, RLS, grants, RPC, Storage, Supabase configuration, Phase 7.1 implementation, or unrelated dependency was changed for this remediation. No commit, push, reset, rebase, clean, or stash was performed. P70-IR-04 remains **pending independent review**; this report does not self-approve it.

## 12. P70-IR-05 Paper Attribution Audit — Before Implementation

The Revision 11 audit-plan requirement at §3.5 says question-to-paper resolution must use `paperById.get(question.paper_id)?.paper_number`, accept only explicit `1 | 2`, and leave unresolved activity out of paper-specific analytics without inferring Paper 1.

### Mapping source and inspected data flows

- The schema types identify `questions.paper_id` as a required string and `papers.paper_number` as a number. The runtime resolver must still tolerate missing joins and malformed/null values from incomplete or mocked responses. The authoritative classification is `question.paper_id -> papers.id -> papers.paper_number`; paper titles and mock `test_mode` are not substitutes.
- The live Dashboard builds `paperById` from `fetchStudentSyllabusTree()`. Its PYQ, practice, and mock events call `resolveExamPaperCode(paper?.paper_number)`. `buildAccuracyTrajectorySeries()` only counts `'paper_1'`/`'paper_2'`; `buildUnifiedWeakTopics()` retains unresolved-topic activity as `Unassigned`. The Dashboard's PYQ overall solved set also retains attempts whose resolved paper code is null.
- A remaining direct fallback exists in `StudentSyllabusPage.tsx`: `paper?.paper_number === 2 ? 2 : 1`. An absent or invalid mapping is counted as Paper 1. Dashboard syllabus snapshots also discard unresolved topics before computing overall syllabus totals.
- Dedicated PYQ analytics flow through `StudentPyqPracticePage.tsx` -> `computePyqAnalytics()`. The service groups every attempted question into a paper bucket by `question.paper_id` and uses a title-only map; it never validates `paper_number`. Thus a missing/invalid mapping can still appear in a paper-specific bucket under a title or generic `"Paper"`.
- Practice analytics flow through both `StudentPracticeAnalyticsPage.tsx` and `StudentPracticeHubPage.tsx` -> `listStudentPracticeAnswersWithMeta()` -> `computePracticeAnalytics()`. The service supplies only paper titles; `byPaper` groups every row by paper ID. Dashboard practice summary rows follow `listStudentPracticeSummaryMeta()` and are reclassified against the syllabus-tree paper map, but the standalone practice aggregate is not.
- Mock analytics flow through `StudentMocksHubPage.tsx` -> `listStudentMockAnswersWithMeta()` -> `computeMockAnalytics()`, and Dashboard -> `listStudentMockAnswerMetrics()` -> `computeMockAnalytics()`. Both service mappings supply paper titles but not `paper_number`; `paperPerformance` groups all answered rows by the title. Topic and time aggregates are otherwise question-level and can retain valid unresolved activity.
- A submitted practice-session result breakdown in `StudentPracticeSessionPage.tsx` also groups by question paper ID/title without resolving `paper_number`. The mock simulator has no equivalent paper-specific answer breakdown; its topic breakdown has no paper attribution. Mock section snapshots carry explicit nullable `paper_number` and do not default it.
- The current integration test's missing-paper fixture has no attempt for that question, so it did not demonstrate that unresolved activity remains in overall totals or is excluded from paper-specific totals. Existing utility tests cover a few resolver inputs but not service mapping or those aggregates.

### Defects identified before source edits

1. Paper-specific PYQ, practice, mock, and practice-session breakdowns can include rows without a verified Paper 1/Paper 2 number because they group or label by paper ID/title alone.
2. `StudentSyllabusPage` actively infers Paper 1 when no mapping resolves.
3. Dashboard syllabus snapshots drop unresolved topics from overall syllabus totals instead of retaining their progress in the overall calculation.
4. Existing tests do not exercise resolved/unresolved mapping through service/dashboard aggregates; the current dashboard fixture does not attempt its unresolved question.

These are the P70-IR-05 source areas and regression surfaces identified for the implementation below; no source files have been edited at this audit checkpoint.

## 13. P70-IR-05 Final Remediation — Source, Regression, and Validation Evidence

P70-IR-05 is implemented and awaiting independent review. This section supersedes the earlier P70-IR-05 summary under Section 4; the preceding Section 12 remains the pre-edit audit record.

### Original defect and root cause

The authoritative mapping is `questions.paper_id -> papers.id -> papers.paper_number`. Some paths previously treated `paper_number !== 2` as Paper 1, while standalone PYQ, practice, mock, and practice-session breakdowns grouped by paper ID/title without validating the paper number. Missing joins, null values, invalid numbers, and unknown paper IDs could therefore be attributed to Paper 1 or included in a paper-specific bucket. Dashboard syllabus snapshots also omitted unresolved topics from overall progress.

### Source changes and final data-flow behavior

| Area | Source files | Final behavior |
|---|---|---|
| Shared mapping | `src/lib/examPaper.ts`, `src/lib/studentDashboard.ts`, `src/types/domain.ts` | `resolveExamPaperNumber()` and `resolveExamPaperCode()` accept only numeric `1` or `2`; absent, null, malformed, string, or other values return `null`. The display label is `Unassigned`. Dashboard weak-topic and continue-learning types allow that label. |
| Syllabus progress | `src/lib/progress.ts`, `src/pages/student/StudentSyllabusPage.tsx`, `src/pages/student/StudentDashboardPage.tsx` | Syllabus mapping uses the strict resolver. Unresolved topics contribute to overall syllabus progress and topic counts, but not Paper 1/2 percentages. When either mapping is unresolved, overall progress uses an equal-weight average of all topics and the visible formula description now states that behavior; otherwise, the existing 1:2 weighting remains when both papers are represented. |
| Dashboard activity | `src/pages/student/StudentDashboardPage.tsx`, `src/lib/studentDashboard.ts` | PYQ, practice, mock, unit, material, and video attribution resolves against the Dashboard's existing syllabus-tree `paperById` map, preserving selected Paper 2 subject scope. Unresolved attempts remain in overall and topic metrics where supported, receive `Unassigned` labels where shown, and are excluded from paper-specific counts, accuracy, and weak-topic paper labels. |
| PYQ analytics | `src/services/pyqAnalyticsService.ts`, `src/pages/student/StudentPyqPracticePage.tsx` | The page supplies a required strict map built from syllabus-tree paper rows. `computePyqAnalytics()` includes only explicitly resolved codes in `byPaper`; overall question/submission and topic analytics remain available. |
| Practice analytics | `src/services/practiceSessionService.ts`, `src/lib/practiceAnalytics.ts`, `src/pages/student/StudentPracticeSessionPage.tsx` | Service mapping fetches `paper_number`; unresolved answer rows carry `paperCode: null`. `byPaper` and session paper breakdowns include only resolved codes; overall, topic, difficulty, and format aggregates retain valid unresolved activity. |
| Mock analytics | `src/services/mockAttemptService.ts`, `src/lib/mockAnalytics.ts` | Service mapping fetches `paper_number`; unresolved answers retain overall, topic, and response-time analytics but are skipped in `paperPerformance`. |

No title, mock mode, missing-value default, or raw-score-derived substitute is used to infer a paper. Explicit Paper 1 and Paper 2 continue to produce their existing categories. The Dashboard continues using its selected-subject syllabus tree rather than a global paper map.

### Regression tests

- `src/lib/__tests__/examPaper.test.ts`: explicit 1/2, null, missing, zero, invalid numbers, strings, unknown paper ID, and `Unassigned` display.
- `src/lib/__tests__/progress.test.ts`: resolved and unresolved topics; paper-only percentages exclude unresolved topics; overall count includes them; equal-weight formula text matches the calculation.
- `src/lib/__tests__/phase4.test.ts`: PYQ paper buckets include only resolved Paper 1/2 while topic/overall analytics retain unresolved attempts.
- `src/lib/__tests__/phase5.test.ts` and `src/lib/__tests__/phase6.test.ts`: practice and mock unresolved answers remain in overall/topic/weak-topic metrics but not paper totals.
- `src/services/__tests__/phase5Services.test.ts` and `src/services/__tests__/phase6Services.test.ts`: real service mapping tests cover valid 1/2, invalid paper number, and an unknown paper mapping; analytics preserve unresolved activity and omit it from paper totals.
- `src/pages/__tests__/StudentDashboardPage.test.tsx`: service-to-Dashboard integration covers valid Paper 1/2, invalid paper number, and a missing paper row. All four valid activities remain in overall totals while only the two explicitly resolved question mappings contribute to paper totals.
- `src/lib/__tests__/studentDashboard.test.ts`: exercises strict resolver and unresolved-label behavior in Dashboard analytics.

### Final validation

Commands were run against the final source state:

| Check | Command | Result |
|---|---|---|
| Focused regression tests | `npm.cmd test -- --maxWorkers=1 src/lib/__tests__/examPaper.test.ts src/lib/__tests__/studentDashboard.test.ts src/lib/__tests__/progress.test.ts src/lib/__tests__/phase4.test.ts src/lib/__tests__/phase5.test.ts src/lib/__tests__/phase6.test.ts src/services/__tests__/phase4Services.test.ts src/services/__tests__/phase5Services.test.ts src/services/__tests__/phase6Services.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | Exit `0`; 10 files, 60 tests passed; `75.61s` |
| Full Vitest suite | `npm.cmd test -- --maxWorkers=1` | Exit `0`; 20 files, 111 tests passed; `130.29s` |
| TypeScript | `npm.cmd exec -- tsc -b` | Exit `0`; no diagnostics |
| Lint | `npm.cmd run lint` | Exit `0`; 3 existing warnings (`ThemeContext.tsx:70`, `AuthContext.tsx:557`, `AdminPyqManagementPage.tsx:807`), no errors |
| Production build | `npm.cmd run build` | Exit `0`; 3649 modules transformed, PWA generated with 31 precache entries; existing >500 kB chunk advisory |
| Whitespace | `git diff --check` | Exit `0`; no whitespace errors. Git emitted only working-copy LF-to-CRLF notices for pre-existing/modified files. |

Final focused run: exit `0`, 10 test files and 60 tests passed in `75.61s`. The Vitest runner noted jsdom setup overhead for 10 files. Final full suite: exit `0`, 20 test files and 111 tests passed in `130.29s`; the runner noted jsdom setup overhead for 20 files. No tests failed or skipped.

### Git and scope evidence

Final worktree status: `52` entries (`32` tracked changes, `20` untracked). The aggregate tracked diff is `32 files changed, 2,982 insertions(+), 629 deletions(-)`; it includes existing unrelated Phase 7.0 work and is not a P70-IR-05-only diff. The P70-IR-05 files are enumerated by area above. `git diff --name-only -- supabase/migrations` reports only the pre-existing EOF-only difference in migration `0015_phase5_column_privilege_lockdown.sql`; the migration directory contains no `0019` file. No migrations, SQL/schema, RLS, grants, RPCs, Storage, Supabase configuration, Phase 7.1, or dependencies were changed for this finding. No commit, push, reset, rebase, clean, or stash was performed.

## P70-IR-05 Final Narrow Follow-Up — Admin Mapping Preservation and Direct PYQ Test

**Status:** Implemented; pending independent review. This follow-up does not accept P70-IR-05.

### Findings addressed

1. The admin edit form previously mapped every existing `paper_number` other than `2` to `1`, and always included the form value in the update payload. Existing null, missing, or invalid mappings could therefore be silently changed to Paper 1 while editing another field.
2. PYQ analytics had no direct regression test for an attempt on a real existing question whose paper mapping resolves to null. The pre-existing orphan attempt did not establish that behavior.

### Exact changes

- [src/lib/validation.ts](../src/lib/validation.ts): the paper form schema now accepts an explicit internal `unresolved` edit sentinel in addition to validated numeric values.
- [src/pages/admin/AdminSyllabusManagementPage.tsx](../src/pages/admin/AdminSyllabusManagementPage.tsx): editing an existing mapping other than 1 or 2 initializes the form to `unresolved`; that option is visible in the selector. Saving that unchanged state omits `paper_number` from `PaperUpdate`. Selecting 1 or 2 explicitly includes the number. New paper creation still defaults to Paper 1 and cannot submit the unresolved sentinel.
- [src/pages/__tests__/AdminSyllabusManagementPage.test.tsx](../src/pages/__tests__/AdminSyllabusManagementPage.test.tsx): component tests cover existing Paper 1/2, existing null/missing/invalid mapping preservation on unrelated edits, explicit Paper 1/2 selection, and the new-paper Paper 1 default.
- [src/lib/__tests__/phase4.test.ts](../src/lib/__tests__/phase4.test.ts): direct `computePyqAnalytics()` tests now use existing question records with null and invalid paper numbers, verify overall submissions/correctness/accuracy and topic analytics retain those attempts, and verify only explicit Paper 1/2 records enter paper buckets. A separate test retains a true orphan attempt to keep it distinct from an existing unresolved question. `pyqAnalyticsService.ts` required no implementation change.

### Validation for this follow-up

| Check | Exact command | Result |
|---|---|---|
| Focused Admin and PYQ tests | `npm test -- src/pages/__tests__/AdminSyllabusManagementPage.test.tsx src/lib/__tests__/phase4.test.ts` | Exit `0`; 2 files, 14 tests passed. |
| Full serial Vitest suite | `npm test -- --maxWorkers=1 --no-file-parallelism` | Exit `0`; 21 files, 121 tests passed in `79.92s`. Vitest reported jsdom setup overhead. |
| TypeScript | `npx tsc -b --pretty false` | Exit `0`; no diagnostics. |
| Lint | `npm run lint` | Exit `0`; 3 warnings, 0 errors: `ThemeContext.tsx:70`, `AuthContext.tsx:557`, `AdminPyqManagementPage.tsx:807`. |
| Production build | `npm run build` | Exit `0`; TypeScript and Vite succeeded; 3649 modules transformed; PWA generated with 31 precache entries. Existing advisory: a generated JS chunk exceeds 500 kB. |
| Whitespace | `git diff --check` | Exit `0`; no whitespace errors. |

The attempted serial command `npm test -- --maxWorkers=1 --minWorkers=1` exited `1` because this installed Vitest version does not support `--minWorkers`; it was replaced with the successful `--maxWorkers=1 --no-file-parallelism` invocation above.

### Current worktree and scope evidence

At final inspection, `git status --short` reported 55 entries (34 tracked modifications and 21 untracked paths); this is the existing Phase 7.0 worktree plus this follow-up, and is not a clean/isolated feature branch. The current HEAD remains `38ab3713e0f7c6a7796125205d2fa18717800fdf`. Relevant source/test paths for this follow-up are the four files listed above. The only migration diff remains the pre-existing EOF-only difference in `supabase/migrations/0015_phase5_column_privilege_lockdown.sql`; no migration `0019` exists. No database, SQL/schema, RLS, grants, RPC, Storage, Supabase configuration, Phase 7.1, or dependency changes were made. No commit or push occurred. No reset, rebase, clean, or stash occurred.
