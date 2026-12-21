# P70-IR-09 Blocker Resolution & Pre-Implementation Design

**Mode:** Read-only design
**Implementation:** Not authorized
**Migrations 0001–0018:** Immutable
**Migration 0019:** Not authorized; no migration is created by this plan
**Inputs:** `docs/PHASE_7_0_P70_IR_09_REMEDIATION_PLAN.md` Revision 5 and `docs/PHASE_7_0_P70_IR_09_IMPLEMENTATION_READINESS_AUDIT.md`

## 1. Executive conclusion

Revision 5 remains the approved target design. This document resolves its readiness blockers into evidence requirements, future database/application work, tests, dependencies, and owner decisions. It does not authorize implementation.

**The project is not yet ready for implementation approval.** The local source identifies known write paths and concrete changes, but deployed schema/migration state is unverified, external writers are not inventoried, the numerical-tolerance privacy boundary needs product approval, and no reproducible PostgreSQL integration harness exists in this repository. Implementation approval should wait until the critical dependencies in Section 9 are met.

No Supabase connection or database query was made. No SQL was executed. Evidence below is local source and migration text only; it is not evidence that the deployed database matches the repository.

## 2. Evidence conventions and current boundary

- **Verified in repository source:** present in checked-out application files.
- **Verified in migration SQL:** present in local migrations 0001–0018 only.
- **Not verified:** deployed definitions/data, external or operator writers, and runtime behavior.
- **Proposed:** future work after explicit authorization.

Read-only inspection confirmed these relevant local paths:

- Question and mock writers: `src/services/questionBankService.ts`, `src/services/pyqService.ts`, `src/services/mockTestService.ts`, and their admin callers.
- Database functions, grants, RLS, and FKs: migrations 0004, 0005, 0006, 0010–0018.
- Current SQL/RLS smoke test: `supabase/tests/rls_verification.sql`.
- Supabase local settings file: `supabase/config.jsonc` declares PostgreSQL major version 17 and seed path `./seed.sql`; no `supabase/config.toml` or `supabase/seed.sql` was found. This is local configuration evidence only, not deployed-version evidence.

## 3. Blocker 1 — Numerical-tolerance privacy

### Evidence and exact problem

The approved plan says the attempt’s authoritative numerical tolerance belongs in the private key snapshot, but current exposure is broader than that snapshot:

| Exposure or grading path | Local evidence |
|---|---|
| Authenticated column privilege | `supabase/migrations/0015_phase5_column_privilege_lockdown.sql:8-42` grants `SELECT` on `questions.numerical_tolerance` to `authenticated`. PostgreSQL column privileges apply to the role, not just to students; an admin also uses the `authenticated` role. |
| PYQ/student question projections | `src/services/pyqService.ts:33-35,122-126,167-180` puts the field in the shared safe projection used for student and admin reads. |
| Practice question projections | `src/services/practiceSessionService.ts:68-82,202-207` selects it for question pools/session details; `src/pages/student/StudentPracticeSessionPage.tsx:903` passes it to the question card. |
| Mock attempt detail projection | `src/services/mockAttemptService.ts:67-69,161-166` selects it for simulator detail. |
| Visible student UX | `src/components/practice/PracticeQuestionCard.tsx:423-429` displays “Tolerance ±…” for numerical questions. |
| Answer-key payloads | `question_answer_keys.structured_answer` can contain `tolerance` (`src/pages/admin/AdminQuestionBankPage.tsx:239`; `src/lib/pyqImport.ts:209-212,250-253`; `supabase/migrations/0014_phase5_hardening.sql:733,767-775`). Gated `SECURITY DEFINER` functions return the full `structured_answer`: PYQ submit/solution (`0011_phase4_rls_storage_rpc.sql:55-202`), practice review (`0013_phase5_rls_and_practice_rpcs.sql:330-373`), and mock review (`0017_phase6_rls_and_mock_rpcs.sql:772-833`). A hidden key table alone therefore does not keep tolerance private after review release. |
| Existing grading semantics | Mock grading uses the maximum of the question-column tolerance and a valid key-JSON tolerance (`0018_phase6_audit_remediation.sql:319-350`). Practice grading similarly combines both (`0013:197-225`; legacy implementation in `0014:382-442`). PYQ grading uses the key-JSON tolerance (`0011:101-105`). These are different existing precedence rules and must not be silently changed. |
| Admin authoring | `AdminQuestionBankPage.tsx:239,267,414,1076` reads/writes tolerance as question form data. PYQ authoring stores numerical value/tolerance in structured answer data. Admin question/key reads are in `questionBankService.ts:60-78` and `pyqService.ts:167-180`; the key table is admin-only under RLS (`0011:37-42`). |

### Proposed resolution

Treat tolerance as private grading configuration across mock, practice, and PYQ responses unless the owner explicitly approves a student-visible academic explanation.

1. **Keep the legacy database column during the compatibility phase.** Do not remove or rewrite `questions.numerical_tolerance` in migrations 0001–0018. Definer graders may continue reading it internally while preserving their existing mode-specific precedence.
2. **Use a future forward migration to revoke effective student access.** A column-level `REVOKE` alone is not sufficient: table-level `SELECT`, a grant to `PUBLIC`, or a privilege inherited through role membership may still allow the read. Apply the inventory and grant transition below; do not assume deployed ACLs match migration 0015. Do not edit migration 0015 or disturb its pre-existing staged/worktree state.
3. **Remove tolerance from all student-facing projections and public types.** Update the shared question column lists in `pyqService.ts` and `practiceSessionService.ts`, the mock projection/type in `mockAttemptService.ts`, and any related student-facing mappings. Remove the tolerance label from `PracticeQuestionCard`; this changes disclosure only, not grading.
4. **Preserve admin authoring.** Route question-bundle reads/writes through the planned admin-authorized bundle RPC, or read the value only from the admin-RLS-protected key relation. The RPC must check `public.is_admin()` server-side and return tolerance only to an admin; an `authenticated` role check alone is not sufficient. Admin edits must continue storing a validated value and its compatible legacy representation within the question-bundle transaction.
5. **Keep grading server-side and pin new mock attempts.** At attempt start, the definer RPC resolves the current mock rule exactly as implemented today (max of valid source-column/key-JSON tolerance), then stores the resolved finite, nonnegative value in the private answer-key snapshot. New mock grading reads only that pinned value and the pinned grading-rules version. It must not fall back to the mutable question column.
6. **Redact nested tolerance from released answer JSON.** The PYQ submit/solution, practice review, and mock review RPCs must return the answer structure needed for review with the tolerance member removed. The private grader can still use the full key internally. This prevents a student from retrieving tolerance after an answer-release gate opens.
7. Preserve historical score values. Do not regrade existing attempts as a consequence of hiding the column or changing response projections. Existing mock attempts without a provable key remain under Revision 5’s `legacy_unverified`/`unresolved` policy.

### Effective privileges: inventory and exact future transition

The deployed privilege state must be measured before designing or applying a forward migration. Local migration 0015 is evidence of intended local grants only; it is not proof of deployed ACLs.

1. **Inventory both ACLs and effective access.** For `PUBLIC`, `anon`, `authenticated`, `service_role`, the question-table owner, the admin-RPC owner, and every role in their membership/inheritance chains, capture:
   - schema `USAGE`;
   - table-level `SELECT` on `public.questions`;
   - column-level `SELECT` for `numerical_tolerance` and each approved safe column;
   - direct ACL grantors/grantees and grant options from table and column ACLs;
   - role membership/inheritance edges and attributes that affect effective privileges;
   - RLS enable/force state and policies, separately from SQL privileges.
2. **Check table and column rights separately.** Use catalog ACL expansion (including `PUBLIC`) and membership-chain review, plus PostgreSQL effective checks such as `has_table_privilege(role, 'public.questions', 'SELECT')` and `has_column_privilege(role, 'public.questions', 'numerical_tolerance', 'SELECT')` for each concrete login role. A false column-only check does not establish safety if the table-level check is true. Record expected rights for `service_role` separately; it must not be an inherited privilege source for client-facing roles.
3. **Apply one atomic, explicit forward-migration transition after review.** In a transaction, revoke table-wide `SELECT` on `public.questions` from `PUBLIC`, `anon`, and `authenticated`, and revoke the tolerance-column grant from those roles and every intermediate grantor/group role found to supply effective client access. Remove or replace any inherited membership that still supplies table-wide access; do not merely revoke from `authenticated` while leaving the source-role grant in place. If a shared group role is needed for unrelated access, split the privilege into a dedicated least-privilege role before proceeding.
4. **Re-grant only the allowlist.** Grant `authenticated` column-level `SELECT` on exactly the safe columns already approved by migration 0015, excluding `numerical_tolerance`; do not re-grant table-level `SELECT`. Grant no question-column access to `anon` unless a separately approved product contract requires specific public columns. Preserve `service_role` access only to the extent verified as operationally required, and ensure it is not a parent/inherited member of `anon` or `authenticated`. Preserve all unrelated grants and RLS policies.
5. **Keep admin authoring behind the secure RPC.** The admin question-bundle RPC executes with a reviewed, controlled `SECURITY DEFINER` owner that can read/write the private value. It must pin `search_path`, check `public.is_admin()` inside the function, return tolerance only after that check, and have a narrow execute grant. Admin access must not be restored by granting authenticated users direct table/column `SELECT`.
6. **Verify effective results before rollout.** Re-run the same ACL, membership, table-level, column-level, and effective-role checks against the migrated schema and exercise the real roles through SQL/API paths. If any effective broad grant remains, stop; do not consider column revocation complete.

### Future database and application changes

- Future migration(s), number not assigned: inventory and correct effective table/column privileges as specified above; add or replace admin-only question-bundle read/write functions; update gated review RPC projections to redact `tolerance`; preserve current definer grader reads; and ensure search path, owner, execute privileges, and `is_admin()` checks are correct.
- Application: remove tolerance from student query projections/types and all visible student copy; use the admin bundle path for form hydration and save; leave the grading UI input operational for admins.
- Do not narrow any other column grants or alter migration 0015 as part of this correction.

### Regression tests, dependencies, and acceptance

**Tests:** in a disposable database with actual `anon`, `authenticated`, `service_role`, admin, and non-admin identities, assert effective `has_table_privilege` and `has_column_privilege` results as well as direct ACL and inherited-membership inventory. Authenticated must have no table-wide SELECT and no effective tolerance-column SELECT, but must retain SELECT on each approved safe column; anon has no unapproved access; PUBLIC has no broad question-table grant; service-role rights are explicit and not inherited by client roles. Exercise `SET ROLE`/API queries for actual roles: safe projections succeed, direct tolerance SELECT fails, and `SELECT *` cannot accidentally bypass the intended boundary. A non-admin cannot invoke the admin bundle RPC; admin can load/edit tolerance through the secure RPC only. A student cannot recover it from PYQ/practice/mock review JSON. Numerical answers grade identically at below/at/above tolerance boundaries under each existing precedence rule; new mock attempts continue grading from the pinned private value after a source edit; UI no longer renders a tolerance value.

**Dependencies/order:** owner confirms disclosure policy → deployed grants/functions are inventoried → bundle/read/review RPC design → forward migration and app projections → PostgreSQL privilege and grading tests.

**Acceptance:** no student-facing table projection, component, RPC response, or snapshot contains tolerance; authorized graders retain the intended versioned comparison; admin question authoring remains usable; no migration 0001–0018 is edited as part of this design, and their pre-existing Git state is preserved.

**Unknown / owner decision:** Is there an explicit academic requirement to show a tolerance to students? Recommended default is private. Confirm whether this policy applies to all practice/PYQ/mock surfaces, not only mock snapshots.

## 4. Blocker 2 — Deployed database evidence

### Evidence and exact problem

The repository contains local migration files 0001–0018, and local `supabase/config.jsonc` sets `db.major_version` to 17. There is no verified remote migration ledger, schema dump, policy/grant inventory, database version, or data inventory. The config file’s version is not proof of the deployed version. `docs/SUPABASE_SETUP.md:62` describes a local `supabase test db` workflow, but no such test was run.

No Supabase connection or query may be attempted without explicit authorization. A local migration directory cannot establish that all migrations were applied, that there is no drift, or that deployment-only functions and grants do not exist.

### Proposed read-only evidence package (only after separate authorization)

Use an explicitly approved read-only identity and a documented connection window. Do not use the service-role key for inspection. Do not invoke application RPCs or any function that can mutate data. Record timestamp, project/database identity in redacted form, collector identity, and output hashes.

| Evidence artifact | Exact information to collect read-only | Comparison / drift question |
|---|---|---|
| Applied migration ledger | Version/name entries from the deployed Supabase migration history relation; record pending local migrations and deployment order. | Are local 0001–0018 present in order? Are there deployed-only or missing versions? Do not assume the ledger proves the live schema was never manually changed. |
| Server/runtime metadata | PostgreSQL server major/minor, installed extensions and versions, role/session transaction-isolation defaults relevant to the functions. | Does local test PostgreSQL match the deployed major? Are extension/function semantics compatible? |
| Table/column schema | For each relevant table, columns, types, nullability, defaults, generated/identity definitions, ownership, comments, and partitioning if any. Include questions, options, answer keys, PYQ metadata/attempts, mock tests/sections/links, attempts/answers, practice history, bookmarks, revision schedules, import jobs/errors, profiles, and papers. | Do deployed shapes match local migrations and generated types? Are untracked columns/tables present? |
| Constraints and indexes | Primary/unique/check/exclusion constraints, FK targets and `ON DELETE` actions, deferrability/validation state, and index definitions/predicates. | Are expected uniqueness and deletion protections present? Did manual changes alter cascades or attempt-count assumptions? |
| RLS | `relrowsecurity`/`relforcerowsecurity` state and each policy’s table, command, roles, `USING`, and `WITH CHECK`. | Are question/option/key/mock/attempt policies identical to the intended local definitions? Are policies missing, broader, or deployed-only? |
| Grants/ownership | Table-, column-, sequence-, schema-, and function-level privileges for `PUBLIC`, `anon`, `authenticated`, `service_role`, and actual owners; include role membership/inheritance relevant to effective privilege. | Is `numerical_tolerance` exposed? Are direct DML or function execute grants broader than local text? Is the SECURITY DEFINER owner appropriate? |
| Functions/procedures | Signature, return type, language, body/definition, owner, `SECURITY DEFINER`, configured `search_path`, volatility, and execute ACL for every question/mock/attempt/import/PYQ function. | Does deployed start/submit/review/import/clone behavior match migrations 0011, 0014, 0017, 0018? Are undeclared writers present? |
| Triggers | Trigger table/event/timing, enabled state, referenced function, function body/owner, and relevant constraint triggers. | Are local update-time, AI-publish, mock-immutability, or any extra guards installed/enabled? Do triggers create an unlisted writer or lock order? |
| Read-only data reconciliation | Counts and grouped statuses for published mocks with empty/ineligible links; attempt status counts; answer/snapshot/key coverage once future tables exist; dependency counts for questions/papers/mocks; legacy expected-count evidence availability. Return only reviewed aggregates or appropriately protected identifiers, never question/answer-key content in the general audit report. | Which rows need admin disposition? Can historical counts/keys be proven, or must records be classified unknown/unresolved? |
| Schema snapshot | A read-only schema-only dump or catalog export for the relevant schemas, plus hashes and a reviewed object-by-object diff against the migration-derived local baseline. | Does object-level deployed state match the migration history? Any diff requires a drift decision before migration design. |

The comparison must distinguish “migration recorded as applied” from “deployed object matches migration.” Where drift exists, do not auto-generate or apply a corrective migration; write a reviewed drift disposition and obtain approval first.

### Future database/application changes, tests, and acceptance

No database or application change is specified until the evidence package is reviewed. If deployed definitions differ, first update the design decision record, identify whether data repair is needed, and obtain owner approval for a compatible forward migration. Do not edit 0001–0018 and do not create 0019 under this authorization.

**Tests:** replay the approved migration chain in a disposable local database; compare schema artifacts; separately test any authorized forward migration against both a clean migrated database and a restored, sanitized schema/data fixture. No production write or live test is part of evidence collection.

**Dependencies/order:** owner authorizes read-only access → collect/redact evidence → compare to local files → adjudicate drift → approve exact forward changes → run local PostgreSQL integration tests.

**Acceptance:** migration ledger, schema, ACL/RLS, functions, triggers, and dependency inventory are independently reviewed and no unexplained drift remains. This blocker remains open until then.

**Unknowns:** deployed PostgreSQL major/version, exact deployed migrations, manual changes, production function definitions, actual data counts, and legacy evidence availability.

## 5. Blocker 3 — Complete question-write inventory and lock adoption

### Verified repository inventory and problem

| Writer class | Current source / migration evidence | Gap to close |
|---|---|---|
| Question-bank create/edit/duplicate/status/delete | `src/services/questionBankService.ts:136-220,224-299,302-333,342-365`; admin callers in `src/pages/admin/AdminQuestionBankPage.tsx:279-355`. | Direct client DML; create/edit is multiple requests; no parent lock or bundle transaction. |
| Bank bulk import | `src/services/questionBankService.ts:368-410`; `bulk_import_bank_questions` in `0014_phase5_hardening.sql:663-820`. | One RPC transaction for each request, but no explicit lock protocol/inventory of alternate import routes; server duplicate or update behavior must be verified. |
| PYQ create/edit/status/delete | `src/services/pyqService.ts:246-414`; `AdminPyqManagementPage.tsx:224-296`. | Multiple direct requests for question, option, key, and PYQ metadata; no parent lock. |
| PYQ bulk import | `src/services/pyqService.ts:416-454`, `src/lib/pyqImport.ts:270-316`, `AdminPyqManagementPage.tsx:300-337`. | Per-item create requests with per-item catches; partial writes within an item are possible; no server idempotency receipt. |
| Mock metadata/publication/delete | `src/services/mockTestService.ts:106-207`; admin caller `src/pages/admin/AdminMockBuilderPage.tsx:274-280,361-389`. | Direct mock DML; publication check is UI-only and checks non-empty links, not locked current question eligibility. |
| Mock section/link save | `src/services/mockTestService.ts:235-301`; caller `AdminMockBuilderPage.tsx:332-338`. | Separate delete/insert requests; no atomic replacement or mock lock. |
| Mock cloning | `clone_mock_test`, `0017_phase6_rls_and_mock_rpcs.sql:835-925`. | One RPC transaction, but source mock/links are not locked as a stable read set. |
| Attempt RPCs | `start_mock_attempt`, `save_mock_answer`, `submit_mock_attempt`, `get_mock_attempt_review` in `0017:515-834` and `0018:69-617`; client wrappers in `src/services/mockAttemptService.ts:72-303`. | Not question-content writers, but start/submit/review read live links/content/keys; must move to pinned snapshots and appear in the read/write inventory. |
| PYQ grading/review | `submit_pyq_attempt` and `get_pyq_solution`, `0011_phase4_rls_storage_rpc.sql:55-202`; practice review in `0013:330-373`. | Definer routines read current question/key state and return full structured answer. Add parent read locks for consistent grading where needed and redact tolerance. Historical PYQ key drift needs a separate scope decision. |
| Triggers/migration writes | `updated_at` triggers in `0004:175-184`, `0010:102-105`; AI-publish check `0014:87-101`; legacy key backfill/scrub `0014:46-81`; mock-immutability functions/triggers `0016:113-200`. | No question/option/key parent-lock enforcement or deletion guard. Mock immutability trigger is not a serialization protocol. Migrations are one-time writers, but operational replay/repair paths still need classification. |
| Direct privileges | `0015:8-96` grants authenticated question/option/PYQ DML; `0017:50-52` grants authenticated mock/section/link DML. RLS further limits normal writes to admins (`0006:207-280`). | DML grants must remain until all applicable paths are routed and tested. RLS does not impose the row-lock order. |
| Operational/external writers | No `supabase/functions` directory or question-specific SQL in the checked-in RLS test was found. Repository search cannot inspect Supabase Dashboard SQL, deployed edge functions, service-role jobs, external import tools, manual operator scripts, or deployment automation. | This remains unverified. Inventory actual deployment and operations with the evidence package in Section 4 before privilege changes. |

### Required inventory artifact and adopted protocol

Before any direct DML privilege is narrowed, maintain a reviewed writer register with one row per entry point and these fields: file/function or operational owner; execution role; tables/columns changed; create/update/delete/import/bulk semantics; transaction boundary; parent lock mode/order; duplicate/idempotency behavior; indirect triggers/cascades; test evidence; disposition. “No writer found in this checkout” is not a completed inventory for external systems.

Every applicable writer must adopt the approved boundary:

1. **Question bundle create/edit/status:** one RPC transaction; lock the parent `questions` row `FOR NO KEY UPDATE` before changing options, keys, or PYQ metadata. Creation inserts the parent and all children in one transaction. For multi-question work, acquire question locks in ascending UUID order.
2. **Option/key/PYQ child mutation:** no direct child DML path that can bypass the parent lock. Bundle updates write question, options, key, and linked PYQ metadata atomically. Status changes lock only the question; they do not subsequently acquire a mock lock.
3. **Question deletion:** admin-only preview and cleanup transaction with a parent question lock, dependency recheck, and no protected attempt/history references. Do not acquire mock locks after the question lock.
4. **Mock publish/structure save:** lock `mock_tests` `FOR NO KEY UPDATE` first; perform attempt immutability and eligibility checks; lock question rows `FOR SHARE` in ascending ID order; atomically update sections and links. Publication verifies a non-empty set and every linked question’s current published state.
5. **Mock clone:** take a stable source-mock lock before reading its sections/links; lock referenced questions in the defined order if required for the copy’s content contract; create the new draft and its structure atomically.
6. **Start:** mock `FOR NO KEY UPDATE` → existing caller attempt `FOR UPDATE` → link rows `FOR SHARE` ordered by `(question_id,id)` → question rows `FOR SHARE` ordered by question ID. Revalidate status and the complete unique set after locks; persist a positive expected count and snapshots in the same transaction.
7. **PYQ grading:** lock the question `FOR SHARE` before reading its current key/content if grading remains live-row based. This prevents mixed data during an edit; it does not by itself preserve the original key for future review after later edits.
8. **Triggers:** triggers may enforce integrity/policy but must not acquire a parent lock after a child row has already been locked if that reverses the order and can deadlock with start. Prefer all DML through functions that lock the parent first; retain triggers as defense-in-depth and verify their lock behavior.

Do not treat current function-level `FOR UPDATE` locks on attempt rows as evidence that question/mocks are serialized. Do not narrow direct DML until every repository and external writer is converted or proven unable to mutate the protected bundle.

### Future changes, tests, dependencies, acceptance, unknowns

**Future DB changes:** transactional question-bundle, PYQ-import, mock-structure, publish, clone, start, and deletion functions; parent-lock discipline; server-side eligibility; protected FK/constraint changes; only later, privilege changes after a passing writer gate. Keep migration files 0001–0018 out of implementation and use only separately approved forward migration(s).

**Future application changes:** replace direct mutations in the listed services with RPCs; keep current errors visible; update admin status/publish flows; include imports and clone paths; ensure each caller handles conflicts/validation without success-shaped fallback.

**Tests:** invoke each distinct path against real PostgreSQL; assert parent lock acquisition before child write, one transaction for each bundle, sorted multi-question lock order, no partial row bundle, eligibility races resolve to one full pre/post state, and no direct path remains callable after the approved privilege phase.

**Dependencies/order:** deployed/external inventory → final lock/transaction register → local PostgreSQL harness → RPC replacements and tests → review complete evidence → approve privilege narrowing.

**Acceptance:** 100% of in-scope writer register rows have a tested protocol or documented non-applicability; no unverified direct writer remains; direct grants have not been narrowed early.

**Unknowns:** external scripts/jobs, deployed edge functions/SQL, deployment role membership, hidden operational write paths, and complete deployed triggers/functions.

## 6. Blocker 4 — PYQ bulk-import compatibility

### Existing behavior and exact problem

**Verified in source:**

- `parseAndValidatePyqBulk` marks each input row `valid`, `invalid`, or `duplicate`; duplicates use `exam_year` plus normalized stem and detect existing/in-batch entries (`src/lib/pyqImport.ts:270-316`).
- `AdminPyqManagementPage.tsx:300-337` sends only valid parsed rows. On success it clears the preview and reports imported-as-draft and failed counts; it surfaces row errors joined for the admin.
- `bulkCommitPyqImport` iterates rows sequentially, calls `createPyqRecord`, catches each error, and continues (`src/services/pyqService.ts:416-454`).
- `createPyqRecord` performs separate inserts for question, options, PYQ metadata, and key (`pyqService.ts:246-333`). A later insert failure can leave earlier rows for that same item committed.
- The bulk caller passes parsed items without `PyqImportPreviewRow.rowNumber`, and its error uses the index in the filtered valid-item array. After invalid/duplicate rows are removed, the displayed row number can differ from the original CSV/JSON row number.
- There is no server-side PYQ batch receipt or unique source identity in local schema. `previous_year_questions.question_id` is unique, but it does not prevent duplicate source questions. `question_import_jobs`/`question_import_errors` (`0012:104-125`) are used by the bank importer and do not currently provide a PYQ batch idempotency contract.

### Proposed compatibility contract

Keep the useful existing user experience: valid rows import as Draft; invalid/duplicate preview rows remain excluded and visibly explained; one row’s expected data error does not silently discard other valid rows; the result shows imported, duplicate, and failed counts plus original source row numbers.

Implement a single admin-authorized `bulk_import_pyqs` RPC with an actor-scoped, transactionally serialized idempotency contract:

1. The client generates and persists one UUID `batch_id` before the first request and reuses it for every retry. The server derives `actor_id` from `auth.uid()`; it does not trust a caller-supplied actor. Each input row carries its original `source_row_number`.
2. The database receipt has non-null `actor_id`, `batch_id`, and server-computed `payload_hash`, plus terminal outcome/status fields. Enforce the exact uniqueness scope with a database constraint `UNIQUE (actor_id, batch_id)`. Per-row result records have a unique key on `(receipt_id, source_row_number)` and retain outcome, stable error code/message, and imported question ID where applicable. Do not rely on a client-only cache or process-local mutex.
3. Before any row validation that can write question data, the RPC authenticates/authorizes the admin, canonicalizes the full immutable request (target paper and other scope IDs, format, ordered source row numbers, and all parsed row values), and computes a SHA-256 payload hash server-side. The client-provided hash, if any, is ignored. The hash algorithm/canonicalization is versioned and deterministic; verify the deployed PostgreSQL digest capability before selecting its implementation.
4. Claim and process the receipt in one database transaction. Attempt to insert `(actor_id, batch_id, payload_hash, processing)` under the unique constraint. Then lock the receipt row `FOR UPDATE` and determine whether this transaction inserted it or encountered an existing claim. If a concurrent transaction owns the same key, the unique-index conflict serializes/waits for its commit or rollback before the second request proceeds. Do not commit a standalone `processing` claim: receipt claim, per-row outcomes, imported question bundles, and final `completed`/`partial` status commit or roll back together.
5. For an existing receipt, compare the server-computed hash before doing any row work. Same actor + same batch ID + same hash returns the exact persisted outcome, including original imported question IDs and row results, without inserting anything. Same actor + same batch ID + different hash is rejected explicitly and performs no writes. The same UUID under a different actor is a distinct receipt by design; row-level content deduplication still applies.
6. Only the transaction that successfully claims a new receipt processes rows. It revalidates actor/admin, target paper, row shape/type, and content; client preview is usability validation, not integrity enforcement. Preserve current duplicate semantics initially: `(exam_year, lower(trim(stem)))`, including in-batch duplicate detection. Recheck under transaction-scoped identity locks acquired in deterministic key order across all manual PYQ create/update/import paths, so identical content submitted with different batch IDs cannot race into duplicate imports. The current schema has no verified natural-key constraint; do not silently invent a different business key.
7. Preserve per-row partial success: create each successful question, options, PYQ metadata, and key atomically as Draft. An expected row validation/duplicate error rolls back only that row’s savepoint/subtransaction and records its outcome; continue with other rows. A systemic/unexpected error aborts the outer transaction, rolling back the receipt claim, all imports, and all row outcomes. Do not catch a systemic error and return a success-shaped partial result.
8. A lost response after commit is retried with the same actor/batch ID and returns the persisted original result. A disconnect or transaction failure before commit leaves no receipt or imported rows; retrying the same ID can claim and process it. Concurrent same-key/same-payload requests serialize at the unique constraint; one creates the receipt/imports and the other returns that receipt after commit. Retain the receipt at least through the approved retry/idempotency period; cleanup must not reopen an active key.
9. Return existing compatible fields (`importedCount`, `failedCount`, `errors`) and add `duplicateCount`, `batchId`, and row-level outcomes. Preserve the current imported-as-Draft experience while reporting original row numbers and server-detected duplicates/failures. Persist safe, structured errors rather than raw database internals.

Use dedicated PYQ batch/row receipt relations unless review confirms the existing bank-import history tables can support actor-scoped uniqueness, payload hashes, successful-row replay, RLS, and retention without changing their semantics. This is a future schema specification only; no migration or SQL is created here.

### Regression tests, dependencies, acceptance, unknowns

**Tests:** preserve parse preview behavior; invalid/duplicate rows are not sent as imports; one valid row failure does not roll back other expected-valid rows; failure at question/options/PYQ/key stage leaves no partial row bundle; assert the database unique constraint rejects a duplicate `(actor_id, batch_id)` receipt; same actor/ID/hash replay returns byte-for-byte equivalent persisted result and the same imported IDs; same actor/ID with a different payload is rejected without writes; different actors may use the same batch UUID without sharing results; two simultaneous requests using the same actor/ID/hash serialize so only one import set exists and both callers receive the same receipt; two simultaneous identical-content imports with different batch IDs yield one imported row and one persisted duplicate outcome through the PYQ identity lock; injected failure after receipt claim and after row writes rolls the entire transaction back, and retry with the same ID succeeds; a lost response after commit replays the original outcome; imported status remains draft; original source row numbers survive skipped preview rows; same-batch and pre-existing duplicate outcomes are deterministic.

**Dependencies/order:** approve duplicate-identity semantics → classify existing duplicate data read-only → choose receipt schema → include all manual PYQ create/edit routes in the same identity/lock protocol → implement RPC/UI contract → run real PostgreSQL tests.

**Acceptance:** existing intentional partial-success UX remains; each item bundle is atomic; the entire batch is safely replayable; duplicate detection is authoritative under concurrency; error count/details identify original rows accurately.

**Unknown / owner decisions:** Is current `(exam_year, normalized stem)` identity the lasting business rule, or should exam cycle/paper code/shift be included? Should post-import output expose a duplicate count separately? Approve a batch receipt retention period.

## 7. Blocker 5 — Historical data protection

### Verified local FK/cascade map

All facts below are from local migration SQL, not the deployed constraint inventory.

| Parent / referenced row | Dependent rows and local behavior | Required disposition |
|---|---|---|
| `papers` | `questions.paper_id` cascades from paper (`0004_content_and_assessments.sql:62-80`). | Change to `RESTRICT`/`NO ACTION` for normal deletion so paper removal cannot erase questions or their downstream history. |
| `questions` | `question_options` and `mock_test_questions` cascade (`0004:82-94,124-132`); `test_answers.question_id` cascades (`0004:153-162`); `previous_year_questions` cascades (`0004:96-106`); `question_answer_keys` cascades (`0010_phase4_materials_youtube_pyq.sql:91-100`); PYQ attempts/bookmarks cascade (`0010:109-128`); practice questions/answers/bookmarks cascade (`0012_phase5_question_bank_practice_engine.sql:53-88`); revision schedules cascade (`0005_student_progress_notifications_audit.sql:63-72`). | Archive/unpublish by default. Replace history-bearing FKs with `RESTRICT`/`NO ACTION`; keep cascade only for subordinate option/key data after the parent delete guard proves there is no protected history. |
| `mock_tests` | `mock_test_sections` and `mock_test_questions` cascade from mock (`0004:124-132`; `0016_phase6_mock_exam_system.sql:42-57`). `test_attempts.mock_test_id` cascades from mock (`0004:134-151`). `mock_tests.exam_cycle_id` also cascades from exam cycle (`0004:108-122`). | Preserve mock/attempt history with `RESTRICT`/`NO ACTION` on the attempt-to-mock relation and a tested policy for parent exam-cycle deletion. Existing mock delete trigger (`0016:113-200`) is defense-in-depth, not a sufficient FK/cascade contract. |
| `test_attempts` | `test_answers.attempt_id` cascades (`0004:134-162`). `test_attempts.user_id` cascades from profiles (`0004:134-151`). | Do not remove answer rows through ordinary attempt deletion. User-account deletion/retention must have a separate, approved policy; current profile cascade can erase attempts and answers. |
| Mock sections | `mock_test_questions.section_id` and attempt current-section references use `SET NULL` (`0016:68-89`; `0016:101-106` for answer section). | Frozen snapshot section label/order must remain readable even if a current section is unavailable; snapshot display must not depend on mutable section rows. |
| Question lineage/classification | `duplicated_from_id` and several curriculum/category links use `SET NULL` rather than deleting the question (`0012:3-18`; other schema FKs in 0004/0010). | Preserve source IDs as optional provenance; verify deployed action before backfill. |

### Proposed deletion, archive, and historical-review policy

1. **Default is archive/unpublish.** Ordinary admin workflows do not permanently delete a question used by any mock, practice, PYQ attempt, answer, bookmark/note, revision schedule, or import provenance.
2. **Database guard plus FK backstop.** Add a `BEFORE DELETE` question guard that checks all retained references and rejects deletion with actionable dependency categories. Convert history-bearing question/paper/mock-attempt FKs to `RESTRICT`/`NO ACTION`. Test both direct question deletion and parent-paper/parent-exam-cycle cascade attempts in real PostgreSQL; do not assume trigger behavior alone protects a cascade.
3. **Controlled cleanup.** Admin-only dependency preview reports links/history counts. A transactionally guarded cleanup RPC may delete only a never-used, unlinked question after rechecking references and auditing actor/reason. Remove mock links from editable draft mocks explicitly; never rely on deleting a question to cascade-remove them.
4. **Immutable mock attempt state.** New attempts pin a positive expected count, safe content snapshots, and private key/rules/tolerance snapshots; answers reference their attempt snapshot rather than relying on a live `questions` FK. Keep source question IDs as provenance, not cascading references. Mock snapshots/key snapshots reference the attempt/snapshot with an explicit retention rule.
5. **Legacy attempts.** Do not fabricate snapshots or answer rows. Preserve stored answers and scores unchanged. If original count/key/content is unprovable, mark `incomplete_legacy` / `legacy_unverified` or `unresolved`; unknown expected count stays null; a verified zero is `invalid_legacy_zero`, never complete. Migration-time content is labeled `migration_baseline`, not original history. Do not regrade.
6. **Review integrity.** New mock review reads the attempt’s private snapshot after existing release/owner checks. Legacy key-unavailable attempts do not return today’s key as if it were the original. Archived mocks remain available to their attempt owner under the existing 0018 intent; unpublished source questions are not made globally visible.
7. **PYQ/practice history.** The schema cascades also cover non-mock attempts. This remediation’s immutable snapshot design is specified for mock attempts; changing a question after an old PYQ/practice attempt can still change its future review key today. At minimum, protect these rows from deletion and lock question/key reads during a submission. Decide whether PYQ/practice need immutable snapshots or a “historical key unavailable” notice in this phase; do not imply mock snapshots automatically repair them.
8. **Account removal.** Current `profiles` deletion cascades to `test_attempts` and other user records. Choose an approved privacy/retention path (for example, anonymized retained attempts or a separately audited purge) before altering this relationship. Do not silently block lawful erasure or silently erase academic records.

### Regression tests, dependencies, acceptance, unknowns

**Tests:** direct question delete rejected when any protected reference exists; deleting a paper containing referenced questions is rejected; deleting an exam cycle cannot cascade through a mock into attempts; deleting a mock with attempts is rejected; cleanup of an unused question succeeds atomically; archived question/mock remains out of new discovery but an owner can read permitted historical snapshots; another user cannot; answer/key/score rows are byte-for-byte unchanged by migration/backfill; legacy unknown/zero/key-unavailable states render as specified; account deletion follows the explicitly approved retention policy.

**Dependencies/order:** live FK inventory and dependency counts → retention/legal decision → replacement FK/guard design → new snapshot relation and mapping → admin cleanup UX/RPC → database cascade/concurrency tests.

**Acceptance:** ordinary deletes/cascades cannot erase question, attempt, answer, score, or review history; new mocks review the exact pinned content/key; legacy uncertainty is explicitly represented without fabricated or regraded data.

**Unknown / owner decisions:** profile/account deletion retention; whether PYQ/practice receive snapshots now or only deletion protection plus non-authoritative review; retention duration for mock snapshots and import audit history; treatment of any already-broken/deleted historical links found in deployed data.

## 8. Blocker 6 — PostgreSQL integration testing

### Current readiness evidence

- `package.json:5-17` provides Vitest, lint, and build scripts but no PostgreSQL driver or Testcontainers dependency.
- `src/services/__tests__/phase6Services.test.ts` uses a mocked Supabase client; `src/pages/__tests__/StudentMockSimulator.test.tsx` mocks service calls. They do not execute SQL, grants, RLS, or concurrent sessions.
- `supabase/tests/rls_verification.sql:1-80` is a generic transactional RLS script for users/roles/study targets, not questions or mock attempts. It was not run.
- No `.github/workflows` files or dedicated PostgreSQL integration harness were found.
- Local `supabase/config.jsonc` says PostgreSQL major 17 and enables a seed path `./seed.sql`, but no `supabase/config.toml` or `supabase/seed.sql` is present. Do not treat this JSONC file as proof that the Supabase CLI can bootstrap the repository.

### Proposed reproducible environment

After implementation authorization and deployed-version evidence:

1. Provide a standard, version-controlled local Supabase CLI configuration (or a pinned PostgreSQL/Supabase container harness) whose PostgreSQL major matches the verified deployed major. Decide whether to add a deterministic local seed fixture or disable the missing seed reference. This is a future configuration change, not performed here.
2. Pin CLI/container versions and document prerequisites (Docker, CLI version, Node version). Build a disposable database from immutable migrations 0001–0018 plus the future, separately approved forward migration. Never point tests at a production project or copy production credentials/data into tests.
3. Keep deterministic synthetic fixtures for two students and one admin. Set JWT claims and database roles per test; use direct SQL role switching in the disposable database to exercise actual RLS and column privileges.
4. Use PostgreSQL integration tests for schema/RPC/RLS and a multi-connection harness (a PostgreSQL client test dependency or controlled parallel sessions) for concurrency barriers. Keep mocked Vitest tests for fast UI/service contracts, not as substitutes.
5. CI should start a fresh disposable database, apply the full migration chain, run SQL integration/RLS tests, run multi-session tests, and destroy the database. Capture logs, migration versions, test results, and image/CLI version as artifacts.
6. Live acceptance, if separately authorized later, is a distinct gate with read-only migration/schema evidence first and carefully approved test identities. This design task performed no live validation.

### Required test matrix

| Area | Required cases and invariant |
|---|---|
| Expected count / atomic start | Positive expected count from locked eligible unique set; empty links and zero eligible links reject before insert; CHECK rejects zero new attempts; count, answers, safe snapshots, and private snapshots commit atomically; injected failure leaves no partial new rows. |
| Legacy baseline | Verified zero → `invalid_legacy_zero`; unknown → null + `incomplete_legacy`; positive count requires reliable evidence; snapshots/current links alone never establish expected count; existing answers/scores preserved without regrading. |
| RLS / privilege | Two students and admin using actual database roles; inventory PUBLIC ACLs and inherited memberships; assert effective table-level and column-level rights for anon/authenticated/service_role; non-owner cannot access attempts/snapshots/answers; owner reads safe own history; private answer keys and tolerance cannot be selected directly; admin-only question bundle works; released answer JSON still redacts tolerance. |
| Question/mocks eligibility | Published mock/all published questions starts; draft/review/archived/missing question rejects; publishing empty/invalid mock fails; stale direct ID cannot bypass; catalog omits invalid mocks. |
| Concurrency | Two same-user starts; start vs question content/status/key edit; start vs mock section/link save; clone vs source update; question delete vs start; sorted multi-question locks; assert one full old/new set and no deadlock/partial rows. |
| Rollback / preserving history | Fail after attempt insert and at each answer/snapshot/key-snapshot insert; fail within one PYQ import row and at whole-RPC level; verify no partial bundle, other valid row semantics, no rewrite/deletion of prior answers or scores. |
| Expired attempt contract | First call finalizes and commits independently; second start can fail without undoing it; same request ID replays idempotently after disconnect; fresh ID required for a deliberate new start; old client cannot misroute terminal attempt. |
| PYQ bulk | Original row numbers; `UNIQUE (actor_id, batch_id)` receipt claim; concurrent same actor/ID/hash requests serialize and replay one persisted outcome; same ID/different payload rejects; different-actor scope is isolated; concurrent same-content/different-ID imports deduplicate; one row failure preserves other successful Draft rows; per-row bundle and outer-transaction rollback; retry after pre-commit failure and replay after post-commit disconnect; actionable row-level codes. |
| History/deletion | Direct and cascading question/paper/mock/exam-cycle deletes; attempt owner and non-owner historical access; archived mocks; protected answers/scores; account deletion follows approved retention semantics. |
| Type/content/review | All nine question types, per-question passage snapshots, malformed/missing content, safe/private payload boundaries, numerical grading precedence/pinning, released-key redaction, incomplete/unknown/verified-zero UI. |

**Dependencies:** first resolve the actual database major/schema in Section 4; then bootstrap the disposable environment; then implement tests before/alongside RPC changes. No tests or builds were run for this design document.

**Acceptance:** a fresh checkout can reproducibly build a disposable database and run all required PostgreSQL, RLS, concurrency, and client-contract tests with no production credentials; evidence is repeatable in CI.

**Unknowns:** Docker/CLI availability in developer and CI environments, deployed PostgreSQL major, choice of pgtap versus driver-based multi-session tests, and future CI runtime budget.

## 9. Proposed implementation sequence and critical dependencies

1. Obtain owner decisions in Section 10, especially tolerance disclosure and data-retention policy.
2. Obtain explicit authorization for a read-only deployed-schema/migration evidence collection. Do not connect before that authorization.
3. Reconcile deployed objects/data with migrations 0001–0018; disposition drift and determine deployed PostgreSQL major.
4. Complete repository plus external/operational writer inventory. Keep all existing DML privileges unchanged.
5. Approve an isolated PostgreSQL integration harness matching the deployed major; establish a clean migration replay and deterministic identities/fixtures.
6. Design the future forward migration set: tolerance visibility/admin bundle path; snapshot/count schema and constraints; deletion/FK protections; import receipt/idempotency; start/submit/review/publish/structure/clone functions; RLS/grants.
7. Implement server transaction/locking and RPC changes, converting every registered writer before privilege narrowing. Add database integration tests at each step.
8. Implement app service/UI updates, including tolerance redaction, original-row-number import results, response-aware expired-attempt navigation, and incomplete/unknown/invalid-zero history states.
9. Run isolated PostgreSQL, RLS, privilege, concurrency, rollback, migration/backfill, PYQ retry, and client tests; review evidence independently.
10. Only after all gates pass, seek explicit implementation/rollout approval. Migration 0019 remains unauthorized unless separately approved.

**Critical dependencies:** live-schema evidence → owner decisions → complete writer inventory → test-harness readiness → migration design approval → server gates/tests → client rollout → independent review.

## 10. Owner decisions required

1. **Tolerance disclosure:** approve hiding numerical tolerance across all student practice/PYQ/mock UI and released RPC payloads, or specify an academic requirement and the exact allowed surface. Recommended default: private.
2. **Admin tolerance access:** approve an admin-only bundle RPC (or equivalent admin-RLS-only key projection) for authoring after revoking authenticated direct column `SELECT`.
3. **PYQ duplicate identity:** confirm whether `(exam_year, normalized stem)` remains canonical, or approve a revised key incorporating exam cycle, paper code, shift, or official number. Current behavior is only a client preview rule and has no database uniqueness.
4. **PYQ bulk behavior:** approve row-level partial success with atomic per-row bundles and batch-level idempotent replay, retaining Draft status and counts; confirm receipt/audit retention duration.
5. **Historical scope:** decide whether legacy PYQ/practice answer review should be snapshotted/frozen in this remediation or explicitly remain outside mock snapshot scope with key-unavailable messaging.
6. **Retention/account deletion:** approve how profile deletion, attempt retention, question history, mock snapshots, and legally required erasure interact; no implicit cascade policy should decide this.
7. **Implementation readiness gate:** approve the read-only deployed evidence collection and identify its authorized operator/role; separately authorize implementation only after evidence, tests, and the writer inventory pass.

Until these decisions and critical dependencies are satisfied, the project is **not ready for implementation approval**. This document is design only; it does not authorize source changes, tests, SQL, Supabase access, migration creation, migration application, or deployment.
