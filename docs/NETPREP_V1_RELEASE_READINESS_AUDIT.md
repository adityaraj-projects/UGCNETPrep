# NETPrep V1.0 Release Readiness Audit

**Audit date:** 2026-12-21
**Repository:** `adityaraj-projects/UGCNETPrep`
**Audit mode:** Read-only source and documentation inspection
**Release verdict:** **NOT READY for V1.0 release**

## 1. Executive summary

NETPrep is a substantial React/TypeScript single-page application for UGC NET/JRF preparation. Source code implements public information pages, Supabase authentication, student progress and content workflows, PYQ/MCQ practice, mock exams, an admin content workspace, and a PWA shell. The core product shape is present; several workflows are real application code rather than mockups.

That does **not** make the current repository release-ready. The V1.0 requirement to trust answer correctness and academic records is blocked by known local-SQL and source issues: authenticated users have a `SELECT` grant on `questions.numerical_tolerance` in local migration text and owner-supplied production evidence reports the same effective column privilege; mock attempt creation does not establish that all linked questions are published; attempts do not have immutable question/answer-key snapshots; and content authoring spans non-atomic client requests. PYQ bulk import intentionally permits partial success but has no database-authoritative batch receipt/idempotency mechanism. These are not acceptable risks for a production study and assessment record.

There are also unfinished product areas: the study planner/revision routes and several admin sections are explicit placeholders; live content volume and the selected Paper 2 corpus are not established by repository evidence; general offline study/data use is not implemented. Full deployed schema, grants, RLS, RPCs, Storage, and runtime configuration are not independently verified here.

This audit makes **no implementation authorization**. Historical validation reports are cited as documentation, not as checks run for this audit. No database or Supabase connection was made, and no tests, builds, or linters were run.

### Verdict summary

| Area | Assessment |
|---|---|
| Core application architecture | **VERIFIED IN SOURCE** |
| Main student practice workflows | Implemented in source; release confidence limited by data integrity and security blockers |
| Essential admin content authoring | Several CRUD workflows exist; write atomicity and unfinished sections block a trusted release |
| Content readiness for the owner’s selected Paper 2 | **NOT VERIFIED**; source/local seed is not proof of sufficient deployed, verified content |
| Deployed backend/security state | **DEPLOYED STATE UNKNOWN**, except for partial owner-supplied production evidence recorded in the existing evidence report |
| Current test/build/lint state | Not run in this audit; prior results are **DOCUMENTED ONLY** |
| V1.0 release | **NOT READY** |

## 2. Scope, evidence rules, and limitations

### Scope performed

- Read application routes, auth/session code, student and admin pages, service modules, types, PWA configuration, local migrations, local seed definitions, test-file inventory, and existing Phase 6/7 audit and validation documentation.
- Reviewed the existing P70-IR-09 remediation plan, implementation-readiness audit, and deployed database evidence report.
- Used only repository files and previously recorded owner-supplied evidence. No Supabase connection, SQL execution, credential inspection, or database operation was performed.

### Evidence labels

- **VERIFIED IN SOURCE** — directly visible in application source/configuration.
- **VERIFIED IN LOCAL SQL** — directly visible in repository migration SQL; does not establish deployed state.
- **TESTED AND PASSED / TESTED AND FAILED** — only for a test/check actually run and recorded for that scope.
- **DOCUMENTED ONLY** — reported by existing project documentation or owner-supplied evidence, not independently rerun/verified in this audit.
- **NOT VERIFIED** — evidence is insufficient to establish the condition.
- **DEPLOYED STATE UNKNOWN** — repository evidence cannot establish what is currently deployed.

An item can have multiple evidence labels. Local migration text is never treated as proof of deployed schema or grants. Owner-supplied dashboard evidence is called out as such and is not represented as an independently conducted deployed inspection.

### Limits

- No application code, SQL, migrations, tests, builds, lint, dependency audit, or deployment was run or changed.
- No production configuration, availability, populated content, live user flows, storage policies, or runtime behavior was independently tested.
- Documentation may describe earlier code states. For conflicting or time-sensitive claims, current source is the implementation evidence and historic documents are reported with their provenance and date context.
- The prior deployed evidence report is partial. In particular, it explicitly leaves the complete deployed migration history/schema, RPC security, PYQ batch receipt implementation, attempt snapshot protection, full FK/deletion behavior, and complete effective privilege inventory **NOT VERIFIED**.

## 3. Existing project architecture

| Layer | Current implementation and evidence |
|---|---|
| Browser application | React 19 + TypeScript SPA, built with Vite. `src/main.tsx` mounts `src/App.tsx`; React Router defines public, student, admin, and auth routes. |
| UI and state | Shared layout/components, React contexts for auth/theme, TanStack Query for server-state caching, forms with React Hook Form/Zod, and charting with Recharts. |
| Backend access | Browser services use `@supabase/supabase-js` against Supabase Auth, PostgREST, Storage, and database RPCs. The repository has no separate application API server. |
| Authorization | Client-side route/workspace guards supplement—not replace—database grants and RLS. Admin-sensitive actions also use database functions/RLS where present in local migrations. |
| Persistence | PostgreSQL schema, triggers, RLS policies, grants, and RPCs are represented in migrations `0001`–`0018`. These files describe local intended state only. The deployed state is not fully verified. |
| Offline/PWA | `vite-plugin-pwa` generates a service worker/manifest; `src/main.tsx` registers it. The configured offline behavior is principally app-shell/static asset caching, not a fully offline learning platform. |

**Principal entry points:** [src/App.tsx](../src/App.tsx), [src/main.tsx](../src/main.tsx), [src/lib/supabase/client.ts](../src/lib/supabase/client.ts), [vite.config.ts](../vite.config.ts), [supabase/migrations/](../supabase/migrations/).

## 4. Complete feature inventory

| Feature | Actual implementation status | V1.0 assessment |
|---|---|---|
| Public landing/portal | Landing, exam-information, feature/information and auth entry pages are routed. Demo entry points are visibly labeled. | Required; verify deployed branding/content and every CTA before release. |
| Signup/login/logout | Supabase-backed sign-up/sign-in/sign-out paths exist; demo sessions are also available. | Required; verify deployed auth settings, email confirmation, session lifecycle, and role assignment. |
| Password recovery | Recovery request and password-update flow exist in auth routes/services. | Required; live redirect/deep-link flow not verified. |
| Protected routes/workspaces | Student/admin route guards and workspace switching exist. | Required; client guards are not a security boundary—database authorization must pass real-role tests. |
| Dashboard | Live data derivation exists for authenticated use; an explicit demo data set contains fabricated sample metrics and labels. Loading, error/unavailable, and empty-data behavior are represented. | Required; production must not present demo metrics as live, and live query completeness must be verified. |
| Paper selection | Profile stores/configures a Paper 2 subject; Paper 1/Paper 2 mapping code is present. | Required for the chosen Paper 2; mapping and content coverage must be verified with real data. |
| Syllabus/progress | Student syllabus tree and progress persistence exist. | Required; validate selected subject mapping and RLS with real accounts. |
| Materials/videos | Content listing, signed material access, bookmarks/reading or video progress, and admin CRUD paths exist. | Required; published content, file access, and storage policies remain unverified. |
| PYQs | Student listing, answer submission, analytics, bookmarks, and admin authoring/import paths exist. | Required; content volume, answer correctness, duplicate handling, and safe writes are blockers. |
| MCQ practice | Topic/unit/paper/mixed-style practice and supported question formats exist; session and answer persistence use service/RPC paths. | Required; prove grading correctness, safe answer-key handling, and durable history. |
| Mock exams | Mock discovery, authoring, timed attempt, autosave/submission, scoring, and review pages/services exist. | Required; publication consistency and immutable history are blockers. |
| Results/review | PYQ/practice/mock results and analytics are implemented in source. | Required; must not release until exact score and historical review correctness are established. |
| Notifications | Student notification list/read state and admin notification-related content routes exist. | Required only for in-app basics; push delivery is not established. |
| Planner/revision | Planned-module placeholder routes are present; dashboard demo tasks/revision entries are sample content, not a persistent student planner. | Not complete. Optional for the first personal-use V1 only if the owner accepts the reduced scope; do not describe as working. |
| Admin question/PYQ/material/video/mock authoring | Real forms and service calls exist. | Essential, but must be made transactionally safe and tested with actual roles. |
| Admin analytics/settings/operations | Several admin modules/routes are placeholders; some dashboard figures are demo/static pipeline data. | Advanced sections can be postponed; do not rely on these values operationally. |
| AI/automation | Optional/placeholder configuration paths; no basis to consider core AI workflows release-ready. | Postpone. |
| PWA install | Manifest/service-worker setup and static application-shell caching are configured. | Required by stated V1 goal; browser/device installation acceptance remains outstanding. |
| General offline learning | No complete offline content database, offline auth, server sync protocol, or general offline conflict resolution is evidenced. A narrow local draft queue is not general offline support. | Clearly disclose limitation; full offline functionality can be postponed if installability is met. |

## 5. Student functionality assessment

### Dashboard, profile, and settings

- `StudentDashboardPage` and `dashboardService` combine live summaries for an authenticated Supabase session with an explicitly labeled demo profile/data path.
- Dashboard calculations include syllabus/progress, PYQ/practice activity, mock summaries, weak topics, and notifications. Source has loading/error/unavailable behavior; zero-data handling exists in the computation/UI paths.
- Demo counts such as solved PYQs, accuracy, readiness, upcoming tasks, and mock scores are hard-coded examples in `src/data/demo/studentDemoData.ts`, not evidence of real student data or available content.
- A dedicated, complete profile/settings experience was not found. Paper 2 selection and theme controls exist; “remember me” is visible in auth UX but the Supabase session is configured for persistence independently of that checkbox.
- **V1 status:** dashboard and progress are present, but require verification against an actual student account and strict demo/live labeling. Profile/settings are partial.

### Academic study and practice

- Paper 1/Paper 2 content is organized through exam cycle, subject, paper, unit, topic, question, PYQ, material, and mock entities.
- Materials and video services include student reading/bookmark/progress operations; actual published coverage and working Storage access are not established.
- PYQ and practice pages call real services; MCQ UI supports multiple response types, including single/multiple correct, matching, assertion/reason, statement-based, comprehension, data interpretation, sequence/ordering, and numerical questions.
- `questionEvaluation.ts` contains client-side evaluation logic and decimal-safe numeric tolerance handling. The system also contains database-side practice/mock grading functions. This audit did not establish that all client/server grading paths are equivalent, nor that the production answer key and tolerance boundaries are private.
- Mock attempt/result flows exist, including persistence and summaries; see the security/data integrity blockers in Section 7.
- Student study planner and revision routes resolve to planned-module placeholders. Demo dashboard tasks are not a substitute for persisted planner/revision functionality.

### Student states and user experience

- Source contains explicit loading, empty, error/unavailable, authentication, and demo-mode patterns across principal routes.
- Responsive layouts and mobile navigation are implemented in shared shell components.
- Prior responsive/PWA reports contain browser-run evidence, but those checks are historical and are not repeated here; physical-device behavior is **NOT VERIFIED** in this audit.

## 6. Admin functionality assessment

### Essential content operations found in source

Admin pages/services include CRUD-oriented flows for exam cycles/information, syllabus subjects/papers/units/topics, learning materials and videos, question bank, PYQ metadata/answers, notifications, and mock tests/sections/questions. An admin user/role workspace and super-admin role-assignment RPC path are also present.

These are real source-level workflows, **not proof** that the deployed database authorizes them correctly or that production data is complete. `ProtectedRoute`/admin UI access is not a substitute for server-side privilege enforcement.

### Release-critical limitations

- Several admin routes—including broad admin operations/analytics/settings and AI configuration—render planned-module placeholders or demo/static figures. They are not essential if excluded explicitly from V1.0.
- Question and PYQ creation/update paths span multiple Supabase requests; mock section/link updates also span multiple requests. A partial failure can leave content inconsistent.
- Bulk PYQ import is explicitly row-oriented/partial-success behavior. There is no verified atomic batch receipt/idempotency contract, so retries after uncertain disconnects can duplicate work.
- Some admin activity/audit logging is best effort from client flows and is not a substitute for a database-authoritative audit trail.
- **V1 status:** core authoring surfaces exist; release must wait for safe transaction boundaries, rollback/idempotency semantics, actual-role integration tests, and an owner-approved list of admin capabilities included in V1.

## 7. Backend and security blockers

### Evidence-based findings

| ID / severity | Finding, evidence, and actual status | Required action before release |
|---|---|---|
| **V1-SEC-01 — Critical** | **Numerical tolerance privacy.** Local migration `0015_phase5_column_privilege_lockdown.sql` includes a column-level `SELECT` grant for `authenticated` on `questions.numerical_tolerance` while intending to restrict table access. The existing deployed evidence report records owner-supplied production results: authenticated table-level SELECT false, `numerical_tolerance` column SELECT true; `anon` false/false; `service_role` true/true. It also records the authenticated column grant from `postgres`. Status: **VERIFIED IN LOCAL SQL**; production finding **DOCUMENTED ONLY (owner-supplied query evidence)**; full deployed effective grants **NOT VERIFIED**. RLS must not be assumed to block an allowed column privilege. | Establish the complete effective privilege graph (including table/column grants, PUBLIC, role inheritance, and `service_role`) using an authorized, least-privilege inspection path. Revoke unsafe access and re-grant only approved safe-column access; provide admin-only authoring through a secure authorized RPC. Test actual roles and effective privileges. This audit made no database connection/change. |
| **V1-SEC-02 — Critical** | **Mock publication consistency.** Local `0017_phase6_rls_and_mock_rpcs.sql` defines mock-attempt start behavior that counts linked questions without proving every referenced question is published. Student RLS can hide unpublished questions while the mock remains visible; the client may therefore load a partial exam. Status: **VERIFIED IN LOCAL SQL** and supported by P70-IR-09 local audit; **DEPLOYED STATE UNKNOWN**. | Enforce publication/eligibility consistency at the database transaction boundary (and protect concurrent publication changes); fail closed if any linked question is unavailable. Test with actual student/admin roles, hidden/unpublished links, and concurrent edits. |
| **V1-SEC-03 — Critical** | **Mutable historical attempt data.** Migrations `0004`, `0016`–`0018` define attempts/answers and some mock immutability protections, but no complete immutable question/answer-key snapshot boundary is present in `0001`–`0018`. Review paths rely on mutable source content; question relationships/cascades can damage historical context. Status: **VERIFIED IN LOCAL SQL**; deployed state **NOT VERIFIED**. | Snapshot the question, safe options, grading-relevant key/version, and relevant pattern at attempt creation/submission; define deletion/archive restrictions and retain historical review/score integrity. Add integration tests for edits, deletes, key rotation, and archived attempts. |
| **V1-SEC-04 — Critical** | **Non-atomic question/PYQ/mock authoring.** Source services/pages issue separate requests for related question, option, answer-key, PYQ metadata, section, and link writes. A later request failure can leave a partial record. Existing P70 readiness documentation confirms no common database-authoritative transaction/locking protocol. Status: **VERIFIED IN SOURCE**; **DOCUMENTED ONLY** by prior audit; deployed function coverage **NOT VERIFIED**. | Move each logical mutation to an authorized database transaction/RPC with constraints, locking, explicit validation, and all-or-nothing semantics where required. Preserve intended user-visible error messages and test rollback/race conditions. |
| **V1-SEC-05 — Critical** | **PYQ batch retry/idempotency.** `pyqService.ts` bulk import loops through rows and reports partial success; source/design evidence does not establish an actor-scoped batch receipt, uniqueness constraint, or safe replay protocol. Status: **VERIFIED IN SOURCE** for partial-success implementation; receipt/idempotency **NOT VERIFIED** in local/deployed implementation. | Keep per-row atomicity and approved partial-success behavior, but serialize a batch claim keyed at minimum by `(actor_id, batch_id)`, bind it to a payload hash, persist the original outcome, reject payload mismatch, and test concurrent requests/replay/disconnect/rollback. Do not equate retries with new imports. |
| **V1-SEC-06 — High** | **Historical expected-question-count provenance.** Local schema lacks the approved immutable `expected_question_count` provenance for mock attempts; displayed/result counts can be affected by missing/hidden linked questions. Status: **VERIFIED IN LOCAL SQL**; deployed state **NOT VERIFIED**. | Persist the expected count and pattern/question snapshot at the correct atomic transition. Define zero and unknown-count behavior explicitly; test migrated/legacy rows without fabricating counts. |
| **V1-SEC-07 — Critical** | **Deployed authorization/configuration and Phase 6 acceptance.** Local SQL and historical Phase 6 documents do not prove current production roles, RLS, grants, Storage, Auth settings, or schema. Existing deployed evidence is partial and used `postgres` in a read-only transaction, not a dedicated least-privilege inspector. Phase 6 live acceptance remains documented as outstanding. Status: **DOCUMENTED ONLY** / **DEPLOYED STATE UNKNOWN**. | Before release, obtain owner-authorized read-only deployed evidence and run a separately authorized least-privilege multi-user acceptance. Do not use privileged credentials to substitute for user-role tests. |
| **V1-SEC-08 — High** | **Route guards are not the security boundary.** `ProtectedRoute` and workspace logic enforce client navigation, but JavaScript can be bypassed. The real protection depends on grants, RLS, function authorization, and Storage policy. Status: **VERIFIED IN SOURCE** for client gating; deployed authorization **NOT VERIFIED**. | Test direct API/RPC/Storage access under `anon`, two distinct authenticated users, admin, and service roles as appropriate; verify cross-user isolation and least privilege. |

### Local database surface

Repository migrations `0001`–`0018` define core profiles, exam cycles/subjects/papers/syllabus, questions/options/answer keys, PYQs/attempts, materials/videos, notifications, student progress, practice sessions/answers, mock tests/sections/links/attempts/answers, RLS, grants, triggers, and RPCs. Relevant files include:

- [0004_content_and_assessments.sql](../supabase/migrations/0004_content_and_assessments.sql)
- [0006_row_level_security.sql](../supabase/migrations/0006_row_level_security.sql)
- [0009_phase3_rls_and_seed.sql](../supabase/migrations/0009_phase3_rls_and_seed.sql)
- [0015_phase5_column_privilege_lockdown.sql](../supabase/migrations/0015_phase5_column_privilege_lockdown.sql)
- [0016_phase6_mock_exam_system.sql](../supabase/migrations/0016_phase6_mock_exam_system.sql)
- [0017_phase6_rls_and_mock_rpcs.sql](../supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql)
- [0018_phase6_audit_remediation.sql](../supabase/migrations/0018_phase6_audit_remediation.sql)

This is **local SQL evidence only**. The report [PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md](./PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md) records partial owner-provided production observations and explicitly marks the complete migration history, schema, function/RPC security, PYQ receipt, snapshots, complete relationship graph, and full privilege inventory **NOT VERIFIED**. D7 collection is paused. No deployed comparison was attempted for this audit.

## 8. Content readiness assessment

- The local initial framework seed establishes a small exam-cycle/subject/syllabus framework; it is not evidence of production content volume.
- Local seed/presentation data explicitly leaves UGC NET/JRF 2027 official dates, eligibility and pattern fields pending official notification. `officialExamFramework.ts` also marks cycle-specific values as pending rather than fabricating them.
- `studentDemoData.ts` contains example progress, task, accuracy, PYQ totals, readiness, and mock results. These are non-production demo values and must not be used to imply that the selected subject has that corpus or that a user achieved those results.
- No source/migration evidence establishes a complete, verified Paper 1 + owner-selected Paper 2 set of syllabus coverage, explanations, materials, PYQs, MCQs, and balanced mock exams in the deployed database.
- Academic correctness requires source attribution, answer-key review, explanation review, content-status governance, and change history. Those must be operationally defined, not inferred from CRUD forms.

| Content need | Current assessment | Status |
|---|---|---|
| Paper 1 syllabus structure | Framework/model and source-level traversal exist; populated deployed completeness unknown | **VERIFIED IN SOURCE**; **DEPLOYED STATE UNKNOWN** |
| Selected Paper 2 syllabus | Subject is configurable, but this audit cannot establish which subject is selected or full coverage/quality | **NOT VERIFIED** |
| PYQ quantity and authenticity | Authoring/import paths exist; no deployed inventory or per-item source audit performed | **NOT VERIFIED** |
| MCQ coverage and explanations | Question schema/UI support broad formats; corpus size and review status unknown | **NOT VERIFIED** |
| Mock completeness and balance | Mock authoring/execution exists; invalid link publication state is a blocker | **VERIFIED IN SOURCE/LOCAL SQL** for workflow risk; actual inventory **NOT VERIFIED** |
| Official 2027 notices | Source intentionally keeps cycle-dependent facts pending official NTA bulletin | **VERIFIED IN SOURCE**; current official content **NOT VERIFIED** |

## 9. PWA and deployment assessment

### PWA/offline

- `vite.config.ts` configures the PWA plugin and generated manifest/service worker; `src/main.tsx` registers it. `index.html` and `public/` contain app-shell assets; `public/_redirects` supplies an SPA fallback for compatible hosting.
- Existing configuration precaches static build assets and applies network-oriented strategies to Supabase requests; static external fonts have a separate cache strategy. This is not a cache of student records or a general offline database.
- Narrow local draft/autosave handling in practice/mock paths does not prove durable, encrypted offline storage or complete conflict-safe synchronization.
- No broad offline authentication, study materials, answer submission, or server-data sync guarantee is established.
- Historical Phase 6 PWA documentation reports a generated worker and shell checks, but installation on the owner’s physical devices was not performed in this audit.

### Production deployment

- `package.json` exposes `build`, `lint`, `test`, and Vite dev/preview scripts. The production build runs TypeScript project build then Vite.
- Required public Supabase URL/key configuration is read by the Supabase client. Actual production environment values and secret handling are not inspected or disclosed here.
- No repository-hosting workflow file or hosting-provider configuration was found in the inspected paths; `public/_redirects` alone does not establish a production deployment pipeline, headers, CSP, cache policy, domain, environment settings, rollback, or monitoring.
- Production readiness requires a reproducible documented deploy, environment validation without logging secrets, SPA fallback, HTTPS/security headers, PWA install testing, and post-deploy smoke checks. **DEPLOYED STATE UNKNOWN.**

## 10. Engineering quality and test evidence

### Repository-visible tooling

- `package.json` defines Vitest (`npm test`), Oxlint (`npm run lint`), and a TypeScript + Vite production build (`npm run build`).
- Source test inventory currently contains 21 `*.test.*` files across `src/lib`, `src/services`, and `src/pages`. Tests include pure logic, mocked Supabase services, route/page tests, autosave, dashboard, and mock simulator coverage.
- No PostgreSQL integration harness or credible actual-role/concurrency test environment is established in the inspected source/docs. The local SQL RLS verification script was not run; it is not treated as deployed or complete database proof.
- No dedicated Playwright/Cypress E2E suite or CI workflow was found in the inspected repository paths. A prior browser-based report is historical documented evidence and not a repeatable current CI gate.
- Package dependency health/security was not audited. This report does not claim packages are vulnerability-free.

### Previously recorded checks (not executed in this audit)

The latest examined Phase 7 remediation documentation records a **serial** Vitest run of `npm.cmd test -- --maxWorkers=1 --no-file-parallelism` with 21 files / 121 tests passing; TypeScript check passed; lint exited successfully with three warnings and zero errors; and production build succeeded with 3649 modules transformed and 31 PWA precache entries, with an existing generated chunk-over-500-KB advisory. These are **DOCUMENTED ONLY** historical results. They are not a current audit run and do not establish PostgreSQL, deployed-role, RLS, production, or live user acceptance.

The repository README’s older `70/70` and `15/15` test summary is stale relative to later Phase 7 records and the currently discovered 21 test files. The later documented 121-test result should be treated as the more recent written result, but neither result was rerun.

| Quality area | Audit conclusion |
|---|---|
| TypeScript | TypeScript project configuration and types exist. Prior pass is **DOCUMENTED ONLY**; not checked here. |
| Lint | Oxlint exists. Prior pass with three warnings is **DOCUMENTED ONLY**; not run here. |
| Unit/component tests | 21 test files found; prior 121-test pass **DOCUMENTED ONLY**; not run here. |
| PostgreSQL/RLS/privilege integration | No established integration harness found; release blocker. |
| E2E/authenticated live acceptance | Prior Phase 6 acceptance remains outstanding in project records; not run here. |
| Build/PWA output | Prior successful build **DOCUMENTED ONLY**, includes chunk-size advisory; not built here. |
| Performance/accessibility | No new measurement; **NOT VERIFIED**. |
| Dependency vulnerability status | Not scanned; **NOT VERIFIED**. |

## 11. V1.0 release scope

The following is an audit recommendation based on the stated owner priorities. It does not authorize implementation.

| Classification | Features and rationale |
|---|---|
| **RELEASE REQUIRED** | Secure registration/login/logout/password recovery; persistent session and protected student routes; real-data student dashboard; Paper 1 and the owner-selected Paper 2; syllabus/progress; usable materials/videos; PYQ solving; MCQ practice; timed mock exams; accurate scoring/explanations/history; essential admin content authoring; usable desktop/mobile UI; installable PWA; release deployment/monitoring and user support basics. |
| **SECURITY BLOCKER** | Numerical-tolerance privacy and complete effective privilege remediation; fail-closed mock publication integrity; immutable attempt/question/key snapshots and historical deletion protections; database-authoritative atomic question/PYQ/mock writes; actor-scoped PYQ batch idempotency; expected-count provenance; actual-role RLS/grant/RPC/Storage validation; outstanding live acceptance. Do not waive these to meet a date. |
| **FUNCTIONALITY BLOCKER** | Any required student flow that cannot reliably load/submit/review data under real accounts; partial mock question delivery; incorrect Paper 1/Paper 2 attribution; incomplete required admin CRUD. Planner/revision placeholders are not blockers only if explicitly excluded from the initial V1 scope. |
| **CONTENT REQUIRED** | Curated and reviewed Paper 1 plus the selected Paper 2 syllabus, sufficient authentic PYQs, practice questions and explanations, useful study materials, balanced mock content, accurate source citations, and a clear pending-notice process for official 2027 facts. No minimum content volume is asserted without owner approval. |
| **RELEASE OPTIONAL** | Persistent planner and richer revision scheduling if the owner accepts a first release without them; advanced dashboard analytics beyond trustworthy basic progress; push notifications; richer personalization; advanced admin reporting. |
| **POSTPONE TO FUTURE VERSION** | Optional AI features, advanced automation, advanced user-management workflows beyond the small owner/admin needs, general offline data sync, complex analytics/benchmarking, and unneeded platform integrations. |

**Non-negotiable:** answer correctness, score accuracy, academic record integrity, privacy, and authorization cannot be downgraded or hidden to reduce scope.

## 12. Critical blockers and recommended implementation sequence

### Critical blockers

1. **Effective answer-key/tolerance access** is unsafe in local SQL and is reported exposed in owner-supplied production query evidence.
2. **Mock attempts can be incomplete or inconsistent** where a published mock links to questions students cannot see.
3. **Historical attempts are not protected by a complete immutable snapshot contract**; source edits/deletes can undermine review and score provenance.
4. **Related admin writes are not transactionally atomic**; partial data can be left behind.
5. **PYQ bulk import has no verified idempotent batch claim/replay protocol**, even though partial success is existing behavior.
6. **Expected-question-count provenance is absent from the local schema design**, and zero/unknown/legacy semantics remain unresolved.
7. **No reproducible PostgreSQL integration gate** proves grants, RLS, RPC authorization, race handling, rollback, multi-user isolation, or historical integrity.
8. **Live production correctness and Phase 6 acceptance are unverified**; local migration text is not deployed evidence.
9. **Selected Paper 2 and sufficient reviewed content are not established**.

### Proposed sequence (approval and evidence gates required)

1. **Freeze V1 acceptance criteria and content scope.** Record selected Paper 2, required content floors and sources, demo-mode boundaries, and which unfinished planner/admin features are excluded. This resolves scope before building to an unstated target.
2. **Obtain authorized deployed-state evidence.** Compare migration history/schema and effective privileges/RLS/functions/storage to local migration intent using an approved least-privilege read-only process. D7 is paused; obtain explicit authorization before resuming.
3. **Implement security/data-integrity design only after approval.** Address tolerance access, publication consistency, snapshot/archive/history, expected count, transaction boundaries, and PYQ idempotency as one coherent database/app contract. Keep migrations `0001`–`0018` immutable; migration `0019` is unauthorized until separately approved.
4. **Build a reproducible PostgreSQL integration harness.** Exercise actual roles, RLS/grants, function security, multi-user isolation, hidden/unpublished mock questions, concurrent attempts/authoring/imports, idempotent replay, payload mismatch, failure rollback, zero/unknown counts, and historical snapshot/deletion behavior.
5. **Adapt application write/read flows to the approved database contracts.** Preserve understandable partial-success reporting where approved; ensure submitted results/reviews use immutable historical data.
6. **Prepare and quality-check academic content.** Populate selected Paper 2 and Paper 1 with citations, verified answer keys/explanations and approved volume; confirm official 2027 notices remain explicitly pending until published.
7. **Close essential UX/admin gaps.** Fix required error/empty/loading states and actual admin daily-use operations. Either implement planner/revision or explicitly exclude it from V1.0.
8. **Validate PWA and deployment.** Test install and update on supported desktop/mobile browsers; check shell behavior without network, online recovery, production env configuration, headers, SPA fallback, rollback, and monitoring.
9. **Final release acceptance.** Run targeted and full tests, typecheck, lint, production build, PostgreSQL integration, and authenticated multi-user E2E/live acceptance; capture reproducible evidence and owner sign-off. None of these gates is satisfied by this audit alone.

## 13. Features to postpone

- AI generation/recommendation features and AI admin configuration.
- Advanced analytics, percentile prediction, cross-user benchmarking, and sophisticated readiness estimates.
- General offline content storage/synchronization and conflict resolution.
- Advanced admin dashboards, automations, bulk operations beyond the safe PYQ workflow, and broad user-management tooling.
- Persistent study planning and spaced-revision workflows **only if** the owner accepts their exclusion from initial V1. They are not complete today and demo task cards must not be represented as implemented planner functionality.

## 14. Final release readiness verdict

**NETPrep V1.0 is NOT READY for release or for trusted personal exam-record use based on the evidence available in this audit.**

The repository contains meaningful implementations of the principal student and admin workflows, but the security and academic-data integrity requirements are not met by evidence: a sensitive column grant is present in local SQL and reported in owner-supplied production evidence; mock question visibility can diverge from linked exam content; immutable historical snapshots and expected-count provenance are missing from the local schema; authoring writes are multi-request; PYQ batch idempotency is not established; and deployed role/RLS/RPC/Storage state plus live acceptance remain incomplete.

This is a release-readiness verdict, not a declaration that all source-level functionality is broken. No current tests/builds were run, and no production environment was accessed. The next task should be **owner review and approval of the V1 scope and the security/data-integrity remediation implementation plan**, followed by separately authorized deployed-state evidence collection. Do not start implementation or migration work solely on the basis of this audit.

### Owner decisions still required

1. Which Paper 2 subject is the V1 target, and what minimum reviewed content volume/source policy is acceptable?
2. Are persistent study planning and spaced revision excluded from the first V1 release?
3. What exact owner/admin capabilities are essential on day one, and who will operate them?
4. What browsers/devices and offline/install behavior define PWA acceptance?
5. What production inspection identity and approval process may be used to resume D7 without using a privileged role as a substitute for least privilege?
6. What rollback/archive and retention policy should preserve historical attempts, questions, answers, scores, and audit history?
7. Is the owner authorizing implementation planning/execution for the listed security/data-integrity blockers? This audit itself does not authorize it.

## 15. Git preservation and audit actions

### Baseline before report creation

Captured on 2026-12-21:

- `git status --short`: empty.
- Staged paths: `0`.
- Tracked unstaged paths: `0`.
- Untracked paths: `0`.
- Staged diff SHA-256: `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` (empty diff).
- Migration worktree changes: none.
- Requested report existed before this audit change: no.

### Audit actions

- Added only this requested documentation file.
- Did not modify application source, SQL, migrations `0001`–`0018`, create migration `0019`, connect to Supabase, run SQL/database operations, run tests/build/lint, change environment/credentials, stage/unstage, commit, push, reset, rebase, clean, or stash.
- Final status, staged fingerprint, report SHA-256, line count, and whitespace/newline checks are recorded in the task completion response after read-only verification.
