# NETPrep V1.0 — Stage 1 Inspection Role Revision 2 Independent Technical Review

**Review Date:** 2026-12-24  
**Reviewed Documents:**
1. [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) *(Revision 2, 185 lines, SHA-256 `9D23D9188D942D5093A6A8B69830417A0C61A0755D98A665E6A56C5A62B122E1`)*
2. [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_REVISION_2_REPORT.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_REVISION_2_REPORT.md) *(89 lines, SHA-256 `A3911ECAACCE22E64A465D9A5CFF58B3C009F809CC1E515BA8504200060FEFF9`)*

**Target Supabase Project Ref:** `rafoyxeodoawqbdhfdgb`  
**Branch / HEAD SHA:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`)  
**Review Mode:** Strict Documentation-Only Technical Review *(Zero Supabase connections, zero SQL execution, zero role provisioning, zero migrations, Stage 1 NOT authorized.)*

---

## 1. Executive Summary & Overall Verdict

### **Overall Verdict: `APPROVED WITH CONDITIONS` (Role Architecture Approved; Hold Provisioning & Stage 1 Execution Pending 4 Targeted `PARTIAL` Gate Corrections)**

Revision 2 successfully eliminates the major Revision 1 security and false-stop design flaws (`information_schema` blindness, pre-audit production mutation collisions with `0001`–`0002` `PUBLIC` grants, missing sequence/`SET`/expiry/`lock_timeout` controls, unscoped `pg_get_functiondef()`, and `:6543` transaction-pooler ambiguity). **No proposed permission grants broader access than necessary.**

However, independent PostgreSQL and Supabase-managed technical validation finds **5 `PASS`**, **4 `PARTIAL`**, and **0 `FAIL`** across `S1-SPEC-01` through `S1-SPEC-09`. Specifically:
- **`S1-SPEC-05` (`S1-GATE-01`)** blocks safe connection admission under Supavisor Session Mode (`:5432`) and uses an unfiltered `pg_stat_ssl` predicate (`pid = pg_backend_pid()` missing).
- **`S1-SPEC-04` (`S1-GATE-07`)** risks a deterministic PostgreSQL crash (`ERROR: "pg_get_functiondef" is not supported for aggregate functions`) unless `p.prokind IN ('f', 'p')` and extension-owned filtering are added.
- **`S1-SPEC-03` (`S1-GATE-05`)** omits `USAGE` schema-privilege verification on restricted schemas (`auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`) despite prohibiting `USAGE` in Section 3.2, and can false-stop on benign extension-owned system views (`extensions.pg_stat_statements`).
- **`S1-SPEC-09` (`S1-GATE-10`)** places post-execution audit artifact verification (`script/output SHA-256`) inside the **Pre-Use** Acceptance Matrix and assumes server-side Postgres connection/disconnection logs without verifying plan availability on `rafoyxeodoawqbdhfdgb`.

Revision 2 of `NETPREP_STAGE_1_INSPECTION_ROLE_REVISION_2_REPORT.md` accurately matches the Revision 2 specification text, exact before/after SHA-256 checksums, Git preservation state, and `0001`–`0018` migration preservation, inheriting only the four `PARTIAL` gate nuances documented below.

---

## 2. Independent Technical Review of Findings (`S1-SPEC-01` – `S1-SPEC-09`)

### `S1-SPEC-01` — `information_schema` Removal & `pg_catalog`-Only Mandate
1. **Verdict:** **`PASS`**
2. **Technical Reasoning:** Revision 2 completely removes `information_schema` from the permitted metadata surface and adds a mandatory `CAUTION` banner prohibiting `information_schema.tables`, `.columns`, `.routines`, `.triggers`, and `.table_constraints` for discovery or privilege auditing. Because PostgreSQL filters `information_schema` rows by active `current_user` ownership/privileges, `pg_catalog` direct querying (`pg_class`, `pg_attribute`, `pg_attrdef`, `pg_constraint`, `pg_index`, `pg_trigger`, `pg_proc`, `pg_namespace`, `pg_policies`, `pg_roles`, `pg_auth_members`, `pg_default_acl`, `pg_extension`, `pg_depend`, `pg_type`, `pg_database`) is both necessary and sufficient under zero-privilege access without granting table `SELECT`. (`pg_authid` password hashes remain excluded.)
3. **Exact Specification Section:** Section 3.1 (Table & `CAUTION` block), Section 4.6, and Section 6 (`S1-GATE-07`); Revision 2 Report Section 2 (`S1-SPEC-01`) & Section 3 (`S1-GATE-07`).
4. **Required Correction:** None for `S1-SPEC-01` itself. *(Query-safety filtering of `pg_get_functiondef()` over `pg_proc` is tracked separately under `S1-SPEC-04`.)*
5. **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-SPEC-02` — Two-Tier `PUBLIC` `EXECUTE` Policy Without Pre-Audit Production Mutations
1. **Verdict:** **`PASS`** *(with minor non-blocking clarification)*
2. **Technical Reasoning:** Cross-checking `supabase/migrations/0001`–`0018` confirms exactly 13 Phase 4–6 RPCs in `0014`, `0017`, and `0018` have `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;` (`save_practice_answer`, `submit_practice_session`, `get_practice_session_review`, `pause_practice_session`, `resume_practice_session`, `bulk_import_bank_questions`, `submit_pyq_attempt`, `get_pyq_solution`, `submit_mock_attempt`, `start_mock_attempt`, `save_mock_answer`, `get_mock_attempt_review`, `clone_mock_test`), whereas `0001` (`set_updated_at`), `0002` (`has_role`, `is_admin`, `is_super_admin`, `handle_new_user`, `assign_user_role`), and `0016` trigger functions (`guard_mock_test_immutability`, `guard_mock_child_immutability`) do not explicitly revoke `PUBLIC`. Revision 2's Two-Tier model properly makes any exposure of the 13 restricted RPCs or any unguarded mutating/exfiltrating `SECURITY DEFINER` routine a Tier 1 Hard Stop, while treating `0001`–`0002` `PUBLIC` defaults (`assign_user_role` guarded by `is_super_admin()`, triggers, and RLS helpers) as Tier 2 baseline drift without pre-audit production mutations and with strict non-invocation of all business/helper/trigger functions.
3. **Exact Specification Section:** Section 1 (Rule 4), Section 3.2 (Row 2), Section 4.5, Section 5.3 (`#4`), and Section 6 (`S1-GATE-08`); Revision 2 Report Section 2 (`S1-SPEC-02`) & Section 3 (`S1-GATE-08`).
4. **Required Correction *(Minor / Non-Blocking)*:** (a) Mention `0016` `SECURITY DEFINER` trigger functions (`guard_mock_test_immutability`, `guard_mock_child_immutability`, `prorettype = 'trigger'::regtype`) explicitly alongside `0001`–`0002` in Tier 2; (b) confirm `S1-GATE-08` evaluates `pg_proc` dynamically across **all** `public` routines and overloads (not solely 13 hardcoded OIDs) so any undeclared live overload of a restricted RPC name triggers Tier 1 Stop.
5. **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-SPEC-03` — Exhaustive Sequence, Database `CREATE`/`TEMP`, and Secondary Schema Checks
1. **Verdict:** **`PARTIAL`**
2. **Technical Reasoning:**
   - *What is right:* Adding dynamic `pg_class` enumeration (`relkind IN ('r','p','v','m','f','S')`), `has_sequence_privilege` (`USAGE`, `SELECT`, `UPDATE`), `has_database_privilege(..., 'CREATE') = false`, `has_schema_privilege(..., 'CREATE') = false`, covering secondary schemas (`auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`, `extensions`, `supabase_migrations`), and explicitly refusing to blindly run `REVOKE TEMP ON DATABASE postgres FROM PUBLIC` are technically sound.
   - *Remaining Gaps:*
     1. **Missing Schema `USAGE` Verification (`S1-GATE-05` / Section 4.3):** Section 3.2 explicitly requires `"Zero blanket grants (USAGE, SELECT, ALL TABLES, ALL SEQUENCES, ALL FUNCTIONS)"` on `auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`, and `extensions`, yet Section 4.3 and `S1-GATE-05` only test `has_schema_privilege(current_user, n.oid, 'CREATE') = false` and omit `has_schema_privilege(current_user, n.oid, 'USAGE')` verification on `auth`, `storage`, `vault`, `pgsodium`, `realtime`, and `supabase_functions` (note: on Supabase, `extensions` commonly grants `USAGE` to `PUBLIC`/roles because `supabase/config.jsonc` sets `extra_search_path: ["public", "extensions"]`, so `USAGE` on `extensions` should be audited/recorded while `USAGE` on `auth`/`storage`/`vault`/`pgsodium`/`realtime`/`supabase_functions` must be `false`).
     2. **Extension-Owned Platform Views (`extensions.pg_stat_statements`):** On Supabase Postgres, `extensions` frequently hosts extension-owned views (`pg_depend.deptype = 'e'`), such as `pg_stat_statements` / `pg_stat_statements_info`, on which `PUBLIC` often holds `SELECT` (returning `<insufficient privilege>` for other users' queries unless `pg_read_all_stats` is granted, which is forbidden here). Because `S1-GATE-05` strictly checks `"every relation in public, auth, storage, ... extensions ... except SELECT on supabase_migrations.schema_migrations"` and triggers `STOP`, an unhandled extension system view in `extensions` can trigger a false `STOP`.
     3. **Non-Dynamic Column Checks:** Section 4.3 checks `has_column_privilege` only on 7 named column groups (`questions.numerical_tolerance`, `question_options.is_correct`, etc.) rather than looping over `pg_attribute` (`attnum > 0 AND NOT attisdropped`) across all non-ledger relations (`relkind IN ('r','p','v','m','f')`).
3. **Exact Specification Section:** Section 3.2 (Rows 1, 3, 6), Section 4.3, and Section 6 (`S1-GATE-05`); Revision 2 Report Section 2 (`S1-SPEC-03`) & Section 3 (`S1-GATE-05`).
4. **Required Correction:** (a) Add `has_schema_privilege(current_user, n.oid, 'USAGE') = false` for `auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions` (and explicitly log `USAGE` state on `extensions` and `public`); (b) classify `pg_depend` (`deptype = 'e'`) extension-owned relations in `extensions` separately (stop if sensitive/non-extension or if `pg_read_all_stats` is held; otherwise record catalog privilege state without mutating extension defaults); (c) verify `has_column_privilege(current_user, c.oid, a.attnum, 'SELECT, INSERT, UPDATE') = false` dynamically across all non-dropped columns in `pg_attribute` (excluding `supabase_migrations.schema_migrations`).
5. **Blocks Provisioning or Stage 1 Acceptance:** **Blocks Stage 1 Acceptance (`S1-GATE-05`)** until clarified; does not prevent drafting role-creation DDL.

---

### `S1-SPEC-04` — Restricted `pg_get_functiondef()` Scope & Secret Redaction
1. **Verdict:** **`PARTIAL`**
2. **Technical Reasoning:** Restricting `pg_get_functiondef()` strictly to `n.nspname = 'public'` and requiring automated secret-pattern redaction before output persistence eliminates non-`public` body leakage (`auth`, `storage`, `vault`, `pgsodium`, `supabase_functions`). **However**, Section 3.1, Section 4.5, and `S1-GATE-07` omit PostgreSQL routine-kind and extension exclusions:
   - Calling `pg_get_functiondef(p.oid)` on any aggregate (`p.prokind = 'a'`) raises PostgreSQL runtime error **`ERROR: "pg_get_functiondef" is not supported for aggregate functions`** (and internal/C functions from any extension installed into `public` add unnecessary noise or edge errors).
   - Thus an unqualified query `SELECT pg_get_functiondef(p.oid) FROM pg_proc ... WHERE n.nspname = 'public'` will abort `S1-GATE-07` cleanly whenever an aggregate exists in `public`.
3. **Exact Specification Section:** Section 3.1 (Row 2), Section 4.5, Section 5.1, Section 5.3 (`#6`), and Section 6 (`S1-GATE-07`, `S1-GATE-10`); Revision 2 Report Section 2 (`S1-SPEC-04`) & Section 3 (`S1-GATE-07`).
4. **Required Correction:** Qualify all `pg_get_functiondef(p.oid)` extraction in Section 3.1, Section 4.5, and `S1-GATE-07` with:
   `p.prokind IN ('f', 'p')` AND `NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e')` (plus optional fallback/metadata listing for aggregates/extension-owned procs in `public` without calling `pg_get_functiondef` on them).
5. **Blocks Provisioning or Stage 1 Acceptance:** **Blocks Stage 1 Acceptance (`S1-GATE-07` SQL execution safety)** until `prokind IN ('f', 'p')` + extension exclusion is added; does not block out-of-band role DDL design.

---

### `S1-SPEC-05` — Project Endpoint Verification, `sslmode=verify-full` & Pooler Mode
1. **Verdict:** **`PARTIAL`**
2. **Technical Reasoning:**
   - *What is right:* Mandating `sslmode=verify-full` (banning `require`/`prefer`/`allow`/`disable`), strictly forbidding Transaction Pooler (`:6543`), requiring `:5432` (Direct or Supavisor Session Mode), and recognizing `current_database() = 'postgres'` are major improvements.
   - *Two Technical Defects in `S1-GATE-01` & Section 4.8:*
     1. **Missing `pg_backend_pid()` Filter on `pg_stat_ssl`:** `pg_stat_ssl` exposes one row per backend PID (including background workers where `ssl` is `NULL` or `false`). Querying `pg_stat_ssl.ssl = true` without `WHERE pid = pg_backend_pid()` fails scalar validation.
     2. **Supavisor Session Mode (`:5432`) vs Direct Postgres (`:5432`) TLS / SAN Mismatch:** Revision 2's Section 4.8 and `S1-GATE-01` assert *unconditionally* that (a) external host + TLS cert SAN confirms project `rafoyxeodoawqbdhfdgb` **and** (b) `pg_stat_ssl.ssl = true`. Under **Direct Postgres** (`db.rafoyxeodoawqbdhfdgb.supabase.co:5432`), both hold. Under **Supavisor Session Mode** (`aws-*.pooler.supabase.com:5432`, username `<role>.rafoyxeodoawqbdhfdgb`), the TLS SAN validates `*.pooler.supabase.com` (**not** `rafoyxeodoawqbdhfdgb`, which is only in the authenticated username routing prefix!), and `pg_stat_ssl` on the PostgreSQL backend reflects the internal proxy-to-Postgres hop inside Supabase rather than the client-to-Supavisor TLS tunnel. If the operator network uses Supavisor Session Mode (`:5432`), `S1-GATE-01` as written will falsely reject valid connections.
3. **Exact Specification Section:** Section 4.8, Section 5.3 (`#1`), Section 6 (`S1-GATE-01`), and Section 7 (Item 3); Revision 2 Report Section 2 (`S1-SPEC-05`) & Section 3 (`S1-GATE-01`).
4. **Required Correction:** (a) Qualify `pg_stat_ssl` strictly with `WHERE pid = pg_backend_pid()`; (b) split `S1-GATE-01` cleanly into **Path A (Direct Postgres `db.rafoyxeodoawqbdhfdgb.supabase.co:5432`)**: TLS `sslmode=verify-full` hostname/SAN + pinned Supabase CA + `pg_stat_ssl WHERE pid = pg_backend_pid()` `ssl = true`, vs **Path B (Supavisor Session Mode `*.pooler.supabase.com:5432`)**: TLS `sslmode=verify-full` against regional Supavisor SAN + pinned Supabase CA + verified username `<role>.rafoyxeodoawqbdhfdgb` + backend `current_user = session_user = '<role>'` + `inet_server_port() = 5432` (recording internal backend `pg_stat_ssl` state informatively without assuming client-proxy TLS visibility inside Postgres).
5. **Blocks Provisioning or Stage 1 Acceptance:** **Blocks Connection / Provisioning Admission (`S1-GATE-01`)** if Supavisor Session Mode `:5432` is required, and blocks clean gate SQL execution until `WHERE pid = pg_backend_pid()` is specified.

---

### `S1-SPEC-06` — PG 17 `SET` Option, `rolvaliduntil`, `rolconnlimit` & Zero Ownership
1. **Verdict:** **`PASS`** *(with minor non-blocking suggestions)*
2. **Technical Reasoning:** Adding `pg_has_role(current_user, oid, 'MEMBER'|'USAGE'|'SET') = false` for PostgreSQL 16/17 (`set_option`), expanding `SET ROLE` probes across `postgres`, `service_role`, `supabase_admin`, `authenticator`, `authenticated`, and `anon`, enforcing `rolconnlimit BETWEEN 1 AND 3` and bounded `rolvaliduntil IS NOT NULL` (`<= 72h`), and checking zero owned objects across `pg_class`, `pg_proc`, `pg_namespace`, `pg_type`, `pg_default_acl`, and `pg_extension` directly close ownership-based `REVOKE` bypasses and PG 17 role-assumption edge cases.
3. **Exact Specification Section:** Section 2 (Rows 8–11), Section 4.1–4.2, Section 5.3 (`#2`), and Section 6 (`S1-GATE-02`, `S1-GATE-03`); Revision 2 Report Section 2 (`S1-SPEC-06`) & Section 3 (`S1-GATE-02`, `S1-GATE-03`).
4. **Required Correction *(Minor / Non-Blocking)*:** (a) Explicitly exclude self (`r.rolname <> current_user`) in `pg_has_role` loops so self-membership never trips a false positive; (b) verify `rolvaliduntil > now()` at runtime; (c) optionally add `pg_shdepend WHERE deptype = 'o'` and `pg_database.datdba` / `pg_event_trigger.evtowner` to make zero-ownership checks universal across PostgreSQL object classes; (d) execute `SET ROLE` negative probes under autocommit or `SAVEPOINT` so the first expected `42501` error does not abort a shared SQL transaction.
5. **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-SPEC-07` — Bounded `lock_timeout` & Managed Supabase Provisioning Capabilities
1. **Verdict:** **`PASS`** *(pre-provisioning check appropriately retained in Section 7)*
2. **Technical Reasoning:** Adding bounded `lock_timeout` (`<= 2s`, e.g., `'2s'`) alongside `statement_timeout` (`<= 15s`), `idle_in_transaction_session_timeout` (`<= 30s`), and `default_transaction_read_only = on` prevents catalog inspection queries from stalling DDL or piling up locks (`AccessShareLock`). Explicitly acknowledging managed Supabase platform constraints (`postgres` vs `supabase_admin` ownership of `supabase_migrations.schema_migrations` and restricted role attributes under Supabase `supautils` hooks) in Section 4.4, `S1-GATE-06`, and Section 7 Item 1 avoids making false assumptions prior to owner provisioning.
3. **Exact Specification Section:** Section 2 (Row 12), Section 4.1, Section 4.4, Section 4.7, Section 5.3 (`#5`), Section 6 (`S1-GATE-04`, `S1-GATE-06`), and Section 7 (Item 1); Revision 2 Report Section 2 (`S1-SPEC-07`) & Section 3 (`S1-GATE-04`, `S1-GATE-06`).
4. **Required Correction *(Minor / Non-Blocking)*:** When implementing `S1-GATE-04` SQL checks, compare `statement_timeout` / `lock_timeout` / `idle_in_transaction_session_timeout` numerically (e.g., converting `current_setting(...)` cleanly in milliseconds or `interval` rather than raw string ordering like `'2s'` vs `'1500ms'`) and verify both `pg_roles.rolconfig` and session `SHOW` values.
5. **Blocks Provisioning or Stage 1 Acceptance:** **No** *(remains an explicit Section 7 Item 1 owner precheck during provisioning)*.

---

### `S1-SPEC-08` — Negative Access Probes & GUC-Independent Write Exclusion
1. **Verdict:** **`PASS`**
2. **Technical Reasoning:** Replacing hardcoded `"public.* business tables"` with dynamic `pg_class` enumeration (`S1-GATE-05`) and expanding read-only `SQLSTATE 42501` negative `SELECT` probes (`profiles`, `auth.users`, `question_answer_keys`, `test_attempts`, `test_answers`, `questions(numerical_tolerance)`, `storage.objects`) is complete and fails cleanly during privilege checking (`ExecCheckPermissions`) even on zero-row tables. Critically, Revision 2's decision in Section 4.7 **not** to run `SET TRANSACTION READ WRITE` to test write rejection avoids any trigger/sequence side effect and proves GUC-independent DDL/DML exclusion cleanly via `has_table_privilege`, `has_sequence_privilege`, `has_schema_privilege`, `has_database_privilege`, `rolsuper = false`, `rolbypassrls = false`, and zero owned objects.
3. **Exact Specification Section:** Section 4.3, Section 4.7, and Section 6 (`S1-GATE-05`, `S1-GATE-09`); Revision 2 Report Section 2 (`S1-SPEC-08`) & Section 3 (`S1-GATE-09`).
4. **Required Correction:** *(Dynamic `pg_attribute` column check and secondary schema `USAGE` check already tracked under `S1-SPEC-03`.)*
5. **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-SPEC-09` — `pg_default_acl` Consistency & External Audit Logging
1. **Verdict:** **`PARTIAL`**
2. **Technical Reasoning:**
   - *What is right:* `pg_default_acl` is now cleanly synchronized between Section 3.1 (`L45`, `L52`) and `S1-GATE-07` (`L120`), and Section 5.1 specifies concrete external append-only audit fields (operator identity, UTC timestamps, target host/port/TLS/`rafoyxeodoawqbdhfdgb`, script/output SHA-256).
   - *Remaining Gaps:*
     1. **Gate Lifecycle Sequencing Conflict (`S1-GATE-10`):** Section 6 explicitly defines `S1-GATE-01`–`S1-GATE-10` as a **Pre-Use Acceptance Matrix** (`"The provisioned role may NOT be used for Stage 1 baseline evidence collection until all 10 gates score PASS"`), yet `S1-GATE-10` requires verifying `"public.pg_get_functiondef() outputs screened/redacted... external append-only audit record (timestamps, project ref, script/output SHA-256) matches Supabase Postgres Logs for <dedicated_ro_role>"`. Those outputs and post-session audit hashes do not exist before Stage 1 runs, making `S1-GATE-10` impossible to satisfy pre-use.
     2. **Unverified Supabase Plan Postgres Log Availability:** Supabase Free-tier projects (the organization hosting `rafoyxeodoawqbdhfdgb` was previously observed on `FREE` in project context) have restricted short-window log retention and may not expose `log_connections`/`log_disconnections` or `pgaudit` events in the Dashboard Postgres Logs UI. Making Postgres Log matching a mandatory pass gate without confirming log emission availability on `rafoyxeodoawqbdhfdgb` risks an avoidable operational block.
3. **Exact Specification Section:** Section 3.1, Section 5.1, and Section 6 (`S1-GATE-07`, `S1-GATE-10`); Revision 2 Report Section 2 (`S1-SPEC-09`) & Section 3 (`S1-GATE-10`).
4. **Required Correction:** Split `S1-GATE-10` cleanly into:
   - **Pre-Use Gate (`S1-GATE-10A`):** Zero credentials in Git/env/repo/logs; external append-only audit log initialized with operator ID, pre-approved read-only script SHA-256, and session start timestamp; redaction filter enabled.
   - **Post-Stage-1 Closeout Gate (`S1-GATE-10B`):** Secret-redaction scan passed on all collected artifacts, redacted output SHA-256 and UTC end timestamp sealed in external log, and Supabase Postgres Logs cross-checked on a **best-effort / plan-supported basis** (documenting if Supabase tier limits connection-event log retention/visibility).
5. **Blocks Provisioning or Stage 1 Acceptance:** **Blocks Stage 1 Acceptance** (lifecycle sequencing bug prevents `S1-GATE-10` from passing pre-use); does not block out-of-band role provisioning DDL.

---

## 3. Gate-by-Gate Technical Review (`S1-GATE-01` – `S1-GATE-10`)

| Gate ID | Review Verdict | Technical Assessment & Edge Cases | Blocking? |
|---|---|---|---|
| **S1-GATE-01** | **`PARTIAL`** | Sound TLS `verify-full` and `:6543` ban, **but** missing `WHERE pid = pg_backend_pid()` on `pg_stat_ssl` and incompatible with Supavisor Session Mode `:5432` SAN (`*.pooler.supabase.com`) / proxy-hop `pg_stat_ssl` (`S1-SPEC-05`). | **Yes (Connection / Start Gate)** |
| **S1-GATE-02** | **`PASS`** | Strong coverage of `pg_roles` (`rolsuper`, `rolbypassrls`, `rolinherit`, `rolcanlogin`, `rolcreatedb`, `rolcreaterole`, `rolreplication`, `rolconnlimit`, `rolvaliduntil`). Check `rolvaliduntil > now()` at runtime (`S1-SPEC-06`). | No |
| **S1-GATE-03** | **`PASS`** | Covers `pg_auth_members`, PG 17 `SET` (`pg_has_role(..., 'SET')`), 6 `SET ROLE` failure targets, and zero owned objects. Exclude self in `pg_has_role`, use `SAVEPOINT`/autocommit for `SET ROLE`, and optionally add `pg_shdepend` (`S1-SPEC-06`). | No |
| **S1-GATE-04** | **`PASS`** | `transaction_read_only = on` plus bounded `lock_timeout`, `statement_timeout`, and `idle_in_transaction_session_timeout` closes lock-queue stalls (`S1-SPEC-07`). Parse duration units numerically in SQL checks. | No |
| **S1-GATE-05** | **`PARTIAL`** | Dynamic `pg_class` + sequence + DB `CREATE` checks are strong, **but** misses `has_schema_privilege(..., 'USAGE')` on `auth`/`storage`/`vault`/`pgsodium`/`realtime`/`supabase_functions`, dynamic `pg_attribute` column loop, and `deptype = 'e'` handling for benign `extensions` views (`S1-SPEC-03`). | **Yes (Stage 1 Gate)** |
| **S1-GATE-06** | **`PASS`** | Narrow `supabase_migrations.schema_migrations`-only read scope properly isolated; managed `postgres` vs `supabase_admin` grant capability explicitly tracked in Section 7 Item 1 (`S1-SPEC-07`). | No |
| **S1-GATE-07** | **`PARTIAL`** | `information_schema` removal and `pg_default_acl` sync are sound, **but** `public`-scoped `pg_get_functiondef(p.oid)` lacks `p.prokind IN ('f', 'p')` + extension exclusion (`deptype = 'e'`), risking an aggregate crash (`S1-SPEC-04`). | **Yes (Stage 1 Gate)** |
| **S1-GATE-08** | **`PASS`** | Two-Tier model properly avoids illegal pre-audit production `REVOKE` on `0001`–`0002` while stopping on any Tier 1 breach across the 13 restricted Phase 4–6 RPCs or unguarded `SECURITY DEFINER` routines (`S1-SPEC-02`). Clarify dynamic overload check + `0016` triggers. | No |
| **S1-GATE-09** | **`PASS`** | Safe read-only negative `SELECT` probes + catalog-level DDL/DML exclusion without disabling `transaction_read_only = on` (`S1-SPEC-08`). | No |
| **S1-GATE-10** | **`PARTIAL`** | Mixes Pre-Use admission with Post-Audit artifact SHA-256 / end-timestamp sealing, and assumes Postgres connection logs exist regardless of Supabase tier (`S1-SPEC-09`). | **Yes (Acceptance Gate)** |

---

## 4. Nine Core PostgreSQL & Security Domain Checks

1. **PostgreSQL Privilege Semantics & `PUBLIC` Inheritance:** Verified accurate. Spec correctly accounts for `NOINHERIT` not blocking `PUBLIC` grants, avoids unsafe `SET ROLE` or `pg_read_all_data` shortcuts, and avoids dropping `PUBLIC` `TEMP` on `postgres`. Only gap is testing schema `USAGE` on secondary restricted schemas (`S1-SPEC-03`).
2. **Supabase Managed PostgreSQL Limitations:** Well addressed for `postgres` vs `supabase_admin` (`schema_migrations`), `current_database() = 'postgres'`, `supautils` awareness, and `:6543` Supavisor ban, **except** Supavisor `:5432` TLS SAN / `pg_stat_ssl` proxy behavior (`S1-SPEC-05`), `extensions` platform extension views (`S1-SPEC-03`), and Free-tier Postgres Log availability (`S1-SPEC-09`).
3. **Read-Only Enforcement & Escalation Resistance:** Strong. Dual defense (`default_transaction_read_only = on` + zero DDL/DML/sequence/ownership privileges + `NOINHERIT` + `NOSUPERUSER` + `NOBYPASSRLS` + `SET ROLE` denial) without relying on `SET TRANSACTION READ WRITE` testing (`S1-SPEC-08`).
4. **TLS & Endpoint Verification:** `sslmode=verify-full` and `:6543` prohibition are strong, but `S1-GATE-01` needs `pid = pg_backend_pid()` and a split Direct vs Supavisor Session Mode `:5432` check (`S1-SPEC-05`).
5. **Catalog Visibility & Complete Enumeration:** `information_schema` ban (`S1-SPEC-01`) + `pg_catalog` enumeration + `pg_default_acl` (`S1-SPEC-09`) are sound; needs dynamic `pg_attribute` column check and schema `USAGE` check (`S1-SPEC-03`).
6. **`SECURITY DEFINER` & `PUBLIC` `EXECUTE` Classification:** Verified accurate against `supabase/migrations/0001`–`0018` (`13` restricted Phase 4–6 RPCs in `0014`/`0017`/`0018` vs `0001`/`0002` + `0016` trigger/helper defaults). Safe non-invocation and non-mutation rules upheld (`S1-SPEC-02`).
7. **Sensitive Metadata & Function-Body Disclosure:** `public`-scoped `pg_get_functiondef()` + secret redaction + zero PII/answer-key/`numerical_tolerance`/`auth`/`storage` grants are sound, pending `p.prokind IN ('f', 'p')` + extension filter to avoid aggregate crash (`S1-SPEC-04`).
8. **Role Expiry, Connection Limits, Memberships & Object Ownership:** `rolvaliduntil <= 72h`, `rolconnlimit BETWEEN 1 AND 3`, PG 17 `SET` option, 6 `SET ROLE` checks, and zero-ownership checks pass (`S1-SPEC-06`).
9. **Negative Access Probes & Audit Logging:** Negative `SELECT` probes (`42501`) pass (`S1-SPEC-08`); external audit logging needs Pre-Use vs Post-Audit split and plan-aware Supabase Postgres Log handling (`S1-SPEC-09`).

---

## 5. Required Pre-Execution Actions Before Authorizing Provisioning / Stage 1

Before authorizing out-of-band role provisioning or Stage 1 execution, apply one small **Revision 2.1** polish (or approved Stage 1 execution addendum) resolving the 4 `PARTIAL` findings:
1. **`S1-SPEC-05` / `S1-GATE-01`:** Add `WHERE pid = pg_backend_pid()` to `pg_stat_ssl` and separate Direct `:5432` vs Supavisor Session Mode `:5432` SAN/TLS checks.
2. **`S1-SPEC-04` / `S1-GATE-07`:** Restrict `pg_get_functiondef(p.oid)` extraction to `p.prokind IN ('f', 'p')` excluding extension-owned functions (`deptype = 'e'`).
3. **`S1-SPEC-03` / `S1-GATE-05`:** Add `has_schema_privilege(..., 'USAGE')` verification on `auth`/`storage`/`vault`/`pgsodium`/`realtime`/`supabase_functions`, dynamic `pg_attribute` column verification, and explicit `deptype = 'e'` handling for `extensions` system views.
4. **`S1-SPEC-09` / `S1-GATE-10`:** Split `S1-GATE-10` into Pre-Use Setup (`S1-GATE-10A`) vs Post-Audit Seal (`S1-GATE-10B`) with plan-aware Supabase Postgres Log verification.
*(Plus Section 7 Item 1 owner precheck on `postgres` vs `supabase_admin` provisioning capability during actual provisioning.)*

---

## 6. Verification & Boundary Compliance Evidence

| Verification Item | Verified Status |
|---|---|
| **`NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md` (Rev 2)** | Read in full (`185` lines); SHA-256 unchanged: `9D23D9188D942D5093A6A8B69830417A0C61A0755D98A665E6A56C5A62B122E1` |
| **`NETPREP_STAGE_1_INSPECTION_ROLE_REVISION_2_REPORT.md`** | Read in full (`89` lines); SHA-256 unchanged: `A3911ECAACCE22E64A465D9A5CFF58B3C009F809CC1E515BA8504200060FEFF9` |
| **Migrations `0001`–`0018`** | Unchanged (`18` files; empty diff against `HEAD`) |
| **Migration `0019`** | Absent (`Test-Path 'supabase/migrations/0019*'` = `False`) and **NOT AUTHORIZED** |
| **Git State Preservation** | `0` staged files; pre-existing tracked modifications (`README.md`, `NETPREP_COMPLETE_PRODUCT_ROADMAP.md`, `PHASE_7_1_GATE_STATUS.md`) and untracked docs untouched; only `docs/NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md` added; zero commits/resets |
| **Database / Runtime Actions** | **Zero.** No Supabase connection, no SQL execution, no role creation/alteration, no app/env edits, no deployment, Stage 1 **NOT AUTHORIZED** |
