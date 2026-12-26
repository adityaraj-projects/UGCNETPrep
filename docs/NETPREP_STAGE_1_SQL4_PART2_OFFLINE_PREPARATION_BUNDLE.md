# NETPrep V1.0 — Stage 1 `SQL-4 Part 2` Offline Preparation & Evidence-Review Bundle

**Document Revision:** **Revision 2** *(Addresses Query-Level Technical Review: Adds `service_role` & `proacl IS NULL` to `Q-B07`; Adds `fp.proowner`/`fp.prosecdef`/`fp.proconfig` Event-Trigger Correlation to `Q-B06-3`; Distinguishes Explicit/Default ACL Entries vs. Effective Privilege Functions in `Q-B02` & `Q-B04`; Fixes `Q-B05` Alias & `grantee = 0` Handling; Formalizes Strict 3-Way Authorization Separation `OD-S1-08-P2` / `OD-S1-DASH` / `OD-S1-T1`; Adds Mandatory `column_default` Redaction Checklist Rule)*  
**Document Date:** 2026-12-26  
**Prior Revision Preserved Reference:** Revision 1 (`454` lines, `SHA-256: E079DE3934806FC512F5B6C51B0D9A35D55FC6DD9936C055F63EDE24D5A26CAC`)  
**Preparation Mode:** **STRICT HOLD — DOCUMENTATION-ONLY OFFLINE PREPARATION** *(Zero Database Connections; Zero SQL Execution; Zero Live Inspection; Zero Role/Schema Changes)*  
**Target Supabase Project Ref:** `rafoyxeodoawqbdhfdgb` *(Declared local config `supabase/config.jsonc` `db.major_version = 17`; live parity unverified while halted)*  
**Repository Baseline & `HEAD`:** `10c9bce5ae5e7fcb5e303373745a88daf54b7548` | Migrations `0001`–`0018` intact (`18` files) | Migration `0019` absent and **NOT AUTHORIZED**.  
**Primary Authoritative Inputs Inspected Read-Only:**
- [`NETPREP_STAGE_1_CONSOLIDATED_PREPARATION_AND_EXECUTION_PACKAGE.md`](NETPREP_STAGE_1_CONSOLIDATED_PREPARATION_AND_EXECUTION_PACKAGE.md) (**Revision 3.1**)
- [`NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md`](NETPREP_STAGE_1_INSPECTION_ROLE_PROVISIONING_SPEC.md) (**Revision 3.1**)
- [`NETPREP_STAGE_1_FINAL_EVIDENCE_RECONCILIATION.md`](NETPREP_STAGE_1_FINAL_EVIDENCE_RECONCILIATION.md)
- [`NETPREP_STAGE_1_INSPECTOR_AND_GATE08_OWNER_DISPOSITION.md`](NETPREP_STAGE_1_INSPECTOR_AND_GATE08_OWNER_DISPOSITION.md)
- Local migrations `0001`–`0018` and `supabase/config.jsonc` (offline inspection only)

> [!CAUTION]
> **REQUIRED GOVERNANCE STATUS & ABSOLUTE PROHIBITIONS:**
> - **Production DB Access:** **`HOLD`** *(Zero live queries or connections permitted here)*
> - **SQL Execution (`psql`, Dashboard, Scripts):** **`NOT AUTHORIZED`**
> - **Inspector Teardown (`SQL-T1`):** **`NOT AUTHORIZED`** *(Do not execute or extend `netprep_stage1_inspector` `VALID UNTIL 2026-12-27 10:42:25+00` / **`27 December 2026, 4:12:25 PM IST`**; remember expiry stops login ONLY and does NOT drop the role!)*
> - **`S1-GATE-06` / `S1-GATE-07`:** **`UNVERIFIED`** | **`S1-GATE-08`:** **`FAIL_STOP`** | **Stage 1 Overall:** **`INCOMPLETE`**
> - **Stage 2 Design Freeze:** **`BLOCKED`** *(Frozen Stage 2 design baselines untouched)*
> - **Implementation / Migration `0019+` / Stage 3:** **`NOT AUTHORIZED`** (`0001`–`0018` untouched)
> - **Preparation != Authorization:** Preparing and reviewing this offline bundle authorizes **ZERO** database commands.

---

## 1. Offline Gap Audit of Original `SQL-4 Part 2` (`Preparation Package Sec 3B L655-866`)

Comparing the earlier draft `SQL-4 Part 2` (`L655-866`) against [`NETPREP_STAGE_1_FINAL_EVIDENCE_RECONCILIATION.md`](NETPREP_STAGE_1_FINAL_EVIDENCE_RECONCILIATION.md) and [`NETPREP_STAGE_1_INSPECTOR_AND_GATE08_OWNER_DISPOSITION.md`](NETPREP_STAGE_1_INSPECTOR_AND_GATE08_OWNER_DISPOSITION.md) identified **six offline coverage gaps** addressed by this bundle (`Q-B01`–`Q-B11` + `D-B01`–`D-B04`):

1. **`pg_class` Omitted Owners & ACLs:** Original `Q2` (`L676-680`) selected `relrowsecurity` & `relforcerowsecurity` without `pg_get_userbyid(c.relowner)`, view/matview coverage (`'v','m','f'`), or `relacl` (`storage.objects`).
2. **`pg_attribute` Omitted Column ACLs (`attacl`):** Original `Q2` (`L687-695`) checked types/defaults without inspecting `pg_attribute.attacl` across all roles (`questions.numerical_tolerance` exposure in `0015` lives in `attacl`!).
3. **`pg_constraint` Omitted FK Delete Rules:** Original `Q2` (`L697-702`) omitted `confdeltype`/`confupdtype`/`confrelid::regclass` and omitted cross-schema FKs (`profiles -> auth.users`), both required for `OD-RET-01` and `V1-SEC-02` Condition `#1`.
4. **Omitted `pg_event_trigger`:** Original `Q2` (`L711-716`) checked `pg_trigger` only — missing event-trigger bindings for **`public.rls_auto_enable()` (`OID 17650`, `S2-REM-02`)**.
5. **`pg_proc` Filtered Out Missing/Locked RPCs & Omitted Non-Catalog Roles:** Original `Q6` (`L851-866`) checked only `public` bodies while `Query J` filtered `WHERE has_function_privilege(current_user, ...)`, leaving the **`13` Phase 4–6 RPCs' live existence/owners/`proconfig`/`authenticated` ACLs** unverified. Also missing: explicit `public` schema **`CREATE` ACL checks** (`anon`, `authenticated`, `authenticator`, `PUBLIC`) and **`service_role` / `supabase_admin` / `authenticator` role-membership metadata** (`SEC03-F14`).
6. **`pg_policies` Cutoff:** Original `pg_policies` skipped custom non-catalog schemas if any exist outside `public`/`storage` (`schemaname NOT IN ('pg_catalog','information_schema')` catches all of them cleanly).

---

## 2. Offline Query Bundle (`DOCUMENTATION-ONLY DRAFT` — Requires Separate Authorization)

### `Q-B01` — `S1-GATE-06`: Live Migration Ledger Parity
```sql
SELECT version, name
FROM supabase_migrations.schema_migrations
ORDER BY version;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`USAGE` on `supabase_migrations`, `SELECT` on `supabase_migrations.schema_migrations` — already granted in `SQL-P1`).
- **Expected Output Columns:** `version` (`text`), `name` (`text`).
- **What Result Proves:** Exact applied migration versions and names currently recorded inside `supabase_migrations.schema_migrations`.
- **What Result Does NOT Prove:** Does **not** prove the SQL inside each migration file ran unmodified, does **not** detect manual Dashboard DDL edits (`e.g. rls_auto_enable()`), and does **not** inspect `supabase_migrations` tables outside `schema_migrations`.
- **Potential Permission Errors:** Fails with `42501 permission denied` if `schema_migrations` grant was altered or revoked (`STOP` condition).
- **Read-Only Safety:** Safe, single `SELECT` on metadata ledger (`transaction_read_only = on`).
- **Separate Owner/Dashboard Check Needed?** No (inspector reads directly). Owner reviews parity against local `0001`–`0018`.

### `Q-B02` — `S1-GATE-07`: Extensions, Default ACLs, Relations, Owners, RLS Flags & ACL/Effective Privileges
```sql
-- B02-1: Installed extensions & schemas
SELECT e.extname, n.nspname AS ext_schema, pg_get_userbyid(e.extowner) AS ext_owner, e.extversion
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
ORDER BY e.extname;

-- B02-2: Default privileges (pg_default_acl)
SELECT pg_get_userbyid(d.defaclrole) AS defacl_role, n.nspname, d.defaclobjtype,
       array_agg(acl::text ORDER BY acl::text) AS acl_entries
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
LEFT JOIN LATERAL aclexplode(d.defaclacl) AS acl ON true
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3;

-- B02-3: Relations, views, matviews, owners, RLS flags, explicit/default relacl entries & OID-based effective checks
SELECT
  n.nspname,
  c.relname,
  c.relkind,
  pg_get_userbyid(c.relowner) AS owner_role,
  c.relrowsecurity,
  c.relforcerowsecurity,
  c.relacl IS NULL AS uses_default_relation_acl,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC(0)' WHEN acl.grantee IS NULL THEN NULL ELSE pg_get_userbyid(acl.grantee) END AS acl_grantee,
  acl.privilege_type,
  acl.is_grantable,
  CASE WHEN c.relkind <> 'S' THEN has_table_privilege('anon', c.oid, 'SELECT') ELSE NULL END AS anon_eff_table_select,
  CASE WHEN c.relkind <> 'S' THEN has_table_privilege('anon', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') ELSE NULL END AS anon_eff_table_write,
  CASE WHEN c.relkind <> 'S' THEN has_table_privilege('authenticated', c.oid, 'SELECT') ELSE NULL END AS auth_eff_table_select,
  CASE WHEN c.relkind <> 'S' THEN has_table_privilege('authenticated', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') ELSE NULL END AS auth_eff_table_write,
  CASE WHEN c.relkind <> 'S' THEN has_table_privilege('service_role', c.oid, 'SELECT') ELSE NULL END AS service_role_eff_table_select,
  CASE WHEN c.relkind <> 'S' THEN has_table_privilege('service_role', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') ELSE NULL END AS service_role_eff_table_write,
  CASE WHEN c.relkind = 'S' THEN has_sequence_privilege('anon', c.oid, 'USAGE, SELECT, UPDATE') ELSE NULL END AS anon_eff_seq_any,
  CASE WHEN c.relkind = 'S' THEN has_sequence_privilege('authenticated', c.oid, 'USAGE, SELECT, UPDATE') ELSE NULL END AS auth_eff_seq_any,
  CASE WHEN c.relkind = 'S' THEN has_sequence_privilege('service_role', c.oid, 'USAGE, SELECT, UPDATE') ELSE NULL END AS service_role_eff_seq_any
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault(CASE WHEN c.relkind = 'S' THEN 's' ELSE 'r' END, c.relowner))) AS acl ON true
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
ORDER BY n.nspname, c.relname, acl_grantee, acl.privilege_type;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (standard `pg_catalog` read visibility; zero table `SELECT` needed).
- **Expected Output Columns:** Extension names/owners; default ACL triples; per-relation `(nspname, relname, relkind, owner_role, relrowsecurity, relforcerowsecurity, uses_default_relation_acl, acl_grantee, privilege_type, is_grantable)` plus OID-based effective table/sequence checks for `anon`, `authenticated`, and `service_role`.
- **What Result Proves:** Exact table/view/matview/sequence owners (`relowner`), whether `FORCE ROW LEVEL SECURITY` (`relforcerowsecurity`) is set, any indirect views over `questions` (`relkind IN ('v','m','f')`), `pg_default_acl`, explicit vs. default relation **ACL entries** (`uses_default_relation_acl` + `aclexplode`), **and separate OID-based effective relation privileges** for `anon`, `authenticated`, and `service_role` *(because `aclexplode()` alone expands ACL entries and does not resolve inherited role edges by itself)*.
- **What Result Does NOT Prove:** Does **not** prove RLS policy filter correctness (needs `Q-B03`), column-level `attacl` overrides or column-level access (needs `Q-B04`), or whether `owner_role` has `rolsuper`/`rolbypassrls` (needs `Q-B10`).
- **Potential Permission Errors:** None expected on `pg_catalog`; separating `c.relkind <> 'S'` (`has_table_privilege`) from `c.relkind = 'S'` (`has_sequence_privilege`) prevents function type mismatch on sequences, and passing `c.oid` avoids `42501` schema-lookup errors. Using `CASE WHEN acl.grantee = 0 THEN 'PUBLIC(0)'` avoids `pg_get_userbyid(0)` returning `'unknown (OID 0)'`.
- **Read-Only Safety:** Strictly read-only catalog inspection.
- **Separate Owner/Dashboard Check Needed?** No (except `B02` does not inspect non-catalog table data).

### `Q-B03` — `S1-GATE-07`: Complete Unclipped `pg_policies` Inventory
```sql
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, tablename, cmd, policyname;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog.pg_policies` system view).
- **Expected Output Columns:** `schemaname`, `tablename`, `policyname`, `permissive`, `roles`, `cmd`, `qual`, `with_check`.
- **What Result Proves:** Every RLS policy name, target role list (`{authenticated}`, `{public}`, etc.), `PERMISSIVE` vs `RESTRICTIVE` mode, command scope, and exact SQL `USING` / `WITH CHECK` expressions across `public`, `storage`, and any other non-catalog schema.
- **What Result Does NOT Prove:** Does **not** prove RLS is enabled (`relrowsecurity` is in `Q-B02`), does **not** prove table owner/`postgres`/`service_role` cannot bypass RLS, and does **not** prove underlying SQL `GRANT`/`REVOKE` table/column privileges are restrictive (e.g., `profiles_update_own` cannot restrict columns!).
- **Potential Permission Errors:** Zero `permission denied` expected on `pg_policies`; note expressions (`qual`/`with_check`) must be written via `psql -o` with `\pset pager off` to avoid visual screenshot truncation.
- **Read-Only Safety:** Strictly read-only catalog inspection.
- **Separate Owner/Dashboard Check Needed?** No for policy expressions; yes for `storage.buckets` config (`D-B03`).

### `Q-B04` — `S1-GATE-07`: Dynamic Columns, Column-Level `attacl` Entries & Effective Column Access
```sql
-- NOTE: column_default output MUST pass secret-pattern redaction scanning before disk persistence.
SELECT
  n.nspname,
  c.relname,
  c.relkind,
  a.attnum,
  a.attname,
  pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
  a.attnotnull,
  pg_get_expr(ad.adbin, ad.adrelid) AS column_default,
  a.attacl IS NULL AS uses_default_col_acl,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC(0)' WHEN acl.grantee IS NULL THEN NULL ELSE pg_get_userbyid(acl.grantee) END AS col_acl_grantee,
  acl.privilege_type AS col_privilege_type,
  has_column_privilege('anon', c.oid, a.attnum, 'SELECT') AS anon_eff_col_select,
  has_column_privilege('authenticated', c.oid, a.attnum, 'SELECT') AS auth_eff_col_select,
  has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT, UPDATE, REFERENCES') AS auth_eff_col_write_or_ref,
  has_column_privilege('service_role', c.oid, a.attnum, 'SELECT') AS service_role_eff_col_select
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid
LEFT JOIN pg_attrdef ad ON ad.adrelid = c.oid AND ad.adnum = a.attnum
LEFT JOIN LATERAL aclexplode(COALESCE(a.attacl, '{}'::aclitem[])) AS acl ON true
WHERE n.nspname IN ('public', 'storage')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND a.attnum > 0
  AND NOT a.attisdropped
ORDER BY n.nspname, c.relname, a.attnum, col_acl_grantee, col_privilege_type;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog` read-only).
- **Expected Output Columns:** Schema, relation, column number/name/type/nullability/default, explicit `attacl` presence/entry (`uses_default_col_acl`, `col_acl_grantee`, `col_privilege_type`), plus OID-based effective column privileges (`anon_eff_col_select`, `auth_eff_col_select`, `auth_eff_col_write_or_ref`, `service_role_eff_col_select`).
- **What Result Proves:** Live column definitions matching/diverging from `0001`–`0018`, explicit column-level ACL entries (`attacl`), **AND actual effective column access** (including inherited/table-level `relacl` grants) on sensitive columns (`questions.numerical_tolerance`, `questions.explanation`, `question_options.is_correct`, `question_options.match_pair_key`, `previous_year_questions.verified_answer_key`, `profiles.is_active`, and `storage.objects`).
- **What Result Does NOT Prove:** Does **not** reveal RLS row predicates (`Q-B03`); effective `SELECT` here measures SQL column privilege, while RLS filters rows separately.
- **Potential Permission Errors:** None expected on `pg_catalog`; passing `(c.oid, a.attnum)` avoids schema-name `42501` lookup errors and dropped-column errors; **mandatory `column_default` secret-pattern redaction required before saving output**.
- **Read-Only Safety:** Safe, catalog-only.
- **Separate Owner/Dashboard Check Needed?** No.

### `Q-B05` — `S1-GATE-07`: Constraints & Foreign-Key Delete Actions (`OD-RET-01` & `V1-SEC-02`)
```sql
SELECT
  n.nspname AS table_schema,
  c.relname AS table_name,
  con.conname,
  con.contype,
  con.confdeltype,
  con.confupdtype,
  rn.nspname AS referenced_schema,
  rc.relname AS referenced_table,
  pg_get_userbyid(rn.nspowner) AS referenced_schema_owner,
  pg_get_userbyid(rc.relowner) AS referenced_table_owner,
  pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_class rc ON rc.oid = con.confrelid
LEFT JOIN pg_namespace rn ON rn.oid = rc.relnamespace
WHERE n.nspname IN ('public', 'storage')
ORDER BY n.nspname, c.relname, con.contype, con.conname;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog` read-only).
- **Expected Output Columns:** Schema, table, exact `conname`, `contype` (`p`/`u`/`f`/`c`), `confdeltype` (`a`=NO ACTION, `r`=RESTRICT, `c`=CASCADE, `n`=SET NULL, `d`=SET DEFAULT), `referenced_schema`, `referenced_table`, `referenced_schema_owner`, `referenced_table_owner`, and full `pg_get_constraintdef()`.
- **What Result Proves:** Exact live FK constraint names (needed for `V1-SEC-02` Condition `#1` `23503` verification), exact live delete actions (`CASCADE` vs `RESTRICT` vs `SET NULL` across `profiles -> auth.users`, `practice_*`, `test_*`, `pyq_attempts`), referenced schema/table owners, and live `CHECK`/`UNIQUE` constraints (e.g., `uq_question_option_label`).
- **What Result Does NOT Prove:** Does **not** reveal orphaned rows or triggers that also perform cascades (`Q-B06` covers triggers).
- **Potential Permission Errors:** None expected on `pg_constraint` / `pg_class`; using `rn.nspname`/`rc.relname` instead of casting `confrelid::regclass` guarantees zero cross-schema `search_path` truncation, and `LEFT JOIN` yields `NULL` cleanly for non-FK constraints (`confrelid = 0`).
- **Read-Only Safety:** Safe, catalog-only.
- **Separate Owner/Dashboard Check Needed?** No.

### `Q-B06` — `S1-GATE-07` & `S2-REM-02`: Indexes, Table Triggers & Database Event Triggers
```sql
-- B06-1: Indexes in public & storage
SELECT n.nspname, t.relname AS table_name, i.relname AS index_name, pg_get_indexdef(ix.indexrelid) AS index_def
FROM pg_index ix
JOIN pg_class t ON t.oid = ix.indrelid
JOIN pg_class i ON i.oid = ix.indexrelid
JOIN pg_namespace n ON n.oid = t.relnamespace
WHERE n.nspname IN ('public', 'storage')
ORDER BY n.nspname, t.relname, i.relname;

-- B06-2: Non-internal table triggers (public, auth, storage)
SELECT n.nspname, c.relname AS table_name, tg.tgname, tg.tgenabled,
       tg.tgfoid::oid AS trigger_fn_oid,
       tn.nspname || '.' || tp.proname AS trigger_fn_name,
       pg_get_triggerdef(tg.oid) AS trigger_def
FROM pg_trigger tg
JOIN pg_class c ON c.oid = tg.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc tp ON tp.oid = tg.tgfoid
JOIN pg_namespace tn ON tn.oid = tp.pronamespace
WHERE n.nspname IN ('public', 'auth', 'storage')
  AND NOT tg.tgisinternal
ORDER BY n.nspname, c.relname, tg.tgname;

-- B06-3: Database-level event triggers (correlates pg_event_trigger with bound pg_proc security metadata!)
SELECT
  et.oid AS evt_oid,
  et.evtname,
  et.evtevent,
  pg_get_userbyid(et.evtowner) AS evt_owner,
  et.evtenabled,
  et.evtfoid::oid AS fn_oid,
  fn.nspname || '.' || fp.proname AS fn_name,
  pg_get_userbyid(fp.proowner) AS function_owner,
  fp.prosecdef AS function_is_security_definer,
  fp.proconfig AS function_proconfig,
  et.evttags
FROM pg_event_trigger et
JOIN pg_proc fp ON fp.oid = et.evtfoid
JOIN pg_namespace fn ON fn.oid = fp.pronamespace
ORDER BY et.evtname;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog`: `pg_index`, `pg_trigger`, `pg_event_trigger`, `pg_proc`).
- **Expected Output Columns:** Indexes; table triggers (`tgname`, `tgenabled`, `trigger_def`, bound function OID/name); event triggers (`evtname`, `evtevent`, `evt_owner`, `evtenabled`, `fn_oid`, `fn_name`, `function_owner`, `function_is_security_definer`, `function_proconfig`, `evttags`).
- **What Result Proves:** Exact live indexes, table triggers (such as `on_auth_user_created`, `guard_mock_*`, `trg_profiles_updated_at`), **and directly correlates active event triggers with their bound function's `proowner`, `prosecdef`, and `proconfig`** (`e.g. verifying whether public.rls_auto_enable() OID 17650 is actually bound to an enabled ddl_command_end event trigger`).
- **What Result Does NOT Prove:** Does **not** print the SQL body inside the bound function (`Q-B08` prints `public` SQL bodies — both `B06-3` and `Q-B08` must be reviewed together so definition existence is not confused with active trigger binding!), and may return `0` `pg_event_trigger` rows only if none exist.
- **Potential Permission Errors:** Standard PostgreSQL `pg_event_trigger` is globally catalog-readable by all DB users (unless restricted by a custom cloud hook — note any `42501` cleanly as needing owner SQL check rather than crashing rest of script by running stage sub-sections cleanly).
- **Read-Only Safety:** Safe, catalog-only.
- **Separate Owner/Dashboard Check Needed?** Only if `pg_event_trigger` or `auth` triggers prove unexpectedly restricted in hosted Supabase.

### `Q-B07` — `S1-GATE-08/07`: Unfiltered Non-Catalog `pg_proc` Metadata & All-Role `proacl` / Effective Privilege Audit
```sql
SELECT
  p.oid,
  n.nspname,
  p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  p.prokind,
  l.lanname AS fn_lang,
  pg_catalog.format_type(p.prorettype, NULL) AS return_type,
  pg_get_userbyid(p.proowner) AS owner_role,
  p.prosecdef AS is_security_definer,
  p.proconfig AS proconfig_search_path,
  e.extname AS extension_name,
  p.proacl IS NULL AS uses_default_function_acl,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC(0)' WHEN acl.grantee IS NULL THEN NULL ELSE pg_get_userbyid(acl.grantee) END AS acl_grantee,
  acl.privilege_type,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_exec,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_exec,
  has_function_privilege(current_user, p.oid, 'EXECUTE') AS inspector_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
JOIN pg_language l ON l.oid = p.prolang
LEFT JOIN pg_depend d
  ON d.classid = 'pg_proc'::regclass AND d.objid = p.oid
 AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
LEFT JOIN pg_extension e ON e.oid = d.refobjid
LEFT JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) AS acl ON true
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY (n.nspname = 'public') DESC, n.nspname, p.proname, p.oid, acl_grantee;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog` `pg_proc`, `pg_language`, `pg_extension`).
- **Expected Output Columns:** Every non-catalog routine OID, schema, name, identity arguments, `prokind` (`'f'` function vs `'p'` procedure vs `'a'` aggregate vs `'w'` window), `fn_lang`, `return_type`, `owner_role`, `is_security_definer`, `proconfig_search_path`, `extension_name`, **`uses_default_function_acl` (`p.proacl IS NULL`)**, explicit/default `acl_grantee` (`PUBLIC(0)` vs explicit roles), **`anon_exec`**, **`authenticated_exec`**, **`service_role_exec`**, and **`inspector_exec`**.
- **What Result Proves:**
  1. Proves whether all **`13` restricted Phase 4–6 RPCs** actually exist live (`pg_proc`), their procedures vs functions kind (`prokind`), who owns them (`owner_role`), their `SECURITY DEFINER`/`search_path` settings, and confirms **`anon_exec = false` AND `authenticated_exec = true`**.
  2. Separately distinguishes **`p.proacl IS NULL` (`uses_default_function_acl = true`, where PG default grants `PUBLIC EXECUTE`)** from an explicit `proacl` containing `PUBLIC(0)` vs explicit restricted ACLs without `PUBLIC`, and reports effective `service_role_exec` including inherited memberships!
  3. Proves exact `owner_role`, `fn_lang`, and `return_type` (`e.g. event_trigger`) of **`public.rls_auto_enable()` (`OID 17650`)**, reveals any rogue overloads, and inventories all non-`public` platform/extension rows without recommending blanket `PUBLIC` revocation.
- **What Result Does NOT Prove:** Does **not** verify internal SQL logic inside function bodies (`Q-B08` covers `public` bodies; non-`public` function bodies remain restricted).
- **Potential Permission Errors:** None expected on `pg_proc`/`pg_language`. Passing `'anon'`, `'authenticated'`, `'service_role'` to `has_function_privilege()` uses valid PG role names (`p.oid` avoids string parsing), and `CASE WHEN acl.grantee = 0` cleanly handles `PUBLIC`.
- **Read-Only Safety:** Strictly metadata-only (`0` application functions called).
- **Separate Owner/Dashboard Check Needed?** No.

### `Q-B08` — `S1-GATE-07` / `S2-REM-02`: Filtered `public` Function Definitions (`pg_get_functiondef`)
```sql
-- Strictly public, non-extension, non-aggregate/non-internal SQL/PLpgSQL routines only;
-- OUTPUT MUST PASS SECRET-PATTERN REDACTION BEFORE DISK PERSISTENCE!
SELECT
  p.oid,
  p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  pg_get_userbyid(p.proowner) AS owner_role,
  p.prosecdef,
  p.proconfig,
  pg_get_functiondef(p.oid) AS function_def
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
JOIN pg_language l ON l.oid = p.prolang
WHERE n.nspname = 'public'
  AND p.prokind IN ('f', 'p')
  AND l.lanname IN ('sql', 'plpgsql')
  AND NOT EXISTS (
    SELECT 1 FROM pg_depend d
    WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid
      AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
  )
ORDER BY p.proname, p.oid;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog`).
- **Expected Output Columns:** `oid`, `proname`, `identity_args`, `owner_role`, `prosecdef`, `proconfig`, `function_def`.
- **What Result Proves:** Exact live SQL body of **`public.rls_auto_enable()` (`OID 17650`)**, all **`13` Phase 4–6 RPCs**, triggers (`guard_mock_*`, `handle_new_user`), verifying whether live guards/SQL match `0001`–`0018` verbatim.
- **What Result Does NOT Prove:** Does **not** dump `auth.*`, `storage.*`, `realtime.*`, `extensions.*` bodies (prohibited by `S1-SPEC-04`), nor `public` aggregate/C-extension functions (those appear in `Q-B07` metadata).
- **Potential Permission Errors / Compatibility:** `l.lanname IN ('sql', 'plpgsql') AND p.prokind IN ('f', 'p') AND NOT EXISTS (... deptype = 'e')` prevents `pg_get_functiondef()` crashes on aggregates (`'a'`) or internal/C extension routines.
- **Read-Only Safety:** Safe metadata extraction (`pg_get_functiondef` parses catalog text only, never runs the function); **requires automated secret scan before saving**.
- **Separate Owner/Dashboard Check Needed?** No (unless unexpected non-`sql`/`plpgsql` routine found in `Q-B07`).

### `Q-B09` — `S2-REM-01` Prerequisite: Schema `CREATE` & `USAGE` Privileges (`public` & All Non-Catalog Schemas)
```sql
SELECT
  n.nspname,
  pg_get_userbyid(n.nspowner) AS schema_owner,
  has_schema_privilege('anon', n.oid, 'USAGE')           AS anon_usage,
  has_schema_privilege('anon', n.oid, 'CREATE')          AS anon_create,
  has_schema_privilege('authenticated', n.oid, 'USAGE')  AS auth_usage,
  has_schema_privilege('authenticated', n.oid, 'CREATE') AS auth_create,
  has_schema_privilege('authenticator', n.oid, 'CREATE') AS authenticator_create,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC(0)' WHEN acl.grantee IS NULL THEN NULL ELSE pg_get_userbyid(acl.grantee) END AS nspacl_grantee,
  acl.privilege_type                                     AS nspacl_privilege
FROM pg_namespace n
LEFT JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS acl ON true
WHERE n.nspname NOT LIKE 'pg_toast%'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY (n.nspname = 'public') DESC, n.nspname, nspacl_grantee, nspacl_privilege;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog.pg_namespace`).
- **Expected Output Columns:** Schema name, owner, explicit `CREATE`/`USAGE` checks for `anon`, `authenticated`, `authenticator`, plus raw `nspacl` (`PUBLIC(0)` vs direct grants).
- **What Result Proves:** Directly resolves the open **`S2-REM-01` gate** — proves whether untrusted roles (`PUBLIC`, `anon`, `authenticated`, `authenticator`) lack `CREATE` on `public` (and all other schemas) in live production, governing whether `SET search_path = pg_catalog, public, pg_temp` is safe or requires `pg_catalog, pg_temp`.
- **What Result Does NOT Prove:** Does **not** address `db_temp_observed = true` (`pg_temp` risk still requires explicit `pg_temp`-last ordering and full schema qualification in `SECURITY DEFINER` bodies).
- **Potential Permission Errors:** None expected if `anon`, `authenticated`, `authenticator` roles exist (verified present in `SQL-5` screenshots).
- **Read-Only Safety:** Safe metadata query.
- **Separate Owner/Dashboard Check Needed?** No.

### `Q-B10` — `SEC03-F14` & RLS-Bypass Prerequisite: Role Attributes & Recursive Memberships (`postgres`, `service_role`, `authenticator`)
```sql
-- B10-1: Attributes of platform, app, and DB admin roles
SELECT
  rolname,
  rolsuper,
  rolbypassrls,
  rolinherit,
  rolcanlogin,
  rolcreatedb,
  rolcreaterole,
  rolreplication,
  rolconnlimit
FROM pg_roles
WHERE rolname NOT LIKE 'pg_%'
ORDER BY rolsuper DESC, rolbypassrls DESC, rolname;

-- B10-2: Non-system role membership edges (pg_auth_members with PG 16/17 options)
SELECT
  pg_get_userbyid(am.roleid)  AS parent_role,
  pg_get_userbyid(am.member)  AS member_role,
  am.inherit_option,
  am.set_option,
  am.admin_option,
  pg_get_userbyid(am.grantor) AS grantor_role
FROM pg_auth_members am
JOIN pg_roles pr ON pr.oid = am.roleid
JOIN pg_roles mr ON mr.oid = am.member
WHERE (pr.rolname NOT LIKE 'pg_%' OR mr.rolname NOT LIKE 'pg_%')
ORDER BY parent_role, member_role;
```
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog.pg_roles` + `pg_catalog.pg_auth_members`).
- **Expected Output Columns:** Non-system role capability flags + membership edges (`inherit_option`, `set_option`, `admin_option`, `grantor`).
- **What Result Proves:** Exact live `rolsuper`/`rolbypassrls` status of `postgres`, `service_role`, `supabase_admin`, `authenticator`, `authenticated`, `anon` (proving Postgres 17 RLS bypass semantics from `V1-SEC-01 Sec 3.1`!) and proving whether any custom role or unexpected edge grants elevated/inherited access to `anon`/`authenticated`.
- **What Result Does NOT Prove:** Does **not** expose `pg_authid.rolpassword` (never queried), does **not** detect external HTTP/cron clients holding the external JWT `service_role` API key (`Dashboard`/`env` outside Postgres!).
- **Potential Permission Errors:** None (`pg_roles` excludes password hashes and is public catalog; `pg_auth_members` was already queried cleanly in `SQL-2`).
- **Read-Only Safety:** Safe metadata query.
- **Separate Owner/Dashboard Check Needed?** **YES (`D-B01`/`D-B02`)** — external services holding API keys live outside `pg_roles`!

### `Q-B11` — `CRIT-03`: Storage Catalog Policy, Ownership & Table/Column ACL Audit
```sql
SELECT
  c.relname AS storage_object_name,
  pg_get_userbyid(c.relowner) AS owner_role,
  c.relrowsecurity,
  c.relforcerowsecurity,
  c.relacl IS NULL AS uses_default_storage_acl,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC(0)' WHEN acl.grantee IS NULL THEN NULL ELSE pg_get_userbyid(acl.grantee) END AS acl_grantee,
  acl.privilege_type,
  has_table_privilege('anon', c.oid, 'SELECT') AS anon_eff_select,
  has_table_privilege('authenticated', c.oid, 'SELECT') AS auth_eff_select,
  has_table_privilege('service_role', c.oid, 'SELECT') AS service_role_eff_select
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) AS acl ON true
WHERE n.nspname = 'storage'
  AND c.relname IN ('objects', 'buckets')
ORDER BY c.relname, acl_grantee, acl.privilege_type;
```
*(Paired with `Q-B03` `pg_policies WHERE schemaname = 'storage'` and `Q-B04` `attacl` on `storage`!)*
- **Required Role & Privileges:** `netprep_stage1_inspector` (`pg_catalog` only — **zero** `storage` schema `USAGE` or `SELECT` grant needed!).
- **Expected Output Columns:** `storage.objects` / `storage.buckets` owners, RLS/FORCE flags, and table ACL grants.
- **What Result Proves:** Exact `storage.objects` & `storage.buckets` owners, RLS enablement, and SQL `GRANT`s across `PUBLIC`, `anon`, `authenticated`, `service_role`. Together with `Q-B03`, establishes every permissive `OR`-policy on `storage.objects`.
- **What Result Does NOT Prove:** Cannot inspect actual bucket settings (`public = true/false`, `allowed_mime_types`, `file_size_limit`) stored inside `storage.buckets` rows (`D-B03`), nor verify live Supabase Storage gateway `createSignedUrl()` behavior (`Stage 3/Staging` runtime test).
- **Potential Permission Errors:** Zero `42501` expected (queries `pg_class`/`pg_namespace` directly via OIDs rather than `has_table_privilege(user, 'storage.objects', ...)` string resolution!).
- **Read-Only Safety:** Safe metadata query.
- **Separate Owner/Dashboard Check Needed?** **YES (`D-B03`)** for `storage.buckets` row data.

### Separate Non-Inspector Owner / Dashboard Checks (`D-B01` – `D-B04`, Required Outside Inspector Role)
*(Because `netprep_stage1_inspector` intentionally lacks `auth`/`storage`/`cron` table access and control-plane visibility, these checks MUST be collected separately by the Owner in Supabase Dashboard / Owner check — **NOT** authorized yet!)*

| ID | Target | Required Role / Access | Output Expected | Proves / Limits |
|---|---|---|---|---|
| **`D-B01`** | Deployed Edge Functions (`Dashboard → Edge Functions`) | Project Owner (`Supabase Dashboard`) | List of all deployed Edge Functions, slugs, JWT verification flags, active versions | Proves whether any out-of-repo Edge Function exists (using `service_role` or custom signing). Does **not** verify DB RLS alone. |
| **`D-B02`** | Scheduled Jobs & DB Webhooks (`cron.job`, `pg_net`, Dashboard Hooks) | Project Owner (`Supabase Dashboard` / Owner read-only `SELECT` on `cron.job` if `pg_cron` active) | Active cron schedules, targets, webhook URLs/functions | Proves whether automated background writers mutate domain tables (`SEC03-F14`). Inspector lacks `cron` schema access (`42501`). |
| **`D-B03`** | `storage.buckets` Row Config (`OD-S1-07`) | Project Owner (`Supabase Dashboard → Storage` or separate non-PII SQL read on `storage.buckets`) | `id`, `name`, `public`, `file_size_limit`, `allowed_mime_types` | Proves `study-materials` bucket is private (`public = false`) & constrained without weakening inspector `storage` isolation. |
| **`D-B04`** | Non-PII Aggregates (`OD-S1-06` `Option A`) & Postgres Connection Logs (`OP-04`) | Project Owner (`Supabase Dashboard Logs` + non-PII scalar counts outside inspector) | Plan tier connection log retention status; aggregate counts of orphaned/incomplete published mocks & legacy `test_attempts` by status | Satisfies `S1-GATE-10B` `OP-04` check & non-PII Stage 1 baseline invariants without granting inspector `SELECT` on business tables. |

---

## 3. Offline PostgreSQL 17 Compatibility & Inspector Visibility Audit

### 3.1 PostgreSQL 17 Compatibility Assessment *(Offline Verification Only)*
Verified offline against `supabase/config.jsonc` (`major_version: 17`), local migrations `0001`–`0018`, and Stage 1 scripts `SQL-1`–`SQL-4` (plus PG 17 rules explicitly cited in `V1-SEC-01`/`02`/`03` and `S2-REM-01`):
- **Directly Verified in Prior PG `17.12` Inspector Outputs / Stage 1 Specs:**
  - `pg_auth_members`: `inherit_option`, `set_option`, `admin_option` (`SQL-2` executed cleanly on live server `17.12` in `media_1798223638530_587fa547.png`).
  - `pg_proc.prokind` (`'f','p','a'`), `prosecdef`, `proconfig`, `proacl`, `pg_get_function_identity_arguments()`, `pg_get_functiondef()` (`stage1_gate08_first.sql` executed cleanly on `17.12`).
  - `acldefault('n'/'r'/'s'/'d'/'f', owner)` and `COALESCE(a.attacl, '{}'::aclitem[])` (`SQL-3` & `stage1_gate08_first.sql` executed cleanly on `17.12`).
  - `pg_constraint.confdeltype`, `confupdtype`, `confrelid`, `pg_get_constraintdef()` (`standard PG catalog columns`, compatible with PG 17; `0002`–`0018` use standard `ON DELETE CASCADE`/`RESTRICT`/`SET NULL` reflected here).
- **Offline PG 17 Risks Caught & Neutralized in Queries Above:**
  1. **Schema String-Name `42501` Trap (`Q-B11` vs Pre-Use Error in `media_1798223769409_809bcb3e.png`):** Calling `has_table_privilege(user, 'auth.users', ...)` or `'storage.objects'` resolves schema name via ACL check and **throws `ERROR: permission denied for schema auth/storage`**! Querying via OID/catalog joins (`pg_class JOIN pg_namespace`, `aclexplode(relacl)`) avoids that error completely!
  2. **`pg_get_functiondef()` Aggregate/Internal Crash Trap (`Q-B08`):** Filtering strictly `n.nspname = 'public' AND p.prokind IN ('f','p') AND l.lanname IN ('sql','plpgsql') AND NOT EXISTS (... deptype='e')` prevents `ERROR: ... is an aggregate function` and C/internal definition errors.
  3. **Unverified Until Authorized Run:** `pg_event_trigger` (`Q-B06-3`) and `pg_default_acl` (`Q-B02-2`) were not inside `stage1_gate08_first.sql`; their behavior on hosted Supabase PG `17.12` (specifically whether inspector can select from `pg_event_trigger` cleanly) cannot be proven offline without live execution.

### 3.2 Explicit Limits of `netprep_stage1_inspector` Visibility (`pg_catalog` != Full Visibility)
Do **not** assume inspector access to `pg_catalog` covers everything:
1. **Cannot see:** `pg_authid` password hashes; `cron.job` table rows (`pg_cron`); `storage.buckets` / `storage.objects` / `auth.users` / `profiles` / `test_attempts` rows; Edge Function source/secrets in Supabase Dashboard; PostgreSQL host logs (`OP-04`); or encrypted Vault secrets (`vault`).
2. **Cannot resolve via text schema literals:** `has_table_privilege(current_user, 'auth.<table>', ...)` / `'storage.<table>'` throws `42501` on restricted schema lookup (must use `pg_class.oid` joins via `pg_catalog`).
3. **Cannot extract function bodies outside `public`:** Non-`public` schemas (`auth`, `storage`, `realtime`, `extensions`) must stay catalog-metadata-only per `S1-SPEC-04`.

---

## 4. Independent Evidence-Review Checklist *(Execution != `PASS`)*

After any future authorized execution, an independent reviewer verifies **every** item below before marking any gate `PASS`:

- [ ] **Identity, Redaction & Sealing (`S1-GATE-01`–`04`, `10A`/`10B`):** Confirm output came strictly from `netprep_stage1_inspector` (`server 17.12`, `Path B :5432`, `sslmode=verify-full`), zero `role_attrs` escalation, **mandatory secret-pattern scan = `0` matches across all outputs including `pg_get_functiondef()` (`Q-B08`) and `column_default` (`Q-B04`)**, and script + redacted output SHA-256 appended to `stage1_audit_ledger.jsonl`.
- [ ] **Gate 06 Parity Verdict:** Every live row in `supabase_migrations.schema_migrations` (`Q-B01`) matches local `0001`–`0018` `1:1`; flag any missing migration or extra dashboard-applied version cleanly.
- [ ] **Gate 07 Ownership, `FORCE RLS`, ACL Entries & Effective Table Access (`Q-B02`, `Q-B10`):** Inspect `owner_role`, `relrowsecurity`, `relforcerowsecurity`, `rolsuper`, `rolbypassrls`, `uses_default_relation_acl`, explicit/default `aclexplode` entries, AND effective `has_table_privilege`/`has_sequence_privilege` (`anon`, `authenticated`, `service_role`) across every domain table without conflating raw ACL entries with inherited role resolution.
- [ ] **Gate 07 Policies, `attacl` vs Effective Column Access, Constraints & Triggers (`Q-B03`–`Q-B06`):** Confirm **unclipped** `pg_policies`, check both explicit `attacl` and effective `has_column_privilege` (`questions.numerical_tolerance`, `profiles.is_active`, etc.), capture exact FK `conname` + `confdeltype` + referenced schema/table owners (`0002`, `0004`, `0010`, `0012`, `0016`), and verify table triggers + correlated `pg_event_trigger` metadata (`Q-B06-3`).
- [ ] **Gate 08 & `rls_auto_enable()` Disposition (`Q-B07`, `Q-B08`, `Q-B06-3`):** Confirm all `13` Phase 4–6 RPCs **actually exist** in live `public` with `anon_exec=false`, `authenticated_exec=true`, `service_role_exec`, `uses_default_function_acl` (`proacl IS NULL`) vs explicit `PUBLIC(0)`, expected `proconfig`/bodies; correlate live `pg_get_functiondef(17650)` with `pg_event_trigger` binding (`evtname`, `evtenabled`, `function_owner`, `function_is_security_definer`) for `public.rls_auto_enable()`; record `assign_user_role()` (`OID 17797`) remediation readiness (`S2-REM-01`) **without** recommending blanket `PUBLIC EXECUTE` revocations across platform/extension routines.
- [ ] **`S2-REM-01` `public` Schema `CREATE` Verdict (`Q-B09`):** Verify `anon_create = false`, `auth_create = false`, `authenticator_create = false`, and `PUBLIC(0)` `CREATE` absent on `public` (`nspacl`).
- [ ] **External Writers & Storage Cutoff (`Q-B10`, `Q-B11`, `D-B01`–`D-B04`):** Reconcile catalog `service_role`/`supabase_admin` ACLs with Owner Dashboard Edge Functions / `pg_cron` / `storage.buckets` / `OP-04` logs (`SEC03-F14`, `CRIT-03`), recognizing that `Q-B11` catalog ACLs alone never prove Storage runtime security without `storage.objects` policies, `storage.buckets` Dashboard config, signed-URL boundary checks, and Staging `403` tests.

---

## 5. Reconciled `SQL-T1` (`T1-A`–`T1-E`) Teardown Specification *(Review Reference Only — NOT AUTHORIZED)*

Preserved verbatim in [`NETPREP_STAGE_1_CONSOLIDATED_PREPARATION_AND_EXECUTION_PACKAGE.md`](NETPREP_STAGE_1_CONSOLIDATED_PREPARATION_AND_EXECUTION_PACKAGE.md#L118-L314) (`Owner SQL-T1`):
- **`T1-A`:** Terminate active/idle `netprep_stage1_inspector` connections (`pg_stat_activity`).
- **`T1-B`:** Capture `<INSPECTOR_OID>` and run OID-scoped pre-revoke diagnostics across `pg_shdepend` (expecting solely `17654` & `17655`), `pg_namespace.nspacl`, `pg_class.relacl`, and `pg_attribute.attacl` (`0` rows; `STOP` if anything unexpected).
- **`T1-C`:** Explicit reverse-order `REVOKE SELECT` on `supabase_migrations.schema_migrations` then `REVOKE USAGE` on `supabase_migrations` (plus explicit column revoke first if `T1-B` found any `attacl`), zero error swallowing, zero `DROP OWNED`.
- **`T1-D`:** Pre-drop zero-residual check for `insp.oid` across `pg_shdepend`, `nspacl`, `relacl`, `attacl` (`0` rows mandatory before `DROP ROLE`).
- **`T1-E`:** `DROP ROLE IF EXISTS netprep_stage1_inspector;`, followed by `pg_roles WHERE rolname = 'netprep_stage1_inspector'` (`0` rows), `pg_stat_activity` (`0` rows), and numeric `<INSPECTOR_OID>::oid` zero-residual verification across `pg_shdepend`, `nspacl`, `relacl`, and `attacl` (excluding unrelated roles' legitimate ACLs).
- **Governance Reconfirmation:** **`SQL-T1` remains `NOT AUTHORIZED`**, does **not** run under `HOLD`, and executing `SQL-T1` alone removes the inspector role without closing `Gate 06/07` or `Gate 08`.

---

## 6. Formal 3-Way Authorization Separation & Remaining Owner Decisions

### 6.1 Explicit Non-Overlapping Authorization Matrix
Approving one operation **never** implicitly authorizes any other operation or auto-extends `VALID UNTIL` (`2026-12-27 10:42:25+00` / **`27 December 2026, 4:12:25 PM IST`**):

| Explicit Authorization ID | Strictly Permitted Scope | What It Does **NOT** Authorize |
|---|---|---|
| **`OD-S1-08-P2`** *(NOT AUTHORIZED)* | Run reviewed `Q-B01`–`Q-B11` strictly read-only as `netprep_stage1_inspector` + seal output bundle | **Does NOT authorize** Dashboard checks (`D-B01`–`D-B04`), `SQL-T1` teardown, `VALID UNTIL` extension, `Gate` `PASS`, or `0019+` |
| **`OD-S1-DASH`** *(NOT AUTHORIZED)* | Owner collects non-PII Dashboard/control-plane evidence (`D-B01`–`D-B04`) | **Does NOT authorize** Inspector SQL `Q-B01`–`Q-B11`, `postgres` substitute `SQL-4`, or `SQL-T1` |
| **`OD-S1-T1`** *(NOT AUTHORIZED)* | Run verified `Owner SQL-T1` (`T1-A`–`T1-E`) to remove `netprep_stage1_inspector` | **Does NOT authorize** Stage 1 `Gate 06/07/08` closure or Stage 2 Freeze / Implementation |

### 6.2 Remaining Owner Decisions *(Strictly After Query-Level Review of Revision 2)*
1. **`D-S1-T1` (Inspector Lifecycle Decision — `Path A` vs `Path B`):**
   - **Path A:** Issue explicit **`OD-S1-T1`** only for immediate verified `Owner SQL-T1` teardown (`Gate 06/07` remains `UNVERIFIED` until future separate provisioning & audit authorization); **OR**
   - **Path B:** Issue separate explicit authorizations **`OD-S1-08-P2`** (execute `Q-B01`–`Q-B11` before `2026-12-27 10:42:25+00` / `4:12:25 PM IST`, never extending expiry) and **`OD-S1-DASH`** (if collecting `D-B01`–`D-B04`), review collected evidence, and then issue a **separate explicit `OD-S1-T1`** authorization for `SQL-T1` teardown (`Path B` does **NOT** auto-authorize `SQL-T1` or `0019+`).
2. **Stage 2 Unresolved Owner Decisions (`Blocked Until Stage 1 Evidence Closes`):** `OD-RET-01`, `SECURITY DEFINER` owner (`postgres` vs `NOLOGIN`), `SET search_path`, and `admin_list_questions_with_keys` `p_limit` (`1..200` vs `1..500`).
