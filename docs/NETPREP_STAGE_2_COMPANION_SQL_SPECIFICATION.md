# NETPrep Stage 2 — Companion SQL Implementation Specification

**Document Revision:** Revision 13 *(Independent Review Remediation: Closes `R12-NEW-01` Explicit Non-Active / Non-Expired Fixture Preconditions (`0 in_progress`, `0 expired active`, `count < max_attempts`, new-attempt path only) Across `R10-MOCK-CLK-03` & `R11-MOCK-CLK-03..05` While Distinguishing `R10-MOCK-CLK-02` New-Attempt vs Expired-Attempt Outcomes and Preserving Unchanged `start_mock_attempt()` SQL against Revision 12 `SHA-256: B8AFF7DFD8C98D9694E3959997F61B9693F2B03C2B18B4DB29B294353EC5B5DA`)*  
**Document Status:** **`OFFLINE DESIGN SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`**  
**Target Baseline:** `HEAD = e210730f5f3d9516471bf2c8e13d83219f17d01c` | Migrations `0001`–`0018` intact (`18` `.sql` files) | Migration `0019` **ABSENT AND NOT AUTHORIZED**.  

**Preserved Frozen Authoritative Baselines (`Unmodified — Reference Checksums`):**
1. [`NETPREP_STAGE_2_S2_REM_01_DESIGN.md`](NETPREP_STAGE_2_S2_REM_01_DESIGN.md) — **Revision 2** (`SHA-256: 7A5F62C10FDAC40AC30E50176B7BCC6CB30FC78CCCAD1A2BB14EF793F9CBCBFE`)
2. [`NETPREP_STAGE_2_V1_SEC_01_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_01_DESIGN.md) — **Revision 16** (`SHA-256: C3283B2FA6CCCC3F39879CE43D03997E9E9BDDD7CDA421BE9B5E61AB623737D3`)
3. [`NETPREP_STAGE_2_V1_SEC_02_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_02_DESIGN.md) — **Revision 6** (`SHA-256: CE27F8C52B2C9F86C40E51998E008667BB08F44EAE33828F0C51D2923DA84DBC`)
4. [`NETPREP_STAGE_2_V1_SEC_03_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_03_DESIGN.md) — **Revision 13** (`SHA-256: 6D786F600E9C10C011F3BD23ACF2C64BA1E1CAC9C42D1F01A9530BC5E14ABFD8`)
5. [`NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`](NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md) — **Revision 2** (`SHA-256: 7A003C402DB25FF31524398AC8721EA0B2C0B2323AE5EB55A2A810F1673B010B`)
6. [`NETPREP_STAGE_2_CONSOLIDATED_TRACKER.md`](NETPREP_STAGE_2_CONSOLIDATED_TRACKER.md) — (`SHA-256: B82C931C6D7937BDA6DAD7B1DD333D8DC9175F1F2FEA168A45B0653F395F6A85`)

> [!CAUTION]
> **STRICT GOVERNANCE & ZERO-EXECUTION BOUNDARY:**
> - **Offline Specification Only:** All DDL, triggers, RLS policies, privilege revocations, RPCs, and Edge Function contracts in this document are **`PROPOSED SPECIFICATIONS`** expanding `SPECIFICATION_INCOMPLETE` items cleanly without modifying any frozen design baseline.
> - **Prohibited Actions:** Nothing in this file creates `0019+`, modifies `0001`–`0018`, modifies `src/`, opens any database connection, executes SQL, commits/pushes to Git, or authorizes Stage 3, Staging, or Production changes.
> - **Active Companion Locks:** `OD-S1-T1` (`owner_sql_t1_review.sql` Rev 8 = `FROZEN`, `NOT AUTHORIZED`), `Gate 08 = FAIL_STOP`, `Stage 2 Design Freeze = BLOCKED`, `Stage 3 = BLOCKED`.

---

## 0. Independent Review Disposition (`Revision 12` -> `Revision 13`) & Open Proposals

| Review Finding ID | Severity / Scope | Revision 13 Remediation Applied (Offline Documentation Only) | Primary Spec Location |
|---|---|---|---|
| `R12-NEW-01` | **MEDIUM — Missing Non-Active Fixture Preconditions in Clock-Boundary Tests** | Preserved `start_mock_attempt()` SQL implementation untouched (with all `R8-NEW-01..03`, `R9-NEW-01`, `R10-NEW-01`, and outer-transaction commit wording intact). Explicitly specified for **all four** new-attempt clock-boundary tests (`R10-MOCK-CLK-03`, `R11-MOCK-CLK-03`, `R11-MOCK-CLK-04`, `R11-MOCK-CLK-05`): **(1)** zero existing `in_progress` attempts for `(user_id, mock_test_id)`, **(2)** zero expired active attempts entering the auto-submit-and-return branch, **(3)** existing attempt count strictly `< max_attempts`, and **(4)** focus strictly on the new-attempt creation path (never resume/expiry). Preserved `R10-MOCK-CLK-01` (expired active attempt test) and distinguished `R10-MOCK-CLK-02` subcase (a) new-attempt `42501` rejection from subcase (b) expired-attempt auto-submit return. | Step `5` (`R10-MOCK-CLK-01..03`, `R11-MOCK-CLK-03..05`) |

### Preserved Revision 11 -> Revision 12 Disposition (Retained Intact)

| Review Finding ID | Severity / Scope | Revision 12 Remediation Applied (Offline Documentation Only) | Primary Spec Location |
|---|---|---|---|
| `R11-NEW-01` | **MEDIUM — Acceptance Test Control-Flow Alignment (`R11-MOCK-CLK-04`)** | Preserved Revision 11 `start_mock_attempt()` SQL implementation byte-for-byte. Separated direct before-open rejection (`42501` at initial schedule check before Tier 2/Class 3 locks); placed the request-starts-before-`available_from`-and-opens-during-lock-wait scenario cleanly in `R10-MOCK-CLK-03` (advisory-lock wait prior to initial schedule check); and bounded `R11-MOCK-CLK-04` strictly to when `available_from` has **already passed** at initial schedule check, verifying that a subsequent Tier 2/Class 3 lock wait refreshes `v_now := pg_catalog.clock_timestamp()` to determine the authoritative `started_at` and `expires_at`. Preserved `R11-MOCK-CLK-03` and all prior Revision 9/10/11 fixes intact. | Step `5` (`R10-MOCK-CLK-01..03`, `R11-MOCK-CLK-03..05`) |

### Preserved Revision 10 -> Revision 11 Disposition (Retained Intact)

| Review Finding ID | Severity / Scope | Revision 11 Remediation Applied (Offline Specification Only) | Primary Spec Location |
|---|---|---|---|
| `R10-NEW-01` | **HIGH — Later Blocking Lock Wait (`Tier 2 / Class 3`) Can Stale Schedule Check & New Attempt Timestamps** | Preserved Revision 10 advisory-lock (`pg_advisory_xact_lock`) and post-`FOR SHARE`/`FOR UPDATE` `clock_timestamp()` captures in `start_mock_attempt()`. After all blocking Tier 2 (`mock_test_sections`, `mock_test_questions`) and Class 3 (`questions`, `question_options`, `question_answer_keys`) `FOR SHARE` locks are acquired and validated, refreshes `v_now := pg_catalog.clock_timestamp();`, immediately revalidates `available_from` / `available_until` (`42501` before any `test_attempts` or snapshot insert), and calculates `v_expires`, `started_at`, and `expires_at` from that final authoritative post-lock timestamp. Preserves earlier expired-attempt auto-submit return path intact (never inserts/raises after finalizing an expired attempt). Clarified PL/pgSQL transaction semantics (RPC returns successfully and outer PostgREST/database transaction commits). Added `R11-MOCK-CLK-03..04` acceptance tests covering Tier 2/Class 3 lock wait crossing `available_until` and `available_from` boundary verification. | Step `4A.2B` (`start_mock_attempt`), Step `5` (`R11-MOCK-CLK-03..04`) |

### Preserved Revision 9 -> Revision 10 Disposition (Retained Intact)

| Review Finding ID | Severity / Scope | Revision 10 Remediation Applied (Offline Specification Only) | Primary Spec Location |
|---|---|---|---|
| `R9-NEW-01` | **HIGH — Stale `now()` After Advisory-Lock Wait in `start_mock_attempt()`** | Removed pre-lock `v_now TIMESTAMPTZ := pg_catalog.now();` initialization in `start_mock_attempt()`. Captures `v_now := pg_catalog.clock_timestamp();` immediately after acquiring the per-`(user_id, mock_test_id)` `pg_advisory_xact_lock`, and refreshes `v_now := pg_catalog.clock_timestamp();` again immediately after `mock_tests FOR SHARE` and `test_attempts FOR UPDATE` so every expiry (`v_now >= v_active.expires_at`), schedule-window (`available_from` / `available_until`), and new-attempt `started_at` / `expires_at` calculation uses authoritative post-lock wall-clock time instead of transaction-start `now()`. Added `R10-MOCK-CLK-01..02` lock-wait expiry and scheduled-window cutoff acceptance tests. | Step `4A.2B` (`start_mock_attempt`), Step `5` (`R10-MOCK-CLK-01..02`) |

### Preserved Revision 8 -> Revision 9 Disposition (Retained Intact)

| Review Finding ID | Severity / Scope | Revision 9 Remediation Applied (Offline Specification Only) | Primary Spec Location |
|---|---|---|---|
| `R8-NEW-01` (`R7-NEW-01` Remainder) | **HIGH — Transaction Rollback Hazard in `start_mock_attempt()`** | Removed the same-transaction `submit_mock_attempt()` + `RAISE EXCEPTION 42501` pattern where an exception rolled back auto-submit of expired `'in_progress'` attempts. Whenever `start_mock_attempt()` detects an expired `'in_progress'` attempt, it executes `submit_mock_attempt(v_active.id, TRUE)`, re-reads `v_active`, computes limit/window eligibility, persists `student_rpc_idempotency` `'completed'`, and **returns cleanly so the outer database transaction commits** a deterministic JSON outcome (`started: false, resumed: false, expired_attempt_auto_submitted: true, attempt_limit_reached, window_closed, can_start_new_attempt, code, auto_submitted_attempt`). Same-key retries replay the receipt; any subsequent call with a new `p_idempotency_key` observes zero `in_progress` rows and cleanly enforces `42501` (`max_attempts` / closed window) or starts attempt `N+1` without rollback hazard. Also unified `started` / `expired_attempt_auto_submitted` response keys and removed the redundant `IF p_idempotency_key IS NOT NULL` check after fresh insert. | Step `4A.2B` (`start_mock_attempt`), Step `5` (`R8-MOCK-CON-01..05`) |
| `R8-NEW-02` | **HIGH — Migration Preflight Fail-Stop Verification** | Added a mandatory fail-stop preflight `DO` block + read-only diagnostic queries immediately before creating `uq_test_attempts_active_per_user_mock` and `uq_test_attempts_user_mock_attempt_num` in Step `4A.2B` to detect any legacy duplicate `in_progress` `(user_id, mock_test_id)` groups or duplicate `(user_id, mock_test_id, attempt_number)` groups. Explicitly prohibits automatic deletion, merging, renumbering, or rewriting of historical attempts and requires audited, owner-reviewed manual remediation before Migration `0019+` proceeds. | Step `4A.2B` (Pre-Index Preflight Gate), Step `5` (`R8-MOCK-CON-05`) |
| `R8-NEW-03` (`R7-NEW-03` Test Hardening) | **MEDIUM — Acceptance Coverage Gap** | Extended `R8-SEQ-STR-01` in Step `5` to explicitly verify **top-level JSON `null` (`{"sequence": null}`)** alongside element `["A", null]`, numbers, booleans, empty arrays `[]`, and non-arrays (`_assert_question_bundle_valid()` already enforces `jsonb_typeof(v_structured -> 'sequence') <> 'array' -> NP400`). | Step `5` (`R8-SEQ-STR-01`) |

### Preserved Revision 7 -> Revision 8 Disposition (Retained Intact) & Open Proposals

### 0.0 Comprehensive Disposition Table (`PASS` / `PARTIAL` / `OPEN`)

| Review ID | Severity | Defect Addressed | Revision 8 Resolution & Location | Current Disposition | Preserved Traceability |
|---|---|---|---|---|---|
| **`R7-NEW-01`** | **HIGH** | `start_mock_attempt()` acquired `mock_tests FOR SHARE` without per-`(user_id, mock_test_id)` serialization before checking active attempts / `max_attempts`, and left `p_idempotency_key DEFAULT NULL`. | Made `p_idempotency_key UUID` **mandatory (NOT nullable, rejects `NULL` with `NP400`)**; acquires `pg_advisory_xact_lock('start_mock:' || user_id || ':' || mock_test_id)` **BEFORE** `student_rpc_idempotency` claim, `mock_tests FOR SHARE`, active-attempt check, and `max_attempts` count check; preserves DB uniqueness barrier `uq_test_attempts_active_per_user_mock` (`WHERE status = 'in_progress'`) + adds `uq_test_attempts_user_mock_attempt_num (user_id, mock_test_id, attempt_number)` (`Step 4A.2B`). | **PASS (SQL Design)**; Stage 3 tests `R8-MOCK-CON-01..04` pending | `0016:88-90`, `0017:505-650`, `V1-SEC-03` R13 |
| **`R7-NEW-02`** | **MEDIUM** | `admin_save_question_bundle()` ignored explicit JSON `null` (`IS DISTINCT FROM 'null'::jsonb`) while `R7E-JSON-LBL-01` expected JSON `null` to fail `NP400`. | Defined uniform contract: **omitted key (`NOT (obj ? key)`) = omitted optional field**, whereas **explicit JSON `null` (`obj ? key` with `jsonb_typeof <> 'array'`) AND array-element `null` BOTH reject `NP400`** across `correct_option_labels`, `question.match_right_labels`, and `answer_key.right_labels`; aligned `R7E-JSON-LBL-01` + `R8-JSON-NULL-01..03` (`Step 2.3B`, `Step 5`). | **PASS (SQL & Test Alignment)**; pending Stage 3 | `Step 2.3B`, `Step 5` |
| **`R7-NEW-03`** | **MEDIUM** | `sequence_ordering` inside `_assert_question_bundle_valid()` still used coercive `jsonb_array_elements_text()`. | Replaced with explicit `jsonb_array_elements()` + `jsonb_typeof(el) = 'string'` non-empty check on `structured_answer.sequence` (rejecting non-array, empty array, JSON `null`, numbers, booleans, and objects with `NP400`) (`Step 2.3B`, `R8-SEQ-STR-01..02`). | **PASS (SQL Design)**; pending Stage 3 | `0004`, `0014`, `V1-SEC-01`/`02` |
| **`R6-CRIT-01`** *(Rev 6)* | **CRITICAL** | Cross-writer duplicate serialization (`uq_questions_active_normalized_identity` + `_acquire_question_identity_lock`) | Preserved across `_run_question_batch_import()`, `admin_save_question_bundle()`, & `admin_set_question_status()` (`Step 2.2`, `Step 2.3B`, `Step 2.3C`). | **PASS (SQL Design)** | `V1-SEC-02` R6 |
| **`R6-CRIT-02`** *(Rev 6)* | **CRITICAL** | Complete atomic Practice/Mock snapshot capture + fail-closed presentation RPCs | Preserved `create_practice_session()`, fail-closed `get_practice_session_presentation()` / `get_mock_attempt_presentation()`, and `start_mock_attempt()` (hardened by `R7-NEW-01`) (`Step 3.3D`, `Step 4A.2B`). | **PASS (SQL Design)** | `0013`, `0017`, `V1-SEC-01`/`03` |
| **`R6-MED-02`, `R5-*`, `R4-CRITICAL-01`** | **CRIT / MED** | Aligned test enums, acyclic PYQ snapshot DAG, importer precheck duplicate receipts, server duplicate counter, `26`-col non-secret `match_right_labels`, zero mutable fallbacks | Preserved complete in SQL bodies & Step 5 matrix (`Step 2`–`Step 5`). | **PASS (SQL Design / Test Spec)** | `0010`–`0017` |
| **`CRITICAL-01/03`, `HIGH-02/05/06`** | **CRIT / HIGH** | Trigger `TG_TABLE_NAME` fix, caller review contracts, explicit revokes, bundle concurrency, 1:1 parity | Preserved complete (`Step 2`–`Step 5`). | **PASS (SQL Design / Test Spec)** | `V1-SEC-01`/`02`/`03` |
| **`CRITICAL-02`** (`+ HIGH-04`) & **`R2-*`** | **PARTIAL / OPEN** | Worker identity (`PROP-OWN-01` / `PROP-WRK-01`), fail-closed `is_account_active()` GoTrue reconciliation, `FOR SHARE` runtime serialization, live `storage.objects` OR-policy/`createSignedUrl` `403` (`PROP-STG-01`) | Preserved honestly partial/open pending Owner Decisions & Staging/Stage 3 empirical verification. | **PARTIAL / OPEN — STAGE 3 / STAGING REQUIRED** | `V1-SEC-03` R13 |

### 0.1 Verified Schema & Constraint Evidence (`0001`–`0018` + `Q-B03` / `Q-B05`)
Every legacy table, constraint, policy, and column verified in `supabase/migrations/0001`–`0018` and Stage 1 `stage1_part2_qb03_qb05_qb06_extract.txt` remains preserved verbatim as the factual baseline.

### 0.2 Open Owner & Staging Decisions (`PROPOSAL / OWNER DECISION PENDING` — Unchanged Locks)

| Proposal ID | Unresolved Gate | Candidate Options / Required Verification | Placeholder / Gate |
|---|---|---|---|
| **`PROP-OWN-01`** | Owner of `SECURITY DEFINER` RPCs & protected tables | **Candidate A (`postgres`)** vs **Candidate B (dedicated `NOLOGIN` owner)** | `-- <PENDING_PROP_OWN_01>` |
| **`PROP-SP-01`** | Fixed `SET search_path` on `SECURITY DEFINER` functions | **Option A (`pg_catalog, pg_temp`)** vs **Option B (`pg_catalog, public, pg_temp`)** | `-- <PENDING_PROP_SP_01>` |
| **`PROP-LIM-01`** | `admin_list_questions_with_keys(...)` `p_limit` cap (`CR-03`) | **Option 1 (`1..200` + UI pagination)** vs **Option 2 (`1..500`)** | `<PENDING_PROP_LIM_01_MAX_LIMIT>` |
| **`PROP-RET-01`** | Permanent user deletion (`OD-RET-01`) vs user-root FKs (`CR-13`) | **Policy A (Pseudonymized Academic Retention)** vs **Policy B (Audited Pre-Profile Full Purge, incl. retention-only `account_auth_sync_locks` cleanup)** | Common `[5A]` vs Policy A/B `[5B]` |
| **`PROP-WRK-01`** | Trusted auth-worker DB/GUC verification (`CRITICAL-02`) | Empirically verify Supabase Edge `service_role` GUC behavior (`request.jwt.claim.role`) vs dedicated backend worker role `pg_catalog.session_user` in Stage 3 / Staging. | `<PENDING_PROP_WRK_01>` |
| **`PROP-STG-01`** | Live Staging Gates (`R2-14`, `CR-10`, `SEC03-F14`) | Live `storage.objects` OR-policy/ACL/bucket audit (`CRIT-03`), `createSignedUrl` `403`, GoTrue `ban_duration='876000h'`, external `service_role` writers, initial `'unverified'` reconciliation. | Mandatory Staging precondition |

---

## Step 1A — `S2-REM-01` (`public.assign_user_role()`)

```sql
-- ============================================================================
-- STEP 1A: S2-REM-01 — assign_user_role() Hardening
-- ============================================================================
DO $$
DECLARE v_cnt INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'assign_user_role';
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'STOP: Expected 1 assign_user_role overload; found %', v_cnt; END IF;
END $$;

REVOKE ALL ON FUNCTION public.assign_user_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_user_role(
  target_user_id UUID,
  new_role public.app_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: active super_admin privileges required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.profiles p WHERE p.id = target_user_id FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Target profile % does not exist', target_user_id USING ERRCODE = 'NP400'; END IF;

  INSERT INTO public.user_roles (user_id, role, assigned_by)
  VALUES (target_user_id, new_role, v_actor_id)
  ON CONFLICT (user_id, role) DO UPDATE
    SET assigned_by = EXCLUDED.assigned_by,
        assigned_at = pg_catalog.now();
END;
$$;
-- ALTER FUNCTION public.assign_user_role(UUID, public.app_role) OWNER TO <PENDING_PROP_OWN_01>;
```

---

## Step 1B — Early Profile Lockdown, Fail-Closed `is_account_active()`, Invoking-Context Worker Proof & Initial Reconciler (`CRITICAL-02`, `HIGH-04`)

```sql
-- ============================================================================
-- STEP 1B: Profile Column Lockdown, Fail-Closed is_account_active(),
--          Invoking-Context Worker Proof (CRITICAL-02) & Reconciler (HIGH-04)
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS desired_account_state TEXT NOT NULL DEFAULT 'active'
    CONSTRAINT chk_profiles_desired_account_state CHECK (desired_account_state IN ('active', 'suspended')),
  ADD COLUMN IF NOT EXISTS effective_account_state TEXT NOT NULL DEFAULT 'active'
    CONSTRAINT chk_profiles_effective_account_state CHECK (effective_account_state IN ('active', 'suspended')),
  ADD COLUMN IF NOT EXISTS auth_sync_status TEXT NOT NULL DEFAULT 'unverified'
    CONSTRAINT chk_profiles_auth_sync_status CHECK (
      auth_sync_status IN ('unverified', 'synced', 'pending_sync', 'reconciling', 'failed_dlq')
    ),
  ADD COLUMN IF NOT EXISTS auth_sync_version BIGINT NOT NULL DEFAULT 1
    CONSTRAINT chk_profiles_auth_sync_version CHECK (auth_sync_version >= 1);

-- CR-01 Pre-Constraint Backfill
UPDATE public.profiles
SET desired_account_state = CASE WHEN is_active THEN 'active' ELSE 'suspended' END,
    effective_account_state = CASE WHEN is_active THEN 'active' ELSE 'suspended' END
WHERE desired_account_state IS DISTINCT FROM CASE WHEN is_active THEN 'active' ELSE 'suspended' END
   OR effective_account_state IS DISTINCT FROM CASE WHEN is_active THEN 'active' ELSE 'suspended' END;

DO $$
DECLARE v_bad INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_bad FROM public.profiles
  WHERE NOT ((is_active = TRUE AND effective_account_state = 'active') OR (is_active = FALSE AND effective_account_state = 'suspended'));
  IF v_bad <> 0 THEN RAISE EXCEPTION 'STOP (CR-01): Found % inconsistent profiles prior to constraint', v_bad; END IF;
END $$;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS chk_profiles_active_state_sync;
ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profiles_active_state_sync CHECK (
    (is_active = TRUE AND effective_account_state = 'active')
    OR (is_active = FALSE AND effective_account_state = 'suspended')
  );

-- New GoTrue signups initialize 'synced' cleanly with auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_full_name TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'aspirant'), '@', 1));
  v_target_cycle TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'target_cycle'), ''), 'UGC NET / JRF 2027');
  v_paper2_subject TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'paper2_subject'), ''), 'Configurable Paper 2 Subject');
BEGIN
  INSERT INTO public.profiles (
    id, full_name, email, target_cycle, paper2_subject_name,
    is_active, desired_account_state, effective_account_state, auth_sync_status, auth_sync_version
  )
  VALUES (NEW.id, v_full_name, COALESCE(NEW.email, ''), v_target_cycle, v_paper2_subject, TRUE, 'active', 'active', 'synced', 1)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student'::public.app_role) ON CONFLICT (user_id, role) DO NOTHING;
  INSERT INTO public.user_preferences (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Explicit column-level & table-level revocations on profiles / user_roles
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.profiles FROM authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url, target_cycle, paper2_subject_name, paper2_subject_id)
  ON TABLE public.profiles TO authenticated;

REVOKE ALL ON TABLE public.user_roles FROM PUBLIC, anon;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.user_roles FROM authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;

CREATE TABLE IF NOT EXISTS public.profile_maintenance_auth_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),
  target_profile_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  actor_kind TEXT NOT NULL CHECK (actor_kind IN ('super_admin_rpc', 'system_auth_worker')),
  authorized_operation TEXT NOT NULL CHECK (
    authorized_operation IN (
      'suspend_account', 'reactivation_request',
      'worker_ban_confirm', 'worker_reactivation_confirm', 'worker_initial_reconcile'
    )
  ),
  actor_id UUID NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  outbox_id UUID NULL,
  worker_claim_token UUID NULL,
  worker_fencing_epoch BIGINT NULL,
  expected_auth_sync_version BIGINT NOT NULL CHECK (expected_auth_sync_version >= 1),
  allowed_columns TEXT[] NOT NULL CHECK (cardinality(allowed_columns) >= 1),
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  consumed_at TIMESTAMPTZ NULL,
  CONSTRAINT chk_profile_maint_auth_actor_scope CHECK (
    (actor_kind = 'super_admin_rpc' AND actor_id IS NOT NULL AND outbox_id IS NULL AND worker_claim_token IS NULL
       AND worker_fencing_epoch IS NULL AND authorized_operation IN ('suspend_account', 'reactivation_request'))
    OR
    (actor_kind = 'system_auth_worker' AND actor_id IS NULL AND (
      (authorized_operation IN ('worker_ban_confirm', 'worker_reactivation_confirm')
         AND outbox_id IS NOT NULL AND worker_claim_token IS NOT NULL AND worker_fencing_epoch IS NOT NULL)
      OR (authorized_operation = 'worker_initial_reconcile' AND worker_claim_token IS NOT NULL)
    ))
  ),
  CONSTRAINT chk_profile_maint_auth_consumed CHECK (
    (consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_profile_maint_auth_lookup
  ON public.profile_maintenance_auth_log (target_profile_id, xact_id, expected_auth_sync_version, consumed);

ALTER TABLE public.profile_maintenance_auth_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profile_maintenance_auth_log FROM PUBLIC, anon, authenticated;

-- Helper: Trusted Invoking Worker Verification (NEVER inspects current_user inside SECURITY DEFINER!)
CREATE OR REPLACE FUNCTION public._is_trusted_auth_worker_context()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER -- Runs as caller / preserves invoking context cleanly!
AS $$
  SELECT (
    auth.uid() IS NULL
    AND COALESCE(pg_catalog.current_setting('request.jwt.claim.role', true), '') NOT IN ('anon', 'authenticated')
    AND (
      -- Path A: Supabase Edge Function invoking with verified service_role JWT
      (
        pg_catalog.current_setting('request.jwt.claim.role', true) = 'service_role'
        AND COALESCE(pg_catalog.current_setting('role', true), 'service_role') = 'service_role'
      )
      -- Path B: Dedicated server-side backend session role (<PENDING_PROP_WRK_01> verified in Staging)
      OR pg_catalog.session_user IN ('<PENDING_PROP_WRK_01>')
    )
  );
$$;

REVOKE ALL ON FUNCTION public._is_trusted_auth_worker_context() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._is_trusted_auth_worker_context() TO service_role;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
DROP TRIGGER IF EXISTS trg_01_guard_profile_protected_columns ON public.profiles;
DROP TRIGGER IF EXISTS trg_02_profiles_updated_at ON public.profiles;

CREATE OR REPLACE FUNCTION public.guard_profile_protected_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_protected_changed BOOLEAN := FALSE;
  v_changed_cols TEXT[] := ARRAY[]::TEXT[];
  v_log RECORD;
  v_updated_id UUID;
  v_lock_valid BOOLEAN := FALSE;
  v_outbox_valid BOOLEAN := FALSE;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Forbidden: profile identity columns (id, email, created_at) immutable' USING ERRCODE = '42501';
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'is_active'); END IF;
  IF NEW.desired_account_state IS DISTINCT FROM OLD.desired_account_state THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'desired_account_state'); END IF;
  IF NEW.effective_account_state IS DISTINCT FROM OLD.effective_account_state THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'effective_account_state'); END IF;
  IF NEW.auth_sync_status IS DISTINCT FROM OLD.auth_sync_status THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'auth_sync_status'); END IF;
  IF NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'auth_sync_version'); END IF;

  IF NOT v_protected_changed THEN RETURN NEW; END IF;

  SELECT l.* INTO v_log FROM public.profile_maintenance_auth_log l
  WHERE l.xact_id = pg_catalog.pg_current_xact_id()
    AND l.target_profile_id = OLD.id
    AND l.expected_auth_sync_version = OLD.auth_sync_version
    AND l.consumed = FALSE
  ORDER BY l.created_at ASC, l.id ASC LIMIT 1 FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Forbidden (CR-02): missing/version-mismatched single-use profile maintenance authorization' USING ERRCODE = '42501';
  END IF;

  IF NOT (v_changed_cols <@ v_log.allowed_columns) THEN
    RAISE EXCEPTION 'Forbidden (CR-02): changed columns % exceed authorized %', v_changed_cols, v_log.allowed_columns USING ERRCODE = '42501';
  END IF;

  IF v_log.actor_kind = 'super_admin_rpc' THEN
    IF v_log.actor_id IS DISTINCT FROM auth.uid() OR NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden (CR-02): super_admin_rpc actor mismatch' USING ERRCODE = '42501';
    END IF;
    IF v_log.authorized_operation = 'suspend_account' THEN
      IF NEW.is_active IS DISTINCT FROM FALSE OR NEW.desired_account_state IS DISTINCT FROM 'suspended'
         OR NEW.effective_account_state IS DISTINCT FROM 'suspended' OR NEW.auth_sync_status IS DISTINCT FROM 'pending_sync'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid state transition for suspend_account' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'reactivation_request' THEN
      IF NEW.is_active IS DISTINCT FROM OLD.is_active OR NEW.effective_account_state IS DISTINCT FROM OLD.effective_account_state
         OR NEW.desired_account_state IS DISTINCT FROM 'active' OR NEW.auth_sync_status IS DISTINCT FROM 'pending_sync'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid state transition for reactivation_request' USING ERRCODE = '42501';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unauthorized super_admin_rpc operation %', v_log.authorized_operation USING ERRCODE = '42501';
    END IF;

  ELSIF v_log.actor_kind = 'system_auth_worker' THEN
    -- CRITICAL-02 Fix: Evaluate SECURITY INVOKER context proof (zero current_user owner spoofing!)
    IF NOT public._is_trusted_auth_worker_context() THEN
      RAISE EXCEPTION 'Forbidden (CRITICAL-02): untrusted caller context for system_auth_worker' USING ERRCODE = '42501';
    END IF;

    IF v_log.authorized_operation IN ('worker_ban_confirm', 'worker_reactivation_confirm') THEN
      SELECT EXISTS (
        SELECT 1 FROM public.account_auth_sync_locks lk
        WHERE lk.target_user_id = OLD.id AND lk.lock_owner_token = v_log.worker_claim_token
          AND lk.lock_fencing_epoch = v_log.worker_fencing_epoch AND lk.lease_expires_at > pg_catalog.now()
      ) INTO v_lock_valid;
      SELECT EXISTS (
        SELECT 1 FROM public.account_auth_outbox ob
        WHERE ob.id = v_log.outbox_id AND ob.target_user_id = OLD.id
          AND ob.auth_sync_version = OLD.auth_sync_version AND ob.status = 'processing'
          AND ob.action = CASE WHEN v_log.authorized_operation = 'worker_ban_confirm' THEN 'ban' ELSE 'unban' END
      ) INTO v_outbox_valid;
      IF NOT v_lock_valid OR NOT v_outbox_valid THEN
        RAISE EXCEPTION 'Forbidden (CRITICAL-02): missing live lease/processing outbox backing' USING ERRCODE = '42501';
      END IF;
    END IF;

    IF v_log.authorized_operation = 'worker_ban_confirm' THEN
      IF NEW.is_active IS DISTINCT FROM FALSE OR NEW.effective_account_state IS DISTINCT FROM 'suspended'
         OR OLD.desired_account_state IS DISTINCT FROM 'suspended' OR NEW.desired_account_state IS DISTINCT FROM 'suspended'
         OR NEW.auth_sync_status IS DISTINCT FROM 'synced' OR NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN
        RAISE EXCEPTION 'Invalid worker_ban_confirm transition' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'worker_reactivation_confirm' THEN
      IF OLD.desired_account_state IS DISTINCT FROM 'active' OR NEW.desired_account_state IS DISTINCT FROM 'active'
         OR NEW.is_active IS DISTINCT FROM TRUE OR NEW.effective_account_state IS DISTINCT FROM 'active'
         OR NEW.auth_sync_status IS DISTINCT FROM 'synced' OR NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN
        RAISE EXCEPTION 'Invalid worker_reactivation_confirm transition' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'worker_initial_reconcile' THEN
      IF OLD.auth_sync_status IS DISTINCT FROM 'unverified' OR NEW.auth_sync_status IS DISTINCT FROM 'synced'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid worker_initial_reconcile transition' USING ERRCODE = '42501';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unauthorized worker operation %', v_log.authorized_operation USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE public.profile_maintenance_auth_log SET consumed = TRUE, consumed_at = pg_catalog.now()
  WHERE id = v_log.id AND consumed = FALSE RETURNING id INTO v_updated_id;
  IF v_updated_id IS NULL THEN RAISE EXCEPTION 'Failed to consume profile maintenance token' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_01_guard_profile_protected_columns BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_protected_columns();
CREATE TRIGGER trg_02_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- #6. HIGH-04 Complete Trusted Initial-Reconciliation Server-Only RPC
CREATE OR REPLACE FUNCTION public.system_reconcile_initial_profile_sync(
  p_target_user_id UUID,
  p_reconcile_batch_token UUID,
  p_gotrue_is_banned BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_prof RECORD;
  v_target_active BOOLEAN;
  v_target_state TEXT;
  v_allowed TEXT[] := ARRAY['auth_sync_status', 'auth_sync_version', 'is_active', 'desired_account_state', 'effective_account_state'];
  v_unconsumed INTEGER := 0;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN
    RAISE EXCEPTION 'Forbidden (HIGH-04): trusted worker context required for initial reconciliation' USING ERRCODE = '42501';
  END IF;
  IF p_target_user_id IS NULL OR p_reconcile_batch_token IS NULL OR p_gotrue_is_banned IS NULL THEN
    RAISE EXCEPTION 'Invalid reconciliation arguments' USING ERRCODE = 'NP400';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile % not found', p_target_user_id USING ERRCODE = 'NP400'; END IF;
  IF v_prof.auth_sync_status IS DISTINCT FROM 'unverified' THEN
    RAISE EXCEPTION 'Profile % already reconciled (status=%)', p_target_user_id, v_prof.auth_sync_status USING ERRCODE = 'NP409';
  END IF;

  -- Preserve stricter suspension if EITHER PG is_active=FALSE OR GoTrue banned=TRUE!
  v_target_active := (v_prof.is_active = TRUE AND NOT p_gotrue_is_banned);
  v_target_state := CASE WHEN v_target_active THEN 'active' ELSE 'suspended' END;

  INSERT INTO public.profile_maintenance_auth_log (
    target_profile_id, actor_kind, authorized_operation, actor_id,
    worker_claim_token, expected_auth_sync_version, allowed_columns
  )
  VALUES (
    v_prof.id, 'system_auth_worker', 'worker_initial_reconcile', NULL,
    p_reconcile_batch_token, v_prof.auth_sync_version, v_allowed
  );

  UPDATE public.profiles
  SET is_active = v_target_active,
      desired_account_state = v_target_state,
      effective_account_state = v_target_state,
      auth_sync_status = 'synced',
      auth_sync_version = v_prof.auth_sync_version + 1
  WHERE id = v_prof.id;

  SELECT COUNT(*) INTO v_unconsumed
  FROM public.profile_maintenance_auth_log
  WHERE xact_id = pg_catalog.pg_current_xact_id() AND target_profile_id = v_prof.id AND consumed = FALSE;
  IF v_unconsumed <> 0 THEN
    RAISE EXCEPTION 'Reconciliation audit token consumption mismatch' USING ERRCODE = '42501';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'target_user_id', v_prof.id, 'effective_account_state', v_target_state,
    'auth_sync_status', 'synced', 'auth_sync_version', v_prof.auth_sync_version + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.system_reconcile_initial_profile_sync(UUID, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_reconcile_initial_profile_sync(UUID, UUID, BOOLEAN) TO service_role;

-- Fail-Closed Active Helper & 0002 Helper Wiring
CREATE OR REPLACE FUNCTION public.is_account_active()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    ELSE COALESCE((
      SELECT (p.is_active = TRUE AND p.effective_account_state = 'active'
              AND p.desired_account_state = 'active' AND p.auth_sync_status = 'synced')
      FROM public.profiles p WHERE p.id = auth.uid()
    ), FALSE)
  END;
$$;
REVOKE ALL ON FUNCTION public.is_account_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_account_active() TO authenticated;

DROP POLICY IF EXISTS "profiles_admin_manage" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "user_roles_super_admin_only" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;

CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_select_admin" ON public.profiles FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id AND public.is_account_active())
  WITH CHECK (auth.uid() = id AND public.is_account_active());
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles FOR SELECT TO authenticated
  USING ((auth.uid() = user_id AND public.is_account_active()) OR public.is_admin());

CREATE OR REPLACE FUNCTION public.has_role(target_role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN FALSE ELSE (
    public.is_account_active() AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = target_role)
  ) END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN FALSE ELSE (
    public.is_account_active() AND EXISTS (
      SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('super_admin'::public.app_role, 'admin'::public.app_role)
    )
  ) END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$ SELECT public.has_role('super_admin'::public.app_role); $$;
```

---

## Step 2 — `V1-SEC-02` (Explicit Column Revokes, Full 1-to-1 Bijection Match Validation & Bounded Importers)

*(Closes **`HIGH-01`**, **`HIGH-02`**, **`HIGH-03`**, **`HIGH-05`** alongside preserved `CR-03`–`CR-05`, `R2-HIGH-05`–`06`.)*

```sql
-- ============================================================================
-- STEP 2: V1-SEC-02 — Explicit Column Revokes (HIGH-02), Bijection Check (HIGH-01)
--         & Bounded Server-Authoritative Batch Importers (HIGH-03)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_rpc_idempotency (
  actor_id UUID NOT NULL, -- User FK policy completed per PROP-RET-01 [5B]
  operation_name TEXT NOT NULL CHECK (operation_name IN ('admin_save_question_bundle', 'bulk_import_bank_questions', 'bulk_import_pyq_questions')),
  batch_id UUID NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  state TEXT NOT NULL CHECK (state IN ('in_progress', 'completed')),
  job_id UUID NULL REFERENCES public.question_import_jobs (id) ON DELETE SET NULL,
  response_jsonb JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (actor_id, operation_name, batch_id),
  CONSTRAINT chk_admin_idempotency_state_payload CHECK ((state = 'in_progress' AND response_jsonb IS NULL) OR (state = 'completed' AND response_jsonb IS NOT NULL))
);
CREATE TRIGGER trg_admin_rpc_idempotency_updated_at BEFORE UPDATE ON public.admin_rpc_idempotency
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.admin_rpc_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_rpc_idempotency FROM PUBLIC, anon, authenticated;

-- Non-secret List II right-side domain labels (safe pre-submit presentation without exposing mappings)
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS match_right_labels TEXT[] NULL;
ALTER TABLE public.questions DROP CONSTRAINT IF EXISTS chk_questions_match_right_labels_type;
ALTER TABLE public.questions
  ADD CONSTRAINT chk_questions_match_right_labels_type CHECK (
    question_type = 'match_following' OR match_right_labels IS NULL
  );

-- R6-CRIT-01 Shared DB-enforced normalized question identity uniqueness across ALL writers
-- (Stage 3 / Staging precondition: clean/archive any legacy duplicates prior to index creation)
CREATE UNIQUE INDEX IF NOT EXISTS uq_questions_active_normalized_identity
  ON public.questions (
    paper_id,
    question_type,
    lower(pg_catalog.regexp_replace(btrim(stem), '\s+', ' ', 'g'))
  )
  WHERE status <> 'archived'::public.content_status;

CREATE OR REPLACE FUNCTION public._acquire_question_identity_lock(
  p_paper_id UUID, p_question_type public.question_type, p_stem TEXT
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_norm_stem TEXT := lower(pg_catalog.regexp_replace(btrim(COALESCE(p_stem, '')), '\s+', ' ', 'g'));
BEGIN
  IF p_paper_id IS NOT NULL AND p_question_type IS NOT NULL AND char_length(v_norm_stem) > 0 THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('question_identity:' || p_paper_id::text || ':' || p_question_type::text || ':' || v_norm_stem, 0)
    );
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._acquire_question_identity_lock(UUID, public.question_type, TEXT) FROM PUBLIC, anon, authenticated;

-- HIGH-02 Explicit column-level AND table-level revokes on sensitive Question-Tree columns!
REVOKE ALL (numerical_tolerance, explanation) ON TABLE public.questions FROM PUBLIC, anon, authenticated;
REVOKE ALL (is_correct, match_pair_key) ON TABLE public.question_options FROM PUBLIC, anon, authenticated;
REVOKE ALL (verified_answer_key) ON TABLE public.previous_year_questions FROM PUBLIC, anon, authenticated;

REVOKE ALL ON TABLE public.questions, public.question_options, public.question_answer_keys, public.previous_year_questions FROM PUBLIC, anon;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.questions, public.question_options, public.question_answer_keys, public.previous_year_questions FROM authenticated;

GRANT SELECT (id, question_id, option_label, option_text, sort_order, created_at, updated_at)
  ON TABLE public.question_options TO authenticated;
GRANT SELECT (id, question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, created_at, updated_at)
  ON TABLE public.previous_year_questions TO authenticated;

DROP POLICY IF EXISTS "questions_admin_write" ON public.questions;
DROP POLICY IF EXISTS "question_options_admin_write" ON public.question_options;
DROP POLICY IF EXISTS "pyq_admin_write" ON public.previous_year_questions;
DROP POLICY IF EXISTS "question_answer_keys_admin_only" ON public.question_answer_keys;

DROP POLICY IF EXISTS "questions_published_read" ON public.questions;
CREATE POLICY "questions_published_read" ON public.questions FOR SELECT TO authenticated
  USING (public.is_admin() OR (status = 'published'::public.content_status AND public.is_account_active()));

DROP POLICY IF EXISTS "question_options_published_read" ON public.question_options;
CREATE POLICY "question_options_published_read" ON public.question_options FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND EXISTS (
    SELECT 1 FROM public.questions q WHERE q.id = question_options.question_id AND q.status = 'published'::public.content_status
  )));

DROP POLICY IF EXISTS "pyq_published_read" ON public.previous_year_questions;
CREATE POLICY "pyq_published_read" ON public.previous_year_questions FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND EXISTS (
    SELECT 1 FROM public.questions q WHERE q.id = previous_year_questions.question_id AND q.status = 'published'::public.content_status
  )));

DROP FUNCTION IF EXISTS public.bulk_import_bank_questions(UUID, TEXT, TEXT, INTEGER, JSONB, INTEGER, INTEGER, JSONB) RESTRICT;
```

```sql
-- ============================================================================
-- 2.3A admin_list_questions_with_keys(...) — TEMPLATE PENDING PROP-LIM-01 (CR-03)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_list_questions_with_keys(
  p_source_type TEXT DEFAULT NULL,
  p_paper_id UUID DEFAULT NULL,
  p_status public.content_status DEFAULT NULL,
  p_question_ids UUID[] DEFAULT NULL,
  p_limit INTEGER DEFAULT 100,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_max_limit CONSTANT INTEGER := <PENDING_PROP_LIM_01_MAX_LIMIT>; -- NON-EXECUTABLE UNTIL OWNER DECIDES 200 vs 500!
  v_safe_offset INTEGER := GREATEST(COALESCE(p_offset, 0), 0);
  v_rows JSONB;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > v_max_limit THEN
    RAISE EXCEPTION 'Invalid p_limit % (allowed 1..%)', p_limit, v_max_limit USING ERRCODE = 'NP400';
  END IF;

  SELECT COALESCE(jsonb_agg(item ORDER BY (item ->> 'created_at') DESC, (item ->> 'id') ASC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT pg_catalog.jsonb_build_object(
      'id', q.id, 'question_bank_id', q.question_bank_id, 'exam_cycle_id', q.exam_cycle_id,
      'paper_id', q.paper_id, 'subject_id', q.subject_id, 'unit_id', q.unit_id, 'topic_id', q.topic_id, 'subtopic_id', q.subtopic_id,
      'question_type', q.question_type, 'source_type', q.source_type, 'stem', q.stem, 'secondary_stem', q.secondary_stem,
      'passage_text', q.passage_text, 'difficulty_level', q.difficulty_level, 'marks', q.marks,
      'negative_marks', q.negative_marks, 'evaluation_mode', q.evaluation_mode, 'numerical_tolerance', q.numerical_tolerance,
      'explanation', q.explanation, 'duplicated_from_id', q.duplicated_from_id, 'language', q.language,
      'source_reference', q.source_reference, 'verification_status', q.verification_status, 'status', q.status,
      'created_by', q.created_by, 'created_at', q.created_at, 'updated_at', q.updated_at,
      'options', COALESCE((SELECT jsonb_agg(pg_catalog.jsonb_build_object(
        'id', qo.id, 'option_label', qo.option_label, 'option_text', qo.option_text,
        'match_pair_key', qo.match_pair_key, 'is_correct', qo.is_correct, 'sort_order', qo.sort_order
      ) ORDER BY qo.sort_order ASC, qo.option_label ASC) FROM public.question_options qo WHERE qo.question_id = q.id), '[]'::jsonb),
      'answer_key', (SELECT pg_catalog.jsonb_build_object(
        'correct_option_labels', qak.correct_option_labels, 'structured_answer', qak.structured_answer,
        'explanation', qak.explanation, 'verified_answer_key', qak.verified_answer_key
      ) FROM public.question_answer_keys qak WHERE qak.question_id = q.id),
      'pyq', (SELECT pg_catalog.jsonb_build_object(
        'id', pyq.id, 'exam_cycle_id', pyq.exam_cycle_id, 'exam_year', pyq.exam_year, 'shift_label', pyq.shift_label,
        'question_paper_code', pyq.question_paper_code, 'official_question_number', pyq.official_question_number,
        'verified_answer_key', pyq.verified_answer_key
      ) FROM public.previous_year_questions pyq WHERE pyq.question_id = q.id)
    ) AS item
    FROM public.questions q
    WHERE (p_source_type IS NULL OR q.source_type = p_source_type)
      AND (p_paper_id IS NULL OR q.paper_id = p_paper_id)
      AND (p_status IS NULL OR q.status = p_status)
      AND (p_question_ids IS NULL OR q.id = ANY(p_question_ids))
    ORDER BY q.created_at DESC, q.id ASC LIMIT p_limit OFFSET v_safe_offset
  ) sub;
  RETURN v_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_questions_with_keys(TEXT, UUID, public.content_status, UUID[], INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_questions_with_keys(TEXT, UUID, public.content_status, UUID[], INTEGER, INTEGER) TO authenticated;
```

```sql
-- ============================================================================
-- 2.3B Shared Validator With HIGH-01 True 1-to-1 Match Bijection Check
-- ============================================================================
DROP FUNCTION IF EXISTS public._assert_question_bundle_valid(
  public.question_type, TEXT, public.content_status, public.verification_status, NUMERIC, NUMERIC, NUMERIC, TEXT[], TEXT[], JSONB, BOOLEAN, INTEGER
) RESTRICT;
DROP FUNCTION IF EXISTS public._assert_question_bundle_valid(
  public.question_type, TEXT, public.content_status, public.verification_status, NUMERIC, NUMERIC, NUMERIC, TEXT[], TEXT[], JSONB, BOOLEAN, INTEGER, TEXT[]
) RESTRICT;

CREATE OR REPLACE FUNCTION public._assert_question_bundle_valid(
  p_question_type public.question_type, p_source_type TEXT, p_status public.content_status,
  p_verification_status public.verification_status, p_marks NUMERIC, p_negative_marks NUMERIC,
  p_tolerance NUMERIC, p_opt_labels TEXT[], p_correct_labels TEXT[], p_structured_answer JSONB,
  p_has_pyq BOOLEAN, p_pyq_exam_year INTEGER DEFAULT NULL, p_right_labels TEXT[] DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  v_norm_opts TEXT[];
  v_distinct_opts_cnt INTEGER;
  v_norm_right TEXT[];
  v_distinct_right_cnt INTEGER;
  v_labels TEXT[];
  v_structured JSONB := COALESCE(p_structured_answer, '{}'::jsonb);
  v_seq_labels TEXT[];
  v_non_str_seq_cnt INTEGER := 0;
  v_raw_pairs_cnt INTEGER := 0;
  v_distinct_pair_keys TEXT[];
  v_distinct_pair_vals TEXT[];
  v_non_scalar_vals INTEGER := 0;
  v_canonical_pairs JSONB := '{}'::jsonb;
  v_num_raw TEXT;
BEGIN
  IF p_marks IS NULL OR p_marks <= 0 OR p_negative_marks IS NULL OR p_negative_marks < 0 OR p_tolerance IS NULL OR p_tolerance < 0 THEN
    RAISE EXCEPTION 'Invalid marks/negative_marks/tolerance' USING ERRCODE = 'NP400';
  END IF;
  IF p_source_type NOT IN ('official_pyq', 'verified_practice', 'admin_created', 'curated_learning', 'ai_generated_draft') THEN
    RAISE EXCEPTION 'Invalid source_type %', p_source_type USING ERRCODE = 'NP400';
  END IF;
  IF p_source_type = 'ai_generated_draft' AND p_status = 'published'::public.content_status
     AND p_verification_status IN ('pending_official_notification'::public.verification_status, 'under_review'::public.verification_status) THEN
    RAISE EXCEPTION 'AI drafts require verification before publication' USING ERRCODE = 'NP400';
  END IF;

  IF p_source_type = 'official_pyq' THEN
    IF NOT COALESCE(p_has_pyq, FALSE) OR p_pyq_exam_year IS NULL OR p_pyq_exam_year < 2004 OR p_pyq_exam_year > 2040 THEN
      RAISE EXCEPTION 'official_pyq requires valid PYQ metadata' USING ERRCODE = 'NP400';
    END IF;
  ELSIF COALESCE(p_has_pyq, FALSE) THEN
    RAISE EXCEPTION 'Non-PYQ source_type cannot attach PYQ metadata' USING ERRCODE = 'NP400';
  END IF;

  SELECT COALESCE(array_agg(upper(btrim(o)) ORDER BY ord), ARRAY[]::TEXT[]), COUNT(DISTINCT upper(btrim(o)))
  INTO v_norm_opts, v_distinct_opts_cnt
  FROM unnest(COALESCE(p_opt_labels, ARRAY[]::TEXT[])) WITH ORDINALITY AS u(o, ord) WHERE NULLIF(btrim(o), '') IS NOT NULL;

  IF cardinality(v_norm_opts) <> COALESCE(array_length(p_opt_labels, 1), 0) OR v_distinct_opts_cnt <> cardinality(v_norm_opts) THEN
    RAISE EXCEPTION 'Option labels must be non-empty and unique' USING ERRCODE = 'NP400';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT upper(btrim(l)) ORDER BY upper(btrim(l))), ARRAY[]::TEXT[])
  INTO v_labels FROM unnest(COALESCE(p_correct_labels, ARRAY[]::TEXT[])) AS l WHERE NULLIF(btrim(l), '') IS NOT NULL;

  IF p_question_type IN ('single_correct', 'assertion_reason', 'statement_based', 'comprehension', 'data_interpretation') THEN
    IF cardinality(v_norm_opts) < 2 OR cardinality(v_labels) <> 1 OR NOT (v_labels <@ v_norm_opts) THEN
      RAISE EXCEPTION 'Format % requires >=2 unique options and 1 valid answer label', p_question_type USING ERRCODE = 'NP400';
    END IF;
    v_structured := '{}'::jsonb;
  ELSIF p_question_type = 'multiple_correct' THEN
    IF cardinality(v_norm_opts) < 2 OR cardinality(v_labels) < 1 OR NOT (v_labels <@ v_norm_opts) THEN
      RAISE EXCEPTION 'multiple_correct requires >=2 unique options and >=1 valid answer label' USING ERRCODE = 'NP400';
    END IF;
    v_structured := '{}'::jsonb;
  ELSIF p_question_type = 'match_following' THEN
    -- R4-HIGH-01 True 1-to-1 Bijection Between Independent Left Domain (option_labels) & Independent Right Domain (p_right_labels):
    --   1. Independent non-empty right_labels domain supplied (never derived from pairs) with zero normalized collisions
    --   2. Equal left & right domain cardinality (>= 2)
    --   3. Non-empty JSON scalar pair values only
    --   4. Exact 1-to-1 set equality: pairs.keys == left domain AND pairs.values == right domain
    IF cardinality(v_norm_opts) < 2 OR jsonb_typeof(v_structured -> 'pairs') <> 'object' THEN
      RAISE EXCEPTION 'match_following requires >=2 options and pairs JSON object' USING ERRCODE = 'NP400';
    END IF;

    SELECT COALESCE(array_agg(upper(btrim(r)) ORDER BY ord), ARRAY[]::TEXT[]), COUNT(DISTINCT upper(btrim(r)))
    INTO v_norm_right, v_distinct_right_cnt
    FROM unnest(COALESCE(p_right_labels, ARRAY[]::TEXT[])) WITH ORDINALITY AS rl(r, ord)
    WHERE NULLIF(btrim(r), '') IS NOT NULL;

    IF cardinality(v_norm_right) < 2 OR cardinality(v_norm_right) <> COALESCE(array_length(p_right_labels, 1), 0) THEN
      RAISE EXCEPTION 'match_following requires independent non-empty right_labels target domain (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
    IF v_distinct_right_cnt <> cardinality(v_norm_right) THEN
      RAISE EXCEPTION 'match_following right_labels contains normalized duplicate/colliding labels (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
    IF cardinality(v_norm_right) <> cardinality(v_norm_opts) THEN
      RAISE EXCEPTION 'match_following left and right domain sizes must match 1-to-1 (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;

    SELECT
      COUNT(*),
      COALESCE(array_agg(DISTINCT upper(btrim(kv.key)) ORDER BY upper(btrim(kv.key))), ARRAY[]::TEXT[]),
      COALESCE(array_agg(DISTINCT upper(btrim(kv.val #>> '{}')) ORDER BY upper(btrim(kv.val #>> '{}'))), ARRAY[]::TEXT[]),
      COUNT(*) FILTER (WHERE jsonb_typeof(kv.val) <> 'string' OR NULLIF(btrim(kv.val #>> '{}'), '') IS NULL),
      COALESCE(pg_catalog.jsonb_object_agg(upper(btrim(kv.key)), upper(btrim(kv.val #>> '{}'))), '{}'::jsonb)
    INTO v_raw_pairs_cnt, v_distinct_pair_keys, v_distinct_pair_vals, v_non_scalar_vals, v_canonical_pairs
    FROM pg_catalog.jsonb_each(v_structured -> 'pairs') AS kv(key, val);

    IF v_non_scalar_vals > 0 THEN
      RAISE EXCEPTION 'match_following pairs values must be non-empty JSON strings (R6-MED-01)' USING ERRCODE = 'NP400';
    END IF;
    IF v_raw_pairs_cnt <> cardinality(v_distinct_pair_keys) THEN
      RAISE EXCEPTION 'match_following contains colliding normalized left keys' USING ERRCODE = 'NP400';
    END IF;
    IF v_raw_pairs_cnt <> cardinality(v_distinct_pair_vals) THEN
      RAISE EXCEPTION 'match_following requires unique right-side target values (bijection violated)' USING ERRCODE = 'NP400';
    END IF;
    IF NOT (v_distinct_pair_keys <@ v_norm_opts AND v_norm_opts <@ v_distinct_pair_keys) THEN
      RAISE EXCEPTION 'match_following normalized keys must equal left option_labels 1-to-1' USING ERRCODE = 'NP400';
    END IF;
    IF NOT (v_distinct_pair_vals <@ v_norm_right AND v_norm_right <@ v_distinct_pair_vals) THEN
      RAISE EXCEPTION 'match_following normalized values must match independent right_labels domain 1-to-1 (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
    v_labels := ARRAY[]::TEXT[];
    v_structured := pg_catalog.jsonb_build_object('pairs', v_canonical_pairs, 'right_labels', to_jsonb(v_norm_right));
  ELSIF p_question_type = 'sequence_ordering' THEN
    -- R7-NEW-03 Strict JSON string element enforcement on structured_answer.sequence (never coerce numbers/booleans via jsonb_array_elements_text)
    IF cardinality(v_norm_opts) < 2 THEN RAISE EXCEPTION 'sequence_ordering requires >=2 options' USING ERRCODE = 'NP400'; END IF;
    IF (v_structured ? 'sequence') THEN
      IF jsonb_typeof(v_structured -> 'sequence') <> 'array' OR pg_catalog.jsonb_array_length(v_structured -> 'sequence') = 0 THEN
        RAISE EXCEPTION 'sequence_ordering structured_answer.sequence must be a non-empty JSON string array (R7-NEW-03)' USING ERRCODE = 'NP400';
      END IF;
      SELECT
        COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string' OR NULLIF(btrim(el #>> '{}'), '') IS NULL),
        COALESCE(array_agg(upper(btrim(el #>> '{}')) ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_seq_cnt, v_seq_labels
      FROM pg_catalog.jsonb_array_elements(v_structured -> 'sequence') WITH ORDINALITY AS s(el, ord);
      IF v_non_str_seq_cnt > 0 THEN
        RAISE EXCEPTION 'sequence_ordering elements must be non-empty JSON strings (R7-NEW-03)' USING ERRCODE = 'NP400';
      END IF;
    ELSE
      v_seq_labels := v_labels;
    END IF;
    IF cardinality(v_seq_labels) <> cardinality(v_norm_opts)
       OR NOT (v_seq_labels <@ v_norm_opts AND v_norm_opts <@ v_seq_labels)
       OR (SELECT COUNT(DISTINCT x) FROM unnest(v_seq_labels) x) <> cardinality(v_seq_labels) THEN
      RAISE EXCEPTION 'sequence_ordering requires exact 1-to-1 permutation' USING ERRCODE = 'NP400';
    END IF;
    v_labels := v_seq_labels;
    v_structured := pg_catalog.jsonb_build_object('sequence', to_jsonb(v_seq_labels));
  ELSIF p_question_type = 'numerical' THEN
    v_num_raw := NULLIF(btrim(COALESCE(v_structured ->> 'value', '')), '');
    IF v_num_raw IS NULL OR v_num_raw !~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' OR abs(v_num_raw::NUMERIC) > 1e15 THEN
      RAISE EXCEPTION 'numerical requires valid finite structured_answer.value' USING ERRCODE = 'NP400';
    END IF;
    v_labels := ARRAY[]::TEXT[];
    v_structured := pg_catalog.jsonb_build_object('value', v_num_raw::NUMERIC, 'tolerance', p_tolerance);
  END IF;

  RETURN pg_catalog.jsonb_build_object('labels', to_jsonb(v_labels), 'structured_answer', v_structured);
END;
$$;
REVOKE ALL ON FUNCTION public._assert_question_bundle_valid(
  public.question_type, TEXT, public.content_status, public.verification_status, NUMERIC, NUMERIC, NUMERIC, TEXT[], TEXT[], JSONB, BOOLEAN, INTEGER, TEXT[]
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_save_question_bundle(
  p_question_id UUID, p_question JSONB, p_options JSONB, p_answer_key JSONB,
  p_pyq JSONB DEFAULT NULL, p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_q_id UUID := COALESCE(p_question_id, gen_random_uuid());
  v_is_update BOOLEAN := (p_question_id IS NOT NULL);
  v_payload_sha256 TEXT; v_existing_state TEXT; v_existing_hash TEXT; v_existing_resp JSONB;
  v_q_type public.question_type; v_marks NUMERIC(5,2); v_neg_marks NUMERIC(5,2); v_tolerance NUMERIC(8,4);
  v_status public.content_status; v_ver_status public.verification_status;
  v_source_type TEXT; v_stem TEXT; v_paper_id UUID;
  v_opt_labels TEXT[] := ARRAY[]::TEXT[]; v_raw_labels TEXT[] := ARRAY[]::TEXT[];
  v_q_right_labels TEXT[] := NULL; v_key_right_labels TEXT[] := NULL;
  v_right_labels TEXT[] := ARRAY[]::TEXT[]; v_final_right_labels TEXT[] := NULL;
  v_non_str_cnt INTEGER := 0; v_norm_stem TEXT; v_dup_q_exists BOOLEAN := FALSE;
  v_validated JSONB; v_final_labels TEXT[]; v_final_structured JSONB;
  v_pyq_year INTEGER; v_has_pyq_attempts BOOLEAN := FALSE; v_opt JSONB; v_resp JSONB;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_idempotency_key IS NOT NULL THEN
    v_payload_sha256 := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
      pg_catalog.jsonb_build_object(
        'question_id', p_question_id, 'question', COALESCE(p_question, '{}'::jsonb),
        'options', COALESCE(p_options, '[]'::jsonb), 'answer_key', COALESCE(p_answer_key, '{}'::jsonb), 'pyq', p_pyq
      )::text, 'UTF8'
    )), 'hex');
    INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
    VALUES (v_actor_id, 'admin_save_question_bundle', p_idempotency_key, v_payload_sha256, 'in_progress', pg_catalog.now() + interval '30 days')
    ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_existing_state;
    IF NOT FOUND THEN
      SELECT state, payload_sha256, response_jsonb INTO v_existing_state, v_existing_hash, v_existing_resp
      FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = 'admin_save_question_bundle' AND batch_id = p_idempotency_key;
      IF NOT FOUND THEN RAISE EXCEPTION 'Retry required' USING ERRCODE = '40001'; END IF;
      IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Idempotency conflict' USING ERRCODE = 'NP409'; END IF;
      IF v_existing_state = 'completed' THEN RETURN v_existing_resp; END IF;
      RAISE EXCEPTION 'Concurrent save in progress' USING ERRCODE = '55P03';
    END IF;
  END IF;

  BEGIN
    v_stem := NULLIF(btrim(COALESCE(p_question ->> 'stem', '')), '');
    IF v_stem IS NULL THEN RAISE EXCEPTION 'Stem required' USING ERRCODE = 'NP400'; END IF;
    v_paper_id := (p_question ->> 'paper_id')::UUID;
    v_q_type := (p_question ->> 'question_type')::public.question_type;
    v_marks := COALESCE((p_question ->> 'marks')::NUMERIC, 2.00);
    v_neg_marks := COALESCE((p_question ->> 'negative_marks')::NUMERIC, 0.00);
    v_tolerance := COALESCE((p_question ->> 'numerical_tolerance')::NUMERIC, 0.00);
    v_status := COALESCE((p_question ->> 'status')::public.content_status, 'draft'::public.content_status);
    v_ver_status := COALESCE((p_question ->> 'verification_status')::public.verification_status, 'pending_official_notification'::public.verification_status);
    v_source_type := COALESCE(NULLIF(p_question ->> 'source_type', ''), 'admin_created');
    v_pyq_year := CASE WHEN p_pyq IS NOT NULL THEN (p_pyq ->> 'exam_year')::INTEGER ELSE NULL END;

    -- R6-MED-01 + R7-NEW-02 Strict JSON contract:
    --   * Omitted key (NOT (obj ? key)) = optional field omitted
    --   * Explicit key present with JSON null / non-array OR non-string element = INVALID -> NP400!
    IF p_options IS NULL OR jsonb_typeof(p_options) <> 'array' THEN
      RAISE EXCEPTION 'p_options must be a JSON array' USING ERRCODE = 'NP400';
    END IF;
    SELECT COUNT(*) FILTER (WHERE jsonb_typeof(o) <> 'object' OR jsonb_typeof(o -> 'option_label') <> 'string'),
           COALESCE(array_agg(o ->> 'option_label' ORDER BY COALESCE((o ->> 'sort_order')::INTEGER, 1)), ARRAY[]::TEXT[])
    INTO v_non_str_cnt, v_opt_labels FROM pg_catalog.jsonb_array_elements(p_options) AS o;
    IF v_non_str_cnt > 0 THEN
      RAISE EXCEPTION 'All option_label entries must be JSON strings (R6-MED-01)' USING ERRCODE = 'NP400';
    END IF;

    IF (p_answer_key ? 'correct_option_labels') THEN
      IF jsonb_typeof(p_answer_key -> 'correct_option_labels') <> 'array' THEN
        RAISE EXCEPTION 'correct_option_labels must be a JSON array (explicit JSON null/scalar rejected) (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_raw_labels FROM pg_catalog.jsonb_array_elements(p_answer_key -> 'correct_option_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'correct_option_labels elements must be JSON strings (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;

    -- R5-HIGH-02 + R6-MED-01 + R7-NEW-02: Strict non-null JSON array & JSON string enforcement for match_right_labels / right_labels
    IF (p_question ? 'match_right_labels') THEN
      IF jsonb_typeof(p_question -> 'match_right_labels') <> 'array' THEN
        RAISE EXCEPTION 'question.match_right_labels must be a JSON array (explicit JSON null/scalar rejected) (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_q_right_labels FROM pg_catalog.jsonb_array_elements(p_question -> 'match_right_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'question.match_right_labels elements must be JSON strings (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    IF (p_answer_key ? 'right_labels') THEN
      IF jsonb_typeof(p_answer_key -> 'right_labels') <> 'array' THEN
        RAISE EXCEPTION 'answer_key.right_labels must be a JSON array (explicit JSON null/scalar rejected) (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_key_right_labels FROM pg_catalog.jsonb_array_elements(p_answer_key -> 'right_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'answer_key.right_labels elements must be JSON strings (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    IF v_q_right_labels IS NOT NULL AND v_key_right_labels IS NOT NULL THEN
      IF ARRAY(SELECT upper(btrim(x)) FROM unnest(v_q_right_labels) x ORDER BY 1)
         IS DISTINCT FROM ARRAY(SELECT upper(btrim(y)) FROM unnest(v_key_right_labels) y ORDER BY 1) THEN
        RAISE EXCEPTION 'match_right_labels mismatch between question and answer_key (R5-HIGH-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    v_right_labels := COALESCE(v_q_right_labels, v_key_right_labels, ARRAY[]::TEXT[]);

    v_validated := public._assert_question_bundle_valid(
      v_q_type, v_source_type, v_status, v_ver_status, v_marks, v_neg_marks, v_tolerance,
      v_opt_labels, v_raw_labels, p_answer_key -> 'structured_answer', (p_pyq IS NOT NULL), v_pyq_year, v_right_labels
    );
  EXCEPTION
    WHEN SQLSTATE 'NP400' THEN RAISE;
    WHEN invalid_text_representation OR numeric_value_out_of_range OR not_null_violation THEN
      RAISE EXCEPTION 'Invalid scalar input in question bundle' USING ERRCODE = 'NP400';
  END;

  SELECT COALESCE(array_agg(x), ARRAY[]::TEXT[]) INTO v_final_labels FROM pg_catalog.jsonb_array_elements_text(v_validated -> 'labels') AS x;
  v_final_structured := v_validated -> 'structured_answer';
  v_final_right_labels := CASE
    WHEN v_q_type = 'match_following' AND jsonb_typeof(v_final_structured -> 'right_labels') = 'array'
    THEN ARRAY(SELECT rl FROM pg_catalog.jsonb_array_elements_text(v_final_structured -> 'right_labels') WITH ORDINALITY AS r(rl, ord) ORDER BY ord)
    ELSE NULL
  END;

  -- R6-CRIT-01 Canonical Lock Order: Identity Advisory Lock FIRST -> Class 3 Row Locks
  IF v_status <> 'archived'::public.content_status THEN
    v_norm_stem := lower(pg_catalog.regexp_replace(btrim(v_stem), '\s+', ' ', 'g'));
    PERFORM public._acquire_question_identity_lock(v_paper_id, v_q_type, v_stem);
    SELECT EXISTS (
      SELECT 1 FROM public.questions eq
      WHERE eq.id <> v_q_id
        AND eq.paper_id = v_paper_id
        AND eq.question_type = v_q_type
        AND eq.status <> 'archived'::public.content_status
        AND lower(pg_catalog.regexp_replace(btrim(eq.stem), '\s+', ' ', 'g')) = v_norm_stem
    ) INTO v_dup_q_exists;
    IF v_dup_q_exists THEN
      RAISE EXCEPTION 'Duplicate active question for paper/question_type/stem (R6-CRIT-01)' USING ERRCODE = 'NP409';
    END IF;
  END IF;

  IF v_is_update THEN
    PERFORM 1 FROM public.questions WHERE id = v_q_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Question % not found', v_q_id USING ERRCODE = 'NP400'; END IF;
    PERFORM 1 FROM public.previous_year_questions WHERE question_id = v_q_id ORDER BY question_id ASC FOR UPDATE;
    PERFORM 1 FROM public.question_options WHERE question_id = v_q_id ORDER BY question_id ASC, id ASC FOR UPDATE;
    PERFORM 1 FROM public.question_answer_keys WHERE question_id = v_q_id ORDER BY question_id ASC FOR UPDATE;
    IF v_source_type <> 'official_pyq' THEN
      SELECT EXISTS (SELECT 1 FROM public.pyq_attempts WHERE question_id = v_q_id) INTO v_has_pyq_attempts;
      IF v_has_pyq_attempts THEN RAISE EXCEPTION 'Cannot downgrade official_pyq with pyq_attempts' USING ERRCODE = 'NP400'; END IF;
      DELETE FROM public.previous_year_questions WHERE question_id = v_q_id;
    END IF;
  END IF;

  INSERT INTO public.questions (
    id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id,
    question_type, source_type, stem, secondary_stem, passage_text, match_right_labels, difficulty_level,
    marks, negative_marks, evaluation_mode, numerical_tolerance, explanation,
    duplicated_from_id, language, source_reference, verification_status, status, created_by
  )
  VALUES (
    v_q_id, NULLIF(p_question ->> 'question_bank_id', '')::UUID, NULLIF(p_question ->> 'exam_cycle_id', '')::UUID,
    v_paper_id, NULLIF(p_question ->> 'subject_id', '')::UUID, NULLIF(p_question ->> 'unit_id', '')::UUID,
    NULLIF(p_question ->> 'topic_id', '')::UUID, NULLIF(p_question ->> 'subtopic_id', '')::UUID,
    v_q_type, v_source_type, v_stem, NULLIF(p_question ->> 'secondary_stem', ''), NULLIF(p_question ->> 'passage_text', ''), v_final_right_labels,
    COALESCE(NULLIF(p_question ->> 'difficulty_level', ''), 'moderate'),
    v_marks, v_neg_marks, COALESCE(NULLIF(p_question ->> 'evaluation_mode', ''), 'all_or_nothing'),
    v_tolerance, NULL, NULLIF(p_question ->> 'duplicated_from_id', '')::UUID,
    COALESCE(NULLIF(p_question ->> 'language', ''), 'English'), NULLIF(p_question ->> 'source_reference', ''),
    v_ver_status, v_status, v_actor_id
  )
  ON CONFLICT (id) DO UPDATE SET
    question_bank_id = EXCLUDED.question_bank_id, exam_cycle_id = EXCLUDED.exam_cycle_id,
    paper_id = EXCLUDED.paper_id, subject_id = EXCLUDED.subject_id, unit_id = EXCLUDED.unit_id,
    topic_id = EXCLUDED.topic_id, subtopic_id = EXCLUDED.subtopic_id, question_type = EXCLUDED.question_type,
    source_type = EXCLUDED.source_type, stem = EXCLUDED.stem, secondary_stem = EXCLUDED.secondary_stem,
    passage_text = EXCLUDED.passage_text, match_right_labels = EXCLUDED.match_right_labels, difficulty_level = EXCLUDED.difficulty_level,
    marks = EXCLUDED.marks, negative_marks = EXCLUDED.negative_marks, evaluation_mode = EXCLUDED.evaluation_mode,
    numerical_tolerance = EXCLUDED.numerical_tolerance, explanation = NULL,
    duplicated_from_id = EXCLUDED.duplicated_from_id, language = EXCLUDED.language,
    source_reference = EXCLUDED.source_reference, verification_status = EXCLUDED.verification_status, status = EXCLUDED.status;

  IF p_pyq IS NOT NULL THEN
    INSERT INTO public.previous_year_questions (
      question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, verified_answer_key
    )
    VALUES (
      v_q_id, NULLIF(p_pyq ->> 'exam_cycle_id', '')::UUID, v_pyq_year,
      NULLIF(p_pyq ->> 'shift_label', ''), NULLIF(p_pyq ->> 'question_paper_code', ''),
      NULLIF(p_pyq ->> 'official_question_number', '')::INTEGER, NULL
    )
    ON CONFLICT (question_id) DO UPDATE SET
      exam_cycle_id = EXCLUDED.exam_cycle_id, exam_year = EXCLUDED.exam_year,
      shift_label = EXCLUDED.shift_label, question_paper_code = EXCLUDED.question_paper_code,
      official_question_number = EXCLUDED.official_question_number, verified_answer_key = NULL;
  END IF;

  DELETE FROM public.question_options WHERE question_id = v_q_id;
  FOR v_opt IN SELECT * FROM pg_catalog.jsonb_array_elements(COALESCE(p_options, '[]'::jsonb))
  LOOP
    INSERT INTO public.question_options (question_id, option_label, option_text, match_pair_key, is_correct, sort_order)
    VALUES (v_q_id, upper(btrim(v_opt ->> 'option_label')), btrim(v_opt ->> 'option_text'), NULL, FALSE, COALESCE((v_opt ->> 'sort_order')::INTEGER, 1));
  END LOOP;

  INSERT INTO public.question_answer_keys (question_id, correct_option_labels, structured_answer, explanation, verified_answer_key)
  VALUES (v_q_id, v_final_labels, v_final_structured, NULLIF(p_answer_key ->> 'explanation', ''), NULLIF(p_answer_key ->> 'verified_answer_key', ''))
  ON CONFLICT (question_id) DO UPDATE SET
    correct_option_labels = EXCLUDED.correct_option_labels, structured_answer = EXCLUDED.structured_answer,
    explanation = EXCLUDED.explanation, verified_answer_key = EXCLUDED.verified_answer_key;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, CASE WHEN v_is_update THEN 'update_question_bundle' ELSE 'create_question_bundle' END,
          'questions', v_q_id, pg_catalog.jsonb_build_object('question_type', v_q_type, 'status', v_status, 'source_type', v_source_type));

  v_resp := pg_catalog.jsonb_build_object('question_id', v_q_id, 'status', v_status);
  IF p_idempotency_key IS NOT NULL THEN
    UPDATE public.admin_rpc_idempotency SET state = 'completed', response_jsonb = v_resp
    WHERE actor_id = v_actor_id AND operation_name = 'admin_save_question_bundle' AND batch_id = p_idempotency_key;
  END IF;
  RETURN v_resp;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_question_status(
  p_question_id UUID, p_status public.content_status, p_verification_status public.verification_status DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_pre RECORD; v_q RECORD; v_key RECORD; v_pyq RECORD; v_opt_labels TEXT[];
  v_right_labels TEXT[] := ARRAY[]::TEXT[]; v_non_str_cnt INTEGER := 0;
  v_eff_ver public.verification_status; v_dup_exists BOOLEAN := FALSE;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  -- R6-CRIT-01 Lockless pre-read -> Identity Lock FIRST -> Class 3 Row Locks (deadlock-free canonical order!)
  SELECT paper_id, question_type, stem INTO STRICT v_pre FROM public.questions WHERE id = p_question_id;
  IF p_status <> 'archived'::public.content_status THEN
    PERFORM public._acquire_question_identity_lock(v_pre.paper_id, v_pre.question_type, v_pre.stem);
  END IF;

  SELECT * INTO STRICT v_q FROM public.questions WHERE id = p_question_id FOR UPDATE;
  IF (v_q.paper_id IS DISTINCT FROM v_pre.paper_id) OR (v_q.question_type IS DISTINCT FROM v_pre.question_type)
     OR (lower(pg_catalog.regexp_replace(btrim(v_q.stem), '\s+', ' ', 'g')) IS DISTINCT FROM lower(pg_catalog.regexp_replace(btrim(v_pre.stem), '\s+', ' ', 'g'))) THEN
    RAISE EXCEPTION 'Concurrent question identity edit detected; retry' USING ERRCODE = '40001';
  END IF;

  IF p_status <> 'archived'::public.content_status THEN
    SELECT EXISTS (
      SELECT 1 FROM public.questions eq
      WHERE eq.id <> p_question_id AND eq.paper_id = v_q.paper_id AND eq.question_type = v_q.question_type
        AND eq.status <> 'archived'::public.content_status
        AND lower(pg_catalog.regexp_replace(btrim(eq.stem), '\s+', ' ', 'g')) = lower(pg_catalog.regexp_replace(btrim(v_q.stem), '\s+', ' ', 'g'))
    ) INTO v_dup_exists;
    IF v_dup_exists THEN
      RAISE EXCEPTION 'Cannot activate/unarchive duplicate active question identity (R6-CRIT-01)' USING ERRCODE = 'NP409';
    END IF;
  END IF;

  SELECT * INTO v_pyq FROM public.previous_year_questions WHERE question_id = p_question_id ORDER BY question_id ASC FOR UPDATE;
  SELECT COALESCE(array_agg(option_label ORDER BY sort_order ASC, id ASC), ARRAY[]::TEXT[])
  INTO v_opt_labels FROM (SELECT option_label, sort_order, id FROM public.question_options WHERE question_id = p_question_id ORDER BY question_id ASC, id ASC FOR UPDATE) s;
  SELECT * INTO v_key FROM public.question_answer_keys WHERE question_id = p_question_id FOR UPDATE;
  v_eff_ver := COALESCE(p_verification_status, v_q.verification_status);

  IF p_status = 'published'::public.content_status THEN
    IF v_key.question_id IS NULL THEN RAISE EXCEPTION 'Answer key required' USING ERRCODE = 'NP400'; END IF;
    IF v_q.match_right_labels IS NOT NULL THEN
      v_right_labels := v_q.match_right_labels;
    ELSIF jsonb_typeof(v_key.structured_answer -> 'right_labels') = 'array' THEN
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_right_labels
      FROM pg_catalog.jsonb_array_elements(v_key.structured_answer -> 'right_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'right_labels elements must be JSON strings (R6-MED-01)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    PERFORM public._assert_question_bundle_valid(
      v_q.question_type, v_q.source_type, p_status, v_eff_ver, v_q.marks, v_q.negative_marks, v_q.numerical_tolerance,
      v_opt_labels, v_key.correct_option_labels, v_key.structured_answer, (v_pyq.question_id IS NOT NULL), v_pyq.exam_year, v_right_labels
    );
  END IF;

  UPDATE public.questions SET status = p_status, verification_status = v_eff_ver WHERE id = p_question_id;
  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'set_question_status', 'questions', p_question_id,
          pg_catalog.jsonb_build_object('status', p_status, 'verification_status', v_eff_ver));
  RETURN pg_catalog.jsonb_build_object('question_id', p_question_id, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_archive_question(p_question_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.questions WHERE id = p_question_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question % not found', p_question_id USING ERRCODE = 'NP400'; END IF;
  UPDATE public.questions SET status = 'archived'::public.content_status WHERE id = p_question_id;
  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'archive_question', 'questions', p_question_id, '{"status":"archived"}'::jsonb);
  RETURN pg_catalog.jsonb_build_object('question_id', p_question_id, 'status', 'archived');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_question_bundle(UUID, JSONB, JSONB, JSONB, JSONB, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_question_bundle(UUID, JSONB, JSONB, JSONB, JSONB, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_set_question_status(UUID, public.content_status, public.verification_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_question_status(UUID, public.content_status, public.verification_status) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_archive_question(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_archive_question(UUID) TO authenticated;

-- ============================================================================
-- ============================================================================
-- 2.3C Bounded Server-Authoritative Batch Importer (R5-HIGH-01 Closed)
-- ============================================================================
ALTER TABLE public.question_import_jobs
  ADD COLUMN IF NOT EXISTS server_submitted_rows INTEGER NOT NULL DEFAULT 0 CHECK (server_submitted_rows >= 0),
  ADD COLUMN IF NOT EXISTS server_failed_rows INTEGER NOT NULL DEFAULT 0 CHECK (server_failed_rows >= 0),
  ADD COLUMN IF NOT EXISTS server_duplicate_rows INTEGER NOT NULL DEFAULT 0 CHECK (server_duplicate_rows >= 0),
  ADD COLUMN IF NOT EXISTS client_precheck_duplicate_rows INTEGER NOT NULL DEFAULT 0 CHECK (client_precheck_duplicate_rows >= 0),
  ADD COLUMN IF NOT EXISTS client_precheck_invalid_rows INTEGER NOT NULL DEFAULT 0 CHECK (client_precheck_invalid_rows >= 0);

ALTER TABLE public.question_import_errors DROP CONSTRAINT IF EXISTS question_import_errors_source_check;
ALTER TABLE public.question_import_errors
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'server_error';
ALTER TABLE public.question_import_errors
  ADD CONSTRAINT question_import_errors_source_check
  CHECK (source IN ('server_error', 'server_duplicate', 'client_precheck_invalid', 'client_precheck_duplicate'));

DROP FUNCTION IF EXISTS public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB) RESTRICT;
DROP FUNCTION IF EXISTS public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB) RESTRICT;

CREATE OR REPLACE FUNCTION public._run_question_batch_import(
  p_actor_id UUID, p_operation_name TEXT, p_batch_id UUID, p_target_paper_id UUID,
  p_allow_mixed_papers BOOLEAN, p_format TEXT, p_default_source_type TEXT, p_rows JSONB,
  p_client_duplicate_count INTEGER DEFAULT 0, p_client_invalid_count INTEGER DEFAULT 0,
  p_client_error_rows JSONB DEFAULT '[]'::jsonb, p_client_duplicate_rows JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_max_batch CONSTANT INTEGER := 1000;
  v_submitted_rows INTEGER;
  v_total_original_rows INTEGER;
  v_payload_sha256 TEXT;
  v_claim_state TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_item JSONB;
  v_q_obj JSONB;
  v_row_paper_id UUID;
  v_effective_paper_id UUID;
  v_norm_q_type public.question_type;
  v_norm_stem TEXT;
  v_dup_fingerprint TEXT;
  v_is_dup BOOLEAN := FALSE;
  v_idx INTEGER := 0;
  v_src_row INTEGER;
  v_has_any_src_row BOOLEAN := FALSE;
  v_seen_pre_err_rows INTEGER[] := ARRAY[]::INTEGER[];
  v_seen_pre_dup_rows INTEGER[] := ARRAY[]::INTEGER[];
  v_seen_sub_rows INTEGER[] := ARRAY[]::INTEGER[];
  v_seen_batch_fingerprints TEXT[] := ARRAY[]::TEXT[];
  v_server_imported INTEGER := 0;
  v_server_failed INTEGER := 0;
  v_server_duplicates INTEGER := 0;
  v_precheck_dup INTEGER := COALESCE(p_client_duplicate_count, 0);
  v_precheck_inv INTEGER := COALESCE(p_client_invalid_count, 0);
  v_sanitized_pre_errors JSONB := '[]'::jsonb;
  v_sanitized_pre_dups JSONB := '[]'::jsonb;
  v_server_events JSONB := '[]'::jsonb;
  v_all_logs JSONB;
  v_job_id UUID;
  v_job_status TEXT;
  v_err_schema TEXT; v_err_table TEXT; v_err_constraint TEXT;
  v_e JSONB; v_row_num INTEGER; v_final_resp JSONB;
BEGIN
  IF p_operation_name NOT IN ('bulk_import_bank_questions', 'bulk_import_pyq_questions') THEN
    RAISE EXCEPTION 'Unsupported operation' USING ERRCODE = '42501';
  END IF;
  IF p_batch_id IS NULL OR p_format NOT IN ('csv', 'json') OR p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Invalid p_batch_id, format, or p_rows' USING ERRCODE = 'NP400';
  END IF;
  IF (p_client_error_rows IS NOT NULL AND jsonb_typeof(p_client_error_rows) <> 'array')
     OR (p_client_duplicate_rows IS NOT NULL AND jsonb_typeof(p_client_duplicate_rows) <> 'array') THEN
    RAISE EXCEPTION 'p_client_error_rows and p_client_duplicate_rows must be arrays' USING ERRCODE = 'NP400';
  END IF;

  v_submitted_rows := jsonb_array_length(p_rows);
  IF v_precheck_dup < 0 OR v_precheck_inv < 0 OR v_precheck_dup > v_max_batch OR v_precheck_inv > v_max_batch THEN
    RAISE EXCEPTION 'Precheck counts out of bounds' USING ERRCODE = 'NP400';
  END IF;
  v_total_original_rows := v_submitted_rows + v_precheck_dup + v_precheck_inv;
  IF v_total_original_rows < 1 OR v_total_original_rows > v_max_batch
     OR v_precheck_inv <> jsonb_array_length(COALESCE(p_client_error_rows, '[]'::jsonb))
     OR v_precheck_dup <> jsonb_array_length(COALESCE(p_client_duplicate_rows, '[]'::jsonb)) THEN
    RAISE EXCEPTION 'Batch bounds [1..1000] or client invalid/duplicate receipt array length mismatch (R5-HIGH-01)' USING ERRCODE = 'NP400';
  END IF;
  IF NOT COALESCE(p_allow_mixed_papers, FALSE) AND p_target_paper_id IS NULL THEN
    RAISE EXCEPTION 'p_target_paper_id required' USING ERRCODE = 'NP400';
  END IF;

  -- R5-HIGH-01 (1) Validate client_precheck_invalid receipts: unique 1-based row_number IN [1..total_original_rows]
  FOR v_e IN SELECT * FROM pg_catalog.jsonb_array_elements(COALESCE(p_client_error_rows, '[]'::jsonb))
  LOOP
    IF jsonb_typeof(v_e) <> 'object' THEN RAISE EXCEPTION 'Invalid precheck error object' USING ERRCODE = 'NP400'; END IF;
    BEGIN v_row_num := (v_e ->> 'row_number')::INTEGER;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Invalid precheck error row_number %', v_e ->> 'row_number' USING ERRCODE = 'NP400';
    END;
    IF v_row_num IS NULL OR v_row_num < 1 OR v_row_num > v_total_original_rows THEN
      RAISE EXCEPTION 'Precheck error row_number % out of range [1..%]', v_row_num, v_total_original_rows USING ERRCODE = 'NP400';
    END IF;
    IF v_row_num = ANY(v_seen_pre_err_rows) THEN
      RAISE EXCEPTION 'Duplicate precheck error row_number %', v_row_num USING ERRCODE = 'NP400';
    END IF;
    v_seen_pre_err_rows := array_append(v_seen_pre_err_rows, v_row_num);
    v_sanitized_pre_errors := v_sanitized_pre_errors || pg_catalog.jsonb_build_object(
      'row_number', v_row_num,
      'source', 'client_precheck_invalid',
      'row_summary', left(COALESCE(NULLIF(btrim(v_e ->> 'row_summary'), ''), 'Precheck invalid row'), 120),
      'error_reason', left(COALESCE(NULLIF(btrim(v_e ->> 'error_reason'), ''), 'Client precheck failed'), 200)
    );
  END LOOP;

  -- R5-HIGH-01 (2) Validate client_precheck_duplicate receipts: unique 1-based row_number, IN [1..total_original_rows], disjoint from precheck errors
  FOR v_e IN SELECT * FROM pg_catalog.jsonb_array_elements(COALESCE(p_client_duplicate_rows, '[]'::jsonb))
  LOOP
    IF jsonb_typeof(v_e) <> 'object' THEN RAISE EXCEPTION 'Invalid precheck duplicate object' USING ERRCODE = 'NP400'; END IF;
    BEGIN v_row_num := (v_e ->> 'row_number')::INTEGER;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Invalid precheck duplicate row_number %', v_e ->> 'row_number' USING ERRCODE = 'NP400';
    END;
    IF v_row_num IS NULL OR v_row_num < 1 OR v_row_num > v_total_original_rows THEN
      RAISE EXCEPTION 'Precheck duplicate row_number % out of range [1..%]', v_row_num, v_total_original_rows USING ERRCODE = 'NP400';
    END IF;
    IF v_row_num = ANY(v_seen_pre_dup_rows) THEN
      RAISE EXCEPTION 'Duplicate precheck duplicate row_number %', v_row_num USING ERRCODE = 'NP400';
    END IF;
    IF v_row_num = ANY(v_seen_pre_err_rows) THEN
      RAISE EXCEPTION 'Precheck duplicate row_number % overlaps precheck error row', v_row_num USING ERRCODE = 'NP400';
    END IF;
    v_seen_pre_dup_rows := array_append(v_seen_pre_dup_rows, v_row_num);
    v_sanitized_pre_dups := v_sanitized_pre_dups || pg_catalog.jsonb_build_object(
      'row_number', v_row_num,
      'source', 'client_precheck_duplicate',
      'row_summary', left(COALESCE(NULLIF(btrim(v_e ->> 'row_summary'), ''), 'Precheck duplicate row'), 120),
      'error_reason', left(COALESCE(NULLIF(btrim(v_e ->> 'error_reason'), ''), 'Client precheck skipped duplicate'), 200)
    );
  END LOOP;

  -- R5-HIGH-01 (3) Enforce exact 3-way disjoint partition {submitted} ⊔ {precheck_invalid} ⊔ {precheck_duplicate} = {1..total_original_rows}
  SELECT EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) AS r WHERE (r ? 'source_row_number'))
  INTO v_has_any_src_row;
  IF (v_precheck_inv > 0 OR v_precheck_dup > 0) AND v_submitted_rows > 0 THEN
    IF EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) AS r WHERE NOT (r ? 'source_row_number')) THEN
      RAISE EXCEPTION 'source_row_number required on all submitted rows when precheck duplicates/invalids > 0 (R5-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
  END IF;

  v_idx := 0;
  FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(p_rows)
  LOOP
    v_idx := v_idx + 1;
    IF v_has_any_src_row THEN
      BEGIN v_src_row := (v_item ->> 'source_row_number')::INTEGER;
      EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
        RAISE EXCEPTION 'Invalid source_row_number on submitted item %', v_idx USING ERRCODE = 'NP400';
      END;
      IF v_src_row IS NULL OR v_src_row < 1 OR v_src_row > v_total_original_rows THEN
        RAISE EXCEPTION 'Submitted source_row_number % out of range [1..%]', v_src_row, v_total_original_rows USING ERRCODE = 'NP400';
      END IF;
      IF v_src_row = ANY(v_seen_sub_rows) THEN
        RAISE EXCEPTION 'Duplicate submitted source_row_number %', v_src_row USING ERRCODE = 'NP400';
      END IF;
      IF v_src_row = ANY(v_seen_pre_err_rows) OR v_src_row = ANY(v_seen_pre_dup_rows) THEN
        RAISE EXCEPTION 'Submitted source_row_number % overlaps precheck invalid/duplicate receipt', v_src_row USING ERRCODE = 'NP400';
      END IF;
      v_seen_sub_rows := array_append(v_seen_sub_rows, v_src_row);
    ELSE
      v_seen_sub_rows := array_append(v_seen_sub_rows, v_idx);
    END IF;
  END LOOP;

  IF pg_catalog.current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'READ COMMITTED required' USING ERRCODE = '40001';
  END IF;
  SET LOCAL lock_timeout = '10s';

  v_payload_sha256 := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      pg_catalog.jsonb_build_object(
        'op', p_operation_name, 'target_paper_id', p_target_paper_id, 'allow_mixed', COALESCE(p_allow_mixed_papers, FALSE),
        'format', p_format, 'default_source_type', p_default_source_type, 'rows', p_rows,
        'dup', v_precheck_dup, 'inv', v_precheck_inv,
        'pre_errors', v_sanitized_pre_errors, 'pre_dups', v_sanitized_pre_dups
      )::text, 'UTF8'
    )), 'hex'
  );

  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (p_actor_id, p_operation_name, p_batch_id, v_payload_sha256, 'in_progress', pg_catalog.now() + interval '30 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256, response_jsonb INTO v_claim_state, v_existing_hash, v_existing_resp
    FROM public.admin_rpc_idempotency WHERE actor_id = p_actor_id AND operation_name = p_operation_name AND batch_id = p_batch_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Stale snapshot retry required' USING ERRCODE = '40001'; END IF;
    IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Batch ID reused with different payload' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' THEN RETURN v_existing_resp; END IF;
    RAISE EXCEPTION 'Batch in progress' USING ERRCODE = '55P03';
  END IF;

  v_idx := 0;
  FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(p_rows)
  LOOP
    v_idx := v_idx + 1;
    v_src_row := v_seen_sub_rows[v_idx];
    v_is_dup := FALSE;
    BEGIN
      v_q_obj := COALESCE(v_item -> 'question', '{}'::jsonb);
      BEGIN v_row_paper_id := NULLIF(btrim(COALESCE(v_q_obj ->> 'paper_id', '')), '')::UUID;
      EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Invalid paper_id' USING ERRCODE = 'NP400'; END;
      IF NOT COALESCE(p_allow_mixed_papers, FALSE) THEN
        IF v_row_paper_id IS NOT NULL AND v_row_paper_id <> p_target_paper_id THEN RAISE EXCEPTION 'paper_id mismatch' USING ERRCODE = 'NP400'; END IF;
        v_effective_paper_id := p_target_paper_id;
        v_q_obj := v_q_obj || pg_catalog.jsonb_build_object('paper_id', p_target_paper_id::text);
      ELSE
        IF v_row_paper_id IS NULL THEN RAISE EXCEPTION 'paper_id required' USING ERRCODE = 'NP400'; END IF;
        v_effective_paper_id := v_row_paper_id;
      END IF;

      -- R5-HIGH-01 (4) Real Server-Confirmed Duplicate Detection:
      --   Classifies as server_duplicate whenever normalized (paper_id, question_type, whitespace-collapsed lower(stem))
      --   matches an earlier accepted row in this batch OR an existing non-archived row in public.questions.
      v_norm_stem := lower(pg_catalog.regexp_replace(btrim(COALESCE(v_q_obj ->> 'stem', '')), '\s+', ' ', 'g'));
      BEGIN
        v_norm_q_type := (v_q_obj ->> 'question_type')::public.question_type;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Invalid question_type' USING ERRCODE = 'NP400';
      END;

      IF char_length(v_norm_stem) > 0 THEN
        v_dup_fingerprint := pg_catalog.encode(
          pg_catalog.sha256(pg_catalog.convert_to(
            pg_catalog.jsonb_build_object('paper_id', v_effective_paper_id, 'question_type', v_norm_q_type::text, 'stem', v_norm_stem)::text, 'UTF8'
          )), 'hex'
        );
        -- R6-CRIT-01 Shared identity lock across BOTH importer and admin_save_question_bundle / admin_set_question_status
        PERFORM public._acquire_question_identity_lock(v_effective_paper_id, v_norm_q_type, v_norm_stem);

        v_is_dup := (v_dup_fingerprint = ANY(v_seen_batch_fingerprints)) OR EXISTS (
          SELECT 1 FROM public.questions eq
          WHERE eq.paper_id = v_effective_paper_id
            AND eq.question_type = v_norm_q_type
            AND eq.status <> 'archived'::public.content_status
            AND lower(pg_catalog.regexp_replace(btrim(eq.stem), '\s+', ' ', 'g')) = v_norm_stem
        );
      END IF;

      IF v_is_dup THEN
        v_server_duplicates := v_server_duplicates + 1;
        v_server_events := v_server_events || pg_catalog.jsonb_build_object(
          'row_number', v_src_row, 'source', 'server_duplicate',
          'row_summary', 'Row ' || v_src_row, 'error_reason', 'Server confirmed duplicate question in batch or paper'
        );
      ELSE
        v_q_obj := v_q_obj || pg_catalog.jsonb_build_object('source_type', COALESCE(NULLIF(v_q_obj ->> 'source_type', ''), p_default_source_type), 'status', 'draft');
        PERFORM public.admin_save_question_bundle(
          NULL, v_q_obj, v_item -> 'options', v_item -> 'answer_key',
          CASE WHEN p_operation_name = 'bulk_import_pyq_questions' THEN (v_item -> 'pyq') ELSE NULL END, NULL
        );
        v_server_imported := v_server_imported + 1;
        IF v_dup_fingerprint IS NOT NULL THEN
          v_seen_batch_fingerprints := array_append(v_seen_batch_fingerprints, v_dup_fingerprint);
        END IF;
      END IF;
    EXCEPTION
      WHEN SQLSTATE 'NP409' THEN
        v_server_duplicates := v_server_duplicates + 1;
        v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_duplicate', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Server confirmed duplicate question across concurrent writer');
      WHEN SQLSTATE 'NP400' THEN v_server_failed := v_server_failed + 1;
        v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_error', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Row validation failed');
      WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS v_err_schema = SCHEMA_NAME, v_err_table = TABLE_NAME, v_err_constraint = CONSTRAINT_NAME;
        IF v_err_schema = 'public' AND v_err_table = 'questions' AND v_err_constraint = 'uq_questions_active_normalized_identity' THEN
          v_server_duplicates := v_server_duplicates + 1;
          v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_duplicate', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Unique normalized question identity conflict');
        ELSIF v_err_schema = 'public' AND v_err_table = 'question_options' AND v_err_constraint = 'uq_question_option_label' THEN
          v_server_failed := v_server_failed + 1;
          v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_error', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Duplicate option label');
        ELSE RAISE; END IF;
      WHEN foreign_key_violation THEN
        GET STACKED DIAGNOSTICS v_err_schema = SCHEMA_NAME, v_err_table = TABLE_NAME, v_err_constraint = CONSTRAINT_NAME;
        IF v_err_schema = 'public' AND ((v_err_table = 'questions' AND v_err_constraint IN (
             'questions_paper_id_fkey', 'questions_subject_id_fkey', 'questions_unit_id_fkey',
             'questions_topic_id_fkey', 'questions_subtopic_id_fkey', 'questions_question_bank_id_fkey', 'questions_exam_cycle_id_fkey'
           )) OR (v_err_table = 'previous_year_questions' AND v_err_constraint = 'previous_year_questions_exam_cycle_id_fkey')) THEN
          v_server_failed := v_server_failed + 1;
          v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_error', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Referenced entity missing');
        ELSE RAISE; END IF;
      WHEN OTHERS THEN RAISE;
    END;
  END LOOP;

  -- Reconciliation invariant: v_submitted_rows = v_server_imported + v_server_failed + v_server_duplicates
  v_job_status := CASE
    WHEN v_server_imported = 0 AND v_total_original_rows > 0 THEN 'failed'
    WHEN v_server_failed > 0 OR v_server_duplicates > 0 OR v_precheck_inv > 0 OR v_precheck_dup > 0 THEN 'partial'
    ELSE 'completed'
  END;

  v_all_logs := v_sanitized_pre_errors || v_sanitized_pre_dups || v_server_events;

  INSERT INTO public.question_import_jobs (
    actor_id, format, target_paper_id, total_rows, valid_rows, duplicate_rows, invalid_rows, imported_count,
    server_submitted_rows, server_failed_rows, server_duplicate_rows,
    client_precheck_duplicate_rows, client_precheck_invalid_rows, status
  )
  VALUES (
    p_actor_id, p_format, CASE WHEN COALESCE(p_allow_mixed_papers, FALSE) THEN NULL ELSE p_target_paper_id END,
    v_total_original_rows, v_server_imported, v_server_duplicates, v_server_failed, v_server_imported,
    v_submitted_rows, v_server_failed, v_server_duplicates, v_precheck_dup, v_precheck_inv, v_job_status
  )
  RETURNING id INTO v_job_id;

  IF jsonb_array_length(v_all_logs) > 0 THEN
    INSERT INTO public.question_import_errors (job_id, row_number, source, row_summary, error_reason)
    SELECT v_job_id, (e ->> 'row_number')::INTEGER, e ->> 'source', e ->> 'row_summary', e ->> 'error_reason'
    FROM pg_catalog.jsonb_array_elements(v_all_logs) AS e;
  END IF;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (p_actor_id, p_operation_name, 'question_import_jobs', v_job_id,
          pg_catalog.jsonb_build_object('batch_id', p_batch_id, 'total_original_rows', v_total_original_rows,
                                        'server_submitted_rows', v_submitted_rows, 'server_imported_count', v_server_imported,
                                        'server_failed_count', v_server_failed, 'server_duplicate_count', v_server_duplicates,
                                        'client_precheck_duplicate_rows', v_precheck_dup, 'client_precheck_invalid_rows', v_precheck_inv,
                                        'status', v_job_status));

  v_final_resp := pg_catalog.jsonb_build_object(
    'job_id', v_job_id, 'batch_id', p_batch_id, 'status', v_job_status,
    'total_rows', v_total_original_rows, 'server_submitted_rows', v_submitted_rows,
    'imported_count', v_server_imported, 'server_failed_count', v_server_failed,
    'server_duplicate_count', v_server_duplicates,
    'client_precheck_duplicate_rows', v_precheck_dup, 'client_precheck_invalid_rows', v_precheck_inv,
    'errors', v_all_logs
  );

  UPDATE public.admin_rpc_idempotency SET state = 'completed', job_id = v_job_id, response_jsonb = v_final_resp
  WHERE actor_id = p_actor_id AND operation_name = p_operation_name AND batch_id = p_batch_id;
  RETURN v_final_resp;
END;
$$;
REVOKE ALL ON FUNCTION public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, BOOLEAN) RESTRICT;
DROP FUNCTION IF EXISTS public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, BOOLEAN) RESTRICT;

CREATE OR REPLACE FUNCTION public.bulk_import_bank_questions(
  p_batch_id UUID, p_target_paper_id UUID, p_format TEXT, p_source_type TEXT,
  p_rows JSONB DEFAULT '[]'::jsonb, p_duplicate_count INTEGER DEFAULT 0,
  p_invalid_count INTEGER DEFAULT 0, p_error_rows JSONB DEFAULT '[]'::jsonb,
  p_duplicate_rows JSONB DEFAULT '[]'::jsonb, p_allow_mixed_papers BOOLEAN DEFAULT FALSE
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_source_type NOT IN ('verified_practice', 'admin_created', 'curated_learning', 'ai_generated_draft') THEN
    RAISE EXCEPTION 'Invalid bank source_type %', p_source_type USING ERRCODE = 'NP400';
  END IF;
  RETURN public._run_question_batch_import(
    v_actor_id, 'bulk_import_bank_questions', p_batch_id, p_target_paper_id, p_allow_mixed_papers,
    p_format, p_source_type, p_rows, p_duplicate_count, p_invalid_count, p_error_rows, p_duplicate_rows
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.bulk_import_pyq_questions(
  p_batch_id UUID, p_target_paper_id UUID, p_format TEXT,
  p_rows JSONB DEFAULT '[]'::jsonb, p_duplicate_count INTEGER DEFAULT 0,
  p_invalid_count INTEGER DEFAULT 0, p_error_rows JSONB DEFAULT '[]'::jsonb,
  p_duplicate_rows JSONB DEFAULT '[]'::jsonb, p_allow_mixed_papers BOOLEAN DEFAULT FALSE
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  RETURN public._run_question_batch_import(
    v_actor_id, 'bulk_import_pyq_questions', p_batch_id, p_target_paper_id, p_allow_mixed_papers,
    p_format, 'official_pyq', p_rows, p_duplicate_count, p_invalid_count, p_error_rows, p_duplicate_rows
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) TO authenticated;
REVOKE ALL ON FUNCTION public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) TO authenticated;
```

---

## Step 3 — `V1-SEC-01` (`questions` 25-Col Read, Snapshots, Sanitizer & **Complete Post-Reveal Caller Contracts**)

*(Closes **`CRITICAL-03`** with complete SQL authorization & reveal-gating bodies for all four student answer/review RPCs, alongside **`HIGH-02`** explicit column revokes.)*

```sql
-- ============================================================================
-- STEP 3A: V1-SEC-01 Table/Column Lockdown, Snapshots & Audit Targets
-- ============================================================================
REVOKE ALL (numerical_tolerance, explanation) ON TABLE public.questions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.questions FROM PUBLIC, anon;
REVOKE SELECT ON TABLE public.questions FROM PUBLIC, anon, authenticated;

-- Safe 26-col authenticated SELECT (includes non-secret match_right_labels; numerical_tolerance & explanation revoked)
GRANT SELECT (
  id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id,
  question_type, source_type, stem, secondary_stem, passage_text, match_right_labels, difficulty_level,
  marks, negative_marks, evaluation_mode, duplicated_from_id, language, source_reference,
  verification_status, status, created_by, created_at, updated_at
) ON TABLE public.questions TO authenticated;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.practice_sessions, public.practice_session_questions, public.practice_session_answers, public.pyq_attempts
FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "practice_sessions_own_insert" ON public.practice_sessions;
DROP POLICY IF EXISTS "practice_session_questions_own_insert" ON public.practice_session_questions;
DROP POLICY IF EXISTS "pyq_attempts_own" ON public.pyq_attempts;

DROP POLICY IF EXISTS "practice_sessions_own_select" ON public.practice_sessions;
CREATE POLICY "practice_sessions_own_select" ON public.practice_sessions FOR SELECT TO authenticated
  USING (auth.uid() = user_id AND public.is_account_active());

DROP POLICY IF EXISTS "practice_session_questions_own_select" ON public.practice_session_questions;
CREATE POLICY "practice_session_questions_own_select" ON public.practice_session_questions FOR SELECT TO authenticated
  USING (public.is_account_active() AND EXISTS (
    SELECT 1 FROM public.practice_sessions ps WHERE ps.id = practice_session_questions.session_id AND ps.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "practice_session_answers_own_select" ON public.practice_session_answers;
CREATE POLICY "practice_session_answers_own_select" ON public.practice_session_answers FOR SELECT TO authenticated
  USING (auth.uid() = user_id AND public.is_account_active());

DROP POLICY IF EXISTS "pyq_attempts_own_select" ON public.pyq_attempts;
CREATE POLICY "pyq_attempts_own_select" ON public.pyq_attempts FOR SELECT TO authenticated
  USING (auth.uid() = user_id AND public.is_account_active());

CREATE TABLE IF NOT EXISTS public.student_rpc_idempotency (
  user_id UUID NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN (
    'create_practice_session', 'commit_practice_answer', 'submit_practice_session',
    'submit_pyq_attempt', 'start_mock_attempt', 'submit_mock_attempt'
  )),
  idempotency_key UUID NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'expired_tombstone')),
  response_jsonb JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  hot_replay_until TIMESTAMPTZ NOT NULL DEFAULT (pg_catalog.now() + interval '30 days'),
  tombstoned_at TIMESTAMPTZ NULL,
  PRIMARY KEY (user_id, operation, idempotency_key),
  CONSTRAINT chk_student_idempotency_hot_window CHECK (hot_replay_until >= created_at + interval '30 days'),
  CONSTRAINT chk_student_idempotency_state_invariants CHECK (
    (status = 'pending' AND response_jsonb IS NULL AND tombstoned_at IS NULL)
    OR (status = 'completed' AND response_jsonb IS NOT NULL AND tombstoned_at IS NULL)
    OR (status = 'expired_tombstone' AND response_jsonb IS NULL AND tombstoned_at IS NOT NULL)
  )
);
CREATE TRIGGER trg_student_rpc_idempotency_updated_at BEFORE UPDATE ON public.student_rpc_idempotency
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.student_rpc_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.student_rpc_idempotency FROM PUBLIC, anon, authenticated;

ALTER TABLE public.practice_sessions
  ADD COLUMN IF NOT EXISTS has_question_snapshot BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS historical_reconstruction_status TEXT NOT NULL DEFAULT 'legacy_snapshot_unavailable'
    CHECK (historical_reconstruction_status IN ('complete_immutable_snapshot', 'legacy_snapshot_unavailable', 'partial_snapshot_incomplete', 'inconsistent_evidence'));

CREATE TABLE IF NOT EXISTS public.practice_session_question_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.practice_sessions (id) ON DELETE RESTRICT,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  question_type_snapshot public.question_type NOT NULL,
  stem_snapshot TEXT NOT NULL,
  secondary_stem_snapshot TEXT NULL,
  passage_text_snapshot TEXT NULL,
  options_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_right_labels_snapshot TEXT[] NULL,
  marks_snapshot NUMERIC(5,2) NOT NULL CHECK (marks_snapshot > 0),
  negative_marks_snapshot NUMERIC(5,2) NOT NULL CHECK (negative_marks_snapshot >= 0),
  evaluation_mode_snapshot TEXT NOT NULL CHECK (evaluation_mode_snapshot IN ('all_or_nothing', 'partial_credit')),
  numerical_tolerance_snapshot NUMERIC(8,4) NOT NULL DEFAULT 0 CHECK (numerical_tolerance_snapshot >= 0),
  correct_option_labels_snapshot TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  structured_answer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation_snapshot TEXT NULL,
  verified_answer_key_snapshot TEXT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT uq_practice_snapshot_session_question UNIQUE (session_id, question_id),
  CONSTRAINT uq_practice_snapshot_id_session UNIQUE (id, session_id, question_id)
);
ALTER TABLE public.practice_session_question_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.practice_session_question_snapshots FROM PUBLIC, anon, authenticated;

ALTER TABLE public.practice_session_answers
  ADD COLUMN IF NOT EXISTS is_committed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS committed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS grading_snapshot_id UUID NULL,
  ADD COLUMN IF NOT EXISTS has_question_snapshot BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS legacy_record_state TEXT NOT NULL DEFAULT 'legacy_pre_snapshot'
    CHECK (legacy_record_state IN ('snapshotted', 'legacy_pre_snapshot'));

ALTER TABLE public.practice_session_answers DROP CONSTRAINT IF EXISTS practice_session_answers_snapshot_fkey;
ALTER TABLE public.practice_session_answers
  ADD CONSTRAINT practice_session_answers_snapshot_fkey
  FOREIGN KEY (grading_snapshot_id, session_id, question_id)
  REFERENCES public.practice_session_question_snapshots (id, session_id, question_id) ON DELETE RESTRICT;

ALTER TABLE public.practice_session_answers DROP CONSTRAINT IF EXISTS chk_practice_answer_commit_snapshot_binding;
ALTER TABLE public.practice_session_answers
  ADD CONSTRAINT chk_practice_answer_commit_snapshot_binding CHECK (
    (is_committed = FALSE AND committed_at IS NULL AND (
      (legacy_record_state = 'legacy_pre_snapshot' AND has_question_snapshot = FALSE AND grading_snapshot_id IS NULL)
      OR (legacy_record_state = 'snapshotted' AND has_question_snapshot = TRUE AND grading_snapshot_id IS NOT NULL)
    ))
    OR
    (is_committed = TRUE AND committed_at IS NOT NULL AND legacy_record_state = 'snapshotted'
      AND has_question_snapshot = TRUE AND grading_snapshot_id IS NOT NULL)
  );

ALTER TABLE public.pyq_attempts
  ADD COLUMN IF NOT EXISTS grading_snapshot_id UUID NULL,
  ADD COLUMN IF NOT EXISTS has_question_snapshot BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS historical_reconstruction_status TEXT NOT NULL DEFAULT 'legacy_snapshot_unavailable'
    CHECK (historical_reconstruction_status IN ('complete_immutable_snapshot', 'legacy_snapshot_unavailable', 'inconsistent_evidence'));

CREATE TABLE IF NOT EXISTS public.pyq_attempt_question_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- R5-CRIT-01 Acyclic FK DAG (child -> parent ONLY, zero reverse circular FK on pyq_attempts!)
  attempt_id UUID NOT NULL UNIQUE REFERENCES public.pyq_attempts (id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE RESTRICT,
  question_type_snapshot public.question_type NOT NULL,
  stem_snapshot TEXT NOT NULL,
  secondary_stem_snapshot TEXT NULL,
  passage_text_snapshot TEXT NULL,
  options_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_right_labels_snapshot TEXT[] NULL,
  marks_snapshot NUMERIC(5,2) NOT NULL CHECK (marks_snapshot > 0),
  negative_marks_snapshot NUMERIC(5,2) NOT NULL CHECK (negative_marks_snapshot >= 0),
  evaluation_mode_snapshot TEXT NOT NULL CHECK (evaluation_mode_snapshot IN ('all_or_nothing', 'partial_credit')),
  numerical_tolerance_snapshot NUMERIC(8,4) NOT NULL DEFAULT 0 CHECK (numerical_tolerance_snapshot >= 0),
  correct_option_labels_snapshot TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  structured_answer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation_snapshot TEXT NULL,
  verified_answer_key_snapshot TEXT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT uq_pyq_snapshot_id_attempt_user_q UNIQUE (id, attempt_id, user_id, question_id)
);
ALTER TABLE public.pyq_attempt_question_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pyq_attempt_question_snapshots FROM PUBLIC, anon, authenticated;

-- Explicitly drop any earlier circular reverse FK before deploying DAG constraint trigger
ALTER TABLE public.pyq_attempts DROP CONSTRAINT IF EXISTS pyq_attempts_snapshot_fkey;

ALTER TABLE public.pyq_attempts DROP CONSTRAINT IF EXISTS chk_pyq_attempt_snapshot_binding;
ALTER TABLE public.pyq_attempts
  ADD CONSTRAINT chk_pyq_attempt_snapshot_binding CHECK (
    (historical_reconstruction_status = 'complete_immutable_snapshot' AND has_question_snapshot = TRUE AND grading_snapshot_id IS NOT NULL)
    OR (historical_reconstruction_status IN ('legacy_snapshot_unavailable', 'inconsistent_evidence') AND has_question_snapshot = FALSE AND grading_snapshot_id IS NULL)
  );

CREATE TABLE IF NOT EXISTS public.historical_maintenance_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),
  actor TEXT NOT NULL CHECK (char_length(btrim(actor)) > 0),
  authorization_ref TEXT NOT NULL CHECK (char_length(btrim(authorization_ref)) > 0),
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) > 0),
  retention_policy_basis TEXT NOT NULL CHECK (char_length(btrim(retention_policy_basis)) > 0),
  operation_type TEXT NOT NULL CHECK (operation_type IN ('direct_retention_purge', 'parent_cascade_purge', 'mock_attempt_retention_purge', 'pyq_attempt_retention_purge')),
  target_table TEXT NOT NULL CHECK (target_table IN ('public.practice_session_answers', 'public.test_attempts', 'public.pyq_attempts')),
  authorized_parent_session_id UUID NULL,
  authorized_parent_attempt_id UUID NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT chk_hist_maint_scope_mutual_exclusion CHECK (
    (operation_type = 'direct_retention_purge' AND target_table = 'public.practice_session_answers' AND authorized_parent_attempt_id IS NULL)
    OR (operation_type = 'parent_cascade_purge' AND target_table = 'public.practice_session_answers' AND authorized_parent_session_id IS NOT NULL AND authorized_parent_attempt_id IS NULL)
    OR (operation_type = 'mock_attempt_retention_purge' AND target_table = 'public.test_attempts' AND authorized_parent_attempt_id IS NOT NULL AND authorized_parent_session_id IS NULL)
    OR (operation_type = 'pyq_attempt_retention_purge' AND target_table = 'public.pyq_attempts' AND authorized_parent_attempt_id IS NOT NULL AND authorized_parent_session_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.historical_maintenance_audit_targets (
  audit_log_id UUID NOT NULL REFERENCES public.historical_maintenance_audit_log (id) ON DELETE RESTRICT,
  answer_id UUID NOT NULL,
  session_id UUID NOT NULL,
  operation_scope TEXT NOT NULL CHECK (operation_scope IN ('direct_retention_purge', 'parent_cascade_purge')),
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  PRIMARY KEY (audit_log_id, answer_id),
  CONSTRAINT uq_hist_maint_answer_session UNIQUE (audit_log_id, answer_id, session_id),
  CONSTRAINT chk_hist_maint_target_consumed CHECK ((consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.practice_snapshot_maintenance_audit_targets (
  audit_log_id UUID NOT NULL REFERENCES public.historical_maintenance_audit_log (id) ON DELETE RESTRICT,
  snapshot_id UUID NOT NULL,
  session_id UUID NOT NULL,
  operation_scope TEXT NOT NULL CHECK (operation_scope = 'parent_cascade_purge'),
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  PRIMARY KEY (audit_log_id, snapshot_id),
  CONSTRAINT uq_practice_snap_maint_pair UNIQUE (audit_log_id, snapshot_id, session_id),
  CONSTRAINT chk_practice_snap_maint_consumed CHECK ((consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL))
);

ALTER TABLE public.historical_maintenance_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historical_maintenance_audit_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_snapshot_maintenance_audit_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.historical_maintenance_audit_log, public.historical_maintenance_audit_targets, public.practice_snapshot_maintenance_audit_targets
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_committed_practice_answer_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_consumed_answer_id UUID;
BEGIN
  IF OLD.is_committed IS DISTINCT FROM TRUE THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.submitted_answer IS DISTINCT FROM OLD.submitted_answer OR NEW.is_answered IS DISTINCT FROM OLD.is_answered
       OR NEW.is_committed IS DISTINCT FROM OLD.is_committed OR NEW.committed_at IS DISTINCT FROM OLD.committed_at
       OR NEW.is_correct IS DISTINCT FROM OLD.is_correct OR NEW.marks_awarded IS DISTINCT FROM OLD.marks_awarded
       OR NEW.response_time_seconds IS DISTINCT FROM OLD.response_time_seconds
       OR NEW.grading_snapshot_id IS DISTINCT FROM OLD.grading_snapshot_id
       OR NEW.has_question_snapshot IS DISTINCT FROM OLD.has_question_snapshot
       OR NEW.legacy_record_state IS DISTINCT FROM OLD.legacy_record_state
       OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.session_id IS DISTINCT FROM OLD.session_id OR NEW.question_id IS DISTINCT FROM OLD.question_id THEN
      RAISE EXCEPTION 'Committed practice answer is immutable' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  UPDATE public.historical_maintenance_audit_targets t SET consumed = TRUE, consumed_at = pg_catalog.now()
  FROM public.historical_maintenance_audit_log a
  WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
    AND a.target_table = 'public.practice_session_answers' AND a.operation_type IN ('direct_retention_purge', 'parent_cascade_purge')
    AND (a.operation_type <> 'parent_cascade_purge' OR a.authorized_parent_session_id = OLD.session_id)
    AND t.operation_scope = a.operation_type AND t.answer_id = OLD.id AND t.session_id = OLD.session_id AND t.consumed = FALSE
  RETURNING t.answer_id INTO v_consumed_answer_id;
  IF v_consumed_answer_id IS NULL THEN RAISE EXCEPTION 'Committed answer deletion denied' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_practice_question_snapshot_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_consumed_snapshot_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'Practice snapshots immutable' USING ERRCODE = '42501'; END IF;
  UPDATE public.practice_snapshot_maintenance_audit_targets t SET consumed = TRUE, consumed_at = pg_catalog.now()
  FROM public.historical_maintenance_audit_log a
  WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
    AND a.target_table = 'public.practice_session_answers' AND a.operation_type = 'parent_cascade_purge'
    AND a.authorized_parent_session_id = OLD.session_id AND t.operation_scope = 'parent_cascade_purge'
    AND t.snapshot_id = OLD.id AND t.session_id = OLD.session_id AND t.consumed = FALSE
  RETURNING t.snapshot_id INTO v_consumed_snapshot_id;
  IF v_consumed_snapshot_id IS NULL THEN RAISE EXCEPTION 'Practice snapshot delete denied (CR-08)' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_guard_committed_practice_answer_immutability BEFORE UPDATE OR DELETE ON public.practice_session_answers
  FOR EACH ROW EXECUTE FUNCTION public.guard_committed_practice_answer_immutability();
CREATE TRIGGER trg_guard_practice_question_snapshot_immutability BEFORE UPDATE OR DELETE ON public.practice_session_question_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.guard_practice_question_snapshot_immutability();

CREATE TABLE IF NOT EXISTS public.pyq_maintenance_audit_targets (
  audit_log_id UUID NOT NULL REFERENCES public.historical_maintenance_audit_log (id) ON DELETE RESTRICT,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('pyq_attempt', 'pyq_snapshot')),
  attempt_id UUID NOT NULL,
  target_row_id TEXT NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  PRIMARY KEY (audit_log_id, target_kind, target_row_id),
  CONSTRAINT chk_pyq_maint_consumed CHECK ((consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL))
);
ALTER TABLE public.pyq_maintenance_audit_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pyq_maintenance_audit_targets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_pyq_attempt_and_snapshot_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_kind TEXT;
  v_attempt_id UUID;
  v_consumed_row TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Historical PYQ records and snapshots are strictly immutable (R4-CRITICAL-01)' USING ERRCODE = '42501';
  END IF;
  IF TG_TABLE_NAME = 'pyq_attempts' THEN v_kind := 'pyq_attempt'; v_attempt_id := OLD.id;
  ELSE v_kind := 'pyq_snapshot'; v_attempt_id := OLD.attempt_id; END IF;

  UPDATE public.pyq_maintenance_audit_targets t SET consumed = TRUE, consumed_at = pg_catalog.now()
  FROM public.historical_maintenance_audit_log a
  WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
    AND a.operation_type = 'pyq_attempt_retention_purge' AND a.target_table = 'public.pyq_attempts'
    AND a.authorized_parent_attempt_id = v_attempt_id AND t.target_kind = v_kind
    AND t.attempt_id = v_attempt_id AND t.target_row_id = OLD.id::text AND t.consumed = FALSE
  RETURNING t.target_row_id INTO v_consumed_row;
  IF v_consumed_row IS NULL THEN RAISE EXCEPTION 'PYQ historical deletion denied' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_guard_pyq_attempt_immutability BEFORE UPDATE OR DELETE ON public.pyq_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_pyq_attempt_and_snapshot_immutability();
CREATE TRIGGER trg_guard_pyq_snapshot_immutability BEFORE UPDATE OR DELETE ON public.pyq_attempt_question_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.guard_pyq_attempt_and_snapshot_immutability();

-- R5-CRIT-01 Commit-Time 1:1 PYQ Snapshot Parity (Replaces Circular FK Without Weakening Integrity!)
--   Audited Policy B Deletion Order (1 TX):
--     1. Insert historical_maintenance_audit_log ('pyq_attempt_retention_purge') + 2 pyq_maintenance_audit_targets ('pyq_snapshot' + 'pyq_attempt')
--     2. DELETE FROM public.pyq_attempt_question_snapshots WHERE attempt_id = v_attempt_id; (Child first!)
--     3. DELETE FROM public.pyq_attempts WHERE id = v_attempt_id;                            (Parent second — passes ON DELETE RESTRICT!)
--     4. COMMIT checks parity below: passes when both gone, aborts 23514 if attempt still exists without snapshot!
CREATE OR REPLACE FUNCTION public.verify_pyq_attempt_snapshot_parity()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_target_attempt_id UUID;
  v_attempt public.pyq_attempts%ROWTYPE;
  v_snap_match BOOLEAN := FALSE;
BEGIN
  IF TG_TABLE_NAME = 'pyq_attempts' THEN v_target_attempt_id := COALESCE(NEW.id, OLD.id);
  ELSIF TG_TABLE_NAME = 'pyq_attempt_question_snapshots' THEN v_target_attempt_id := COALESCE(NEW.attempt_id, OLD.attempt_id);
  ELSE RAISE EXCEPTION 'Unexpected table % for verify_pyq_attempt_snapshot_parity', TG_TABLE_NAME USING ERRCODE = '42501'; END IF;

  IF v_target_attempt_id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO v_attempt FROM public.pyq_attempts WHERE id = v_target_attempt_id;
  IF NOT FOUND THEN RETURN NULL; END IF; -- Audited child-then-parent delete succeeds cleanly at COMMIT

  IF v_attempt.historical_reconstruction_status = 'complete_immutable_snapshot' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.pyq_attempt_question_snapshots s
      WHERE s.attempt_id = v_attempt.id
        AND s.id = v_attempt.grading_snapshot_id
        AND s.user_id = v_attempt.user_id
        AND s.question_id = v_attempt.question_id
    ) INTO v_snap_match;
    IF NOT v_snap_match THEN
      RAISE EXCEPTION 'PYQ attempt % snapshot parity failure at COMMIT (R5-CRIT-01)', v_attempt.id USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_verify_pyq_attempt_snapshot_parity ON public.pyq_attempts;
DROP TRIGGER IF EXISTS trg_verify_pyq_snap_parity ON public.pyq_attempt_question_snapshots;
CREATE CONSTRAINT TRIGGER trg_verify_pyq_attempt_snapshot_parity
  AFTER INSERT OR UPDATE ON public.pyq_attempts
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_pyq_attempt_snapshot_parity();
CREATE CONSTRAINT TRIGGER trg_verify_pyq_snap_parity
  AFTER INSERT OR UPDATE OR DELETE ON public.pyq_attempt_question_snapshots
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_pyq_attempt_snapshot_parity();

-- R6-CRIT-02: Snapshot-Only Practice Session Presentation RPC (Zero Mutable Live Fallback!)
--   * Complete snapshot -> returns frozen options_snapshot & match_right_labels_snapshot (zero keys)
--   * Active/paused session missing snapshot -> FAIL CLOSED (23514)
--   * Finalized legacy session missing snapshot -> returns explicit LEGACY_SNAPSHOT_UNAVAILABLE with NULL prompt/options (zero mutable reads)
DROP FUNCTION IF EXISTS public.get_practice_session_presentation(UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.get_practice_session_presentation(p_session_id UUID)
RETURNS TABLE (
  question_id UUID,
  sort_order INTEGER,
  snapshot_status TEXT,
  question_type public.question_type,
  stem TEXT,
  secondary_stem TEXT,
  passage_text TEXT,
  options_snapshot JSONB,
  match_right_labels TEXT[],
  marks NUMERIC(5,2),
  negative_marks NUMERIC(5,2),
  evaluation_mode TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_user_id UUID := auth.uid(); v_session public.practice_sessions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Practice session not found or access denied' USING ERRCODE = '42501'; END IF;

  IF v_session.has_question_snapshot = TRUE AND v_session.historical_reconstruction_status = 'complete_immutable_snapshot' THEN
    RETURN QUERY
    SELECT psqs.question_id, psqs.sort_order, 'COMPLETE_IMMUTABLE_SNAPSHOT'::TEXT AS snapshot_status,
           psqs.question_type_snapshot, psqs.stem_snapshot,
           psqs.secondary_stem_snapshot, psqs.passage_text_snapshot, psqs.options_snapshot,
           psqs.match_right_labels_snapshot, psqs.marks_snapshot, psqs.negative_marks_snapshot,
           psqs.evaluation_mode_snapshot
    FROM public.practice_session_question_snapshots psqs
    WHERE psqs.session_id = p_session_id
    ORDER BY psqs.sort_order ASC, psqs.question_id ASC;
  ELSIF v_session.status IN ('active', 'paused') THEN
    RAISE EXCEPTION 'Active practice session % missing immutable presentation snapshot (R6-CRIT-02)', p_session_id USING ERRCODE = '23514';
  ELSE
    RETURN QUERY
    SELECT psq.question_id, psq.sort_order,
           upper(COALESCE(NULLIF(v_session.historical_reconstruction_status, ''), 'legacy_snapshot_unavailable'))::TEXT AS snapshot_status,
           NULL::public.question_type, NULL::TEXT, NULL::TEXT, NULL::TEXT,
           '[]'::jsonb, NULL::TEXT[], NULL::NUMERIC(5,2), NULL::NUMERIC(5,2), NULL::TEXT
    FROM public.practice_session_questions psq
    WHERE psq.session_id = p_session_id
    ORDER BY psq.sort_order ASC, psq.question_id ASC;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.get_practice_session_presentation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_practice_session_presentation(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.sanitize_student_structured_answer(
  p_question_type public.question_type, p_raw JSONB, p_reveal_allowed BOOLEAN DEFAULT FALSE
)
RETURNS JSONB LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE WHEN COALESCE(p_reveal_allowed, FALSE) IS DISTINCT FROM TRUE THEN '{}'::jsonb
  ELSE CASE p_question_type
    WHEN 'single_correct' THEN '{}'::jsonb WHEN 'multiple_correct' THEN '{}'::jsonb
    WHEN 'assertion_reason' THEN '{}'::jsonb WHEN 'statement_based' THEN '{}'::jsonb
    WHEN 'comprehension' THEN '{}'::jsonb WHEN 'data_interpretation' THEN '{}'::jsonb
    WHEN 'match_following' THEN
      CASE WHEN jsonb_typeof(p_raw -> 'pairs') = 'object' THEN jsonb_build_object('pairs', p_raw -> 'pairs') ELSE '{}'::jsonb END
    WHEN 'sequence_ordering' THEN
      CASE WHEN jsonb_typeof(p_raw -> 'sequence') = 'array'
           THEN jsonb_build_object('sequence', (SELECT COALESCE(jsonb_agg(val), '[]'::jsonb) FROM jsonb_array_elements_text(p_raw -> 'sequence') AS val))
           ELSE '{}'::jsonb END
    WHEN 'numerical' THEN
      CASE
        WHEN (p_raw ? 'value') AND jsonb_typeof(p_raw -> 'value') = 'number' THEN jsonb_build_object('value', p_raw -> 'value')
        WHEN (p_raw ? 'value') AND jsonb_typeof(p_raw -> 'value') = 'string' AND (p_raw ->> 'value') ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$'
        THEN jsonb_build_object('value', (p_raw ->> 'value')::NUMERIC) ELSE '{}'::jsonb END
    ELSE '{}'::jsonb
  END END;
$$;
REVOKE ALL ON FUNCTION public.sanitize_student_structured_answer(public.question_type, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;
```

### 3.3 Complete Post-Reveal Caller Contracts (`CRITICAL-03` Closed)
```sql
-- ============================================================================
-- 3.3A submit_pyq_attempt(...) — Idempotent Class 3 Snapshot Capture + Frozen Grading + Reveal
-- ============================================================================
DROP FUNCTION IF EXISTS public.submit_pyq_attempt(UUID, JSONB, INTEGER) RESTRICT;
DROP FUNCTION IF EXISTS public.submit_pyq_attempt(UUID, JSONB, UUID, INTEGER) RESTRICT;

CREATE OR REPLACE FUNCTION public.submit_pyq_attempt(
  p_question_id UUID,
  p_submitted_answer JSONB,
  p_idempotency_key UUID,
  p_time_spent_seconds INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_q RECORD;
  v_key RECORD;
  v_options_snapshot JSONB := '[]'::jsonb;
  v_payload_sha256 TEXT;
  v_claim_status TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_is_correct BOOLEAN := FALSE;
  v_marks NUMERIC(5,2) := 0;
  v_tol NUMERIC(8,4);
  v_eval_mode TEXT;
  v_sub_num NUMERIC; v_exp_num NUMERIC;
  v_exp_cnt INTEGER := 0; v_sub_cnt INTEGER := 0; v_match_cnt INTEGER := 0;
  v_sub_seq TEXT[]; v_exp_seq TEXT[];
  v_sub_lbls TEXT[]; v_exp_lbls TEXT[];
  v_correct_sel INTEGER := 0; v_wrong_sel INTEGER := 0;
  v_attempt_id UUID := gen_random_uuid();
  v_snap_id UUID := gen_random_uuid();
  v_resp JSONB;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'Forbidden: active authenticated account required' USING ERRCODE = '42501';
  END IF;
  IF p_question_id IS NULL OR p_idempotency_key IS NULL OR COALESCE(p_time_spent_seconds, 0) < 0 THEN
    RAISE EXCEPTION 'Valid p_question_id, p_idempotency_key, and non-negative p_time_spent_seconds required' USING ERRCODE = 'NP400';
  END IF;

  v_payload_sha256 := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      pg_catalog.jsonb_build_object('question_id', p_question_id, 'submitted_answer', COALESCE(p_submitted_answer, '{}'::jsonb))::text, 'UTF8'
    )), 'hex'
  );

  -- 1. Claim-first idempotency ledger entry BEFORE Class 3 FOR SHARE locks (no lock cycle across classes)
  INSERT INTO public.student_rpc_idempotency (user_id, operation, idempotency_key, payload_sha256, status)
  VALUES (v_user_id, 'submit_pyq_attempt', p_idempotency_key, v_payload_sha256, 'pending')
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING RETURNING status INTO v_claim_status;
  IF NOT FOUND THEN
    SELECT status, payload_sha256, response_jsonb INTO v_claim_status, v_existing_hash, v_existing_resp
    FROM public.student_rpc_idempotency WHERE user_id = v_user_id AND operation = 'submit_pyq_attempt' AND idempotency_key = p_idempotency_key;
    IF NOT FOUND THEN RAISE EXCEPTION 'Retry required' USING ERRCODE = '40001'; END IF;
    IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Idempotency payload mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_status = 'completed' THEN RETURN v_existing_resp; END IF;
    IF v_claim_status = 'expired_tombstone' THEN RAISE EXCEPTION 'Idempotency tombstone expired' USING ERRCODE = 'NP410'; END IF;
    RAISE EXCEPTION 'Attempt submission in progress' USING ERRCODE = '55P03';
  END IF;

  -- 2. Class 3 Canonical Ascending Consistent Locks (questions -> question_options -> question_answer_keys FOR SHARE)
  --    Requires V1-SEC-02 direct DML revokes so concurrent Admin updates serialize cleanly before snapshot freeze.
  SELECT * INTO v_q FROM public.questions WHERE id = p_question_id ORDER BY id ASC FOR SHARE;
  IF NOT FOUND OR (v_q.status IS DISTINCT FROM 'published'::public.content_status AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Question not found or unpublished' USING ERRCODE = 'NP400';
  END IF;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', qo.id,
        'option_label', qo.option_label,
        'option_text', qo.option_text,
        'sort_order', qo.sort_order
      ) ORDER BY qo.sort_order ASC, qo.id ASC
    ),
    '[]'::jsonb
  )
  INTO v_options_snapshot
  FROM (
    SELECT id, option_label, option_text, sort_order
    FROM public.question_options
    WHERE question_id = p_question_id
    ORDER BY question_id ASC, id ASC
    FOR SHARE
  ) qo;

  SELECT * INTO v_key FROM public.question_answer_keys WHERE question_id = p_question_id ORDER BY question_id ASC FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Answer key unavailable' USING ERRCODE = 'NP400'; END IF;

  v_eval_mode := COALESCE(NULLIF(v_q.evaluation_mode, ''), 'all_or_nothing');
  v_tol := GREATEST(COALESCE(v_q.numerical_tolerance, 0), COALESCE((v_key.structured_answer ->> 'tolerance')::NUMERIC, 0));

  -- 3. Authoritative 9-format server grading computed strictly from frozen snapshot variables
  IF v_q.question_type = 'numerical' THEN
    IF btrim(COALESCE(p_submitted_answer ->> 'value', '')) ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$'
       AND btrim(COALESCE(v_key.structured_answer ->> 'value', '')) ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' THEN
      v_sub_num := (p_submitted_answer ->> 'value')::NUMERIC;
      v_exp_num := (v_key.structured_answer ->> 'value')::NUMERIC;
      v_is_correct := abs(v_sub_num - v_exp_num) <= v_tol;
    END IF;
    v_marks := CASE WHEN v_is_correct THEN v_q.marks WHEN COALESCE(v_q.negative_marks, 0) > 0 THEN -1 * v_q.negative_marks ELSE 0 END;
  ELSIF v_q.question_type = 'match_following' THEN
    SELECT COUNT(*) INTO v_exp_cnt FROM pg_catalog.jsonb_each_text(COALESCE(v_key.structured_answer -> 'pairs', '{}'::jsonb));
    SELECT COUNT(*) INTO v_sub_cnt FROM pg_catalog.jsonb_each_text(COALESCE(p_submitted_answer -> 'pairs', '{}'::jsonb));
    SELECT COUNT(*) INTO v_match_cnt
    FROM pg_catalog.jsonb_each_text(COALESCE(v_key.structured_answer -> 'pairs', '{}'::jsonb)) e
    JOIN pg_catalog.jsonb_each_text(COALESCE(p_submitted_answer -> 'pairs', '{}'::jsonb)) s
      ON upper(btrim(s.key)) = upper(btrim(e.key)) AND upper(btrim(s.value)) = upper(btrim(e.value));
    v_is_correct := (v_exp_cnt > 0 AND v_exp_cnt = v_sub_cnt AND v_match_cnt = v_exp_cnt);
    v_marks := CASE WHEN v_is_correct THEN v_q.marks WHEN COALESCE(v_q.negative_marks, 0) > 0 THEN -1 * v_q.negative_marks ELSE 0 END;
  ELSIF v_q.question_type = 'sequence_ordering' THEN
    SELECT ARRAY(SELECT upper(btrim(v)) FROM pg_catalog.jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(v_key.structured_answer -> 'sequence') = 'array' AND jsonb_array_length(v_key.structured_answer -> 'sequence') > 0
           THEN v_key.structured_answer -> 'sequence' ELSE to_jsonb(COALESCE(v_key.correct_option_labels, ARRAY[]::TEXT[])) END
    ) WITH ORDINALITY AS t(v, ord) ORDER BY ord) INTO v_exp_seq;
    SELECT ARRAY(SELECT upper(btrim(v)) FROM pg_catalog.jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(p_submitted_answer -> 'sequence') = 'array' THEN p_submitted_answer -> 'sequence' ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS t(v, ord) ORDER BY ord) INTO v_sub_seq;
    v_is_correct := (COALESCE(array_length(v_exp_seq, 1), 0) > 0 AND v_sub_seq = v_exp_seq);
    v_marks := CASE WHEN v_is_correct THEN v_q.marks WHEN COALESCE(v_q.negative_marks, 0) > 0 THEN -1 * v_q.negative_marks ELSE 0 END;
  ELSE
    SELECT ARRAY(SELECT DISTINCT upper(btrim(x)) FROM pg_catalog.jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(p_submitted_answer -> 'selected_labels') = 'array' THEN p_submitted_answer -> 'selected_labels' ELSE '[]'::jsonb END
    ) x WHERE NULLIF(btrim(x), '') IS NOT NULL ORDER BY 1) INTO v_sub_lbls;
    SELECT ARRAY(SELECT DISTINCT upper(btrim(x)) FROM unnest(COALESCE(v_key.correct_option_labels, ARRAY[]::TEXT[])) x
      WHERE NULLIF(btrim(x), '') IS NOT NULL ORDER BY 1) INTO v_exp_lbls;
    IF v_q.question_type = 'multiple_correct' AND v_eval_mode = 'partial_credit' AND COALESCE(array_length(v_exp_lbls, 1), 0) > 0 THEN
      SELECT COUNT(*) FILTER (WHERE s = ANY(v_exp_lbls)), COUNT(*) FILTER (WHERE NOT (s = ANY(v_exp_lbls)))
      INTO v_correct_sel, v_wrong_sel FROM unnest(v_sub_lbls) s;
      IF v_wrong_sel > 0 THEN
        v_is_correct := FALSE;
        v_marks := CASE WHEN COALESCE(v_q.negative_marks, 0) > 0 THEN -1 * v_q.negative_marks ELSE 0 END;
      ELSIF v_correct_sel = array_length(v_exp_lbls, 1) THEN
        v_is_correct := TRUE; v_marks := ROUND(v_q.marks, 2);
      ELSIF v_correct_sel > 0 THEN
        v_is_correct := FALSE; v_marks := LEAST(v_q.marks, ROUND((v_q.marks * v_correct_sel::NUMERIC) / array_length(v_exp_lbls, 1), 2));
      END IF;
    ELSE
      v_is_correct := (COALESCE(array_length(v_exp_lbls, 1), 0) > 0 AND v_sub_lbls = v_exp_lbls);
      v_marks := CASE WHEN v_is_correct THEN v_q.marks WHEN COALESCE(v_q.negative_marks, 0) > 0 THEN -1 * v_q.negative_marks ELSE 0 END;
    END IF;
  END IF;

  -- 4. Atomically persist pyq_attempts + immutable pyq_attempt_question_snapshots (verified at COMMIT via DEFERRABLE trigger)
  INSERT INTO public.pyq_attempts (
    id, user_id, question_id, submitted_answer, is_correct, marks_awarded, time_spent_seconds,
    grading_snapshot_id, has_question_snapshot, historical_reconstruction_status
  )
  VALUES (
    v_attempt_id, v_user_id, p_question_id, COALESCE(p_submitted_answer, '{}'::jsonb),
    v_is_correct, v_marks, GREATEST(0, COALESCE(p_time_spent_seconds, 0)),
    v_snap_id, TRUE, 'complete_immutable_snapshot'
  );

  INSERT INTO public.pyq_attempt_question_snapshots (
    id, attempt_id, user_id, question_id, question_type_snapshot, stem_snapshot, secondary_stem_snapshot,
    passage_text_snapshot, options_snapshot, match_right_labels_snapshot, marks_snapshot, negative_marks_snapshot,
    evaluation_mode_snapshot, numerical_tolerance_snapshot, correct_option_labels_snapshot,
    structured_answer_snapshot, explanation_snapshot, verified_answer_key_snapshot
  )
  VALUES (
    v_snap_id, v_attempt_id, v_user_id, p_question_id, v_q.question_type, v_q.stem, v_q.secondary_stem,
    v_q.passage_text, v_options_snapshot, v_q.match_right_labels, v_q.marks, v_q.negative_marks,
    v_eval_mode, v_tol, COALESCE(v_key.correct_option_labels, ARRAY[]::TEXT[]),
    COALESCE(v_key.structured_answer, '{}'::jsonb), v_key.explanation, v_key.verified_answer_key
  );

  -- Caller Gate Proved: Attempt & immutable snapshot just recorded -> p_reveal_allowed := TRUE (0 tolerance bounds emitted!)
  v_resp := pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt_id,
    'snapshot_id', v_snap_id,
    'snapshot_status', 'COMPLETE_IMMUTABLE_SNAPSHOT',
    'match_right_labels', v_q.match_right_labels,
    'is_correct', v_is_correct,
    'marks_awarded', v_marks,
    'correct_option_labels', COALESCE(v_key.correct_option_labels, ARRAY[]::TEXT[]),
    'structured_answer', public.sanitize_student_structured_answer(v_q.question_type, v_key.structured_answer, TRUE),
    'explanation', v_key.explanation,
    'verified_answer_key', v_key.verified_answer_key
  );

  UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
  WHERE user_id = v_user_id AND operation = 'submit_pyq_attempt' AND idempotency_key = p_idempotency_key;
  RETURN v_resp;
END;
$$;

-- ============================================================================
-- 3.3B get_pyq_solution(...) — Strictly Reads Frozen Attempt Snapshot (R4-CRITICAL-01)
--      Zero Fallback to Mutable Live question_answer_keys!
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_pyq_solution(UUID) RESTRICT;
DROP FUNCTION IF EXISTS public.get_pyq_solution(UUID, UUID) RESTRICT;

CREATE OR REPLACE FUNCTION public.get_pyq_solution(
  p_question_id UUID,
  p_attempt_id UUID DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_attempt public.pyq_attempts%ROWTYPE;
  v_snap public.pyq_attempt_question_snapshots%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'Forbidden: active account required' USING ERRCODE = '42501';
  END IF;

  IF p_attempt_id IS NOT NULL THEN
    SELECT * INTO v_attempt
    FROM public.pyq_attempts
    WHERE id = p_attempt_id
      AND (p_question_id IS NULL OR question_id = p_question_id)
      AND (user_id = v_user_id OR public.is_admin());
  ELSE
    SELECT * INTO v_attempt
    FROM public.pyq_attempts
    WHERE user_id = v_user_id AND question_id = p_question_id
    ORDER BY attempted_at DESC, created_at DESC, id DESC
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Answer key locked until you submit a PYQ attempt' USING ERRCODE = '42501';
  END IF;

  IF v_attempt.historical_reconstruction_status = 'complete_immutable_snapshot'
     AND v_attempt.has_question_snapshot = TRUE
     AND v_attempt.grading_snapshot_id IS NOT NULL THEN
    SELECT * INTO v_snap
    FROM public.pyq_attempt_question_snapshots
    WHERE id = v_attempt.grading_snapshot_id AND attempt_id = v_attempt.id;

    IF FOUND THEN
      RETURN pg_catalog.jsonb_build_object(
        'attempt_id', v_attempt.id,
        'question_id', v_attempt.question_id,
        'snapshot_status', 'COMPLETE_IMMUTABLE_SNAPSHOT',
        'submitted_answer', v_attempt.submitted_answer,
        'is_correct', v_attempt.is_correct,
        'marks_awarded', v_attempt.marks_awarded,
        'correct_option_labels', v_snap.correct_option_labels_snapshot,
        'structured_answer', public.sanitize_student_structured_answer(v_snap.question_type_snapshot, v_snap.structured_answer_snapshot, TRUE),
        'explanation', v_snap.explanation_snapshot,
        'verified_answer_key', v_snap.verified_answer_key_snapshot
      );
    END IF;
  END IF;

  -- Legacy or incomplete attempt: NEVER fall back to mutable live questions/question_answer_keys!
  -- Stored student submitted_answer, is_correct, and marks_awarded stay preserved verbatim.
  RETURN pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt.id,
    'question_id', v_attempt.question_id,
    'snapshot_status', upper(COALESCE(NULLIF(v_attempt.historical_reconstruction_status, ''), 'legacy_snapshot_unavailable')),
    'submitted_answer', v_attempt.submitted_answer,
    'is_correct', v_attempt.is_correct,
    'marks_awarded', v_attempt.marks_awarded,
    'correct_option_labels', '[]'::jsonb,
    'structured_answer', '{}'::jsonb,
    'explanation', NULL,
    'verified_answer_key', NULL
  );
END;
$$;

-- ============================================================================
-- 3.3C get_practice_session_review(...) — Strict Ownership, Commit/Submit Gate
--      & Snapshot-Only Sourcing (R4-CRITICAL-01: ZERO Mutable Live Fallback!)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_practice_session_review(UUID) RESTRICT;

CREATE OR REPLACE FUNCTION public.get_practice_session_review(p_session_id UUID)
RETURNS TABLE (
  question_id UUID,
  snapshot_status TEXT,
  correct_option_labels TEXT[],
  structured_answer JSONB,
  explanation TEXT,
  verified_answer_key TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session public.practice_sessions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'Forbidden: active account required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Practice session not found or access denied' USING ERRCODE = '42501'; END IF;

  IF v_session.has_question_snapshot = TRUE
     AND v_session.historical_reconstruction_status = 'complete_immutable_snapshot' THEN
    -- Serve strictly from frozen practice_session_question_snapshots!
    RETURN QUERY
    SELECT
      psqs.question_id,
      'COMPLETE_IMMUTABLE_SNAPSHOT'::TEXT AS snapshot_status,
      psqs.correct_option_labels_snapshot,
      public.sanitize_student_structured_answer(psqs.question_type_snapshot, psqs.structured_answer_snapshot, TRUE),
      psqs.explanation_snapshot,
      psqs.verified_answer_key_snapshot
    FROM public.practice_session_question_snapshots psqs
    LEFT JOIN public.practice_session_answers psa
      ON psa.session_id = psqs.session_id AND psa.question_id = psqs.question_id
    WHERE psqs.session_id = p_session_id
      AND (
        v_session.status IN ('submitted', 'expired')
        OR (v_session.reveal_policy = 'immediate' AND COALESCE(psa.is_committed, FALSE) = TRUE)
      );
  ELSE
    -- Legacy / partial / inconsistent cohort: NEVER read mutable live questions or question_answer_keys!
    -- Uncommitted 'on_submit' sessions remain strictly empty; finalized/committed slots report explicit unavailability.
    RETURN QUERY
    SELECT
      psq.question_id,
      upper(COALESCE(NULLIF(v_session.historical_reconstruction_status, ''), 'legacy_snapshot_unavailable'))::TEXT AS snapshot_status,
      ARRAY[]::TEXT[] AS correct_option_labels,
      '{}'::jsonb AS structured_answer,
      NULL::TEXT AS explanation,
      NULL::TEXT AS verified_answer_key
    FROM public.practice_session_questions psq
    LEFT JOIN public.practice_session_answers psa
      ON psa.session_id = psq.session_id AND psa.question_id = psq.question_id
    WHERE psq.session_id = p_session_id
      AND (
        v_session.status IN ('submitted', 'expired')
        OR (v_session.reveal_policy = 'immediate' AND COALESCE(psa.is_committed, FALSE) = TRUE)
      );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_pyq_attempt(UUID, JSONB, UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_pyq_attempt(UUID, JSONB, UUID, INTEGER) TO authenticated;
REVOKE ALL ON FUNCTION public.get_pyq_solution(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pyq_solution(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.get_practice_session_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_practice_session_review(UUID) TO authenticated;

-- ============================================================================
-- 3.3D create_practice_session(...) — R6-CRIT-02 Atomic Class 3 Snapshot Capture
--      Captures practice_session_question_snapshots (incl. match_right_labels_snapshot)
-- ============================================================================
DROP FUNCTION IF EXISTS public.create_practice_session(TEXT, TEXT, UUID[], UUID, TEXT, BOOLEAN, INTEGER, JSONB) RESTRICT;

CREATE OR REPLACE FUNCTION public.create_practice_session(
  p_practice_mode TEXT,
  p_title TEXT,
  p_question_ids UUID[],
  p_idempotency_key UUID,
  p_reveal_policy TEXT DEFAULT 'on_submit',
  p_is_timed BOOLEAN DEFAULT FALSE,
  p_time_limit_seconds INTEGER DEFAULT NULL,
  p_config JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_title TEXT := NULLIF(btrim(COALESCE(p_title, '')), '');
  v_q_ids UUID[];
  v_q_count INTEGER := 0;
  v_locked_q_cnt INTEGER := 0;
  v_locked_key_cnt INTEGER := 0;
  v_bad_q_cnt INTEGER := 0;
  v_max_marks NUMERIC(7,2) := 0;
  v_expires_at TIMESTAMPTZ := NULL;
  v_payload_sha256 TEXT;
  v_claim_status TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_session_id UUID := gen_random_uuid();
  v_resp JSONB;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'Forbidden: active authenticated account required' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR v_title IS NULL THEN
    RAISE EXCEPTION 'p_idempotency_key and non-empty p_title required' USING ERRCODE = 'NP400';
  END IF;
  IF p_practice_mode NOT IN ('topic', 'unit', 'paper', 'mixed', 'daily', 'custom', 'weak_topic', 'revision') THEN
    RAISE EXCEPTION 'Invalid practice_mode %', p_practice_mode USING ERRCODE = 'NP400';
  END IF;
  IF p_reveal_policy NOT IN ('immediate', 'on_submit') THEN
    RAISE EXCEPTION 'Invalid reveal_policy %', p_reveal_policy USING ERRCODE = 'NP400';
  END IF;
  IF COALESCE(p_is_timed, FALSE) AND (p_time_limit_seconds IS NULL OR p_time_limit_seconds < 60) THEN
    RAISE EXCEPTION 'Timed session requires p_time_limit_seconds >= 60' USING ERRCODE = 'NP400';
  END IF;

  -- Preserve caller sort order while deduplicating question IDs
  SELECT ARRAY(
    SELECT u.q_id
    FROM (SELECT q_id, MIN(ord) AS first_ord FROM unnest(COALESCE(p_question_ids, ARRAY[]::UUID[])) WITH ORDINALITY AS t(q_id, ord) WHERE q_id IS NOT NULL GROUP BY q_id) u
    ORDER BY u.first_ord
  ) INTO v_q_ids;
  v_q_count := COALESCE(array_length(v_q_ids, 1), 0);
  IF v_q_count < 1 OR v_q_count > 200 THEN
    RAISE EXCEPTION 'Practice session requires 1..200 unique questions (got %)', v_q_count USING ERRCODE = 'NP400';
  END IF;

  v_payload_sha256 := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      pg_catalog.jsonb_build_object(
        'mode', p_practice_mode, 'title', v_title, 'q_ids', v_q_ids,
        'reveal', p_reveal_policy, 'timed', COALESCE(p_is_timed, FALSE),
        'limit', p_time_limit_seconds, 'config', COALESCE(p_config, '{}'::jsonb)
      )::text, 'UTF8'
    )), 'hex'
  );

  -- 1. Claim-first idempotency ledger entry BEFORE Class 3 FOR SHARE locks
  INSERT INTO public.student_rpc_idempotency (user_id, operation, idempotency_key, payload_sha256, status)
  VALUES (v_user_id, 'create_practice_session', p_idempotency_key, v_payload_sha256, 'pending')
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING RETURNING status INTO v_claim_status;
  IF NOT FOUND THEN
    SELECT status, payload_sha256, response_jsonb INTO v_claim_status, v_existing_hash, v_existing_resp
    FROM public.student_rpc_idempotency WHERE user_id = v_user_id AND operation = 'create_practice_session' AND idempotency_key = p_idempotency_key;
    IF NOT FOUND THEN RAISE EXCEPTION 'Retry required' USING ERRCODE = '40001'; END IF;
    IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Idempotency payload mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_status = 'completed' THEN RETURN v_existing_resp; END IF;
    IF v_claim_status = 'expired_tombstone' THEN RAISE EXCEPTION 'Idempotency tombstone expired' USING ERRCODE = 'NP410'; END IF;
    RAISE EXCEPTION 'Session creation in progress' USING ERRCODE = '55P03';
  END IF;

  -- 2. Class 3 Canonical Ascending Consistent Locks (questions -> question_options -> question_answer_keys FOR SHARE)
  CREATE TEMP TABLE _tmp_practice_q ON COMMIT DROP AS
  SELECT q.* FROM public.questions q WHERE q.id = ANY(v_q_ids) ORDER BY q.id ASC FOR SHARE;
  SELECT COUNT(*) INTO v_locked_q_cnt FROM _tmp_practice_q;

  CREATE TEMP TABLE _tmp_practice_opts ON COMMIT DROP AS
  SELECT qo.* FROM public.question_options qo WHERE qo.question_id = ANY(v_q_ids) ORDER BY qo.question_id ASC, qo.id ASC FOR SHARE;

  CREATE TEMP TABLE _tmp_practice_keys ON COMMIT DROP AS
  SELECT k.* FROM public.question_answer_keys k WHERE k.question_id = ANY(v_q_ids) ORDER BY k.question_id ASC FOR SHARE;
  SELECT COUNT(*) INTO v_locked_key_cnt FROM _tmp_practice_keys;

  IF v_locked_q_cnt <> v_q_count OR v_locked_key_cnt <> v_q_count THEN
    RAISE EXCEPTION 'Published questions or answer keys incomplete (q=%, k=%, expected=%)', v_locked_q_cnt, v_locked_key_cnt, v_q_count USING ERRCODE = 'NP400';
  END IF;

  SELECT COUNT(*) INTO v_bad_q_cnt
  FROM _tmp_practice_q q
  LEFT JOIN _tmp_practice_keys k ON k.question_id = q.id
  WHERE q.status IS DISTINCT FROM 'published'::public.content_status
     OR q.marks <= 0 OR COALESCE(q.negative_marks, 0) < 0 OR COALESCE(q.numerical_tolerance, 0) < 0
     OR k.question_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM _tmp_practice_opts o WHERE o.question_id = q.id)
     OR (q.question_type = 'match_following' AND (q.match_right_labels IS NULL OR cardinality(q.match_right_labels) < 2));
  IF v_bad_q_cnt > 0 THEN
    RAISE EXCEPTION 'Unpublished or malformed question(s) detected under Class 3 lock; session rolled back' USING ERRCODE = 'NP400';
  END IF;

  SELECT ROUND(COALESCE(SUM(q.marks), 0.00), 2)::NUMERIC(7,2) INTO v_max_marks FROM _tmp_practice_q q;
  IF COALESCE(p_is_timed, FALSE) THEN v_expires_at := pg_catalog.now() + make_interval(secs => p_time_limit_seconds); END IF;

  INSERT INTO public.practice_sessions (
    id, user_id, practice_mode, title, config, reveal_policy, is_timed, time_limit_seconds, expires_at,
    status, total_questions, unattempted_count, max_marks, has_question_snapshot, historical_reconstruction_status
  )
  VALUES (
    v_session_id, v_user_id, p_practice_mode, v_title, COALESCE(p_config, '{}'::jsonb), p_reveal_policy,
    COALESCE(p_is_timed, FALSE), CASE WHEN COALESCE(p_is_timed, FALSE) THEN p_time_limit_seconds ELSE NULL END, v_expires_at,
    'active', v_q_count, v_q_count, v_max_marks, TRUE, 'complete_immutable_snapshot'
  );

  INSERT INTO public.practice_session_questions (session_id, question_id, sort_order)
  SELECT v_session_id, u.q_id, u.ord::INTEGER
  FROM unnest(v_q_ids) WITH ORDINALITY AS u(q_id, ord);

  -- 3. Atomic Frozen Prompt + Grading Snapshot Capture (incl. List II match_right_labels_snapshot; omits is_correct/match_pair_key)
  INSERT INTO public.practice_session_question_snapshots (
    session_id, question_id, sort_order, question_type_snapshot, stem_snapshot, secondary_stem_snapshot,
    passage_text_snapshot, options_snapshot, match_right_labels_snapshot, marks_snapshot, negative_marks_snapshot,
    evaluation_mode_snapshot, numerical_tolerance_snapshot, correct_option_labels_snapshot,
    structured_answer_snapshot, explanation_snapshot, verified_answer_key_snapshot
  )
  SELECT
    v_session_id, u.q_id, u.ord::INTEGER, q.question_type, q.stem, q.secondary_stem,
    q.passage_text,
    COALESCE((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('id', o.id, 'option_label', o.option_label, 'option_text', o.option_text, 'sort_order', o.sort_order)
        ORDER BY o.sort_order ASC, o.id ASC
      )
      FROM _tmp_practice_opts o WHERE o.question_id = q.id
    ), '[]'::jsonb),
    q.match_right_labels,
    q.marks::NUMERIC(5,2), COALESCE(q.negative_marks, 0)::NUMERIC(5,2),
    COALESCE(NULLIF(q.evaluation_mode, ''), 'all_or_nothing'), COALESCE(q.numerical_tolerance, 0)::NUMERIC(8,4),
    COALESCE(k.correct_option_labels, ARRAY[]::TEXT[]),
    COALESCE(k.structured_answer, '{}'::jsonb),
    k.explanation, k.verified_answer_key
  FROM unnest(v_q_ids) WITH ORDINALITY AS u(q_id, ord)
  JOIN _tmp_practice_q q ON q.id = u.q_id
  JOIN _tmp_practice_keys k ON k.question_id = u.q_id;

  v_resp := pg_catalog.jsonb_build_object(
    'session_id', v_session_id,
    'status', 'active',
    'total_questions', v_q_count,
    'max_marks', v_max_marks,
    'expires_at', v_expires_at,
    'has_question_snapshot', TRUE,
    'historical_reconstruction_status', 'complete_immutable_snapshot'
  );

  UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
  WHERE user_id = v_user_id AND operation = 'create_practice_session' AND idempotency_key = p_idempotency_key;
  RETURN v_resp;
END;
$$;

REVOKE ALL ON FUNCTION public.create_practice_session(TEXT, TEXT, UUID[], UUID, TEXT, BOOLEAN, INTEGER, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_practice_session(TEXT, TEXT, UUID[], UUID, TEXT, BOOLEAN, INTEGER, JSONB) TO authenticated;
```

---

## Step 4 — `V1-SEC-03` Remainder (Bug-Free Snapshot Identity Parity Trigger, Complete Mock Review Caller Contract & Non-Deletable Lock Epoch)

*(Closes **`CRITICAL-01`**, **`CRITICAL-03`** Mock caller contract, **`HIGH-06`**, and preserved `R2-HIGH-08` / `CR-06` / `CR-13` / `CR-14`.)*

```sql
-- ============================================================================
-- STEP 4A: V1-SEC-03 — Complete Direct DML Lockdown, Bug-Free Per-Question
--          Snapshot Parity Trigger (CRITICAL-01 + HIGH-06) & Review Contract
-- ============================================================================

REVOKE ALL ON TABLE
  public.mock_tests, public.mock_test_sections, public.mock_test_questions,
  public.test_attempts, public.test_answers
FROM PUBLIC, anon;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.mock_tests, public.mock_test_sections, public.mock_test_questions,
  public.test_attempts, public.test_answers
FROM authenticated;

GRANT SELECT ON TABLE
  public.mock_tests, public.mock_test_sections, public.mock_test_questions,
  public.test_attempts, public.test_answers
TO authenticated;

DROP POLICY IF EXISTS "mock_tests_admin_write" ON public.mock_tests;
DROP POLICY IF EXISTS "mock_test_sections_admin_write" ON public.mock_test_sections;
DROP POLICY IF EXISTS "mock_test_questions_admin_write" ON public.mock_test_questions;
DROP POLICY IF EXISTS "test_attempts_own_manage" ON public.test_attempts;
DROP POLICY IF EXISTS "test_answers_own_manage" ON public.test_answers;

DROP POLICY IF EXISTS "mock_tests_published_read" ON public.mock_tests;
CREATE POLICY "mock_tests_published_read" ON public.mock_tests FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND (
    status = 'published'::public.content_status OR EXISTS (SELECT 1 FROM public.test_attempts ta WHERE ta.mock_test_id = mock_tests.id AND ta.user_id = auth.uid())
  )));

DROP POLICY IF EXISTS "test_attempts_own_select" ON public.test_attempts;
CREATE POLICY "test_attempts_own_select" ON public.test_attempts FOR SELECT TO authenticated
  USING (public.is_admin() OR (auth.uid() = user_id AND public.is_account_active()));

DROP POLICY IF EXISTS "test_answers_own_select" ON public.test_answers;
CREATE POLICY "test_answers_own_select" ON public.test_answers FOR SELECT TO authenticated
  USING (public.is_account_active() AND EXISTS (SELECT 1 FROM public.test_attempts ta WHERE ta.id = test_answers.attempt_id AND ta.user_id = auth.uid()));

ALTER TABLE public.test_attempts
  ADD COLUMN IF NOT EXISTS expected_question_count INTEGER NULL CHECK (expected_question_count IS NULL OR expected_question_count >= 0),
  ADD COLUMN IF NOT EXISTS expected_question_count_source TEXT NOT NULL DEFAULT 'incomplete_legacy'
    CHECK (expected_question_count_source IN ('attempt_snapshot_verified', 'explicit_zero_mock', 'incomplete_legacy', 'legacy_unproven')),
  ADD COLUMN IF NOT EXISTS presentation_snapshot_status TEXT NOT NULL DEFAULT 'legacy_unavailable'
    CHECK (presentation_snapshot_status IN ('complete', 'partial', 'legacy_unavailable')),
  ADD COLUMN IF NOT EXISTS grading_snapshot_status TEXT NOT NULL DEFAULT 'legacy_unavailable'
    CHECK (grading_snapshot_status IN ('complete', 'partial', 'legacy_unavailable')),
  ADD COLUMN IF NOT EXISTS historical_reconstruction_status TEXT NOT NULL DEFAULT 'incomplete_legacy'
    CHECK (historical_reconstruction_status IN ('complete_immutable_snapshot', 'incomplete_legacy', 'partial_snapshot_incomplete', 'inconsistent_evidence'));

ALTER TABLE public.test_attempts DROP CONSTRAINT IF EXISTS chk_test_attempts_provenance_consistency;
ALTER TABLE public.test_attempts
  ADD CONSTRAINT chk_test_attempts_provenance_consistency CHECK (
    (
      historical_reconstruction_status = 'complete_immutable_snapshot'
      AND presentation_snapshot_status = 'complete'
      AND grading_snapshot_status = 'complete'
      AND expected_question_count IS NOT NULL
      AND (
        (expected_question_count > 0 AND expected_question_count_source = 'attempt_snapshot_verified')
        OR (expected_question_count = 0 AND expected_question_count_source = 'explicit_zero_mock')
      )
    )
    OR (
      historical_reconstruction_status = 'incomplete_legacy'
      AND presentation_snapshot_status = 'legacy_unavailable'
      AND grading_snapshot_status = 'legacy_unavailable'
      AND expected_question_count_source IN ('incomplete_legacy', 'legacy_unproven')
    )
    OR (
      historical_reconstruction_status = 'partial_snapshot_incomplete'
      AND (presentation_snapshot_status = 'partial' OR grading_snapshot_status = 'partial' OR presentation_snapshot_status <> grading_snapshot_status)
      AND expected_question_count_source IN ('incomplete_legacy', 'legacy_unproven')
    )
    OR (historical_reconstruction_status = 'inconsistent_evidence')
  );

CREATE TABLE IF NOT EXISTS public.mock_attempt_section_snapshots (
  attempt_id UUID NOT NULL REFERENCES public.test_attempts (id) ON DELETE RESTRICT,
  source_section_id UUID NOT NULL,
  paper_number SMALLINT NULL CHECK (paper_number IS NULL OR paper_number IN (1, 2)),
  title_snapshot TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  question_count_snapshot INTEGER NOT NULL CHECK (question_count_snapshot >= 0),
  PRIMARY KEY (attempt_id, source_section_id)
);

CREATE TABLE IF NOT EXISTS public.mock_attempt_question_snapshots (
  attempt_id UUID NOT NULL REFERENCES public.test_attempts (id) ON DELETE RESTRICT,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE RESTRICT,
  source_section_id UUID NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  question_type_snapshot public.question_type NOT NULL,
  stem_snapshot TEXT NOT NULL,
  secondary_stem_snapshot TEXT NULL,
  passage_text_snapshot TEXT NULL,
  options_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_right_labels_snapshot TEXT[] NULL,
  marks_snapshot NUMERIC(5,2) NOT NULL CHECK (marks_snapshot > 0),
  negative_marks_snapshot NUMERIC(5,2) NOT NULL CHECK (negative_marks_snapshot >= 0),
  evaluation_mode_snapshot TEXT NOT NULL CHECK (evaluation_mode_snapshot IN ('all_or_nothing', 'partial_credit')),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (attempt_id, question_id),
  FOREIGN KEY (attempt_id, source_section_id)
    REFERENCES public.mock_attempt_section_snapshots (attempt_id, source_section_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.mock_attempt_grading_snapshots (
  attempt_id UUID NOT NULL,
  question_id UUID NOT NULL,
  numerical_tolerance_snapshot NUMERIC(8,4) NOT NULL DEFAULT 0 CHECK (numerical_tolerance_snapshot >= 0),
  correct_option_labels_snapshot TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  structured_answer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation_snapshot TEXT NULL,
  verified_answer_key_snapshot TEXT NULL,
  PRIMARY KEY (attempt_id, question_id),
  CONSTRAINT fk_mock_grading_to_presentation
    FOREIGN KEY (attempt_id, question_id) REFERENCES public.mock_attempt_question_snapshots (attempt_id, question_id) ON DELETE RESTRICT
);

ALTER TABLE public.mock_attempt_section_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_attempt_question_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_attempt_grading_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mock_attempt_section_snapshots, public.mock_attempt_question_snapshots, public.mock_attempt_grading_snapshots
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.mock_attempt_section_snapshots, public.mock_attempt_question_snapshots TO authenticated;

CREATE POLICY "mock_section_snapshots_own_select" ON public.mock_attempt_section_snapshots FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND EXISTS (SELECT 1 FROM public.test_attempts ta WHERE ta.id = attempt_id AND ta.user_id = auth.uid())));
CREATE POLICY "mock_question_snapshots_own_select" ON public.mock_attempt_question_snapshots FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND EXISTS (SELECT 1 FROM public.test_attempts ta WHERE ta.id = attempt_id AND ta.user_id = auth.uid())));

CREATE TABLE IF NOT EXISTS public.mock_maintenance_audit_targets (
  audit_log_id UUID NOT NULL REFERENCES public.historical_maintenance_audit_log (id) ON DELETE RESTRICT,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('test_attempt', 'test_answer', 'mock_section_snapshot', 'mock_question_snapshot', 'mock_grading_snapshot')),
  attempt_id UUID NOT NULL,
  target_row_id TEXT NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  PRIMARY KEY (audit_log_id, target_kind, attempt_id, target_row_id),
  CONSTRAINT chk_mock_maint_consumed CHECK ((consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL))
);
ALTER TABLE public.mock_maintenance_audit_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mock_maintenance_audit_targets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_submitted_test_attempt_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_consumed_row TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'in_progress' THEN
      IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id
         OR NEW.mock_test_id IS DISTINCT FROM OLD.mock_test_id OR NEW.attempt_number IS DISTINCT FROM OLD.attempt_number
         OR NEW.expected_question_count IS DISTINCT FROM OLD.expected_question_count
         OR NEW.expected_question_count_source IS DISTINCT FROM OLD.expected_question_count_source
         OR NEW.presentation_snapshot_status IS DISTINCT FROM OLD.presentation_snapshot_status
         OR NEW.grading_snapshot_status IS DISTINCT FROM OLD.grading_snapshot_status
         OR NEW.historical_reconstruction_status IS DISTINCT FROM OLD.historical_reconstruction_status
         OR NEW.max_marks IS DISTINCT FROM OLD.max_marks THEN
        RAISE EXCEPTION 'Attempt identity, max_marks, and snapshot provenance are immutable' USING ERRCODE = '42501';
      END IF;
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Terminal mock attempt (status=%) is immutable', OLD.status USING ERRCODE = '42501';
  END IF;

  UPDATE public.mock_maintenance_audit_targets t SET consumed = TRUE, consumed_at = pg_catalog.now()
  FROM public.historical_maintenance_audit_log a
  WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
    AND a.operation_type = 'mock_attempt_retention_purge' AND a.target_table = 'public.test_attempts'
    AND a.authorized_parent_attempt_id = OLD.id AND t.target_kind = 'test_attempt'
    AND t.attempt_id = OLD.id AND t.target_row_id = OLD.id::text AND t.consumed = FALSE
  RETURNING t.target_row_id INTO v_consumed_row;
  IF v_consumed_row IS NULL THEN RAISE EXCEPTION 'Mock attempt deletion denied' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_test_answer_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_attempt_id UUID := COALESCE(NEW.attempt_id, OLD.attempt_id);
  v_attempt_status TEXT; v_consumed_row TEXT;
BEGIN
  SELECT status INTO v_attempt_status FROM public.test_attempts WHERE id = v_attempt_id FOR SHARE;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF v_attempt_status IS DISTINCT FROM 'in_progress' THEN
      RAISE EXCEPTION 'Mock answer locked: attempt % has status %', v_attempt_id, v_attempt_status USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'UPDATE' AND (NEW.attempt_id IS DISTINCT FROM OLD.attempt_id OR NEW.question_id IS DISTINCT FROM OLD.question_id) THEN
      RAISE EXCEPTION 'Attempt/question binding immutable' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  UPDATE public.mock_maintenance_audit_targets t SET consumed = TRUE, consumed_at = pg_catalog.now()
  FROM public.historical_maintenance_audit_log a
  WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
    AND a.operation_type = 'mock_attempt_retention_purge' AND a.target_table = 'public.test_attempts'
    AND a.authorized_parent_attempt_id = OLD.attempt_id AND t.target_kind = 'test_answer'
    AND t.attempt_id = OLD.attempt_id AND t.target_row_id = OLD.id::text AND t.consumed = FALSE
  RETURNING t.target_row_id INTO v_consumed_row;
  IF v_consumed_row IS NULL THEN RAISE EXCEPTION 'Mock answer deletion denied' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_mock_attempt_snapshot_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_kind TEXT; v_row_key TEXT; v_consumed_row TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'Mock snapshots strictly immutable' USING ERRCODE = '42501'; END IF;
  IF TG_TABLE_NAME = 'mock_attempt_section_snapshots' THEN v_kind := 'mock_section_snapshot'; v_row_key := OLD.attempt_id::text || ':' || OLD.source_section_id::text;
  ELSIF TG_TABLE_NAME = 'mock_attempt_question_snapshots' THEN v_kind := 'mock_question_snapshot'; v_row_key := OLD.attempt_id::text || ':' || OLD.question_id::text;
  ELSE v_kind := 'mock_grading_snapshot'; v_row_key := OLD.attempt_id::text || ':' || OLD.question_id::text; END IF;
  UPDATE public.mock_maintenance_audit_targets t SET consumed = TRUE, consumed_at = pg_catalog.now()
  FROM public.historical_maintenance_audit_log a
  WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
    AND a.operation_type = 'mock_attempt_retention_purge' AND a.target_table = 'public.test_attempts'
    AND a.authorized_parent_attempt_id = OLD.attempt_id AND t.target_kind = v_kind
    AND t.attempt_id = OLD.attempt_id AND t.target_row_id = v_row_key AND t.consumed = FALSE
  RETURNING t.target_row_id INTO v_consumed_row;
  IF v_consumed_row IS NULL THEN RAISE EXCEPTION 'Mock snapshot delete denied' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_guard_submitted_test_attempt_immutability BEFORE UPDATE OR DELETE ON public.test_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_submitted_test_attempt_immutability();
CREATE TRIGGER trg_guard_test_answer_immutability BEFORE INSERT OR UPDATE OR DELETE ON public.test_answers
  FOR EACH ROW EXECUTE FUNCTION public.guard_test_answer_immutability();
CREATE TRIGGER trg_guard_mock_section_snapshot_immutability BEFORE UPDATE OR DELETE ON public.mock_attempt_section_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.guard_mock_attempt_snapshot_immutability();
CREATE TRIGGER trg_guard_mock_question_snapshot_immutability BEFORE UPDATE OR DELETE ON public.mock_attempt_question_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.guard_mock_attempt_snapshot_immutability();
CREATE TRIGGER trg_guard_mock_grading_snapshot_immutability BEFORE UPDATE OR DELETE ON public.mock_attempt_grading_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.guard_mock_attempt_snapshot_immutability();

CREATE OR REPLACE FUNCTION public.verify_test_attempt_snapshot_parity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_target_attempt_id UUID; -- CRITICAL-01 Fix: NO record field access in DECLARE!
  v_attempt RECORD;
  v_q_cnt INTEGER := 0;
  v_g_cnt INTEGER := 0;
  v_missing_grading_cnt INTEGER := 0;
  v_missing_presentation_cnt INTEGER := 0;
  v_section_mismatch_cnt INTEGER := 0;
  v_has_sections BOOLEAN := FALSE;
BEGIN
  -- CRITICAL-01 Fix: Branch strictly by TG_TABLE_NAME before accessing NEW/OLD columns
  IF TG_TABLE_NAME = 'test_attempts' THEN
    v_target_attempt_id := COALESCE(NEW.id, OLD.id);
  ELSIF TG_TABLE_NAME IN ('mock_attempt_question_snapshots', 'mock_attempt_grading_snapshots') THEN
    v_target_attempt_id := COALESCE(NEW.attempt_id, OLD.attempt_id);
  ELSE
    RAISE EXCEPTION 'Unexpected trigger table % for verify_test_attempt_snapshot_parity', TG_TABLE_NAME USING ERRCODE = '42501';
  END IF;

  IF v_target_attempt_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = v_target_attempt_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF v_attempt.historical_reconstruction_status = 'complete_immutable_snapshot' THEN
    SELECT COUNT(*) INTO v_q_cnt FROM public.mock_attempt_question_snapshots WHERE attempt_id = v_attempt.id;
    SELECT COUNT(*) INTO v_g_cnt FROM public.mock_attempt_grading_snapshots WHERE attempt_id = v_attempt.id;

    -- Aggregate count parity
    IF v_attempt.expected_question_count IS DISTINCT FROM v_q_cnt OR v_q_cnt <> v_g_cnt THEN
      RAISE EXCEPTION 'Attempt % count parity failure: expected=%, q_snap=%, g_snap=%',
        v_attempt.id, v_attempt.expected_question_count, v_q_cnt, v_g_cnt USING ERRCODE = '23514';
    END IF;

    -- HIGH-06 Exact Per-Question (attempt_id, question_id) Identity Parity (Both Directions!)
    SELECT COUNT(*) INTO v_missing_grading_cnt
    FROM public.mock_attempt_question_snapshots q
    LEFT JOIN public.mock_attempt_grading_snapshots g
      ON g.attempt_id = q.attempt_id AND g.question_id = q.question_id
    WHERE q.attempt_id = v_attempt.id AND g.question_id IS NULL;

    SELECT COUNT(*) INTO v_missing_presentation_cnt
    FROM public.mock_attempt_grading_snapshots g
    LEFT JOIN public.mock_attempt_question_snapshots q
      ON q.attempt_id = g.attempt_id AND q.question_id = g.question_id
    WHERE g.attempt_id = v_attempt.id AND q.question_id IS NULL;

    IF v_missing_grading_cnt <> 0 OR v_missing_presentation_cnt <> 0 THEN
      RAISE EXCEPTION 'Attempt % per-question 1:1 snapshot parity failure (missing_grading=%, missing_pres=%) (HIGH-06)',
        v_attempt.id, v_missing_grading_cnt, v_missing_presentation_cnt USING ERRCODE = '23514';
    END IF;

    -- HIGH-06 Exact Per-Section Question-Count Parity
    SELECT EXISTS (SELECT 1 FROM public.mock_attempt_section_snapshots WHERE attempt_id = v_attempt.id) INTO v_has_sections;
    IF v_has_sections THEN
      SELECT COUNT(*) INTO v_section_mismatch_cnt
      FROM (
        SELECT s.source_section_id, s.question_count_snapshot, COUNT(q.question_id) AS actual_q_cnt
        FROM public.mock_attempt_section_snapshots s
        LEFT JOIN public.mock_attempt_question_snapshots q
          ON q.attempt_id = s.attempt_id AND q.source_section_id = s.source_section_id
        WHERE s.attempt_id = v_attempt.id
        GROUP BY s.source_section_id, s.question_count_snapshot
        HAVING s.question_count_snapshot <> COUNT(q.question_id)
      ) sec_diff;

      IF v_section_mismatch_cnt <> 0 OR EXISTS (
        SELECT 1 FROM public.mock_attempt_question_snapshots q
        WHERE q.attempt_id = v_attempt.id AND q.source_section_id IS NULL
      ) THEN
        RAISE EXCEPTION 'Attempt % per-section snapshot count parity failure (HIGH-06)', v_attempt.id USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_verify_test_attempt_snapshot_parity ON public.test_attempts;
DROP TRIGGER IF EXISTS trg_verify_mock_q_snapshot_parity ON public.mock_attempt_question_snapshots;
DROP TRIGGER IF EXISTS trg_verify_mock_g_snapshot_parity ON public.mock_attempt_grading_snapshots;

CREATE CONSTRAINT TRIGGER trg_verify_test_attempt_snapshot_parity
  AFTER INSERT OR UPDATE ON public.test_attempts
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_test_attempt_snapshot_parity();

CREATE CONSTRAINT TRIGGER trg_verify_mock_q_snapshot_parity
  AFTER INSERT OR UPDATE OR DELETE ON public.mock_attempt_question_snapshots
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_test_attempt_snapshot_parity();

CREATE CONSTRAINT TRIGGER trg_verify_mock_g_snapshot_parity
  AFTER INSERT OR UPDATE OR DELETE ON public.mock_attempt_grading_snapshots
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.verify_test_attempt_snapshot_parity();

-- ============================================================================
-- 4A.2B start_mock_attempt(...) & get_mock_attempt_presentation(...) (R6-CRIT-02 + R7-NEW-01 + R8-NEW-01 + R8-NEW-02)
--        Per-(user_id, mock_test_id) Serialization BEFORE Active/Count/Idempotency Checks,
--        Mandatory p_idempotency_key UUID, Transaction-Safe Expiry Commit, & Preflight-Gated Uniqueness Barriers!
-- ============================================================================
-- PREFLIGHT DIAGNOSTIC QUERIES (R8-NEW-02 — Run read-only before Migration 0019+ index/constraint DDL):
--   1. Active duplicate groups:
--      SELECT user_id, mock_test_id, COUNT(*) AS active_count, array_agg(id ORDER BY started_at, id) AS attempt_ids
--      FROM public.test_attempts WHERE status = 'in_progress'
--      GROUP BY user_id, mock_test_id HAVING COUNT(*) > 1;
--   2. Duplicate (user_id, mock_test_id, attempt_number) groups:
--      SELECT user_id, mock_test_id, attempt_number, COUNT(*) AS row_count, array_agg(id ORDER BY started_at, id) AS attempt_ids
--      FROM public.test_attempts
--      GROUP BY user_id, mock_test_id, attempt_number HAVING COUNT(*) > 1;
-- GOVERNANCE RULE (R8-NEW-02): Automatic deletion, merging, renumbering, or rewriting of historical
-- test_attempts rows is STRICTLY FORBIDDEN. Any preflight failure MUST stop Migration 0019+ and be
-- resolved solely via audited, owner-reviewed manual disposition prior to re-running migration DDL.
DO $$
DECLARE
  v_dup_active_groups INTEGER;
  v_dup_num_groups    INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_dup_active_groups
  FROM (
    SELECT 1
    FROM public.test_attempts
    WHERE status = 'in_progress'
    GROUP BY user_id, mock_test_id
    HAVING COUNT(*) > 1
  ) dup_active;

  IF v_dup_active_groups > 0 THEN
    RAISE EXCEPTION
      'PREFLIGHT FAIL-STOP (R8-NEW-02): % legacy duplicate in_progress (user_id, mock_test_id) group(s) detected before creating uq_test_attempts_active_per_user_mock. Automatic deletion, merging, renumbering, or rewriting is strictly forbidden; perform owner-reviewed manual remediation before Migration 0019+.',
      v_dup_active_groups
      USING ERRCODE = '23505';
  END IF;

  SELECT COUNT(*) INTO v_dup_num_groups
  FROM (
    SELECT 1
    FROM public.test_attempts
    GROUP BY user_id, mock_test_id, attempt_number
    HAVING COUNT(*) > 1
  ) dup_num;

  IF v_dup_num_groups > 0 THEN
    RAISE EXCEPTION
      'PREFLIGHT FAIL-STOP (R8-NEW-02): % legacy duplicate (user_id, mock_test_id, attempt_number) group(s) detected before creating uq_test_attempts_user_mock_attempt_num. Automatic deletion, merging, renumbering, or rewriting is strictly forbidden; perform owner-reviewed manual remediation before Migration 0019+.',
      v_dup_num_groups
      USING ERRCODE = '23505';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_test_attempts_active_per_user_mock
  ON public.test_attempts (user_id, mock_test_id)
  WHERE status = 'in_progress';

ALTER TABLE public.test_attempts DROP CONSTRAINT IF EXISTS uq_test_attempts_user_mock_attempt_num;
ALTER TABLE public.test_attempts
  ADD CONSTRAINT uq_test_attempts_user_mock_attempt_num UNIQUE (user_id, mock_test_id, attempt_number);

DROP FUNCTION IF EXISTS public.start_mock_attempt(UUID) RESTRICT;
DROP FUNCTION IF EXISTS public.start_mock_attempt(UUID, UUID) RESTRICT;

CREATE OR REPLACE FUNCTION public.start_mock_attempt(
  p_mock_test_id UUID,
  p_idempotency_key UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_mock public.mock_tests%ROWTYPE;
  v_active public.test_attempts%ROWTYPE;
  v_now TIMESTAMPTZ; -- R9-NEW-01 FIX: Do NOT initialize with stale TX-start now(); populated post-lock via clock_timestamp().
  v_expires TIMESTAMPTZ;
  v_prev_count INTEGER := 0;
  v_q_count INTEGER := 0;
  v_locked_q_cnt INTEGER := 0;
  v_locked_key_cnt INTEGER := 0;
  v_bad_q_cnt INTEGER := 0;
  v_max_marks NUMERIC(7,2) := 0;
  v_first_sec_id UUID;
  v_pattern_snapshot JSONB;
  v_attempt_id UUID := gen_random_uuid();
  v_attempt public.test_attempts%ROWTYPE;
  v_payload_sha256 TEXT;
  v_claim_status TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_q_ids UUID[];
  v_resp JSONB;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'Forbidden: active authenticated account required' USING ERRCODE = '42501';
  END IF;
  IF p_mock_test_id IS NULL OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'p_mock_test_id and mandatory p_idempotency_key required (R7-NEW-01)' USING ERRCODE = 'NP400';
  END IF;

  -- R7-NEW-01 (1) Serialize ALL concurrent start_mock_attempt() calls for (v_user_id, p_mock_test_id) FIRST!
  -- Prevents simultaneous requests (even with distinct idempotency keys) from racing past active-attempt / max_attempts gates.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('start_mock:' || v_user_id::text || ':' || p_mock_test_id::text, 0)
  );
  -- R9-NEW-01 FIX: Capture authoritative wall-clock time AFTER acquiring the blocking advisory lock.
  v_now := pg_catalog.clock_timestamp();

  -- R7-NEW-01 (2) Claim-First Idempotency Ledger Check inside the serialized critical section
  v_payload_sha256 := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_object('mock_test_id', p_mock_test_id)::text, 'UTF8'
  )), 'hex');
  INSERT INTO public.student_rpc_idempotency (user_id, operation, idempotency_key, payload_sha256, status)
  VALUES (v_user_id, 'start_mock_attempt', p_idempotency_key, v_payload_sha256, 'pending')
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING RETURNING status INTO v_claim_status;
  IF NOT FOUND THEN
    SELECT status, payload_sha256, response_jsonb INTO v_claim_status, v_existing_hash, v_existing_resp
    FROM public.student_rpc_idempotency WHERE user_id = v_user_id AND operation = 'start_mock_attempt' AND idempotency_key = p_idempotency_key;
    IF NOT FOUND THEN RAISE EXCEPTION 'Retry required' USING ERRCODE = '40001'; END IF;
    IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Idempotency conflict' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_status = 'completed' THEN RETURN v_existing_resp; END IF;
    IF v_claim_status = 'expired_tombstone' THEN RAISE EXCEPTION 'Idempotency tombstone expired' USING ERRCODE = 'NP410'; END IF;
    RAISE EXCEPTION 'Mock attempt start in progress' USING ERRCODE = '55P03';
  END IF;

  -- Tier 1 Lock: Lock parent mock_tests FOR SHARE before inspecting child membership
  SELECT * INTO v_mock FROM public.mock_tests WHERE id = p_mock_test_id FOR SHARE;
  IF NOT FOUND OR (v_mock.status IS DISTINCT FROM 'published'::public.content_status AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Mock test not found or unpublished' USING ERRCODE = 'NP400';
  END IF;

  SELECT * INTO v_active
  FROM public.test_attempts
  WHERE user_id = v_user_id AND mock_test_id = p_mock_test_id AND status = 'in_progress'
  FOR UPDATE;
  -- R9-NEW-01 FIX: Refresh authoritative wall-clock time via clock_timestamp() AFTER advisory + FOR SHARE + FOR UPDATE locks
  -- so lock-wait duration cannot make expiry (expires_at) or schedule window (available_from/available_until) checks stale.
  v_now := pg_catalog.clock_timestamp();
  IF FOUND THEN
    IF v_active.expires_at IS NOT NULL AND v_now >= v_active.expires_at THEN
      -- R8-NEW-01 FIX: Finalize expired active attempt and return cleanly without raising an exception
      -- so the outer PostgREST/database transaction commits 'auto_submitted' (PL/pgSQL never issues COMMIT;
      -- an unhandled EXCEPTION here would roll back 'auto_submitted'). Client inspects can_start_new_attempt / code;
      -- subsequent calls with a new p_idempotency_key see zero in_progress attempts and enforce 42501 or start attempt N+1.
      DECLARE
        v_post_submit_count INTEGER;
        v_limit_reached     BOOLEAN;
        v_window_closed     BOOLEAN;
        v_before_open       BOOLEAN;
        v_terminal_code     TEXT;
      BEGIN
        PERFORM public.submit_mock_attempt(v_active.id, TRUE);
        SELECT * INTO v_active FROM public.test_attempts WHERE id = v_active.id;
        SELECT COUNT(*) INTO v_post_submit_count
        FROM public.test_attempts
        WHERE user_id = v_user_id AND mock_test_id = p_mock_test_id;

        v_limit_reached := (v_mock.max_attempts IS NOT NULL AND v_post_submit_count >= v_mock.max_attempts);
        v_before_open   := (v_mock.schedule_mode = 'scheduled' AND v_mock.available_from IS NOT NULL AND v_now < v_mock.available_from);
        v_window_closed := (v_mock.schedule_mode = 'scheduled' AND v_mock.available_until IS NOT NULL AND v_now >= v_mock.available_until);
        v_terminal_code := CASE
          WHEN v_window_closed THEN 'WINDOW_CLOSED'
          WHEN v_before_open THEN 'WINDOW_NOT_OPEN'
          WHEN v_limit_reached THEN 'MAX_ATTEMPTS_REACHED'
          ELSE 'EXPIRED_ATTEMPT_FINALIZED'
        END;

        v_resp := pg_catalog.jsonb_build_object(
          'started', FALSE,
          'resumed', FALSE,
          'expired_attempt_auto_submitted', TRUE,
          'attempt_limit_reached', v_limit_reached,
          'window_closed', v_window_closed,
          'can_start_new_attempt', (NOT v_limit_reached AND NOT v_before_open AND NOT v_window_closed),
          'code', v_terminal_code,
          'auto_submitted_attempt', row_to_json(v_active)
        );
        UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
        WHERE user_id = v_user_id AND operation = 'start_mock_attempt' AND idempotency_key = p_idempotency_key;
        RETURN v_resp;
      END;
    ELSIF v_active.historical_reconstruction_status <> 'complete_immutable_snapshot' THEN
      RAISE EXCEPTION 'Active mock attempt % missing immutable snapshot (R6-CRIT-02)', v_active.id USING ERRCODE = '23514';
    ELSE
      v_resp := pg_catalog.jsonb_build_object(
        'attempt', row_to_json(v_active),
        'started', FALSE,
        'resumed', TRUE,
        'expired_attempt_auto_submitted', FALSE
      );
      UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
      WHERE user_id = v_user_id AND operation = 'start_mock_attempt' AND idempotency_key = p_idempotency_key;
      RETURN v_resp;
    END IF;
  END IF;

  IF v_mock.schedule_mode = 'scheduled' THEN
    IF v_mock.available_from IS NOT NULL AND v_now < v_mock.available_from THEN
      RAISE EXCEPTION 'Scheduled mock test opens at % UTC', v_mock.available_from USING ERRCODE = '42501';
    END IF;
    IF v_mock.available_until IS NOT NULL AND v_now >= v_mock.available_until THEN
      RAISE EXCEPTION 'Scheduled mock test availability window has closed' USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT COUNT(*) INTO v_prev_count FROM public.test_attempts WHERE user_id = v_user_id AND mock_test_id = p_mock_test_id;
  IF v_mock.max_attempts IS NOT NULL AND v_prev_count >= v_mock.max_attempts THEN
    RAISE EXCEPTION 'Maximum allowed attempts (%) reached', v_mock.max_attempts USING ERRCODE = '42501';
  END IF;

  -- Tier 2 Locks: mock_test_sections & mock_test_questions FOR SHARE
  CREATE TEMP TABLE _tmp_mock_secs ON COMMIT DROP AS
  SELECT * FROM public.mock_test_sections WHERE mock_test_id = p_mock_test_id ORDER BY sort_order ASC, id ASC FOR SHARE;

  CREATE TEMP TABLE _tmp_mock_mtq ON COMMIT DROP AS
  SELECT * FROM public.mock_test_questions WHERE mock_test_id = p_mock_test_id ORDER BY question_id ASC FOR SHARE;
  SELECT COUNT(*), COALESCE(array_agg(DISTINCT question_id ORDER BY question_id ASC), ARRAY[]::UUID[])
  INTO v_q_count, v_q_ids FROM _tmp_mock_mtq;
  IF v_q_count < 1 THEN
    RAISE EXCEPTION 'Mock test contains no questions' USING ERRCODE = 'NP400';
  END IF;

  -- Class 3 Canonical Ascending Question-Tree Locks (questions -> question_options -> question_answer_keys FOR SHARE)
  CREATE TEMP TABLE _tmp_mock_q ON COMMIT DROP AS
  SELECT * FROM public.questions WHERE id = ANY(v_q_ids) ORDER BY id ASC FOR SHARE;
  SELECT COUNT(*) INTO v_locked_q_cnt FROM _tmp_mock_q;

  CREATE TEMP TABLE _tmp_mock_opts ON COMMIT DROP AS
  SELECT * FROM public.question_options WHERE question_id = ANY(v_q_ids) ORDER BY question_id ASC, id ASC FOR SHARE;

  CREATE TEMP TABLE _tmp_mock_keys ON COMMIT DROP AS
  SELECT * FROM public.question_answer_keys WHERE question_id = ANY(v_q_ids) ORDER BY question_id ASC FOR SHARE;
  SELECT COUNT(*) INTO v_locked_key_cnt FROM _tmp_mock_keys;

  IF v_locked_q_cnt <> v_q_count OR v_locked_key_cnt <> v_q_count THEN
    RAISE EXCEPTION 'Mock question bank or keys incomplete under Class 3 lock' USING ERRCODE = 'NP400';
  END IF;

  SELECT COUNT(*) INTO v_bad_q_cnt
  FROM _tmp_mock_q q
  LEFT JOIN _tmp_mock_keys k ON k.question_id = q.id
  WHERE q.status IS DISTINCT FROM 'published'::public.content_status
     OR q.marks <= 0 OR COALESCE(q.negative_marks, 0) < 0 OR COALESCE(q.numerical_tolerance, 0) < 0
     OR k.question_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM _tmp_mock_opts o WHERE o.question_id = q.id)
     OR (q.question_type = 'match_following' AND (q.match_right_labels IS NULL OR cardinality(q.match_right_labels) < 2));
  IF v_bad_q_cnt > 0 THEN
    RAISE EXCEPTION 'Unpublished or malformed question(s) in mock test; attempt start rolled back' USING ERRCODE = 'NP400';
  END IF;

  SELECT ROUND(COALESCE(SUM(COALESCE(
    mtq.marks_override, mts.positive_mark,
    CASE WHEN v_mock.use_question_level_marking THEN q.marks ELSE NULL END,
    v_mock.positive_mark, q.marks, 2.00
  )), 0.00), 2)::NUMERIC(7,2)
  INTO v_max_marks
  FROM _tmp_mock_mtq mtq
  JOIN _tmp_mock_q q ON q.id = mtq.question_id
  LEFT JOIN _tmp_mock_secs mts ON mts.id = mtq.section_id;

  SELECT id INTO v_first_sec_id FROM _tmp_mock_secs ORDER BY sort_order ASC, id ASC LIMIT 1;

  -- R10-NEW-01 FIX: Refresh authoritative wall-clock time AFTER all Tier 2 (sections/mtq) and Class 3
  -- (questions/options/keys) blocking locks are acquired & validated, immediately revalidate scheduled window,
  -- and compute started_at / expires_at from this final timestamp (no expired-attempt rollback hazard here
  -- because any expired active attempt returned before reaching Tier 2 / Class 3 locks).
  v_now := pg_catalog.clock_timestamp();
  IF v_mock.schedule_mode = 'scheduled' THEN
    IF v_mock.available_from IS NOT NULL AND v_now < v_mock.available_from THEN
      RAISE EXCEPTION 'Scheduled mock test opens at % UTC', v_mock.available_from USING ERRCODE = '42501';
    END IF;
    IF v_mock.available_until IS NOT NULL AND v_now >= v_mock.available_until THEN
      RAISE EXCEPTION 'Scheduled mock test availability window has closed' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_expires := v_now + make_interval(mins => v_mock.duration_minutes);
  IF v_mock.schedule_mode = 'scheduled' AND v_mock.available_until IS NOT NULL THEN
    v_expires := LEAST(v_expires, v_mock.available_until);
  END IF;

  v_pattern_snapshot := pg_catalog.jsonb_build_object(
    'title', v_mock.title, 'test_mode', v_mock.test_mode, 'exam_pattern_id', v_mock.exam_pattern_id,
    'duration_minutes', v_mock.duration_minutes, 'positive_mark', v_mock.positive_mark,
    'negative_mark', v_mock.negative_mark, 'negative_marking_enabled', v_mock.negative_marking_enabled,
    'use_question_level_marking', v_mock.use_question_level_marking,
    'allow_section_switching', v_mock.allow_section_switching, 'schedule_mode', v_mock.schedule_mode,
    'available_until', v_mock.available_until, 'answer_release_policy', v_mock.answer_release_policy
  );

  INSERT INTO public.test_attempts (
    id, user_id, mock_test_id, attempt_number, started_at, expires_at, status,
    max_marks, unattempted_count, current_section_id, current_question_index, pattern_snapshot,
    expected_question_count, expected_question_count_source,
    presentation_snapshot_status, grading_snapshot_status, historical_reconstruction_status
  )
  VALUES (
    v_attempt_id, v_user_id, p_mock_test_id, v_prev_count + 1, v_now, v_expires, 'in_progress',
    v_max_marks, v_q_count, v_first_sec_id, 0, v_pattern_snapshot,
    v_q_count, 'attempt_snapshot_verified',
    'complete', 'complete', 'complete_immutable_snapshot'
  )
  RETURNING * INTO v_attempt;

  -- Atomic Section Snapshots (counts verified at COMMIT by verify_test_attempt_snapshot_parity)
  INSERT INTO public.mock_attempt_section_snapshots (
    attempt_id, source_section_id, paper_number, title_snapshot, sort_order, question_count_snapshot
  )
  SELECT v_attempt.id, mts.id, mts.paper_number, mts.title, mts.sort_order,
         (SELECT COUNT(*)::INTEGER FROM _tmp_mock_mtq m WHERE m.section_id = mts.id)
  FROM _tmp_mock_secs mts;

  -- Atomic Question Presentation Snapshots (incl. options_snapshot & List II match_right_labels_snapshot; ZERO secret keys!)
  INSERT INTO public.mock_attempt_question_snapshots (
    attempt_id, question_id, source_section_id, sort_order, question_type_snapshot,
    stem_snapshot, secondary_stem_snapshot, passage_text_snapshot, options_snapshot, match_right_labels_snapshot,
    marks_snapshot, negative_marks_snapshot, evaluation_mode_snapshot
  )
  SELECT
    v_attempt.id, mtq.question_id, mtq.section_id, mtq.sort_order, q.question_type,
    q.stem, q.secondary_stem, q.passage_text,
    COALESCE((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('id', o.id, 'option_label', o.option_label, 'option_text', o.option_text, 'sort_order', o.sort_order)
        ORDER BY o.sort_order ASC, o.id ASC
      ) FROM _tmp_mock_opts o WHERE o.question_id = q.id
    ), '[]'::jsonb),
    q.match_right_labels,
    COALESCE(mtq.marks_override, mts.positive_mark, CASE WHEN v_mock.use_question_level_marking THEN q.marks ELSE NULL END, v_mock.positive_mark, q.marks, 2.00)::NUMERIC(5,2),
    (CASE WHEN mtq.negative_marks_override IS NOT NULL THEN mtq.negative_marks_override
          WHEN mts.negative_mark IS NOT NULL THEN mts.negative_mark
          WHEN v_mock.use_question_level_marking THEN COALESCE(q.negative_marks, 0)
          WHEN v_mock.negative_marking_enabled THEN COALESCE(v_mock.negative_mark, 0)
          ELSE 0 END)::NUMERIC(5,2),
    COALESCE(NULLIF(q.evaluation_mode, ''), 'all_or_nothing')
  FROM _tmp_mock_mtq mtq
  JOIN _tmp_mock_q q ON q.id = mtq.question_id
  LEFT JOIN _tmp_mock_secs mts ON mts.id = mtq.section_id;

  -- Atomic Protected Grading Snapshots (zero student SELECT grant!)
  INSERT INTO public.mock_attempt_grading_snapshots (
    attempt_id, question_id, numerical_tolerance_snapshot,
    correct_option_labels_snapshot, structured_answer_snapshot, explanation_snapshot, verified_answer_key_snapshot
  )
  SELECT
    v_attempt.id, q.id, COALESCE(q.numerical_tolerance, 0)::NUMERIC(8,4),
    COALESCE(k.correct_option_labels, ARRAY[]::TEXT[]), COALESCE(k.structured_answer, '{}'::jsonb),
    k.explanation, k.verified_answer_key
  FROM _tmp_mock_q q
  JOIN _tmp_mock_keys k ON k.question_id = q.id;

  INSERT INTO public.test_answers (
    attempt_id, question_id, section_id, submitted_answer, is_visited, is_answered, is_marked_for_review
  )
  SELECT v_attempt.id, mtq.question_id, mtq.section_id, '{}'::jsonb,
         (ROW_NUMBER() OVER (ORDER BY COALESCE(mts.sort_order, 1), mtq.sort_order, mtq.question_id) = 1),
         FALSE, FALSE
  FROM _tmp_mock_mtq mtq
  LEFT JOIN _tmp_mock_secs mts ON mts.id = mtq.section_id;

  v_resp := pg_catalog.jsonb_build_object(
    'attempt', row_to_json(v_attempt),
    'started', TRUE,
    'resumed', FALSE,
    'expired_attempt_auto_submitted', FALSE
  );
  UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
  WHERE user_id = v_user_id AND operation = 'start_mock_attempt' AND idempotency_key = p_idempotency_key;
  RETURN v_resp;
END;
$$;

REVOKE ALL ON FUNCTION public.start_mock_attempt(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_mock_attempt(UUID, UUID) TO authenticated;

-- Fail-Closed Safe Mock Presentation RPC (Zero Live Mutable Fallback!)
DROP FUNCTION IF EXISTS public.get_mock_attempt_presentation(UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.get_mock_attempt_presentation(p_attempt_id UUID)
RETURNS TABLE (
  question_id UUID,
  source_section_id UUID,
  sort_order INTEGER,
  snapshot_status TEXT,
  question_type public.question_type,
  stem TEXT,
  secondary_stem TEXT,
  passage_text TEXT,
  options_snapshot JSONB,
  match_right_labels TEXT[],
  marks NUMERIC(5,2),
  negative_marks NUMERIC(5,2),
  evaluation_mode TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_user_id UUID := auth.uid(); v_attempt public.test_attempts%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = p_attempt_id AND (user_id = v_user_id OR public.is_admin());
  IF NOT FOUND THEN RAISE EXCEPTION 'Mock attempt not found or access denied' USING ERRCODE = '42501'; END IF;

  IF v_attempt.historical_reconstruction_status = 'complete_immutable_snapshot' THEN
    RETURN QUERY
    SELECT q.question_id, q.source_section_id, q.sort_order, 'COMPLETE_IMMUTABLE_SNAPSHOT'::TEXT AS snapshot_status,
           q.question_type_snapshot, q.stem_snapshot, q.secondary_stem_snapshot, q.passage_text_snapshot,
           q.options_snapshot, q.match_right_labels_snapshot, q.marks_snapshot, q.negative_marks_snapshot,
           q.evaluation_mode_snapshot
    FROM public.mock_attempt_question_snapshots q
    LEFT JOIN public.mock_attempt_section_snapshots s
      ON s.attempt_id = q.attempt_id AND s.source_section_id = q.source_section_id
    WHERE q.attempt_id = p_attempt_id
    ORDER BY COALESCE(s.sort_order, 1) ASC, q.sort_order ASC, q.question_id ASC;
  ELSIF v_attempt.status = 'in_progress' THEN
    RAISE EXCEPTION 'In-progress mock attempt % missing immutable snapshot (R6-CRIT-02)', p_attempt_id USING ERRCODE = '23514';
  ELSE
    RETURN QUERY
    SELECT ta.question_id, ta.section_id, ROW_NUMBER() OVER (ORDER BY ta.created_at ASC, ta.id ASC)::INTEGER,
           upper(COALESCE(NULLIF(v_attempt.historical_reconstruction_status, ''), 'incomplete_legacy'))::TEXT AS snapshot_status,
           NULL::public.question_type, NULL::TEXT, NULL::TEXT, NULL::TEXT,
           '[]'::jsonb, NULL::TEXT[], NULL::NUMERIC(5,2), NULL::NUMERIC(5,2), NULL::TEXT
    FROM public.test_answers ta
    WHERE ta.attempt_id = p_attempt_id
    ORDER BY ta.created_at ASC, ta.id ASC;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.get_mock_attempt_presentation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_mock_attempt_presentation(UUID) TO authenticated;

-- ============================================================================
-- 4A.3 get_mock_attempt_review(...) — Snapshot-Only Caller Contract (R4-CRITICAL-01)
--      Zero Mutable Fallback to Live questions / question_answer_keys!
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_mock_attempt_review(UUID) RESTRICT;

CREATE OR REPLACE FUNCTION public.get_mock_attempt_review(p_attempt_id UUID)
RETURNS TABLE (
  question_id UUID,
  snapshot_status TEXT,
  correct_option_labels TEXT[],
  structured_answer JSONB,
  explanation TEXT,
  verified_answer_key TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_mock public.mock_tests%ROWTYPE;
  v_now TIMESTAMPTZ := pg_catalog.now();
BEGIN
  IF v_user_id IS NULL OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'Forbidden: active account required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = p_attempt_id AND user_id = v_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mock attempt not found or access denied' USING ERRCODE = '42501'; END IF;

  IF v_attempt.status NOT IN ('submitted', 'auto_submitted') THEN
    RAISE EXCEPTION 'Answer key review locked until mock attempt is submitted' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_mock FROM public.mock_tests WHERE id = v_attempt.mock_test_id;
  IF v_mock.answer_release_policy = 'after_window' THEN
    IF v_mock.available_until IS NOT NULL AND v_now < v_mock.available_until THEN
      RAISE EXCEPTION 'Detailed answers released after scheduled window closes at % UTC', v_mock.available_until USING ERRCODE = '42501';
    END IF;
  ELSIF v_mock.answer_release_policy = 'manual_release' THEN
    IF v_mock.answers_released_at IS NULL OR v_now < v_mock.answers_released_at THEN
      RAISE EXCEPTION 'Detailed answers not released yet' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_attempt.historical_reconstruction_status = 'complete_immutable_snapshot' THEN
    RETURN QUERY
    SELECT
      g.question_id,
      'COMPLETE_IMMUTABLE_SNAPSHOT'::TEXT AS snapshot_status,
      g.correct_option_labels_snapshot,
      public.sanitize_student_structured_answer(q.question_type_snapshot, g.structured_answer_snapshot, TRUE),
      g.explanation_snapshot,
      g.verified_answer_key_snapshot
    FROM public.mock_attempt_grading_snapshots g
    JOIN public.mock_attempt_question_snapshots q
      ON q.attempt_id = g.attempt_id AND q.question_id = g.question_id
    WHERE g.attempt_id = p_attempt_id;
  ELSE
    -- Incomplete / legacy cohort: NEVER join live public.questions or public.question_answer_keys!
    -- Preserves stored test_answers responses/scores verbatim and explicitly flags answer-key unavailability.
    RETURN QUERY
    SELECT
      ta.question_id,
      upper(COALESCE(NULLIF(v_attempt.historical_reconstruction_status, ''), 'legacy_snapshot_unavailable'))::TEXT AS snapshot_status,
      ARRAY[]::TEXT[] AS correct_option_labels,
      '{}'::jsonb AS structured_answer,
      NULL::TEXT AS explanation,
      NULL::TEXT AS verified_answer_key
    FROM public.test_answers ta
    WHERE ta.attempt_id = p_attempt_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.get_mock_attempt_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_mock_attempt_review(UUID) TO authenticated;
```

```sql
-- ============================================================================
-- 6. CR-13 Separated FKs: [5A] Common Policy-Independent vs [5B] PROP-RET-01
-- ============================================================================
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_paper_id_fkey,
  ADD CONSTRAINT questions_paper_id_fkey FOREIGN KEY (paper_id) REFERENCES public.papers (id) ON DELETE RESTRICT;
ALTER TABLE public.pyq_attempts
  DROP CONSTRAINT IF EXISTS pyq_attempts_question_id_fkey,
  ADD CONSTRAINT pyq_attempts_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions (id) ON DELETE RESTRICT;
ALTER TABLE public.practice_session_questions
  DROP CONSTRAINT IF EXISTS practice_session_questions_session_id_fkey,
  ADD CONSTRAINT practice_session_questions_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.practice_sessions (id) ON DELETE RESTRICT,
  DROP CONSTRAINT IF EXISTS practice_session_questions_question_id_fkey,
  ADD CONSTRAINT practice_session_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions (id) ON DELETE RESTRICT;
ALTER TABLE public.practice_session_answers
  DROP CONSTRAINT IF EXISTS practice_session_answers_session_id_fkey,
  ADD CONSTRAINT practice_session_answers_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.practice_sessions (id) ON DELETE RESTRICT,
  DROP CONSTRAINT IF EXISTS practice_session_answers_question_id_fkey,
  ADD CONSTRAINT practice_session_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions (id) ON DELETE RESTRICT;
ALTER TABLE public.mock_tests
  DROP CONSTRAINT IF EXISTS mock_tests_exam_cycle_id_fkey,
  ADD CONSTRAINT mock_tests_exam_cycle_id_fkey FOREIGN KEY (exam_cycle_id) REFERENCES public.exam_cycles (id) ON DELETE RESTRICT;
ALTER TABLE public.test_attempts
  DROP CONSTRAINT IF EXISTS test_attempts_mock_test_id_fkey,
  ADD CONSTRAINT test_attempts_mock_test_id_fkey FOREIGN KEY (mock_test_id) REFERENCES public.mock_tests (id) ON DELETE RESTRICT;
ALTER TABLE public.test_answers
  DROP CONSTRAINT IF EXISTS test_answers_attempt_id_fkey,
  ADD CONSTRAINT test_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.test_attempts (id) ON DELETE RESTRICT,
  DROP CONSTRAINT IF EXISTS test_answers_question_id_fkey,
  ADD CONSTRAINT test_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions (id) ON DELETE RESTRICT,
  DROP CONSTRAINT IF EXISTS test_answers_section_id_fkey;

-- [5B] USER-ROOT FKs — PENDING OWNER DECISION PROP-RET-01 (Policy A vs Policy B)
-- * Policy A (Pseudonymized Retention): profiles_id_fkey -> ON DELETE RESTRICT + user FKs RESTRICT (incl. pyq_attempts, practice_*, test_*) + PII scrub workflow.
-- * Policy B (Audited Pre-Profile Full Purge): user FKs ON DELETE RESTRICT + audited retention purge across Mock, Practice, AND PYQ attempts/snapshots (`historical_maintenance_audit_log`) BEFORE profile delete.

-- ============================================================================
-- STEP 4B: Outbox Fencing (Non-Deletable Durable Epoch, R2-HIGH-08),
--          State-Machine & Delivery-Ledger Guards (CR-14)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.account_auth_sync_locks (
  target_user_id UUID PRIMARY KEY,
  lock_owner_token UUID NULL,
  lock_fencing_epoch BIGINT NOT NULL DEFAULT 1 CHECK (lock_fencing_epoch >= 1),
  lease_expires_at TIMESTAMPTZ NULL,
  reverify_after TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT chk_sync_lock_lease_pair CHECK ((lock_owner_token IS NULL) = (lease_expires_at IS NULL))
);

CREATE TABLE IF NOT EXISTS public.account_auth_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id UUID NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('ban', 'unban')),
  auth_sync_version BIGINT NOT NULL CHECK (auth_sync_version >= 1),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'confirmed', 'dead_letter')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  confirmed_at TIMESTAMPTZ NULL,
  CONSTRAINT uq_account_auth_outbox_user_version UNIQUE (target_user_id, auth_sync_version),
  CONSTRAINT chk_outbox_confirmed_ts CHECK ((status = 'confirmed') = (confirmed_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.account_auth_delivery_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outbox_id UUID NOT NULL REFERENCES public.account_auth_outbox (id) ON DELETE RESTRICT,
  lock_fencing_epoch BIGINT NOT NULL CHECK (lock_fencing_epoch >= 1),
  claim_token UUID NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('dispatched', 'confirmed', 'retry_scheduled', 'dead_lettered', 'stale_ignored')),
  error_summary TEXT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.account_auth_sync_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_auth_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_auth_delivery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_auth_sync_locks, public.account_auth_outbox, public.account_auth_delivery_attempts
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_account_auth_sync_locks()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'R2-HIGH-08: account_auth_sync_locks non-deletable (clear lease instead; Policy B purge requires dedicated retention release)'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.target_user_id IS DISTINCT FROM OLD.target_user_id THEN RAISE EXCEPTION 'target_user_id immutable' USING ERRCODE = '42501'; END IF;
  IF NEW.lock_fencing_epoch < OLD.lock_fencing_epoch THEN RAISE EXCEPTION 'Epoch regression forbidden' USING ERRCODE = '42501'; END IF;
  IF NEW.lock_owner_token IS NOT NULL AND NEW.lock_owner_token IS DISTINCT FROM OLD.lock_owner_token
     AND NEW.lock_fencing_epoch <= OLD.lock_fencing_epoch THEN
    RAISE EXCEPTION 'New lock_owner_token MUST increment lock_fencing_epoch' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_guard_account_auth_sync_locks BEFORE UPDATE OR DELETE ON public.account_auth_sync_locks
  FOR EACH ROW EXECUTE FUNCTION public.guard_account_auth_sync_locks();

CREATE OR REPLACE FUNCTION public.guard_outbox_original_event_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'confirmed' THEN RAISE EXCEPTION 'Cannot delete unresolved outbox event %', OLD.id USING ERRCODE = '42501'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.target_user_id IS DISTINCT FROM OLD.target_user_id
     OR NEW.action IS DISTINCT FROM OLD.action OR NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version
     OR NEW.payload IS DISTINCT FROM OLD.payload OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Core outbox attributes immutable' USING ERRCODE = '42501';
  END IF;
  IF NEW.attempt_count < OLD.attempt_count THEN RAISE EXCEPTION 'attempt_count cannot decrease' USING ERRCODE = '42501'; END IF;
  IF OLD.status = 'confirmed' AND NEW.status IS DISTINCT FROM 'confirmed' THEN RAISE EXCEPTION 'Confirmed outbox terminal' USING ERRCODE = '42501';
  ELSIF OLD.status = 'pending' AND NEW.status NOT IN ('pending', 'processing', 'confirmed') THEN RAISE EXCEPTION 'Illegal transition' USING ERRCODE = '42501';
  ELSIF OLD.status = 'dead_letter' AND NEW.status NOT IN ('dead_letter', 'pending') THEN RAISE EXCEPTION 'Dead-letter replay via pending only' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_guard_account_auth_outbox_immutability BEFORE UPDATE OR DELETE ON public.account_auth_outbox
  FOR EACH ROW EXECUTE FUNCTION public.guard_outbox_original_event_immutability();

CREATE OR REPLACE FUNCTION public.guard_delivery_attempts_append_only()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp -- <PENDING_PROP_SP_01>
AS $$
DECLARE v_parent_status TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'delivery_attempts strictly append-only' USING ERRCODE = '42501'; END IF;
  SELECT status INTO v_parent_status FROM public.account_auth_outbox WHERE id = OLD.outbox_id;
  IF v_parent_status IS DISTINCT FROM 'confirmed' THEN RAISE EXCEPTION 'Parent outbox not confirmed' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER trg_guard_delivery_attempts_append_only BEFORE UPDATE OR DELETE ON public.account_auth_delivery_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_delivery_attempts_append_only();

-- STEP 4C: Storage Direct Client Signing Removal (SEC03-F37 + R2-14 Staging Gate)
DROP POLICY IF EXISTS "study_materials_storage_student_published_read" ON storage.objects;
DROP POLICY IF EXISTS "study_materials_storage_admin_all" ON storage.objects;
CREATE POLICY "study_materials_storage_admin_all" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'study-materials' AND public.is_admin())
  WITH CHECK (bucket_id = 'study-materials' AND public.is_admin());
```

---

## Step 5 — Updated Stage 3 / Staging Acceptance Matrix (`Revision 13 Additions`) & Hold Boundary

All preserved tests (`NEG-01..06`, `POS-01`, `SEC01-*`, `SEC02-*`, `SEC03-*`, `CR*`, `R2*`) PLUS:
- **`R3C1-TRIG-01..02` (`CRITICAL-01`):** `INSERT`/`UPDATE` on `test_attempts` AND `mock_attempt_question_snapshots` / `mock_attempt_grading_snapshots` executes `verify_test_attempt_snapshot_parity()` cleanly without `record "new" has no field "attempt_id"`.
- **`R3C2-WRK-01..03` (`CRITICAL-02` & `HIGH-04`):** `SECURITY DEFINER` owner (`postgres`) invoked under `authenticated` JWT cannot satisfy `_is_trusted_auth_worker_context()`; `system_reconcile_initial_profile_sync()` rejects `anon`/`authenticated` (`42501`), succeeds strictly under verified worker/service-role reconciler, and preserves stricter `GoTrue` ban / `PG is_active = FALSE` states.
- **`R3C3-REV-01..04` (`CRITICAL-03`):** Pre-submit calls to `get_pyq_solution`, `get_practice_session_review`, `get_mock_attempt_review` fail `42501` / return `0` keys across all 9 formats; uncommitted drafts in `'immediate'` mode stay unrevealed; post-submit/post-release calls strip `numerical_tolerance` cleanly.
- **`R3H2-ACL-01` (`HIGH-02`):** `has_column_privilege` proves `is_correct`, `match_pair_key`, `verified_answer_key`, `numerical_tolerance`, and `explanation` = `false` for `PUBLIC`, `anon`, and `authenticated`.
- **`R3H5-BUNDLE-CON-01..04` (`HIGH-05`):** Concurrent same-`p_idempotency_key` `admin_save_question_bundle` calls serialize on `admin_rpc_idempotency`, clean TX rollback frees key for retry, completed replay returns stored response (`0` duplicate writes), payload mismatch rejects `NP409`.
- **`R3H6-PAR-01..03` (`HIGH-06`):** Deleting 1 `mock_attempt_grading_snapshots` row or swapping a `question_id` fails at commit (`23514`) even if total row counts accidentally equal; section snapshot count mismatch fails `23514`.
- **`R5C1-HIST-01..06` (`R4-CRITICAL-01` Historical Snapshot Integrity):**
  1. `submit_pyq_attempt()` acquires Class 3 `FOR SHARE` locks, creates `pyq_attempt_question_snapshots`, binds `grading_snapshot_id` via `DEFERRABLE INITIALLY DEFERRED` FK, and returns `'COMPLETE_IMMUTABLE_SNAPSHOT'` (without `numerical_tolerance`).
  2. Subsequent Admin edits to live `questions.marks`, `questions.numerical_tolerance`, or `question_answer_keys.correct_option_labels`/`structured_answer`/`explanation` do **zero** change to future `get_pyq_solution()`, `get_practice_session_review()`, or `get_mock_attempt_review()` outputs for already-captured attempts.
  3. Concurrent `submit_pyq_attempt()` same-`p_idempotency_key` serializes cleanly (`completed` replay vs `NP409` mismatch), and direct client `INSERT/UPDATE/DELETE` on `pyq_attempts` or `pyq_attempt_question_snapshots` fails `42501`.
  4. Legacy PYQ, Practice (`has_question_snapshot = FALSE`), and Mock (`historical_reconstruction_status <> 'complete_immutable_snapshot'`) attempts return explicit `'LEGACY_SNAPSHOT_UNAVAILABLE'` / `'PARTIAL_SNAPSHOT_INCOMPLETE'` with empty answer keys and **zero** queries against mutable `questions`/`question_answer_keys`, while preserving stored `submitted_answer`, `is_correct`, `marks_awarded`, and session/attempt totals verbatim.
  5. Uncommitted `'on_submit'` Practice drafts still return `0` rows from `get_practice_session_review()` even when un-snapshotted; pre-attempt `get_pyq_solution()` still rejects `42501`.
- **`R5H3-IMP-01..05` (`R4-HIGH-03` Client vs Server Importer Count & Receipt Integrity):**
  1. Valid batch (`10` submitted + `2` precheck duplicates + `1` precheck invalid with disjoint in-range `source_row_number`s + `p_duplicate_rows`) persists `total_rows = 13`, `valid_rows = 10`, `imported_count = 10`, **`duplicate_rows = 0`**, `invalid_rows = 0`, `client_precheck_duplicate_rows = 2`, `client_precheck_invalid_rows = 1`, and marks `question_import_errors.source` cleanly (`'client_precheck_invalid'`, `'client_precheck_duplicate'`, `'server_error'`, `'server_duplicate'`).
  2. Forged `p_duplicate_count > 0` or `p_invalid_count <> jsonb_array_length(p_error_rows)` never alters canonical server `duplicate_rows`/`valid_rows`/`imported_count`; mismatched lengths reject `NP400`.
  3. Duplicate `row_number` in `p_error_rows` or `p_duplicate_rows` rejects `NP400`.
  4. Out-of-range `row_number` (`<= 0` or `> total_original_rows`) or missing `source_row_number` when precheck omits rows rejects `NP400`.
  5. Overlapping row numbers across `{submitted}`, `{precheck_invalid}`, and `{precheck_duplicate}` reject `NP400`.
- **`R5H1-MATCH-01..05` (`R4-HIGH-01` Independent Match-Following Right-Side Domain Validation):**
  1. Missing/empty independent `right_labels` fails `NP400` even if `pairs` values are unique.
  2. Unknown right-side value (e.g. `pairs = {"A":"I","B":"V"}` when `right_labels = ["I","II"]`) fails `NP400`.
  3. Missing right-side domain member (`right_labels` cardinality mismatch or omitted target) fails `NP400`.
  4. Duplicate right-side value in `pairs` (`{"A":"I","B":"I"}`) fails `NP400`.
  5. Normalized collision inside `right_labels` (`["i", " I "]`) fails `NP400`.
- **`R6A-PYQ-RET-01..04` (`R5-CRIT-01` PYQ Acyclic DAG + Policy B Retention Order):**
  1. Direct `DELETE FROM public.pyq_attempts` BEFORE deleting child `pyq_attempt_question_snapshots` fails immediately (`ON DELETE RESTRICT`).
  2. Deleting child `pyq_attempt_question_snapshots` cleanly under `pyq_attempt_retention_purge` WITHOUT deleting parent `pyq_attempts` fails at `COMMIT` (`23514` via `verify_pyq_attempt_snapshot_parity()`).
  3. Audited Policy B 1-TX sequence (`audit log + 2 targets -> DELETE snapshot -> DELETE attempt -> COMMIT`) succeeds cleanly with zero residual orphan rows.
  4. Direct `UPDATE` or un-audited `DELETE` on either `pyq_attempts` or `pyq_attempt_question_snapshots` fails `42501`.
- **`R6B-IMP-DUP-01..05` (`R5-HIGH-01` Precheck Duplicate Receipts + Server Duplicate Detection):**
  1. Submitting batch with `p_duplicate_count <> jsonb_array_length(p_duplicate_rows)`, duplicate `row_number` in `p_duplicate_rows`, out-of-range `row_number`, or overlap between `{submitted}`, `{precheck_invalid}`, and `{precheck_duplicate}` fails `NP400`.
  2. Submitting two identical normalized questions `(paper_id, question_type, whitespace-normalized lower(stem))` inside one batch increments `server_duplicate_rows` & `duplicate_rows = 1`, skips duplicate insert, and writes `question_import_errors.source = 'server_duplicate'`.
  3. Submitting a normalized question already existing (non-archived) in `public.questions` increments `server_duplicate_rows` & `duplicate_rows = 1` without creating duplicate question rows; concurrency test across two admins serializes via `pg_advisory_xact_lock`.
  4. Precheck omitted duplicates (`client_precheck_duplicate_rows`) never inflate server `duplicate_rows` or `server_duplicate_rows`, and always reconcile: `server_submitted_rows = imported_count + server_failed_rows + server_duplicate_rows`.
- **`R6C-MATCH-PRES-01..04` (`R5-HIGH-02` Match-Following Student Presentation + Secrecy Contract):**
  1. Pre-submit active student `SELECT` on `public.questions` returns `match_right_labels` (`26` non-secret columns) and `get_practice_session_presentation()` / `mock_attempt_question_snapshots` returns `match_right_labels_snapshot` + safe `options_snapshot` while `question_options.match_pair_key`, `is_correct`, `structured_answer`, `numerical_tolerance`, and `explanation` remain strictly withheld (`false` ACL / omitted).
  2. `match_following` attempt UI renders full List I (`options`) and List II (`match_right_labels`) without `question_answer_keys` access.
  3. Post-reveal (`submit_pyq_attempt`, `get_pyq_solution`, `get_practice_session_review`, `get_mock_attempt_review`) returns `{"pairs": ...}` solely from frozen attempt snapshot cleanly.
- **`R7C-DUP-SYNC-01..03` (`R6-CRIT-01` Cross-Writer Duplicate Serialization & Partial Unique Index):**
  1. Concurrent `_run_question_batch_import()` and direct `admin_save_question_bundle()` inserting identical `(paper_id, question_type, normalized lower(stem))` serialize via `_acquire_question_identity_lock()`: winner persists once, direct admin loser fails `NP409` (or importer increments `server_duplicate_rows = 1` + logs `source = 'server_duplicate'`); zero duplicate active rows commit (`uq_questions_active_normalized_identity`).
  2. `admin_set_question_status()` activating/un-archiving a duplicate normalized question serializes via `_acquire_question_identity_lock()` and fails `NP409`.
  3. Archived duplicate permits inserting/importing a new non-archived question cleanly.
- **`R7D-SNAP-CAP-01..05` (`R6-CRIT-02` Complete Practice & Mock Atomic Capture + Fail-Closed Presentation):**
  1. `create_practice_session()` locks Class 3 `FOR SHARE`, creates `practice_sessions` + `practice_session_questions` + `practice_session_question_snapshots` (capturing `match_right_labels_snapshot` and full keys), and rejects missing/unpublished items cleanly with full TX rollback.
  2. `start_mock_attempt()` locks `mock_tests FOR SHARE` -> Class 3 Question Tree `FOR SHARE`, populates `test_attempts` + `mock_attempt_section_snapshots` + `mock_attempt_question_snapshots` (incl. `match_right_labels_snapshot`) + `mock_attempt_grading_snapshots` + `test_answers` in one atomic TX.
  3. Post-capture Admin mutation of `questions.stem`, `match_right_labels`, `numerical_tolerance`, or `question_answer_keys` causes zero change to `get_practice_session_presentation()` / `get_mock_attempt_presentation()` or post-submit reviews.
  4. Active/paused Practice or `'in_progress'` Mock attempt lacking complete snapshot fails closed (`23514`) on presentation RPC (`0` mutable live `questions` reads).
  5. Finalized legacy Practice (`has_question_snapshot = FALSE`) or Mock (`incomplete_legacy`) returns explicit `LEGACY_SNAPSHOT_UNAVAILABLE` / `INCOMPLETE_LEGACY` with `NULL` prompt/options/`match_right_labels` (`0` mutable live `questions` reads).
- **`R7E-JSON-LBL-01..03` (`R6-MED-01` & `R7-NEW-02` Strict JSON String Element & Explicit `null` Validation):**
  1. Passing numeric `[1, 2]`, boolean `[true, false]`, element `["A", null]`, explicit top-level JSON `null` (`"match_right_labels": null`, `"right_labels": null`, `"correct_option_labels": null`), object `[{}]`, or non-array value into `question.match_right_labels`, `answer_key.right_labels`, or `answer_key.correct_option_labels` rejects `NP400` (while omitting the optional key on non-`match_following` questions passes cleanly).
  2. Passing JSON number/boolean inside `structured_answer.pairs` values (`{"A": 1}`) rejects `NP400` in `_assert_question_bundle_valid()`.
  3. Valid JSON string labels (`["I", "II"]`, `"pairs": {"A": "I", "B": "II"}`) pass cleanly and normalize uppercase.
- **`R8-MOCK-CON-01..05` (`R7-NEW-01` + `R8-NEW-01` + `R8-NEW-02` Mock Attempt Serialization, Safe Expiry Commit, & Preflight Uniqueness Gates):**
  1. Calling `start_mock_attempt(p_mock_test_id, NULL)` rejects immediately with `NP400` (mandatory `p_idempotency_key`).
  2. Two simultaneous PostgreSQL connections calling `start_mock_attempt()` for the same `(user_id, mock_test_id)` with **same `p_idempotency_key`** serialize cleanly on `start_mock:` lock and create exactly `1` `test_attempts` row + `1` set of snapshots + `'completed'` replay (`started: true, resumed: false, expired_attempt_auto_submitted: false`).
  3. Two simultaneous connections calling `start_mock_attempt()` for the same `(user_id, mock_test_id)` with **different `p_idempotency_key`s** serialize: Connection A inserts `1` active attempt (`uq_test_attempts_active_per_user_mock`), Connection B resumes that exact `in_progress` attempt (`started: false, resumed: true, expired_attempt_auto_submitted: false`) without creating a second attempt or violating `max_attempts`.
  4. **(`R8-NEW-01`) Expired active attempt finalization succeeds cleanly without exception rollback:** When `max_attempts = 1` and an expired `in_progress` attempt exists, calling `start_mock_attempt(p_mock_test_id, key1)` executes `submit_mock_attempt(v_active.id, TRUE)` (`status = 'auto_submitted'`), stores `'completed'` in `student_rpc_idempotency`, and returns cleanly (so the outer transaction commits both changes) `{started: false, resumed: false, expired_attempt_auto_submitted: true, attempt_limit_reached: true, can_start_new_attempt: false, code: 'MAX_ATTEMPTS_REACHED', auto_submitted_attempt: ...}`. Retrying with `key1` returns the identical cached receipt; calling again with a fresh `key2` sees zero `in_progress` rows and raises `42501` (`Maximum allowed attempts (1) reached`), while attempt #1 stays `'auto_submitted'` (never stuck `'in_progress'`). When `max_attempts > current_count` and schedule window is open, expired auto-submit returns cleanly so the outer transaction commits (`can_start_new_attempt: true, code: 'EXPIRED_ATTEMPT_FINALIZED'`), allowing a subsequent fresh-key call to start attempt `N+1`.
  5. **(`R8-NEW-02`) Preflight Fail-Stop Guard on Legacy Duplicate Attempts:** Before `uq_test_attempts_active_per_user_mock` and `uq_test_attempts_user_mock_attempt_num` are created, running the preflight `DO` block on seeded duplicate `in_progress` `(user_id, mock_test_id)` rows or duplicate `(user_id, mock_test_id, attempt_number)` rows aborts fail-stop (`23505`) without auto-deleting, merging, renumbering, or rewriting any historical `test_attempts` record.
- **`R8-SEQ-STR-01..02` (`R7-NEW-03` + `R8-NEW-03` Strict Sequence Ordering JSON Validation):**
  1. Passing **top-level JSON `null` (`{"sequence": null}`)**, array-element `null` (`["A", null]`), numeric (`[1, 2]`), boolean (`[true, false]`), empty (`[]`), or non-array into `structured_answer.sequence` rejects `NP400` in both `_assert_question_bundle_valid()` and `admin_save_question_bundle()`.
  2. Passing valid JSON string permutation (`["C", "A", "D", "B"]`) normalizes uppercase and stores `{"sequence": ["C", "A", "D", "B"]}`.
- **`R10-MOCK-CLK-01..03` (`R9-NEW-01` + `R11-NEW-01` + `R12-NEW-01` Post-Lock Authoritative `clock_timestamp()` Under Advisory-Lock Wait):**
  1. **`R10-MOCK-CLK-01` (Attempt Expires During Advisory-Lock Wait — Preserved Expiry Path):** Fixture intentionally seeds `1` existing `in_progress` attempt (`expires_at = T1`). Connection A opens a transaction before `expires_at` (`T0`) and holds the `start_mock:` advisory lock past `expires_at`; Connection B begins its transaction before `expires_at` (`now() < expires_at`) and blocks on `start_mock:`. When Connection A releases the lock after `expires_at`, Connection B captures `pg_catalog.clock_timestamp() >= expires_at`, refuses to resume the expired attempt, executes `submit_mock_attempt(v_active.id, TRUE)` (`status = 'auto_submitted'`), and returns `{started: false, resumed: false, expired_attempt_auto_submitted: true, ...}` so the outer transaction commits `'auto_submitted'`.
  2. **`R10-MOCK-CLK-02` (Scheduled Window Closes During Advisory-Lock Wait — Distinct New-Attempt vs Expired-Attempt Outcomes):** Connection A holds `start_mock:` across `mock_tests.available_until`; Connection B begins its transaction before `available_until` (`now() < available_until`) and waits on `start_mock:` until after `available_until`, then refreshes `clock_timestamp() >= available_until`:
     - **(a) New-Attempt Rejection Path** *(fixture: `0` `in_progress` attempts, `0` expired active attempts, count `< max_attempts`)*: rejects new attempt creation with `42501` (`Scheduled mock test availability window has closed`), `0` attempts created.
     - **(b) Expired-Attempt Auto-Submit Path** *(fixture: `1` expired `in_progress` attempt)*: finalizes via `submit_mock_attempt(v_active.id, TRUE)` and returns `{started: false, window_closed: true, can_start_new_attempt: false, code: 'WINDOW_CLOSED'}` without raising `42501` so the outer transaction commits `'auto_submitted'`.
  3. **`R10-MOCK-CLK-03` (`available_from` Opens During Advisory-Lock Wait — New-Attempt Creation):** *Mandatory Preconditions:* (i) `0` existing `in_progress` attempts for `(user_id, mock_test_id)`, (ii) `0` expired active attempts that could enter the auto-submit-and-return branch, (iii) existing attempt count `< max_attempts`, and (iv) exercises new-attempt creation only (not resume or expiry finalization). Connection A holds `start_mock:` across `mock_tests.available_from` (while still `< available_until`); Connection B begins its transaction *before* `available_from` (`now() < available_from`) and blocks on `pg_advisory_xact_lock(...)`, reaching the initial schedule check **only after** advisory lock acquisition. Once Connection A releases after `available_from`, Connection B captures `pg_catalog.clock_timestamp() >= available_from`, passes the initial schedule check, completes Tier 2/Class 3 validation, and starts the new attempt using final post-lock `clock_timestamp()`.
- **`R11-MOCK-CLK-03..05` (`R10-NEW-01` + `R11-NEW-01` + `R12-NEW-01` Direct Before-Open Guard & Post-Tier-2/Class-3 Lock-Wait Boundaries — Shared Mandatory Fixture Preconditions):**
  *For ALL tests `R11-MOCK-CLK-03`, `R11-MOCK-CLK-04`, and `R11-MOCK-CLK-05`:* (i) **zero existing `in_progress` attempts** for the tested `(user_id, mock_test_id)`, (ii) **zero expired active attempts** that could enter the auto-submit-and-return branch, (iii) **existing attempt count `< max_attempts`**, and (iv) **scope strictly exercises new-attempt creation** (neither resume nor expiry finalization).
  1. **`R11-MOCK-CLK-03` (Schedule Window Closes During Tier 2 / Class 3 Question-Tree Lock Wait):** *(Preconditions: `0 in_progress`, `0 expired active`, count `< max_attempts`, new-attempt path).* Scheduled `mock_tests` window is OPEN (`available_from <= clock_timestamp() < available_until`) when Connection B passes the initial schedule check; Connection A concurrently holds a blocking lock on a participating `questions` (Class 3) or `mock_test_questions` (Tier 2) row across `available_until`. After Connection A releases past `available_until`, Connection B completes Tier 2 and Class 3 `FOR SHARE` validation, refreshes `v_now := pg_catalog.clock_timestamp()`, observes `v_now >= available_until`, and rejects new attempt creation with `42501` (`Scheduled mock test availability window has closed`), creating `0` `test_attempts` rows and `0` snapshots.
  2. **`R11-MOCK-CLK-04` (Post-`available_from` Tier 2 / Class 3 Lock Wait Determines Authoritative `started_at` & `expires_at`):** *(Preconditions: `0 in_progress`, `0 expired active`, count `< max_attempts`, new-attempt path; `available_from` has **already passed** when the initial schedule check executes: `available_from <= clock_timestamp() < available_until`).* Connection B then waits on a Tier 2 or Class 3 `FOR SHARE` lock (remaining `< available_until`). After acquiring and validating all locks, `start_mock_attempt()` refreshes `v_now := pg_catalog.clock_timestamp()`, confirms schedule eligibility, and writes `started_at = v_now` and `expires_at = LEAST(v_now + duration_minutes, available_until)` from that **final post-Tier-2/Class-3** `clock_timestamp()` rather than the earlier pre-Tier-2 timestamp.
  3. **`R11-MOCK-CLK-05` (Direct Before-Open Rejection):** *(Preconditions: `0 in_progress`, `0 expired active`, count `< max_attempts`, new-attempt path).* Calling `start_mock_attempt()` when post-advisory-lock `clock_timestamp() < available_from` at the initial schedule check immediately rejects with `42501` (`Scheduled mock test opens at ... UTC`) without entering Tier 2/Class 3 locks (`0` `test_attempts` rows created).

**Governance Lock Preserved:** **`OFFLINE SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`** (`0` `src/` edits, `0` `0019+` migrations, `0` DB/SQL runs, `0` Git commits/pushes, `OD-S1-T1 = HOLD`, `Gate 08 = FAIL_STOP`, `Stage 2 Design Freeze = BLOCKED`, `Stage 3 = BLOCKED`).
