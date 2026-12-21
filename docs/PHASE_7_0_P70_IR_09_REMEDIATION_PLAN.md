# P70-IR-09 Remediation Design & Implementation Plan

**Phase:** 7.0
**Mode:** Read-only design
**Implementation:** Not authorized
**Migration 0019:** Not authorized; no migration is created by this plan.
**Revision:** 5 — read-only zero expected-question-count correction

## 1. Objective and design invariants

This plan addresses the statically verified failure described in [the P70-IR-09 independent review](./PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md). The current `start_mock_attempt` counts and seeds every linked question without checking its status (`supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql:515-660`); student RLS hides non-published questions (`0006_row_level_security.sql:207-233`); and `fetchMockAttemptDetail()` silently omits questions hidden by RLS (`src/services/mockAttemptService.ts:118-210`).

The target architecture is Option C: permit administrators to change question status, but enforce eligibility server-side for new attempts. It must preserve existing attempts and prevent new starts from producing a partial or historically mutable exam.

Invariants:

1. A persisted new attempt is created only for a published mock with at least one linked question and every linked question published at the instant eligibility is checked; an empty eligible question set is rejected before any attempt row is inserted.
2. A new attempt stores an immutable `expected_question_count` equal to the number of unique question IDs in the fully validated, locked link set. The attempt, count, answers, and safe/private snapshots commit atomically.
3. The persisted attempt has exactly one answer and one safe-content snapshot per question in that expected set. A failed start leaves no new attempt, answer, or snapshot rows.
4. A non-expired attempt owned by the caller resumes even if its mock or a linked question is subsequently unpublished or archived.
5. An expired attempt is finalized according to current timeout behavior; a later rejection to start another attempt must not undo that finalization.
6. New attempts use immutable question-content and answer-key snapshots for both grading and historical review. Existing stored answers and scores are never rewritten as remediation.
7. A student can read only safe question content for an attempt they own. Answer keys remain unavailable through direct table access and are returned only by the existing answer-release-gated review RPC.
8. Student discovery hides invalid mocks. The database start RPC remains authoritative for direct-ID or stale-client requests.
9. This plan does not edit migrations `0001`–`0018`; preserve migration 0015's existing safe-column grant semantics in any later implementation.

Evidence in this plan is static source/migration analysis. There was no live data query, SQL execution, or deployed Supabase verification.

## 2. Target architecture

### 2.1 Database-authoritative eligibility and attempt creation

Replace the implementation of `public.start_mock_attempt(UUID)` in a future forward migration while keeping its name and existing response fields compatible. The new implementation should:

1. Require `auth.uid()` and load the mock by ID. A missing mock returns the existing generic unavailable behavior.
2. Lock the mock row before reading attempt/link/question state.
3. Check for the caller's existing in-progress attempt before applying new-start eligibility:
   - If it is not expired, return it as resumed without rechecking publication status or question status.
   - If it is expired, finalize it with the timeout semantics and return the terminal attempt using the versioned `expired_attempt_finalized` response. Commit that RPC transaction; only a separate call with a fresh request ID may perform new-start checks.
4. For a new attempt, require `mock_tests.status = 'published'`, a non-empty link set, and an exact match between the total unique link count and the count of links whose questions are currently published. Reject when the validated eligible set is empty (`N < 1`), either because there are no links or because none satisfy publication eligibility. Perform this rejection before inserting a `test_attempts` row. After the entire link set and all linked questions are locked and revalidated, derive `N` from that validated unique question-ID set; this is the attempt's expected-question count.
5. Preserve current schedule-window and per-user attempt-limit rules.
6. Capture immutable safe question/option content and a separate protected answer-key snapshot for every question in the validated set.
7. Insert the attempt with `expected_question_count = N`, all snapshots/key snapshots, and one `test_answers` row per expected question in the same database transaction. The database CHECK requires a new attempt's count to be at least one, and the RPC independently validates `N >= 1` before any insert. Require answer, safe-snapshot, and private-key-snapshot counts to equal `N` before commit; a mismatch rolls back the entire start.
8. Use the snapshots for grading and review; never silently drop an attempt question because a current question row is hidden or changed.

The validation is not merely a count of visible question rows: `questions` RLS intentionally hides unpublished rows. The definer RPC must explicitly inspect statuses as a trusted server routine and return only a generic validation failure to students; it must not return draft question content or keys.

`SECURITY DEFINER` routines should use a fixed safe `search_path`, explicitly validate the caller and attempt ownership, avoid dynamic SQL, and have execute privileges limited to intended roles. Preserve the existing review release policy and do not widen answer-key table access.

### 2.2 Locking, serialization, and deadlock controls

**Verified current behavior:** `start_mock_attempt` currently locks only a found active attempt with `FOR UPDATE`; it does not lock the mock, links, or linked questions while counting and seeding (`supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql:550-568, 589-655`). Mock structure writes are multiple independent Supabase requests (`src/services/mockTestService.ts:235-302`). Question edits update question, options, and answer key in multiple requests (`src/services/questionBankService.ts:224-280`; `src/services/pyqService.ts:337-408`). Thus the current source does not establish a single consistent edit/start boundary.

**Design recommendation — explicit lock modes and order:**

1. **Start/new-start RPC transaction:** acquire `mock_tests` row `FOR NO KEY UPDATE` first. This deliberately serializes starts for the same mock and conflicts with mock publication/structure mutations using the same parent lock. It is stronger than needed for simple reads, but avoids races in per-user active-attempt and attempt-limit checks without an advisory-lock key scheme. Measure contention before considering a narrower per-user advisory lock.
2. With the mock lock held, lock any existing caller-owned active `test_attempts` row `FOR UPDATE`. If it is not expired, return it as resumed before checking publication/question eligibility.
3. If a new attempt is needed, lock the selected `mock_test_questions` rows `FOR SHARE`, ordered by `(question_id, id)`. Link writers must hold the parent mock `FOR NO KEY UPDATE`; that parent lock serializes inserts too, which row locks on existing links alone cannot do. Form the unique question-ID set from this complete locked link set; do not derive the count from a pre-lock or client-provided value.
4. Lock all linked `questions` rows `FOR SHARE`, ordered by `id`. Re-read/revalidate `mock_tests.status`, the full locked link set, the one-to-one unique question set, and every `questions.status` after the locks are held. `FOR SHARE` conflicts with question updates' `FOR NO KEY UPDATE`/`FOR UPDATE` row locks; this ensures the checked question state and derived count cannot change before the attempt transaction completes.
5. Read option and answer-key rows only after the parent-question locks. Do not rely on row locks on existing child rows alone: an edit may delete and recreate options. Question-bundle writers must first lock the parent `questions` row `FOR NO KEY UPDATE`, then update the question, options, answer key, and any PYQ metadata in one database transaction. Start's `FOR SHARE` on the same parent question blocks the whole bundle writer.
6. Set `expected_question_count` to the cardinality `N` of the locked, validated unique question-ID set when inserting the attempt. Insert the attempt, content snapshots, protected key snapshots, and answer rows in that same start transaction. Reconcile every inserted count to the persisted `expected_question_count` before returning; any mismatch aborts and rolls back all rows.

**Required transaction boundaries:**

- Replace `saveMockSectionsAndQuestions()`'s multi-request delete/insert sequence with one database RPC transaction. It locks the mock `FOR NO KEY UPDATE`, then performs the existing post-attempt immutability check, locks referenced question rows `FOR SHARE` in ascending ID order, and atomically replaces sections/links. A failed operation rolls back the entire structure change.
- Replace `updateBankQuestion()` and `updatePyqRecord()`'s multi-request content writes with a question-bundle RPC transaction. It locks one question `FOR NO KEY UPDATE`, then writes all bundle rows. For bulk bundle operations, lock question IDs in ascending order before writing any child rows.
- Mock publish/update and structure operations use mock-before-question order. A question status/content operation locks only the question row; it must not subsequently lock a mock. This avoids the cycle `start: mock -> question` versus `editor: question -> mock`.
- Once a start commits, an administrator may unpublish a question. The new attempt remains complete and readable from its immutable snapshot; the catalog and subsequent new-start checks then exclude the invalid mock.

The current services grant/use direct table writes, so implementation must inventory and route every question/options/key and mock-link write path through the transactional operations before revoking or narrowing direct authenticated DML. Existing mock-child immutability triggers remain an additional guard; they are not the concurrency protocol by themselves.

**Mandatory complete question-write inventory gate (must pass before privilege changes):** Before implementation narrows any direct DML privilege, enumerate every writer and mutation path for questions, options, answer keys, PYQ-associated question metadata, imports, bulk edits, RPCs, triggers, migrations/seeds, and all administrative actions. Include browser/client services, server-side/definer functions, scheduled or operational scripts, and indirect writes/cascades. For each path, record the entry point, execution role, tables/columns changed, and whether it is applicable to the question-bundle invariant. Trace each applicable write to evidence that it obtains the parent `questions` row `FOR NO KEY UPDATE` before child mutations and commits question/options/key/PYQ bundle changes within one transaction; for bulk changes, show ascending question-ID lock order and all-or-nothing behavior. Exercise each distinct writer path in an integration test or document a specific reason it cannot mutate the bundle. Any undiscovered, unconverted, or unverified writer blocks revoking/narrowing its direct DML privilege. Do not treat this static plan's partial caller examples as a completed inventory.

**Deadlock/availability considerations:** All multi-row question locks use ascending question UUID order. Start, mock publication, and structure change all take the mock lock before question locks. Question bundle changes take question locks only. A single highly popular mock will serialize its start requests under the recommended parent `FOR NO KEY UPDATE`; this is an intentional correctness-first tradeoff and a measured production risk, not a verified performance result. Confirm the deployed PostgreSQL isolation level and test lock waits/deadlocks in integration tests; do not assume production timings from this static review.

### 2.3 Expired-attempt behavior

**Verified current behavior:** `start_mock_attempt` calls `submit_mock_attempt()` for an expired active attempt and then continues toward a new attempt in the same RPC transaction (`supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql:550-568`). The current submit RPC grades against the live linked question and answer-key rows, then writes status, scores, and `submitted_at` (`supabase/migrations/0018_phase6_audit_remediation.sql:263-290, 582-617`). A later raised error in the start RPC would roll back the timeout submission with the enclosing transaction.

**Required policy for new attempts:** new attempts are graded only from a complete answer-key snapshot captured in the attempt-start transaction. Before insertion, validate a usable key for each supported question type using the same explicit type rules as the grader. If any linked question lacks a valid key, reject the new start before inserting anything and surface an admin-correctable error. Never start an exam that the server cannot grade under the pinned grading rules.

**Required policy for legacy attempts without provably original snapshots:**

- Add an attempt-level grading state such as `verified`, `legacy_unverified`, or `unresolved`, plus a grading-rules version. A key captured from current rows during migration is `legacy_unverified`; a missing, malformed, or conflicting key is `unresolved`. Neither state is a substitute for an answer key known to have been used at attempt time.
- For already-submitted/auto-submitted legacy attempts, preserve every stored metric and answer unchanged. Do not regrade, recompute, or replace a stored score from a current key. If the original key is not provable, the review RPC must withhold the correct key/explanation and return an explicit `historical_key_unavailable` state; the UI explains that the historical key cannot be verified.
- For an in-progress legacy attempt submitted manually or by timeout, finalize its lifecycle (`status`, `submitted_at`, and non-scoring elapsed/response-state fields as required), but do not evaluate answers against today's mutable key. Leave score/correctness fields untouched, set `grading_state` to `legacy_unverified` or `unresolved`, and suppress/label score and percentage as non-authoritative in the UI.
- If an operator later verifies an original key from independent historical evidence, use a separately authorized, audited correction workflow recording evidence and reviewer; never silently upgrade migration-time snapshots to verified.

**Transaction boundary:** split expiry finalization from new-attempt creation. On the first `start_mock_attempt` call, if an existing attempt is expired, call the idempotent submit/finalize path and return immediately with a discriminant such as `action: 'expired_attempt_finalized'`. Returning commits that RPC transaction. The client then calls `start_mock_attempt` again; the second RPC locks/rechecks eligibility and either creates a new attempt or returns a normal rejection. Thus a rejected or failed second call cannot roll back the already committed timeout finalization. Retain `attempt`/`resumed` for compatibility and update `startMockAttemptRpc()` and `StudentMocksHubPage` to route the finalized attempt to results and handle the second start explicitly.

Do not implement finalization and new-start as one transaction that raises after finalization. If the client disconnects after the first result, the expired attempt remains finalized and the student can retry the new start safely.

**Exact response, retry, and idempotency contract (design requirement):** Version the new response contract and require a client-generated `request_id` (UUID) for each user-intended start operation. Persist a unique receipt keyed by `(user_id, request_id)` in the same transaction as the outcome; reject reuse of a key for a different mock. Retrying the same request ID returns the same operation/attempt ID, marked `replayed: true`; it must never create a second attempt. If a previously started or resumed attempt has since become terminal, return the terminal disposition defined below instead of advertising it as editable. A later, explicit attempt to start again uses a fresh request ID.

All version-2 successful responses retain the established top-level `attempt` and `resumed` members and add `action`, `request_id`, `next_start_required`, and `replayed`. `attempt` is the established attempt projection, including its persisted `id`, `status`, and timestamps:

```json
{
  "action": "expired_attempt_finalized",
  "attempt": {
    "id": "<finalized-attempt-uuid>",
    "status": "auto_submitted",
    "submitted_at": "<non-null server timestamp>"
  },
  "resumed": false,
  "request_id": "<request-uuid>",
  "next_start_required": true,
  "replayed": false
}
```

The `attempt` object above also contains the existing response projection; the listed fields are mandatory and its persisted status must be terminal, never `in_progress`. The other successful dispositions use the same envelope: `action: "started"` with `resumed: false` and `next_start_required: false`; `action: "resumed"` with `resumed: true` and `next_start_required: false`. A replay whose recorded attempt has since become terminal returns `action: "attempt_terminal"`, the same persisted terminal attempt, `resumed: false`, and `next_start_required: true`; the client opens read-only history and requires a fresh ID for a new start. For replay of the original expiry-finalization request, preserve `action: "expired_attempt_finalized"` and the same terminal attempt ID. Set `replayed: true` on either replay response.

After `expired_attempt_finalized`, the updated client first opens the finalized attempt in read-only results/history mode. A deliberate “start next attempt” action sends a new request ID; eligibility failure is shown as a start error without undoing finalization. If the client disconnects before receiving the result, it retries with the same request ID and receives the same finalization disposition; only after handling it does it issue a fresh ID for a new start. If local request state is lost, the attempts query must expose the terminal attempt and the UI must require a deliberate fresh start rather than treating that terminal row as active. Repeated finalization is idempotent: the attempt is finalized once, timestamps/scores are not rewritten on replay, and the same receipt is returned.

Do not expose the split-flow response to clients that do not understand its discriminator. Deploy the response-aware client first and gate the new contract by an explicit contract-version parameter or equivalent server-verified capability. A legacy invocation must not receive a finalized row in a shape it can treat as a new active attempt: before the new client is available, return a non-finalizing `client_upgrade_required` response/error and leave finalization to a supported caller. The updated client must branch on `action` before navigation; it must never unconditionally route every returned attempt ID to the active simulator. Attempt mutation RPCs must independently reject terminal attempts. This staged rollout preserves `{attempt, resumed}` for supported results while preventing an older consumer from treating the finalized attempt as a new exam.

### 2.4 Historical content snapshots and RLS

Use per-attempt snapshots (Option C; comparison in Section 3):

- `mock_attempt_question_snapshots`: one safe row per `(attempt_id, source_question_id)`, containing typed question content, safe options, order/section display data, effective marks, source timestamps, schema version, provenance, and capture time. Source question/section UUIDs are provenance values, not cascading foreign keys.
- `mock_attempt_answer_key_snapshots`: one private 1:1 row per safe snapshot containing only grading/review key data, its verification state, key-source timestamp, grading-rules version, and optional audited verification evidence. No student-readable view or `test_answers` field contains this payload.
- `test_attempts`: add `grading_state` and `grading_rules_version` (or equivalent constrained fields) so UI/RPC results can distinguish verified grading from legacy or unresolved scoring.
- Snapshot writes are server-only and immutable after insertion. A correction creates a separately audited replacement/version; it never mutates the snapshot used by an existing attempt.
- `save_mock_answer` still writes only user responses and palette state. `submit_mock_attempt` evaluates against private attempt-key snapshots and pinned rules. `get_mock_attempt_review` verifies owner, submitted/auto-submitted state, and release policy before returning key/explanation data.

#### Logical schema and invariants

| Relation | Logical fields | Constraints and access |
|---|---|---|
| `mock_attempt_question_snapshots` | `snapshot_id`; `attempt_id`; `source_question_id`; `question_type`; `display_order`; `section_id` and frozen `section_label`/section display data; `effective_positive_marks`; `effective_negative_marks`; `safe_content` JSON object; `snapshot_schema_version`; `capture_origin`; `captured_at`; `source_question_updated_at`. | PK on `snapshot_id`; unique `(attempt_id, source_question_id)` and `(attempt_id, display_order)`; `question_type` constrained to the nine current database enum values; positive schema version and nonnegative order/mark checks; `safe_content` must be an object with a type-appropriate prompt and ordered `options` array where applicable, and must not contain grading tolerances, answer keys, or correctness flags; attempt FK with explicit retention behavior; no FK from `source_question_id` to mutable/deletable `questions`. Authenticated `SELECT` only under an own-attempt policy; no student DML. |
| `mock_attempt_answer_key_snapshots` | `snapshot_id`; `key_state`; optional `unresolved_reason`; `answer_key_payload` nullable only for unresolved keys; `source_key_updated_at`; `capture_origin`; `captured_at`; `grading_rules_version`; `verification_reference`/review metadata where applicable. For numerical questions, `answer_key_payload` also stores the authoritative, resolved grading tolerance pinned for this attempt. | PK/FK to safe snapshot row (one key-state row per question snapshot); `key_state` constrained to `verified_at_start`, `migration_unverified`, `operator_verified`, or `unresolved`; checks require payload for verified states and a reason when unresolved; `operator_verified` requires an audit reference. RLS enabled; no direct student `SELECT` or DML. Only tightly scoped definer grading/review RPCs may read it after validating owner/state/release. |
| `test_attempts` additions | `expected_question_count`; `expected_count_provenance` and an audit/evidence reference for established legacy counts; `grading_state` (`pending`, `verified`, `legacy_unverified`, `unresolved`); `grading_rules_version`; a completeness state including `complete`, `incomplete_legacy`, and `invalid_legacy_zero`; optionally a stable `grading_result_version`. | New attempts require `expected_question_count >= 1`, derived from the validated locked question-ID set, and it is immutable after insert. A CHECK constraint permits a zero only when `expected_count_provenance = 'verified_legacy_zero'`, completeness is `invalid_legacy_zero`, and a verified evidence reference is present; zero is never a valid complete exam. A null count is permitted only with `expected_count_provenance = 'unknown'` and `incomplete_legacy`. A positive legacy count may be complete or incomplete depending on snapshot coverage and carries evidence provenance. A database guard protects count/provenance consistency; the start RPC additionally rejects `N < 1` before inserting. Any controlled legacy count backfill is audited, then immutable. Students see the corresponding state only through own-attempt access. |

**Expected-count constraint and RPC contract (design specification, not executable SQL):** `expected_count_provenance` distinguishes `locked_start_link_set`, `verified_attempt_manifest`, `verified_attempt_metadata`, `verified_complete_test_answers`, `verified_legacy_zero`, and `unknown`. A database `CHECK`/guard must enforce these allowed combinations: (a) `locked_start_link_set` requires a count of at least one and cannot use `invalid_legacy_zero`; (b) `verified_legacy_zero` requires count zero, `invalid_legacy_zero`, and a non-null evidence reference; (c) `unknown` requires a null count and `incomplete_legacy`; and (d) other verified legacy sources require a positive count and evidence reference. `complete` is allowed only with a positive count and complete snapshot coverage. Restrict setting verified legacy provenance to an audited backfill path; the ordinary start RPC must never set `verified_legacy_zero`.

The start RPC validates and locks the full eligible set, computes `N`, and rejects with the established unavailable/invalid-mock contract when `N < 1` before inserting the attempt or any child rows. Its explicit `N >= 1` guard is required in addition to the database CHECK. If any later insert/count reconciliation fails, the transaction rolls back the attempt, answer rows, and both snapshot sets together. A rejected zero-question start therefore leaves no new attempt, answer, safe snapshot, or private-key snapshot rows.

`capture_origin` must distinguish at least `attempt_start`, `migration_baseline`, and `operator_verified`. A snapshot captured atomically during a new attempt is exact for that attempt. Migration-time data is not proof of what appeared earlier. `operator_verified` requires an audit reference; timestamps alone do not prove historical correctness. Add database checks for JSON object/array shapes and the enum value; the start RPC performs type-aware validation before inserting any attempt. The versioned payload contract and integration tests validate fields that simple SQL checks cannot safely express.

#### Supported question-type payload mapping

**Verified schema facts:** `question_type` has seven base values in `0001_extensions_and_types.sql:59-68`, and `0010_phase4_materials_youtube_pyq.sql:3-5` adds `sequence_ordering` and `numerical`, for nine database enum values. The generated `QuestionTypeDb` union is in `src/lib/supabase/types.ts:70-80`. Question content fields and safe option columns are defined in `0004_content_and_assessments.sql:62-93`, extended in `0010:83-89` and `0012:11-18`; answer-key fields are in `0010:91-100`. The submitted-response shapes are `selected_labels`, `pairs`, `sequence`, and `value` (`src/lib/questionEvaluation.ts:13-18`); grading branches are in `src/lib/questionEvaluation.ts:79-205` and `supabase/migrations/0018_phase6_audit_remediation.sql:313-525`.

| Type(s) | Safe content snapshot | Private key snapshot / grading input |
|---|---|---|
| `single_correct`, `assertion_reason`, `statement_based` | Common prompt fields and ordered safe options. | `correct_option_labels`; pinned positive/negative marks and rules version. |
| `multiple_correct` | Common prompt fields, ordered safe options, `evaluation_mode`. | Correct labels and `all_or_nothing`/`partial_credit` scoring semantics. |
| `comprehension`, `data_interpretation` | Common prompt fields, exact `passage_text`/secondary stem, ordered safe options, and per-question section/order. | Correct labels and grading configuration per linked question. |
| `match_following` | Ordered display items (`option_label`, `option_text`) and prompt; never expose `match_pair_key` or expected mapping before release. | `structured_answer.pairs` object and grading rules. |
| `sequence_ordering` | Ordered options needed to render/reorder the sequence. | `structured_answer.sequence`, with the existing correct-label fallback only where the pinned grading version defines it. |
| `numerical` | Prompt and units/text as stored. Do not include `numerical_tolerance` or another grading tolerance in student-readable content. | `structured_answer.value` and a private pinned `grading_tolerance`, resolved at start using the exact grading precedence for the pinned rules version. Grading reads this private value only; it must not fall back to the mutable question row. |

The safe common projection includes the fields used by the current mock detail type (`src/services/mockAttemptService.ts:14-44, 66-70`): source ID, type/source, stem, secondary stem, passage, difficulty, marks, language, safe option labels/text/order, section/order, and effective marks. Exclude `numerical_tolerance`, `question_options.is_correct`, `match_pair_key`, `questions.explanation`, and all other key/grading data from `safe_content`. Type-specific serialization must be versioned and validated against the renderer/evaluator before being accepted. For numerical questions, capture the authoritative tolerance in the private key payload and make the pinned grader use that value; never read the live tolerance after attempt creation. The current submit SQL takes the maximum of the question tolerance and a valid structured-answer tolerance (`supabase/migrations/0018_phase6_audit_remediation.sql:319-350`), so the start routine must resolve and freeze that exact result under the pinned rules version. If the source values are malformed or precedence is ambiguous, reject the new attempt rather than publish an ungradeable or ambiguous snapshot.

**Grouped-passage/shared-content rule:** The verified schema has `questions.passage_text` as a question field; this plan does not assume a separate passage/group entity. Capture the exact passage text present on each question row into that question's safe snapshot so a source edit cannot change the attempt. If several questions refer to identical shared passage text, repeated capture is acceptable and self-contained. Do not invent a passage-group ID or infer a group from equal text. Before implementation, inspect actual source data and any additional deployed relationship. If an explicit shared-content relation exists, design its immutable snapshot mapping from that verified schema first; until then, preserve only supported per-question fields and do not silently omit shared context.

**Type-specific snapshot validation gate:** Validate the typed payload before inserting any attempt rows. The common checks are: supported enum/version; non-empty renderable prompt content in the existing fields; JSON values have the expected scalar/array/object types; options, when the renderer requires them, are non-empty, ordered deterministically, have unique labels/IDs, and contain safe display columns only; all referenced private key labels/items map to the captured safe content; marks are finite and nonnegative; and no student payload contains answer keys, correctness flags, explanations, or grading tolerance. Validate each type as follows:

| Question type | Safe-content checks | Private-key/grading checks |
|---|---|---|
| `single_correct` | Capture the exact prompt fields and ordered safe options required by the existing renderer. | Exactly one expected option label; it exists in the captured options; pinned marks/rules are present. |
| `multiple_correct` | Capture exact prompt and ordered options; retain only a supported `evaluation_mode`. | Non-empty, unique correct-label set contained in captured options; mode is one supported by pinned grading rules. |
| `assertion_reason` | Preserve the stored prompt/secondary-stem representation and option ordering; do not synthesize missing assertion/reason fields. | Exactly one valid expected option label for the pinned evaluator. |
| `match_following` | Capture all displayed items and labels in order; never include `match_pair_key` or expected mappings. | `structured_answer.pairs` is a valid object with non-empty, unique, valid mappings over the captured item labels; grader version is pinned. |
| `statement_based` | Preserve stored stem/secondary-stem and options exactly; do not infer a new statement schema. | Expected label data is valid and references captured options; pinned mode/rules are recorded. |
| `comprehension` | Preserve every supported prompt and `passage_text` value exactly; capture all options required by the renderer. If any required passage/context is absent, mark invalid rather than fabricate it. | Expected key is valid for this linked question and its captured options; key association remains per question unless a verified shared-key relation exists. |
| `data_interpretation` | Same completeness rule as comprehension: snapshot supported passage/context fields and options exactly; do not invent chart/table/group fields absent from source. | Expected key is valid for this linked question and its captured options; pin any supported per-question grading configuration. |
| `sequence_ordering` | Capture all reorderable safe items and their stable labels/order. | Private sequence is non-empty, has no duplicate/unknown members, and satisfies the pinned evaluator's required item-set/fallback semantics. |
| `numerical` | Capture prompt and supported units/text; reject missing renderable prompt; do not expose tolerance. | Expected numeric answer parses within the supported numeric range; resolve the effective tolerance using pinned grading semantics and store it privately; require a finite, nonnegative tolerance and never fall back to live rows. |

These are validation requirements, not claims that the current schema has dedicated columns for every semantic subfield. Use existing question/option/key fields and current renderer/evaluator contracts. If a valid existing record cannot be represented without inventing fields, block new-attempt creation for it until a schema-backed representation is explicitly reviewed.

**Expected-question-count provenance and legacy reconciliation:** New attempts get their authoritative count directly from the validated, fully locked unique question-link set at creation. Store the integer on the attempt row in the same transaction as its snapshots and answer rows; require `N >= 1` and make it immutable after insert, with any narrowly authorized legacy backfill separately audited.

For a legacy attempt, establish `expected_question_count` only from reliable attempt-time evidence. Acceptable evidence may include an immutable attempt-time manifest with the exact selected question IDs/count, verified attempt metadata whose documented semantics demonstrably record the exact selected set, or preserved `test_answers` rows only when the historical start-function version is verified to have inserted one row per selected question and independent retention/audit evidence establishes that none were later removed or cascaded away. Record which evidence supports the count and why it is complete. An empty surviving `test_answers` set alone never proves a historical zero: rows may be absent because no start completed or because later deletion/cascade removed them; zero requires explicit attempt-time metadata/manifest that proves zero. A stored attempt configuration such as `pattern_snapshot` is not proof of the realized question count unless its exact historical semantics are verified to encode the selected set rather than a requested/configured pattern. `attempted_count`, score fields, or other aggregates are not count evidence unless their attempt-time meaning and completeness are independently verified.

Never use current `mock_test_questions` as proof of the historical count: membership may have changed since the attempt. Never infer the expected count from the number of surviving snapshots. Snapshot count is observed capture coverage, not an independent historical baseline. The surviving answer-row count alone is also insufficient if historical inserts or later deletion/cascade behavior cannot be ruled out. If reliable evidence establishes that the historical count was exactly zero, persist zero with `verified_legacy_zero` provenance and classify it `invalid_legacy_zero`; it is not a valid complete exam. If evidence does not establish any reliable expected count, leave the count null, set the attempt's completeness state to `incomplete_legacy` (or an equivalent unresolved state), and preserve all surviving answers and stored scores without regrading or fabricating rows.

**Verified-zero historical attempts:** If reliable attempt-time evidence establishes `expected_question_count = 0`, classify the record as `invalid_legacy_zero`, never `complete` or `incomplete_legacy`. It is an invalid historical attempt, not a valid zero-question exam. Show a read-only historical-record notice such as “This recorded attempt contains zero questions and is not a valid complete exam.” Do not launch the simulator or report a complete exam result. Preserve any existing answers and scores exactly as stored, label retained score data as non-authoritative, and do not fabricate question/snapshot rows or regrade.

**Incomplete and partially captured legacy attempts:** A positive-count legacy attempt is complete only when a reliable expected count has been established and recorded, the safe snapshot count equals that count, every expected question has exactly one valid safe snapshot, and all applicable type/option checks pass. An unknown baseline is always `incomplete_legacy` even if every available snapshot appears internally valid or the snapshot and answer-row counts happen to match. When a positive expected count is known, the student may see “X of Y questions recoverable”; when it is unknown, explicitly say the historical expected question count is unverifiable instead of presenting a misleading denominator. A verified-zero attempt follows the separate `invalid_legacy_zero` behavior above. Neither incomplete nor invalid-zero attempts may be presented as complete historical exams, resumed as editable full exams, or graded/reviewed as if all expected questions were present. Preserve all existing answer rows and scores. A student may view only a recovered subset of an incomplete positive-count record under a clear partial-record label; normal exam palette, submission, and score-completion claims remain disabled. If an original active attempt expires, finalize its lifecycle without grading and preserve its answers. Do not fill missing snapshot rows from current mutable questions automatically. An admin-reviewed recovery may attach individually provenance-labeled content only through a separately approved audit path; it cannot change a record to complete/verified without a reliable positive expected count and evidence for every expected question.

The explicit safe question projection should preserve `paper_id`, `subject_id`, `unit_id`, `topic_id`, `subtopic_id`, `question_type`, `source_type`, `stem`, `secondary_stem`, `passage_text`, `difficulty_level`, question marks/negative marks, `evaluation_mode`, `language`, and `source_reference`; its option objects contain only `id`, `option_label`, `option_text`, and `sort_order`. It must exclude `numerical_tolerance`. Freeze section ID/label/order and effective positive/negative marks per attempt. The private key payload contains the existing protected `correct_option_labels`, `structured_answer`, `explanation`, and `verified_answer_key` fields (`supabase/migrations/0010_phase4_materials_youtube_pyq.sql:91-100`), plus the resolved numerical grading tolerance when applicable. Keep `source_question_updated_at` and `source_key_updated_at` as provenance metadata only, never as proof that the content/key existed at the attempt time.

Add a narrowly scoped own-attempt `SELECT` policy for `questions` and `question_options` as a compatibility path for pre-snapshot attempts and older clients: allow a row only when the authenticated user owns an attempt for a mock linked to that question, or when the question remains published, or the caller is an admin. Keep the existing safe column grants from migration `0015_phase5_column_privilege_lockdown.sql:7-86`; do not grant `question_answer_keys`, `question_options.is_correct`, `match_pair_key`, or question explanation columns to students.

New application reads should prefer the immutable safe snapshot. For older attempts with no original snapshot, a migration-time capture can only represent content as it existed at capture time, not necessarily at attempt time. Mark these rows with explicit legacy provenance and show a notice; never claim an unrecoverable historical version is exact. Snapshot schema and grading algorithm versions must be retained for old attempts; a later grader must either dispatch to the pinned rules or preserve stored results without regrading.

### 2.5 Answer-key protection and data integrity

- Keep direct `question_answer_keys` access admin-only as defined by `0011_phase4_rls_storage_rpc.sql:37-41` and retain the restricted columns in migration 0015.
- The private snapshot table must have RLS enabled, no direct student grants, and no student-readable view that includes its key payload. Definer functions that read it must verify the attempt owner and release policy before returning anything.
- `test_answers` continues storing submitted response and computed metrics under its existing own-attempt policy; do not put answer-key snapshots in that table, whose rows are directly readable by the attempt owner.
- Enforce snapshot uniqueness for `(attempt_id, question_id)` and payload/schema-version checks. Do not attempt a cross-table `question_count` check constraint; compute and verify counts inside the transaction.

### 2.6 Question deletion protection and administrative cleanup

**Verified current behavior:** both question-bank and PYQ admin flows physically delete the parent `questions` row (`src/services/questionBankService.ts:362-366, src/services/pyqService.ts:410-414`), with direct delete controls in the admin pages (`src/pages/admin/AdminQuestionBankPage.tsx:354-359, 1176-1183`; `src/pages/admin/AdminPyqManagementPage.tsx:294-299, 928-936`). Relevant current relationships use `ON DELETE CASCADE`: question options, mock links, and `test_answers` (`supabase/migrations/0004_content_and_assessments.sql:65, 82-93, 124-162`); answer keys and PYQ attempts/bookmarks (`0010_phase4_materials_youtube_pyq.sql:92-128`); practice questions/answers/bookmarks (`0012_phase5_question_bank_practice_engine.sql:53-88`); and revision schedules (`0005_student_progress_notifications_audit.sql:63-72`). Deleting a question can therefore erase answer and association rows; deleting a parent paper can cascade into questions.

**Design recommendation — defense in depth:**

1. Add a `BEFORE DELETE` database guard on `questions` that rejects deletion if the question is referenced by any mock link, mock `test_answers`, practice question/answer, PYQ attempt, snapshot, or other retained learning-history row. The guard must also run for a question delete initiated indirectly by deleting its parent paper.
2. Replace cascade behavior with `RESTRICT`/`NO ACTION` for the question-to-paper relationship and for response/history-bearing references (`mock_test_questions`, `test_answers`, `practice_session_questions`, `practice_session_answers`, `pyq_attempts`). This provides a referential-integrity backstop if a trigger is bypassed or later changed. Test actual FK action ordering and cascaded parent deletes in PostgreSQL; do not assume the trigger alone covers every cascade path.
3. Keep cascade deletion only for true subordinate content (for example options/key rows) after the parent guard and dependency checks have established that no historical record depends on the question. Review bookmarks, revision schedules, PYQ metadata, and other user-associated references explicitly; do not silently discard them as a side effect of cleanup.
4. Route both current admin delete services through an admin-only transactional cleanup RPC. It locks the question `FOR UPDATE`, reports dependency counts/reasons, rechecks them in the transaction, and deletes only when no protected history or link remains. Revoke direct authenticated parent-question delete permission only after all admin call sites use the guarded path.

**Supported administrative cleanup:**

- Archive/unpublish is the default for questions ever used in a mock, practice session, PYQ attempt, or answer history. It preserves rows while removing the question from new eligible discovery.
- For an unreferenced question, an admin-only “permanent delete” action may proceed only after an explicit dependency preview confirms there are no links, attempts/answers, snapshots, or user-history references; the RPC then performs the authorized cleanup atomically and audits the actor/reason.
- If an attempted question must be removed for legal/privacy reasons, use a separate approved retention/purge process with an auditable decision and an explicit policy for affected scores/reviews. It must not be exposed as ordinary content cleanup and must not silently cascade-delete attempts.
- If a paper is being removed, reassign/archive its questions or use the reviewed unreferenced-question cleanup first. A paper delete must fail rather than cascade through protected question history.

Question deletion controls and FK references extend beyond mock exams. The exact complete FK inventory and any required existing-data repair are implementation preflight items; no constraints or data were changed in this read-only revision.

### 2.7 Required indexes and constraints

Reuse existing indexes where applicable: `mock_test_questions` unique `(mock_test_id, question_id)`, `question_options(question_id, sort_order)`, `test_attempts(user_id, mock_test_id, status, started_at)`, and `question_answer_keys(question_id)` primary key.

Add only if query plans/data scale justify:

- `mock_test_questions(question_id, mock_test_id)` for finding affected mocks during admin inspection and safe question-delete checks.
- Unique `(attempt_id, question_id)` on both snapshot tables, plus an attempt-leading index if a distinct query shape needs it.
- Keep snapshot question IDs free of cascading foreign keys to mutable source question rows. Use an attempt FK whose retention behavior is explicit and consistent with existing attempt deletion policy.
- Consider a status-leading question index only if measured catalog eligibility plans need it; do not add redundant indexes before reviewing `EXPLAIN` on representative data.

## 3. Historical versioning alternatives

| Option | Correctness | Complexity / storage | Migration and maintainability |
|---|---|---|---|
| **A. Freeze questions after first attempt reference** | Prevents later drift only if every question, option, and key write path is blocked after any attempt; does not reconstruct already-lost history. | Lowest storage; high admin friction and requires all editing/import/PYQ paths to clone instead of update. | Requires database-level guards across question, option, and key tables. Existing content remains mutable today; retroactive freezing cannot recover earlier versions. |
| **B. Immutable question versions** | Strong long-term shared history if each attempt and mock link binds to an immutable version, including options and key. | Moderate-to-high schema and service complexity; versions can be reused across attempts and avoid copying full payload per attempt. | Broadly affects question-bank/PYQ editing, mock linking, practices, imports, and review. Requires current-version pointers and version-aware reads throughout the app. |
| **C. Immutable per-attempt snapshots** | Strong for each mock attempt: the exact safe content and key used by that attempt are frozen, including when a source question changes later. Does not recreate lost pre-migration history. | Additional storage proportional to attempts × questions; simpler boundary because only mock attempt creation, grading, detail, and review consume the snapshot. | Additive schema and targeted service/RPC changes. Snapshot format needs versioning and retention policy; duplicate payloads are acceptable for exam auditability. |

**Recommendation: Option C for this remediation.** It is the narrowest reliable boundary for mock-attempt fidelity and does not require migrating every practice/PYQ workflow to a question-version graph. Separate safe content and protected keys so snapshots do not bypass answer-key controls. Revisit Option B only if other products need cross-attempt question version reuse.

Reject Option A as the primary fix: it makes routine corrections difficult, is easy to bypass through a missed write path, and does not repair history already changed. Option B is a credible future platform direction but broader than the defect being remediated.

## 4. Existing-data migration and remediation strategy

No live data query was performed. Before deployment, run reviewed, read-only inventories for:

1. Published mocks with zero question links.
2. Published mocks with at least one linked question whose current status is not `published`.
3. Attempts for those mocks, grouped by `in_progress`, `submitted`, `auto_submitted`, and `abandoned`; inventory preserved answer rows and attempt-time metadata separately from current links.
4. Attempts with missing answer rows, missing question/options/keys, missing or unverifiable expected-question counts, or question content that cannot be snapshotted.
5. Evidence available for each legacy expected count: exact attempt-time manifests/metadata, known start-function version and semantics, answer-row preservation/deletion history, and any audit/backup records. Do not query current mock links as a historical count source.
6. Questions with attempt references that would be affected by deletion or source cleanup.

For existing records:

- Do not delete, rewrite, regrade, or silently relink attempts, answers, scores, or mocks.
- Preserve already submitted scores exactly as stored. Do not recalculate them during backfill.
- No original question/key snapshots are present in the current `start_mock_attempt` design: its `pattern_snapshot` stores mock configuration, then it seeds question IDs in answer rows (`supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql:617-655`). Treat existing attempts as legacy unless separate, verifiable evidence establishes the exact content and key used at their start.
- Establish a legacy `expected_question_count` only from reliable attempt-time evidence under the rules in Section 2.4. Preserved `test_answers` may establish it only when the exact historical start-function behavior proves one row was seeded for every selected question and independent evidence rules out subsequent deletion/cascade loss. Treat surviving answer rows as a lower bound when completeness cannot be proven. `pattern_snapshot`, current mock links, `attempted_count`, score totals, and the number of captured snapshots do not independently establish the realized historical count.
- Record the verified count's provenance/evidence reference. If that baseline cannot be established, leave the count unknown and mark `incomplete_legacy`; do not fill a count from today's mock links or backfill fabricated answer/snapshot rows.
- If reliable evidence establishes a historical zero count, record it as `verified_legacy_zero` / `invalid_legacy_zero`. Do not create question snapshots or answers to make the record appear complete; preserve all existing row and score values unchanged and expose only a read-only invalid-history state.
- A one-time snapshot of current rows for legacy attempts is tagged `migration_baseline`, with capture time and visible caveat. It can supply a stable rendering after migration but is not proof of content/key at attempt start and must never be treated as a verified grading source.
- For already-submitted legacy attempts, preserve stored score/count fields exactly; set a non-verified grading state. If the historical key is not independently provable, keep the answer key/explanation hidden and show `historical_key_unavailable`.
- For in-progress legacy attempts, a migration baseline may support resume, but on manual or timeout submission do not grade against it or the current live key. Finalize status/submission time, preserve any existing score/correctness values, set `legacy_unverified` or `unresolved`, and clearly withhold authoritative score/review claims.
- If an answer key is absent, malformed, or conflicts with available evidence, retain a private unresolved key state and the original answer rows. Do not fill the gap from current option flags, labels, or a guessed answer.
- Only an independently audited operator verification may promote a legacy key to usable historical evidence. The record must identify the evidence source, reviewer, timestamp, and exact snapshot; without these, keep it unverified.
- For invalid published mocks with no attempts, an administrator may unpublish/archive the mock, replace invalid links, and republish after validation.
- For invalid mocks with attempts, retain the old mock and history. New attempts remain blocked. An administrator can create and curate a replacement draft; archive the old mock only as an explicit product decision. Do not attempt to edit immutable mock membership after attempts exist.

Backfill should be idempotent, chunked, observable, and restartable. Report eligible, captured, verified-positive-count, verified-zero/`invalid_legacy_zero`, unknown-count/`incomplete_legacy`, legacy-unverified, unresolved, and protected-deletion counts separately before enabling the new client behavior. Store expected-count provenance and snapshot-completeness status separately from grading status so a display snapshot is not misrepresented as a grading key or a proven historical baseline.

## 5. Student and admin UX

### Student discovery and start

- Replace `listStudentPublishedMocks()` direct metadata/link queries (`src/services/mockTestService.ts:304-358`) with a narrow server-side catalog function returning only safe metadata for published mocks that have at least one link and all linked questions published. Preserve `owner_id IS NULL`, Paper 2 subject behavior, schedule metadata, ordering, and existing filters.
- The catalog routine must evaluate hidden question statuses server-side; a client-side join under student RLS cannot reliably detect unpublished linked questions.
- Keep the start RPC as the authoritative gate. A stale catalog, manually supplied mock ID, or direct RPC call must not create an attempt for an invalid mock.
- Show a generic “This mock is unavailable or its question set changed. Refresh the Mock Center or contact an administrator” message; do not reveal draft question data or privileged validation details.
- Continue exposing an existing active attempt in the student's attempt list and allow it to resume even if the mock/question is no longer discoverable.
- On the attempt route, load the persisted `expected_question_count` and attempt snapshots. Show an `X of Y` recovery count only when `Y` is supported by reliable recorded evidence; otherwise state that the historical expected count is unverifiable. Never display an attempt with unknown baseline as a complete historical exam, even if its available snapshots look complete.
- For a reliably evidenced zero-count legacy attempt, show the explicit invalid-history notice and read-only record; do not launch the simulator or present it as a valid complete exam. Retain any existing answer/score values without recalculation, clearly labeling them non-authoritative.

### Admin workflows

- Admin mock list/detail should show an invalid-link count and the specific non-published question IDs/statuses to authorized admins.
- Admin history diagnostics should distinguish a verified zero-question legacy attempt (`invalid_legacy_zero`) from an unknown historical count (`incomplete_legacy`); neither is a valid complete exam.
- Publishing a mock with no links or any non-published linked question must fail in both the UI and database. UI validation is usability only; database validation is enforcement.
- Make section/link saves atomic. For a published mock with no attempts, either reject a change that leaves an invalid set or require the admin to unpublish it first.
- Question status changes remain allowed under Option C, but the admin confirmation should warn when linked published mocks will become unavailable for new students. Do not silently change mock status.
- Preserve answer-release controls, current admin authorization, migration 0015 grants, and archived-mock historical access.

## 6. Regression test plan

Unit tests validate app mapping and user messaging; database integration tests are required for transaction, lock, and RLS guarantees. Live acceptance is a separate deployment gate. All five expected-count cases below must be real PostgreSQL integration tests against the proposed constraints, RPCs, and backfill path in an isolated database, not mocked Supabase-client tests.

| Layer | Scenario | Required assertion |
|---|---|---|
| Unit | Student catalog result | Invalid and empty mocks are absent; valid published mocks preserve subject, schedule, and ordering behavior. |
| Unit | Start RPC response union | Retain `{attempt, resumed}` and assert the exact versioned `action` envelope; expired finalization is routed read-only, same-ID retry is idempotent, and a fresh ID is required for a deliberate new start. |
| Unit | Attempt detail mapping | Snapshot questions preserve order/section/type/options; all nine type validators run; numerical tolerance is private; incomplete legacy content is labeled partial and never presented as a complete exam. |
| PostgreSQL integration | Valid positive expected count | Against real PostgreSQL, derive `N >= 1` from locked eligible links; persist it immutably with the attempt, one answer row and both snapshots per question; verify all row counts equal `N` in the same commit and the CHECK accepts the valid tuple. |
| PostgreSQL integration | New attempt with zero eligible questions | Exercise both an empty link set and a linked set with zero published/eligible questions. The RPC rejects before inserting an attempt; assert no new attempt, answer, safe snapshot, or private-key snapshot rows. Also verify the database CHECK rejects a new-start provenance tuple with count zero. |
| PostgreSQL integration | Legacy attempt with reliably evidenced zero count | Backfill from controlled verified attempt-time evidence; assert count `0`, provenance `verified_legacy_zero`, completeness `invalid_legacy_zero`, and rejection of any `complete` classification. Verify student output is read-only invalid history and existing answers/scores are unchanged. |
| PostgreSQL integration | Legacy attempt with unknown count | Assert null count plus `unknown` provenance and `incomplete_legacy`, even when snapshots exist or match surviving answer-row count; no current mock-link lookup may convert it to complete. |
| PostgreSQL integration | Atomic rollback and existing-record preservation | Inject failure after the new-attempt insert but before all child rows commit; assert the transaction leaves no new attempt, answer, or snapshot rows. In the same test, compare pre-existing attempt answers and scores byte-for-byte before/after; none are rewritten or regraded. |
| DB integration | Expected count immutability | Attempt's expected count cannot be changed after creation, including after current mock metadata/link changes; snapshots and answers are checked against the persisted count, not a later link query. |
| DB integration | Concurrent starts for same mock/user | Parent lock serializes start RPCs; the second call resumes the committed active attempt or respects max-attempt policy; no duplicate/partial attempt survives. |
| DB integration | Draft, review, archived, or missing linked question | New attempt rejected before insert; no answer/snapshot rows remain. |
| DB integration | Empty or invalid mock publication | Admin publication fails in both RPC/trigger path and app-visible error path. |
| DB integration | Direct mock-ID / direct RPC | Student cannot bypass catalog validation; no hidden question content or keys are returned. |
| DB integration | Existing non-expired active attempt after question/mock unpublish | Same user's start resumes the existing attempt; another user cannot read it. |
| DB integration | Question status update races with start | With start holding the question lock first, the complete snapshot/attempt commits before status update; if status update commits first, start rejects. No partial set is possible. |
| DB integration | Option/key edit races with start | Parent question locking serializes snapshot creation and child writes; snapshot content/key are internally consistent. |
| DB integration | Link edit races with start | Parent mock locking and transactional structure save produce either the old complete set or new complete set, never a partial attempt. |
| DB integration | Expired attempt plus invalid new-start eligibility | Exact `expired_attempt_finalized` envelope includes the terminal `auto_submitted` attempt, `resumed:false`, `next_start_required:true`, request ID, and replay flag; no new attempt/answers are inserted and navigation is read-only results. |
| DB integration | Client disconnect/repeated expired-finalization request | Retrying the same `(user_id, request_id)` returns the same finalization disposition/attempt ID without another finalization or attempt; a fresh request ID is required for the next start. |
| DB integration | Start-request replay after attempt became terminal | Same request ID creates no new attempt; response is `attempt_terminal`, points to the terminal attempt, and requires a fresh ID for another start. |
| DB integration | Legacy client contract/version | A client that does not advertise the response contract receives `client_upgrade_required` before finalization and cannot receive a terminal attempt in a new-start response shape. |
| DB integration | Legacy attempt with no original key snapshot | Manual and timeout submission finalize lifecycle only; no current-key grading/review fallback occurs; grade state is `legacy_unverified`/`unresolved`. |
| DB integration | Failure during second start after timeout finalization | The first RPC's committed auto-submission remains; the second start fails atomically with no new attempt, answer, or snapshot rows. |
| DB integration | Rollback/atomicity | Injected snapshot/answer insert failure leaves no new attempt, answer, or partial snapshot rows. |
| DB integration | Type-specific content/key validation | Each of the nine question types accepts valid source-backed content and private key data; malformed/missing content, options, mappings, sequence, numeric answer, or tolerance rejects before inserting any attempt rows. |
| DB integration | Numerical tolerance privacy and pinning | Student-readable snapshot omits `numerical_tolerance`; private attempt key stores the resolved tolerance; grading after a source edit uses only the pinned value. |
| DB integration | Legacy positive count from reliable evidence | Exact verified attempt-time metadata or a proven-complete preserved answer-row set establishes the stored positive count with evidence provenance; current mock links are not consulted as historical proof. |
| DB integration | Legacy answer-row count with possible loss | When historical deletion/cascade loss cannot be ruled out, preserved answer rows are only a lower bound and do not establish the expected count. |
| DB integration | Unknown legacy baseline despite snapshots | An attempt with snapshots but no reliable expected count is `incomplete_legacy`; snapshot count alone never marks it complete or produces a fabricated `Y`. A reliably evidenced zero is instead `invalid_legacy_zero`. |
| DB integration | Incomplete legacy snapshot | When reliable expected count is known but captured rows/content/options do not cover that set, state is `incomplete_legacy`, answers/scores are preserved, ordinary exam submission/scoring is disabled, and the UI reports recovered `X of Y`. For unknown count it reports that the expected count is unverifiable. |
| DB integration | Legacy data preservation | Count reconciliation does not insert synthetic answers/snapshots, delete or rewrite preserved answers, modify stored scores, or regrade any legacy attempt. |
| DB integration | Submitted review after source edit | Stored score remains unchanged; question and key review match the attempt snapshot, subject to answer-release policy. |
| RLS integration | Owner reads historical question snapshot | Owner can read safe snapshot fields for own attempt after source question is draft/archived. |
| RLS integration | Non-owner and unrelated user | Cannot read another user's attempt, safe snapshot, answer rows, or review results. |
| RLS integration | Answer-key boundaries | Authenticated student cannot select direct keys or private key snapshots, including while active; gated review returns only allowed columns after release. |
| RLS integration | Safe option columns | Attempt owner can read option text/order but not `is_correct` or `match_pair_key`; migration 0015 question/option grants remain intact. |
| RLS integration | Numerical tolerance | Attempt owner cannot read the private grading tolerance from any safe snapshot/table/view; only authorized grading/review code can use the pinned private value. |
| RLS integration | Archived mock history | Existing owner can load own historical attempt; other students do not gain metadata, question, or answer access. |
| RLS integration | Admin visibility | Admin can inspect invalid-link diagnostics and drafts; non-admin RPC output contains only eligible catalog rows. |
| Live acceptance | Deployed RLS/function grants | Run with at least two student identities plus admin against the deployed Supabase project; verify catalog, direct ID, resume, submission, review policy, and access denials. |

Tests for expired attempts, locks, transaction rollback, and RLS must execute real migrations/functions in an isolated database, not mocked Supabase clients. No tests were run for this design-only task.

## 7. Migration and deployment plan

### 7.1 Forward-migration responsibilities

Once explicitly authorized, a single forward migration or a dependency-ordered set of forward migrations should:

1. Create the two snapshot relations and attempt provenance fields specified in Section 2.4, including `expected_question_count`, its provenance/evidence reference and immutability rule, grading/snapshot-completeness state, every current enum question type, schema/rules versions, constraints, RLS, and least-privilege grants. Enforce the allowed count/provenance/completeness tuples with a database CHECK/guard: new-start provenance requires count >= 1; zero is allowed only for a verified legacy zero with `invalid_legacy_zero` and evidence; unknown count is null plus `incomplete_legacy`; `complete` requires a positive count.
2. Add/replace own-attempt question/option read policies without weakening published/admin rules or migration 0015 column grants.
3. Replace `start_mock_attempt` with the exact mock → links → questions lock order and eligibility/count validation. Derive `expected_question_count` only from the fully validated locked unique link set; explicitly reject `N = 0` before any attempt insert, then persist positive `N` atomically with the attempt, snapshots, and answers. For expired legacy attempts, finalize and return from the first RPC; the client makes a second start RPC for a new attempt.
4. Replace `submit_mock_attempt` and `get_mock_attempt_review`: verified new attempts use their pinned key/rules snapshot, including private pinned numerical tolerance; legacy unverified/incomplete attempts are finalized without regrading and review withholds unverifiable keys. Keep ownership, timeout, and answer-release behavior.
5. Add database-level mock publication validation and a transactional mock structure-save operation, both taking the mock parent `FOR NO KEY UPDATE` before ordered question locks. Retain the current post-attempt mock-child immutability behavior.
6. Pass the complete question-write inventory gate in Section 2.2. Add transactional question-bundle writes taking `questions` `FOR NO KEY UPDATE` before changing question/options/key/PYQ data; prove every applicable UI, import, bulk, RPC, trigger, and administrative writer uses the lock and transaction boundary before narrowing any direct DML privilege.
7. Add the question deletion guard and replace cascade with `RESTRICT`/`NO ACTION` for paper and history-bearing references, as described in Section 2.6. Provide the admin dependency-preview/cleanup RPC.
8. Add a safe student catalog RPC that excludes invalid/empty mocks and preserves current discovery filters.
9. Backfill legacy display snapshots and grading provenance idempotently. Establish a legacy expected count only from reliable attempt-time metadata or demonstrably complete preserved answer rows with deletion/cascade loss ruled out; record evidence provenance. Classify verified historical zero as `invalid_legacy_zero`; leave unknown count null and `incomplete_legacy`. Never use current mock links or snapshot count alone. Keep unverified keys unresolved and never fabricate rows, rewrite answers/scores, or regrade.
10. Keep migrations `0001`–`0018` immutable when implementing the approved forward change; do not grant students direct answer-key access or sensitive option columns. The current staged worktree contains a pre-existing, non-semantic EOF-newline difference in migration 0015 (R5); implementation must preserve that worktree state unless separately directed.

### 7.2 Dependency and rollout order

1. **Preflight:** review read-only invalid-mock/attempt inventory; snapshot backup/restore plan; confirm database version and function ownership/grants. Do not mutate production data during preflight.
2. **Expand schema:** deploy additive snapshot tables, provenance fields, policies, and safe function grants. Apply lock-aware transactional write/start routines and delete protections before backfill.
3. **Backfill:** run idempotently in bounded batches. Record counts, count evidence/provenance, and unresolved cases; validate that existing `test_answers`, stored attempt metrics, and scores did not change.
4. **Install server enforcement:** replace start, submit, review, catalog, question-bundle, deletion, and admin structure/publication routines. Test the two-call expired-attempt flow and compatibility response before client rollout.
5. **Deploy application:** deploy a response-aware client before enabling the version-2 start contract; update catalog and attempt services, request-ID persistence, exact response handling, legacy/incomplete notice, admin diagnostics, and tests.
6. **Enable and observe:** enable new catalog/start flow; monitor rejected-start reasons, snapshot count mismatches, backfill gaps, and function errors.
7. **Acceptance:** complete the integration/RLS/live matrix before considering the remediation accepted.

Prefer expand/contract compatibility. The old application may continue calling the same start RPC name; keep its established response properties. Do not remove legacy read paths until all supported clients consume snapshots and the unresolved historical cases have been dispositioned.

### 7.3 Rollback and recovery

- Roll back the application independently if UI defects occur, while keeping server-side eligibility enforcement enabled.
- Do not roll back to an unsafe start RPC that accepts unpublished linked questions. If server migration rollback is unavoidable, retain an equivalent eligibility gate.
- Keep snapshot tables and captured rows during rollback; do not drop data or restore from an older database snapshot in a way that loses attempts created after deployment.
- Fix forward for schema/function errors where possible. Any destructive rollback, cleanup, mock status change, or attempt repair requires separate approval and an operator-reviewed plan.
- Re-test old and new client behavior after rollback; no rollback path may grant direct key access or broaden RLS.

### 7.4 Production acceptance criteria

- Invalid and empty mocks do not appear in student catalog and cannot create new attempts, including via direct ID/RPC.
- Every new attempt persists immutable `expected_question_count = N >= 1`, where `N` is derived from the validated locked unique link set; an empty eligible set is rejected before insertion and leaves no attempt or child rows.
- Legacy attempts receive a count only from recorded reliable evidence. Current mock links and available snapshot counts never establish historical expected count.
- A reliably evidenced historical zero is `invalid_legacy_zero`, never a valid complete exam; an unknown count remains `incomplete_legacy`. Both retain all existing answers/scores without fabrication or regrading.
- Attempts with an unknown historical baseline remain `incomplete_legacy`, preserve answers/scores, and are never presented as complete historical exams.
- Existing active attempts resume and submitted attempts retain score and review availability under policy.
- Expired attempts remain finalized when a subsequent new start is rejected.
- Replayed request IDs are idempotent; finalized attempts are never represented to a supported or legacy client as active, and explicit retry uses a fresh ID.
- Numerical tolerance is absent from safe content, pinned privately, and used from the snapshot for grading.
- Incomplete legacy snapshots are labeled and cannot masquerade as complete or score-authoritative exams.
- Every question/option/key/PYQ/import/bulk/RPC/trigger/admin writer is inventoried and routed through the parent-question transaction/lock boundary before direct DML is narrowed.
- Legacy attempts without a provably original key are not silently regraded; their score/review state is explicitly non-authoritative.
- Concurrency and injected-failure tests prove no partial attempt or inconsistent snapshot survives.
- Question deletion and parent-paper cascades cannot remove question/answer history through ordinary admin cleanup.
- Cross-user RLS tests pass; answer keys and protected option fields remain inaccessible directly.
- Admins can identify invalid mocks and receive actionable publication errors.
- Legacy snapshot caveats and unresolved rows are explicitly reported.
- No migration was modified by this revision. The existing staged, EOF-newline-only difference in migration 0015 remained present and unchanged; no migration 0019 exists.

## 8. Final recommendation

### Recommended architecture

Adopt Option C: database-enforced eligibility and per-attempt immutable safe-content/key snapshots, with own-attempt historical read policies, private answer-key storage, atomic mock structure updates, and invalid-mock-aware student discovery. Preserve existing attempts and scores; clearly mark any legacy snapshot that cannot be proven to match the original exam.

### Rejected alternatives

- **UI-only filtering/publish checks:** insufficient; direct RPC and stale catalog calls bypass them.
- **Automatically archive every mock when a question is unpublished:** can disrupt ongoing exams and historical expectations; introduces broad cascading lifecycle behavior. Catalog/start gating is safer and reversible.
- **Freeze all questions after first use:** high editorial cost and poor recovery for already-mutated questions.
- **Full question-version graph now:** technically sound but expands the change into practice/PYQ, import, editing, and all question consumers. Keep as a future platform option.

### Known risks and unresolved decisions

1. Pre-migration edits may make true historical question/key content unrecoverable. Snapshot-at-migration provenance must be visible and must not imply exact reconstruction.
2. Decide whether admins may create persisted attempts for draft mocks. Secure default: persisted attempts, including admin-created ones, require published mocks and published linked questions. If draft preview is needed, implement a separate non-persistent admin preview.
3. Confirm all supported question types and the stored-passage relationships in production data; especially ensure payload validation covers `comprehension`, `data_interpretation`, and sequence/numerical formats.
4. Confirm retention and deletion policy for attempt snapshots, especially account deletion and legal/academic retention needs.
5. Confirm current published-invalid mock/attempt counts and legacy key availability using an approved read-only production inventory before applying a migration.
6. Validate query plans, parent-row lock contention, lock ordering, and parent-paper cascade behavior with representative data; do not preemptively add redundant indexes.

### Implementation sequence after approval

1. Approve the admin draft-preview, expired-attempt response, legacy-history notice, and retention decisions.
2. Write the forward-migration design and a rollback/backfill runbook; obtain review before SQL authoring.
3. Implement and test snapshot schema, grants, RLS, locking, publication guard, and transactional structure save in an isolated database.
4. Implement RPC replacement and verify timeout, grading, review release, and compatibility.
5. Update student catalog/detail and admin diagnostics; add focused unit and real database integration tests.
6. Inventory and backfill legacy history with explicit provenance; resolve exceptions only through approved operator actions.
7. Run production acceptance with multiple student identities and an admin; collect evidence for independent review.

This document is design only. It does not authorize implementation, SQL execution, Supabase changes, or creation of migration 0019.

## 9. Revision 2 resolution and evidence

The following separates observed facts from proposed design. Paths/line numbers identify local source and migration text only; they do not prove deployed behavior or data state.

| Revision | Verified facts and exact evidence | Revision 2 design resolution | Unresolved assumptions |
|---|---|---|---|
| **R1 — Locks and transaction boundaries** | Current `start_mock_attempt` locks only an active attempt (`supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql:550-568`) and counts/seeds without question row locks (`:589-655`). `saveMockSectionsAndQuestions` is a series of client calls (`src/services/mockTestService.ts:235-302`). `updateBankQuestion` writes question/options/key separately (`src/services/questionBankService.ts:224-280`); `updatePyqRecord` also has multiple writes (`src/services/pyqService.ts:337-408`). Existing mock child immutability trigger is in `supabase/migrations/0016_phase6_mock_exam_system.sql:145-200`. | Use a per-mock `FOR NO KEY UPDATE` lock, then active attempt `FOR UPDATE`, links `FOR SHARE` ordered by `(question_id,id)`, and questions `FOR SHARE` ordered by ID; validate after locking. Make question bundles and mock structures single RPC transactions with parent locks in the same order. No question writer may subsequently acquire a mock lock. | Production isolation level, lock timing, contention, and complete write-callsite inventory need integration/implementation review. |
| **R2 — Legacy grading and expiry** | Current start submits an expired attempt and continues in one RPC (`0017:550-568`). Current submit reads live questions/keys (`supabase/migrations/0018_phase6_audit_remediation.sql:263-290`) and writes final status/scores (`:582-617`). Current review reads current answer keys (`supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql:772-828`). Current attempt schema has no grading-provenance state (`supabase/migrations/0004_content_and_assessments.sql:134-149`; `0016_phase6_mock_exam_system.sql:68-91`). | For existing attempts without a provable original snapshot, preserve stored metrics and never grade/review from a current key. Finalize legacy active attempts without grading; record `legacy_unverified`/`unresolved`; withhold unverifiable key/review. Split expiry finalization and replacement start across two committed RPC calls. New starts require a valid type-appropriate key snapshot and use pinned grading rules. | No live snapshot/key inventory exists. What evidence qualifies as an operator-verified original key and the desired score display for legacy attempts require product/academic approval. |
| **R3 — Snapshot schema and types** | Base enum values are in `0001_extensions_and_types.sql:59-68`; `0010_phase4_materials_youtube_pyq.sql:3-5` adds `sequence_ordering` and `numerical`, making nine database values. Question/options fields: `0004_content_and_assessments.sql:62-93`; extended prompt/verification fields: `0010:83-89`; evaluation/tolerance fields: `0012_phase5_question_bank_practice_engine.sql:11-18`; answer-key fields: `0010:91-100`. Response payload members: `src/lib/questionEvaluation.ts:13-18`; type grading branches: `src/lib/questionEvaluation.ts:79-205` and `0018_phase6_audit_remediation.sql:313-525`. | Define separate safe-content and private-key relations with one-to-one linkage, `snapshot_schema_version`, `grading_rules_version`, origin/provenance, capture times, source identifiers, effective marks, ordered options and section data, uniqueness/check constraints, and no cascading FK to source questions. The type mapping table in Section 2.4 covers all nine DB enum values and keeps pair/answer-key data private. | Exact production payload shapes for passage/grouped comprehension and data-interpretation questions require data inspection; generated type definitions and database enum should be cross-checked before implementation. |
| **R4 — Deletion/cascade protection** | Question deletion is exposed by `src/services/questionBankService.ts:362-366` and `src/services/pyqService.ts:410-414`, and by admin controls at `src/pages/admin/AdminQuestionBankPage.tsx:354-359,1176-1183` and `src/pages/admin/AdminPyqManagementPage.tsx:294-299,928-936`. Cascading references include `questions.paper_id` and options/links/answers (`0004:62-93,124-162`), keys/PYQ attempts/bookmarks (`0010:92-128`), practice question/answer/bookmark references (`0012:53-88`), and revision schedules (`0005:63-72`). | Archive is default. Add a database delete guard plus `RESTRICT`/`NO ACTION` for paper and history-bearing FKs. Provide an admin-only dependency-preview and atomic cleanup RPC only for truly unreferenced questions; historical purge remains a separate approved retention process. | Confirm full FK/dependency inventory, existing orphan/cascade data, and product/legal retention rules. Test deletion through parent-paper cascades in a real PostgreSQL integration environment. |
| **R5 — Git status discrepancy** | The prior review report records an earlier status transition claim (`docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md:228`). At the start of this revision, read-only `git status --short` showed 60 tracked paths staged, zero tracked unstaged paths, and two untracked reports. `git diff --cached --stat` showed 60 files, 27,672 insertions, 665 deletions; `git diff --stat` was empty. The staged migration 0015 diff is only removal of the final newline, with no SQL permission change (`supabase/migrations/0015_phase5_column_privilege_lockdown.sql`, staged diff). | Record current state without staging/unstaging or attributing historical actions. Git's current index/worktree status does not establish when/who staged files; no historical staging event is inferred. The plan remains untracked. | The earlier claimed transition from unstaged to staged cannot be independently reconstructed from the current status alone. |

### Git status evidence for this revision

**Before document revision (read-only baseline):**

- `git status --short`: 60 tracked staged paths; no tracked unstaged paths; untracked `docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md` and this plan.
- Scoped status output:
  ```text
  M  supabase/migrations/0015_phase5_column_privilege_lockdown.sql
  ?? docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md
  ?? docs/PHASE_7_0_P70_IR_09_REMEDIATION_PLAN.md
  ```
- `git diff --cached --stat`: 60 files changed, 27,672 insertions, 665 deletions.
- `git diff --stat`: no unstaged tracked diff.
- `supabase/migrations/0015_phase5_column_privilege_lockdown.sql` is staged modified. Its staged diff is solely the absence of the final newline; it does not change grants or policies.
- Baseline plan SHA-256 before this revision: `5BE5508057963324AF57485E74C12454842924B51A9C348786F6A540DFF44256`.

**After Revision 2 document edit:**

- `git status --short`: the same 60 tracked staged paths, no tracked unstaged paths, and the same two untracked documents as at baseline. The plan remains untracked; the independent-review report remains untracked.
- Scoped status output is unchanged:
  ```text
  M  supabase/migrations/0015_phase5_column_privilege_lockdown.sql
  ?? docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md
  ?? docs/PHASE_7_0_P70_IR_09_REMEDIATION_PLAN.md
  ```
- `git diff --cached --stat`: unchanged at 60 files, 27,672 insertions, 665 deletions. `git diff --stat` remains empty.
- Migration status remains only `M  supabase/migrations/0015_phase5_column_privilege_lockdown.sql`; its staged change remains the same EOF-newline-only diff. Migrations 0001–0014 and 0016–0018 have no status entries. Migration 0019 is absent.
- No existing file was staged, unstaged, or otherwise changed during this revision. The only file edited for Revision 2 is this remediation plan.

No application tests, TypeScript checks, lint, build, database query, SQL execution, or live Supabase verification was performed for Revision 2.

## 10. Revision 3 correction and evidence

Revision 3 is a read-only documentation correction to the R2 independent-review findings. It does not authorize implementation.

| Required change | Resolution in Revision 3 | Evidence and status |
|---|---|---|
| **R2-01 — Numerical tolerance protection** | Removed `numerical_tolerance` from the student-readable snapshot projection and type mapping. Store the resolved authoritative tolerance only in the private per-attempt key snapshot; grading uses this pinned value and never falls back to the mutable question row. Reject ambiguous/malformed tolerance inputs. | Current source verifies `SAFE_MOCK_QUESTION_COLS` includes `numerical_tolerance` (`src/services/mockAttemptService.ts:67-69`) and current submit SQL starts with `questions.numerical_tolerance`, then uses the maximum with a valid structured-answer tolerance (`supabase/migrations/0018_phase6_audit_remediation.sql:319-350`). The resolution is a design requirement, not implemented or tested. |
| **R2-02 — Expired-attempt response contract** | Added exact `expired_attempt_finalized` JSON envelope while retaining `attempt`/`resumed`, terminal status requirements, `next_start_required`, request ID and replay semantics. Defined results navigation, explicit fresh-ID retry, disconnect recovery, idempotency receipts, terminal-attempt mutation rejection, and contract-version gating so legacy clients cannot receive the split-flow result as a new active attempt. | Current service only types `{attempt, resumed}` (`src/services/mockAttemptService.ts:72-81`), and the hub unconditionally navigates to `res.attempt.id` (`src/pages/student/StudentMocksHubPage.tsx:81-89`). The new contract and rollout gate are proposed; no client or RPC was changed. |
| **R2-03 — Complete question-write inventory** | Added a mandatory pre-privilege-change gate covering question, option, answer-key, PYQ, import, bulk-edit, RPC, trigger, migration/seed, operational and admin writers. Each applicable path must show the parent-question lock, transaction boundary and verification evidence. Direct DML must not be narrowed until the inventory and routing are complete. | Existing service examples remain partial static evidence (`src/services/questionBankService.ts:224-280`; `src/services/pyqService.ts:337-408`). The complete inventory is explicitly a future implementation gate and has not been performed by this documentation-only task. |
| **R2-04 — Snapshot validation and legacy rendering** | Added a passage/shared-content rule that uses verified per-question `passage_text` without inventing a grouping schema; added type-specific content/key checks for all nine database question types; and defined `incomplete_legacy` behavior, including preserving answers/scores, disabling normal complete-exam submission/scoring, and reporting `X of Y` only when `Y` is reliable. Revision 4 adds the required historical-count provenance rules. | Existing enum/question fields and evaluator references are listed in Section 2.4. The current attempt-detail path can omit rows hidden by RLS (`src/services/mockAttemptService.ts:118-210`), so the completeness gate is design-only. No schema or runtime validation was performed. |
| **R2-05 — Git evidence** | Added complete before/after staged, unstaged and untracked path lists, comparable staged-diff statistics and a normalized captured-diff SHA-256, plus the exact staged migration 0015 EOF-newline-only patch. No index/worktree cleanup or staging operation was performed. | The full lists and evidence are recorded below. The staged migration 0015 change predates Revision 3 and is preserved exactly; no historical staging transition is inferred. |

### Revision 3 Git evidence

Captured with read-only `git status --short --untracked-files=all`, `git diff --cached --name-status`, `git diff --name-status`, `git ls-files --others --exclude-standard`, `git diff --cached --stat`, `git diff --cached --binary`, and the scoped staged migration diff. The staged-diff digest below is SHA-256 of the PowerShell-captured diff text encoded as UTF-8 after joining output lines with LF and one terminal LF; the same capture procedure was used before and after.

**Before document edit — complete staged path/status list (60):**

```text
A  docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md
A  docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md
A  docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md
A  docs/PHASE_7_0_P70_IR_06_REMEDIATION_REPORT.md
A  docs/PHASE_7_0_P70_IR_07_REMEDIATION_REPORT.md
A  docs/PHASE_7_0_P70_IR_08_INDEPENDENT_REVIEW.md
A  docs/PHASE_7_0_REMEDIATION_REPORT.md
A  docs/PHASE_7_1_GATE_STATUS.md
A  docs/PHASE_7_1_SECURITY_REVIEW_REPORT.md
A  docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md
A  docs/PHASE_7_PRE_IMPLEMENTATION_AUDIT.md
M  src/App.tsx
M  src/components/admin/AdminPlatformNotificationsPanel.tsx
A  src/components/auth/AuthQueryCacheBoundary.tsx
M  src/components/auth/ProtectedRoute.tsx
M  src/components/charts/AccuracyTrendChart.tsx
M  src/components/mocks/MockAnalyticsPanel.tsx
M  src/components/navigation/AppSidebar.tsx
M  src/components/navigation/TopBar.tsx
M  src/config/navigation.ts
M  src/contexts/AuthContext.tsx
M  src/data/demo/studentDemoData.ts
A  src/hooks/useStudentNotifications.ts
A  src/lib/__tests__/authIdentityStore.test.ts
A  src/lib/__tests__/examPaper.test.ts
M  src/lib/__tests__/phase4.test.ts
M  src/lib/__tests__/phase5.test.ts
M  src/lib/__tests__/phase6.test.ts
M  src/lib/__tests__/progress.test.ts
A  src/lib/__tests__/queryUtils.test.ts
A  src/lib/__tests__/studentDashboard.test.ts
A  src/lib/authIdentityStore.ts
A  src/lib/examPaper.ts
M  src/lib/mockAnalytics.ts
M  src/lib/practiceAnalytics.ts
M  src/lib/progress.ts
A  src/lib/pyqAttemptIdentity.ts
A  src/lib/studentDashboard.ts
A  src/lib/supabase/queryUtils.ts
M  src/lib/validation.ts
A  src/pages/__tests__/AdminSyllabusManagementPage.test.tsx
M  src/pages/__tests__/AppRoutes.test.tsx
A  src/pages/__tests__/StudentDashboardPage.test.tsx
M  src/pages/admin/AdminSyllabusManagementPage.tsx
M  src/pages/student/StudentDashboardPage.tsx
M  src/pages/student/StudentPracticeSessionPage.tsx
M  src/pages/student/StudentPyqPracticePage.tsx
M  src/pages/student/StudentSyllabusPage.tsx
M  src/services/__tests__/phase3Services.test.ts
M  src/services/__tests__/phase4Services.test.ts
M  src/services/__tests__/phase5Services.test.ts
M  src/services/__tests__/phase6Services.test.ts
M  src/services/mockAttemptService.ts
M  src/services/notificationService.ts
M  src/services/practiceSessionService.ts
M  src/services/pyqAnalyticsService.ts
M  src/services/pyqAttemptService.ts
M  src/services/pyqService.ts
M  src/types/domain.ts
M  supabase/migrations/0015_phase5_column_privilege_lockdown.sql
```

**Before document edit — complete unstaged and untracked lists:**

```text
Unstaged tracked paths: (none)
Untracked paths:
?? docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md
?? docs/PHASE_7_0_P70_IR_09_REMEDIATION_PLAN.md
```

**Before document edit — staged diff evidence:** `git diff --cached --stat` reported `60 files changed, 27672 insertions(+), 665 deletions(-)`. Normalized captured staged-diff SHA-256: `A94242F4866E32CB2040C97DDAEB42D3742172F0161A324B3B6BCF89D2CFB059`.

The exact pre-existing staged migration 0015 diff was:

```diff
diff --git a/supabase/migrations/0015_phase5_column_privilege_lockdown.sql b/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
index 92f1540..c10c0f0 100644
--- a/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
+++ b/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
@@ -127,4 +127,4 @@ CREATE POLICY "practice_session_questions_own_insert"
[single-space context line in raw Git diff]
 REVOKE ALL ON public.practice_session_questions FROM PUBLIC, anon;
 REVOKE UPDATE, DELETE ON public.practice_session_questions FROM authenticated;
-GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
+GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
\ No newline at end of file
```

The bracketed context-line note above represents the single leading U+0020 shown on the blank context line in Git's raw patch output; it is rendered as text here to avoid introducing trailing whitespace into this report.

**After document edit — complete staged path/status list (60):**

```text
A  docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md
A  docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md
A  docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md
A  docs/PHASE_7_0_P70_IR_06_REMEDIATION_REPORT.md
A  docs/PHASE_7_0_P70_IR_07_REMEDIATION_REPORT.md
A  docs/PHASE_7_0_P70_IR_08_INDEPENDENT_REVIEW.md
A  docs/PHASE_7_0_REMEDIATION_REPORT.md
A  docs/PHASE_7_1_GATE_STATUS.md
A  docs/PHASE_7_1_SECURITY_REVIEW_REPORT.md
A  docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md
A  docs/PHASE_7_PRE_IMPLEMENTATION_AUDIT.md
M  src/App.tsx
M  src/components/admin/AdminPlatformNotificationsPanel.tsx
A  src/components/auth/AuthQueryCacheBoundary.tsx
M  src/components/auth/ProtectedRoute.tsx
M  src/components/charts/AccuracyTrendChart.tsx
M  src/components/mocks/MockAnalyticsPanel.tsx
M  src/components/navigation/AppSidebar.tsx
M  src/components/navigation/TopBar.tsx
M  src/config/navigation.ts
M  src/contexts/AuthContext.tsx
M  src/data/demo/studentDemoData.ts
A  src/hooks/useStudentNotifications.ts
A  src/lib/__tests__/authIdentityStore.test.ts
A  src/lib/__tests__/examPaper.test.ts
M  src/lib/__tests__/phase4.test.ts
M  src/lib/__tests__/phase5.test.ts
M  src/lib/__tests__/phase6.test.ts
M  src/lib/__tests__/progress.test.ts
A  src/lib/__tests__/queryUtils.test.ts
A  src/lib/__tests__/studentDashboard.test.ts
A  src/lib/authIdentityStore.ts
A  src/lib/examPaper.ts
M  src/lib/mockAnalytics.ts
M  src/lib/practiceAnalytics.ts
M  src/lib/progress.ts
A  src/lib/pyqAttemptIdentity.ts
A  src/lib/studentDashboard.ts
A  src/lib/supabase/queryUtils.ts
M  src/lib/validation.ts
A  src/pages/__tests__/AdminSyllabusManagementPage.test.tsx
M  src/pages/__tests__/AppRoutes.test.tsx
A  src/pages/__tests__/StudentDashboardPage.test.tsx
M  src/pages/admin/AdminSyllabusManagementPage.tsx
M  src/pages/student/StudentDashboardPage.tsx
M  src/pages/student/StudentPracticeSessionPage.tsx
M  src/pages/student/StudentPyqPracticePage.tsx
M  src/pages/student/StudentSyllabusPage.tsx
M  src/services/__tests__/phase3Services.test.ts
M  src/services/__tests__/phase4Services.test.ts
M  src/services/__tests__/phase5Services.test.ts
M  src/services/__tests__/phase6Services.test.ts
M  src/services/mockAttemptService.ts
M  src/services/notificationService.ts
M  src/services/practiceSessionService.ts
M  src/services/pyqAnalyticsService.ts
M  src/services/pyqAttemptService.ts
M  src/services/pyqService.ts
M  src/types/domain.ts
M  supabase/migrations/0015_phase5_column_privilege_lockdown.sql
```

**After document edit — complete unstaged and untracked lists:**

```text
Unstaged tracked paths: (none)
Untracked paths:
?? docs/PHASE_7_0_P70_IR_09_INDEPENDENT_REVIEW.md
?? docs/PHASE_7_0_P70_IR_09_REMEDIATION_PLAN.md
```

**After document edit — staged diff evidence:** `git diff --cached --stat` again reported `60 files changed, 27672 insertions(+), 665 deletions(-)`. Normalized captured staged-diff SHA-256: `A94242F4866E32CB2040C97DDAEB42D3742172F0161A324B3B6BCF89D2CFB059` (identical to the pre-edit digest). The staged migration 0015 patch above was identical after the edit. The Revision 3 edit changed only this untracked plan document; no staged or tracked unstaged path changed.

No application source, tests, migration files, SQL/database state, or Supabase state was changed by Revision 3. No SQL was executed and no live database/Supabase state was queried. No tests, type checks, lint, or build were run. Migration 0019 is absent. The only migration with a status entry is the preserved pre-existing staged EOF-newline-only change to migration 0015; this revision did not modify it or any other migration.

## 11. Revision 4 — expected-question-count correction

Revision 4 resolves the expected-question-count finding without authorizing implementation:

- **New attempts:** Persist immutable `expected_question_count = N`, derived only after locking and validating the complete unique question-link set. Commit the count with the attempt, safe/private snapshots, and answer rows; require every corresponding row count to equal `N` before commit.
- **Legacy attempts:** Establish a count only from reliable attempt-time evidence. Verified attempt metadata/manifests may qualify; surviving `test_answers` may qualify only when their historical one-per-selected-question semantics and absence of later deletion/cascade loss are independently established. Current mock links, `pattern_snapshot` without proven exact-set semantics, aggregates, and available snapshot counts are not historical proof.
- **Unknown baseline:** Leave the expected count unknown and mark the attempt `incomplete_legacy` (or equivalent). Snapshot completeness cannot be inferred from snapshots alone. Do not present an unknown-baseline attempt as a complete historical exam; report `X of Y` only when `Y` is reliable.
- **Preservation:** Preserve existing answers and scores. Do not fabricate answers or snapshots, and do not regrade legacy attempts.

### Revision 4 verification evidence

Before editing, full `git status --short --untracked-files=all` showed 60 staged paths, no unstaged tracked paths, and the same two untracked documentation files listed in Section 10. After editing, the complete status path set was recaptured and matched the before set: the same 60 staged paths, no unstaged tracked paths, and those same two untracked paths. The plan was already untracked before this edit, so the content change does not add a new status path. No stage/index operation was used.

`git diff --cached --stat` was unchanged at 60 files, 27,672 insertions, and 665 deletions; the normalized staged-diff SHA-256 remained `A94242F4866E32CB2040C97DDAEB42D3742172F0161A324B3B6BCF89D2CFB059`. `git diff --stat` and `git diff --name-status` remained empty. The staged migration 0015 EOF-newline-only patch remains unchanged as reproduced in Section 10. `git diff --check` and the document trailing-whitespace check passed.

Only this plan document was edited. No application source, tests, migrations, SQL, configuration, database state, or Supabase state was changed; no SQL was executed. Migrations `0001`–`0018` were not edited by Revision 4; the pre-existing staged newline-only difference in migration 0015 remains preserved. Migration 0019 was not created.

## 12. Revision 5 — explicit zero-count semantics

Revision 5 resolves the final independent-review finding; it remains documentation-only:

- **New attempt constraint and RPC:** `expected_question_count` for a new attempt must be at least one. After locking and validating the full question-link set, the start RPC explicitly rejects `N = 0` before inserting `test_attempts`. A database CHECK/guard rejects a `locked_start_link_set` record with a zero count and reserves zero only for an audited, evidence-backed legacy-invalid state. A rejected zero-question start leaves no attempt, answer, safe snapshot, or private-key snapshot rows.
- **Legacy distinction:** A reliably proven historical zero is stored as count `0` with `verified_legacy_zero` provenance and `invalid_legacy_zero` completeness/validity state; it is not a valid complete exam. A count that cannot be established remains null with `unknown` provenance and `incomplete_legacy`. Empty surviving answer rows or snapshots alone do not prove zero or completeness.
- **Student behavior and preservation:** Verified-zero records render as read-only invalid history, not in the simulator or as a complete result. Unknown-count attempts are explicitly marked incomplete. Preserve all existing answers and scores; do not fabricate rows or regrade.
- **PostgreSQL integration tests:** Section 6 now explicitly requires real isolated PostgreSQL tests for a valid positive count, zero eligible new questions, a reliably evidenced legacy zero, an unknown legacy count, and atomic rollback with preservation of pre-existing answers/scores. These are proposed tests; none were run for this documentation revision.

### Revision 5 verification evidence

Before editing, Git status contained the 60 staged paths, no unstaged tracked paths, and the same two untracked documentation files listed in Section 10. After editing, the full path set was recaptured and compared with the pre-edit set; all staged, unstaged, and untracked paths matched. The target plan was already untracked. The staged diff remained 60 files, 27,672 insertions, and 665 deletions, with normalized staged-diff SHA-256 `A94242F4866E32CB2040C97DDAEB42D3742172F0161A324B3B6BCF89D2CFB059`; no tracked unstaged diff appeared. The existing staged migration 0015 EOF-newline-only patch remains unchanged.

`git diff --check` and the document trailing-whitespace check passed. Only this plan document was edited. No application source, test files, migrations, SQL, configuration, database state, or Supabase state was changed; no SQL was executed. Migrations `0001`–`0018` remain unedited by this revision, and migration 0019 was not created.
