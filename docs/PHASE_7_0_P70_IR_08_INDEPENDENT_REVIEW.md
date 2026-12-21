# P70-IR-08 Independent Review

## Scope and evidence standard

This is a read-only audit of mock publication status, student discovery, historical attempts, and authorization. Source and migration claims below are static inspection; tests are identified as test-code evidence, not as tests executed for this audit. No live Supabase project was queried, so live RLS, stored data, and deployed migration state remain unverified.

Evidence labels:

- **[Source]** Current application code inspected.
- **[SQL]** Migration source inspected; this does not prove that the migration is deployed.
- **[Test code]** An automated test contains the stated assertion or fixture; it was not run during this audit.
- **[Not verified]** Requires live database or runtime evidence.

## Executive finding and verdict

The original claim that mock metadata has no publication status is **not substantiated by current source or migration SQL**. `mock_tests.status` exists, is non-null, defaults to `draft`, and uses the `content_status` enum. Student catalog discovery selects mock rows with `status = 'published'`; migration 0017 separately restricts non-admin RLS reads to published rows, and `start_mock_attempt` rejects a non-published mock for non-admin callers. The lookup selecting only `id, title, test_mode` belongs to the student’s own historical-attempt summary path, not catalog discovery.

**Independent-review verdict:** The reported defect, as phrased (“mock metadata lacks publication status”), is not confirmed. Static source and SQL show separate publication status and discovery/access gates. This is not an overall clean security pass: the audit found a related, source-verifiable gap in ensuring every question attached to a published mock is itself student-readable, plus a conditional ownership-boundary risk described below. Neither was live-exploited or database-tested. No implementation was authorized or performed.

## 1. Schema and publication semantics

### Actual status model

- **[SQL]** Migration `0001_extensions_and_types.sql:22-27` defines `public.content_status` with exactly `draft`, `review`, `published`, and `archived`.
- **[SQL]** Migration `0004_content_and_assessments.sql:108-122` creates `public.mock_tests`; `status public.content_status NOT NULL DEFAULT 'draft'` is at line 118. The schema therefore does not permit a normal SQL insert/update with a null or out-of-enum status.
- **[SQL]** Migration `0016_phase6_mock_exam_system.sql:7-28` adds scheduling, answer-release, cloning, and `owner_id` metadata. It does not add a separate `published_at`, `archived_at`, or visibility column. Publication/archival is represented by the single `status` field; schedule availability is separately represented by `schedule_mode`, `available_from`, and `available_until`.
- **[SQL]** Migration 0016 adds `idx_mock_tests_schedule` on `(status, schedule_mode, available_from, available_until)` at lines 203-204. Migration 0004 also defines the initial status default and attempt/question indexes.
- **[Source]** The generated database type defines `ContentStatusDb` as `'draft' | 'review' | 'published' | 'archived'` in `src/lib/supabase/types.ts:18`.
- **[Not verified]** No live schema/catalog query was made. These claims describe migration source, not a deployed database.

### Relevant migration scope

The mock-status and access definitions found in migrations 0001-0018 are:

1. `0001_extensions_and_types.sql:22-27` — status enum.
2. `0004_content_and_assessments.sql:108-122` — mock table and status default/constraint; `test_attempts` and `mock_test_questions` are defined immediately after.
3. `0006_row_level_security.sql:207-230, 251-275, 280-296` — question/option, mock, link, attempt, and answer policies.
4. `0016_phase6_mock_exam_system.sql:7-28, 113-190, 203-204` — mock metadata, owner column, schedule index, and attempt/child immutability triggers.
5. `0017_phase6_rls_and_mock_rpcs.sql:7-73, 515-655, 772-926` — tightened RLS and privileges, start/submit/review RPCs.
6. `0018_phase6_audit_remediation.sql:7-63` — own-historical-attempt read exceptions for mocks, sections, and question links, plus admin attempt visibility.

**[SQL]** A search across migrations 0001-0018 found no mock publication schema or policy references in 0015. Migration 0015 is outside the mock publication policy trail; its current worktree modification predates this audit and was not changed here.

## 2. Admin publication lifecycle

- **Creation/draft saving — [Source]:** `AdminMockBuilderPage.tsx:152-180` defaults a new form to `status: 'draft'`. The save payload carries `v.status` (`:232-280`); `createMockTest` and `updateMockTest` persist that value in `mockTestService.ts:61-143`.
- **Editing — [Source]:** `openModal` initializes the form status from the existing row (`AdminMockBuilderPage.tsx:213-228`). The edit form has a status selector with Draft, In Review, Published, and Archived options (`:746-759`). Saving an edit persists the selected status along with other mock fields.
- **Publishing guard — [Source]:** `statusMutation` rejects publishing only when `bundle.questionLinks.length === 0` (`AdminMockBuilderPage.tsx:361-369`). The question picker filters its available options to `question.status === 'published'` (`:411-414`), but the publish guard does not re-check the status of questions already linked to the mock.
- **Toggle/unpublish/archive/restore — [Source]:** The list toggle changes a published mock to draft and every other status to published (`AdminMockBuilderPage.tsx:615-628`). The separate Archive action sets `archived` (`:631-637`). Thus an archived mock can be republished by the toggle; there is no distinct “restore to draft” action. The list filter omits a dedicated `review` option (`:522-535`), though “All Statuses” still includes such rows and the edit form exposes Review.
- **Published-mock editing after attempts — [SQL]:** `guard_mock_test_immutability()` in migration 0016 (`:113-185`) blocks changes to scoring, identity, duration, schedule, and related configuration after attempts exist. It explicitly allows controlled metadata changes including status, description, instructions, answer-release policy, and release time. The child trigger at `:160-185` blocks changing sections or question membership after attempts.
- **Clone/delete — [Source/SQL]:** Admin can clone through `clone_mock_test`; migration 0017 creates the clone with status `draft` (`:861-883`). Deleting a mock with attempts is blocked by the migration 0016 trigger (`:121-127`), and the admin UI tells the operator to archive instead.
- **Admin visibility — [Source/SQL]:** `listAdminMockTests()` loads all mock rows (`mockTestService.ts:32-35`). The admin route is limited by `ProtectedRoute` to `admin`/`super_admin` (`App.tsx:139-150`), and migration 0006's mock write/admin policy uses `public.is_admin()` (`:256-259`). Migration 0002 defines `is_admin()` for the `super_admin` and `admin` roles (`:68-80`). **[Test code]** No inspected test verifies that an admin can list all four statuses against an actual RLS-enabled database.

## 3. Student discovery and access flow

### New mock discovery

- **[Source]** `listStudentPublishedMocks()` in `src/services/mockTestService.ts:304-354` runs:

  ```ts
  client
    .from('mock_tests')
    .select('*')
    .eq('status', 'published')
    .is('owner_id', null)
    .order('created_at', { ascending: false });
  ```

  This selection includes `status`; it does not rely on the `id, title, test_mode` historical lookup. It then loads sections and counts linked `mock_test_questions` rows for those returned mock IDs. Paper 2 subject filtering is applied in the service after the database query.

- **[Source]** `StudentMocksHubPage.tsx:57-60` calls this service for the catalog. Mode filtering is an additional client-side catalog filter (`:97-99`). Scheduled mocks can be displayed with their time window; the page disables starting them before opening/after closing (`:224` onward).
- **[SQL]** Migration 0017's `mock_tests_published_read` policy allows admins or rows with `status = 'published'` (`:9-13`). Migration 0018 retains that rule and adds an exception for rows with an attempt owned by `auth.uid()` (`:7-18`). Thus a student-only authenticated caller cannot directly select draft/review/archived metadata merely by querying `mock_tests`.
- **[SQL]** Migration 0017's child section and question-link policies also gate new reads to published mocks and schedule availability (`:15-48`). Migration 0018 adds own-attempt exceptions for those child rows (`:20-58`).

### Starting and opening a mock

- **[Source]** Student catalog start calls `startMockAttemptRpc(mockTestId)` and navigates to `/student/mocks/${res.attempt.id}` (`StudentMocksHubPage.tsx:82-88`). Resume links also use an `attemptId` (`:173-183`).
- **[Source]** The route is `/student/mocks/:attemptId`, not a route keyed by raw mock-test ID (`App.tsx:111-129`). It is under the student `ProtectedRoute`, which requires authentication and one of the configured allowed roles (`App.tsx:111-115`, `ProtectedRoute.tsx:14-38`).
- **[SQL]** `start_mock_attempt(p_mock_test_id)` is `SECURITY DEFINER` but explicitly checks `v_mock.status <> 'published' AND NOT public.is_admin()` and raises “Mock test is not published” (`0017_phase6_rls_and_mock_rpcs.sql:515-548`). It also rejects a missing mock (`:538-544`) and later rejects a mock with no linked questions (`:595-603`). An admin can start a non-published mock because the function explicitly grants that exception; this is an admin capability, not student-only access.
- **[Source]** `fetchMockAttemptDetail(attemptId)` first selects `test_attempts` by attempt ID (`mockAttemptService.ts:118-126`), then selects the associated mock and children (`:128-149`). It throws when a query errors; it does not reinterpret a mock ID as an attempt ID. The simulator displays “Mock Attempt Unavailable” on query error or missing attempt/mock (`StudentMockSimulatorPage.tsx:671-684`).
- **[SQL]** Migration 0017 gives authenticated users SELECT on attempts/answers but its attempt policy is own-user scoped (`:55-73`); migration 0018 preserves own attempt scope while additionally allowing admins to inspect attempts (`:58-63`). Direct row reads do not depend solely on the client-supplied user ID.

### The `id, title, test_mode` lookup

- **[Source]** `listStudentMockAttempts()` selects a student's attempts, then fetches mock metadata with only `id, title, test_mode` (`mockAttemptService.ts:306-328`). This is used to label that student's attempt history/active attempts; it does not produce the new-exam catalog or decide whether a mock is eligible to start. When metadata is absent, it falls back to the attempt's `pattern_snapshot` (`:333-340`).
- **[Source]** The dashboard historical summary path is explicitly scoped to the mock IDs from the student's own attempt rows and selects `id, title, test_mode, status` (`mockAttemptService.ts:456-512`). It uses status to distinguish published from archived/draft summaries; the dashboard summary builder uses `pattern_snapshot` for unpublished or missing metadata (`studentDashboard.ts:738-759`).
- **[Source]** Another analytics enrichment lookup selects `id, test_mode, status` for mock IDs from finalized student attempts (`mockAttemptService.ts:635-647`); it is not a discovery query.

**Conclusion:** The reported three-column lookup is insufficient by itself to determine publication eligibility, but current source does not use it for that purpose. The catalog query independently filters by published status, RLS enforces publication for non-admin direct reads, and the start RPC checks publication again.

## 4. Historical attempt compatibility

- **[SQL]** Migration 0018 deliberately allows a student to read a mock row, its sections, and linked question rows when `test_attempts` contains that mock ID for the same `auth.uid()` (`0018_phase6_audit_remediation.sql:7-58`). This applies even when the mock is no longer published; it is an exception for history, not a catalog listing rule.
- **[SQL]** Attempt deletion of the mock is prevented once attempts exist by migration 0016 (`guard_mock_test_immutability`, `:121-127`). Configuration and child content are protected by immutability checks, while archive/status changes remain possible.
- **[Source]** Attempt summaries use a snapshot fallback when mock metadata is unavailable or unpublished (`studentDashboard.ts:738-759`; `mockAttemptService.ts:333-340`). The start RPC stores title, mode, and exam configuration in `pattern_snapshot` (`0017_phase6_rls_and_mock_rpcs.sql:617-630`).
- **[Source]** The full simulator detail loader requires the mock row and does not fall back to `pattern_snapshot` for the mock object (`mockAttemptService.ts:128-145`). Under the migration 0018 own-attempt policy, an archived row remains selectable; **[Not verified]** no live database test confirmed the deployed policy or actual archived attempt.
- **[SQL]** The history exception in migration 0018 applies to `mock_tests`, sections, and question-link rows; it does not add a historical-attempt exception to the separate `questions` or `question_options` policies. Those remain published-only for non-admins under migration 0006 (`:207-228`). Archiving a mock alone does not change its question statuses, but if a linked question is later unpublished, a historical simulator may no longer be able to load that question/options through ordinary RLS.
- **[SQL]** `get_mock_attempt_review()` checks that the attempt belongs to `auth.uid()`, is submitted/auto-submitted, and honors the answer-release policy (`0017_phase6_rls_and_mock_rpcs.sql:772-825`). It does not authorize by arbitrary mock ID.
- **[Test code]** `studentDashboard.test.ts:486-585` verifies snapshot-based historical summary display for an archived mock and preserves status semantics. `StudentDashboardPage.test.tsx:309-475` includes a missing-archived-metadata fixture and snapshot fallback. These are client/service fixture tests, not RLS tests. No inspected test proves a real archived mock's simulator review remains accessible through Supabase RLS.

## 5. RLS and authorization conclusions

| Question | Finding |
|---|---|
| Can a student-only caller directly retrieve a draft/review/archived mock without an attempt? | **No, per SQL source:** migration 0017 allows only admins or published rows; 0018 adds an own-attempt exception. Live policy deployment was not checked. |
| Can a student-only caller start a draft by calling the RPC with its ID? | **No, per SQL source:** `start_mock_attempt` rejects it unless `public.is_admin()` (`0017:546-548`). No database integration test was run. |
| Can a student access a previously attempted mock after it is archived? | **Intended yes, per SQL source:** migration 0018 adds own-attempt read predicates for metadata and children, and attempt immutability blocks deletion. Live behavior remains unverified. |
| Are attempt/answer reads scoped to the authenticated student? | **Yes, per SQL source:** attempt SELECT is own-user scoped (0017; admin exception in 0018); answer SELECT is scoped through the owning attempt. The review RPC independently checks `user_id`. |
| Are admin operations guarded? | **Per source/SQL:** admin route uses `ProtectedRoute`; table policies and `is_admin()` restrict writes. No live RLS validation was performed. |
| Is `owner_id` enforced by RLS? | **No policy use found in migrations 0001-0018.** The student catalog applies `.is('owner_id', null)` in application code, but RLS's published-row rule does not include `owner_id`. |

### Conditional `owner_id` risk

Migration 0016 adds `mock_tests.owner_id`, and student catalog discovery filters to null owner IDs (`mockTestService.ts:311-312`). The policies found in migrations 0006, 0017, and 0018 do not include an owner predicate. If non-null `owner_id` rows are intended to be private or owner-scoped, a direct authenticated query for a published row would not be constrained by that UI/service filter. The inspected create service does not set `owner_id`, and clone SQL does not populate it, so this audit did not establish that such rows currently exist or are created by the application. Treat as a **conditional authorization risk**, not a verified exposure of an existing row.

## 6. Related publication-integrity gap

This is separate from the original “missing mock publication status” claim:

1. **[Source]** The admin picker filters newly selectable questions to `question.status === 'published'` (`AdminMockBuilderPage.tsx:411-414`).
2. **[Source]** The publish guard checks only that at least one link exists (`:361-365`); it does not revalidate the linked question statuses.
3. **[Source]** Student catalog counts linked rows from `mock_test_questions` (`mockTestService.ts:329-354`).
4. **[SQL]** Question/link visibility is split: the published-mock link policy can expose links for a published mock (`0017:37-48`), while `questions_published_read` and `question_options_published_read` only expose published questions/options to non-admins (`0006:207-228`).
5. **[SQL]** `start_mock_attempt` counts all linked question rows joined to `questions` without requiring `q.status = 'published'` (`0017:595-603`); it seeds answer rows from all mock links (`:642-655`).
6. **[Source]** `fetchMockAttemptDetail` maps links to the question rows visible to the caller and drops links for which no question row was returned (`mockAttemptService.ts:150-205`).

**Confirmed from source/SQL:** The mock's published status does not ensure every linked question remains published. If an administrator unpublishes a linked question while leaving the mock published, catalog counts/start eligibility can include it while the student's question query is filtered by question RLS. This can yield an attempt whose question set is not fully visible to the student. **[Not verified]** No live reproduction or database test established whether this state currently exists.

## 7. Existing test coverage

| Required behavior | Existing evidence | Coverage gap |
|---|---|---|
| Published mock discovery | **[Test code]** `StudentDashboardPage.test.tsx:864-867` calls `listStudentPublishedMocks()` and asserts that a `status = 'published'` filter was logged. | Does not assert returned rows exclude draft/archive/review, does not assert the `owner_id IS NULL` filter, and does not exercise RLS. |
| Draft exclusion | **[Source/SQL]** Catalog query and RLS are status-filtered. | No direct result-level service test or database policy test found. |
| Archived exclusion from new discovery | **[Source/SQL]** Same published-only catalog filter and RLS. | No direct result-level/archive-discovery test found. |
| Historical attempt after archive | **[Test code]** Dashboard fixture tests exercise archived snapshot fallback; migration 0018 encodes own-attempt access. | No actual archived simulator/RLS integration test found. |
| Direct access to unpublished mock ID | **[Source/SQL]** Route takes attempt ID; RPC checks published status for non-admin. | No test invokes the real RPC/policies with a draft ID. |
| Missing/invalid publication status | **[SQL]** `NOT NULL` and enum constrain ordinary persisted values. | No test covers database constraint behavior or malformed mocked responses. |
| Admin visibility of drafts/archived | **[Source/SQL]** Admin list loads all rows; admin RLS policy permits admin. | No inspected test verifies the full admin status list against RLS. |
| Status-less `id, title, test_mode` lookup | **[Source]** It is the historical attempt label lookup. | Existing `listStudentMockAttempts` test checks score semantics, not that it is not used as a catalog gate. |
| Question status consistency | **[Source/SQL]** The conditions above are visible in code. | No regression test covers a published mock with a linked draft/archived question. |

`phase6Services.test.ts:23-43` tests the RPC wrapper invocation and error propagation using a mocked Supabase client; it does not execute the SQL function. `AppRoutes.test.tsx:175-199` verifies the student mocks route renders, not that publication rules are enforced.

## 8. Confirmed defects versus risks

### Original finding

**Not confirmed as phrased.** Mock metadata has a publication status, and the three-column lookup is not the student discovery query.

### Verified related gap

**Question publication eligibility is not kept in sync with mock publication.** A mock can remain published with a linked question whose status is no longer published; the admin guard and start RPC do not verify all linked questions, while question RLS hides unpublished question content from students. Static evidence supports a possible broken/incomplete student attempt. Runtime impact and existing data state were not verified.

### Conditional risk

**Owner isolation may be application-only.** If `owner_id` is intended to restrict published mocks, its null-only student catalog filter is not duplicated in RLS. No application write path setting `owner_id` was found, so current exposure is unproven.

### Coverage gap

The existing P70-IR-08 test comment says it checks `status='published' & owner_id=null`, but its inspected assertion checks only the status filter (`StudentDashboardPage.test.tsx:864-867`). It does not assert the owner filter or row-level exclusion.

## 9. Recommended remediation options (not implemented)

1. Keep the existing status field and catalog filter; correct the original finding description to distinguish historical metadata lookup from catalog discovery.
2. Add focused service tests asserting the returned catalog contains only published, unowned rows and explicitly checking `owner_id IS NULL`; add cases for draft, review, archived, and published rows.
3. Decide whether `owner_id` is an authorization boundary. If yes, enforce the intended owner rule in RLS (and in any start RPC) rather than relying on a catalog query filter. If no, document its actual meaning and consider whether the student filter is still intended.
4. Define the question lifecycle when a linked question is unpublished. Enforce eligibility when publishing and again at `start_mock_attempt`; preserve already-started historical attempts according to an explicit policy. Add tests for a published mock linked to a question that becomes draft/archived.
5. Add database integration tests for (a) student direct SELECT of draft/review/archived rows without an attempt, (b) student direct start of an unpublished mock, (c) own archived-attempt metadata/children/answer review, and (d) cross-user attempt denial.
6. Preserve immutable migrations 0001-0018. No implementation was made as part of this audit.

## 10. Migration assessment

- **Original status finding:** No schema migration is necessary; the `status` column and enum already exist. The issue is an incorrect interpretation of which query serves discovery.
- **Test/documentation corrections:** Can be done without a database migration.
- **Question-publication enforcement:** A client-only fix would not be a sufficient security/business-rule boundary. Updating the SQL start RPC (and possibly adding an RLS or constraint policy based on the chosen lifecycle) requires a forward migration if the behavior must be deployed to Supabase.
- **Owner isolation:** If `owner_id` is intended to be private, a server-enforced RLS change requires a forward migration. Whether that migration is genuinely required depends on confirming the ownership contract and whether any non-null owner rows exist.
- **No migration 0019 was created.** Live migration inventory/deployment state was not queried.

## 11. Validation plan and audit execution

### Recommended validation before accepting any follow-up

1. Add focused mock service tests for catalog status/owner filtering, direct RPC denial, archived history, and linked-question eligibility.
2. Run focused mock service, dashboard, and simulator tests; then the serial full Vitest suite, TypeScript checks, lint, production build, and `git diff --check`.
3. Apply any authorized forward migration to a local Supabase/Postgres test environment and exercise actual RLS/RPC behavior with student, admin, and cross-user identities.
4. Verify deployed migration state and representative data before claiming production behavior.

### Performed in this audit

- **[Source]** Inspected mock services, the student hub/dashboard/simulator, admin builder, route protection, and related tests.
- **[SQL]** Inspected the relevant status, table, RLS, trigger, and RPC definitions in migrations 0001-0018. No migration was edited.
- **[Test execution]** No tests, type checks, lint, or production build were run for this read-only audit.
- **[Live Supabase]** Not verified.
- **Worktree:** The worktree was already dirty before this report was created, including an existing modification to migration 0015 and prior Phase 7.0 files. This audit changed no application source, tests, SQL, configuration, or dependencies; it adds only this report. No commit, push, reset, rebase, clean, or stash operation was performed.
