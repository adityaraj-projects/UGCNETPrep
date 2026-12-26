# NETPrep V1.0 — Stage 1 Inspection Role Provisioning Specification: Revision 3 Remediation Report

**Document Date:** 2026-12-25  
**Updated Specification:** [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) *(Revision 3, 185 lines)*  
**Prior Review Baseline:** [`docs/NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md`](./NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md)  
**Target Supabase Project Ref:** `rafoyxeodoawqbdhfdgb`  
**Branch / HEAD SHA:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`)  
**Status:** **SUBMITTED FOR INDEPENDENT REVIEW ONLY** *(Neither role provisioning nor Stage 1 execution is authorized; zero SQL executed and zero database connections established.)*

---

## 1. Executive Summary

This report documents the narrowly scoped Revision 3 remediation of [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md), addressing **strictly the four `PARTIAL` acceptance gates** identified in [`NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md`](./NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md):
- `S1-GATE-01` (`S1-SPEC-05`)
- `S1-GATE-05` (`S1-SPEC-03`)
- `S1-GATE-07` (`S1-SPEC-04`)
- `S1-GATE-10` (`S1-SPEC-09`)

All five `PASS` findings (`S1-SPEC-01`, `S1-SPEC-02`, `S1-SPEC-06`, `S1-SPEC-07`, `S1-SPEC-08`) and all six `PASS` gates (`S1-GATE-02`, `S1-GATE-03`, `S1-GATE-04`, `S1-GATE-06`, `S1-GATE-08`, `S1-GATE-09`) remain unchanged in substance. Revision 3 is now ready for independent re-review prior to any owner provisioning authorization.

---

## 2. Revision 2 → Revision 3 Change Matrix

| Target Gate / Finding | Revision 2 Defect Summary | Revision 3 Narrow Change | Spec Sections Updated |
|---|---|---|---|
| **S1-GATE-01** (`S1-SPEC-05`) | Unfiltered `pg_stat_ssl.ssl = true` risked multi-row/background-worker failure; unconditional assumption that project ref `rafoyxeodoawqbdhfdgb` appears in TLS SAN conflicted with Supavisor Session Mode (`*.pooler.supabase.com:5432`). | Separated **Path A (Direct PostgreSQL `db.rafoyxeodoawqbdhfdgb.supabase.co:5432`)** and **Path B (Supavisor Session Mode `*.pooler.supabase.com:5432` + `<role>.rafoyxeodoawqbdhfdgb`)**; filtered `pg_stat_ssl` strictly by `WHERE pid = pg_backend_pid()`; preserved strict `sslmode=verify-full` and `:6543` Transaction Pooler prohibition. | Header, Revision History, Sec. 4.8, Sec. 5.3 `#1`, Sec. 6 (`S1-GATE-01`), Sec. 7 intro |
| **S1-GATE-05** (`S1-SPEC-03`) | Omitted `has_schema_privilege(..., 'USAGE')` verification on `auth`/`storage`/`vault`/`pgsodium`/`realtime`/`supabase_functions`; used static column list rather than `pg_attribute`; lacked `pg_depend` `deptype='e'` distinction for platform extension views. | Added `has_schema_privilege(..., 'USAGE') = false` on restricted schemas (`auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`) + explicit auditing on `public`/`extensions`/`supabase_migrations`; added dynamic `pg_attribute` (`attnum > 0 AND NOT attisdropped`) column checks; classified `pg_depend` `deptype='e'` objects so legitimate read-only stats views in `extensions` (when `pg_read_all_stats = false`) are recorded without false `STOP` while any write grant or sensitive/non-extension `SELECT` exposure triggers hard `STOP`. | Sec. 4.3, Sec. 5.3 `#3`, Sec. 6 (`S1-GATE-05`), Sec. 7 intro |
| **S1-GATE-07** (`S1-SPEC-04`) | `pg_get_functiondef(p.oid)` across `n.nspname = 'public'` without `prokind` or extension filtering would crash on aggregate functions (`prokind = 'a'`). | Restricted `pg_get_functiondef(p.oid)` strictly to `n.nspname = 'public' AND p.prokind IN ('f', 'p')` and excluded extension-owned routines (`pg_depend` `classid='pg_proc'::regclass AND deptype='e'`); summarized aggregates/extension routines via catalog attributes only; preserved `public`-only scope and secret-pattern redaction. | Sec. 3.1 (Row 2), Sec. 4.5, Sec. 6 (`S1-GATE-07`), Sec. 7 intro |
| **S1-GATE-10** (`S1-SPEC-09`) | Mixed Post-Audit artifact SHA-256 / UTC end-timestamp sealing into Pre-Use Acceptance; treated Supabase Postgres connection logs as unconditionally available regardless of plan tier. | Split `S1-GATE-10` into **Pre-Use (`S1-GATE-10A`: Audit Initialization & Hygiene)** and **Post-Audit (`S1-GATE-10B`: Redaction, SHA-256/End-Timestamp Sealing & Platform Log / Alternative External Evidence Fallback)**; made Supabase connection-log matching a verified tier capability and defined a structured external append-only fallback record if platform logs are unavailable. | Sec. 5.1, Sec. 5.2, Sec. 6 (`S1-GATE-10A` & `S1-GATE-10B`), Sec. 7 intro |

---

## 3. Exact Closure Evidence for the Four `PARTIAL` Findings

1. **`S1-GATE-01` / `S1-SPEC-05` Closure:**
   - **Direct vs. Supavisor Session Separation:** Spec Section 4.8 and `S1-GATE-01` now split verification into **Path A (Direct `:5432`)** and **Path B (Supavisor Session `:5432`)**.
   - **Backend PID Filtering:** Both paths require querying `pg_stat_ssl WHERE pid = pg_backend_pid()`, eliminating multi-row/background-worker interference.
   - **TLS SAN & `verify-full`:** Path A expects CA chain + hostname/SAN match for `db.rafoyxeodoawqbdhfdgb.supabase.co` and backend `pg_stat_ssl.ssl = true`; Path B enforces strict `sslmode=verify-full` against `*.pooler.supabase.com` CA/SAN **without** falsely requiring `rafoyxeodoawqbdhfdgb` in the Supavisor SAN (project identity is enforced via `<role>.rafoyxeodoawqbdhfdgb`), and records `(SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid())` cleanly.
   - **Pooler Ban Retained:** Transaction Pooler (`port 6543`) remains strictly prohibited (`inet_server_port() = 5432`).

2. **`S1-GATE-05` / `S1-SPEC-03` Closure:**
   - **Schema `USAGE` Checks:** Section 4.3 and `S1-GATE-05` now enforce `has_schema_privilege(current_user, n.oid, 'USAGE') = false` on `auth`, `storage`, `vault`, `pgsodium`, `realtime`, and `supabase_functions`, while recording `USAGE` on `public`, `extensions`, and `supabase_migrations`. (`CREATE` remains `false` everywhere.)
   - **Dynamic `pg_attribute` Enumeration:** Replaced static sensitive-column list checking with dynamic enumeration over all non-dropped `pg_attribute` columns (`attnum > 0 AND NOT attisdropped`) across all non-ledger/non-exempt relations (`has_column_privilege` for `'SELECT'`, `'INSERT'`, `'UPDATE'`, `'REFERENCES'` = `false`).
   - **`pg_depend` `deptype='e'` Classification:** Tagged extension-owned objects (`classid = 'pg_class'::regclass AND refclassid = 'pg_extension'::regclass AND deptype = 'e'`). Legitimate read-only platform extension stats views inside `extensions` (e.g., `pg_stat_statements`) do not trigger a false `STOP` provided `pg_read_all_stats = false` and write/non-`extensions` privileges remain `false`; any genuine exposure (any non-extension relation, any `deptype='e'` write privilege, or any `deptype='e'` `SELECT` inside `auth`/`storage`/`vault`/`pgsodium`/`supabase_migrations`) triggers immediate `STOP`.

3. **`S1-GATE-07` / `S1-SPEC-04` Closure:**
   - **Routine-Kind & Extension Filtering:** Section 3.1 (Row 2), Section 4.5, and `S1-GATE-07` now restrict `pg_get_functiondef(p.oid)` to `n.nspname = 'public' AND p.prokind IN ('f', 'p')` with `NOT EXISTS` in `pg_depend` (`classid = 'pg_proc'::regclass`, `refclassid = 'pg_extension'::regclass`, `deptype = 'e'`).
   - **Crash Prevention & Confidentiality:** Aggregate functions (`prokind = 'a'`) and extension routines in `public` are inventoried strictly via catalog attributes (`proname`, `prokind`, `proowner`, `prosecdef`, `proconfig`, `proacl`) without invoking `pg_get_functiondef()`. Non-`public` body extraction remains prohibited and `public` bodies undergo automated secret-pattern redaction.

4. **`S1-GATE-10` / `S1-SPEC-09` Closure:**
   - **Pre-Use vs. Post-Audit Separation:** Replaced the single contradictory `S1-GATE-10` with **Pre-Use `S1-GATE-10A`** (secret hygiene, external append-only log initialization with operator ID, owner auth ref, UTC start timestamp, pre-run SQL script SHA-256, active redaction filter, and Supabase tier log-capability check) and **Post-Audit `S1-GATE-10B`** (secret-redaction completion across all extracted artifacts, UTC end timestamp and redacted output SHA-256 sealing before Stage 1 closeout and cleanup).
   - **Tier-Aware Platform Log Policy & Fallback:** Removed the unconditional assumption that Postgres connection logs exist on every Supabase tier; when unavailable/unretained on the active tier, `S1-GATE-10B` documents the tier limitation and uses the alternative external append-only evidence record (signed/hashed UTC start/end timestamps, verified session telemetry `pg_backend_pid()`, `current_user`, `session_user`, `inet_server_port()`, `pg_stat_ssl` row, script/output SHA-256 digests, and teardown `pg_roles` check stored outside `rafoyxeodoawqbdhfdgb`).

---

## 4. Confirmation on Unchanged `PASS` Findings (`S1-SPEC-01`, `02`, `06`, `07`, `08`)

The following five findings passed Revision 2 independent review and were **NOT altered or weakened** in Revision 3:
- **`S1-SPEC-01` (`PASS`):** `information_schema` ban and `pg_catalog`-only discovery/privilege auditing remain intact.
- **`S1-SPEC-02` (`PASS`):** Two-Tier `PUBLIC` `EXECUTE` handling (Tier 1 Hard Stop for the 13 restricted Phase 4–6 RPCs / unguarded `SECURITY DEFINER` routines; Tier 2 Baseline Drift for `0001`–`0002` + trigger/RLS helpers without pre-audit mutations and with strict zero function invocation) remains intact.
- **`S1-SPEC-06` (`PASS`):** PG 17 `SET` option (`pg_has_role(..., 'MEMBER'|'USAGE'|'SET') = false`), 6 `SET ROLE` negative probes, `rolconnlimit BETWEEN 1 AND 3`, `rolvaliduntil <= 72h`, and zero owned DB objects remain intact.
- **`S1-SPEC-07` (`PASS`):** `default_transaction_read_only = on`, bounded `lock_timeout <= 2s`, `statement_timeout <= 15s`, `idle_in_transaction_session_timeout <= 30s`, and managed Supabase `postgres` vs `supabase_admin` provisioning precheck remain intact.
- **`S1-SPEC-08` (`PASS`):** Safe read-only `42501` negative `SELECT` probes and GUC-independent write exclusion without dropping `transaction_read_only = on` remain intact.

---

## 5. Updated Acceptance Gate Status (`S1-GATE-01` – `S1-GATE-10`)

| Gate ID | Lifecycle Phase | Revision 2 Status | Revision 3 Spec Status | Remediation Basis |
|---|---|---|---|---|
| **S1-GATE-01** | Pre-Use | `PARTIAL` | **Remediated — Pending Review** | Direct vs. Supavisor Session `:5432` separated; `pg_stat_ssl WHERE pid = pg_backend_pid()` added; `verify-full` & `:6543` ban preserved. |
| **S1-GATE-02** | Pre-Use | `PASS` | **`PASS` (Unchanged)** | Preserved verbatim from Revision 2. |
| **S1-GATE-03** | Pre-Use | `PASS` | **`PASS` (Unchanged)** | Preserved verbatim from Revision 2. |
| **S1-GATE-04** | Pre-Use | `PASS` | **`PASS` (Unchanged)** | Preserved verbatim from Revision 2. |
| **S1-GATE-05** | Pre-Use | `PARTIAL` | **Remediated — Pending Review** | Added secondary schema `USAGE = false`, dynamic `pg_attribute` column check, and `pg_depend` `deptype='e'` distinction. |
| **S1-GATE-06** | Pre-Use | `PASS` | **`PASS` (Unchanged)** | Preserved verbatim from Revision 2. |
| **S1-GATE-07** | Pre-Use | `PARTIAL` | **Remediated — Pending Review** | Added `p.prokind IN ('f','p')` + `deptype='e'` exclusion on `public.pg_get_functiondef()`; `pg_default_acl` & `information_schema` ban preserved. |
| **S1-GATE-08** | Pre-Use | `PASS` | **`PASS` (Unchanged)** | Preserved verbatim from Revision 2. |
| **S1-GATE-09** | Pre-Use | `PASS` | **`PASS` (Unchanged)** | Preserved verbatim from Revision 2. |
| **S1-GATE-10A** | Pre-Use | `PARTIAL` *(was single S1-GATE-10)* | **Remediated — Pending Review** | Pre-Use secret hygiene, external audit initialization, script SHA-256, redaction filter, and tier log-capability check. |
| **S1-GATE-10B** | Post-Audit | `PARTIAL` *(was single S1-GATE-10)* | **Remediated — Pending Review** | Post-Audit redaction, output SHA-256 / UTC end-timestamp sealing, and tier-aware Supabase log check / alternative external evidence fallback. |

---

## 6. Remaining Assumptions & Limitations

1. **Pre-Provisioning Managed Role Capability (Spec Sec. 7 Item 1):** Whether Supabase `postgres` vs `supabase_admin` is required to create the non-replicated, zero-inheritance inspection role and grant `SELECT` on `supabase_migrations.schema_migrations` remains an owner check during out-of-band provisioning.
2. **Supavisor Proxy-to-DB Internal Transport:** Under Path B (Supavisor Session `:5432`), client-to-Supavisor TLS uses `sslmode=verify-full`; internal `pg_stat_ssl WHERE pid = pg_backend_pid()` reports the proxy-to-Postgres backend hop transparently (whether TLS or managed internal VPC transport).
3. **Free-Tier Postgres Connection Logging:** If `rafoyxeodoawqbdhfdgb`'s Supabase plan does not expose `log_connections`/`log_disconnections` or short retention expires them, `S1-GATE-10B` relies on the external append-only session telemetry and script/output SHA-256 evidence record.
4. **Open Non-Blocking Scope Choices (Spec Sec. 7 Items 2–6):** Deployed PostgreSQL major version check (`17` assumed from `supabase/config.jsonc`), Direct `:5432` vs Supavisor Session `:5432` network choice, Aggregate Invariant Policy (Sec. 3.3), `storage.buckets` config verification scope, and Private Staging project ref (`OD-08`).
5. **Pre-Existing Minor Enhancements Noted in Rev 2 Review (Optional Stage 1 SQL Polish):** Excluding self (`rolname <> current_user`) cleanly in `pg_has_role` SQL, checking `rolvaliduntil > now()`, autocommit/`SAVEPOINT` isolation for `SET ROLE` error probes, and interval/numeric parsing for timeout `SHOW` assertions remain standard SQL implementation practices when drafting the read-only verification queries.

---

## 7. SHA-256 Checksums & Git / Migration Preservation Evidence

### 7.1 Specification SHA-256 Checksums
| Revision | Line Count | SHA-256 Checksum |
|---|---|---|
| **Revision 1** (`NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`) | `169` | `06613623CFC40AD5BAAAA6F01243954C2AB04352C9086FBE82F2CE4F35FE5254` |
| **Revision 2** (`NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md` — Before Rev 3) | `185` | `9D23D9188D942D5093A6A8B69830417A0C61A0755D98A665E6A56C5A62B122E1` |
| **Revision 3** (`NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md` — After Rev 3) | `185` | `D86D9B55628621866707EA25B59DF1AD9E11D99D57914433F7D879773CA546A2` |
| **Revision 2 Report** (`NETPREP_STAGE_1_INSPECTION_ROLE_REVISION_2_REPORT.md` — Unchanged) | `89` | `A3911ECAACCE22E64A465D9A5CFF58B3C009F809CC1E515BA8504200060FEFF9` |
| **Revision 2 Independent Review** (`NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md` — Unchanged) | `182` | `E9A30C2BB8C89179C0FFDF04577DCC0E388A9FDBB5349D65FDBADADA23C161ED` |

### 7.2 Git Preservation & Strict Boundary Confirmation
- **Branch / `HEAD`:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`) — unchanged.
- **Staged Files:** `0` staged files (`git diff --staged --stat` empty before and after).
- **Existing Work Preserved Untouched:** `README.md`, `docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md`, `docs/PHASE_7_1_GATE_STATUS.md`, and all pre-existing untracked docs (`NETPREP_DOCUMENTATION_RECONCILIATION_REPORT.md`, `NETPREP_STAGE_0_CLOSURE_AND_STAGE_1_READINESS_REPORT.md`, `NETPREP_STAGE_1_INSPECTION_ROLE_REVISION_2_REPORT.md`, `NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md`, `NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md`, `NETPREP_V1_RELEASE_READINESS_AUDIT.md`). Zero files staged, committed, reset, or discarded.
- **Migrations `0001`–`0018`:** `18` files preserved identically (empty diff against `HEAD`).
- **Migration `0019`:** Does not exist (`Test-Path 'supabase/migrations/0019*'` = `False`) and remains **NOT AUTHORIZED**.
- **Database & Code Boundaries:** Zero Supabase connections, zero SQL execution, zero role provisioning/alteration, zero application source/environment edits, zero deployments, and Stage 1 remains **NOT AUTHORIZED** pending independent review of Revision 3.
