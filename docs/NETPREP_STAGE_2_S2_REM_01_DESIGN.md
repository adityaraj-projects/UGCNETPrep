# NETPrep Stage 2 — Offline Remediation Design: `S2-REM-01` (`public.assign_user_role()`)

**Document Revision:** Revision 2 *(Addresses Independent Review Corrections 1–3)*  
**Document Status:** **DESIGN ONLY — NOT AUTHORIZED FOR IMPLEMENTATION, MIGRATION CREATION, OR DATABASE EXECUTION**  
**Backlog Item:** `S2-REM-01` *(Stage 1 `S1-GATE-08` Finding #1 — Critical Least-Privilege Exposure)*  
**Target Routine:** `public.assign_user_role(target_user_id uuid, new_role public.app_role)`  
**Preserved Migration Baseline:** `0001`–`0018` unchanged (`HEAD`: `10c9bce5ae5e7fcb5e303373745a88daf54b7548`); **Migration `0019` remains NOT AUTHORIZED**.

> [!CAUTION]
> **DESIGN AUTHORIZATION ONLY:** Zero SQL has been executed for remediation, zero `GRANT`/`REVOKE`/`ALTER FUNCTION`/`DROP ROLE` statements have been applied, no source code has been modified, and no forward migration file (`0019+`) is created or authorized by this design document. Every proposed SQL change (including candidate `search_path` hardening) requires Stage 2 design sign-off, Stage 3 PostgreSQL integration verification, an isolated Private Staging target (`OD-08`), and separate explicit implementation authorization.

---

## 1. Current Permission Exposure & Root Cause

### 1.1 Empirical Production Evidence (`S1-GATE-08` `Queries I, J, K`)
Preserved output from `stage1_gate08_first_output.txt` (`SHA-256: DA9177051109A72A87798EAFAB90CB842081E6ACFEDA48D78CDD117254B0C96B`, authenticated `netprep_stage1_inspector` session on `rafoyxeodoawqbdhfdgb`):
- **Routine Identity:** `OID 17797`, `public.assign_user_role(target_user_id uuid, new_role app_role)` (`1` overload only; `0` rogue overloads).
- **Attributes:** `owner = postgres`, `prosecdef = true` (`SECURITY DEFINER`), `proconfig = {search_path=public}`.
- **ACL Exposure (`Query I` & `Query J`):** `grant_source = PUBLIC (grantee=0)` holds `EXECUTE`, causing `inspector_can_execute = true` and `security_verdict = FAIL_STOP_PRIVILEGED_ROLE_RPC_EXECUTABLE`.

### 1.2 Root Cause in Local Migrations & Authorization Boundary Assessment
- **Root Cause:** `public.assign_user_role` was authored in [`0002_users_and_rbac.sql`](../supabase/migrations/0002_users_and_rbac.sql#L140-L160) without revoking PostgreSQL's default `PUBLIC` `EXECUTE` privilege. Later hardening passes explicitly added `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION ... TO authenticated;` to Phase 4–6 RPCs (`8` RPCs in [`0014_phase5_hardening.sql`](../supabase/migrations/0014_phase5_hardening.sql#L822-L844), `5` RPCs in [`0017_phase6_rls_and_mock_rpcs.sql`](../supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql#L916-L929), and `2` updated RPCs in [`0018_phase6_audit_remediation.sql`](../supabase/migrations/0018_phase6_audit_remediation.sql#L626-L630)), leaving `0002`'s `assign_user_role` missed.
- **Confirmed Least-Privilege Exposure vs. Privilege Escalation:**
  - `Query K` verified the live function body enforces `IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden: only super_admin may assign roles'; END IF;` before inserting/upserting into `public.user_roles`.
  - Therefore, **privilege escalation by `anon`/`student`/`admin` is NOT demonstrated**; however, leaving `PUBLIC EXECUTE` enabled on a `SECURITY DEFINER` privileged role-assignment RPC violates least privilege by exposing it to `anon` (PostgREST unauthenticated RPC surface) and every `LOGIN` database role.
- **Caller Inventory:** The application calls `assign_user_role` solely via `assignUserRoleRpc` in [`src/services/adminService.ts`](../src/services/adminService.ts#L133-L140) from [`src/pages/admin/AdminUsersPage.tsx`](../src/pages/admin/AdminUsersPage.tsx#L34), where only an authenticated `super_admin` is permitted to invoke it. `service_role` has `auth.uid() = NULL` (causing `is_super_admin()` to return `false`), so granting `EXECUTE` strictly to `authenticated` breaks zero intended workflows.

---

## 2. `SECURITY DEFINER` `search_path` Investigation *(Pending Stage 3 Evidence — Not Pre-Approved)*

### 2.1 Complete Body Inspection of `public.assign_user_role()`
Verified verbatim from [`0002_users_and_rbac.sql`](../supabase/migrations/0002_users_and_rbac.sql#L140-L160) and live `Query K` (`stage1_gate08_first_output.txt`):
```sql
CREATE OR REPLACE FUNCTION public.assign_user_role(
  target_user_id UUID,
  new_role public.app_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin may assign roles';
  END IF;

  INSERT INTO public.user_roles (user_id, role, assigned_by)
  VALUES (target_user_id, new_role, auth.uid())
  ON CONFLICT (user_id, role) DO UPDATE
    SET assigned_by = EXCLUDED.assigned_by,
        assigned_at = timezone('utc', now());
END;
$$;
```

**Line-by-line object qualification analysis:**
1. **Schema-qualified references:** `public.is_super_admin()`, `public.user_roles`, `auth.uid()`, and signature type `public.app_role` are explicitly schema-qualified.
2. **Unqualified built-in references:** `timezone('utc', now())` uses **unqualified** `timezone(text, timestamptz)` and `now()`. Because `SET search_path = public` omits `pg_catalog`, PostgreSQL implicitly resolves built-ins via `pg_catalog`, unless shadowed under `pg_temp` / `public` rules.
3. **Internal helper boundary note:** `public.is_super_admin()` (`OID 17794`) and `public.has_role()` (`OID 17792`) are themselves `SECURITY DEFINER` routines currently configured with `SET search_path = public` (`0002` `L54-89`, verified in `Query L`); both schema-qualify `public.has_role` / `public.user_roles` / `auth.uid()`.

### 2.2 `public` Schema `CREATE` Privilege Evidence (Known vs. Unverified)
- **Verified locally:** Migrations `0001`–`0018` contain **zero** `GRANT CREATE ON SCHEMA public` statements.
- **Verified in live Stage 1 Pre-Use Checks (`netprep_stage1_inspector`):** `Block 2B` confirmed `public_create_forbidden = false` (`has_schema_privilege(current_user, 'public', 'CREATE') = false`) and `Block 2A` confirmed `0` rows across the non-catalog Schema `CREATE` sweep for the inspector/`PUBLIC`.
- **Unverified Gap (Explicitly Retained):** Because `SQL-4` Part 2 was halted on `S1-GATE-08`, `pg_namespace.nspacl` for `public` and explicit checks `has_schema_privilege('authenticated', 'public', 'CREATE')` and `has_schema_privilege('anon', 'public', 'CREATE')` have **not yet been empirically verified** on `rafoyxeodoawqbdhfdgb`. Therefore, this design **does NOT assume** untrusted `CREATE` on `public` is absent without Stage 3 / Staging verification.

### 2.3 `pg_temp` Object-Shadowing Risk & Candidate `search_path` Comparison
- **Live `TEMP` exposure observed:** `Block 2B` confirmed `db_temp_observed = true` (`has_database_privilege(current_user, current_database(), 'TEMP') = true` via `PUBLIC` default on `postgres`), which means any `authenticated` caller can create temporary tables/functions in `pg_temp`.
- **PostgreSQL `pg_temp` search-path semantics:**
  - When `pg_temp` is **omitted** from `SET search_path` (both current `SET search_path = public` and `SET search_path = pg_catalog, public`), PostgreSQL **implicitly prepends `pg_temp` for relation resolution** ahead of the listed schemas (whereas `pg_catalog` precedes implicit `pg_temp` for functions/operators). If any unqualified table/view/function were ever referenced inside a `SECURITY DEFINER` body, a caller could shadow it in `pg_temp`.
  - When `pg_temp` is **explicitly placed last** (`SET search_path = pg_catalog, public, pg_temp`), PostgreSQL suppresses implicit `pg_temp` prepending and searches `pg_catalog` first, `public` second, and `pg_temp` strictly last.

| Configuration | `pg_catalog` Position | `pg_temp` Position | Evaluation Status |
|---|---|---|---|
| `SET search_path = public` *(Current `0002`)* | Implicit before `public` | Implicit first for relations | Legacy; relies on explicit `public.` qualification and implicit `pg_catalog` for `timezone`/`now`. |
| `SET search_path = pg_catalog, public` *(Draft Rev 1)* | Explicit first | Implicit first for relations *(not suppressed!)* | Incomplete `pg_temp` protection if any unqualified relation is ever added. |
| **`SET search_path = pg_catalog, public, pg_temp`** *(Candidate)* | Explicit first | **Explicit last** | Preferred PostgreSQL hardening pattern **subject to** verifying `has_schema_privilege('authenticated', 'public', 'CREATE') = false` and `has_schema_privilege('anon', 'public', 'CREATE') = false` in Staging/Stage 3. *(Optional companion hardening: qualify `pg_catalog.timezone('utc', pg_catalog.now())` if body revision is later authorized.)* |

**Disposition:** `SET search_path = pg_catalog, public, pg_temp` is recorded as a **candidate design option pending Stage 3 / Staging verification — NOT automatically approved for immediate application.**

---

## 3. Proposed Forward Migration Design *(DRAFT — NOT AUTHORIZED TO CREATE OR EXECUTE `0019`)*

When a future forward migration (`0019` or later Stage 4 security bundle, tested in Private Staging first per `OD-08`) is explicitly authorized, apply the ACL lockdown and (once Stage 3 verifies `public` `CREATE = false` for `anon`/`authenticated`) the candidate `search_path` hardening while **keeping `(target_user_id UUID, new_role public.app_role)` and `is_super_admin()` intact**:

```sql
-- DRAFT DESIGN ONLY — DO NOT CREATE AS 0019 OR EXECUTE WITHOUT SEPARATE AUTHORIZATION

REVOKE ALL ON FUNCTION public.assign_user_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, public.app_role) TO authenticated;

-- Candidate search_path hardening (apply ONLY after verifying authenticated/anon CREATE ON SCHEMA public = false):
ALTER FUNCTION public.assign_user_role(UUID, public.app_role)
  SET search_path = pg_catalog, public, pg_temp;
```

### Design Invariants Preserved
1. **Zero overload creation:** Uses exact `(UUID, public.app_role)` identity; `count(*) = 1` remains invariant.
2. **Defense in depth:** Combines PostgreSQL ACL denial (`PUBLIC` / `anon` / non-`authenticated` DB roles fail at `EXECUTE` check with `SQLSTATE 42501`) with the existing runtime RBAC check (`IF NOT public.is_super_admin()` failing for `student` and `admin` with `Forbidden: only super_admin may assign roles`).
3. **Zero RLS relaxation:** [`0006_row_level_security.sql`](../supabase/migrations/0006_row_level_security.sql#L57-L63) policies (`user_roles_select_own_or_admin`, `user_roles_super_admin_only`) stay untouched; direct `INSERT`/`UPDATE`/`DELETE` on `public.user_roles` remains restricted to `super_admin`.
4. **No collateral RLS helper breakage:** Does **not** alter `public.has_role()`, `public.is_admin()`, or `public.is_super_admin()` `PUBLIC EXECUTE` ACLs here, avoiding unintended impact on policies evaluated during `anon` requests.

---

## 4. Rollback vs. Production Recovery Strategy

| Context | Policy & Procedure | Restrictions |
|---|---|---|
| **A. Isolated Staging Rollback** *(Test Reset Only)* | Reverts `ALTER FUNCTION ... SET search_path = public;` and `GRANT EXECUTE ... TO PUBLIC;` solely inside an isolated Staging / Stage 3 test database to verify pre/post reproduction. Zero table or data impact. | Never run this reset script against production. |
| **B. Production Forward-Fix Recovery** *(Default Policy)* | Any defect after deployment in `assign_user_role` is corrected strictly via a reviewed, Staging-tested forward migration (never by re-opening `PUBLIC` or `anon` `EXECUTE`). | Zero data loss (`0` schema/table mutations). |
| **C. Production Emergency Recovery** | Restoring `PUBLIC` or `anon` `EXECUTE` in production is **strictly prohibited** unless a **separate explicit owner emergency authorization** and documented incident rationale are recorded, followed immediately by re-hardening and re-verification. | Requires separate owner sign-off; not covered by Stage 2 or Stage 4 normal rollout. |

---

## 5. Effective ACL & Schema-Privilege Verification Specification

After applying the candidate forward migration in Stage 3 local PostgreSQL / Private Staging (`OD-08`), execute both read-only verification queries:

```sql
-- 1. Verify untrusted roles lack CREATE on schema public (prerequisite for pg_catalog, public, pg_temp safety)
SELECT
  has_schema_privilege('anon', 'public', 'CREATE')          AS anon_public_create_must_be_false,
  has_schema_privilege('authenticated', 'public', 'CREATE') AS auth_public_create_must_be_false;

-- 2. Effective ACL & proconfig check via aclexplode + has_function_privilege
SELECT
  p.oid,
  n.nspname,
  p.proname,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  p.prosecdef,
  p.proconfig,
  has_function_privilege('anon', p.oid, 'EXECUTE')          AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute,
  EXISTS (
    SELECT 1
    FROM unnest(COALESCE(p.proacl, acldefault('f', p.proowner))) AS item
    JOIN LATERAL aclexplode(ARRAY[item]) AS acl ON true
    WHERE acl.grantee = 0
  ) AS public_grantee_present,
  array_agg(
    COALESCE(pg_get_userbyid(acl.grantee), acl.grantee::text) || ':' || acl.privilege_type
    ORDER BY acl.grantee
  ) AS explicit_acl_entries
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) AS acl
WHERE n.nspname = 'public'
  AND p.proname = 'assign_user_role'
GROUP BY p.oid, n.nspname, p.proname, p.prosecdef, p.proconfig;
```

**Expected Pass Criteria:**
- `anon_public_create_must_be_false = false` AND `auth_public_create_must_be_false = false`.
- Exactly **1 row** for `assign_user_role` (`identity_args = 'target_user_id uuid, new_role app_role'`).
- `prosecdef = true`, `proconfig = '{"search_path=pg_catalog, public, pg_temp"}'`.
- `anon_can_execute = false`, `public_grantee_present = false`, `authenticated_can_execute = true`.
- Re-running Stage 1 `Query J` as an isolated non-`authenticated` inspection role returns **`0` rows** for `FAIL_STOP_PRIVILEGED_ROLE_RPC_EXECUTABLE`.

---

## 6. Negative Test Matrix (`anon`, `student`, `admin`, Non-Member Role, Direct DML)

All negative tests execute inside Stage 3 disposable PostgreSQL transactions (`ROLLBACK` after assertion, never against production) AND via Staging PostgREST JWT HTTP requests:

| Test Case ID | Actor / Role & JWT Context | Call Attempted | Expected Denial Mechanism & Error | Post-Condition Invariant |
|---|---|---|---|---|
| **`NEG-01`** | `anon` (no `authenticated` membership; unauthenticated HTTP JWT / `SET LOCAL ROLE anon`) | `SELECT public.assign_user_role(<student_id>, 'admin'::public.app_role)` & PostgREST `POST /rest/v1/rpc/assign_user_role` | **PostgreSQL ACL gate** rejects prior to function body with **`SQLSTATE 42501`** (`permission denied for function assign_user_role`; HTTP `401`/`403`). | `public.user_roles` unchanged (`student` still holds only `'student'`). |
| **`NEG-02`** | Non-`authenticated` low-privilege `LOGIN` role (e.g., staging inspector analog with `NOINHERIT`, `0` memberships) | `SELECT public.assign_user_role(<student_id>, 'admin'::public.app_role)` | **PostgreSQL ACL gate** rejects with **`SQLSTATE 42501`** (`permission denied for function assign_user_role`). | `public.user_roles` unchanged. |
| **`NEG-03`** | Authenticated `student` (`SET LOCAL ROLE authenticated`, `request.jwt.claims` `sub = student_id`, `role = 'authenticated'`) | Self-promotion `assign_user_role(student_id, 'super_admin')` & cross-user `assign_user_role(other_id, 'admin')` | Enters `authenticated`-callable function, **body guard** rejects with **`SQLSTATE P0001`** (`Forbidden: only super_admin may assign roles`). | `public.user_roles` row count & role set unchanged for both users. |
| **`NEG-04`** | Authenticated `admin` (`user_roles.role = 'admin'`, NOT `'super_admin'`) | Self-promotion `assign_user_role(admin_id, 'super_admin')` & `assign_user_role(student_id, 'admin')` | Enters function, **body guard (`is_super_admin()`)** rejects with **`SQLSTATE P0001`** (`Forbidden: only super_admin may assign roles`). | `public.user_roles` unchanged; confirms ordinary `admin` cannot escalate to `super_admin` or assign roles. |
| **`NEG-05`** | Authenticated `student` & `admin` bypassing RPC via direct table DML | `INSERT INTO public.user_roles` / `UPDATE public.user_roles` | **RLS policy `user_roles_super_admin_only`** rejects with **`SQLSTATE 42501`** (`new row violates row-level security policy`) / `0` rows updated. | Confirms no direct table-write bypass exists around `assign_user_role`. |
| **`NEG-06`** *(Shadowing)* | Authenticated attacker creating `CREATE TEMP TABLE user_roles (...)` / `CREATE TEMP FUNCTION is_super_admin() ...` before RPC call | Invokes `assign_user_role(...)` after creating `pg_temp` shadows | `pg_catalog, public, pg_temp` + schema-qualified body ignores `pg_temp` shadows; `is_super_admin()` still rejects `student`/`admin` with **`SQLSTATE P0001`**. | Confirms `pg_temp` shadowing cannot bypass `is_super_admin()` or tamper with `public.user_roles`. |

---

## 7. Positive Test Case (`super_admin`)

| Test Case ID | Actor / Role & JWT Context | Action & Expected Behaviour | Verified Persistence, Isolation & Audit Invariants |
|---|---|---|---|
| **`POS-01`** | Authenticated `super_admin` (`SET LOCAL ROLE authenticated`, `sub = super_admin_id`, `public.user_roles.role = 'super_admin'`) + live Staging `AdminUsersPage` UI test | Calls `assign_user_role(target_student_id, 'admin'::public.app_role)` alongside pre-existing bystander users (`bystander_student_id`, `bystander_admin_id`), then tests idempotent conflict update (`ON CONFLICT (user_id, role) DO UPDATE`). | 1. **Target role updated:** `public.user_roles` contains `(user_id = target_student_id, role = 'admin')`.<br>2. **Authoritative `assigned_by` & timestamps:** `assigned_by = super_admin_id`, `assigned_at` matches UTC `now()` and refreshes on conflict update (`trg_user_roles_updated_at` refreshes `updated_at`).<br>3. **No collateral role changes:** `bystander_student_id`, `bystander_admin_id`, and `super_admin_id` rows in `public.user_roles` remain unchanged.<br>4. **Existing protections remain intact:** Following `POS-01`, `bystander_student_id`, `target_student_id` (now `'admin'`, not `'super_admin'`), and `anon` still fail `assign_user_role` and direct `user_roles` writes (`NEG-01`, `NEG-03`–`NEG-05`).<br>5. **Audit/history verification:** Verify `user_roles.assigned_by` and `assigned_at` directly. *(Design note verified from [`0002`](../supabase/migrations/0002_users_and_rbac.sql#L140-L160) & [`AdminUsersPage.tsx`](../src/pages/admin/AdminUsersPage.tsx#L32-L40): neither `assign_user_role()` nor `AdminUsersPage` currently writes to `public.admin_activity_logs` (`0005`); adding DB-level role-change audit logging to `admin_activity_logs` is tracked as an explicit optional Stage 2/4 enhancement alongside `V1-SEC-04` rather than assumed here.)* |

---

## 8. Staging Acceptance Criteria (`OD-08` Gate Before Any Production Change)

`S2-REM-01` remediation design is eligible for **Staging verification** (and later production proposal) only when **every** criterion below passes in **Private Staging**:

1. **Migration Cleanliness:** Staging applies `0001`–`0018` plus the approved forward migration (`0019+`) cleanly from empty DB and from a Staging copy of the `0018` baseline without errors or `rls_auto_enable()` conflicts.
2. **Schema & ACL Verification:** Section 5 checks confirm `anon_public_create_must_be_false = false`, `auth_public_create_must_be_false = false`, `PUBLIC (grantee=0)` absent on `assign_user_role`, `anon = false`, `authenticated = true`, single overload, `prosecdef = true`, and `proconfig = '{"search_path=pg_catalog, public, pg_temp"}'`.
3. **Stage 1 Gate 08 Re-Verification:** Running `Query J` with a Staging least-privilege inspector role produces **`0` rows** for `FAIL_STOP_PRIVILEGED_ROLE_RPC_EXECUTABLE`.
4. **Full Negative & Positive Proof (Real Roles + Real PostgREST JWT):** `NEG-01` through `NEG-06` fail as specified and `POS-01` verifies target role update, `assigned_by` identity, zero bystander modification, preserved `is_super_admin()` / RLS protections, and `user_roles` audit timestamps via both SQL/PostgREST and [`AdminUsersPage.tsx`](../src/pages/admin/AdminUsersPage.tsx).
5. **Existing Suite Integrity:** `npx tsc -b --noEmit`, `npm run lint`, production `vite build`, and Vitest suites remain green (`0` regressions).
