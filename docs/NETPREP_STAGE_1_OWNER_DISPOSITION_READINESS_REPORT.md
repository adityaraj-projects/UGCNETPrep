# NETPrep V1.0 — Stage 1 Owner Disposition & Provisioning Readiness Report

**Report Date:** 2026-12-25  
**Target Supabase Project Ref:** `rafoyxeodoawqbdhfdgb` *(verified in `supabase/.temp/project-ref`)*  
**Branch / `HEAD` SHA:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`)  
**Source Baseline Documents:**
1. [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) *(Revision 3, 185 lines, SHA-256 `D86D9B55628621866707EA25B59DF1AD9E11D99D57914433F7D879773CA546A2`)*
2. [`docs/NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md`](./NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md) *(114 lines, SHA-256 `76C93B1F0ACC1280D7DB12E9B7A42EFCEA4AEB006F0ABE80FF8D8B68E87E99F4`)*
3. [`docs/NETPREP_STAGE_1_REVISION_3_INDEPENDENT_REVIEW.md`](./NETPREP_STAGE_1_REVISION_3_INDEPENDENT_REVIEW.md) *(171 lines, SHA-256 `03E7FF810409D24E39D44B0940B7B8F120218C255F8C940083D20C949E95EC16`)*

**Authorization Status:** **CONSOLIDATED FOR STAGE 1 PREPARATION — PROVISIONING (`OD-S1-01`) & STAGE 1 AUDIT (`OD-S1-08`) REMAIN HELD / NOT AUTHORIZED** *(Documentation-only disposition register; zero SQL executed, zero DB connections, zero role creation. Clearly separates Owner-Approved Decisions, Assistant Recommendations, Pending Decisions, Runtime-Only Verification, and Explicit Authorization Gates.)*

---

## 1. Executive Summary & Decision Classification Taxonomy

Revision 3 of the Stage 1 Inspection Role Provisioning Specification achieved **`APPROVED`** status in [`NETPREP_STAGE_1_REVISION_3_INDEPENDENT_REVIEW.md`](./NETPREP_STAGE_1_REVISION_3_INDEPENDENT_REVIEW.md) with **`11 / 11` gates passing (`S1-GATE-01` through `S1-GATE-10B`)**, zero `PARTIAL`, zero `FAIL`, and zero excessive permissions.

To prevent conflating planning/recommendations with live database authorization, every governance item across Stage 0 and Stage 1 is separated into five strict categories:

| Category | Meaning & Authority Level | Examples in NETPrep |
|---|---|---|
| **1. Owner-Approved Decisions** | Explicitly approved by the project owner during Stage 0 / documentation reconciliation; binding for product/release scope unless modified by formal scope change. | Stage 0 decisions `OD-01`–`OD-11` (`Paper 2 Code 87`, `Personal V1.0 first`, `OD-03` exclusions, `OD-06` private signup disabled, `OD-08` 3-tier env separation, `OD-11` immutable snapshots) + `DOC-CON-01`–`06` policy choices. |
| **2. Assistant Recommendations (Recommended Defaults)** | Technical defaults proposed by assistant/owner preparation work and recorded cleanly; **NOT** treated as formally executed/approved live settings until explicit provisioning/execution authorization is issued. | `OD-S1-03` (`netprep_stage1_inspector`, limit `2`, `72h`, `2s`/`15s`/`30s`), `OD-S1-05` (pinned CA + external ledger), `OD-S1-06` (`Option A`), `OD-S1-07` (separate Storage check). |
| **3. Pending Decisions** | Unresolved operational or deferred environment choices awaiting network preflight or later stage gates. | `OD-S1-04` (connection mode deferred until network preflight), `OD-S1-09` (staging project deferred until pre-Stage-3). |
| **4. Runtime-Only Verification** | Facts that **cannot** be established from static local files/specs and can only be observed empirically once live connection/provisioning is authorized. | `Sec. 7 #2` deployed PostgreSQL version, hosted `postgres` vs `supabase_admin` grant mechanics (`supautils`), live IPv6 vs Supavisor Session transport, live `PUBLIC`/RLS/extension/`schema_migrations` state, Supabase plan Postgres log emission (`OP-04`). |
| **5. Explicit Authorization Requirements** | Mandatory hard-stop owner gates before any database role creation, SQL execution, migration authoring (`0019+`), bulk content load, or deployment. | `OD-S1-01` (**HOLD** — Role Provisioning), `OD-S1-02` (**HOLD** — Managed Provisioning Method Verification), `OD-S1-08` (**HOLD** — Stage 1 Audit Execution), plus Stage 3/4/6/7/8 authorizations. |

---

## 2. Classification of Section 7 Open Items & Operational Prerequisites

### 2.1 Section 7 Open Items Extracted Verbatim & Classified

| Spec Item | Open Item (Revision 3 Section 7) | Classification | Detailed Justification & Action Owner |
|---|---|---|---|
| **Sec. 7 #1** | **Managed Supabase Provisioning Capability (`postgres` vs `supabase_admin`):** Confirm whether Supabase's elevated `postgres` SQL Editor role can create a `NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION` role and grant `USAGE ON SCHEMA supabase_migrations` + `SELECT ON supabase_migrations.schema_migrations`, or whether `supabase_admin` ownership requires a Supabase-supported admin grant path. | **`Must resolve before provisioning`** | Directly governs whether out-of-band provisioning succeeds under least-privilege rules without falling back to `postgres`/`service_role` substitutes or broad schema grants. Tested by owner in Supabase Dashboard during approved provisioning step. |
| **Sec. 7 #2** | **Deployed PostgreSQL Version Assumption (`major_version: 17` local config):** Local `supabase/config.jsonc` declares `db.major_version: 17`; deployed Postgres version on `rafoyxeodoawqbdhfdgb` remains unverified until Stage 1 executes `SELECT version()`. | **`Documentation / evidence requirement`** | Cannot be known without connecting to the live database. Does not block provisioning (`CREATE ROLE` syntax with `VALID UNTIL` / `CONNECTION LIMIT` / `NOINHERIT` is valid across PG 15–17). Stage 1 SQL checks for PG 16/17 `pg_auth_members.set_option` (`'SET'`) should inspect `current_setting('server_version_num')::int` cleanly and record `SELECT version()` as required Stage 1 evidence. |
| **Sec. 7 #3** | **Direct `:5432` vs. Supavisor Session Mode `:5432`:** Operator network IPv6 availability determines whether Stage 1 uses Direct PostgreSQL (`db.rafoyxeodoawqbdhfdgb.supabase.co:5432`) or Supavisor Session Mode (`*.pooler.supabase.com:5432` with `<role>.rafoyxeodoawqbdhfdgb`). Transaction Pooler (`:6543`) remains forbidden. | **`Must resolve before Stage 1 execution`** | Does not alter `CREATE ROLE` DDL itself, **but** must be finalized before establishing the audit connection, pinning the TLS `verify-full` hostname/SAN expectations (`Path A` vs `Path B`), and initializing `S1-GATE-01` & `S1-GATE-10A`. |
| **Sec. 7 #4** | **Aggregate Invariant Reconciliation Policy (`Section 3.3`):** Owner choice between: (a) pure catalog/ACL/RLS/ledger inspection (`Phase 1A`) under this role + separate owner-executed non-PII aggregate summary, OR (b) a separately reviewed zero-argument scalar aggregate count helper under an explicit addendum. | **`Must resolve before Stage 1 execution`** | **Recommendation:** Select **Option A** (pure catalog under this inspection role + separate owner-executed strictly non-PII aggregate summary) so zero temporary/new functions are deployed onto `rafoyxeodoawqbdhfdgb` during Stage 1 inspection. |
| **Sec. 7 #5** | **`storage.buckets` Configuration Verification Scope:** Owner choice on checking non-PII `storage.buckets` attributes (`study-materials`: `public = false`, `file_size_limit`, `allowed_mime_types`) via a separate owner-run check vs. omitting from this role's scope (relying on `pg_policies` for `storage.objects`). | **`Must resolve before Stage 1 execution`** | **Recommendation:** Keep omitted from this inspection role (preserving zero `storage` schema grants per Sec. 3.2) and verify `storage.buckets` metadata separately via owner Dashboard/SQL check during Stage 1 evidence collection. |
| **Sec. 7 #6** | **Private Staging Environment (`OD-08`):** Confirm Private Staging project ref before Stage 3 so experimental remediation never touches `rafoyxeodoawqbdhfdgb`. | **`Deferred or not applicable` *(for Stage 1 Role Provisioning & Stage 1 Audit)* ** | **Justification:** `OD-08` mandates Private Staging before **Stages 3–4** (schema/ACL/migration remediation testing), not for **Stage 1** read-only catalog baseline collection of `rafoyxeodoawqbdhfdgb`. Deferring staging project setup to post-Stage-1 / pre-Stage-3 keeps `OD-08` intact without blocking baseline inspection. |

### 2.2 Operational Provisioning Parameters Derived from Spec Sections 2, 4.8 & 5.1

| Item ID | Parameter Needed for Concrete Provisioning / Execution | Classification | Current Status |
|---|---|---|---|
| **OP-01** | Final inspection role identifier (e.g., `netprep_stage1_inspector`), bounded `CONNECTION LIMIT` (`1`–`3`), and bounded `VALID UNTIL` timestamp (`<= 72h` from provisioning). | **`Must resolve before provisioning`** | Proposed defaults documented (`netprep_stage1_inspector`, limit `2`, expiry `<= 72h`); owner sign-off needed at provisioning. |
| **OP-02** | Pinned official Supabase Root CA bundle path + client tooling (`psql` / read-only script runner) supporting `sslmode=verify-full`. | **`Must resolve before Stage 1 execution`** | Local CA bundle path not yet staged/verified on operator machine. |
| **OP-03** | External append-only audit ledger destination (outside `rafoyxeodoawqbdhfdgb`) and `S1-GATE-10A` pre-run SQL script SHA-256 baseline. | **`Must resolve before Stage 1 execution`** *(record entry initialized in `S1-GATE-10A`)* | Format specified in Sec. 5.1; target file/log destination and SQL audit script not yet authored. |
| **OP-04** | Verification of whether `rafoyxeodoawqbdhfdgb`'s Supabase plan tier exposes Postgres `connection authorized` / `disconnection` logs in Dashboard UI. | **`Documentation / evidence requirement`** | Checked during `S1-GATE-10A` / `10B`; fallback external append-only telemetry record already approved under Rev 3. |

---

## 3. Prerequisite Verification Matrix

| # | Prerequisite Area | Verified Static Repo / Spec Status | Gap Requiring Runtime / Owner Action |
|---|---|---|---|
| **1** | **Correct Production Project Identity** | **Verified locally:** `supabase/.temp/project-ref` = `rafoyxeodoawqbdhfdgb`; [PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md](./PHASE_7_0_P70_IR_09_DEPLOYED_DB_EVIDENCE_REPORT.md) references `rafoyxeodoawqbdhfdgb`; `.env.example` holds only `VITE_SUPABASE_URL=` & `VITE_SUPABASE_ANON_KEY=` (zero hardcoded DB URIs or passwords). | Runtime host/SAN verification (`Path A` Direct or `Path B` Supavisor routing username `<role>.rafoyxeodoawqbdhfdgb`) requires owner authorization & connection (`S1-GATE-01`). |
| **2** | **Dedicated Least-Privilege Inspection Role** | **Spec complete (`APPROVED`):** All role attributes (`LOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOINHERIT`, `NOCREATEDB`, `NOCREATEROLE`, `NOREPLICATION`, `CONNECTION LIMIT 1..3`, `VALID UNTIL <= 72h`, zero memberships/ownership, zero `pg_read_all_data`, bounded timeouts) specified. | **Not yet provisioned on `rafoyxeodoawqbdhfdgb`.** Provisional DDL cannot run without explicit owner authorization. |
| **3** | **Provisioning Administrator Capability** | **Partially documented:** Prior evidence report notes `postgres` on `rafoyxeodoawqbdhfdgb` showed `Superuser; BYPASSRLS = true`; Revision 3 tracks `postgres` vs `supabase_admin` ownership of `supabase_migrations.schema_migrations`. | Cannot verify `supautils` role-creation constraints or exact `GRANT SELECT ON supabase_migrations.schema_migrations` owner permissions without owner SQL check (`Sec. 7 #1`). |
| **4** | **Direct or Session Mode Connection Configuration** | **Spec complete:** `:6543` Transaction Pooler strictly prohibited; both `Path A` Direct `:5432` and `Path B` Supavisor Session `:5432` defined cleanly. | Operator must confirm IPv6 Direct `:5432` reachability vs IPv4 Supavisor Session `:5432` and stage client DSN transiently at runtime (`Sec. 7 #3`). |
| **5** | **TLS Verification** | **Spec complete:** `sslmode=verify-full` + Supabase Root CA + mode-aware SAN rules + `pg_stat_ssl WHERE pid = pg_backend_pid()` defined. | Operator must supply official Supabase Root CA cert on client host and run live TLS handshake (`S1-GATE-01`). |
| **6** | **Credential Storage & Expiry** | **Repo clean:** Zero DB passwords or URIs stored in Git, `.env.example`, or docs; ephemeral runtime supply + `VALID UNTIL <= 72h` enforced in Sec. 2 & Sec. 5.1. | Operator must generate high-entropy transient credential in masked vault/env var at provisioning and destroy it on teardown. |
| **7** | **External Append-Only Audit Evidence** | **Spec complete:** `S1-GATE-10A` (pre-use init + script SHA-256) and `S1-GATE-10B` (redaction + output SHA-256 / UTC end-timestamp sealing + tier-aware Postgres log / fallback record) defined. | Owner/operator must initialize the external append-only ledger outside `rafoyxeodoawqbdhfdgb` and finalize the Stage 1 read-only SQL script before `S1-GATE-10A`. |
| **8** | **Cleanup & Teardown Procedure** | **Spec complete:** Sec. 5.2 specifies `pg_terminate_backend`, `REVOKE`, `DROP ROLE` (or `NOLOGIN` + immediate expiration), `pg_roles` check, credential purge, and final append-only teardown entry. | Executed only after Stage 1 closeout (`S1-GATE-10B`). |

---

## 4. Stage 1 Execution Checklist *(Incorporating All 4 Revision 3 Review Observations)*

This checklist governs authoring the future Stage 1 verification/baseline SQL script and running the Stage 1 session **once explicitly authorized**:

### Pre-Provisioning & Provisioning Setup
- [ ] **P-01 (`Sec. 7 #1`):** Confirm elevated owner path (`postgres` vs `supabase_admin`) can create `netprep_stage1_inspector` with `LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 2 VALID UNTIL '<UTC <= 72h>'`, set GUCs (`default_transaction_read_only = on`, `lock_timeout = '2s'`, `statement_timeout = '15s'`, `idle_in_transaction_session_timeout = '30s'`), and grant `USAGE ON SCHEMA supabase_migrations` + `SELECT ON supabase_migrations.schema_migrations` **only**.
- [ ] **P-02 (`OP-01`):** Supply credential strictly via transient masked operator/vault environment; verify zero repository/log persistence.
- [ ] **P-03 (`Sec. 7 #3`, `#4`, `#5`):** Record owner decisions for `Path A` Direct `:5432` vs `Path B` Supavisor Session `:5432`, Aggregate Invariant Policy (recommend `Option A`: separate owner non-PII summary), and `storage.buckets` owner check.

### Pre-Use Verification (`S1-GATE-01` – `S1-GATE-10A`) Including Rev 3 Non-Blocking Checklist Items
- [ ] **C-01 (Rev 3 Obs #1 — `S1-GATE-01`):** Verify **externally in client DSN/socket** that target port is **`5432`** (never `:6543` Transaction Pooler, because Postgres backend `inet_server_port()` returns `5432` behind both `:5432` and `:6543` Supavisor listeners). Verify `sslmode=verify-full` + official Supabase CA + mode-specific SAN (`Path A` Direct vs `Path B` Supavisor `*.pooler.supabase.com` + username `<role>.rafoyxeodoawqbdhfdgb`) and query `(SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid())`.
- [ ] **C-02 (Rev 3 Obs #4a — `S1-GATE-02` / `S1-GATE-03`):** In `S1-GATE-02`, verify `rolvaliduntil > now()` and bounded `<= 72h`. In `S1-GATE-03`, exclude self (`r.rolname <> current_user`) in `pg_has_role(..., 'MEMBER'|'USAGE'|'SET')` loops (guarding `'SET'` cleanly if deployed PG `< 16`), run negative `SET ROLE` probes (`postgres`, `service_role`, `supabase_admin`, `authenticator`, `authenticated`, `anon`) under **autocommit or `SAVEPOINT`** so expected `42501` failures do not abort the transaction, and verify zero owned objects (including `pg_shdepend` `deptype = 'o'` / `pg_database.datdba`).
- [ ] **C-03 (Rev 3 Obs #4b — `S1-GATE-04`):** Compare `lock_timeout`, `statement_timeout`, and `idle_in_transaction_session_timeout` **numerically** (interval/millisecond parsing) rather than string sorting, checking both `pg_roles.rolconfig` and runtime `SHOW`.
- [ ] **C-04 (Rev 3 Obs #2 — `S1-GATE-05`):** In Stage 1 gate SQL:
  - Keep the `extensions` `deptype = 'e'` `SELECT` carve-out restricted strictly to **`c.relkind = 'v'` audited stats views** (`pg_stat_statements%`) when `pg_read_all_stats = false` (reject extension-owned tables `'r'` or foreign tables `'f'`).
  - Explicitly test **`has_schema_privilege(..., 'USAGE') = false`** across `auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`, **and any unexpected custom schemas** outside `public`/`extensions`/`supabase_migrations`.
  - Test dynamic `pg_attribute` column-level `INSERT`/`UPDATE`/`REFERENCES = false` on **`supabase_migrations.schema_migrations` too** (exempting only `'SELECT'` on the ledger + explicit `extensions` views).
- [ ] **C-05 (`S1-GATE-06` & `S1-GATE-09`):** Verify clean `SELECT version, name FROM supabase_migrations.schema_migrations` and `42501` permission denial on direct `SELECT` probes (`profiles`, `auth.users`, `question_answer_keys`, `test_attempts`, `test_answers`, `questions(numerical_tolerance)`, `storage.objects`) without altering `transaction_read_only = on`.
- [ ] **C-06 (Rev 3 Obs #3 — `S1-GATE-07` & `S1-GATE-08`):** Use `pg_catalog` exclusively (zero `information_schema`). When inspecting `public` routines and extracting `pg_get_functiondef(p.oid)` (`n.nspname = 'public' AND p.prokind IN ('f', 'p')`, `NOT EXISTS` `pg_depend` `deptype='e'`), **always project `p.oid` and `pg_get_function_identity_arguments(p.oid)` alongside `p.proname`** so overloaded functions remain individually identifiable; check Tier 1 RPCs dynamically across all overloads and document `0001`/`0002`/`0016` trigger/helper defaults under Tier 2 without calling any routine.
- [ ] **C-07 (`S1-GATE-10A`):** Initialize external append-only audit ledger outside `rafoyxeodoawqbdhfdgb` with operator ID, owner authorization ref, UTC start timestamp, pre-approved read-only SQL script SHA-256, active secret-redaction filter, and project-tier Postgres log check before running Stage 1 baseline queries.

### Post-Audit Evidence Sealing & Teardown (`S1-GATE-10B` → Sec. 5.2)
- [ ] **C-08 (Rev 3 Obs #4c — `S1-GATE-10B` → Sec. 5.2):** Run automated secret-pattern redaction across all outputs (especially `public` `pg_get_functiondef()` bodies), seal redacted output bundle SHA-256 + UTC session end timestamp + tier-aware Postgres log result (or alternative external append-only telemetry record) in the external ledger as `S1-GATE-10B`, **then** immediately execute Sec. 5.2 role teardown (`REVOKE` + `DROP ROLE` + `pg_roles` empty check) and append the final teardown-confirmation entry to the external ledger.

---

## 5. Items That Cannot Be Verified Without Provisioning or Live Database Access

1. **Managed Supabase Grant & Attribute Capability (`Sec. 7 #1`):** Whether hosted `postgres` (vs `supabase_admin`) can grant `SELECT ON supabase_migrations.schema_migrations` and create a role with `NOREPLICATION` / `NOBYPASSRLS` / `NOINHERIT` cleanly under live `supautils`.
2. **Live PostgreSQL Server Version (`Sec. 7 #2`):** Whether Production actually runs PG `17` (as locally declared in `supabase/config.jsonc`) or another PG major version (`pg_auth_members.set_option` only exists in PG 16+).
3. **Network Reachability & TLS Proxy Behavior (`S1-GATE-01`):** Whether operator IPv6 Direct `:5432` connects cleanly or Supavisor Session `:5432` is needed, exact Supabase Root CA chain validation against the live endpoint, and whether Supavisor-to-Postgres internal backend hop reports `pg_stat_ssl.ssl = true` or `false`.
4. **Live Schema, Extension & `PUBLIC` Privilege Reality (`S1-GATE-05`–`S1-GATE-08`):** Exact deployed custom schemas, extension-owned objects (`extensions.pg_stat_statements`), `pg_default_acl`, live `PUBLIC` grants on `0001`–`0018` tables/columns/sequences/functions, and whether `PUBLIC` `EXECUTE` was already revoked on any `0014`/`0017`/`0018` RPCs in Production.
5. **Project Tier Audit Log Visibility (`S1-GATE-10A`/`10B`):** Whether `rafoyxeodoawqbdhfdgb`'s Supabase plan exposes and retains `connection authorized` / `disconnection` logs for `<dedicated_ro_role>`.
6. **Actual Stage 1 Baseline Payload:** Live `supabase_migrations.schema_migrations` history, live `questions.numerical_tolerance` (`V1-SEC-01`) column privilege state, live RLS policies (`public` + `storage`), and live `public` function `search_path`/guard definitions.

---

## 6. Final Owner Decision Matrix (`OD-S1-01` – `OD-S1-09`)

*All Stage 1 decisions below are recorded accurately as recommended defaults, pending/deferred choices, or held authorization gates — none are falsely marked as owner-approved execution approvals. Companion consolidated readiness checklist and executable SQL package live in [`NETPREP_STAGE_1_CONSOLIDATED_PREPARATION_AND_EXECUTION_PACKAGE.md`](./NETPREP_STAGE_1_CONSOLIDATED_PREPARATION_AND_EXECUTION_PACKAGE.md).*

| Decision ID | Decision / Unresolved Item | Recorded Disposition & Recommended Defaults *(Not Falsely Executed)* | Governance Category | Must Resolve Before |
|---|---|---|---|---|
| **OD-S1-01** | **Production Inspection Role Provisioning (`Spec Sec. 1–2`)** | **HOLD** — production role provisioning authorization required. No DB role created on `rafoyxeodoawqbdhfdgb`. | **Explicit Authorization Requirement** | **Role Provisioning** |
| **OD-S1-02** | **Supported Managed Supabase Provisioning Method (`Sec. 7 #1`)** | **HOLD** — verify supported managed Supabase provisioning method (`postgres` vs `supabase_admin` grant capability for `supabase_migrations.schema_migrations` and role flags) during authorized provisioning. | **Explicit Authorization + Runtime-Only Verification** | **Role Provisioning** |
| **OD-S1-03** | **Inspection Role Identity, Limits & Timeout Defaults (`OP-01`)** | **Recommended defaults:** `role = netprep_stage1_inspector`, `connection limit = 2`, `maximum lifetime = 72 hours`, `lock_timeout = 2 seconds`, `statement_timeout = 15 seconds`, `idle_in_transaction_session_timeout = 30 seconds`. *(Pending owner confirmation at provisioning.)* | **Assistant / Recommended Defaults *(Pending Confirmation)*** | **Role Provisioning** |
| **OD-S1-04** | **Connection Mode (`Sec. 7 #3`: Direct `:5432` vs Supavisor Session `:5432`)** | **DEFER until network preflight** (`Path A` `db.rafoyxeodoawqbdhfdgb.supabase.co:5432` vs `Path B` regional `*.pooler.supabase.com:5432` using `<role>.rafoyxeodoawqbdhfdgb`; Transaction Pooler `:6543` strictly forbidden). | **Pending Decision + Runtime-Only Verification** | **Stage 1 Execution** |
| **OD-S1-05** | **TLS Verification & External Audit Ledger (`OP-02`, `OP-03`)** | **Recommended approach:** official pinned CA certificate (`sslmode=verify-full`) and external append-only audit ledger outside `rafoyxeodoawqbdhfdgb` (`S1-GATE-10A`/`10B`). | **Assistant Recommendation *(Pending Staging)*** | **Stage 1 Execution (`S1-GATE-10A`)** |
| **OD-S1-06** | **Aggregate Invariant Reconciliation Policy (`Sec. 7 #4`)** | **Recommend Option A** — pure catalog inspection under inspection role and separate owner-executed non-PII aggregate summary outside the inspection role. | **Assistant Recommendation *(Pending Confirmation)*** | **Stage 1 Execution** |
| **OD-S1-07** | **`storage.buckets` Config Verification Scope (`Sec. 7 #5`)** | **Recommend** separate owner-side Storage Dashboard check (`study-materials` private/MIME/size); no `storage` schema grants to inspector. | **Assistant Recommendation *(Pending Confirmation)*** | **Stage 1 Execution** |
| **OD-S1-08** | **Stage 1 Production Baseline Audit Execution** | **HOLD** — separate explicit Stage 1 audit authorization required after `OD-S1-01`–`07` and `S1-GATE-01`–`10A` pass. | **Explicit Authorization Requirement** | **Stage 1 Execution** |
| **OD-S1-09** | **Private Staging Environment Project Ref (`Sec. 7 #6` / `OD-08`)** | **DEFER until pre-Stage-3** — separate Private Staging environment required prior to Stage 3/4 remediation testing; does not block Stage 1 baseline inspection. | **Pending Decision *(Deferred to Pre-Stage-3)*** | **Stage 3 (`OD-08`)** |

---

## 7. Integrity & Strict Boundary Confirmation

- **Source Documents Preserved Unchanged:**
  - `docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md` (Rev 3, `185` lines): SHA-256 `D86D9B55628621866707EA25B59DF1AD9E11D99D57914433F7D879773CA546A2`
  - `docs/NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md` (`114` lines): SHA-256 `76C93B1F0ACC1280D7DB12E9B7A42EFCEA4AEB006F0ABE80FF8D8B68E87E99F4`
  - `docs/NETPREP_STAGE_1_REVISION_3_INDEPENDENT_REVIEW.md` (`171` lines): SHA-256 `03E7FF810409D24E39D44B0940B7B8F120218C255F8C940083D20C949E95EC16`
- **Git Preservation:** Branch `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`); `0` staged files; all pre-existing tracked modifications and untracked docs untouched; zero commits, resets, or discards.
- **Migrations `0001`–`0018`:** `18` files completely unchanged (empty diff against `HEAD`).
- **Migration `0019`:** Does not exist (`Test-Path 'supabase/migrations/0019*'` = `False`) and remains **NOT AUTHORIZED**.
- **Runtime / Database Actions:** **Zero.** No Supabase connections, no SQL execution, no role creation/modification, no source/env edits, and **Stage 1 remains NOT AUTHORIZED**.
