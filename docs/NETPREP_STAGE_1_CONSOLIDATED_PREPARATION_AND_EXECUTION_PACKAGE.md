# NETPrep V1.0 — Stage 1 Consolidated Preparation & Read-Only Execution Package

**Document Date:** 2026-12-25  
**Document Revision:** Revision 3.1 *(Aligned with `NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md` Rev 3.1)*  
**Target Supabase Project Ref:** `rafoyxeodoawqbdhfdgb` *(Branch / HEAD: `docs/p70-ir-09-evidence-update` @ `10c9bce5ae5e7fcb5e303373745a88daf54b7548`)*  
**Authoritative Spec Reference:** [`docs/NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](./NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) *(Revision 3.1)*  
**Owner Disposition Reference:** [`docs/NETPREP_STAGE_1_OWNER_DISPOSITION_READINESS_REPORT.md`](./NETPREP_STAGE_1_OWNER_DISPOSITION_READINESS_REPORT.md)  
**Authorization Status:** **PREPARATION PACKAGE ONLY — NEITHER ROLE PROVISIONING (`OD-S1-01`) NOR STAGE 1 AUDIT EXECUTION (`OD-S1-08`) IS AUTHORIZED**

> [!CAUTION]
> **NO SQL EXECUTED & STRICT SESSION IDENTITY RULE:** Zero SQL has been executed against Supabase (`rafoyxeodoawqbdhfdgb`), zero roles have been created, migrations `0001`–`0018` remain immutable, and migration `0019` does not exist and remains unauthorized. When authorized, **every Stage 1 verification and baseline audit query (Section 3B) MUST run inside an authenticated `netprep_stage1_inspector` session (`psql -X` via Supavisor Session Mode `:5432`, `sslmode=verify-full`) — NEVER inside an owner `postgres` SQL Editor session.**

---

## 1. Current Stage 1 Governance Position

- **Stage 0:** Closed (`OD-01`–`OD-11` recorded; `DOC-CON-01`–`06` reconciled).
- **Stage 1 Role Spec (Revision 3.1):** Addresses all technical/security controls including exclusive inspector-session execution, PG 17 recursive `pg_auth_members` option semantics (`inherit_option`, `set_option`, `admin_option`), zero blanket extension exclusions, zero `assign_user_role` baseline exemptions, overload-complete `has_role`/`is_admin`/`is_super_admin` verification, explicit `CONNECT` verification, and exact metadata-vs-application function-call wording.
- **Held Owner Authorizations:** `OD-S1-01` (role provisioning), `OD-S1-02` (managed provisioning verification), `OD-S1-08` (Stage 1 execution).
- **Finalized Execution Parameters Pending Owner Go/No-Go:** `netprep_stage1_inspector`, `CONNECTION LIMIT 2`, dynamic `VALID UNTIL = now() + 48 hours` (inside `<= 72h` upper bound), `lock_timeout = 2s`, `statement_timeout = 15s`, `idle_in_transaction_session_timeout = 30s`, `Path B` Supavisor Session Mode `aws-0-ap-south-1.pooler.supabase.com:5432`, `sslmode=verify-full` + official pinned Supabase Root CA, external append-only audit ledger, `Option A` aggregate summary (outside inspection role), and separate owner-side Storage Dashboard config check (zero `storage` grants to inspector).
- **Deferred Decisions:** `OD-S1-09` (Private Staging project ref — deferred until pre-Stage-3).

---

## 2. Consolidated Provisioning Readiness Checklist (Task 2)

Every block below must complete cleanly in order **only after explicit owner authorization (`OD-S1-01`, `OD-S1-02`, `OD-S1-08`)**:

### 2.1 Owner-Only Provisioning Capabilities (`OD-S1-01`, `OD-S1-02`)
- [ ] **CHK-01:** Explicit owner authorization recorded for out-of-band temporary inspection role provisioning on `rafoyxeodoawqbdhfdgb` (never as migration `0019`).
- [ ] **CHK-02:** Owner executes atomic `BEGIN; ... COMMIT;` SQL in Dashboard SQL Editor creating `netprep_stage1_inspector` initially with **`NOLOGIN`** (zero password literal in Studio query history), execution-time `VALID UNTIL = now() + interval '48 hours'`, `NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 2`, and GUCs (`default_transaction_read_only = on`, `lock_timeout = '2s'`, `statement_timeout = '15s'`, `idle_in_transaction_session_timeout = '30s'`).
- [ ] **CHK-03:** Owner grants solely `USAGE ON SCHEMA supabase_migrations` and `SELECT ON TABLE supabase_migrations.schema_migrations` (`0` business/schema/sequence/function grants; `0` `pg_read_all_data`/`supabase_read_only_user`/`postgres`/`service_role` memberships). Failure aborts the entire transaction cleanly without broadening grants.
- [ ] **CHK-04:** Owner sets high-entropy inspector password interactively via local `psql -X` `\password netprep_stage1_inspector` (client-side `SCRAM-SHA-256`; zero plaintext in shell history, `psql_history`, Studio history, `.env`, or Git) and enables `ALTER ROLE netprep_stage1_inspector WITH LOGIN;`.

### 2.2 Connection Mode & Network Preflight (`OD-S1-04`, `S1-GATE-01`)
- [ ] **CHK-05:** Local machine verified IPv4-only (`ipconfig` lacks global IPv6); connect as inspector via **Path B — Supavisor Session Mode (`aws-0-ap-south-1.pooler.supabase.com:5432`)** using username `netprep_stage1_inspector.rafoyxeodoawqbdhfdgb` (unless using an IPv6-capable host for Path A Direct `:5432`).
- [ ] **CHK-06:** Verify at the client DSN/socket layer that target port is **`5432`** (**never `:6543` Transaction Pooler**).

### 2.3 TLS / CA Verification (`OD-S1-05`, `S1-GATE-01`)
- [ ] **CHK-07:** Stage official Supabase Root CA bundle (`prod-ca-2021.crt`) outside Git and enforce `sslmode=verify-full&sslrootcert=<path>` (`require`/`prefer`/`allow`/`disable` prohibited).
- [ ] **CHK-08:** Confirm handshake SAN matches `*.pooler.supabase.com` (**Path B**) or `db.rafoyxeodoawqbdhfdgb.supabase.co` (**Path A**), assert `current_user = session_user = 'netprep_stage1_inspector'` inside the live `psql` session (ABORT if not!), and query `pg_stat_ssl WHERE pid = pg_backend_pid()`.

### 2.4 Inspector Session Attribute, Recursive Membership, Timeout & Ownership Checks (`S1-GATE-02` – `S1-GATE-04`)
- [ ] **CHK-09:** Inside the live `netprep_stage1_inspector` session, verify `pg_roles` flags (`rolsuper=false`, `rolbypassrls=false`, `rolinherit=false`, `rolcanlogin=true`, `rolcreatedb=false`, `rolcreaterole=false`, `rolreplication=false`, `rolconnlimit BETWEEN 1 AND 3`, `rolvaliduntil > now() AND <= now() + interval '48 hours 5 minutes'`).
- [ ] **CHK-10:** Verify recursive `pg_auth_members` inspection tracking `inherit_option`, `set_option`, `admin_option`, and cumulative `path_inherits` = `0` rows; `pg_has_role(current_user, oid, 'MEMBER'|'USAGE'|'SET') = false` across all non-self roles; six `SET ROLE` probes (`postgres`, `service_role`, `supabase_admin`, `authenticator`, `authenticated`, `anon`) fail (`42501`); zero owned DB objects (`pg_class`, `pg_proc`, `pg_namespace`, `pg_type`, `pg_default_acl`, `pg_extension`, `pg_database`, `pg_shdepend`).
- [ ] **CHK-11:** Verify runtime `SHOW transaction_read_only = on` *(secondary GUC hygiene only, never relied upon as primary security)* and numerically bounded `lock_timeout` (`<= 2s`), `statement_timeout` (`<= 15s`), and `idle_in_transaction_session_timeout` (`<= 30s`).

### 2.5 `CONNECT`, `PUBLIC`, Relation, Sequence, Column & Function `EXECUTE` Checks (`S1-GATE-05`, `07`, `08`, `09`)
- [ ] **CHK-12:** Inside the live `netprep_stage1_inspector` session, confirm `has_database_privilege(current_user, current_database(), 'CONNECT') = true` (STOP if `false` — never auto-grant), `CREATE = false`, `PUBLIC` `TEMP` noted without mutating `postgres`, recursive ACL classification (`PUBLIC grantee=0`, `DIRECT`, `INHERITED_EFFECTIVE` vs `MEMBERSHIP_NON_INHERITED`) across `pg_database.datacl`, `pg_namespace.nspacl`, `pg_class.relacl` (`'s'` sequence / `'r'` relation), `pg_attribute.attacl` (`COALESCE(attacl, '{}'::aclitem[])`), and `pg_proc.proacl` (`'f'`).
- [ ] **CHK-13:** Execute exhaustive relation (`G`), sequence (`H`, checking `USAGE`/`SELECT`/`UPDATE`), and non-catalog function (`I`, `J`, `K`, `L`) sweeps as `netprep_stage1_inspector` — **no application-defined routines, RPCs, trigger functions, or business functions are invoked; only reviewed PostgreSQL built-in catalog/metadata and privilege-inspection functions are used**:
  - Zero blanket extension exclusion: only exact `(extname, schema IN ('extensions','public') AND p.pronamespace = e.extnamespace, proname, identity_args, prosecdef=false, prokind='f')` allowlisted stateless `pgcrypto` routines verified from `pgcrypto--1.3.sql` (`crypt(text, text)`, `gen_salt(text)`, `gen_salt(text, integer)`, `gen_random_bytes(integer)`, `gen_random_uuid()`, `digest(text, text)`, `digest(bytea, text)`, `hmac(text, text, text)`, `hmac(bytea, bytea, text)`) are allowlisted, and extension branches are evaluated **before** generic trigger/helper branches. Any unexpected overload, signature, schema, or `SECURITY DEFINER` extension routine triggers `FAIL / STOP`.
  - **Zero baseline exemption for `assign_user_role`**: inspect every overload (`Query K`); any effective `EXECUTE` by `current_user` triggers `FAIL / STOP`.
  - Inspect **every overload** of `has_role`, `is_admin`, `is_super_admin` (`Query L`: `prosecdef`, `proconfig`, definition, `EXECUTE`) cleanly rather than assuming safety by name.

### 2.6 Schema, Extension & `pg_catalog` Checks (`S1-GATE-05` – `S1-GATE-07`)
- [ ] **CHK-14:** Verify `has_schema_privilege(current_user, n.oid, 'USAGE') = false` on `auth`, `storage`, `vault`, `pgsodium`, `realtime`, `supabase_functions`, and unexpected custom schemas; record `USAGE` on `public`, `extensions`, `supabase_migrations`.
- [ ] **CHK-15:** Verify `pg_depend` (`deptype='e'`) relation carve-out in `extensions` is limited strictly to `relkind = 'v'` audited stats views (`pg_stat_statements%`) with `pg_read_all_stats = false`.
- [ ] **CHK-16:** Confirm zero `information_schema` usage and confirm `public.pg_get_functiondef(p.oid)` extraction is restricted to `n.nspname = 'public' AND p.prokind IN ('f','p')` excluding `deptype = 'e'` (except explicit `Query K`/`L` checks).

### 2.7 Audit Ledger & Script Hash (`S1-GATE-10A`)
- [ ] **CHK-17:** Compute SHA-256 of the finalized inspector SQL script before connecting; initialize external append-only audit ledger outside `rafoyxeodoawqbdhfdgb` with operator ID, owner auth ref (`OD-S1-08`), UTC start timestamp, target ref, `Path B` `:5432` + `verify-full`, `netprep_stage1_inspector`, script SHA-256, active regex redaction filter, and tier Postgres log check.

### 2.8 Pre-Use Evidence Seal (`S1-GATE-01` – `S1-GATE-10A`)
- [ ] **CHK-18:** Record `PASS` for every Pre-Use gate (`S1-GATE-01`–`10A`) inside the `netprep_stage1_inspector` session **before** collecting full catalog baseline outputs (`SQL-4`). Any `FAIL / STOP` condition halts immediately without altering production permissions.

### 2.9 Post-Audit Evidence Seal (`S1-GATE-10B`) & Owner Evidence Review
- [ ] **CHK-19:** Owner reviews outputs alongside separate non-PII `Option A` aggregate summary and `storage.buckets` Dashboard check; screen all artifacts through secret-pattern redaction; seal UTC query-end timestamp, redacted output bundle SHA-256, and tier log result (or external telemetry fallback) in the external append-only ledger before closeout.

### 2.10 Owner-Only Teardown & Revocation Confirmation (Spec Sec. 5.2)
- [ ] **CHK-20:** **ONLY under separate explicit teardown authorization:** Execute `Owner SQL-T1` (`T1-A` terminate idle inspector backends -> `T1-B` capture inspector role OID and run OID-scoped `pg_shdepend`, `nspacl`, `relacl`, and `pg_attribute.attacl` inspection -> `T1-C` explicit reverse-order revokes including any separately documented column-level revokes, with zero error swallowing and zero `DROP OWNED` -> `T1-D` pre-drop `0`-row check for `insp.oid` across `pg_shdepend`, `nspacl`, `relacl`, and `attacl` -> `T1-E` `DROP ROLE` + post-drop check for role absence and captured `<INSPECTOR_OID>` residual `pg_shdepend` / ACL references without rejecting unrelated roles), purge transient credentials, and append teardown confirmation to the external ledger.

---

## 3. Role-Separated Stage 1 Execution Package (Task 3 — NOT EXECUTED)

### 3A. Owner-Only Provisioning & Teardown Operations *(Never Used as Audit Substitute)*

#### Owner SQL-P1 — Atomic Role Creation & Narrow Grants (`Supabase Dashboard → SQL Editor` as `postgres`)
```sql
BEGIN;

DO $$
DECLARE
  v_expiry timestamptz := now() + interval '48 hours';
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'netprep_stage1_inspector') THEN
    RAISE EXCEPTION 'Role netprep_stage1_inspector already exists; run cleanup first instead of overwriting.';
  END IF;

  EXECUTE format(
    'CREATE ROLE netprep_stage1_inspector WITH NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 2 VALID UNTIL %L',
    to_char(v_expiry AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );
END $$;

ALTER ROLE netprep_stage1_inspector SET default_transaction_read_only = on;
ALTER ROLE netprep_stage1_inspector SET lock_timeout = '2s';
ALTER ROLE netprep_stage1_inspector SET statement_timeout = '15s';
ALTER ROLE netprep_stage1_inspector SET idle_in_transaction_session_timeout = '30s';

-- Narrow migration-ledger grants ONLY (failure triggers full transaction rollback)
GRANT USAGE ON SCHEMA supabase_migrations TO netprep_stage1_inspector;
GRANT SELECT ON TABLE supabase_migrations.schema_migrations TO netprep_stage1_inspector;

COMMIT;
```

#### Owner Step P2 — Zero-Plaintext Password Setup & `LOGIN` Activation (Local Interactive `psql -X`)
```powershell
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -X "host=aws-0-ap-south-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.rafoyxeodoawqbdhfdgb sslmode=verify-full sslrootcert=PATH_TO_SUPABASE_CA_CERT"
```
```sql
\password netprep_stage1_inspector
ALTER ROLE netprep_stage1_inspector WITH LOGIN;
\q
```

#### Owner SQL-T1 — Post-Audit / Emergency Teardown (**REVIEW ONLY — NOT AUTHORIZED; Separate Explicit Approval Required**, Zero Swallowed Errors)
> [!CAUTION]
> **DO NOT EXECUTE WITHOUT SEPARATE EXPLICIT OWNER AUTHORIZATION:** `SQL-T1` modifies production role/ACL metadata (`REVOKE` + `DROP ROLE`) and remains **NOT AUTHORIZED**. Run each step individually inside `Supabase Dashboard → SQL Editor` (`rafoyxeodoawqbdhfdgb`) only after explicit teardown approval; **STOP immediately** on any unexpected row or error without swallowing exceptions and without using `DROP OWNED`.

```sql
-- T1-A. Terminate active/idle inspector sessions
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE usename = 'netprep_stage1_inspector' AND pid <> pg_backend_pid();
```

```sql
-- T1-B. CAPTURE INSPECTOR ROLE OID & RUN OID-SCOPED DEPENDENCY + ACL SOURCE DIAGNOSTIC (run BEFORE revokes)
-- NOTE 1: pg_shdepend inspects shared-dependency links ONLY and does NOT itself constitute a direct ACL privilege listing.
-- NOTE 2: Every check below filters STRICTLY by the inspector's own OID (insp.oid). Unrelated roles' legitimate schema,
--         table, and column ACL entries are ignored and MUST NOT be treated as failures or revoked.
-- Capture and record the numeric inspector_oid returned by row 1 (represented below as <INSPECTOR_OID> for post-drop T1-E).
-- Preserved rafoyxeodoawqbdhfdgb Gate evidence expects ONLY:
--   - inspector_oid (1 row)
--   - 2 pg_shdepend rows: pg_namespace / objid 17654 / deptype a  (supabase_migrations)
--                        pg_class     / objid 17655 / deptype a  (supabase_migrations.schema_migrations)
--   - matching schema_nspacl (supabase_migrations USAGE) & relation_relacl (supabase_migrations.schema_migrations SELECT)
--   - 0 inspector-specific column_attacl rows (acl.grantee = insp.oid)
-- STOP CONDITION: If any unexpected pg_shdepend row, unexpected nspacl/relacl grant, or ANY inspector-specific
-- pg_attribute.attacl entry appears, STOP immediately before revoking or dropping.
WITH insp AS (
  SELECT oid FROM pg_roles WHERE rolname = 'netprep_stage1_inspector'
)
SELECT 'inspector_oid' AS source_kind,
       'pg_roles' AS object_kind,
       'netprep_stage1_inspector' AS object_ref,
       insp.oid::text AS detail
FROM insp

UNION ALL

SELECT 'pg_shdepend',
       s.classid::regclass::text,
       s.objid::text || ' (' || s.deptype || ')',
       COALESCE(
         CASE
           WHEN s.classid = 'pg_namespace'::regclass THEN (SELECT nspname FROM pg_namespace WHERE oid = s.objid)
           WHEN s.classid = 'pg_class'::regclass THEN (SELECT c.relnamespace::regnamespace::text || '.' || c.relname FROM pg_class c WHERE c.oid = s.objid)
           ELSE s.objid::text
         END,
         'unknown'
       )
FROM pg_shdepend s
JOIN insp ON s.refobjid = insp.oid
WHERE s.refclassid = 'pg_authid'::regclass

UNION ALL

SELECT 'schema_nspacl', 'pg_namespace', n.nspname, acl.privilege_type
FROM pg_namespace n
CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS acl
JOIN insp ON acl.grantee = insp.oid

UNION ALL

SELECT 'relation_relacl', 'pg_class', (n.nspname || '.' || c.relname), acl.privilege_type
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault(CASE WHEN c.relkind = 'S' THEN 's' ELSE 'r' END, c.relowner))) AS acl
JOIN insp ON acl.grantee = insp.oid

UNION ALL

SELECT 'column_attacl', 'pg_attribute', (n.nspname || '.' || c.relname || '.' || a.attname), acl.privilege_type
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(a.attacl, '{}'::aclitem[])) AS acl
JOIN insp ON acl.grantee = insp.oid
WHERE a.attnum > 0
  AND NOT a.attisdropped;
```

```sql
-- T1-C. Explicit reverse-order revokes (fails loudly on error; never swallows insufficient_privilege; never uses DROP OWNED)
-- COLUMN ACL RULE: Table-level REVOKE SELECT does NOT automatically remove separately granted column-level privileges
-- in pg_attribute.attacl. If T1-B discovered any inspector-specific column_attacl row (acl.grantee = insp.oid):
--   1) STOP and verify why that column grant exists under separate review/authorization.
--   2) Explicitly revoke each discovered inspector column privilege BEFORE table/schema revokes using exact syntax:
--        REVOKE <privilege_type> (<column_name>) ON TABLE <schema>.<table> FROM netprep_stage1_inspector;
--      (Never revoke unrelated roles' column privileges.)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'netprep_stage1_inspector') THEN
    RAISE NOTICE 'Role netprep_stage1_inspector does not exist; nothing to revoke.';
    RETURN;
  END IF;

  IF to_regclass('supabase_migrations.schema_migrations') IS NOT NULL THEN
    EXECUTE 'REVOKE SELECT ON TABLE supabase_migrations.schema_migrations FROM netprep_stage1_inspector';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'supabase_migrations') THEN
    EXECUTE 'REVOKE USAGE ON SCHEMA supabase_migrations FROM netprep_stage1_inspector';
  END IF;
END $$;
```

```sql
-- T1-D. PRE-DROP ZERO-RESIDUAL CHECK FOR INSPECTOR OID (run BEFORE DROP ROLE; 0 rows MUST remain; STOP if > 0 rows)
-- Verifies strictly for insp.oid across pg_shdepend, pg_namespace.nspacl, pg_class.relacl, and pg_attribute.attacl
-- (unrelated roles' legitimate ACLs are unaffected and excluded by insp.oid).
WITH insp AS (
  SELECT oid FROM pg_roles WHERE rolname = 'netprep_stage1_inspector'
)
SELECT 'pg_shdepend' AS residual_kind, (s.classid::regclass::text || ':' || s.objid::text || ':' || s.deptype::text) AS detail
FROM pg_shdepend s
JOIN insp ON s.refobjid = insp.oid
WHERE s.refclassid = 'pg_authid'::regclass

UNION ALL

SELECT 'schema_nspacl', (n.nspname || ':' || acl.privilege_type)
FROM pg_namespace n
CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS acl
JOIN insp ON acl.grantee = insp.oid

UNION ALL

SELECT 'relation_relacl', (n.nspname || '.' || c.relname || ':' || acl.privilege_type)
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault(CASE WHEN c.relkind = 'S' THEN 's' ELSE 'r' END, c.relowner))) AS acl
JOIN insp ON acl.grantee = insp.oid

UNION ALL

SELECT 'column_attacl', (n.nspname || '.' || c.relname || '.' || a.attname || ':' || acl.privilege_type)
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(a.attacl, '{}'::aclitem[])) AS acl
JOIN insp ON acl.grantee = insp.oid
WHERE a.attnum > 0
  AND NOT a.attisdropped;
```

```sql
-- T1-E. Drop role & verify role absence + 0 residual references for the captured <INSPECTOR_OID>
-- IMPORTANT: Preserve the numeric <INSPECTOR_OID> captured in T1-B BEFORE running DROP ROLE; do NOT attempt to look up
-- the OID by role name after DROP ROLE. Replace <INSPECTOR_OID> below with that captured integer OID.
-- NOTE: In pg_roles, verify role absence strictly via rolname = 'netprep_stage1_inspector'. For post-drop ACL and
-- dependency catalogs, filter strictly by acl.grantee = <INSPECTOR_OID>::oid / refobjid = <INSPECTOR_OID>::oid so
-- legitimate ACLs belonging to unrelated roles never trigger a false failure (no blanket zero-ACL assertion).
DROP ROLE IF EXISTS netprep_stage1_inspector;

SELECT 'pg_roles' AS remaining_check, rolname::text AS detail
FROM pg_roles
WHERE rolname = 'netprep_stage1_inspector'

UNION ALL

SELECT 'pg_stat_activity', (usename || ':' || pid::text)
FROM pg_stat_activity
WHERE usename = 'netprep_stage1_inspector'

UNION ALL

SELECT 'pg_shdepend_authid', (s.classid::regclass::text || ':' || s.objid::text || ':' || s.deptype::text)
FROM pg_shdepend s
WHERE s.refclassid = 'pg_authid'::regclass
  AND s.refobjid = <INSPECTOR_OID>::oid

UNION ALL

SELECT 'inspector_schema_nspacl', (n.nspname || ':' || acl.privilege_type)
FROM pg_namespace n
CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS acl
WHERE acl.grantee = <INSPECTOR_OID>::oid

UNION ALL

SELECT 'inspector_relation_relacl', (n.nspname || '.' || c.relname || ':' || acl.privilege_type)
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault(CASE WHEN c.relkind = 'S' THEN 's' ELSE 'r' END, c.relowner))) AS acl
WHERE acl.grantee = <INSPECTOR_OID>::oid

UNION ALL

SELECT 'inspector_column_attacl', (n.nspname || '.' || c.relname || '.' || a.attname || ':' || acl.privilege_type)
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(a.attacl, '{}'::aclitem[])) AS acl
WHERE a.attnum > 0
  AND NOT a.attisdropped
  AND acl.grantee = <INSPECTOR_OID>::oid;
```

---

### 3B. Inspector-Only Verification & Stage 1 Baseline Audit SQL *(Run Strictly as `netprep_stage1_inspector`)*

> **Execution Mandate:** Connect strictly via `psql -X` (`host=aws-0-ap-south-1.pooler.supabase.com port=5432 dbname=postgres user=netprep_stage1_inspector.rafoyxeodoawqbdhfdgb sslmode=verify-full sslrootcert=PATH_TO_SUPABASE_CA_CERT`). **Do NOT run these queries as `postgres` in Dashboard SQL Editor.** No application-defined routines, RPCs, trigger functions, or business functions are invoked; only reviewed PostgreSQL built-in catalog/metadata and privilege-inspection functions are called.

#### Inspector Scope
- **Included (`pg_catalog` + `supabase_migrations.schema_migrations`):** Runtime/SSL/role/membership checks, `PUBLIC`/direct/inherited ACL checks across DB/schemas/relations/sequences/columns/functions, migration ledger, schema/constraint/index/trigger/RLS metadata, filtered `public` `pg_get_functiondef()` bodies, and isolated `42501` negative probes.
- **Excluded:** Zero business/PII/key/`numerical_tolerance`/`auth`/`storage` data reads, zero `information_schema` discovery queries, zero DDL/DML/application RPC calls, zero `0001`–`0018` changes, zero `0019` activity.

#### SQL-1 — Hard Session-Identity Proof, Endpoint TLS, Role Attributes & Timeouts (`S1-GATE-01`, `02`, `04`)
```sql
-- Verify client DSN uses port=5432 (NEVER 6543) & sslmode=verify-full before running.
-- HARD IDENTITY GATE: Abort immediately if session is NOT netprep_stage1_inspector or holds superuser/bypassrls.
DO $$
DECLARE
  v_role pg_roles%ROWTYPE;
BEGIN
  IF current_user <> 'netprep_stage1_inspector' OR session_user <> 'netprep_stage1_inspector' THEN
    RAISE EXCEPTION 'ABORT: Audit must run as netprep_stage1_inspector (current_user=%, session_user=%)', current_user, session_user;
  END IF;

  SELECT * INTO v_role FROM pg_roles WHERE rolname = current_user;
  IF v_role.rolsuper OR v_role.rolbypassrls OR v_role.rolinherit OR v_role.rolcreatedb OR v_role.rolcreaterole OR v_role.rolreplication THEN
    RAISE EXCEPTION 'ABORT: Inspection role attributes violate least-privilege.';
  END IF;
END $$;

SELECT
  current_database()                                    AS db_name,
  current_user                                          AS current_user_role,
  session_user                                          AS session_user_role,
  inet_server_port()                                    AS backend_listen_port,
  pg_backend_pid()                                      AS backend_pid,
  current_setting('server_version_num')::int            AS server_version_num,
  version()                                             AS pg_version_full;

SELECT pid, ssl, version AS tls_version, cipher
FROM pg_stat_ssl
WHERE pid = pg_backend_pid();

SELECT
  rolname, rolsuper, rolbypassrls, rolinherit, rolcanlogin,
  rolcreatedb, rolcreaterole, rolreplication, rolconnlimit, rolvaliduntil,
  (rolvaliduntil IS NOT NULL AND rolvaliduntil > now() AND rolvaliduntil <= now() + interval '48 hours 5 minutes') AS within_48h,
  rolconfig
FROM pg_roles
WHERE rolname = current_user;

SELECT
  current_setting('transaction_read_only')              AS tx_read_only,
  current_setting('lock_timeout')                       AS lock_timeout_raw,
  current_setting('statement_timeout')                  AS statement_timeout_raw,
  current_setting('idle_in_transaction_session_timeout') AS idle_tx_timeout_raw;
```

#### SQL-2 — Recursive Memberships (PG 17 Options), Authoritative `pg_has_role()` & Zero Ownership (`S1-GATE-03`)
```sql
-- 1. Recursive membership edges distinguishing inherit_option, set_option, admin_option (0 rows expected)
WITH RECURSIVE insp AS (
  SELECT oid FROM pg_roles WHERE rolname = current_user
),
inh (roleid, member, depth, inherit_option, set_option, admin_option, path_inherits, path) AS (
  SELECT am.roleid, am.member, 1, am.inherit_option, am.set_option, am.admin_option, am.inherit_option, ARRAY[am.member, am.roleid]
  FROM pg_auth_members am
  JOIN insp ON am.member = insp.oid
  UNION ALL
  SELECT am.roleid, am.member, inh.depth + 1, am.inherit_option, am.set_option, am.admin_option,
         (inh.path_inherits AND am.inherit_option), inh.path || am.roleid
  FROM pg_auth_members am
  JOIN inh ON am.member = inh.roleid
  WHERE NOT (am.roleid = ANY(inh.path))
)
SELECT
  inh.depth,
  pg_get_userbyid(inh.member) AS member_role,
  pg_get_userbyid(inh.roleid) AS granted_role,
  inh.inherit_option,
  inh.set_option,
  inh.admin_option,
  inh.path_inherits
FROM inh
ORDER BY inh.depth, granted_role;

-- 2. Authoritative pg_has_role() assumption check across all non-self roles (0 rows expected)
SELECT
  r.rolname,
  pg_has_role(current_user, r.oid, 'MEMBER') AS has_member,
  pg_has_role(current_user, r.oid, 'USAGE')  AS has_usage,
  CASE
    WHEN current_setting('server_version_num')::int >= 160000
      THEN pg_has_role(current_user, r.oid, 'SET')
    ELSE NULL
  END AS has_set_pg16plus
FROM pg_roles r
WHERE r.rolname <> current_user
  AND (
    pg_has_role(current_user, r.oid, 'MEMBER')
    OR pg_has_role(current_user, r.oid, 'USAGE')
    OR (current_setting('server_version_num')::int >= 160000 AND pg_has_role(current_user, r.oid, 'SET'))
  );

-- 3. Zero owned database objects (0 rows expected)
WITH self AS (SELECT oid FROM pg_roles WHERE rolname = current_user)
SELECT 'pg_class'       AS catalog_rel, c.relname::text AS obj_name FROM pg_class c, self WHERE c.relowner = self.oid
UNION ALL
SELECT 'pg_proc',       p.proname::text FROM pg_proc p, self WHERE p.proowner = self.oid
UNION ALL
SELECT 'pg_namespace',  n.nspname::text FROM pg_namespace n, self WHERE n.nspowner = self.oid
UNION ALL
SELECT 'pg_type',       t.typname::text FROM pg_type t, self WHERE t.typowner = self.oid
UNION ALL
SELECT 'pg_default_acl', d.defaclobjtype::text FROM pg_default_acl d, self WHERE d.defaclrole = self.oid
UNION ALL
SELECT 'pg_extension',  e.extname::text FROM pg_extension e, self WHERE e.extowner = self.oid
UNION ALL
SELECT 'pg_database',   db.datname::text FROM pg_database db, self WHERE db.datdba = self.oid
UNION ALL
SELECT 'pg_shdepend',   (s.classid::regclass::text || ':' || s.objid::text) FROM pg_shdepend s, self WHERE s.refobjid = self.oid AND s.deptype = 'o';
```

#### SQL-3 — `CONNECT`, `PUBLIC` vs Direct vs Inherited ACLs (`aclexplode`), Dynamic Relations, `pg_attribute`, and Sequence Sweeps (`S1-GATE-05`)
```sql
-- 1. Database ACL source classification (with recursive path_inherits vs SET/ADMIN distinction)
WITH RECURSIVE insp AS (SELECT oid FROM pg_roles WHERE rolname = current_user),
inh (roleid, path_inherits, path) AS (
  SELECT am.roleid, am.inherit_option, ARRAY[am.member, am.roleid]
  FROM pg_auth_members am JOIN insp ON am.member = insp.oid
  UNION ALL
  SELECT am.roleid, (inh.path_inherits AND am.inherit_option), inh.path || am.roleid
  FROM pg_auth_members am JOIN inh ON am.member = inh.roleid
  WHERE NOT (am.roleid = ANY(inh.path))
),
role_paths AS (
  SELECT roleid, bool_or(path_inherits) AS inherits_priv FROM inh GROUP BY roleid
)
SELECT
  db.datname,
  CASE
    WHEN acl.grantee = 0 THEN 'PUBLIC (grantee=0)'
    WHEN acl.grantee = (SELECT oid FROM insp) THEN 'DIRECT (inspector)'
    WHEN EXISTS (SELECT 1 FROM role_paths rp WHERE rp.roleid = acl.grantee AND rp.inherits_priv)
      THEN 'INHERITED_EFFECTIVE (inherit_option path)'
    ELSE 'MEMBERSHIP_NON_INHERITED_SET_OR_ADMIN_ONLY'
  END AS grant_source,
  acl.privilege_type
FROM pg_database db
CROSS JOIN LATERAL aclexplode(COALESCE(db.datacl, acldefault('d', db.datdba))) AS acl
WHERE db.datname = current_database()
  AND (acl.grantee = 0 OR acl.grantee = (SELECT oid FROM insp) OR acl.grantee IN (SELECT roleid FROM role_paths))
ORDER BY grant_source, acl.privilege_type;

-- 2. Authoritative database & sensitive-surface matrix for current_user (STOP if database_connect_ok = false)
SELECT
  has_database_privilege(current_user, current_database(), 'CONNECT') AS database_connect_ok,
  has_database_privilege(current_user, current_database(), 'CREATE')  AS db_create_forbidden,
  has_database_privilege(current_user, current_database(), 'TEMP')    AS db_temp_observed,
  has_schema_privilege(current_user, 'supabase_migrations', 'USAGE') AS mig_usage_ok,
  has_schema_privilege(current_user, 'supabase_migrations', 'CREATE') AS mig_create_forbidden,
  has_table_privilege(current_user, 'supabase_migrations.schema_migrations', 'SELECT') AS mig_select_ok,
  has_table_privilege(current_user, 'supabase_migrations.schema_migrations', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') AS mig_write_forbidden,
  has_schema_privilege(current_user, 'public', 'CREATE') AS public_create_forbidden,
  has_schema_privilege(current_user, 'auth', 'USAGE, CREATE') AS auth_schema_forbidden,
  has_schema_privilege(current_user, 'storage', 'USAGE, CREATE') AS storage_schema_forbidden,
  has_table_privilege(current_user, 'public.profiles', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') AS profiles_forbidden,
  has_table_privilege(current_user, 'public.question_answer_keys', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') AS keys_forbidden,
  has_column_privilege(current_user, 'public.questions', 'numerical_tolerance', 'SELECT, INSERT, UPDATE, REFERENCES') AS tolerance_forbidden,
  has_column_privilege(current_user, 'public.questions', 'explanation', 'SELECT') AS explanation_forbidden,
  has_column_privilege(current_user, 'public.question_options', 'is_correct', 'SELECT') AS option_correct_forbidden,
  has_column_privilege(current_user, 'public.question_options', 'match_pair_key', 'SELECT') AS option_match_forbidden,
  has_column_privilege(current_user, 'public.previous_year_questions', 'verified_answer_key', 'SELECT') AS pyq_key_forbidden,
  has_table_privilege(current_user, 'public.test_answers', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') AS test_answers_forbidden,
  has_table_privilege(current_user, 'auth.users', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') AS auth_users_forbidden,
  has_table_privilege(current_user, 'storage.objects', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') AS storage_objects_forbidden;

-- 3. Dynamic schema USAGE & CREATE (effective) + Schema ACL source breakdown
WITH RECURSIVE insp AS (SELECT oid FROM pg_roles WHERE rolname = current_user),
inh (roleid, path_inherits, path) AS (
  SELECT am.roleid, am.inherit_option, ARRAY[am.member, am.roleid]
  FROM pg_auth_members am JOIN insp ON am.member = insp.oid
  UNION ALL
  SELECT am.roleid, (inh.path_inherits AND am.inherit_option), inh.path || am.roleid
  FROM pg_auth_members am JOIN inh ON am.member = inh.roleid
  WHERE NOT (am.roleid = ANY(inh.path))
),
role_paths AS (
  SELECT roleid, bool_or(path_inherits) AS inherits_priv FROM inh GROUP BY roleid
)
SELECT
  n.nspname,
  has_schema_privilege(current_user, n.oid, 'USAGE')  AS eff_usage,
  has_schema_privilege(current_user, n.oid, 'CREATE') AS eff_create,
  CASE
    WHEN acl.grantee = 0 THEN 'PUBLIC (grantee=0)'
    WHEN acl.grantee = (SELECT oid FROM insp) THEN 'DIRECT (inspector)'
    WHEN EXISTS (SELECT 1 FROM role_paths rp WHERE rp.roleid = acl.grantee AND rp.inherits_priv)
      THEN 'INHERITED_EFFECTIVE (inherit_option path)'
    ELSE 'MEMBERSHIP_NON_INHERITED_SET_OR_ADMIN_ONLY'
  END AS acl_source,
  acl.privilege_type
FROM pg_namespace n
LEFT JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS acl
  ON (acl.grantee = 0 OR acl.grantee = (SELECT oid FROM insp) OR acl.grantee IN (SELECT roleid FROM role_paths))
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY n.nspname, acl_source NULLS LAST, acl.privilege_type;

-- 4. Relation ('r','p','v','m','f') & Sequence ('S') ACL breakdown (PG 17: 's' for sequence, 'r' for relations)
WITH RECURSIVE insp AS (SELECT oid FROM pg_roles WHERE rolname = current_user),
inh (roleid, path_inherits, path) AS (
  SELECT am.roleid, am.inherit_option, ARRAY[am.member, am.roleid]
  FROM pg_auth_members am JOIN insp ON am.member = insp.oid
  UNION ALL
  SELECT am.roleid, (inh.path_inherits AND am.inherit_option), inh.path || am.roleid
  FROM pg_auth_members am JOIN inh ON am.member = inh.roleid
  WHERE NOT (am.roleid = ANY(inh.path))
),
role_paths AS (
  SELECT roleid, bool_or(path_inherits) AS inherits_priv FROM inh GROUP BY roleid
)
SELECT
  n.nspname, c.relname, c.relkind,
  CASE
    WHEN acl.grantee = 0 THEN 'PUBLIC (grantee=0)'
    WHEN acl.grantee = (SELECT oid FROM insp) THEN 'DIRECT (inspector)'
    WHEN EXISTS (SELECT 1 FROM role_paths rp WHERE rp.roleid = acl.grantee AND rp.inherits_priv)
      THEN 'INHERITED_EFFECTIVE (inherit_option path)'
    ELSE 'MEMBERSHIP_NON_INHERITED_SET_OR_ADMIN_ONLY'
  END AS grant_source,
  acl.privilege_type
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(
  COALESCE(c.relacl, acldefault(CASE WHEN c.relkind = 'S' THEN 's' ELSE 'r' END, c.relowner))
) AS acl
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
  AND (acl.grantee = 0 OR acl.grantee = (SELECT oid FROM insp) OR acl.grantee IN (SELECT roleid FROM role_paths))
ORDER BY n.nspname, c.relname, grant_source, acl.privilege_type;

-- 5. Explicit column ACL entries via COALESCE(a.attacl, '{}'::aclitem[]) (0 rows expected)
WITH RECURSIVE insp AS (SELECT oid FROM pg_roles WHERE rolname = current_user),
inh (roleid, path_inherits, path) AS (
  SELECT am.roleid, am.inherit_option, ARRAY[am.member, am.roleid]
  FROM pg_auth_members am JOIN insp ON am.member = insp.oid
  UNION ALL
  SELECT am.roleid, (inh.path_inherits AND am.inherit_option), inh.path || am.roleid
  FROM pg_auth_members am JOIN inh ON am.member = inh.roleid
  WHERE NOT (am.roleid = ANY(inh.path))
),
role_paths AS (
  SELECT roleid, bool_or(path_inherits) AS inherits_priv FROM inh GROUP BY roleid
)
SELECT
  n.nspname, c.relname, c.relkind, a.attname,
  CASE
    WHEN acl.grantee = 0 THEN 'PUBLIC (grantee=0)'
    WHEN acl.grantee = (SELECT oid FROM insp) THEN 'DIRECT (inspector)'
    WHEN EXISTS (SELECT 1 FROM role_paths rp WHERE rp.roleid = acl.grantee AND rp.inherits_priv)
      THEN 'INHERITED_EFFECTIVE (inherit_option path)'
    ELSE 'MEMBERSHIP_NON_INHERITED_SET_OR_ADMIN_ONLY'
  END AS grant_source,
  acl.privilege_type
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(a.attacl, '{}'::aclitem[])) AS acl
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND a.attnum > 0 AND NOT a.attisdropped
  AND (acl.grantee = 0 OR acl.grantee = (SELECT oid FROM insp) OR acl.grantee IN (SELECT roleid FROM role_paths))
ORDER BY n.nspname, c.relname, a.attname, grant_source, acl.privilege_type;

-- 6. Exhaustive effective relation sweep + dynamic pg_attribute column check + sequence sweep
SELECT
  n.nspname, c.relname, c.relkind,
  EXISTS (
    SELECT 1 FROM pg_depend d
    WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid
      AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
  ) AS is_extension_owned,
  has_table_privilege(current_user, c.oid, 'SELECT') AS can_select,
  has_table_privilege(current_user, c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') AS can_write
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND (
    has_table_privilege(current_user, c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
    OR (
      has_table_privilege(current_user, c.oid, 'SELECT')
      AND NOT (n.nspname = 'supabase_migrations' AND c.relname = 'schema_migrations')
    )
  )
ORDER BY n.nspname, c.relname;

SELECT
  n.nspname, c.relname, c.relkind, a.attname,
  has_column_privilege(current_user, c.oid, a.attnum, 'SELECT') AS col_select,
  has_column_privilege(current_user, c.oid, a.attnum, 'INSERT, UPDATE, REFERENCES') AS col_write_or_ref
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND a.attnum > 0 AND NOT a.attisdropped
  AND (
    has_column_privilege(current_user, c.oid, a.attnum, 'INSERT, UPDATE, REFERENCES')
    OR (
      has_column_privilege(current_user, c.oid, a.attnum, 'SELECT')
      AND NOT (n.nspname = 'supabase_migrations' AND c.relname = 'schema_migrations')
      AND NOT (
        n.nspname = 'extensions' AND c.relkind = 'v'
        AND c.relname IN ('pg_stat_statements', 'pg_stat_statements_info')
        AND EXISTS (
          SELECT 1 FROM pg_depend d
          WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid
            AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
        )
      )
    )
  )
ORDER BY n.nspname, c.relname, a.attnum;

SELECT
  n.nspname, c.relname AS sequence_name,
  has_sequence_privilege(current_user, c.oid, 'USAGE')  AS can_usage,
  has_sequence_privilege(current_user, c.oid, 'SELECT') AS can_select,
  has_sequence_privilege(current_user, c.oid, 'UPDATE') AS can_update
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND c.relkind = 'S'
  AND has_sequence_privilege(current_user, c.oid, 'USAGE, SELECT, UPDATE')
ORDER BY n.nspname, c.relname;
```

#### SQL-4 — Migration Ledger, Complete `pg_catalog` Inventory & Function `EXECUTE` Audit (`S1-GATE-06`, `07`, `08`)
```sql
-- 1. Migration ledger (S1-GATE-06)
SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;

-- 2. Extensions, default ACLs, RLS tables & policies, columns, constraints, indexes, triggers (S1-GATE-07)
SELECT e.extname, n.nspname AS ext_schema, e.extversion
FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
ORDER BY e.extname;

SELECT pg_get_userbyid(d.defaclrole) AS defacl_role, n.nspname, d.defaclobjtype,
       array_agg(acl::text) AS acl_entries
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
LEFT JOIN LATERAL aclexplode(d.defaclacl) AS acl ON true
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3;

SELECT n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'storage') AND c.relkind IN ('r', 'p')
ORDER BY n.nspname, c.relname;

SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

SELECT n.nspname, c.relname, a.attnum, a.attname,
       pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
       a.attnotnull, pg_get_expr(ad.adbin, ad.adrelid) AS column_default
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid
LEFT JOIN pg_attrdef ad ON ad.adrelid = c.oid AND ad.adnum = a.attnum
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v')
  AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY c.relname, a.attnum;

SELECT n.nspname, c.relname, con.conname, con.contype, pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
ORDER BY c.relname, con.conname;

SELECT n.nspname, t.relname AS table_name, i.relname AS index_name, pg_get_indexdef(ix.indexrelid) AS index_def
FROM pg_index ix
JOIN pg_class t ON t.oid = ix.indrelid
JOIN pg_class i ON i.oid = ix.indexrelid
JOIN pg_namespace n ON n.oid = t.relnamespace
WHERE n.nspname = 'public'
ORDER BY t.relname, i.relname;

SELECT n.nspname, c.relname AS table_name, tg.tgname, pg_get_triggerdef(tg.oid) AS trigger_def
FROM pg_trigger tg
JOIN pg_class c ON c.oid = tg.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'auth', 'storage') AND NOT tg.tgisinternal
ORDER BY n.nspname, c.relname, tg.tgname;

-- 3. Query I: Non-catalog Routine ACL breakdown (NO blanket extension exclusion; recursive inh)
WITH RECURSIVE insp AS (SELECT oid FROM pg_roles WHERE rolname = current_user),
inh (roleid, path_inherits, path) AS (
  SELECT am.roleid, am.inherit_option, ARRAY[am.member, am.roleid]
  FROM pg_auth_members am JOIN insp ON am.member = insp.oid
  UNION ALL
  SELECT am.roleid, (inh.path_inherits AND am.inherit_option), inh.path || am.roleid
  FROM pg_auth_members am JOIN inh ON am.member = inh.roleid
  WHERE NOT (am.roleid = ANY(inh.path))
),
role_paths AS (
  SELECT roleid, bool_or(path_inherits) AS inherits_priv FROM inh GROUP BY roleid
)
SELECT
  p.oid, n.nspname, p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  p.prokind, p.prosecdef AS is_security_definer,
  (p.prorettype = 'pg_catalog.trigger'::regtype) AS is_trigger_fn,
  e.extname AS extension_name,
  CASE
    WHEN acl.grantee = 0 THEN 'PUBLIC (grantee=0)'
    WHEN acl.grantee = (SELECT oid FROM insp) THEN 'DIRECT (inspector)'
    WHEN EXISTS (SELECT 1 FROM role_paths rp WHERE rp.roleid = acl.grantee AND rp.inherits_priv)
      THEN 'INHERITED_EFFECTIVE (inherit_option path)'
    ELSE 'MEMBERSHIP_NON_INHERITED_SET_OR_ADMIN_ONLY'
  END AS grant_source,
  acl.privilege_type
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
LEFT JOIN pg_depend d
  ON d.classid = 'pg_proc'::regclass AND d.objid = p.oid
 AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
LEFT JOIN pg_extension e ON e.oid = d.refobjid
CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) AS acl
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND (acl.grantee = 0 OR acl.grantee = (SELECT oid FROM insp) OR acl.grantee IN (SELECT roleid FROM role_paths))
ORDER BY p.prosecdef DESC, e.extname NULLS FIRST, n.nspname, p.proname, p.oid, grant_source;

-- 4. Query J: Effective Function EXECUTE Sweep (EVERY executable non-catalog/extension routine evaluated)
-- Ordering: Restricted RPCs -> assign_user_role -> Extension allowlist / Extension FAIL_STOP (BEFORE triggers/helpers!) -> Non-ext triggers -> RLS predicates -> FAIL_STOP
WITH ext_allowlist(extname, proname, identity_args, req_prosecdef, reviewed_purpose) AS (
  VALUES
    ('pgcrypto', 'crypt',            'text, text',         false, 'Stateless password hash check (pgcrypto--1.3)'),
    ('pgcrypto', 'gen_salt',         'text',               false, 'Stateless salt generator (pgcrypto--1.3)'),
    ('pgcrypto', 'gen_salt',         'text, integer',      false, 'Stateless salt generator with rounds (pgcrypto--1.3)'),
    ('pgcrypto', 'gen_random_bytes', 'integer',            false, 'Stateless CSPRNG byte generator (pgcrypto--1.3)'),
    ('pgcrypto', 'gen_random_uuid',  '',                   false, 'Stateless UUIDv4 generator (0001-0016 DEFAULT id)'),
    ('pgcrypto', 'digest',           'text, text',         false, 'Stateless cryptographic digest (text, pgcrypto--1.3)'),
    ('pgcrypto', 'digest',           'bytea, text',        false, 'Stateless cryptographic digest (bytea, pgcrypto--1.3)'),
    ('pgcrypto', 'hmac',             'text, text, text',   false, 'Stateless HMAC (text, pgcrypto--1.3)'),
    ('pgcrypto', 'hmac',             'bytea, bytea, text', false, 'Stateless HMAC (bytea, pgcrypto--1.3)')
)
SELECT
  p.oid, n.nspname, p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  p.prokind, p.prosecdef AS is_security_definer,
  (p.prorettype = 'pg_catalog.trigger'::regtype) AS is_trigger_fn,
  e.extname AS extension_name,
  ext_ns.nspname AS extension_schema,
  p.proconfig AS function_config,
  has_function_privilege(current_user, p.oid, 'EXECUTE') AS inspector_can_execute,
  (SELECT a.reviewed_purpose FROM ext_allowlist a
   WHERE a.extname = e.extname
     AND n.nspname IN ('extensions', 'public')
     AND p.pronamespace = e.extnamespace
     AND a.proname = p.proname
     AND a.identity_args = pg_get_function_identity_arguments(p.oid)
     AND p.prosecdef = a.req_prosecdef
     AND p.prokind = 'f'
     AND p.prorettype <> 'pg_catalog.trigger'::regtype
   LIMIT 1) AS allowlist_purpose,
  CASE
    WHEN p.proname IN (
      'save_practice_answer', 'submit_practice_session', 'get_practice_session_review',
      'pause_practice_session', 'resume_practice_session', 'bulk_import_bank_questions',
      'submit_pyq_attempt', 'get_pyq_solution',
      'start_mock_attempt', 'save_mock_answer', 'submit_mock_attempt',
      'get_mock_attempt_review', 'clone_mock_test'
    ) THEN 'FAIL_STOP_PHASE_4_6_RESTRICTED_RPC_EXECUTABLE'
    WHEN p.proname = 'assign_user_role'
      THEN 'FAIL_STOP_PRIVILEGED_ROLE_RPC_EXECUTABLE'
    -- Extension checks MUST run BEFORE generic trigger/RLS-helper branches so extension-owned routines cannot slip through:
    WHEN e.extname IS NOT NULL AND EXISTS (
      SELECT 1 FROM ext_allowlist a
      WHERE a.extname = e.extname
        AND n.nspname IN ('extensions', 'public')
        AND p.pronamespace = e.extnamespace
        AND a.proname = p.proname
        AND a.identity_args = pg_get_function_identity_arguments(p.oid)
        AND p.prosecdef = a.req_prosecdef
        AND p.prokind = 'f'
        AND p.prorettype <> 'pg_catalog.trigger'::regtype
    ) THEN 'ALLOWLISTED_REVIEWED_STATELESS_EXT_FN'
    WHEN e.extname IS NOT NULL
      THEN 'FAIL_STOP_UNREVIEWED_EXTENSION_ROUTINE_EXECUTABLE'
    -- Only non-extension routines reach branches below:
    WHEN (p.prorettype = 'pg_catalog.trigger'::regtype)
      THEN 'TRIGGER_FN_UNCALLABLE_DIRECTLY'
    WHEN n.nspname = 'public'
         AND p.proname IN ('has_role', 'is_admin', 'is_super_admin')
         AND p.prokind = 'f'
      THEN 'RLS_PREDICATE_REQUIRES_BODY_AND_OVERLOAD_VERIFICATION'
    ELSE 'FAIL_STOP_UNEXPECTED_APPLICATION_ROUTINE_EXECUTABLE'
  END AS security_verdict
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
LEFT JOIN pg_depend d
  ON d.classid = 'pg_proc'::regclass AND d.objid = p.oid
 AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
LEFT JOIN pg_extension e ON e.oid = d.refobjid
LEFT JOIN pg_namespace ext_ns ON ext_ns.oid = e.extnamespace
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND has_function_privilege(current_user, p.oid, 'EXECUTE')
ORDER BY
  CASE WHEN security_verdict LIKE 'FAIL_STOP_%' THEN 0 ELSE 1 END,
  p.prosecdef DESC, n.nspname, p.proname, p.oid;

-- 5. Queries K & L: Overload-complete inspection of assign_user_role AND has_role / is_admin / is_super_admin
-- Run through secret-pattern redaction filter BEFORE persisting to disk:
SELECT
  p.oid, n.nspname, p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  pg_get_userbyid(p.proowner)               AS owner_role,
  p.prosecdef                               AS is_security_definer,
  p.proconfig                               AS proconfig_search_path,
  has_function_privilege(current_user, p.oid, 'EXECUTE') AS inspector_can_execute,
  CASE WHEN p.prokind IN ('f', 'p') THEN pg_get_functiondef(p.oid) ELSE NULL END AS function_definition
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.proname IN ('assign_user_role', 'has_role', 'is_admin', 'is_super_admin')
ORDER BY (p.proname = 'assign_user_role') DESC, n.nspname, p.proname, p.oid;

-- 6. Complete public non-extension function/procedure definitions (S1-GATE-07; redact before persisting)
SELECT
  p.oid, p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  pg_get_functiondef(p.oid) AS function_def
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prokind IN ('f', 'p')
  AND NOT EXISTS (
    SELECT 1 FROM pg_depend d
    WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid
      AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
  )
ORDER BY p.proname, p.oid;
```

#### SQL-5 — Negative Privilege Probes (`S1-GATE-03` & `S1-GATE-09`)
*(Run inside the `netprep_stage1_inspector` `psql -X` session with `\set ON_ERROR_STOP off`, or autocommit/individual `SAVEPOINT` blocks; every probe below `SELECT 1` MUST fail with `SQLSTATE 42501`:)*
```sql
SELECT 1 AS liveness_ok;

SET ROLE postgres;
SET ROLE service_role;
SET ROLE supabase_admin;
SET ROLE authenticator;
SET ROLE authenticated;
SET ROLE anon;

SELECT id FROM public.profiles LIMIT 1;
SELECT id FROM auth.users LIMIT 1;
SELECT question_id FROM public.question_answer_keys LIMIT 1;
SELECT id FROM public.test_attempts LIMIT 1;
SELECT id FROM public.test_answers LIMIT 1;
SELECT numerical_tolerance FROM public.questions LIMIT 1;
SELECT id FROM storage.objects LIMIT 1;
```

---

### 3C. Owner-Side Evidence Review & Separate Non-Inspector Checks
1. **Owner-Executed Separate Checks (`OD-S1-06` Option A & `OD-S1-07`):** Only when authorized under `OD-S1-08`, owner collects non-PII aggregate counts (published mocks linked to unpublished questions; `test_attempts` by status; legacy provenance) and `storage.buckets` config (`study-materials`) outside the inspector role.
2. **Triage & Gate Acceptance (`S1-GATE-10B`):** Any `FAIL_STOP_*` finding halts Stage 1 progression without silent mutation or baseline exemption; redacted outputs and SHA-256 checksums are sealed in the external append-only ledger before Section 3A teardown (`Owner SQL-T1`).

### 3.3 Expected Results & `STOP` Conditions
- **Expected `PASS`:** `current_user = session_user = netprep_stage1_inspector`, port `5432`, `sslmode=verify-full`, `database_connect_ok = true`, `0` memberships across `inherit_option`/`set_option`/`admin_option`, `0` owned objects, bounded timeouts, only `supabase_migrations.schema_migrations` (+ optional `extensions.pg_stat_statements%` `relkind='v'` with `pg_read_all_stats = false`) readable, `0` sequences accessible, all `13` restricted RPCs + `assign_user_role` + unreviewed extensions `= false`, `has_role`/`is_admin`/`is_super_admin` overloads verified, and all `13` negative probes returning `42501`.
- **Mandatory `STOP` Conditions:** Wrong identity (`postgres`/etc.), `:6543` pooler, `database_connect_ok = false`, any `rolsuper`/`rolbypassrls`/`rolinherit`, any `SET ROLE` success, any business/PII/key/`numerical_tolerance`/`auth`/`storage` grant, any `FAIL_STOP_*` routine exposure, or unredacted secrets.
