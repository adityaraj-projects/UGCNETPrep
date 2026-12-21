# P70-IR-09 Independent Review

## Scope and evidence labels

Read-only audit of question publication changes, mock eligibility, attempt creation, student RLS visibility, and preservation of existing attempts. Migrations 0001-0018 were treated as immutable. No source, tests, SQL, configuration, or dependency files were edited.

Evidence labels used below:

- **[Verified in source]** Current application code was inspected.
- **[Verified in migration SQL]** Migration source was inspected; this does not prove deployment.
- **[Verified by automated test - source inspected, not run]** The existing test code contains the described fixture/assertion; no test was executed for this audit.
- **[Verified against live Supabase]** No claim in this report has this label; no live project was queried.
- **[Not verified]** Requires runtime or live database evidence.

## 1. Executive summary and verdict

**[Verified in source and migration SQL]** The question-publication concern is confirmed:

1. The admin mock question picker initially filters to published questions, but that is only a selection-time filter.
2. Admins can later set a linked question to draft, review, or archived while leaving the mock published. The application updates the question row; no inspected trigger synchronizes or blocks the linked mock.
3. The mock publish guard only checks that at least one link exists.
4. `start_mock_attempt` counts linked questions without checking question status and seeds answer rows for all links.
5. Student RLS hides question and option rows unless the question is currently published. The mock-link policy does not override the separate question/option policies.
6. `fetchMockAttemptDetail` silently drops links whose question rows were hidden by RLS. It can therefore return a successful bundle with fewer visible questions than the attempt's stored question/answer set.

**Independent-review verdict: P70-IR-09 is substantiated as a source/SQL integrity and historical-compatibility defect.** A student-only caller does not gain access to draft question content or answer keys; rather, a published mock can start an incomplete student-visible attempt. The status/visibility mismatch is verified statically. Existing affected database rows and live exploitability were not verified.

Historical safety is broader than question status alone: question edits can replace option rows and update answer keys without the mock attempt immutability trigger applying to those tables. Attempt score fields are persisted, but the attempt snapshot does not contain question text/options/answer-key versions, and the review RPC reads the current answer key. Exact historical presentation can therefore drift after question edits.

**Recommended direction:** Option C (server-side rejection of *new* attempts when any linked question is not published), combined with a narrow own-attempt RLS exception for reading historical question/options and a question-version/snapshot policy for content and answer-key fidelity. Preserve active/submitted attempts; do not rewrite stored answers or scores. This needs a forward migration for SQL behavior and a regression suite. No implementation or migration was authorized or created.

## 2. Question publication lifecycle

### Schema and statuses

- **[Verified in migration SQL]** Migration `0001_extensions_and_types.sql:22-27` defines `content_status` as `draft`, `review`, `published`, and `archived`.
- **[Verified in migration SQL]** `0004_content_and_assessments.sql:62-79` creates `questions`; `status` is `public.content_status NOT NULL DEFAULT 'draft'` at line 76. `question_options` is a separate table (`:82-93`) and has no publication-status column.
- **[Verified in migration SQL]** Migration 0012 adds question metadata but no mock-link lifecycle enforcement (`0012_phase5_question_bank_practice_engine.sql:4-17`). Migration 0014 adds the AI-generated-draft verification constraint (`0014_phase5_hardening.sql:87-98`); it does not prevent unpublishing a question linked to a mock.
- **[Verified in source]** New question forms default to Draft (`AdminQuestionBankPage.tsx:179-202`; `AdminPyqManagementPage.tsx:161`), expose Draft/Review/Published/Archived options (`AdminQuestionBankPage.tsx:1098-1104`; `AdminPyqManagementPage.tsx:908-914`), and carry the selected status in the create/edit payloads.
- **[Verified in migration SQL]** Bulk question import explicitly creates questions as Draft (`0014_phase5_hardening.sql:686-739`), so import does not automatically publish them.

### Status changes and editing

- **[Verified in source]** `AdminQuestionBankPage` provides a row-level publish toggle (published -> draft, otherwise -> published) and a separate archive action (`AdminQuestionBankPage.tsx:335-350, 640-666`). `updateQuestionStatus()` updates only `questions.status` after the AI-generated-draft verification guard (`questionBankService.ts:342-360`).
- **[Verified in source]** The question edit form saves a full question payload. `updateBankQuestion()` updates question metadata/status, deletes and recreates option rows, then upserts the answer key (`questionBankService.ts:224-280`). Its only special publication logic prevents an unverified AI-generated draft from becoming published; it does not check mock links or attempts.
- **[Verified in source]** `AdminPyqManagementPage` also toggles a question's status. Its toggle calls `updatePyqRecord()` with the whole record (`AdminPyqManagementPage.tsx:251-290`); that service updates the question and PYQ row, deletes/reinserts options, and upserts the answer key (`pyqService.ts:337-408`).
- **[Verified in source]** Thus both ordinary question-bank and PYQ administration can unpublish or archive a question; editing can also change text, scoring attributes, options, or answer key. These code paths do not consult linked mock IDs or attempts.
- **[Verified in migration SQL]** The only question and option triggers found in migration SQL are `updated_at` triggers (`0004_content_and_assessments.sql:178-181`). Migration 0016's attempt immutability triggers attach to `mock_tests`, `mock_test_sections`, and `mock_test_questions` (`0016_phase6_mock_exam_system.sql:187-200`), not to `questions`, `question_options`, or `question_answer_keys`.
- **[Verified in migration SQL]** `questions_admin_write` and `question_options_admin_write` authorize administrators at RLS level (`0006_row_level_security.sql:212-233`). No policy/trigger in 0001-0018 requires a linked mock to be taken out of publication before a question's status changes.

### Can a linked question change while its mock stays published?

**Yes. [Verified in source and migration SQL]** The admin question status services update only question rows. The question-table RLS write policy permits admins. There is no database trigger that changes or blocks `mock_tests.status` when a linked question changes status. The mock remains published unless an admin separately changes it.

The admin mock picker limits newly selectable questions to `question.status === 'published'` (`AdminMockBuilderPage.tsx:411-422, 448-456, 1009-1025`). This does not revalidate existing links at publication time or when question status changes.

## 3. Mock publication and linking lifecycle

- **[Verified in source]** New mock forms default to Draft; mock edit saves carry the form status. The status mutation guard only rejects publication when `bundle.questionLinks.length === 0` (`AdminMockBuilderPage.tsx:152-180, 232-280, 353-370`). The message says “Assign at least one published question,” but the check tests link count, not the current status of linked questions.
- **[Verified in source]** A mock may be linked to questions through `saveMockSectionsAndQuestions()` (`mockTestService.ts:235-293`). It deletes previous links/sections, inserts sections with `question_count` copied from the supplied question IDs (`:255-279`), then inserts de-duplicated links. These are multiple client/database calls, not one transactional RPC.
- **[Verified in migration SQL]** The initial link table has a foreign key to `questions` and `UNIQUE (mock_test_id, question_id)` (`0004_content_and_assessments.sql:124-131`). Migration 0016 adds `mock_test_sections.question_count` as a nonnegative integer (`:46-57`) but no constraint equating that value to the number of question-link rows.
- **[Verified in migration SQL]** After a test attempt exists, mock configuration and mock-section/link membership are protected by migration 0016 triggers (`:113-200`). These triggers do not protect the linked question's own status, stem, options, or answer key.
- **[Verified in source]** The admin builder can publish/unpublish/archive a mock independently of question status (`AdminMockBuilderPage.tsx:615-637`). No question-status operation calls this mock-status mutation.
- **[Not verified]** The current database's actual set of published mocks and linked question statuses was not queried.

## 4. Complete `start_mock_attempt` analysis

The latest definition found in migrations 0001-0018 is `0017_phase6_rls_and_mock_rpcs.sql:515-660`; migration 0018 does not replace `start_mock_attempt`.

### What it checks and selects

1. **Authentication and mock existence - [Verified in migration SQL]:** Requires `auth.uid()`, selects the mock by ID, and raises if missing (`:534-544`).
2. **Mock publication - [Verified in migration SQL]:** Rejects a non-published mock unless `public.is_admin()` (`:546-548`). This checks `mock_tests.status`, not the statuses of linked questions.
3. **Resume/expiry - [Verified in migration SQL]:** Looks for an existing in-progress attempt for the same user/mock with `FOR UPDATE` (`:550-568`). A valid active attempt is returned as resumed. An expired one is submitted and the function proceeds toward a new attempt.
4. **Schedule and attempt limit - [Verified in migration SQL]:** Enforces schedule window and `max_attempts` (`:571-587`).
5. **Question count/max marks - [Verified in migration SQL]:** Counts links joined to `questions` and sums configured/question marks (`:589-599`). There is no `q.status = 'published'` predicate. If the total count is zero, it raises before inserting an attempt (`:601-603`).
6. **Section/snapshot - [Verified in migration SQL]:** Selects the first section (`:605-609`) and snapshots mock configuration (`:617-630`). The snapshot contains title, mode, pattern ID, duration/marking settings, schedule settings, and answer-release policy; it does not contain question text, option content, or answer-key version.
7. **Attempt and answer insertion - [Verified in migration SQL]:** Inserts one `test_attempts` row with `unattempted_count = v_q_count` (`:632-640`). It then inserts a `test_answers` row for each `mock_test_questions` link without joining or checking question status (`:642-655`).

Relevant query shape:

```sql
SELECT COUNT(*), COALESCE(SUM(...), 0)
INTO v_q_count, v_max_marks
FROM public.mock_test_questions mtq
JOIN public.questions q ON q.id = mtq.question_id
LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
WHERE mtq.mock_test_id = p_mock_test_id;
```

And answer seeding:

```sql
INSERT INTO public.test_answers (...)
SELECT v_attempt.id, mtq.question_id, mtq.section_id, '{}'::jsonb, ...
FROM public.mock_test_questions mtq
LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
WHERE mtq.mock_test_id = p_mock_test_id
ON CONFLICT (attempt_id, question_id) DO NOTHING;
```

### Eligibility, counts, partial work, and atomicity

- **Eligibility - [Verified in migration SQL]:** `q.status` is not checked. Draft/review/archived questions remain in `v_q_count`, max-mark calculation, and the answer seed set.
- **All links - [Verified in migration SQL]:** Under normal FK/unique constraints, each existing link joins one question and is seeded once; the `UNIQUE (mock_test_id, question_id)` constraint prevents duplicate links (`0004:124-131`). A question-status mismatch does not reduce the count.
- **Section count - [Verified in migration SQL/source]:** The RPC uses actual question links for its total. `mock_test_sections.question_count` is stored metadata with only a nonnegative check (`0016:46-57`); there is no SQL consistency constraint. The admin save service sets the value from input but performs section/link changes through separate calls. A failure during those calls can leave partially updated structure. No attempt is inserted by that save service itself.
- **Partial attempt due to status mismatch - [Verified in source/SQL]:** Because the current RPC does not reject a status mismatch, it can successfully create an attempt whose database answer set includes a question that the student cannot fetch. `fetchMockAttemptDetail` later drops that question from the returned question array. This is a successful but incomplete bundle, not an RPC error.
- **Atomic rollback - [Verified in migration SQL semantics; not runtime-tested]:** The function has no exception handler that catches and suppresses an error. For a normal PostgREST RPC statement, an unhandled SQL exception aborts the statement transaction, so the attempt insert and answer seeding are not expected to persist partially if a later statement fails. The zero-question check is before the attempt insert. This is a PostgreSQL transaction-semantics conclusion, not an observed live rollback test.
- **Concurrency - [Not verified]:** The RPC locks an existing active attempt but does not lock the mock, linked question rows, or links while collecting and seeding a new attempt. A future status validation should serialize against concurrent admin status changes and structure updates; a simple unlocked pre-check would have a race. No concurrent reproduction was run.
- **Expired active attempt edge - [Verified in migration SQL flow; not runtime-tested]:** If an existing attempt is expired, `submit_mock_attempt()` is called before the function continues toward a new attempt (`:556-568`). A newly added eligibility failure later in the same RPC could roll back that submission with the enclosing statement. Any remediation must preserve expired-attempt finalization rather than inadvertently losing it.

## 5. RLS and student question visibility

- **[Verified in migration SQL]** `questions_published_read` permits a non-admin to select only `questions.status = 'published'` (`0006_row_level_security.sql:207-215`).
- **[Verified in migration SQL]** `question_options_published_read` permits non-admin option reads only when the parent question is published (`0006:219-233`).
- **[Verified in migration SQL]** Mock link/section policies allow rows for published mocks; migration 0018 adds own-attempt exceptions to mock metadata, sections, and question links (`0017:15-48`; `0018:7-58`). These exceptions do not add an exception to the separate question or question-option policies.
- **[Verified in source]** `fetchMockAttemptDetail()` fetches link rows and then queries questions/options for linked IDs (`mockAttemptService.ts:118-179`). For each link, if the question is absent from the RLS-filtered question result, it returns `null` and filters that entry out (`:182-210`). A partial `qRes` is not treated as an error.
- **[Verified in source]** The simulator uses `attemptQuery.data?.questions ?? []` (`StudentMockSimulatorPage.tsx:128-136`), and renders the unavailable-attempt error only for a query error or missing attempt/mock (`:671-684`). It uses the returned `questions.length` for navigation and question totals (`:556, 919-944, 1015-1032`). Therefore an omitted question does not necessarily trigger the unavailable-attempt error; the UI can proceed with fewer questions.
- **[Verified in migration SQL]** Migration 0015 grants only safe question/option columns and omits direct answer-key fields (`0015_phase5_column_privilege_lockdown.sql:7-86`). `question_answer_keys` remains admin-only by RLS (`0011_phase4_rls_storage_rpc.sql:7-40`); student answer review is exposed through a controlled RPC, not by broadening table grants. No change to migration 0015 or answer-key privileges was made.
- **[Not verified]** Actual REST/Postgres RLS results and the exact behavior against a deployed project were not tested.

## 6. Historical attempt compatibility and answer integrity

### What is preserved

- **[Verified in migration SQL]** Migration 0016 prevents deletion of a mock with attempts and prevents edits to mock sections/question membership once attempts exist (`0016:113-200`).
- **[Verified in migration SQL]** Migration 0018 permits a student to read an archived/draft mock, its sections, and link rows if that student has an attempt for that mock (`0018:7-58`). Attempt rows remain own-user scoped; answers are selected through the owning attempt (`0017:55-73`; `0018:58-63`).
- **[Verified in migration SQL]** `get_mock_attempt_review()` checks that the caller owns the attempt and that it is submitted/auto-submitted, then applies the mock answer-release policy (`0017:772-825`). It returns key data for links using the current `question_answer_keys` rows.
- **[Verified in migration SQL]** On repeat submission, the submission RPC returns already-persisted attempt metrics without regrading (`0018:229-251`). Thus a submitted attempt's stored score is not automatically recomputed merely because a question later changes.

### What is not preserved

- **Question visibility - [Verified in migration SQL]:** The own-attempt history exception does not extend to `questions` or `question_options`. If a linked question is changed to draft/review/archived, a student with an old attempt can still read the mock/link and answer row, but not that question/options through ordinary RLS.
- **Question content - [Verified in source/SQL]:** `pattern_snapshot` records mock configuration only (`0017:617-630`); `test_answers` records question IDs, answers, correctness/marks and related response state, not immutable question text/options (`0004:151-167`; `0016:99-106`). No question-version or per-attempt content snapshot was found.
- **Question edit path - [Verified in source]:** `updateBankQuestion()` and `updatePyqRecord()` can update a question, delete/recreate its options, and upsert the answer key without checking whether an attempt references that question (`questionBankService.ts:224-280`; `pyqService.ts:337-408`). The mock child immutability trigger does not cover these tables.
- **Review drift - [Verified in source/SQL]:** Submitted score fields stay persisted, but `get_mock_attempt_review()` reads the current answer key, not a key snapshot. A later key correction can make old answer review differ from the key used at submission; later edits can also change the text/options loaded for an old attempt. Exact impact on every question type requires runtime fixtures.
- **Active attempts - [Verified in source/SQL]:** When question status changes, `fetchMockAttemptDetail()` can return fewer questions even for an in-progress attempt. The UI's active attempt route uses attempt ID and does not use a question-content snapshot fallback.
- **[Not verified]** No live historical attempt was opened, no stored score/key comparison was run, and no data inventory was performed. Existing attempts must not be deleted or silently rewritten as remediation.

## 7. Confirmed defects versus conditional risks

### Confirmed from source and migration SQL

1. **Published mock / unpublished question mismatch:** Admin can unpublish/archive a linked question without taking the mock offline; there is no synchronization trigger.
2. **New attempts do not validate question status:** The publish UI checks link count only, and the RPC counts/seeds all links regardless of question status.
3. **Student detail silently omits RLS-hidden questions:** Partial question results are filtered into a successful smaller question list.
4. **Historical RLS gap:** Own-attempt exceptions cover mock metadata/sections/links, not question/option rows.
5. **Question version/history gap:** Question content, options, and answer keys are mutable after attempts; no per-attempt snapshot of those values exists. Stored scores are preserved, but review fidelity is not.

### Conditional or not verified

- **[Not verified]** Whether the live database currently contains published mocks linked to non-published questions.
- **[Not verified]** Whether any existing submitted attempt has had its question or key changed after submission.
- **[Conditional risk; verified in source/SQL]** `owner_id` is added in migration 0016 and the student catalog filters `owner_id IS NULL`, but no RLS policy uses it. The create/update services do not set it and clone SQL omits it. Its intended semantics and any non-null live rows are unknown; this remains separate from the confirmed question-status issue.
- **[Not verified]** Whether concurrent admin status/structure edits can race with a start request in the deployed Postgres isolation/connection configuration.

## 8. Option A/B/C comparison

| Option | Security and exam correctness | Historical compatibility | Admin usability | Database/migration cost |
|---|---|---|---|---|
| **A. Block unpublishing while linked to a published mock** | Prevents a currently published mock from being left with a newly unpublished question, if enforced in SQL. A client-only check is bypassable. Does not prevent editing the linked question's stem/options/key while published. | Existing attempts remain readable only while question and options stay published. Admin must take the mock offline before retiring the question; current RLS still hides the question from old attempts afterward. | Restrictive: one question may block status changes for many mocks; admin must find and take each mock offline first. | A database trigger or guarded RPC is needed for enforceable status transition. More complexity for multi-mock references and existing attempts. |
| **B. Automatically make affected mocks unavailable when a question becomes unpublished** | Removes affected mocks from new discovery if all dependent mocks are atomically demoted/archived. Does not by itself prevent an already-started attempt from encountering hidden content. Concurrent start/status transitions must be serialized. | Existing attempts still need question/option historical read access. Auto-changing mock status cannot restore historical question/key versions. | Convenient one-step content retirement, but creates implicit changes to many admin records and could surprise operators. | Highest complexity: trigger must update all linked mocks consistently, handle attempts/schedules, and coordinate with RLS and start RPC. Requires a migration. |
| **C. Permit status change, reject new attempts when any linked question is ineligible** | Server-side validation in `start_mock_attempt` prevents a new incomplete attempt. Mock can remain listed, so the UI should explain/disable an invalid mock; client checks alone are not authoritative. | Existing attempts must bypass the *new-start* check and retain own question/option access. Current question RLS does not provide this. Content/key edits still need versioning or immutability for exact review. | Allows question retirement without bulk mock status side effects; a mock may show as unavailable until repaired. | Lowest core complexity: update the RPC and add focused RLS/history handling. Still requires a forward migration and concurrency-safe locking. |

## 9. Recommended architecture and minimum secure boundary

**Recommend Option C plus explicit historical preservation.**

1. **New attempt eligibility belongs in the database RPC.** Before inserting a new attempt, verify all linked questions are currently published and that the eligible-question count equals the link count. Do not rely on the admin picker or UI guard.
2. **Serialize validation against concurrent changes.** Lock the mock/link/question rows or otherwise ensure a question cannot be unpublished or relinked between validation and answer seeding. Place the check only on the new-attempt branch; preserve existing active-attempt resume behavior. Handle the expired-active-attempt path so a later eligibility rejection does not roll back its auto-submission.
3. **Historical reads should be narrowly scoped.** Add a policy allowing a user to read a question and its safe option columns only if that user owns an attempt containing that question. Keep non-attempt students subject to published-only visibility. Preserve the column restrictions and answer-key protections in migration 0015; do not grant student direct answer-key access.
4. **Preserve question-version fidelity.** For completed attempts, either freeze the relevant question/option/key version once referenced by an attempt (forcing future changes to create a new question version) or store an immutable per-attempt question snapshot and protected answer-key version. A status-only RLS exception preserves visibility but does not preserve old content if administrators edit it.
5. **Keep persisted attempts intact.** Do not delete/rewrite `test_attempts`, `test_answers`, submitted answers, or stored scores as a cleanup shortcut. First inventory affected mocks and define a manual/approved decision for each.
6. **Improve admin/user feedback.** Keep the picker filter and add validation when publishing, plus clear reporting of published mocks with non-published linked questions. This improves usability but is supplementary to SQL enforcement.

## 10. Migration and existing-data assessment

- **Can the issue be fixed safely without a migration?** A client-only publish guard or filter can reduce accidental states but cannot enforce eligibility against direct RPC/API calls. It is not a sufficient security boundary. Tests/documentation alone need no migration.
- **Does changing `start_mock_attempt` require a migration?** Yes, if deployed behavior is to change; the function is defined in migration 0017 and needs a forward migration replacement.
- **Do RLS changes require a migration?** Yes. Preserving own-attempt question/option access requires a narrowly-scoped policy update; existing migrations 0006/0018 do not provide it.
- **Are triggers/constraints necessary?** Not necessarily for new-start eligibility if the RPC validates and serializes the operation. Triggers or immutable versioning may be needed to prevent question content/key edits from rewriting historical semantics. Option A/B would require database triggers or equivalent transactionally-enforced logic.
- **Existing data remediation?** Unknown without a read-only live query joining published mocks, their links, and question statuses. If rows are found, do not mass-unpublish, relink, or rewrite attempts automatically. Produce an operator-reviewed list and choose a mock/question disposition while preserving histories.
- **Can an additive migration preserve attempts?** Yes in principle: update RPC validation for newly created attempts; add own-attempt reads for questions/options; preserve existing attempt and answer rows. Exact old question/key content cannot be reconstructed if it was already edited and no historical snapshot exists.
- **Migration 0019:** Not authorized and not created. Migrations 0001-0018 were not edited.
- **Migration 0015:** The current worktree already showed a pre-existing modification at audit start. The current file's safe-column restrictions were inspected; this audit made no change to it and recommends no broadening of its grants.

## 11. Regression test matrix

The current tests are mocked service/component tests. None of the reviewed tests execute actual SQL RLS or `start_mock_attempt`. Proposed SQL integration tests should run with at least student, admin, and second-student identities.

| Case | Expected assertion | Existing coverage |
|---|---|---|
| 1. Published mock, all linked questions published | Catalog lists it; start creates one attempt and one answer row per unique link; visible question count matches stored count. | **[Verified by automated test - source inspected, not run]** `phase6Services.test.ts:46-200` covers detail with one returned question, but does not test publication statuses or SQL start. |
| 2. Published mock with draft question | New student start is rejected before attempt/answer inserts; no question text/options exposed. | No direct case found. |
| 3. Published mock with archived question | Same server rejection and no partial attempt. | No direct case found. |
| 4. Publish mock with no links | Admin UI guard rejects; SQL start also raises before insert. | UI/RPC SQL paths exist, but no test for these conditions found. |
| 5. Unpublish question after mock publication | Current flow can change question status while mock remains published; under recommended design, new starts reject and admin sees affected mock. | No direct case found. |
| 6. Start after eligibility changed | Reject only new attempt; validate all links and status in SQL. | `phase6Services.test.ts:23-43` tests only a mocked RPC wrapper/error. |
| 7. No partial attempt survives rejection | Assert neither attempt nor answer rows persist after failed eligibility validation, including a failure after attempted insert. | No SQL rollback test found. |
| 8. Preserve already-started attempt | Existing attempt can resume/save/submit after question status changes; question/options remain visible only to its owner. | Simulator tests mock all question data; no status/RLS case found. |
| 9. Preserve submitted review | Persisted score remains unchanged; answer review uses the historical key/content version, not a later edit. | Existing service test covers review RPC invocation, not historical versioning. |
| 10. Archived mock history | New catalog excludes it; same student's attempt can still load historical content; another student cannot. | Dashboard snapshot fixture exists, but no database/simulator archive test. |
| 11. Question options hidden by RLS | Non-owner/non-published access is denied; owner with an existing attempt can read only safe option columns; no answer key leaks before submission. | Safe-column assertions in `phase6Services.test.ts:46-200`; no status-specific RLS case. |
| 12. Cross-user attempt isolation | Student B cannot fetch Student A's attempt, question history, answers, or review RPC result. | RLS/RPC predicates exist in SQL; no live/integration assertion found. |
| 13. Question edit after submitted attempt | Existing attempt's rendered question/options/key remain version-consistent, or edit is rejected/versioned. | No test found. |
| 14. Partial mock-structure save | Failed multi-call structure save cannot publish/start a partially saved mock, and stored section counts match actual links. | No transactional structure-save test found. |

Existing automated test evidence:

- **[Verified by automated test - source inspected, not run]** `src/services/__tests__/phase6Services.test.ts:23-43` checks that the wrapper calls `start_mock_attempt` and propagates a mocked error.
- **[Verified by automated test - source inspected, not run]** `phase6Services.test.ts:46-200` returns a fully visible question from its mock Supabase fixture and checks safe selected columns. It does not simulate RLS filtering one linked question.
- **[Verified by automated test - source inspected, not run]** `src/services/__tests__/phase5Services.test.ts:331-397` covers the AI-generated question publication verification rule, not mock dependencies or historical attempt immutability.
- **[Not verified]** No reviewed test simulates linked draft/archived questions, an actual SQL RPC rejection/rollback, or RLS for a real user.

## 12. Ownership metadata from P70-IR-08

- **[Verified in migration SQL]** Migration 0016 adds `mock_tests.owner_id UUID REFERENCES profiles(id) ON DELETE SET NULL` (`:28`).
- **[Verified in source]** `listStudentPublishedMocks()` filters `owner_id IS NULL`; the inspected create/update payloads and clone RPC do not set or copy `owner_id`.
- **[Verified in migration SQL]** The mock RLS policies found in 0006, 0017, and 0018 do not include an `owner_id` predicate.
- **[Not verified]** No source comment, live row, or product rule inspected establishes whether `owner_id` is intended as private ownership metadata or only a future/unused field. This conditional issue is separate from the confirmed question-publication defect.

## 13. Validation and final audit state

- **Static source trace:** Completed for question creation/status/edit paths, mock publication/linking, attempt creation/detail/review, simulator loading, and relevant tests.
- **Migration review:** Relevant definitions reviewed in 0001-0018, including 0004 question/attempt schema, 0006 question/option RLS, 0011 answer-key RLS/RPC, 0014 AI publication guard, 0015 safe-column grants, 0016 mock immutability, 0017 start/review RPCs, and 0018 historical mock/link policy.
- **Automated tests, TypeScript, lint, build:** Not run; this is a read-only audit.
- **Database writes / live Supabase:** None. No live RLS, data inventory, concurrency, or rollback behavior was tested.
- **Worktree:** It was already dirty before the audit, including prior P70 changes and an existing migration 0015 modification. The only file created by this audit is `docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md`; no source, test, migration, configuration, or dependency file was changed by this audit. The final status showed the pre-existing changes staged, whereas the starting status showed them unstaged, and `src/hooks/useStudentNotifications.ts` appeared as a staged addition (the starting status showed an untracked `src/hooks/` directory). This audit did not stage or otherwise alter those changes and left them untouched; their transition is not attributed here. No commit, push, reset, rebase, clean, or stash operation was performed.
