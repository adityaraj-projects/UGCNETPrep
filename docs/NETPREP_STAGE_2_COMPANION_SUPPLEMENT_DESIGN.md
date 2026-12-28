# NETPrep Stage 2 — Offline Companion Supplemental Specification (Remaining `SPECIFICATION_INCOMPLETE` Runtime, Admin Mock, Outbox & Edge Signer Contracts)

**Document Revision:** Revision 1 *(Additive Offline Design Closing Remaining `SPECIFICATION_INCOMPLETE` Components Without Modifying Companion Spec Revision 13)*  
**Document Status:** **`OFFLINE DESIGN SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`**  
**Target Baselines Preserved Unmodified:**
- [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) **Revision 13** (`SHA-256: A62BCE190A7B938B45E7A2E51E6D04567374147636D657CA142BF033F8C4AC1A`)
- [`NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`](NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md) **Revision 2** (`SHA-256: 7A003C402DB25FF31524398AC8721EA0B2C0B2323AE5EB55A2A810F1673B010B`)
- [`NETPREP_STAGE_2_V1_SEC_01_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_01_DESIGN.md) **Revision 16**, [`NETPREP_STAGE_2_V1_SEC_03_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_03_DESIGN.md) **Revision 13**
- [`NETPREP_STAGE_2_PROP_RET_01_DESIGN.md`](NETPREP_STAGE_2_PROP_RET_01_DESIGN.md) **Revision 8**, [`NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md`](NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md) **Revision 4**, [`NETPREP_STAGE_2_PROP_STG_01_DESIGN.md`](NETPREP_STAGE_2_PROP_STG_01_DESIGN.md) **Revision 1**, [`NETPREP_STAGE_4_FRONTEND_CUTOVER_AUDIT.md`](NETPREP_STAGE_4_FRONTEND_CUTOVER_AUDIT.md) **Revision 1**

> [!CAUTION]
> **STRICT GOVERNANCE & ZERO-EXECUTION BOUNDARY:**
> - **Additive Offline Spec Only:** Expands remaining runtime Practice/Mock RPCs (`0014`/`0018` hardening replacements), Admin Mock Authoring RPCs, Outbox Sync Claim/Confirm RPCs, and the `issue-material-signed-url` Edge Function contract so ZERO component remains unspecified before Stage 4 coding.
> - **Zero Side Effects:** Zero SQL executed, zero DB connections, zero `src/` edits, `supabase/migrations/0001`–`0018` intact (`0019` absent/unauthorized), zero Git commits/pushes.
> - **Active Holds Preserved:** `OD-S1-T1 = HOLD`, `Gate 08 = FAIL_STOP`, `PROP-OWN-01 Candidate B` & `PROP-WRK-01 Path A` = conditional pending Stage 3/Staging proof, `PROP-RET-01 Policy B = NOT OWNER-APPROVED`, `Stage 2 Freeze = BLOCKED`, `Stage 3 = BLOCKED`, `Migration 0019+ = NOT AUTHORIZED`.

---

## 0. Why This Supplement Was Required (Loopholes Discovered in `0014` & `0018`)

Inspecting `supabase/migrations/0014_phase5_hardening.sql` and `0018_phase6_audit_remediation.sql` against [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) Revision 13 confirmed four concrete loopholes that remained unspecified in verbatim SQL/Edge code:

1. **Practice Lifecycle (`0014:104, 168, 231, 305`):** Existing `pause_practice_session`, `resume_practice_session`, `save_practice_answer`, and `submit_practice_session` lack `Tier 0` `profiles FOR KEY SHARE`, still use `SET search_path = public`, still join mutable `questions`/`question_answer_keys` instead of `practice_session_question_snapshots`, trust caller `p_is_answered`, and omit `commit_practice_answer()`.
2. **Mock Runtime (`0018:69, 179`):** Existing `save_mock_answer()` joins mutable `mock_test_questions`/`mock_test_sections` AND raises an exception AFTER calling `submit_mock_attempt(..., TRUE)` when expired (rolling back auto-submit in the same TX — exact `R8-NEW-01` rollback bug!). Existing `submit_mock_attempt()` joins mutable `mock_test_questions`/`questions`/`question_answer_keys` instead of `mock_attempt_grading_snapshots`, and both lack `Tier 0 FOR KEY SHARE` and `SET search_path = pg_catalog, public, pg_temp`.
3. **Admin Mock Authoring (`mockTestService.ts` vs `V1-SEC-03`):** Once `V1-SEC-03` revokes direct `authenticated` DML on `mock_tests`, `mock_test_sections`, `mock_test_questions`, direct writes break unless replaced by `admin_save_mock_bundle()`, `admin_set_mock_status()`, `admin_archive_mock()`, and hardened `clone_mock_test()`.
4. **Auth Outbox Worker RPCs & `issue-material-signed-url` Edge Spec:** Exact verbatim SQL for claiming `account_auth_outbox` + confirming ban/unban via `profile_maintenance_auth_log` (`system_claim_auth_outbox_events()`, `system_confirm_account_auth_sync()`) and exact Edge handler rules for `issue-material-signed-url` (`<= 300s`).

---

## 1. Practice Runtime Lifecycle RPCs (`V1-SEC-01` Class 1 + `Tier 0 FOR KEY SHARE`)

Every mutating Practice RPC strictly executes **Tier 0** (`SELECT 1 FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE`) **FIRST** before locking `practice_sessions` (`Tier 1`) or `student_rpc_idempotency` (`Tier 2`), sets `search_path = pg_catalog, public, pg_temp` (`PROP-SP-01`), uses `pg_catalog.clock_timestamp()`, and reads **strictly** from `practice_session_question_snapshots` (`0` queries against live `questions` or `question_answer_keys`).

### 1.1 `pause_practice_session()` & `resume_practice_session()`

```sql
-- PROPOSED STAGE 4 REPLACEMENT (0014:104, 168) — OFFLINE DESIGN ONLY, NOT AUTHORIZED
CREATE OR REPLACE FUNCTION public.pause_practice_session(p_session_id UUID)
RETURNS public.practice_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid         UUID := auth.uid();
  v_ok          BOOLEAN := FALSE;
  v_session     public.practice_sessions%ROWTYPE;
  v_now         TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_remaining   INTEGER;
  v_new_elapsed INTEGER;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  -- Tier 0: Pessimistic lock on active non-frozen profile BEFORE session lock!
  SELECT TRUE INTO v_ok FROM public.profiles
  WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active'
  FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_session FROM public.practice_sessions
  WHERE id = p_session_id AND user_id = v_uid
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found' USING ERRCODE = '42501'; END IF;
  IF v_session.has_question_snapshot IS NOT TRUE THEN
    RAISE EXCEPTION 'Legacy un-snapshotted session cannot be mutated cleanly' USING ERRCODE = '42501';
  END IF;
  IF v_session.status IN ('submitted', 'expired') THEN
    RAISE EXCEPTION 'Cannot pause terminal session (%)' , v_session.status USING ERRCODE = '42501';
  END IF;
  IF v_session.status = 'paused' THEN RETURN v_session; END IF;

  IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND v_now >= v_session.expires_at THEN
    -- Finalize expiry cleanly in DB and return row (caller detects status = 'expired' without exception rollback!)
    UPDATE public.practice_sessions
    SET status = 'expired',
        elapsed_seconds = COALESCE(v_session.time_limit_seconds, v_session.elapsed_seconds),
        updated_at = v_now
    WHERE id = p_session_id
    RETURNING * INTO v_session;
    RETURN v_session;
  END IF;

  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL AND v_session.expires_at IS NOT NULL THEN
    v_remaining := GREATEST(0, EXTRACT(EPOCH FROM (v_session.expires_at - v_now))::INTEGER);
    v_new_elapsed := GREATEST(v_session.elapsed_seconds, v_session.time_limit_seconds - v_remaining);
  ELSE
    v_new_elapsed := v_session.elapsed_seconds + GREATEST(
      0, EXTRACT(EPOCH FROM (v_now - COALESCE(v_session.updated_at, v_session.started_at)))::INTEGER
    );
  END IF;

  UPDATE public.practice_sessions
  SET status = 'paused', paused_at = v_now, elapsed_seconds = v_new_elapsed, updated_at = v_now
  WHERE id = p_session_id
  RETURNING * INTO v_session;
  RETURN v_session;
END;
$$;

CREATE OR REPLACE FUNCTION public.resume_practice_session(p_session_id UUID)
RETURNS public.practice_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid       UUID := auth.uid();
  v_ok        BOOLEAN := FALSE;
  v_session   public.practice_sessions%ROWTYPE;
  v_now       TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_remaining INTEGER;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT TRUE INTO v_ok FROM public.profiles
  WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active'
  FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF v_session.status IN ('submitted', 'expired') THEN
    RAISE EXCEPTION 'Cannot resume terminal session' USING ERRCODE = '42501';
  END IF;
  IF v_session.status = 'active' THEN RETURN v_session; END IF;

  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL THEN
    v_remaining := GREATEST(0, v_session.time_limit_seconds - COALESCE(v_session.elapsed_seconds, 0));
    IF v_remaining <= 0 THEN
      UPDATE public.practice_sessions SET status = 'expired', updated_at = v_now WHERE id = p_session_id RETURNING * INTO v_session;
      RETURN v_session;
    END IF;
    UPDATE public.practice_sessions
    SET status = 'active', paused_at = NULL, expires_at = v_now + pg_catalog.make_interval(secs => v_remaining), updated_at = v_now
    WHERE id = p_session_id RETURNING * INTO v_session;
  ELSE
    UPDATE public.practice_sessions
    SET status = 'active', paused_at = NULL, updated_at = v_now
    WHERE id = p_session_id RETURNING * INTO v_session;
  END IF;
  RETURN v_session;
END;
$$;
```

### 1.2 `save_practice_answer()`, `commit_practice_answer()` & `submit_practice_session()`

- **`save_practice_answer(p_session_id UUID, p_question_id UUID, p_submitted_answer JSONB, p_is_marked_for_review BOOLEAN DEFAULT FALSE, p_response_time_seconds INTEGER DEFAULT 0)`:**
  1. Drops caller-trusted `p_is_answered` / `p_check_now` / `p_is_complete` completely!
  2. Executes `Tier 0` `profiles FOR KEY SHARE` -> `Tier 1` `practice_sessions FOR UPDATE`. If timed & `v_now > v_session.expires_at`, transitions `status := 'expired'` and returns `{ saved: false, expired: true }` without exception rollback.
  3. Reads frozen row from `public.practice_session_question_snapshots` (`snap`) ONLY (`42501` if absent).
  4. Locks/checks existing `practice_session_answers`: if `OLD.is_committed = TRUE`, immediately rejects **`42501` (`Committed answer is immutable`)**.
  5. Calls `v_norm := public.sanitize_student_structured_answer(snap.question_type_snapshot, p_submitted_answer, snap.options_snapshot, snap.match_right_labels_snapshot, FALSE)` (`is_commit = FALSE`, allowing partial drafts & scalar `'numerical'` drafts per `OD-SEC01-01`).
  6. Upserts `practice_session_answers` setting server-derived `is_answered := (v_norm->>'is_answered')::boolean`, `has_question_snapshot := TRUE`, `grading_snapshot_id := snap.id`, `legacy_record_state := 'snapshotted'`, `is_committed := FALSE`.
- **`commit_practice_answer(p_session_id UUID, p_question_id UUID, p_submitted_answer JSONB, p_response_time_seconds INTEGER, p_idempotency_key UUID)`:**
  1. `Tier 0` `profiles FOR KEY SHARE` -> `Tier 1` `practice_sessions FOR UPDATE` (`reveal_policy = 'immediate'` required; `'on_submit'` rejects `42501`) -> `Tier 2` `student_rpc_idempotency` (`operation = 'commit_practice_answer'`, `pending` claim / `completed` replay / `NP409` payload mismatch).
  2. Reads frozen `snap` (`practice_session_question_snapshots`); verifies existing answer row is NOT already `is_committed = TRUE` (`42501`).
  3. Calls `sanitize_student_structured_answer(..., TRUE)` (`is_commit = TRUE`, enforcing `100%` completeness for `match_following`, `sequence_ordering`, etc.).
  4. Grades strictly against `snap.correct_option_labels_snapshot`, `snap.structured_answer_snapshot`, `snap.marks_snapshot`, `snap.negative_marks_snapshot`, `snap.evaluation_mode_snapshot`, `snap.numerical_tolerance_snapshot` (`0` access to live `questions`/`question_answer_keys`!).
  5. Sets `is_committed = TRUE, committed_at = clock_timestamp(), has_question_snapshot = TRUE, grading_snapshot_id = snap.id`, updates `student_rpc_idempotency` to `'completed'`, and returns sanitized explanation/correct answer **WITHOUT** `numerical_tolerance_snapshot`.
- **`submit_practice_session(p_session_id UUID, p_elapsed_seconds INTEGER DEFAULT 0, p_idempotency_key UUID)`:**
  1. `Tier 0` `profiles FOR KEY SHARE` -> `Tier 1` `practice_sessions FOR UPDATE` -> `Tier 2` `student_rpc_idempotency` (`operation = 'submit_practice_session'`).
  2. Verifies `v_session.has_question_snapshot = TRUE`, `COUNT(snap.*) = v_session.total_questions`, AND `ROUND(SUM(snap.marks_snapshot), 2) = v_session.max_marks` (`RAISE EXCEPTION 'NP500_SNAPSHOT_INTEGRITY'` if mismatched — never recalculates from live `questions`!).
  3. Loops over `practice_session_question_snapshots` LEFT JOIN `practice_session_answers`:
     - Committed rows (`is_committed = TRUE`): preserve committed score/correctness verbatim.
     - Uncommitted `'immediate'` `numerical` rows with valid finite scalar draft: grade once as attempted per `OD-SEC01-01` (`N1 APPROVED`) using frozen `snap.*`, mark `is_committed = TRUE`.
     - Other uncommitted drafts (e.g. `'on_submit'` sessions): sanitize (`is_commit = FALSE -> is_answered` / completeness) and grade strictly from frozen `snap.*`, marking terminal `is_committed = TRUE`.
  4. Updates `practice_sessions` (`status = 'submitted'`, exact server counters & scores, capped elapsed), marks `student_rpc_idempotency = 'completed'`, and returns exact UI summary keys (`session_id`, `already_submitted`, `total_questions`, `attempted_count`, `correct_count`, `incorrect_count`, `unattempted_count`, `marks_obtained`, `max_marks`, `accuracy_pct`).

---

## 2. Mock Runtime & Admin Authoring RPCs (`V1-SEC-03` Completeness)

### 2.1 Hardened `save_mock_answer()` & `submit_mock_attempt()` (`0018:69, 179` Replacements)

1. **`save_mock_answer(p_attempt_id, p_question_id, p_submitted_answer, p_is_visited, p_is_answered_ignored, p_is_marked_for_review, p_response_time_seconds, p_current_section_id, p_current_question_index)`:**
   - **Step 0 (`Tier 0`):** `profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE`.
   - **Step 1 (`Tier 1`):** `test_attempts WHERE id = p_attempt_id AND user_id = v_uid FOR UPDATE`; assert `v_attempt.historical_reconstruction_status = 'complete_immutable_snapshot'`.
   - **Step 2 (Fix `0018` Rollback Bug!):** If `v_attempt.expires_at IS NOT NULL AND pg_catalog.clock_timestamp() > v_attempt.expires_at`, call `PERFORM public.submit_mock_attempt(p_attempt_id, TRUE, NULL);` AND **`RETURN jsonb_build_object('saved', FALSE, 'expired_attempt_auto_submitted', TRUE, 'attempt_id', p_attempt_id);`** — **NEVER** `RAISE EXCEPTION` after `submit_mock_attempt()`!
   - **Step 3 (Frozen Snapshots Only):** Resolve `v_q_snap` from **`mock_attempt_question_snapshots`** (replacing mutable `mock_test_questions`!) and enforce sequential section order strictly from **`mock_attempt_section_snapshots`** (`sort_order`) using `v_attempt.allow_section_switching` / attempt-start snapshot.
   - **Step 4:** Derive `is_answered` cleanly via `sanitize_student_structured_answer(v_q_snap.question_type_snapshot, p_submitted_answer, v_q_snap.options_snapshot, v_q_snap.match_right_labels_snapshot, FALSE)` and upsert `test_answers`.
2. **`submit_mock_attempt(p_attempt_id UUID, p_auto_submit BOOLEAN DEFAULT FALSE, p_idempotency_key UUID DEFAULT NULL)`:**
   - **Step 0 (`Tier 0`):** `profiles FOR KEY SHARE` (for caller `auth.uid()` checks; note system auto-submit path from `start_mock_attempt` / `save_mock_answer` already passed `Tier 0` on active session owner).
   - **Step 1 (`Tier 1`):** `test_attempts FOR UPDATE`. Optional `Tier 2` `student_rpc_idempotency` (`'submit_mock_attempt'`) when caller supplies `p_idempotency_key`; if already terminal (`'submitted'`/`'auto_submitted'`), returns stored summary cleanly.
   - **Step 2 (Snapshot Invariant):** Verifies `historical_reconstruction_status = 'complete_immutable_snapshot'` AND `COUNT(mock_attempt_question_snapshots) = v_attempt.expected_question_count` AND `COUNT(mock_attempt_grading_snapshots) = v_attempt.expected_question_count` (`RAISE EXCEPTION 'NP500_MOCK_SNAPSHOT_INCOMPLETE'` otherwise).
   - **Step 3 (Pure Snapshot Grading):** Grades 100% from `mock_attempt_question_snapshots` JOIN `mock_attempt_grading_snapshots` JOIN `mock_attempt_section_snapshots` LEFT JOIN `test_answers` (**ZERO joins to `mock_test_questions`, `questions`, or `question_answer_keys`!**), sets `status = CASE WHEN p_auto_submit THEN 'auto_submitted' ELSE 'submitted' END`, computes section breakdown, stores totals, and seals idempotency receipt.

### 2.2 Admin Mock Authoring RPCs (`admin_save_mock_bundle`, `admin_set_mock_status`, `admin_archive_mock`, `clone_mock_test`)

Replaces all direct `authenticated` DML removed from `mockTestService.ts`:
- All 4 RPCs enforce `public.is_admin()` (active admin via Step 1B `is_account_active()`), `SET search_path = pg_catalog, public, pg_temp`, `admin_rpc_idempotency` (`payload_sha256`), and write ONLY closed-vocabulary `admin_activity_logs` records (`PROP-RET-01` `Sec 6.1A`).
- **`admin_save_mock_bundle(p_mock_id UUID NULL, p_mock_meta JSONB, p_sections JSONB, p_idempotency_key UUID)`:** Acquires `mock_tests FOR UPDATE` (`Tier 1`) if updating; **fails closed `42501` if `status <> 'draft'` OR `EXISTS (SELECT 1 FROM test_attempts WHERE mock_test_id = p_mock_id)`**. Validates all referenced `questionIds` exist without duplicates, acquires Class 3 `FOR SHARE` on `questions` + `question_answer_keys`, requires every question to have `status = 'published'` AND `verification_status = 'verified'` if publishing/scheduling, atomically replaces `mock_test_sections` + `mock_test_questions`, and computes canonical `total_marks` cleanly.
- **`admin_set_mock_status(p_mock_id UUID, p_new_status public.content_status, p_idempotency_key UUID)` & `admin_archive_mock(p_mock_id UUID, p_idempotency_key UUID)`:** Acquires `mock_tests FOR UPDATE`; rejects reverting an attempted mock back to `'draft'` (`42501` — forces `clone_mock_test()`); validates every linked question is `'published'`/`'verified'` before transitioning `'draft'/'review' -> 'published'`; `admin_archive_mock` sets `status = 'archived'` safely even when attempts exist (`0` attempt destruction!).
- **`clone_mock_test(p_mock_test_id UUID, p_new_title TEXT DEFAULT NULL)`:** Reworked (`0017:835` replacement) enforcing `public.is_admin()`, `mock_tests FOR SHARE`, `SET search_path = pg_catalog, public, pg_temp`, creating a clean `'draft'` clone + sections + question links (`0` cloned attempts), and logging `action = 'clone_mock'` (`summary = 'CONTENT_CREATED'`, `action_code = 'CLONE_MOCK'`).

---

## 3. Auth Outbox Claim & Confirmation Worker RPCs (`V1-SEC-03` + `PROP-WRK-01`)

Both RPCs require `public._is_trusted_auth_worker_context()`, run `SECURITY DEFINER` (`netprep_definer_owner` proposed), `SET search_path = pg_catalog, public, pg_temp`, and are `REVOKE`d from `PUBLIC, anon, authenticated` (`GRANT EXECUTE TO service_role`):

1. **`system_claim_auth_outbox_events(p_worker_claim_token UUID, p_lease_seconds INTEGER DEFAULT 60, p_batch_limit INTEGER DEFAULT 10)`:**
   - Selects eligible `account_auth_outbox` rows (`status = 'pending' AND next_attempt_at <= clock_timestamp()` OR stalled `'processing'` whose `account_auth_sync_locks.lease_expires_at < clock_timestamp()`) using **`FOR UPDATE OF ob SKIP LOCKED`** (`LIMIT LEAST(GREATEST(p_batch_limit, 1), 25)`).
   - For each claimed user: acquires `account_auth_sync_locks FOR UPDATE`, increments **`lock_fencing_epoch := lock_fencing_epoch + 1`** (`guard_account_auth_sync_locks` compliant!), sets `lock_owner_token := p_worker_claim_token`, `lease_expires_at := clock_timestamp() + make_interval(secs => LEAST(GREATEST(p_lease_seconds, 15), 120))`, updates outbox `status := 'processing', attempt_count := attempt_count + 1`, inserts `'dispatched'` into `account_auth_delivery_attempts`, and returns `(outbox_id, target_user_id, action, auth_sync_version, lock_fencing_epoch)`.
2. **`system_confirm_account_auth_sync(p_outbox_id UUID, p_worker_claim_token UUID, p_fencing_epoch BIGINT, p_outcome TEXT, p_error_summary TEXT DEFAULT NULL)`:**
   - Locks `account_auth_sync_locks` (`FOR UPDATE`) and verifies `lock_owner_token = p_worker_claim_token AND lock_fencing_epoch = p_fencing_epoch AND lease_expires_at >= pg_catalog.clock_timestamp()`. Stale/mismatch logs `'stale_ignored'` into `account_auth_delivery_attempts` and returns `{ applied: false, stale: true }`.
   - **`p_outcome = 'confirmed'`:** Appends `'confirmed'` delivery attempt; locks `profiles FOR UPDATE`; asserts `profiles.auth_sync_version = outbox.auth_sync_version`; inserts single-use `profile_maintenance_auth_log` row (`actor_kind = 'system_auth_worker'`, `actor_id = NULL`, `authorized_operation = CASE WHEN action = 'ban' THEN 'worker_ban_confirm' ELSE 'worker_reactivation_confirm' END`, `outbox_id`, `worker_claim_token`, `worker_fencing_epoch`, `expected_auth_sync_version`, exact `allowed_columns = ARRAY['is_active','effective_account_state','auth_sync_status']`); updates `profiles` (`trg_00` + `trg_01` verify lock/outbox & consume receipt); clears lock lease (`lock_owner_token := NULL, lease_expires_at := NULL`, preserving `lock_fencing_epoch`); sets outbox `status := 'confirmed', confirmed_at := clock_timestamp()`.
   - **`p_outcome IN ('retry_scheduled', 'dead_lettered')`:** Appends attempt row, clears lock lease (`NULL` pair), transitions outbox to `'pending'` (with backoff `next_attempt_at`) or `'dead_letter'` cleanly.

---

## 4. `issue-material-signed-url` Edge Function Contract (`CRIT-03` / `PROP-STG-01`)

Matches [`NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`](NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md) `Sec 4` and [`NETPREP_STAGE_2_PROP_STG_01_DESIGN.md`](NETPREP_STAGE_2_PROP_STG_01_DESIGN.md) `STG-G02`:

1. **Authentication & Fail-Closed Profile Gate (`401`/`403`):**
   - Reject missing/invalid `Authorization: Bearer <jwt>` (`401`) using `userClient.auth.getUser(jwt)`. Never trust any `user_id` or `storage_path` field in JSON request body!
   - Parse strictly `{ materialId: UUID, expiresIn?: number }` (`400` on invalid UUID/extra fields).
   - Via `adminWorkerClient` (`SUPABASE_SERVICE_ROLE_KEY`, Edge runtime ONLY): query `profiles` by authenticated `user.id` -> fail closed **`403 ACCOUNT_INACTIVE`** unless `is_active === true && effective_account_state === 'active'`.
2. **Material Authorization & Hard `<= 300s` TTL Cap:**
   - Query `study_materials` by `materialId`: require found, `status === 'published'`, `visibility === 'public' || visibility === 'authenticated'`, `is_downloadable === true`, non-empty `storage_path` containing no `..` / leading `/`. Otherwise fail closed **`403 MATERIAL_NOT_AVAILABLE`** (or `404`).
   - Compute `const safeTtlSeconds = Math.min(Math.max(Math.trunc(Number(expiresIn ?? 300)), 30), 300);` — server-enforced ceiling `<= 300s` (`5 minutes`).
3. **Storage Signing & Redaction:**
   - Invoke `adminWorkerClient.storage.from('study-materials').createSignedUrl(sm.storage_path, safeTtlSeconds)`. Return `{ signedUrl, expiresInSeconds: safeTtlSeconds }` with `Cache-Control: no-store`. Mask tokens/secrets/signed URLs in Edge telemetry logs.

---

## 5. Additional Acceptance Matrix (`SUPP-*` — Stage 3 / Staging Pending)

| Suite ID | Required Verification Coverage *(Executed Only After Stage 3 Authorization)* |
|---|---|
| **`SUPP-PRAC-01..05`** | Practice `pause`/`resume`/`save`/`commit`/`submit`: verifies `Tier 0 FOR KEY SHARE` blocks suspended accounts (`42501`), `save_practice_answer` ignores `p_is_answered` & never mutates committed answers, `commit_practice_answer` rejects `'on_submit'` & incomplete drafts, expired `pause`/`save` finalizes without TX rollback, and `submit_practice_session` fails closed on `max_marks`/snapshot mismatch while honoring `OD-SEC01-01` uncommitted numerical drafts strictly from frozen snapshots. |
| **`SUPP-MOCK-01..06`** | Mock runtime & authoring: verifies expired `save_mock_answer` commits `auto_submitted` without rollback (`R8-NEW-01` fix), sequential section guard reads `mock_attempt_section_snapshots`, `submit_mock_attempt` grades cleanly even after admin edits/deletes live question keys (`0` mutable joins), `admin_save_mock_bundle` & `admin_set_mock_status` block attempted-mock edits (`42501`), and `clone_mock_test` requires active admin & creates clean `'draft'`. |
| **`SUPP-OUTBOX-01..04`** | Outbox worker & fencing: concurrent workers claiming batch with `SKIP LOCKED` never double-claim, stale worker token/epoch logs `'stale_ignored'` & cannot confirm `profiles`, `'confirmed'` transitions `effective_account_state` cleanly via `profile_maintenance_auth_log` receipt, `'retry_scheduled'`/`'dead_lettered'` preserve `lock_fencing_epoch` monotonicity. |
| **`SUPP-STRG-01..03`** | Direct client `storage.from('study-materials').createSignedUrl` returns `403` (`STG-G02`); `issue-material-signed-url` succeeds with `expiresIn <= 300s` (clamping requested `9999` -> `300`), denies suspended/`draft`/`is_downloadable=false` (`403`), and masks signed URLs/secrets in logs. |
