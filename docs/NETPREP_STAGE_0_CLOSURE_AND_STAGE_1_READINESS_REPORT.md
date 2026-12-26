# NETPrep — Stage 0 Closure Verification & Stage 1 Readiness Audit Report

**Audit Date:** 2026-12-24  
**Repository:** `adityaraj-projects/UGCNETPrep`  
**Branch / HEAD SHA:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`)  
**Audit Mode:** **STRICT READ-ONLY DOCUMENTATION, GIT & MIGRATION PRESERVATION AUDIT**  
*(Zero application source, SQL migrations, test suites, build commands, Supabase connections, or Git mutations executed.)*

---

## 1. Executive Verdict

### **STAGE 0 DOCUMENTATION CLOSED WITH MINOR RECONCILIATION ITEMS; STAGE 1 DEPLOYED INSPECTION READY CONDITIONALLY PENDING OWNER ACCESS PREREQUISITES**

1. **Stage 0 Closure (`OD-01`–`OD-11`):** All 11 owner decisions (`OD-01` through `OD-11`) are accurately recorded in the Stage 0 Owner Decision Register of [NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md#L23-L41). However, five cross-document contradictions and stale status records remain across the broader `docs/` set and must be reconciled cleanly so implementers and reviewers follow one unambiguous V1.0 specification.
2. **Migration Preservation (`0001`–`0018`) & `0019` Authorization Gate:** Verified byte-for-byte via Git blob hashes (`git rev-parse HEAD:<file>` vs `git hash-object <file>`) that all **18** checked-in migrations (`0001`–`0018`, including `0015_phase5_column_privilege_lockdown.sql`) match `HEAD` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`) with `MATCH = True`, migration `0019` **does not exist**, and migration `0019` remains **strictly unauthorized**.
3. **Stage 1 Readiness (`DEPLOYED STATE UNKNOWN`):** The existing owner-supplied evidence in [PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md) confirmed an effective `authenticated` `SELECT` privilege on `questions.numerical_tolerance` but ran under privileged `postgres` (`BYPASSRLS = true`) with cropped role-membership edges and illegible RLS policy text. Stage 1 is **not authorized to begin** until the owner provisions a dedicated **least-privilege, read-only database inspection path** (zero `service_role`, zero DDL/DML/RPC execution) and supplies explicit Stage 1 authorization plus the staging/policy dispositions listed in Section 7.

---

## 2. Owner Decision Verification Matrix (`OD-01` – `OD-11`)

Every decision in the Blueprint (`L27–40`) was cross-checked against [NETPREP_V1_RELEASE_READINESS_AUDIT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_READINESS_AUDIT.md), [NETPREP_COMPLETE_PRODUCT_ROADMAP.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md), and the application routes in [App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx).

| ID | Owner-Approved Decision Summary | Verified Where Documented | Cross-Document / App Alignment Status |
|---|---|---|---|
| **OD-01** | Initial Paper 2 target is **Computer Science and Applications (UGC NET Subject Code 87)**; architecture remains configurable for additional subjects. | Blueprint (`L29`, `L49`, `L96–105`, `L201`, `L249`, `L283`) | **Verified & Aligned.** Must verify during Stage 5/6 that code `87` is seeded as data only, without hardcoding inside routes or scoring logic. |
| **OD-02** | **Personal-use V1.0 first**; public launch requires a separate future approval gate. | Blueprint (`L30`, `L187–194`, `L269`, `L293`) | **Verified & Aligned.** Clear two-tier gate distinction (Personal V1.0 vs. Public V2.0). |
| **OD-03** | **Study Planner, Spaced Revision, advanced analytics, AI features, push notifications, and advanced automation are excluded from V1.0.** | Blueprint (`L31`, `L56–59`, `L167`, `L286`); Audit (`L86–91`, `L265–272`) | **Documented in Blueprint; Conflict in Legacy Roadmap Docs.** Blueprint checks this off cleanly; however, [NETPREP_COMPLETE_PRODUCT_ROADMAP.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md) (`Phases 7.1–11.0`) and [PHASE_7_1_GATE_STATUS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_GATE_STATUS.md) still treat `Phase 7.1` / downstream productivity as next up without noting their V1.0 deferral. Also note placeholder routes (`/student/planner`, `/student/revision`) still exist in [App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx#L122-L130). |
| **OD-04** | **Official syllabus as source of truth**; authentic PYQs, verified keys, topic MCQs, explanations, mocks; mandatory Admin review before publication; no fabricated content or hidden gaps. | Blueprint (`L32`, `L87–108`, `L284`); Audit (`L163–178`, `L233`) | **Verified & Aligned.** Cycle-dependent 2027 facts remain pending NTA notice; local seed does not count as V1 content volume. |
| **OD-05** | **Essential Admin scope** includes dashboard, syllabus, materials, videos, question bank, PYQ management, mock management, content review, essential user access controls, and audit history. | Blueprint (`L33`, `L52`, `L77–86`, `L285`); Audit (`L120–132`, `L230`) | **Verified in Docs; Placeholder Routes Present.** `/admin/operations`, `/admin/analytics`, `/admin/settings`, and `/admin/ai-config` exist as planned-module views in [AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx); audit history must move from best-effort client writes (`V1-SEC-04` / Audit `L131`) to database-authoritative logging. |
| **OD-06** | **Private-first access:** strict student isolation; no self-promotion; authorized role assignment only; demo/real separation; **public registration disabled initially.** | Blueprint (`L34`, `L47`, `L73`, `L189`, `L289`) | **INTERNAL CONTRADICTION IDENTIFIED.** Blueprint Section 3 #1 (`L64`) says *"A student can register, sign in, sign out..."* and Section 9 (`L159`) says *"signup/confirmation as configured"*, conflicting with Section 3 #10 (`L73`) and `OD-06` (*"public registration is disabled initially"*). Also, `/register` remains publicly routed in [App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx#L105). |
| **OD-07** | **Regular backups and recovery points**, test restoration, protect backups, and document retention. | Blueprint (`L35`, `L182`, `L257`, `L288`) | **Verified & Aligned.** Must be verified operationally in Stage 7 before Stage 8 production promotion. |
| **OD-08** | **Promotion path:** Local Development → Private Staging → Production V1.0; verify migrations in staging first; backup & rollback ready before production. | Blueprint (`L36`, `L183`, `L257`, `L288`) | **Verified in Docs; Missing Staging Infrastructure.** Repository currently links a single project ref (`rafoyxeodoawqbdhfdgb`, reported as `PRODUCTION`). Provisioning/confirming a dedicated **Private Staging** Supabase + hosting target is needed before Stage 4/7. |
| **OD-09** | **All 10 Paper 1 units and all 10 Paper 2 (Subject 87) units** covered with topic notes, PYQs, MCQs, explanations, and full-length mocks; gaps disclosed transparently. | Blueprint (`L37`, `L49`, `L89–108`, `L249–253`, `L283`) | **Verified & Aligned.** Requires a unit × topic × content-type coverage matrix in Stage 6. |
| **OD-10** | **Compatibility matrix:** Windows Chrome/Edge, Android Chrome, Android PWA (responsive layout, install, updates, session persistence, network interruption). | Blueprint (`L38`, `L173–176`, `L257`, `L287`) | **Verified & Aligned.** Headless Chromium PWA/responsive reports (`2026-12-16`) exist historically; physical Android device QA remains unverified. |
| **OD-11** | **Immutable historical attempts:** separate student presentation snapshots from protected grading snapshots; preserve historical scores/answers; never fabricate legacy evidence or silently regrade. | Blueprint (`L39`, `L71`, `L118`, `L134–135`, `L162`, `L290`) | **Verified & Aligned.** Matches Revision 5 design in `docs/PHASE_7_0_P70_IR_09_REMEDIATION_PLAN.md`. |

---

## 3. V1.0 Scope, Deferred Capabilities & Paper 1 / Paper 2 (Code 87) Verification

### 3.1 Included in V1.0 Personal Release (Verified Scope)
- Public informational pages (`/`, `/about`, `/features`, `/exam-info`) and private-first Supabase authentication + password recovery (without open public signup initially per `OD-06`).
- Real-data Student Dashboard (no demo metrics in live mode) + Paper 2 subject configuration (via existing modal until `/student/settings` is built post-V1).
- All **10 Paper 1 units** and all **10 Paper 2 units (Subject Code 87 — Computer Science & Applications)** with configurable subject schema/UI preserved.
- Published Study Materials (private signed URLs), official YouTube embeds, bookmarks/progress, authentic PYQs, 7/9-format MCQ practice, timed NTA mocks, immutable post-attempt scorecards/reviews, and basic in-app notifications.
- Essential Admin CRUD & review/publication workflows + installable desktop/mobile PWA app-shell.

### 3.2 Explicitly Excluded / Deferred Beyond V1.0 (`OD-03`, `OD-05`)
- `/student/planner`, `/student/revision`, `/student/settings` (`Phase 7.1`, blocked on `P71-SEC-01`–`09` and unauthorized `0019`).
- Advanced composite analytics/readiness (`Phase 7.4` Explainable Exam Readiness), Cohort Admin Analytics (`/admin/analytics`), Admin Operations templates (`/admin/operations`), runtime `profiles.is_active` enforcement & Admin Settings (`/admin/settings`), Web Push notifications / Supabase Edge Functions, general offline IndexedDB learning sync, AI Doubt/Generation (`/admin/ai-config`), and open public self-registration (`V2.0` Public Launch Gate).

### 3.3 Paper 1 & Paper 2 (Code 87) Content Coverage Check
- **Verified in docs/source:** Schema (`exam_subjects`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics`) is fully configurable (`OD-01`). Local `0007`/`0009`/`0011` migrations seed only structural framework rows (`1` cycle, `2` subjects, `2` papers, `4` material categories). Official 2027 NTA notices remain pending official notification (`OD-04`).
- **Missing today:** Verified syllabus unit/topic entries, topic-wise notes/PDFs, authentic PYQs, verified keys/explanations, and balanced full-length mocks for all 10 Paper 1 units and all 10 Code 87 Paper 2 units (`Stage 6`).

---

## 4. Documentation Consistency Findings (Missing, Ambiguous, or Contradictory Items)

| Finding ID | Affected Documents & Locations | Exact Issue / Contradiction | Recommended Documentation Resolution |
|---|---|---|---|
| **DOC-CON-01** *(Contradiction)* | [NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md#L34) (`OD-06`, `L47`, `L73`, `L189`, `L289`) vs. Blueprint (`L64`, `L159`) & [App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx#L105) | Section 3 #1 states *"A student can register..."* while `OD-06`, Section 2, Section 3 #10, Section 11, and Section 13 enforce **"public registration is disabled initially"**. | Update Section 3 #1 & Section 9 wording to *"owner-provisioned / invite-gated account creation (`public self-signup disabled for initial V1.0`)"*, and disable/gate `/register` + GoTrue signup in Stage 5. |
| **DOC-CON-02** *(Traceability Mismatch)* | [NETPREP_V1_RELEASE_READINESS_AUDIT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_READINESS_AUDIT.md#L138-L148) (`V1-SEC-01`–`08`) vs. Blueprint (`L110–123`, `V1-SEC-01`–`06`) vs. [PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md#L171-L180) (`Blockers 1–6`) | The Audit defines 8 numbered blockers (`V1-SEC-01`–`08`), while Blueprint Section 6 tables only `V1-SEC-01`–`06` and merges `V1-SEC-07` & `08` into prose (`L123`). Meanwhile P70-IR-09 Evidence maps Blockers 1–6 differently. | Standardize one unified traceability ID matrix (`V1-SEC-01`–`08` + `BLK-01`–`07` + `P70-IR-09`) before Stage 2 design sign-off. |
| **DOC-CON-03** *(Track Divergence)* | [NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md) (`Stages 0–8`) vs. [NETPREP_COMPLETE_PRODUCT_ROADMAP.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md) (`Phases 7.1–11.0`) & [PHASE_7_1_GATE_STATUS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_GATE_STATUS.md) | The Blueprint defers `Phase 7.1`–`7.4` and `8.x`–`11.0` after Personal V1.0 (`Stages 1–8`), whereas the pre-existing Roadmap and Phase 7.1 Gate Status still frame `Phase 7.1` (`P71-SEC-01`–`09`) as the next track after Phase 6/7.0. | Cross-link the two tracks explicitly: **Track A (V1.0 Personal Release = Blueprint Stages 1–8)** precedes **Track B (Post-V1.0 Productivity & Public Release = Roadmap Phases 7.1–11.0)**. |
| **DOC-CON-04** *(Unresolved Policy Detail)* | [PHASE_7_0_P70_IR_09_BLOCKER_RESOLUTION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_BLOCKER_RESOLUTION_PLAN.md#L91) (`L91`, Blocker 1) vs. Blueprint (`L116`, `OD-01`–`11`) | `OD-01`–`OD-11` do not explicitly confirm whether `numerical_tolerance` must be hidden across *all* practice/PYQ/mock surfaces (recommended default: private, not exposed to students in cards or review JSON). Also Blueprint Section 4 #5 (`L83`) + Stage 0 do not finalize whether `V1-SEC-05` keeps partial row outcomes with idempotent batch replay or switches to all-or-nothing batches. | Record owner sign-off on both policy questions (`numerical_tolerance` privacy across all surfaces + PYQ batch partial-success vs atomic policy) prior to Stage 2 closure. |
| **DOC-CON-05** *(Stale Counts / Git Context)* | [README.md](file:///c:/Users/LALIT/Desktop/NETPrep/README.md#L99), [NETPREP_V1_RELEASE_READINESS_AUDIT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_READINESS_AUDIT.md#L209), [PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md#L211-L216) | `README.md` cites outdated `70/70` tests across `15/15` files; the Readiness Audit cites `121` tests across `21` files (previous turn verified `21` files / `126` tests actually passing on `10c9bce`). Also `P70-IR-09` evidence/audit reports reference `60` staged paths + dirty `0015` EOF diff, which have since been committed in `10c9bce`. | Note historical timestamps when reading older docs; keep current baseline anchored to commit `10c9bce`. |
| **DOC-CON-06** *(Minor Terminology)* | [PHASE_7_0_P70_IR_09_IMPLEMENTATION_READINESS_AUDIT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_IMPLEMENTATION_READINESS_AUDIT.md#L98) vs. `README.md` (`L25`) | UI copy often refers to "7 question formats", while `0001` + `0010` enums define `9` types (`7` base + `sequence_ordering` + `numerical`). | Ensure Stage 2 snapshot/grader contracts cover all `9` database `question_type` enum values (`types.ts:L70-80`). |

---

## 5. Security Blocker Tracking & Dependencies

### 5.1 V1.0 Blockers (`V1-SEC-01` – `V1-SEC-08`)

| ID | Severity | Title & Verified Local Evidence | Current Status | Required Stage |
|---|---|---|---|---|
| **V1-SEC-01** | **Critical** | `authenticated` holds column `SELECT` on `questions.numerical_tolerance` (`0015_phase5_column_privilege_lockdown.sql`; owner-reported Production evidence shows `authenticated` column `SELECT = true`); client projections request it. | **OPEN (Confirmed Exposure)** | Stage 1 (ACL/role-edge inventory) -> Stage 2 -> Stage 4/5 |
| **V1-SEC-02** | **Critical** | `start_mock_attempt` (`0017`) counts linked questions without verifying `questions.status = 'published'`, while RLS hides unpublished rows (`P70-IR-09`). | **OPEN** | Stage 1 -> Stage 2 -> Stage 4/5 |
| **V1-SEC-03** | **Critical** | Historical mock attempts lack immutable per-attempt question/option presentation snapshots & protected answer-key snapshots; key/option edits & cascades (`ON DELETE CASCADE`) risk review fidelity. | **OPEN** | Stage 1 -> Stage 2 -> Stage 4/5 |
| **V1-SEC-04** | **Critical** | Question, PYQ, and Mock sections/links writes execute across multiple non-atomic PostgREST calls without parent-row locking (`questions` / `mock_tests`). | **OPEN** | Stage 2 -> Stage 4/5 |
| **V1-SEC-05** | **Critical** | Bulk PYQ import loops row-by-row without actor-scoped `(actor_id, batch_id)` idempotency receipts or payload-hash replay checks. | **OPEN** | Stage 2 -> Stage 4/5 |
| **V1-SEC-06** | **High** | Mock attempts lack immutable `expected_question_count` provenance & explicit legacy handling (`verified`, `invalid_legacy_zero`, `incomplete_legacy`). | **OPEN** | Stage 1 -> Stage 2 -> Stage 4/5 |
| **V1-SEC-07** | **Critical** | Full deployed schema, migration ledger, effective grants, RLS policies, functions, Storage, and Phase 6 live multi-user acceptance (`BLK-01`–`07`) remain unverified end-to-end. | **OPEN** (`Phase 6` Conditionally Approved only) | Stage 1 -> Stage 3 -> Stage 7/8 |
| **V1-SEC-08** | **High** | Client route guards (`ProtectedRoute`) cannot enforce security; direct REST/RPC/Storage privilege checks across `anon`, Student A, Student B, and Admin lack an automated PostgreSQL integration harness. | **OPEN** | Stage 3 -> Stage 4 -> Stage 7 |

### 5.2 Phase 6 Acceptance & Phase 7.1 Dependency Verification
- **Phase 6 Live Acceptance (`BLK-01`–`07`):** Still **PENDING** ([PHASE_6_FINAL_ACCEPTANCE_DECISION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_FINAL_ACCEPTANCE_DECISION.md), [PHASE_6_REMAINING_BLOCKERS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_REMAINING_BLOCKERS.md)). Anonymous REST rejections and headless Chromium PWA checks passed historically, while real live DB ledger verification (`BLK-01`), live authenticated multi-user isolation (`BLK-02`–`07`), and physical mobile device PWA install remain open and map cleanly into Stages 1, 3, and 7–8.
- **Phase 7.1 Gate Dependencies (`P71-SEC-01`–`09`):** Phase 7.1 remains **BLOCKED** and migration `0019` remains **NOT AUTHORIZED** ([PHASE_7_1_GATE_STATUS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_GATE_STATUS.md)). Because Stage 0 Owner Decision `OD-03` excludes Study Planner, Revision, Settings-driven productivity, and advanced analytics from V1.0, Phase 7.1 stays paused until after V1.0 (`V1-SEC-01`–`08` take precedence for forward migration design).

---

## 6. Git & Migration Preservation Evidence

### 6.1 Migration Integrity (`0001` – `0018` & Absence of `0019`)
Verified against `HEAD` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`):
- **Migration Count on Disk:** `18` (`0001_extensions_and_types.sql` through `0018_phase6_audit_remediation.sql`).
- **`0019*` Existence Check:** `False` — **Migration `0019` does NOT exist and remains STRICTLY UNAUTHORIZED.**
- **`git -c core.autocrlf=false diff HEAD -- supabase/migrations`:** **Empty output** (note that even the pre-existing `0015` EOF newline diff recorded on Dec 18 was committed in `10c9bce`).

| Migration File | `HEAD` Git Blob OID | Working-Tree `git hash-object` | Identical |
|---|---|---|---|
| `0001_extensions_and_types.sql` | `506802c5a068075c6d4237bc15eab23c73082a3c` | `506802c5a068075c6d4237bc15eab23c73082a3c` | **True** |
| `0002_users_and_rbac.sql` | `01ef128bb02a3d10b95d0dc44fc64c2fe18e93e5` | `01ef128bb02a3d10b95d0dc44fc64c2fe18e93e5` | **True** |
| `0003_examination_and_syllabus.sql` | `84652775403a1af4500857bd7de58e7d5d6b83ac` | `84652775403a1af4500857bd7de58e7d5d6b83ac` | **True** |
| `0004_content_and_assessments.sql` | `36ce0c21102645998f28aba7ef79de975765f9ab` | `36ce0c21102645998f28aba7ef79de975765f9ab` | **True** |
| `0005_student_progress_notifications_audit.sql` | `bdc5906e5d3e730190f6740a4708958a76cccddc` | `bdc5906e5d3e730190f6740a4708958a76cccddc` | **True** |
| `0006_row_level_security.sql` | `5fe97c034e1eae2abe36dc18139d4e1ceef02dcd` | `5fe97c034e1eae2abe36dc18139d4e1ceef02dcd` | **True** |
| `0007_seed_initial_framework.sql` | `7909cf5f6f5f1e850d98cd625577bd17dc6c4b4a` | `7909cf5f6f5f1e850d98cd625577bd17dc6c4b4a` | **True** |
| `0008_phase3_eligibility_patterns_progress.sql` | `80aa0c65198fe356a310b0238037666cbd243914` | `80aa0c65198fe356a310b0238037666cbd243914` | **True** |
| `0009_phase3_rls_and_seed.sql` | `84d873ac539bf2ec67f7de9076cc0af0e066ce60` | `84d873ac539bf2ec67f7de9076cc0af0e066ce60` | **True** |
| `0010_phase4_materials_youtube_pyq.sql` | `0e379bfb553bcbcff510586b4850edd6c55cd342` | `0e379bfb553bcbcff510586b4850edd6c55cd342` | **True** |
| `0011_phase4_rls_storage_rpc.sql` | `4ed2a83e2fe2aa54518085b1917f2cb79975ec47` | `4ed2a83e2fe2aa54518085b1917f2cb79975ec47` | **True** |
| `0012_phase5_question_bank_practice_engine.sql` | `7a50058a05a067f96390cc6b745299c981291f53` | `7a50058a05a067f96390cc6b745299c981291f53` | **True** |
| `0013_phase5_rls_and_practice_rpcs.sql` | `97a4d4cbe1f1764573c46d7ab9950b15cbc61600` | `97a4d4cbe1f1764573c46d7ab9950b15cbc61600` | **True** |
| `0014_phase5_hardening.sql` | `5118b1635b234b0c75e313b83df98f2a157de00b` | `5118b1635b234b0c75e313b83df98f2a157de00b` | **True** |
| `0015_phase5_column_privilege_lockdown.sql` | `c10c0f08aa04c4c2eab7b732c6f6328d25f24eb6` | `c10c0f08aa04c4c2eab7b732c6f6328d25f24eb6` | **True** |
| `0016_phase6_mock_exam_system.sql` | `c84080d2319652b8907c3bff1e92164255703fe1` | `c84080d2319652b8907c3bff1e92164255703fe1` | **True** |
| `0017_phase6_rls_and_mock_rpcs.sql` | `64c0e9a26f49a9b5ea4213dbb25aec290568226c` | `64c0e9a26f49a9b5ea4213dbb25aec290568226c` | **True** |
| `0018_phase6_audit_remediation.sql` | `9deda444fe510482920cf7db6d50ad751fbbabfb` | `9deda444fe510482920cf7db6d50ad751fbbabfb` | **True** |

---

## 7. Stage 1 Access Prerequisites & Missing Pre-Stage-1 Evidence

Based on [PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md#L182-L195) (`Section 11`) and [PHASE_7_0_P70_IR_09_BLOCKER_RESOLUTION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_P70_IR_09_BLOCKER_RESOLUTION_PLAN.md#L101-L130) (`Section 4`):

### 7.1 Mandatory Technical Access Requirements for Future Stage 1 Inspection
1. **Dedicated Least-Privilege Read-Only Role:** Create/authorize a non-superuser, `NOBYPASSRLS`, read-only PostgreSQL inspection identity (`default_transaction_read_only = on`) scoped to catalog metadata and aggregate reconciliation only. Never use `service_role` or privileged `postgres` as proof of least-privilege inspection.
2. **Explicit Operator Window & Target Confirmation:** Confirm target Supabase project identity (`rafoyxeodoawqbdhfdgb`, branch `main`, environment `PRODUCTION`) and verify connection parameters securely outside repository files/logs.
3. **Zero Side Effects:** Prohibit all `DDL`, `DML`, business RPC execution, migration runs, and repairs during Stage 1.
4. **Aggregate-Only Data Hygiene:** All row/anomaly reconciliation queries must return **aggregate counts or safe object IDs only** — zero student emails, zero PII, zero student answers, and zero answer-key content in inspection outputs.

### 7.2 Missing Evidence Required From Stage 1 Before Stage 2 Design Can Finalize
1. **Migration Ledger vs Live Schema Diff:** Complete `supabase_migrations.schema_migrations` export and catalog schema dump (`tables`, `columns`, `types`, `defaults`, `constraints`, `ON DELETE` rules, partial/unique indexes) compared object-by-object against `0001`–`0018`.
2. **Runtime & Extensions:** Exact deployed PostgreSQL major/minor version, installed extensions (`pgcrypto`, `uuid-ossp`, etc.), and default transaction isolation level.
3. **Complete Role Membership Graph & ACL Inventory:** Full uncropped `pg_auth_members` edges (`member`, `roleid`, `inherit_option`, `set_option`, `admin_option`), effective schema/table/column privileges (`has_table_privilege`, `has_column_privilege`, `aclexplode`) across `PUBLIC`, `anon`, `authenticated`, `service_role`, `postgres`, and function/table owners across all `50` tables & `21` functions.
4. **Complete Uncropped RLS Policy Inventory:** Full `pg_policies` (`policyname`, `cmd`, `roles`, `qual`, `with_check`) and `relrowsecurity` / `relforcerowsecurity` across every relevant table (including `mock_tests`, `mock_test_questions`, `test_attempts`, `test_answers`, `questions`, `question_options`, `question_answer_keys`, `previous_year_questions`, `pyq_attempts`, `practice_sessions`, `practice_session_answers`, `study_materials`, and `storage.objects`).
5. **Function & Trigger Security Inventory:** Full `pg_get_functiondef()` bodies, owners, `SECURITY DEFINER` settings, pinned `search_path`, and `EXECUTE` ACLs for all RPCs (`0011`, `0013`, `0014`, `0017`, `0018`, `assign_user_role`), plus all triggers (`pg_trigger`) and external/operational writers (Edge Functions, scheduled jobs, manual SQL routines).
6. **Aggregate Data Invariants:** Counts of published mocks linked to non-published questions, attempt counts by status, and whether reliable `expected_question_count` / answer-key provenance exists on any existing rows.
7. **Pre-Stage-2 Owner Policy Decisions Remaining Open:**
   - Confirm `numerical_tolerance` privacy default (hidden from students across mock, practice, and PYQ surfaces — `DOC-CON-04`).
   - Confirm private-first `/register` & public signup cutoff handling (`DOC-CON-01`).
   - Confirm `V1-SEC-05` PYQ bulk import atomicity vs bounded partial-success replay policy (`DOC-CON-04`).
   - Designate or provision the **Private Staging** environment required by `OD-08`.

---

## 8. Outstanding Risks

1. **Silent Schema Drift Risk:** Local migrations `0001`–`0018` match `HEAD`, but unverified manual SQL changes or missing migration records in `rafoyxeodoawqbdhfdgb` remain unknown until Stage 1 finishes.
2. **Active Tolerance & Mock Visibility Risk on Deployed Project:** Until Stage 1 confirms and Stage 4 remediates `V1-SEC-01` and `V1-SEC-02`, deployed `authenticated` sessions may read `questions.numerical_tolerance` directly and could receive incomplete mock question bundles if a linked question is unpublished.
3. **Lack of Isolated Staging & PostgreSQL Integration Environment:** Neither a dedicated staging project ref nor a local `supabase/config.toml` + `psql`/PostgreSQL test harness exists in the repo (`STAGE 3` / `OD-08` dependency).
4. **Workspace CLI/Tooling Availability:** Previous P70-IR-09 inspections noted `supabase` and `psql` unavailability on `PATH`; `npx supabase` or dedicated DB tooling setup will be needed cleanly when Stage 1/3 are authorized.

---

## 9. Recommended Next Authorized Action

1. **Clean up Documentation Alignment (`DOC-CON-01`–`04`)** and record owner confirmation on `numerical_tolerance` privacy, `/register` gating, PYQ bulk semantics, and staging project identity.
2. **Issue Explicit Stage 1 Authorization** providing a dedicated **least-privilege read-only inspection role/session** against `rafoyxeodoawqbdhfdgb` to capture the 6 uncropped catalog/evidence bundles in Section 7.2 without executing DDL/DML/RPCs or connecting with `service_role` / `postgres`.

---

## 10. Git Before/After Status & SHA-256 Evidence

| Metric | Before Creating This Report | After Creating This Report |
|---|---|---|
| **Branch** | `docs/p70-ir-09-evidence-update` | `docs/p70-ir-09-evidence-update` |
| **HEAD Commit SHA** | `10c9bce5ae5e7fcb5e303373745a88daf54b7548` | `10c9bce5ae5e7fcb5e303373745a88daf54b7548` |
| **Staged Paths** | `0` | `0` |
| **Tracked Unstaged Paths** | `0` | `0` |
| **Staged Diff SHA-256** | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| **Untracked Files** | `2` (`docs/NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md`, `docs/NETPREP_V1_RELEASE_READINESS_AUDIT.md`) | `3` (same `2` pre-existing files + `docs/NETPREP_STAGE_0_CLOSURE_AND_STAGE_1_READINESS_REPORT.md`) |
| **Migrations Modified (`0001`–`0018`)** | `0` | `0` (`0019` absent / unauthorized) |
| **Report SHA-256** | *(not created yet)* | Computed after final write and reported in delivery summary (self-hash cannot be embedded inside file body) |

*(No Git staging, committing, pushing, resetting, cleaning, stashing, SQL execution, or application code editing was performed.)*
