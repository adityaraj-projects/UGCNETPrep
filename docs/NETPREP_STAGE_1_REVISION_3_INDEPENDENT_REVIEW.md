# NETPrep V1.0 — Stage 1 Inspection Role Specification Revision 3: Independent Technical Review

**Review Date:** 2026-12-25  
**Reviewed Documents (Independently Verified Line-by-Line):**
1. [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) *(Revision 3, 185 lines, SHA-256 `D86D9B55628621866707EA25B59DF1AD9E11D99D57914433F7D879773CA546A2`)*
2. [`docs/NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md`](./NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md) *(114 lines, SHA-256 `76C93B1F0ACC1280D7DB12E9B7A42EFCEA4AEB006F0ABE80FF8D8B68E87E99F4`)*
3. Prior Review Baseline: [`docs/NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md`](./NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md) *(SHA-256 `E9A30C2BB8C89179C0FFDF04577DCC0E388A9FDBB5349D65FDBADADA23C161ED`)*

**Target Supabase Project Ref:** `rafoyxeodoawqbdhfdgb`  
**Branch / HEAD SHA:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`)  
**Review Mode:** Strict Static & Documentation-Only Review *(Zero Supabase connections, zero SQL execution, zero role provisioning/alteration, zero migrations, Stage 1 NOT authorized.)*

---

## 1. Executive Summary & Overall Verdict

### **Overall Verdict: `APPROVED` (Specification Technically Sound; Provisioning & Stage 1 Execution Remain Held Pending Explicit Owner Authorization & Section 7 Dispositions)**

Independent line-by-line verification of Revision 3 of [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) confirms that all four previously `PARTIAL` acceptance gates (`S1-GATE-01`, `S1-GATE-05`, `S1-GATE-07`, `S1-GATE-10A`/`10B`) are remediated cleanly, and all five previously `PASS` findings (`S1-SPEC-01`, `S1-SPEC-02`, `S1-SPEC-06`, `S1-SPEC-07`, `S1-SPEC-08`) remain intact with zero regressions.

- **Acceptance Gate Totals:** **`11 / 11 PASS`** (`S1-GATE-01` through `S1-GATE-10B`), **`0 PARTIAL`**, **`0 FAIL`**.
- **Excessive Permissions Check:** **None.** Every control obeys strict least-privilege (`NOSUPERUSER`, `NOBYPASSRLS`, `NOINHERIT`, zero parent memberships, zero `pg_read_all_data`, zero DDL/DML/sequence/business-table/RPC `EXECUTE` grants, `public`-only function source extraction with secret redaction).
- **Remediation Report Accuracy:** Verified [`NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md`](./NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md) directly against the specification; line count, SHA-256 hashes, change matrix, and boundary claims match the actual specification text.
- **Governance Notice:** Technical approval of this specification does **not** authorize provisioning the role, executing SQL, connecting to Supabase, or starting Stage 1. Explicit owner sign-off and resolution of Section 7 operational choices remain required.

---

## 2. Gate-by-Gate Independent Technical Evaluation (`S1-GATE-01` – `S1-GATE-10B`)

### `S1-GATE-01` — Endpoint, TLS `verify-full`, Port & Backend Identity (`S1-SPEC-05`)
- **Verdict:** **`PASS`**
- **Exact Specification Section:** Section 4.8, Section 5.3 (`#1`), Section 6 (`S1-GATE-01`), Section 7 (Item 3).
- **Technical Reasoning:**
  - Cleanly separates **Path A (Direct PostgreSQL: `db.rafoyxeodoawqbdhfdgb.supabase.co:5432`)** and **Path B (Supavisor Session Mode: `aws-*.pooler.supabase.com:5432` with routing username `<role>.rafoyxeodoawqbdhfdgb`)**.
  - Mandates `sslmode=verify-full` with CA root and hostname/SAN validation across both paths (banning `require`, `prefer`, `allow`, `disable`), while accurately removing the false requirement that `rafoyxeodoawqbdhfdgb` appear inside Supavisor's `*.pooler.supabase.com` TLS certificate SAN.
  - Filters `pg_stat_ssl` strictly via `WHERE pid = pg_backend_pid()` across both paths (requiring `ssl = true` under Direct Connection and transparently logging internal proxy-to-DB transport under Supavisor Session Mode without multi-row background-worker noise).
  - Preserves strict prohibition of Supavisor Transaction Pooler (`port 6543`).
- **Remaining Risk *(Non-Blocking Implementation Note)*:** On Supabase Supavisor, both client ports `:5432` (Session) and `:6543` (Transaction) terminate onto backend Postgres port `5432`, so SQL `inet_server_port() = 5432` alone cannot prove Transaction Pooler `:6543` was avoided. Stage 1 runbooks must verify the client target port (`5432`, never `6543`) at the client DSN/socket layer alongside in-session SQL checks.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-02` — Role Attributes, Expiry & Connection Limits (`S1-SPEC-06`)
- **Verdict:** **`PASS`** *(Revalidated Unchanged)*
- **Exact Specification Section:** Section 2 (Rows 1–9), Section 4.1, Section 5.3 (`#2`), Section 6 (`S1-GATE-02`).
- **Technical Reasoning:** Confirms `rolsuper=false`, `rolbypassrls=false`, `rolinherit=false`, `rolcanlogin=true`, `rolcreatedb=false`, `rolcreaterole=false`, `rolreplication=false`, `rolconnlimit BETWEEN 1 AND 3`, and finite `rolvaliduntil IS NOT NULL` (`<= 72h`).
- **Remaining Risk *(Minor / Non-Blocking)*:** Confirm `rolvaliduntil > now()` at verification runtime (if expired, login fails cleanly anyway).
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-03` — Memberships, PG 17 `SET` Option, `SET ROLE` & Zero Ownership (`S1-SPEC-06`)
- **Verdict:** **`PASS`** *(Revalidated Unchanged)*
- **Exact Specification Section:** Section 2 (Rows 10–11), Section 4.2, Section 5.3 (`#2`), Section 6 (`S1-GATE-03`).
- **Technical Reasoning:** Verifies `0` parent `pg_auth_members` edges, `pg_has_role(current_user, oid, 'MEMBER'|'USAGE'|'SET') = false` for all other roles (closing PostgreSQL 16/17 `set_option` indirect escalation), negative `SET ROLE` failure (`SQLSTATE 42501`) against `postgres`, `service_role`, `supabase_admin`, `authenticator`, `authenticated`, and `anon`, and zero owned objects across `pg_class`, `pg_proc`, `pg_namespace`, `pg_type`, `pg_default_acl`, and `pg_extension`.
- **Remaining Risk *(Minor / Non-Blocking)*:** In Stage 1 verification SQL, exclude self (`r.rolname <> current_user`) cleanly when iterating `pg_roles` with `pg_has_role`, run negative `SET ROLE` probes in autocommit or inside `SAVEPOINT` blocks so expected `42501` errors do not abort the transaction, and optionally add `pg_shdepend` (`deptype = 'o'`) + `pg_database.datdba`.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-04` — Read-Only Default GUC, Bounded `lock_timeout` & Session Timeouts (`S1-SPEC-07`)
- **Verdict:** **`PASS`** *(Revalidated Unchanged)*
- **Exact Specification Section:** Section 2 (Row 12), Section 4.1, Section 4.7, Section 5.3 (`#5`), Section 6 (`S1-GATE-04`).
- **Technical Reasoning:** Requires `transaction_read_only = on`, bounded non-zero `lock_timeout` (`<= 2s`), bounded non-zero `statement_timeout` (`<= 15s`), and bounded non-zero `idle_in_transaction_session_timeout` (`<= 30s`), preventing lock-queue stalls and unbounded metadata queries without mistaking GUCs for privilege isolation.
- **Remaining Risk *(Minor / Non-Blocking)*:** Stage 1 verification SQL should parse duration strings/units into milliseconds or intervals (`extract(epoch from ...)` / `pg_settings.setting`) rather than using raw string comparisons (`'2s'` vs `'1500ms'`), and check both `pg_roles.rolconfig` and runtime `SHOW`.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-05` — Schema `USAGE`/`CREATE`, Dynamic Relations/Columns, Sequences & Extension Classification (`S1-SPEC-03` / `S1-SPEC-08`)
- **Verdict:** **`PASS`**
- **Exact Specification Section:** Section 3.2 (Rows 1, 3, 4, 5, 6), Section 4.3, Section 5.3 (`#3`), Section 6 (`S1-GATE-05`).
- **Technical Reasoning:**
  - *Schema `USAGE` & `CREATE`:* Checks `has_schema_privilege(current_user, n.oid, 'USAGE') = false` across restricted schemas (`auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`), records `USAGE` transparently on `public`, `extensions`, and `supabase_migrations`, and enforces `CREATE = false` across all schemas and the current database (safely documenting default `PUBLIC` `TEMP` without mutating production `postgres` database defaults).
  - *Dynamic Relations & `pg_attribute` Columns:* Enumerates all relations (`relkind IN ('r','p','v','m','f')`) and all non-dropped columns (`pg_attribute` where `attnum > 0 AND NOT attisdropped`), enforcing `INSERT`/`UPDATE`/`DELETE`/`TRUNCATE`/`REFERENCES`/`TRIGGER` = `false` across all relations and `SELECT` = `false` everywhere outside the two narrowly scoped allowances.
  - *Sequences:* Enforces `has_sequence_privilege(..., 'USAGE'|'SELECT'|'UPDATE') = false` across all `relkind = 'S'` objects in all non-catalog schemas (no extension exemption for sequences).
  - *Extension Exclusion Safety Check:* `pg_depend` (`classid = 'pg_class'::regclass AND objid = c.oid AND refclassid = 'pg_extension'::regclass AND deptype = 'e'`) **cannot** mask genuine sensitive exposure because: (1) write grants on `deptype = 'e'` objects still trigger `STOP`; (2) `SELECT` on `deptype = 'e'` objects inside `auth`, `storage`, `vault`, `pgsodium`, or `supabase_migrations` still triggers `STOP`; (3) any `deptype = 'e'` carve-out in `extensions` applies **only** to legitimate read-only platform extension system views (e.g., `pg_stat_statements` / `pg_stat_statements_info`) **when `pg_read_all_stats = false`** (in PostgreSQL, `pg_stat_statements` redacts all other roles' SQL text to `<insufficient privilege>` unless `pg_read_all_stats` or superuser is held).
- **Remaining Risk *(Minor / Non-Blocking Stage 1 SQL Hardening)*:** In the executable Stage 1 SQL script: (a) enforce `c.relkind = 'v'` (plus expected extension view allowlist, e.g. `pg_stat_statements%`) inside the `extensions` `deptype = 'e'` carve-out so no extension-owned table (`'r'`) or foreign table (`'f'`) in `extensions` can silently bypass `STOP`; (b) test column-level `INSERT`/`UPDATE`/`REFERENCES` on `supabase_migrations.schema_migrations` as well (skipping only `SELECT` on the ledger); and (c) require `USAGE = false` on any unexpected custom schemas outside `public`/`extensions`/`supabase_migrations`.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-06` — Migration Ledger Access Scope (`S1-SPEC-07`)
- **Verdict:** **`PASS`** *(Revalidated Unchanged)*
- **Exact Specification Section:** Section 3.1 (Row 4), Section 4.4, Section 6 (`S1-GATE-06`), Section 7 (Item 1).
- **Technical Reasoning:** Restricts ledger access strictly to `USAGE` on `supabase_migrations` plus `SELECT` on `supabase_migrations.schema_migrations` only (never `ALL TABLES`), with managed Supabase `postgres` vs `supabase_admin` grant-capability verification tracked cleanly in Section 7 Item 1 for owner provisioning.
- **Remaining Risk:** Out-of-band provisioning must determine whether `postgres` or `supabase_admin` owns `supabase_migrations.schema_migrations` on `rafoyxeodoawqbdhfdgb` (already documented as Section 7 Item 1).
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-07` — `pg_catalog`-Only Metadata & Filtered `public` Function-Body Check (`S1-SPEC-01` / `S1-SPEC-04` / `S1-SPEC-09`)
- **Verdict:** **`PASS`**
- **Exact Specification Section:** Section 3.1 (Rows 1–2 & `CAUTION`), Section 4.5, Section 4.6, Section 5.1, Section 6 (`S1-GATE-07`).
- **Technical Reasoning:**
  - Completely bans `information_schema` (`pg_catalog` only, including `pg_default_acl` synchronized in Section 3.1).
  - Restricts `pg_get_functiondef(p.oid)` extraction strictly to `n.nspname = 'public' AND p.prokind IN ('f', 'p')` excluding extension-owned routines (`NOT EXISTS` in `pg_depend` with `classid = 'pg_proc'::regclass AND refclassid = 'pg_extension'::regclass AND deptype = 'e'`).
  - Completely prevents PostgreSQL's `ERROR: "pg_get_functiondef" is not supported for aggregate functions` crash on `prokind = 'a'` aggregates, inventories aggregates/extension routines safely via catalog metadata only, forbids non-`public` body extraction (`auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`), and enforces automated secret-pattern redaction before output persistence.
  - Because `pg_proc` queries operate by `p.oid` (and `pg_get_function_identity_arguments(p.oid)`), **function overloads** with identical `proname` are individually extracted without shadowing.
- **Remaining Risk *(Minor / Non-Blocking)*:** Always emit `p.oid` and `pg_get_function_identity_arguments(p.oid)` alongside `p.proname` in Stage 1 outputs so overloads are uniquely keyed, and keep `prokind IN ('f', 'p')` strict (never `'w'` or `'a'`).
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-08` — Two-Tier Function `EXECUTE` Isolation (`S1-SPEC-02`)
- **Verdict:** **`PASS`** *(Revalidated Unchanged)*
- **Exact Specification Section:** Section 1 (Rule 4), Section 3.2 (Row 2), Section 4.5, Section 5.3 (`#4`), Section 6 (`S1-GATE-08`).
- **Technical Reasoning:** Correctly enforces zero invocation of any business, helper, trigger, or `SECURITY DEFINER` routine, hard `STOP` on any `PUBLIC`/`<ro_role>` `EXECUTE` exposure for the `13` restricted Phase 4–6 RPCs (`0014`/`0017`/`0018`) or any unguarded mutating/exfiltrating `SECURITY DEFINER` routine (Tier 1), and logs `0001`–`0002` `PUBLIC` defaults (`assign_user_role` guarded by `is_super_admin()`, triggers, RLS predicates) as baseline drift without pre-audit production mutations (Tier 2).
- **Remaining Risk *(Minor / Non-Blocking)*:** Evaluate Tier 1 across **all** `pg_proc` rows (and overloads of the `13` RPC names) rather than only exact hardcoded parameter signatures, and document `0016` trigger functions (`guard_mock_test_immutability`, `guard_mock_child_immutability`, `prorettype = 'trigger'::regtype`) cleanly under Tier 2 alongside `0001`–`0002`.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-09` — Non-Destructive Negative Probes & GUC-Independent Write Exclusion (`S1-SPEC-08`)
- **Verdict:** **`PASS`** *(Revalidated Unchanged)*
- **Exact Specification Section:** Section 4.3, Section 4.7, Section 6 (`S1-GATE-09`).
- **Technical Reasoning:** Combines safe read-only `SQLSTATE 42501` negative `SELECT` probes across sensitive relations (`profiles`, `auth.users`, `question_answer_keys`, `test_attempts`, `test_answers`, `questions(numerical_tolerance)`, `storage.objects`) with catalog-level privilege verification across all tables, columns, sequences, schemas, and DB `CREATE`, proving write exclusion without disabling `transaction_read_only = on`.
- **Remaining Risk:** None.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

### `S1-GATE-10A` & `S1-GATE-10B` — Pre-Use Audit Setup vs. Post-Audit Evidence Sealing (`S1-SPEC-04` / `S1-SPEC-09`)
- **Verdict:** **`PASS`**
- **Exact Specification Section:** Section 5.1, Section 5.2, Section 6 (`S1-GATE-10A`, `S1-GATE-10B`).
- **Technical Reasoning:**
  - *Clean Lifecycle Separation:* `S1-GATE-10A` validates pre-run secret hygiene, initializes the external append-only audit ledger outside `rafoyxeodoawqbdhfdgb` (operator ID, owner auth ref, UTC start timestamp, connection mode + `verify-full`, `current_user`/`session_user`, pre-run SQL script SHA-256, active redaction filter, and project-tier Postgres log check) *before* baseline queries execute. `S1-GATE-10B` enforces final secret-pattern redaction across all outputs (including `public.pg_get_functiondef()` bodies), UTC end-timestamp + output-bundle SHA-256 sealing *after* execution and *before* Stage 1 sign-off.
  - *Tier-Aware Platform Logging & Alternative External Record:* Removes the false assumption that Free-tier Supabase Postgres always exposes `log_connections`/`log_disconnections` UI logs, defining a complete external append-only fallback record (UTC start/end timestamps, verified session telemetry `pg_backend_pid()`, `current_user`, `session_user`, `inet_server_port()`, `pg_stat_ssl` row, script/output SHA-256 digests, and teardown `pg_roles` check stored outside `rafoyxeodoawqbdhfdgb`).
- **Remaining Risk *(Minor / Non-Blocking Execution Sequencing Note)*:** Seal Stage 1 evidence (`output SHA-256`, UTC query-end timestamp) in the external append-only ledger as **`S1-GATE-10B` Closeout Entry**, immediately run Section 5.2 teardown (`REVOKE`/`DROP ROLE` + `pg_roles` confirmation), and append the final teardown-confirmation entry to the external ledger so `S1-GATE-10B` sealing never waits on teardown nor causes a circular dependency.
- **Blocks Provisioning or Stage 1 Acceptance:** **No.**

---

## 3. Revalidation Summary for All Five Previously `PASS` Findings

| Finding ID | Prior Rev 2 Verdict | Rev 3 Revalidation | Confirmation |
|---|---|---|---|
| **S1-SPEC-01** | `PASS` | **`PASS`** | `information_schema` stays banned (`CAUTION`); `pg_catalog` direct access only (`pg_authid` excluded). |
| **S1-SPEC-02** | `PASS` | **`PASS`** | Two-Tier `PUBLIC` `EXECUTE` model, 13 restricted Phase 4–6 RPCs, zero pre-audit production mutations, and zero function invocations preserved intact. |
| **S1-SPEC-06** | `PASS` | **`PASS`** | `rolvaliduntil <= 72h`, `rolconnlimit BETWEEN 1 AND 3`, PG 17 `SET` membership check, 6 `SET ROLE` error probes, and zero DB ownership preserved intact. |
| **S1-SPEC-07** | `PASS` | **`PASS`** | Bounded `lock_timeout <= 2s`, `statement_timeout <= 15s`, `idle_in_transaction_session_timeout <= 30s`, `default_transaction_read_only = on`, narrow ledger scope, and Sec. 7 Item 1 precheck intact. |
| **S1-SPEC-08** | `PASS` | **`PASS`** | Dynamic enumeration + read-only `42501` negative probes + GUC-independent write exclusion without disabling `transaction_read_only = on` intact. |

---

## 4. Non-Blocking Operational Notes for Future Stage 1 SQL Implementation

*(None of these require blocking Revision 3 or adding Revision 4; incorporate directly when authoring the Stage 1 read-only verification SQL script after owner authorization:)*
1. Verify client target port `5432` (never `:6543`) externally in connection config/URI (`S1-GATE-01`), not solely via `inet_server_port()`.
2. Keep the `extensions` `deptype = 'e'` `SELECT` carve-out in `S1-GATE-05` SQL restricted to `relkind = 'v'` audited stats views (`pg_stat_statements%`), test column-level `INSERT`/`UPDATE`/`REFERENCES` on `schema_migrations` too, and require `USAGE = false` on any unexpected custom schema.
3. Always project `p.oid` and `pg_get_function_identity_arguments(p.oid)` alongside `p.proname` in `S1-GATE-07` / `S1-GATE-08` so function overloads remain distinct.
4. Exclude self (`rolname <> current_user`), parse timeout settings numerically, execute `SET ROLE` negative probes in autocommit or `SAVEPOINT`, and append Section 5.2 teardown confirmation immediately after `S1-GATE-10B` evidence sealing in the external append-only ledger.

---

## 5. Integrity, SHA-256 & Boundary Verification Evidence

### 5.1 SHA-256 Checksums
| Document | Before Review SHA-256 | After Review SHA-256 | Status |
|---|---|---|---|
| `docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md` (Rev 3, `185` lines) | `D86D9B55628621866707EA25B59DF1AD9E11D99D57914433F7D879773CA546A2` | Verified unchanged post-review | Untouched |
| `docs/NETPREP_STAGE_1_REVISION_3_REMEDIATION_REPORT.md` (`114` lines) | `76C93B1F0ACC1280D7DB12E9B7A42EFCEA4AEB006F0ABE80FF8D8B68E87E99F4` | Verified unchanged post-review | Untouched |
| `docs/NETPREP_STAGE_1_REVISION_2_INDEPENDENT_REVIEW.md` (`182` lines) | `E9A30C2BB8C89179C0FFDF04577DCC0E388A9FDBB5349D65FDBADADA23C161ED` | Verified unchanged post-review | Untouched |
| `docs/NETPREP_STAGE_1_REVISION_3_INDEPENDENT_REVIEW.md` | *(New)* | Computed post-write & reported in response | Created |

### 5.2 Strict Boundary & Git Preservation Confirmation
- **Branch / `HEAD`:** `docs/p70-ir-09-evidence-update` (`10c9bce5ae5e7fcb5e303373745a88daf54b7548`) — unchanged.
- **Git Working Tree:** `0` staged files (`git diff --staged --stat` empty); pre-existing modified files (`README.md`, `docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md`, `docs/PHASE_7_1_GATE_STATUS.md`) and all pre-existing untracked docs untouched; zero commits, resets, or discards.
- **Migrations `0001`–`0018`:** `18` files completely unchanged (empty diff against `HEAD`).
- **Migration `0019`:** Does not exist (`Test-Path 'supabase/migrations/0019*'` = `False`) and remains **NOT AUTHORIZED**.
- **Runtime / Database Actions:** **Zero.** No Supabase connection, no SQL execution, no role creation/modification, no app/env edits, no deployment, and **Stage 1 remains NOT AUTHORIZED** until explicit owner approval.
