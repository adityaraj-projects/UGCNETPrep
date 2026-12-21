# P70-IR-07 Remediation Report

**Status:** Implemented; pending independent review. This report does not declare P70-IR-07 accepted.

## Finding and scope

The initial Phase 7.0 finding identified wildcard selections in notification, user-notification, and test-answer queries. Before the P70-IR-07 follow-up, P70-IR-02 had already narrowed the student notification and user read-state queries; the remaining notification wildcard issue was in admin notification CRUD. Unnecessary columns included `test_answers.submitted_answer` JSONB in analytics flows.

The remediation is limited to explicit column selection and related types/tests. It does not change database schema, permissions, RLS, filtering, pagination, ordering, or analytics semantics.

## Affected query inventory and selections

| Query / consumer | Selection after remediation | Notes |
|---|---|---|
| Admin notification list | `id, exam_cycle_id, title, message, category, verification_status, content_status, source_label, target_audience, scheduled_for, expires_at` | Covers the fields consumed by the admin panel. `created_at` is still used for ordering but need not be returned. |
| Admin notification create/update return | Same admin notification column list | Returned row remains sufficient for editing and archive state. |
| Student notification list | `id, title, message, category, verification_status, source_label, target_audience, content_status, scheduled_for, expires_at, created_at` | Already explicitly selected before P70-IR-07 under P70-IR-02; P70-IR-07 did not change this query. `created_at` is displayed and scheduling/expiry fields support the active-notification logic. |
| User notification read-state list | `id, notification_id, is_read, read_at, is_archived, created_at` | Already explicitly selected before P70-IR-07 under P70-IR-02; P70-IR-07 did not change this query. `user_id` remains an equality filter, not a returned column. |
| Mock-answer analytics (`listStudentMockAnswersWithMeta`, `listStudentMockAnswerMetrics`) | `attempt_id, question_id, is_answered, is_correct, marks_awarded, response_time_seconds` | Both analytics queries use `SAFE_TEST_ANSWER_SUMMARY_COLS`. `submitted_answer` is not fetched. |
| Mock attempt detail / simulator restore | `question_id, submitted_answer, is_visited, is_answered, is_marked_for_review, is_correct, marks_awarded` | Replaces the detail query's wildcard with an explicit list. The simulator restores a student's own submitted response from `submitted_answer`; this is the one reviewed flow that requires it. The query remains scoped to the requested `attempt_id`, and existing RLS is unchanged. |

`markNotificationRead` and `markNotificationsRead` are upserts without a returned selection. They were not changed.

### Before/after at the P70-IR-07 boundary

| Query | Pre-P70-IR-07 working-tree selection | P70-IR-07 result |
|---|---|---|
| Admin notification list | `*` | `SAFE_NOTIFICATION_ADMIN_COLS` |
| Admin notification insert return | `*` | `SAFE_NOTIFICATION_ADMIN_COLS` |
| Admin notification update return | `*` | `SAFE_NOTIFICATION_ADMIN_COLS` |
| Student notification list | `SAFE_NOTIFICATION_PUBLIC_COLS` (already set by P70-IR-02) | Unchanged; remains `SAFE_NOTIFICATION_PUBLIC_COLS` |
| User notification read-state list | `SAFE_USER_NOTIFICATION_COLS` (already set by P70-IR-02) | Unchanged; remains `SAFE_USER_NOTIFICATION_COLS` |
| Mock attempt detail answers | `*` | `SAFE_TEST_ANSWER_DETAIL_COLS` |
| `listStudentMockAnswersWithMeta` analytics | `*` | `SAFE_TEST_ANSWER_SUMMARY_COLS` |
| `listStudentMockAnswerMetrics` analytics | Already using `SAFE_TEST_ANSWER_SUMMARY_COLS` in prior Phase 7.0 work | Unchanged |
| Notification delete and read-state upserts | No returned selection | Unchanged; no selected rows |

**Historical-source distinction:** Git `HEAD` (`664e375`) and the earlier available commit (`d98595e`) both show `.select('*')` for student notifications. Those are older committed snapshots, not the pre-P70-IR-07 working-tree state. The P70-IR-02 source snapshot in `docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md` (around lines 10599–10662) shows `SAFE_NOTIFICATION_PUBLIC_COLS` for student notifications and `SAFE_USER_NOTIFICATION_COLS` for read states; `docs/PHASE_7_0_REMEDIATION_REPORT.md` lines 80–81 also records those explicit selections as P70-IR-02 callers. The available Git history has no committed snapshot between the older `HEAD` and that uncommitted P70-IR-02 state. Therefore, the student notification selection is classified as already explicit before P70-IR-07, not as a change made by P70-IR-07.

The application-wide service search found no remaining wildcard selection on `notifications`, `user_notifications`, or `test_answers`. Other wildcard queries on different tables (including mock attempt/configuration detail and practice-session review) are outside these three affected query categories and were not broadly refactored. Practice answer analytics already selects `SAFE_PRACTICE_ANSWER_METRIC_COLS`; its separate practice-session review flow was left intact.

## Source changes

- `src/services/notificationService.ts`: narrows admin notification list/create/update returns to `AdminNotificationRow` using an explicit admin column list. Its student notification and user read-state selections were already explicit before P70-IR-07 and were retained, not changed by this follow-up.
- `src/components/admin/AdminPlatformNotificationsPanel.tsx`: consumes the narrowed `AdminNotificationRow` type.
- `src/services/mockAttemptService.ts`: analytics uses the safe summary columns; attempt-detail answers use `SAFE_TEST_ANSWER_DETAIL_COLS` and a `Pick` type that matches the selected fields.
- `src/services/__tests__/phase3Services.test.ts`: checks explicit notification selections, expected mapped results, and that the user-specific read-state query still filters on `user_id`.
- `src/services/__tests__/phase6Services.test.ts`: checks analytics selections and absence of `submitted_answer`, plus the exact explicit answer-detail selection.

## Regression coverage

- Notification service tests exercise admin list/create/update and student notification/read-state mapping. They assert explicit selections, no wildcard or `submitted_answer`, and preservation of the user filter.
- Mock analytics tests assert that both analytics call paths select only the summary columns, map explicit Paper 1/Paper 2 and unresolved paper mappings as before, and never select `submitted_answer`.
- Mock detail tests assert the review-answer selection is exact and retain existing assertions that question and option queries omit answer-key/explanation fields.

## Validation results

| Command | Result |
|---|---|
| `npm test -- src/services/__tests__/phase3Services.test.ts src/services/__tests__/phase6Services.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | Exit 0; 3 files passed, 20 tests passed. |
| `npm test -- --maxWorkers=1 --no-file-parallelism` | Exit 0; 21 files passed, 126 tests passed. Vitest reported the existing jsdom environment performance advisory. |
| `npx tsc -b` | Exit 0. |
| `npm run lint` | Exit 0; emitted three warnings in `ThemeContext.tsx`, `AuthContext.tsx`, and `AdminPyqManagementPage.tsx` (Fast Refresh / React Compiler warnings). |
| `npm run build` | Exit 0; TypeScript build and Vite production build succeeded (3,649 modules). Vite emitted the existing >500 kB chunk-size advisory; PWA assets were generated. |
| `git diff --check` | Exit 0; no whitespace errors. Git emitted line-ending conversion warnings for existing modified files. |

## Database and security boundaries

- No SQL, schema, grants, RLS policies, RPCs, Storage, or Supabase configuration were changed for this remediation.
- No live Supabase verification was performed.
- Migration inventory contains `0001`–`0018` (18 SQL migration files); migration `0019` does not exist.
- The worktree has an existing EOF-only difference in `supabase/migrations/0015_phase5_column_privilege_lockdown.sql`; its SQL statement is unchanged and it was preserved. No migration was changed for P70-IR-07.
- The explicit detail selection still includes `submitted_answer` only for the existing authorized mock-attempt restore flow. Analytics-only queries exclude it.

## P70-IR-07 scoped diff summary

The P70-IR-07 query-selection changes are limited to:

- Admin notification list/create/update: wildcard return selections replaced with `SAFE_NOTIFICATION_ADMIN_COLS`.
- Mock attempt detail answers: wildcard replaced with `SAFE_TEST_ANSWER_DETAIL_COLS`.
- `listStudentMockAnswersWithMeta` analytics: wildcard replaced with `SAFE_TEST_ANSWER_SUMMARY_COLS`.
- Related row typing and regression assertions for these selections.

The student notification list and user read-state list are not part of this diff: both were already using their explicit safe-column constants before P70-IR-07. `listStudentMockAnswerMetrics` was also already using the summary selection. Notification delete and read-state upserts return no selected rows and were not changed.

The current Git diff for the affected paths is cumulative and includes earlier Phase 7.0 work in those same files; it must not be presented as an IR07-only patch. No P70-IR-07 diff changes the student notification selector, filters, ordering, pagination, or joins.

## Worktree and review state

The repository worktree remains dirty with accumulated earlier Phase 7.0 changes. Its `git diff` is cumulative and must not be interpreted as a P70-IR-07-only diff. The targeted P70-IR-07 inventory above distinguishes the relevant query and test behavior; unrelated existing changes were preserved. `git diff --check` passed.

No commit, push, reset, rebase, clean, or stash operation was performed. Independent source-code and regression-test review remains outstanding; do not treat this report as self-approval.
