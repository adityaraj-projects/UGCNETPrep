# P70-IR-06 Remediation Report — Authoritative Timestamp Integrity

## Status

Implementation and local validation are complete. P70-IR-06 is **not self-approved**; independent review remains required.

## Original defect

Time-based student analytics could manufacture activity times from fields with different semantics:

- Practice answer analytics selected broad answer rows and used `updated_at` when `answered_at` was unavailable.
- Mock submission analytics used `submitted_at ?? started_at`, treating attempt start as submission.
- The dashboard's recent mock list could retain untimestamped attempts and display them as unavailable-time records.

This could make edits or attempt starts appear to be answer/submission events and could include invalid records in time-based trends.

## Timestamp data flow and final behavior

### Practice answer analytics

`listStudentPracticeAnswersWithMeta()` in `src/services/practiceSessionService.ts` selects `question_id, is_correct, marks_awarded, answered_at` through `SAFE_PRACTICE_ANSWER_METRIC_COLS`. It no longer selects or falls back to `updated_at`. The service parses `answered_at`, rejects missing or non-finite values, normalizes accepted values to ISO timestamps, and returns only valid timestamped answers to `computePracticeAnalytics()`.

The dashboard summary path is separate. Its existing query selects answer `answered_at` and session `submitted_at`, `expires_at`, and `started_at`. `resolvePracticeEventTimestampIso()` prioritizes a valid answer timestamp; for the existing session-level event semantics it may use `submitted_at` for submitted sessions or `expires_at` for expired sessions. It never uses `updated_at` or `started_at`. If no valid status-appropriate timestamp exists, the service and dashboard omit the event. `expires_at` remains selected because the existing expired-session dashboard behavior uses it as the expiry event time.

`StudentDashboardPage.tsx` now filters out a practice metric row when timestamp resolution returns `null`, rather than representing the missing timestamp as an empty string.

### Mock submissions

`computeMockAnalytics()` in `src/lib/mockAnalytics.ts` now admits only `submitted`/`auto_submitted` attempts with a string `submittedAt` that parses to a finite time. It sorts and builds the trend using `submittedAt` only. Answer metrics are limited to those timestamp-valid completed attempts; missing/invalid submissions therefore cannot affect answer timing or paper/topic analytics through this function.

`buildRecentMockSummaries()` in `src/lib/studentDashboard.ts` applies the same valid-`submitted_at` requirement, orders by `submitted_at DESC`, then applies its limit. Missing or invalid submission times are excluded rather than presented as recent timed attempts. The dashboard no longer passes `started_at` into this helper.

The existing mock-answer service path in `src/services/mockAttemptService.ts` already selected `submitted_at`, filtered for valid finite submission timestamps, and emitted that exact value as `timestampIso`; this behavior was retained and is now covered by a direct service regression test. Its query's `started_at` ordering is used for paginated retrieval only, not as the analytics event timestamp or as a fallback.

## Source and test files changed for this remediation

Production:

- `src/services/practiceSessionService.ts`
- `src/lib/mockAnalytics.ts`
- `src/lib/studentDashboard.ts`
- `src/pages/student/StudentDashboardPage.tsx`

Regression tests:

- `src/services/__tests__/phase5Services.test.ts`
- `src/services/__tests__/phase6Services.test.ts`
- `src/lib/__tests__/phase6.test.ts`
- `src/lib/__tests__/studentDashboard.test.ts`

This report is the requested documentation deliverable. These paths were already part of a larger pre-existing dirty Phase 7.0 worktree; the list above identifies the files touched for P70-IR-06, not all dirty files.

## Regression coverage

- Practice service test asserts the exact answer-metric selection excludes `updated_at`; a valid `updated_at` cannot rescue missing or invalid `answered_at`; only the valid answer reaches daily analytics.
- Practice dashboard tests verify valid `answered_at` is preferred and that missing/invalid authoritative timestamps produce no finalized answer events.
- Mock service test asserts its attempt query selects `submitted_at` but not `started_at`, and excludes null/invalid submissions even when `started_at` is valid.
- Mock analytics test includes valid, null, and invalid `submittedAt` records with deliberately different valid `startedAt` values. It verifies only valid submissions contribute, are ordered by `submittedAt`, and their answers alone contribute to time-per-question metrics.
- Recent mock summary test verifies records with null or invalid `submitted_at` are omitted; valid score semantics, including a genuine zero percentage, remain intact.

## Validation results

| Command | Result |
|---|---|
| `npm test -- src/services/__tests__/phase5Services.test.ts src/services/__tests__/phase6Services.test.ts src/lib/__tests__/phase6.test.ts src/lib/__tests__/studentDashboard.test.ts` | Passed: 4 files, 34 tests |
| `npm test -- --maxWorkers=1 --no-file-parallelism` | Passed serially: 21 files, 125 tests |
| `npx tsc -b --pretty false` | Passed, exit code 0 |
| `npm run lint` | Passed, exit code 0; existing warnings listed below |
| `npm run build` | Passed, exit code 0; TypeScript build and Vite production build completed |
| `git diff --check` | Passed, exit code 0; Git emitted line-ending conversion warnings for existing modified files |

Lint warnings (no lint errors):

- `src/contexts/ThemeContext.tsx:70` — `react(only-export-components)`
- `src/contexts/AuthContext.tsx:557` — `react(only-export-components)`
- `src/pages/admin/AdminPyqManagementPage.tsx:807` — `react(incompatible-library)`

Production-build warning: the minified main JavaScript chunk is larger than 500 kB (`index-C2Wo4HN-.js`, 681.77 kB). The build completed successfully.

An initial serial-suite invocation used unsupported Vitest option `--minWorkers` and exited before running tests. The supported serial command shown above was then run successfully.

## Scope and worktree notes

- No application schema, SQL, RLS, grants, RPC, Storage, or Supabase configuration changes were made for P70-IR-06.
- No migration 0019 exists. Migration `0015_phase5_column_privilege_lockdown.sql` remains modified only by an existing end-of-file newline difference; it was not changed for this remediation.
- No live Supabase verification was performed.
- At final validation, the pre-existing worktree contained 34 modified tracked files and 21 untracked paths. This report adds one untracked file, for 34 modified tracked files and 22 untracked paths (56 `git status --short` entries). The unrelated pre-existing changes were preserved.
- No commit or push was made.

## Remaining limitations

Validation uses local unit/service tests with mocked query responses; it does not establish live database timestamp quality or Supabase behavior. The established dashboard convention of using the finalized session's `submitted_at` or `expires_at` where an answer timestamp is absent is preserved and should be included in independent semantic review.
