# NETPrep Stage 1 — Path B Part 2 Live Evidence Report (`OD-S1-08-P2`)

**Document Revision:** **Revision 2** *(Independent Reviewer Reconciliation Update: Applies the 5 required report clarifications from independent review, records exact verification provenance across the two attached reviewer extracts, and incorporates `stage1_part2_qb03_qb05_qb06_extract.txt` line `404` confirming direct `test_attempts_mock_test_id_fkey ... ON DELETE CASCADE`. Supersedes Revision 1 SHA-256 `A145EF08BF0C9BB8EB398209CBC30E2CF5A416C7F49F96698690674F0E63B25B`)*

> **Governance Status & Execution Boundaries (`STRICT HOLD`)**
> - **Owner Authorization Executed:** Path B Step 1 (`OD-S1-08-P2` — Inspector-executed `Q-B01` through `Q-B11` via `psql -X` with `netprep_stage1_inspector` on `rafoyxeodoawqbdhfdgb`).
> - **SQL Mutations / Remediations Executed:** **NONE** (`tx_read_only = on` observed at query start; note `stage1_part2_audit.sql` observed `transaction_read_only = 'on'` via role config rather than issuing `SET TRANSACTION READ ONLY` itself).
> - **Dashboard / Owner Checks (`OD-S1-DASH`: `D-B01`–`D-B04`):** **`NOT AUTHORIZED / NOT EXECUTED`** *(Separate owner decision required; audit review does not authorize execution)*.
> - **Inspector Teardown (`OD-S1-T1` / `Owner SQL-T1`):** **`NOT AUTHORIZED / NOT EXECUTED`** *(Separate owner decision required; `VALID UNTIL 2026-12-27 10:42:25+00` / `2026-12-27 16:12:25 IST` stops login only and does NOT drop the role)*.
> - **Stage 1 Overall Verdict:** **`INCOMPLETE — HALTED AT GATE 08 (FAIL_STOP)`**
> - **Stage 2 Design Freeze & Stage 3 Implementation:** **BLOCKED / NOT AUTHORIZED** *(Migrations `0001`–`0018` intact; `0019+` absent and NOT AUTHORIZED)*.

---

## 1. Session Provenance, Extracts & Verification Boundaries (`S1-GATE-10A / 10B`)

| Item | Verified Value |
|---|---|
| Target Project Ref | `rafoyxeodoawqbdhfdgb` (`postgres`, Supavisor Session Mode `:5432`) |
| Execution Role (`current_user` / `session_user`) | `netprep_stage1_inspector` (`tx_read_only = on`, PostgreSQL `17.12`) |
| Live Query Timestamp (UTC) | `2026-12-26 16:07:18.203954 UTC` (`backend_pid = 1168374`) |
| Client vs. Backend Transport | Client command screenshot (`media_1798301247929_91c085c9.png`) shows `psql -X -v ON_ERROR_STOP=1` with `sslmode=verify-full` (`prod-ca-2021.crt`, client-to-pooler TLS); inside Postgres `pg_stat_ssl.ssl = f` on the pooler-to-Postgres hop (`backend_pid = 1168374`). |
| Executed SQL Script (`stage1_part2_audit.sql`) SHA-256 | `6D82DDFC9BDCEFC43A86372477AA5F118590B6B21240B82DCF1794CF59033919` |
| Sealed Raw Owner-Provided Output (`stage1_part2_output.txt`) SHA-256 | `09AD504D65495F16E61A52FE2BA9AC471973100B0CD3BE5A216B1FACD90CBC2E` (`6,465` lines; secret scan: `0` matches) |
| Independent Reviewer Extract #1 (`stage1_part2_reviewer_extract.txt`) SHA-256 | `7D11FC18FBA21315D03E7EE6B9D13B689D6A7F6090E06BAF5D5F4A6CB9514F19` (`3,234` lines: `Telemetry`, `Q-B01`, `Q-B04`, `Q-B07`, `Q-B08`, `Q-B09`, `Q-B11`; `0` secrets) |
| Independent Reviewer Extract #2 (`stage1_part2_qb03_qb05_qb06_extract.txt`) SHA-256 | `6AA4437776761DB364FEDF3ABD748AFBD742CDE6236705F17170015EF11C8CBB` (`475` lines: `Q-B03`, `Q-B05`, `Q-B06-3`; `0` secrets) |
| Audit Ledger Record Appended | `S1-GATE-10B_PART2_OUTPUT_SEAL` in `scratch/stage1_audit_ledger.jsonl` |

> **Evidence Provenance Boundary:**
> - `stage1_part2_output.txt` (`6,465` lines) is **owner-provided sealed output** parsed and analyzed by Antigravity.
> - The independent reviewer directly inspected `stage1_part2_audit.sql`, Extract #1 (`Telemetry`, `Q-B01`, `Q-B04`, `Q-B07`, `Q-B08`, `Q-B09`, `Q-B11`), and Extract #2 (`Q-B03`, `Q-B05`, `Q-B06-3`), **without** independently re-auditing `Q-B02-1`, `Q-B02-2`, `Q-B02-3`, `Q-B06-1`, `Q-B06-2`, or `Q-B10` raw rows from the full 6,465-line file or running a byte-for-byte comparison between extract headers and original raw rows.

---

## 2. Live Gate & Technical Verification Summary

> **Important Distinction:** Collecting `Q-B01`–`Q-B11` represents **read-only evidence extraction**, NOT security acceptance (`Evidence collected != Security passed != Remediation authorized`).

| Area / Gate | Live Verdict | Key Production Evidence (`rafoyxeodoawqbdhfdgb`) |
|---|---|---|
| **`S1-GATE-06` Migration Parity (`Q-B01`)** | **VERSION/NAME PARITY REPORTED PASS; BYTE-FOR-BYTE CONTENT PARITY PENDING** | `supabase_migrations.schema_migrations` has **18 rows (`0001`–`0018`)** matching local `supabase/migrations/*.sql` version numbers and names (`0019` absent). Exact SQL content/hash parity between deployed database objects and local migration SQL files is not proved by `schema_migrations` alone. |
| **`S1-GATE-07` Schema, RLS, Policies, Columns, FKs, Triggers (`Q-B02`–`Q-B06`, `Q-B11`)** | **EVIDENCE COLLECTED — SECURITY REVIEW PENDING** | Owner-provided `Q-B02-3` shows `60/60` tables in `public` (`50`) + `storage` (`10`) have `RLS = ON` and `0/60` have `FORCE RLS` (`RLS = ON` is positive config evidence, NOT security `PASS`; `0/60 FORCE RLS` is not automatically a vulnerability and must be evaluated alongside owners/`BYPASSRLS`/trusted paths). Confirmed findings include `numerical_tolerance` SELECT, `profiles.is_active` write grants, content-table write grants, Storage policy `study_materials_storage_student_published_read`, and `ON DELETE CASCADE` FKs. |
| **`S1-GATE-08` Function Privileges & Platform Drift (`Q-B06-3`, `Q-B07`, `Q-B08`, `Q-B09`, `Q-B10`)** | **`FAIL_STOP` CONFIRMED** | `assign_user_role()` retains `PUBLIC(0)`/`anon` `EXECUTE` (least-privilege violation confirmed; internal `is_super_admin()` check present, privilege escalation not demonstrated). **`rls_auto_enable()` (`S2-REM-02`) confirmed as Supabase `ensure_rls` event trigger helper — preserve intact.** **`S2-REM-01` `PARTIALLY RESOLVED / PREREQUISITE VERIFIED`**: `public` schema `CREATE = false` for `PUBLIC(0)`/`anon`/`authenticated` is verified, while `assign_user_role()` ACLs, ownership, and `search_path` remain open. |
| **`D-B01`–`D-B04` Dashboard / Control-Plane (`OD-S1-DASH`)** | **`NOT AUTHORIZED / NOT EXECUTED`** | Edge Functions, `pg_cron`/webhooks, Storage bucket MIME/size/public config, and production Auth/API logs require separate owner authorization (`OD-S1-DASH`). |

---

## 3. Detailed Live Production Findings (`Q-B01` through `Q-B11`)

### 3.1 Extensions & Default ACLs (`Q-B02-1`, `Q-B02-2`)
- **Installed extensions (5):** `pg_stat_statements` (`1.11`, `extensions`), `pgcrypto` (`1.3`, `extensions`), `plpgsql` (`1.0`, `pg_catalog`), `supabase_vault` (`0.3.2`, `vault`), `uuid-ossp` (`1.1`, `extensions`).
- **Default ACLs (`24` rows):** Standard Supabase defaults for `postgres`/`supabase_admin` across `public`, `graphql`, `graphql_public`, etc.

### 3.2 Relations, Owners, RLS & `FORCE RLS`, and Table ACLs (`Q-B02-3`, `Q-B03`)
- **Distinct relations in `public` + `storage`:** `60` ordinary tables (`50` in `public`, `10` in `storage`); zero unexpected views or unguarded tables found in `public`/`storage`.
- **RLS / `FORCE RLS`:**
  - `relrowsecurity = true` on **60/60** (`100%`) tables in `public` and `storage`.
  - `relforcerowsecurity = true` on **0/60** (`0%`). All `50` `public` tables are owned by `postgres` (`rolbypassrls = t`).
- **`pg_policies` (`Q-B03`):** `81` live RLS policies (`79` in `public`, `2` in `storage.objects`).
- **Confirmed Direct Table Privilege Exposures (`V1-SEC-01` / `V1-SEC-02` / `V1-SEC-03`):**
  - `questions`, `question_options`, and `previous_year_questions`: table-level `SELECT` from `authenticated` was revoked in `0015`, **but table-level `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`, `MAINTAIN` remain granted to `authenticated`** (`rls` is the only barrier, via `is_admin()`).
  - `question_answer_keys`: `authenticated` holds full table ACLs (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, ...), gated only by RLS `is_admin()`.
  - `profiles`: **`anon` AND `authenticated` both hold full table ACLs (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, ...)**.
  - Many other `public` tables (e.g., `admin_activity_logs`, `study_materials`, `exam_*`, `syllabus_*`, `pyq_attempts`, `user_roles`) retain `anon` and `authenticated` table-level grants, relying solely on RLS (`relrowsecurity = t`) rather than least-privilege `REVOKE` from `anon`.

### 3.3 Column-Level ACL Audit (`Q-B04`) — Live Confirmation of `V1-SEC-01` & `V1-SEC-03`
- **Confirmed Live Vulnerability (`V1-SEC-01`):** `public.questions.numerical_tolerance` has explicit **`authenticated:SELECT`** (`auth_eff_col_select = t`, `auth_eff_col_write_or_ref = t`, `uses_default_col_acl = f`).
- **Confirmed Hidden Columns (`auth_eff_col_select = f`, `uses_default_col_acl = t`):** `questions.explanation`, `question_options.is_correct`, `question_options.match_pair_key`, and `previous_year_questions.verified_answer_key` are currently blocked from `authenticated` `SELECT`, **though `auth_eff_col_write_or_ref = t` due to table-level write grants**.
- **Confirmed Live Gap (`V1-SEC-03`):** `public.profiles.is_active` uses default column ACLs (`uses_default_col_acl = t`, `anon_eff_col_select = t`, `auth_eff_col_select = t`, `auth_eff_col_write_or_ref = t`) — confirming no column-level `UPDATE` lockdown prevents `profiles_update_own` from targeting `is_active` unless explicitly locked down in Stage 2 Step 1B.

### 3.4 Foreign Key `ON DELETE CASCADE` Risks (`Q-B05` & Extract #2 Line `404`)
- **Total constraints captured (`Q-B05`):** `344` constraints total, including **`131` Foreign Keys**.
- **Live Confirmed Academic History Cascade Risk (`ON DELETE CASCADE`, `confdeltype = 'c'`):** Deleting rows from `public.questions` or `public.mock_tests` cascades directly into student history tables (`stage1_part2_qb03_qb05_qb06_extract.txt`, including exact line `404` **`test_attempts_mock_test_id_fkey`**: `FOREIGN KEY (mock_test_id) REFERENCES mock_tests(id) ON DELETE CASCADE`):
  - `test_answers.question_id -> questions` (`c`) and `test_answers.attempt_id -> test_attempts` (`c`)
  - `practice_session_answers.question_id -> questions` (`c`)
  - `practice_session_questions.question_id -> questions` (`c`)
  - `pyq_attempts.question_id -> questions` (`c`)
  - `test_attempts.mock_test_id -> mock_tests` (`c`, line `404` verified)
  - `question_options.question_id -> questions` (`c`) and `question_answer_keys.question_id -> questions` (`c`)
- **Risk Clarification:** This establishes an **academic history integrity risk** along authorized/admin/maintenance deletion paths (supporting `V1-SEC-01`–`03` archive-only normal workflows), NOT a claim that ordinary student users can invoke those deletes directly without evaluating effective deletion permissions.

### 3.5 Triggers & Event Triggers (`Q-B06-2`, `Q-B06-3`, `Q-B08`)
- **Non-internal table triggers (`58` rows):** `on_auth_user_created` on `auth.users` (`handle_new_user()`), immutability guards on `mock_tests`/`mock_test_sections`/`mock_test_questions`, `set_updated_at()` triggers across `public`, and `11` Supabase platform triggers on `storage.buckets`/`storage.objects`.
- **Event Triggers (`7` rows):** Includes Supabase defaults plus:
  - `ensure_rls` (`oid = 17651`, event `ddl_command_end`, owner `postgres`, enabled `'O'`, tags `{"CREATE TABLE","CREATE TABLE AS","SELECT INTO"}`, function `public.rls_auto_enable()`, `SECURITY DEFINER`, `SET search_path TO 'pg_catalog'`).
  - Live `pg_get_functiondef()` proves `public.rls_auto_enable()` inspects `pg_event_trigger_ddl_commands()` and automatically runs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on new `public` tables — **confirming `S2-REM-02` is a Supabase platform helper that MUST NOT be dropped.**

### 3.6 Functions & Execution Privileges (`Q-B07`, `Q-B08`)
- **Non-catalog functions inspected:** `432` rows across all non-catalog schemas; `22` functions in `public`.
- **Confirmed `S1-GATE-08` (`S2-REM-01`):**
  - `public.assign_user_role(target_user_id uuid, new_role app_role)` (`oid = 17797`, `owner = postgres`, `SECURITY DEFINER`, `search_path = public`) **retains `PUBLIC(0):EXECUTE` and `anon:EXECUTE`**. Its live body contains `IF NOT public.is_super_admin() THEN RAISE EXCEPTION ...` (confirmed least-privilege violation; privilege escalation not demonstrated).
- **Remaining 8 `public` routines with `PUBLIC(0)/anon` `EXECUTE`:** `has_role()`, `is_admin()`, `is_super_admin()`, `handle_new_user()`, `rls_auto_enable()`, `guard_mock_test_immutability()`, `guard_mock_child_immutability()`, `set_updated_at()`.
- **13 Phase 4–6 RPCs:** All `13` (`bulk_import_bank_questions`, `clone_mock_test`, `get_mock_attempt_review`, `get_practice_session_review`, `get_pyq_solution`, `pause_practice_session`, `resume_practice_session`, `save_mock_answer`, `save_practice_answer`, `start_mock_attempt`, `submit_mock_attempt`, `submit_practice_session`, `submit_pyq_attempt`) have `anon_exec = f`, `authenticated_exec = t`, `service_role_exec = t`, `inspector_exec = f`, `owner = postgres`, `SECURITY DEFINER`, `search_path = public`.
- **Important Security Caveats (`V1-SEC-01`–`03` / `S2-REM-01`):**
  - All `21` `SECURITY DEFINER` `public` functions are owned by `postgres` (`rolbypassrls = t`, part of Supabase owner trust boundary — evaluate against trusted execution paths rather than assuming automatic failure).
  - All `20` application `SECURITY DEFINER` functions currently set `{search_path=public}` (missing `pg_catalog, ..., pg_temp`). Because `Q-B09` shows `public` is not writable by untrusted roles (`PUBLIC`/`anon`/`authenticated`), this requires a **function-by-function review** (unqualified refs, temp-schema shadowing, owner, callable roles) in Stage 2 rather than claiming an automatic exploit.
- **Non-public `SECURITY DEFINER` functions:** `6` platform functions (`pgbouncer.get_auth`, 3 in `storage`, 2 in `vault`); `anon_exec = f` and `authenticated_exec = f` on all `6`.

### 3.7 Schema Privileges, Roles, & Storage (`Q-B09`, `Q-B10`, `Q-B11`, `Q-B03`)
- **`public` Schema `CREATE` Prerequisite (`S2-REM-01` = `PARTIALLY RESOLVED / PREREQUISITE VERIFIED`):** `public` is owned by `pg_database_owner`. `anon_create = f`, `auth_create = f`, `authenticator_create = f`, and `PUBLIC(0)` holds **only `USAGE`** (`CREATE` is NOT granted to `PUBLIC`, `anon`, or `authenticated`). *(Note: earlier preflight `SQL-3` column `public_create_forbidden = f` reflected `has_schema_privilege(inspector, 'public', 'CREATE') = false`, i.e., `inspector` could NOT create in `public`.)* Remaining `S2-REM-01` ACL (`assign_user_role`), owner, and `search_path` items stay open.
- **Roles (`Q-B10-1`, `Q-B10-2`, owner-provided extract summary):** `16` non-system roles; `netprep_stage1_inspector` has `rolsuper=f`, `rolbypassrls=f`, `rolinherit=f`, `rolcanlogin=t`, `rolcreatedb=f`, `rolcreaterole=f`, `rolreplication=f`, `rolconnlimit=2`, and `0` parent role memberships (`postgres` holds `ADMIN OPTION` on `netprep_stage1_inspector` only as creator).
- **Storage (`Q-B11` ACLs + `Q-B03` Policies):** `storage.objects` and `storage.buckets` are owned by `supabase_storage_admin`, `RLS = ON`, `FORCE RLS = OFF`, with explicit `anon`/`authenticated`/`service_role` ACLs and two active `storage.objects` RLS policies (`study_materials_storage_admin_all`, `study_materials_storage_student_published_read`). Policy existence confirms direct client signing/read risk (`V1-SEC-03` `F32/F34/F37`), while effective signed-URL behavior must still be verified separately.

---

## 4. Repository & Governance Baseline Integrity Verification

Verified prior to Revision 1 push (`10c9bce` -> `2823da23f70304b6440e44fe568d8be87c92c70a` on `origin/docs/p70-ir-09-evidence-update`):
- **Local migrations (`supabase/migrations/*.sql`):** `18` files (`0001`–`0018` intact; `0019` absent).
- **Frozen Stage 2 Design Baselines & Dependency Plan:** Preserved unchanged (`SHA-256` verified):
  - `docs/NETPREP_STAGE_2_S2_REM_01_DESIGN.md`: `7A5F62C10FDAC40AC30E50176B7BCC6CB30FC78CCCAD1A2BB14EF793F9CBCBFE`
  - `docs/NETPREP_STAGE_2_V1_SEC_01_DESIGN.md`: `C3283B2FA6CCCC3F39879CE43D03997E9E9BDDD7CDA421BE9B5E61AB623737D3`
  - `docs/NETPREP_STAGE_2_V1_SEC_02_DESIGN.md`: `CE27F8C52B2C9F86C40E51998E008667BB08F44EAE33828F0C51D2923DA84DBC`
  - `docs/NETPREP_STAGE_2_V1_SEC_03_DESIGN.md`: `6D786F600E9C10C011F3BD23ACF2C64BA1E1CAC9C42D1F01A9530BC5E14ABFD8`
  - `docs/NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`: `7A003C402DB25FF31524398AC8721EA0B2C0B2323AE5EB55A2A810F1673B010B`
  - `docs/NETPREP_STAGE_2_CONSOLIDATED_TRACKER.md`: `B82C931C6D7937BDA6DAD7B1DD333D8DC9175F1F2FEA168A45B0653F395F6A85`

---

## 5. Remaining Path B Steps (`OD-S1-DASH` & `OD-S1-T1` — BOTH `NOT AUTHORIZED`)

1. **Step 2 — `OD-S1-DASH` (`D-B01` through `D-B04`, Read-Only Dashboard Checks — `NOT AUTHORIZED YET`):**
   - Separate explicit owner authorization required before checking/sharing (redacting tokens/emails/IPs before upload):
   - `D-B01`: Supabase Dashboard -> **Edge Functions** (confirm empty / inventory).
   - `D-B02`: Supabase Dashboard -> **Database -> Cron / Webhooks** (confirm no unexpected jobs/webhooks).
   - `D-B03`: Supabase Dashboard -> **Storage -> `study-materials`** bucket settings (`public = false`, allowed MIME types, file size limits) [`OD-S1-07`].
   - `D-B04`: Supabase Dashboard -> **Logs -> Auth & API logs** for unexpected errors or unauthorized bursts [`OD-S1-06` / `OP-04`].
2. **Step 3 — `OD-S1-T1` (`Owner SQL-T1`, `NOT AUTHORIZED YET`):**
   - Separate explicit owner authorization required after confirming all read-only evidence collection is complete (`VALID UNTIL 2026-12-27 10:42:25+00` / `2026-12-27 16:12:25 IST` stops login only and does NOT drop the role).
