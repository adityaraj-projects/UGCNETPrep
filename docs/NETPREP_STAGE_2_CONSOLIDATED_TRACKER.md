# NETPrep Stage 2 — Consolidated Remediation Design Tracker

**Document Date:** 2026-12-26  
**Repository Baseline:** `HEAD = 10c9bce5ae5e7fcb5e303373745a88daf54b7548` | Migrations `0001`–`0018` intact (`18` files) | Migration `0019` absent and **NOT AUTHORIZED**.  
**Strict Governance Rule:** **Architecture approval != design freeze != implementation authorization.** No design document or dependency plan below grants permission to freeze Stage 2 designs unconditionally, modify `src/`, create SQL migrations (`0019+`), connect to any database, create Edge Functions, or alter production privileges.

**Consolidated Stage 2 Architecture Status:**
- **Consolidated Architecture Verdict:** **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`**
- **Design Freeze Status:** **`BLOCKED`** *(pending companion SQL expansion for `SPECIFICATION_INCOMPLETE` items, `V1-SEC-03` individual closure, and live/owner gates)*
- **Implementation / Migration `0019+` / Stage 3 / Deployment:** **`NOT AUTHORIZED`**

---

## 1. Stage 2 Design & Remediation Baseline Matrix

| Item ID | Scope & Target | Design Document | Preserved SHA-256 | Individual Document Status | Consolidated Architecture Verdict | Design Freeze Status | Implementation Authorization | Mandatory Conditions & Unresolved Gates |
|---|---|---|---|---|---|---|---|---|
| **`Consolidated Plan`** | Cross-Design Architecture, Dependency Order (`1A S2-REM-01 -> 1B Early Profile-Column Lockdown & is_account_active() -> 2 V1-SEC-02 -> 3 V1-SEC-01 -> 4 V1-SEC-03 Remainder -> 5 Shared`), Schema/RPC Inventory, `SPECIFICATION_INCOMPLETE` Flagging, `is_account_active()` & `issue-material-signed-url` Architecture | [`NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`](NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md) (**Revision 2 — Planning Baseline Draft**) | `7A003C402DB25FF31524398AC8721EA0B2C0B2323AE5EB55A2A810F1673B010B` | **`PLANNING_BASELINE_DRAFT`** *(Revision 2)* | **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`** | **`BLOCKED`** | **`NOT AUTHORIZED`** | Strictly documentation-only integration plan (Rev 2 separates `profiles` security-column lockdown into Step `1B` prerequisite before `is_account_active()` enforcement and keeps `p_limit` `200 vs 500` unresolved). Pending companion SQL spec expansion + `OD-RET-01`, `S2-REM-01` owner/`search_path`, Stage 1 `Gate 06/07`, external writers & live `storage.objects` `CRIT-03` OR-policy/ACL/browser `403` audit. |
| **`V1-SEC-02`** | `questions`, `question_options`, `question_answer_keys`, `previous_year_questions` Direct-Write Lockdown, Controlled Admin RPCs, Overload Retirement, Subtransaction Bulk Imports (`V1-SEC-05`), Cache Isolation & Archive-Only App APIs | [`NETPREP_STAGE_2_V1_SEC_02_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_02_DESIGN.md) (**Revision 6 — Frozen Design Baseline**) | `CE27F8C52B2C9F86C40E51998E008667BB08F44EAE33828F0C51D2923DA84DBC` | **`DESIGN_APPROVED_WITH_CONDITIONS`** *(Frozen Baseline)* | **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`** | **`BLOCKED`** *(Pending companion active checks, `p_limit` resolution, SQL bodies & Steps `1A`/`1B`)* | **`NOT AUTHORIZED`** | **Preserve Rev 6 unchanged.** Mandatory conditions:<br>1. **DML-Operation-Scoped SQLSTATE Recovery** (`question_options` insert `23505`/`uq_question_option_label`; `questions`/`previous_year_questions` parent metadata `23503`).<br>2. **Cause-Specific `57014` Retry Policy** (`statement_timeout` vs `lock_timeout` `55P03` vs explicit cancellation).<br>Plus resolve `admin_list_questions_with_keys` `p_limit` (`1..200` vs `1..500`, unresolved) & companion `is_account_active()` wiring. |
| **`V1-SEC-01`** | `questions.numerical_tolerance` Privacy, Protected Key Sanitization, Class 3 Snapshots & `R16` Committed-Answer Immutability | [`NETPREP_STAGE_2_V1_SEC_01_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_01_DESIGN.md) (**Revision 16 — Frozen Design Baseline**) | `C3283B2FA6CCCC3F39879CE43D03997E9E9BDDD7CDA421BE9B5E61AB623737D3` | **`DESIGN_APPROVED`** *(Frozen Baseline)* | **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`** | **`BLOCKED`** *(Pending snapshot DDL expansion, `p_limit` reconciliation & Steps `1A`–`2`)* | **`NOT AUTHORIZED`** | **Preserve Rev 16 unchanged; must NOT execute before `V1-SEC-02`.** Requires companion spec for Practice snapshot DDL, RPC parameter signatures, `is_account_active()` Practice/PYQ gating, unified `student_rpc_idempotency` `'expired_tombstone'`, `p_limit` (`200` vs `500`) resolution, and Steps `1A`/`1B`. |
| **`S2-REM-01`** | Stage 1 `S1-GATE-08` Finding #1: `public.assign_user_role(uuid, public.app_role)` `PUBLIC EXECUTE` Exposure & `SECURITY DEFINER` `search_path` | [`NETPREP_STAGE_2_S2_REM_01_DESIGN.md`](NETPREP_STAGE_2_S2_REM_01_DESIGN.md) (**Revision 2 — Frozen Design Baseline**) | `7A5F62C10FDAC40AC30E50176B7BCC6CB30FC78CCCAD1A2BB14EF793F9CBCBFE` | **`DESIGN_CONDITIONALLY_APPROVED`** *(Frozen Baseline)* | **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`** | **`BLOCKED`** *(Pending live `public` `CREATE`/owner/`search_path` proof)* | **`NOT AUTHORIZED`** | **Preserve Rev 2 unchanged.** `SET search_path = pg_catalog, public, pg_temp` remains **UNVERIFIED / BLOCKED** pending Staging/Stage 3 check of `has_schema_privilege('anon'/'authenticated', 'public', 'CREATE')`, `pg_namespace.nspacl`, ownership (`postgres` vs restricted `NOLOGIN`), and `is_super_admin()` active-account gating. |
| **`S2-REM-02`–`04`** | Stage 1 Gate 08 Remainder: `rls_auto_enable()`, platform/extension routine classification & incomplete `S1-GATE-06`/`07` production baseline | Captured in Stage 1 Gate 08 review ledger | — | **`BLOCKED / PENDING_STAGE_1_COMPLETION`** | **`BLOCKED`** | **`BLOCKED`** | **`NOT AUTHORIZED`** | Do not revoke/drop `rls_auto_enable()` or platform routines until `prosrc`, owner, event-trigger binding, and `S1-GATE-06`/`07` baseline are completed under separate Stage 1 authorization. |
| **`V1-SEC-03`** *(+ Mock Scope)* | Immutable Historical Mock Attempts, Mock Publication Consistency, Expected Count Provenance, Profile Lockdown, Outbox & Storage Signer *(cross-ref: Blueprint/Audit `V1-SEC-02`, `V1-SEC-03`, `V1-SEC-06`)* | [`NETPREP_STAGE_2_V1_SEC_03_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_03_DESIGN.md) (**Revision 13 — Frozen Design Baseline**) | `6D786F600E9C10C011F3BD23ACF2C64BA1E1CAC9C42D1F01A9530BC5E14ABFD8` | **`DESIGN_REVIEW_REQUIRED`** *(R13 Preserved Unchanged; Condensed R4–R12 DDLs Require Companion Expansion)* | **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`** *(Included in Consolidated Architecture Verdict)* | **`BLOCKED`** | **`NOT AUTHORIZED`** | Preserves R13 untouched (`F37`–`F38`, `ACT-01..71`, `issue-material-signed-url` Edge signer + removing `study_materials_storage_student_published_read`, outbox/locking, `profiles` 5-col update). Individual R13 stays `DESIGN_REVIEW_REQUIRED`; design freeze/implementation blocked pending companion DDL expansion (`SPECIFICATION_INCOMPLETE` tables/triggers/RPCs), `OD-RET-01`, `S2-REM-01`, `SEC03-F14`, and live `storage.objects` `CRIT-03` audit. |

---

## 2. Explicit Authorization Lock Status (Must Not Be Bypassed)

| Control / Gate | Current Status |
|---|---|
| Consolidated Stage 2 Architecture Verdict | **`CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`** |
| Stage 2 Design Freeze (All Designs + Consolidated Plan) | **`BLOCKED`** |
| `V1-SEC-02` Design (Revision 6 Baseline) | **Frozen Baseline (`DESIGN_APPROVED_WITH_CONDITIONS`); Implementation NOT AUTHORIZED** |
| `V1-SEC-01` Design (Revision 16 Baseline) | **Frozen Baseline (`DESIGN_APPROVED`); Implementation NOT AUTHORIZED** |
| `V1-SEC-03` Design (Revision 13 Baseline) | **Individual Status: `DESIGN_REVIEW_REQUIRED`; Consolidated Architecture: `CONDITIONALLY_APPROVED — ARCHITECTURE LEVEL ONLY`; Design Freeze: BLOCKED; Implementation NOT AUTHORIZED** |
| `S2-REM-01` Design (Revision 2 Baseline) | **Frozen Baseline (`DESIGN_CONDITIONALLY_APPROVED`); Implementation NOT AUTHORIZED** |
| Stage 1 `S1-GATE-06` / `07` / `08` Resumption | **BLOCKED** |
| Migration `0019` (or any forward SQL migration) | **NOT AUTHORIZED (Absent)** |
| Edge Function Creation / `src/` Modifications | **NOT AUTHORIZED** |
| Stage 3 Execution (Local PG Harness / DB Runs) | **NOT AUTHORIZED** |
| Production Database / Deployment Changes | **NOT AUTHORIZED** |

---

## 3. Traceability Note: Stage 2 Design Documents vs. Blueprint Section 6 (`V1-SEC-01`–`08`)

- [`NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md`](NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md) (Sec. 6) and [`NETPREP_V1_RELEASE_READINESS_AUDIT.md`](NETPREP_V1_RELEASE_READINESS_AUDIT.md) (Sec. 7) assign `V1-SEC-01`–`08` (`V1-SEC-02` = Mock publication consistency, `V1-SEC-03` = Immutable historical attempts, `V1-SEC-04` = Atomic authoring, `V1-SEC-05` = PYQ batch idempotency, `V1-SEC-06` = Expected question count provenance, `V1-SEC-07`/`08` = Deployed baseline & multi-user isolation).
- During Stage 2 offline remediation design, [`NETPREP_STAGE_2_V1_SEC_02_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_02_DESIGN.md) scoped `V1-SEC-02` specifically to the **Question-Tree Direct-Write Lockdown, Atomic Question/PYQ Authoring (`V1-SEC-04`) & PYQ Batch Idempotency (`V1-SEC-05`)** prerequisite identified as mandatory before `V1-SEC-01` Class 3 snapshot locking.
- Consequently, the upcoming **`V1-SEC-03`** offline design review will address **Mock Publication Consistency, Immutable Historical Mock Presentation vs. Grading Snapshots & Expected Question Count Provenance** (covering Blueprint/Audit `V1-SEC-02`, `V1-SEC-03`, and `V1-SEC-06`, plus Mock authoring atomicity from `V1-SEC-04`) without altering `V1-SEC-01` Rev 16 or `V1-SEC-02` Rev 6 baselines.
