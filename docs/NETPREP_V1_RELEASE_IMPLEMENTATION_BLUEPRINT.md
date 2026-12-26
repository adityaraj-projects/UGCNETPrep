# NETPrep V1.0 Release Implementation Blueprint

**Prepared:** 2026-12-21; owner decisions incorporated 2026-12-22
**Basis:** [NETPREP_V1_RELEASE_READINESS_AUDIT.md](./NETPREP_V1_RELEASE_READINESS_AUDIT.md)
**Document status:** Stage 0 planning decisions recorded; planning only
**Release status:** Not ready; no implementation or acceptance is claimed

## 1. Purpose and governance

This blueprint converts the release readiness audit into a dependency-ordered plan. It defines the proposed V1.0 scope, acceptance evidence, stage gates, and decisions that must precede implementation. It does not authorize source changes, SQL execution, database access, migration creation, or deployment.

Use these four states distinctly:

| State | Meaning |
|---|---|
| **Design approval** | Owner accepts the scope, contracts, security design, content policy, test strategy, and release gates in this blueprint. This approves planning/design only. |
| **Implementation authorization** | Owner explicitly authorizes a named implementation stage and its permitted environment/actions. Design approval alone is not implementation authorization. Database inspection and database changes require their own explicit authorization. |
| **Implementation completion** | The authorized work is implemented and its stage Definition of Done is met. This is not release acceptance. |
| **Verified acceptance** | Required test and operational evidence is reviewed, every applicable gate passes, and the owner records acceptance for the stated release target. |

Current status: **Stage 0 owner decisions recorded; implementation authorization not granted; implementation not complete; verified acceptance not established.** Migration `0019` remains unauthorized. Existing migrations `0001`–`0018` must be preserved unchanged. Any future schema change requires a separately approved migration plan and explicit authorization; this document does not create or authorize one.

### Stage 0 Owner Decision Register

These are approved product and planning decisions. They close Stage 0 planning documentation only; they do not authorize implementation, database inspection, SQL, migration creation/execution, content loading, or deployment.

| ID | Owner-approved decision | Blueprint consequence |
|---|---|---|
| OD-01 | Initial Paper 2 is Computer Science and Applications, UGC NET Subject Code 87; architecture remains configurable for additional subjects. | Subject 87 is the initial content target, not a permanent code restriction. |
| OD-02 | Personal-use V1.0 first; public launch requires a separate future approval gate. | Stage 8 must seek personal-use acceptance only; public release remains separately gated. |
| OD-03 | Study Planner, Spaced Revision, advanced analytics, AI features, push notifications, and advanced automation are excluded from V1.0. | Exclude from required scope and release claims; placeholders/demo tasks are not implemented functionality. |
| OD-04 | Official syllabus is source of truth. Content includes authentic PYQs, verified answer keys, topic-wise MCQs, explanations, and exam-pattern mocks. Admin review is required before publication. Never fabricate content or claim incomplete coverage as complete. | Require provenance, verification/review status, and transparent coverage/gap reporting. |
| OD-05 | Essential Admin includes dashboard, syllabus, materials, videos, question bank, PYQ management, mock management, content review, essential user access controls, and audit history. | These modules and workflows are in V1 scope; advanced analytics/automation remain excluded. |
| OD-06 | Private-first access: strict student isolation; no student self-promotion to Admin; role assignment only by authorized actors; demo and real accounts remain separate; public registration disabled initially. | Initial access is controlled/owner-managed; validate actual database authorization. Demo identities/data never mix with real accounts/records. |
| OD-07 | Maintain regular backups and recovery points, test restoration, protect backups, and document retention. | Backup/restore is a release operational gate with protected copies and recorded retention. |
| OD-08 | Deployment path is strictly separated across **Local Development → Private Staging → Production V1.0** (never using production as a staging substitute). Verify migrations in staging first; require backup and rollback readiness before production. | Promote a reviewed artifact through three isolated environments; production changes require explicit authorization and evidence. |
| OD-09 | Content coverage targets all 10 Paper 1 units and all 10 Paper 2 units, with topic-wise notes, authentic PYQs, MCQs, and full-length mocks. Content gaps must be transparent. | Release evidence includes a per-unit/topic/type matrix; incomplete coverage cannot be called complete. |
| OD-10 | Compatibility targets Windows Chrome/Edge, Android Chrome, and Android PWA, including responsive layout, installation, updates, session persistence, and network interruption handling. | These environments form the required personal-use acceptance matrix. |
| OD-11 | Historical attempts are immutable. Separate student presentation snapshots from protected grading snapshots; preserve historical scores and answers. Never fabricate legacy evidence or silently regrade old attempts. | Snapshot design separates display-safe data from protected grading data and defines honest legacy behavior. |

**Stage 0 disposition:** **Planning documentation closed with owner-approved decisions recorded.** Technical design approval for detailed remediation contracts and implementation authorization remain separate gates. Stage 1 cannot begin without explicit authorization for deployed-state inspection.

### Post-Stage-0 Owner Policy Confirmations (2026-12-24 Reconciliation)

1. **Track Sequencing (`DOC-CON-03`):** This Blueprint (`Stages 1–8`) defines **Track A — V1.0 Personal Release**, which runs first. Pre-existing Roadmap Phases `7.1–11.0` in [NETPREP_COMPLETE_PRODUCT_ROADMAP.md](./NETPREP_COMPLETE_PRODUCT_ROADMAP.md) (including `/student/settings`, `P71-SEC-01`–`09`, Study Planner, Spaced Revision, and AI) are deferred to **Track B — Post-V1.0 Evolution** per `OD-03`.
2. **Tolerance & Key Privacy (`DOC-CON-04`, Approved Policy 2):** Student-facing surfaces (`StudentPyqPracticePage`, `StudentPracticeSessionPage`, `StudentMockSimulatorPage`, `PracticeQuestionCard`) and review RPC responses must **never** expose `questions.numerical_tolerance`, nested `tolerance` values inside `structured_answer`, or protected answer keys.
3. **PYQ Bulk Import Semantics (`DOC-CON-04`, Approved Policy 3):** PYQ bulk import preserves **partial success across independent rows** while requiring **atomic per-row bundles**, **actor-scoped `(actor_id, batch_id)` idempotency**, and **server payload-hash mismatch rejection**.
4. **Environment Separation (`OD-08`, Approved Policy 4):** `Local Development`, `Private Staging`, and `Production` must remain strictly separate Supabase/hosting environments; provisioning a dedicated staging environment before Stage 4/7 is mandatory.
5. **UI Question Formats vs. Database Enum (`DOC-CON-06`, Approved Policy 6):** Database `public.question_type` (`0001` + `0010`, `QuestionTypeDb` in `src/lib/supabase/types.ts`) defines **9 enum values** (`single_correct`, `multiple_correct`, `assertion_reason`, `match_following`, `statement_based`, `comprehension`, `data_interpretation`, `sequence_ordering`, `numerical`), whereas current UI selectors expose **7 core interactive formats** in Student Practice Hub (`StudentPracticeHubPage.tsx`) / Admin PYQ Management (`AdminPyqManagementPage.tsx`) and **8** options in Admin Question Bank (`AdminQuestionBankPage.tsx`, adding `comprehension`), with passage-based rendering shared via `passage_text`. Snapshots and graders must handle all **9 DB enum values** safely.

## 2. Proposed final V1.0 feature scope

### Included

- Public informational portal and private-first access for owner-approved accounts; public registration is disabled initially. Secure login, logout, password recovery, persistent sessions, and protected workspaces are required.
- Student dashboard backed by the signed-in student's data, with correct loading, empty, error, and unavailable states. Demo data must be clearly marked and isolated from live records.
- All 10 Paper 1 units and all 10 units for the initial Paper 2 target, Computer Science and Applications (UGC NET Subject Code 87), including syllabus navigation and per-student progress. Architecture remains configurable for additional subjects.
- Published study materials and video resources with safe private-file access, bookmarks, and supported progress tracking.
- Authentic, attributed PYQs; MCQ practice; timed mocks; correct scoring, explanations, results, and durable historical review.
- Essential Admin dashboard, syllabus, materials, videos, question bank, PYQ management, mock management, content review, essential user access controls, and audit history; publication/archive and correction must be safe and traceable.
- Usable responsive desktop/mobile web experience and installable PWA app shell. General offline study/data synchronization is not included.
- Reproducible deployment, security configuration, smoke checks, monitoring/rollback basics, support contact/process, and the release evidence described below.

### Explicitly excluded unless separately added by owner-approved scope change

Study Planner, Spaced Revision, advanced analytics/benchmarking, push notifications, AI features, advanced automation, general offline data use/sync, and unnecessary platform integrations. These exclusions are owner-approved. Excluded routes must not be presented as completed capabilities; demo task cards are not persistent planning functionality.

## 3. Student functionality acceptance criteria

All criteria apply to real authenticated accounts and the selected release environment. Screenshots or mocked-service tests alone do not prove database authorization or persisted behavior.

1. An owner-approved student account can sign in, sign out, recover/update a password, reload a session, and reach only authorized student data (**public self-registration is disabled for the initial private V1.0 release**; accounts are provisioned/approved by the owner/admin with student privileges unless explicitly elevated by `super_admin`).
2. Student A cannot read, modify, or infer Student B's private profile, progress, bookmarks, practice/mock attempts, answers, results, or notifications through UI, REST, RPC, Storage, or crafted requests.
3. The dashboard shows values derived from that student's persisted data. It does not show demo metrics in live mode; empty, loading, partial failure, and unavailable states are understandable and do not fabricate academic activity.
4. Paper selection identifies Paper 1 and the chosen Paper 2 accurately throughout syllabus, materials, PYQ, practice, and mock flows (using the existing Dashboard selector until post-V1.0 Settings). Progress persists and survives reload without crossing users or subjects.
5. A student can find and open published materials/videos, use authorized signed file access where applicable, bookmark resources, and resume supported progress. Draft, archived, or unauthorized content is not exposed.
6. A student can answer supported UI question formats (spanning all 9 database `question_type` enum values where authored) and submit PYQ/practice work. Server-authoritative scoring agrees with approved answer keys, evaluation mode, marks, negative marks, and numerical tolerance boundaries. Neither correct answer keys nor protected numerical tolerances are exposed on any student-facing surface, cache, or review payload.
7. A student can start a complete published mock, answer/save, submit or expire it, and receive the correct score and review. No partial exam starts if any linked question is unavailable. Refresh, retry, or network interruption cannot silently duplicate or corrupt an attempt.
8. Historical result/review remains correct after question edits, key changes, archive, or permitted source retirement. The UI identifies the historical content/version used and handles legacy records according to an approved policy.
9. Basic progress/history routes return authorized data with clear empty/error states. Push notifications are excluded. No V1 claim is made for planner/revision.
10. Account access follows private-first policy: public self-registration is disabled initially; no student can promote their own role; only authorized actors can assign roles; demo and real accounts/data remain separate.

**Evidence:** actual-role integration results, focused service/UI tests, authenticated end-to-end scenarios, and owner review of score/history examples. Every test run must record environment, commit, command, outcome, and known exclusions.

## 4. Essential Admin functionality acceptance criteria

1. Only authorized admin roles can perform admin operations. Student/anonymous attempts are denied by database policy/RPC/Storage regardless of client route access; students cannot self-promote; role assignment remains restricted to explicitly authorized actors.
2. Admin can create, edit, validate, review, publish, archive, and inspect the included exam cycle, Paper 1/Paper 2 syllabus structure, materials/videos, questions/options/keys, PYQ metadata, and mock structures needed for V1.
3. Each logical multi-record authoring action is transactionally all-or-nothing unless the approved workflow explicitly specifies partial success. Failures return actionable messages and leave no orphaned or misleading published records.
4. Admin can preview question, explanation, answer key, mapping, attribution, and mock composition before publication. Publication enforces complete links, valid content, and student visibility as one consistent state.
5. PYQ bulk import validates a preview, attributes every row, provides row-level errors, and safely replays the same actor/batch/payload without duplicate effects. A changed payload under the same batch identity is rejected.
6. Admin can identify and correct content errors while preserving attempt history, record source/review provenance, and see durable audit/change history for material edits and publication actions.
7. Dashboard, syllabus, materials, videos, question bank, PYQ and mock management, review, access controls, and audit history work on supported desktop/mobile widths and expose usable loading, empty, success, and failure states. Advanced analytics, AI, push, and automation remain excluded.

## 5. Academic content requirements

### Paper 1

- Approve the authoritative syllabus structure and mapping to units/topics before loading content.
- Cover all 10 official syllabus units. Provide topic-wise notes, authentic PYQs, topic-wise MCQs, explanations, and full-length exam-pattern mocks across the approved coverage. Show any topic/content gaps transparently.
- Each item must have source/provenance, paper/unit/topic mapping, language, status, reviewer, review date, and correction history. Verify answer key and explanation independently before publication.
- Publish a coverage matrix by all 10 units, topics, and required content types. Do not claim completeness where gaps remain; do not invent a volume or content item to satisfy coverage.

### Configurable Paper 2

- Store the subject as data using the existing subject/paper model and student selection; do not bake a single subject into route logic, scoring, or database constraints.
- Provide a subject-neutral workflow for syllabus coverage, materials, PYQs, question bank, practice, mocks, and analytics aggregation. Paper identity must be explicit in every content record/query.
- Include migration-safe/content-import-safe handling for adding or changing a subject. No release claim of other subjects' readiness is permitted unless their own content and acceptance checks pass.

### Approved initial target: Computer Science and Applications (UGC NET Subject Code 87)

Use **Computer Science and Applications (UGC NET Subject Code 87)** as the approved initial Paper 2 content target. Cover all 10 official syllabus units with topic-wise notes, authentic PYQs, MCQs, explanations, and full-length exam-pattern mocks. This is an initial content target, not a permanent product restriction. Confirm the syllabus against authoritative UGC/NTA publications during authorized content verification. Keep Paper 2 configurable and avoid hardcoding code `87` outside subject data/configuration and tests explicitly about this initial target.

### Content publication gate

Source priority is official UGC NET syllabus and NTA publications; official question papers and answer keys are preferred for PYQ verification. Secondary educational sources may supplement explanations but must never be represented as official NTA material. Record source and verification status for every academic item. Admin review is mandatory before publication; unverified content cannot be published as verified. Evidence must list coverage by Paper/unit/topic and content type, provenance, review state, answer-key/explanation checks, and unresolved gaps. Cycle-dependent facts remain pending until verified against official notices. Demo content cannot count toward production coverage. Never fabricate content or describe incomplete coverage as complete.

## 6. Security remediation requirements (V1-SEC-01–V1-SEC-08)

Every item requires an approved design, implementation evidence, negative tests, and actual-role PostgreSQL validation. Local SQL review is not evidence of deployed state. *(Cross-reference: Audit `V1-SEC-01`–`08` align with P70-IR-09 Blockers `1–6` and Phase 6 `BLK-01`–`07`.)*

| Finding | Required outcome and acceptance evidence |
|---|---|
| **V1-SEC-01: Numerical tolerance privacy** | Inventory effective privileges including PUBLIC, inherited roles, table/column grants, and service role using an authorized least-privilege method. Revoke student access to `questions.numerical_tolerance`; never expose `numerical_tolerance` or nested `tolerance`/answer keys on any student-facing surface or review payload. Provide authorized admin authoring through a secure database boundary. Verify effective grants and denied student/anonymous reads, including RPC/API paths. Do not assume RLS removes an allowed column grant. |
| **V1-SEC-02: Mock publication consistency** | Start/publish operations prove transactionally that every linked question is eligible and visible to the intended student, and that linkage/publication changes cannot race into a partial exam. Fail closed on missing, unpublished, archived, or otherwise unavailable links. Test adversarial links and concurrent changes. |
| **V1-SEC-03: Immutable historical attempts** | Define and enforce separate student presentation and protected grading snapshots, including question presentation, safe options, grading-relevant key/version, evaluation settings, and provenance at the approved boundary. Define archive/delete/retention rules. Results and review use snapshots, not mutable current content. Test edits, key changes, deletion/archive, and historical reads. Resolve legacy/unknown records explicitly without fabricated evidence or silent regrading. |
| **V1-SEC-04: Atomic authoring** | Put each logical question/PYQ/mock mutation behind an authorized transaction boundary with constraints, validation, locking where needed, and all-or-nothing writes. Test rollback at each failure point, concurrent edits/publication, authorization, and user-visible error handling. |
| **V1-SEC-05: PYQ batch idempotency** | Preserve **partial success across independent rows** with **atomic per-row bundles**, **actor-scoped `(actor_id, batch_id)` claim/receipt**, **server payload-hash binding**, original result replay, **payload-mismatch rejection**, and concurrency-safe uniqueness/locking. Test same-payload retries, changed-payload retry, simultaneous requests, disconnect after commit, and failed batches. |
| **V1-SEC-06: Expected question count provenance** | Define authoritative expected-count semantics and provenance for every mock/attempt: known positive count, explicit zero, unknown, or legacy. Enforce count/link consistency at creation/publication/start and snapshot it for the attempt. Never infer missing/unknown as zero. Test zero, unknown, legacy, incomplete, and concurrent-link cases. |
| **V1-SEC-07: Deployed authorization/configuration & Phase 6 acceptance** | Establish complete deployed migration history, effective privileges, RLS, RPCs, Storage policies, and Auth/environment state via least-privilege Stage 1 inspection (`P70-IR-09` Blocker `2`), and complete live Phase 6 acceptance checks (`BLK-01`–`07`) under real Staging and Production verification gates (Stages 1, 7, 8). |
| **V1-SEC-08: Server-enforced boundaries & multi-user isolation** | Client route guards (`ProtectedRoute`) are supplementary UX only. Prove actual-role database/API/RPC/Storage isolation across `anon`, Student A, Student B, `admin`, and `super_admin` through the Stage 3 PostgreSQL integration harness and Staging/live runtime tests. |

## 7. PostgreSQL integration test strategy

Build a repeatable, isolated PostgreSQL integration environment that exercises database behavior directly with actual `anon`, Student A, Student B, admin, and super-admin identities/claims. Use disposable test data and documented setup/teardown. Never point destructive test setup at production. Do not use service-role success as proof that a user role is authorized.

Required suites:

- **Privileges and RLS:** effective table/column grants, role inheritance/PUBLIC, read/write isolation, answer-key and tolerance privacy, Storage objects, RPC execute grants and `SECURITY DEFINER` boundaries.
- **Student isolation:** cross-user profiles, progress, bookmarks, attempts, answers, notifications, and storage reads/writes.
- **Mock integrity:** unpublished/missing/archived linked question rejection, complete publication visibility, expected count cases, and concurrent publish/link/start races.
- **Snapshot/history:** scoring/review from immutable attempt data following source edits, key changes, archival, and allowed deletion; legacy semantics.
- **Snapshot separation and legacy records:** student presentation snapshot is separate from protected grading snapshot; historical answers/scores remain unchanged. Legacy records without sufficient evidence remain explicitly legacy/unknown and are never fabricated or silently regraded.
- **Atomic writes:** inject a failure between logical child writes and assert rollback; concurrent updates and authorization failures leave consistent records.
- **PYQ batch:** same batch replay, payload mismatch, simultaneous duplicate claim, partial-row outcome persistence, lost response/reconnect replay, and rollback.
- **Migration compatibility:** apply the approved migration path against a clean database and a copy of the existing `0001`–`0018` schema/data fixture; validate constraints, grants, and existing records. No rewriting baseline migrations.

Every test records database version, migration state, role identity, fixture IDs, command, expected and actual results. Gate requires clean repeatable runs in CI or an equivalent documented controlled environment. Unit tests and SQL-text assertions do not replace this suite. Production verification is separate, read-only unless separately authorized, and must never use a privileged identity to simulate least-privilege evidence.

## 8. Database migration strategy and preservation

- Treat checked-in migrations `0001`–`0018` as immutable historical records. Do not edit, reorder, renumber, squash, or delete them.
- First establish the authorized deployed baseline and migration-history comparison using a separately approved read-only procedure. Record uncertainty instead of assuming repository state equals deployed state.
- Design schema/RPC/grant changes as a coherent forward-only change set with explicit prerequisites, compatibility/read path, backfill, validation queries, rollback/forward-recovery plan, and owner approval.
- **Migration `0019` is not authorized.** This blueprint does not direct its creation or execution. Before any migration is created, the owner must explicitly authorize implementation and approve the migration design, test plan, deployed baseline, and rollback/recovery approach. A later migration number may be needed if deployed history differs.
- Prefer additive/expand-and-contract changes where deployed clients or data require them. Make backfills idempotent and bounded; define locking/maintenance impact and failure recovery. Never destroy attempt history to simplify rollout.
- Test clean install and upgrade from the verified `0018` baseline, including realistic data, grants, RLS, RPC behavior, and rollback/recovery. Review generated schema/privilege diff before any execution.
- Execute against a database only under separate explicit authorization, in the approved target, with backup/restore readiness and recorded operator/evidence. No SQL/database activity is authorized by this document.
- After deployment, verify actual migration history, schema, effective privileges, functions, RLS, Storage, data invariants, and application smoke paths; retain evidence. A successful migration command alone is not acceptance.

## 9. Student/Admin workflow completion requirements

Complete and trace workflows end-to-end, not just individual screens:

| Workflow | Completion path |
|---|---|
| Student access | owner-provisioned access (public signup disabled initially per `OD-06`) → login/recovery → role-safe routing → refresh/session expiry → logout |
| Study/content | choose Paper 2 → browse Paper 1/2 syllabus → open permitted material/video → bookmark/progress → return/reload |
| PYQ/practice | select mapped content → answer supported format → server grade → persist → review explanation/history → repeat/retry safely |
| Mock | discover eligible mock → start complete immutable attempt → save/resume according to online behavior → submit/expire → score/review snapshot → preserve after archive/edit |
| Admin content | authorized login → create/edit related records → preview/review/source attribution → publish atomically → student visibility → correct/archive while preserving history |
| PYQ import | preview → validate/deduplicate → submit identified batch → receive row outcomes → safely replay after uncertain response → audit outcome |
| Access control | repeat relevant reads/writes as anon, Student A, Student B, admin, and super-admin; verify both allowed paths and explicit denials |

Planner/revision routes are either completed to a persistent, tested workflow or clearly excluded from release navigation/claims per the owner-approved scope. Demo mode must remain unmistakable and must never mix with real academic records.

## 10. PWA and deployment acceptance criteria

### PWA

- Production manifest, icons, theme metadata, HTTPS service worker, SPA navigation fallback, and install prompt behavior are verified on supported browsers.
- Verify responsive layouts, install/standalone launch, update behavior, session persistence, and network interruption handling on Windows Chrome, Windows Edge, Android Chrome, and Android PWA. Physical Android checks are required for the Android targets.
- Offline mode is described accurately as app-shell availability. No private Supabase/auth/student/answer data is cached by the service worker. Verify online recovery and update activation without corrupting attempts.
- Supported in-progress mock behavior during connectivity loss is explicitly tested against the approved contract, including reconnect, refresh, and session persistence. Do not advertise general offline learning or sync.

### Deployment

- Document reproducible build/deploy steps, environment variable names and validation without printing values, hosting/SPA fallback, HTTPS, security headers, cache policy, and service-worker update behavior.
- Verify release artifact and deployed commit identity, configuration presence, redirects, auth callback URLs, storage access, and critical routes.
- Maintain regular backups and recovery points; protect backups; document retention; test restoration and record evidence. Record backup/restore and rollback/forward-fix procedure, monitoring/error reporting, operational owner, and user support/contact route.
- Promote only through Local Development → Private Staging → Production V1.0. Verify migration behavior in staging first. No experimental production changes; require backup and rollback readiness before production deployment.
- Run post-deploy smoke tests for anonymous portal, student login/core study/practice/mock review, admin authoring, denied access, and PWA shell. Confirm no secrets in client bundle or logs.
- Physical-device, production configuration, deployment, and live data acceptance remain unverified until the relevant authorized evidence is collected.

## 11. Personal-use versus public-release gates

**Personal-use release** is the approved V1.0 target for the owner and explicitly approved accounts. It still requires all security and data-integrity blockers, correct academic scoring/history, actual-role authorization, content provenance, safe deployment, tested backup/restore, and clear demo/offline limitations. Coverage targets all 10 units in each paper; any gaps must be visible and the build must not imply comprehensive exam readiness. It cannot relax privacy, answer correctness, RLS, or historical integrity. Public registration is disabled initially.

**Public release** additionally requires the owner-approved broader Paper 1 and Paper 2 coverage/volume, source and editorial review capacity, multi-user load/abuse and accessibility checks appropriate to launch, privacy/terms/support and incident handling, production monitoring, tested backup restore and rollback, documented service ownership, and successful public-facing deployment acceptance. Public launch requires a separate explicit owner go/no-go after evidence review.

Passing personal-use gates does not imply public-release readiness. Public release is not included in personal-use acceptance and requires a separate future owner approval gate.

## 12. Ordered implementation stages and dependencies

No stage below is implementation-authorized by this blueprint. Dependencies are gates; do not begin a dependent stage until prerequisites are approved and complete.

### Stage 0 — Owner scope and planning documentation (CLOSED)

**Tasks completed as owner decisions:** approved Paper 2 target (Computer Science and Applications, Subject Code 87) with configurable architecture; personal-use V1.0 first; listed deferred features; content/source/review policy and all-10-unit coverage target; essential Admin scope; private-first access policy; backup/restore; deployment path; device matrix; and immutable historical data policy. See the Stage 0 Owner Decision Register.

**Dependencies:** owner decisions supplied for incorporation into this blueprint.

**Definition of Done:** written owner decisions are recorded in the register and planning documentation is closed. This is not approval of detailed security/data implementation design and does not grant implementation, SQL, database inspection, migration, content loading, or deployment authorization. Those remain explicit later decisions.

### Stage 1 — Authorized deployed-state evidence and baseline

**Tasks:** under separate explicit authorization, use an approved read-only least-privilege identity to compare deployed migration history/schema, effective privileges, RLS, RPCs, Storage, and relevant data invariants to local intent. Record gaps and the real baseline.

**Dependencies:** Stage 0 planning documentation closed, plus separate owner authorization for deployed inspection and named identity/scope.

**Definition of Done:** reproducible evidence report identifies verified facts, unknowns, drift, and safe next steps; no writes or SQL changes occurred; release blockers are mapped to observed baseline. If access is not authorized/available, stage remains blocked and no implementation assumptions are substituted.

### Stage 2 — Security and persistence design package

**Tasks:** specify V1-SEC-01–06 database/application contracts, privilege model, snapshot schema semantics, expected-count states, transaction/RPC boundaries, import receipt/idempotency, archive/history policy, compatibility/backfill, and recovery. Produce migration diff/design and threat/test matrix.

**Dependencies:** Stages 0–1; deployed baseline findings; authorized design work.

**Definition of Done:** all six findings have reviewed acceptance tests, failure/race cases, rollout and recovery plan, data/legacy semantics, and traceability to student/admin behavior. Migration design is separately approved before any migration file is created; migration `0019` remains unauthorized until explicit approval.

### Stage 3 — PostgreSQL integration harness and baseline proof

**Tasks:** create isolated database fixtures/role claims, repeatable reset and CI execution, actual-role test helpers, and the suites in Section 7. Capture baseline failures for known blockers without changing production.

**Dependencies:** approved Stage 2 contracts; explicit implementation authorization for harness work.

**Definition of Done:** clean repeatable PostgreSQL runs; each security/data contract has positive and negative tests; concurrency/rollback cases are deterministic or bounded and documented; test identity is proven; no production target is used for destructive tests.

### Stage 4 — Authorized database remediation

**Tasks:** implement approved forward-only database changes and any required backfill; preserve `0001`–`0018`; implement and validate V1-SEC-01–06; inspect generated privilege/schema diff; execute only after separate migration and target authorization.

**Dependencies:** Stages 1–3; explicit implementation authorization; separately approved migration design and execution target/plan.

**Definition of Done:** authorized local/CI migration and integration suites pass; all six findings pass actual-role tests; compatibility, backfill, and recovery evidence is recorded; authorized deployed verification matches intended schema/grants/RLS/RPC behavior. Without execution authorization, completion is limited to an approved implementation artifact and deployed acceptance remains pending.

### Stage 5 — Application adaptation and workflow hardening

**Tasks:** adapt service/UI reads and writes to secure transaction/snapshot contracts; remove `numerical_tolerance` and protected key projections from student surfaces; enforce private-first access by disabling/gating `/register` public self-signup (`OD-06`); implement safe PYQ batch retry/replay with `(actor_id, batch_id)` and error handling; finish essential student/admin workflows and hide/clearly exclude V1-deferred planner/revision/ops placeholders; add workflow-focused tests.

**Dependencies:** approved Stage 2 contracts, Stage 3 harness, and database interfaces from Stage 4; implementation authorization.

**Definition of Done:** workflow criteria in Sections 3, 4, and 9 pass with real database behavior; partial failures/retries are safe; demo/live boundaries hold; no screen claims unsupported features; focused tests and full project checks have recorded outcomes.

### Stage 6 — Content preparation and editorial verification

**Tasks:** validate official syllabus/source references; prepare all 10 Paper 1 units and all 10 Paper 2 units for Subject Code 87; map and review topic-wise notes, authentic PYQs, MCQs, explanations, and full-length exam-pattern mocks; check citations, duplicates, keys, and mock composition; mark unresolved official cycle facts pending and disclose gaps.

**Dependencies:** Stage 0 owner content policy and target confirmation; safe authoring/import capability from Stage 5. Any bulk production load has separate data-operation authorization.

**Definition of Done:** coverage matrix accounts for all 10 units in each paper and required content types, with gaps explicit; source and verification statuses are recorded; each published item has required Admin review; no fabricated or unverified content is presented as verified. Do not claim completeness while gaps remain.

### Stage 7 — PWA, deployment, and operational readiness

**Tasks:** verify Windows Chrome/Edge, Android Chrome, and Android PWA responsive/install/update/session/network behavior; provision/verify isolated **Private Staging** separate from **Local Development** and **Production** (`OD-08`); document and exercise Local Development → Private Staging → Production V1.0 promotion, staging migration verification, build/deploy/environment checks, security headers, redirects, monitoring, protected backups, tested restoration, rollback, and smoke tests.

**Dependencies:** Stages 4–6; designated release environment and explicit deployment authorization for any live deployment.

**Definition of Done:** Section 10 criteria pass for the approved device/target matrix; no private data caching; deployed artifact matches reviewed commit; operational owners and recovery procedures are recorded. Physical-device or live deployment checks remain open if not actually performed.

### Stage 8 — Release verification and owner decision

**Tasks:** run current unit/component tests, typecheck, lint, production build, PostgreSQL integration, authenticated multi-user E2E, content sampling, PWA/device, and deployment smoke checks; collect traceable evidence; review open risks and personal/public gates.

**Dependencies:** Stages 0–7 complete; separate authorization for any live acceptance/deployment action; owner reviewers available.

**Definition of Done:** final checklist below is evidence-backed; no critical security, correctness, data integrity, content, or operational gate is open; failures and exclusions are explicit; owner records **verified acceptance** separately for personal use or public release. Passing implementation tests alone is not verified acceptance.

## 13. Final V1.0 acceptance checklist

Mark each item **Pass with evidence**, **Fail**, or **Not verified**; do not treat blank/unknown as pass.

- [x] Stage 0 Owner Decision Register records all owner-approved scope, Paper 2 target, content/source/review rules, deferrals, admin duties, private access policy, personal-use target, backup/deployment policy, content coverage, device matrix, and historical data policy. This closes Stage 0 planning documentation only.
- [ ] Detailed security/data design approval, implementation authorization, implementation completion, and verified acceptance are recorded as separate decisions; none is implied by Stage 0 closure.
- [ ] Existing migrations `0001`–`0018` are preserved unchanged; any future migration was separately approved and executed only with explicit authorization; no unauthorized `0019` exists or was run.
- [ ] Deployed baseline, migration history, effective grants, RLS, RPCs, Storage, and relevant invariants have authorized, traceable evidence.
- [ ] V1-SEC-01 through V1-SEC-06 each pass actual-role PostgreSQL tests, including denial, rollback, replay, race, and historical cases as applicable.
- [ ] PostgreSQL integration suite is repeatable in an isolated environment and passes against clean install and supported upgrade fixtures.
- [ ] Student A/B isolation, anonymous denial, admin boundaries, and super-admin role operation pass for database/API/Storage paths.
- [ ] Student auth, dashboard, syllabus/progress, material/video, PYQ/practice, mock, result/review, and notification workflows meet acceptance criteria.
- [ ] All 10 Paper 1 and all 10 Paper 2 units (initially Subject Code 87) have topic-wise notes, authentic PYQs, MCQs, explanations, and full-length mocks or transparent documented gaps; subject architecture remains configurable.
- [ ] Academic sources and verification statuses are recorded; official UGC/NTA sources take priority, secondary sources are not mislabeled, Admin review precedes publication, and no content/gap is fabricated or misrepresented.
- [ ] Essential Admin dashboard, syllabus, materials, videos, question bank, PYQ management, mock management, review, user access controls, and audit history pass acceptance.
- [x] Study Planner, Spaced Revision, advanced analytics, AI, push notifications, and advanced automation are explicitly excluded from V1.0.
- [ ] PWA install/update, responsive layout, session persistence, and network interruption behavior pass on Windows Chrome/Edge, Android Chrome, and Android PWA; private data is not cached and offline limitations are disclosed.
- [ ] Deployment follows Local Development → Private Staging → Production V1.0; migrations are verified in staging; production backup, tested restoration, and rollback readiness are established before deployment.
- [ ] Private-first access is enforced; public registration is disabled initially; students cannot self-promote; role assignment is authorized; demo and real accounts/data remain separate.
- [ ] Historical presentation and protected grading snapshots are distinct; attempts, answers, and scores remain immutable; legacy uncertainty is disclosed and no silent regrade/fabricated evidence occurs.
- [ ] Current full tests (distinguishing historical `15/15` [`70/70`] and `21/21` [`126/126` mocked Vitest on `10c9bce`] milestones from newly required PostgreSQL integration checks), typecheck, lint, build, PostgreSQL integration, and authenticated end-to-end checks have recorded outcomes; historical reports are not substituted for current evidence.
- [ ] No known critical/high security or academic record integrity blocker remains; remaining risks, limitations, and content gaps are owner-reviewed.
- [ ] Owner records personal-use acceptance or public-release acceptance explicitly. The selected gate is backed by evidence and the release artifact/commit is identified.

## 14. Owner review items and future authorization gates

The product and planning decisions listed in the Stage 0 register are approved and recorded. Still pending are detailed technical design approval; explicit authorization for deployed inspection; authorization for implementation and test harness changes; separate migration-file creation and database execution authorization (migration `0019` remains unauthorized); authorization for production content loading; and deployment authorization. Public launch requires a separate future approval. No authorization is inferred from Stage 0 closure or this document.

