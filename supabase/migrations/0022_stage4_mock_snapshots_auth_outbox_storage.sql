-- ============================================================================
-- MIGRATION 0022: STAGE 4 MOCK SNAPSHOTS, RUNTIME & ADMIN MOCK RPCS, OUTBOX
--                 WORKERS, EDGE DISPATCH NONCES & STORAGE CUTOVER (V1-SEC-03)
-- Target Branch: feat/stage4-security-hardening (OFFLINE DRAFT — NOT AUTHORIZED FOR EXECUTION)
-- Governance: Reconciles V1-SEC-03/Companion Rev13/PROP-WRK-01 Rev4; isolated
--             Staging proof (STG-G01..08) & formal Stage 3/Prod approval required.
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
SET search_path = pg_catalog, public, pg_temp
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
SET search_path = pg_catalog, public, pg_temp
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
  -- Tier 0 Lock Ordering (CR-RET-02): FOR KEY SHARE on active unlocked profile BEFORE advisory & parent locks
  PERFORM 1 FROM public.profiles WHERE id = v_user_id AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;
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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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

-- STEP 4C: Storage & Study Materials Direct DML Removal (SEC03-F37 + B3-F01 + R2-14 Staging Gate)
DROP POLICY IF EXISTS "study_materials_storage_student_published_read" ON storage.objects;
DROP POLICY IF EXISTS "study_materials_storage_admin_all" ON storage.objects;
CREATE POLICY "study_materials_storage_admin_all" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'study-materials' AND public.is_admin())
  WITH CHECK (bucket_id = 'study-materials' AND public.is_admin());

REVOKE ALL ON TABLE public.study_materials FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.study_materials FROM authenticated;
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT a.attname FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.study_materials'::regclass AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE pg_catalog.format('REVOKE ALL (%I) ON TABLE public.study_materials FROM PUBLIC, anon, authenticated', r.attname);
  END LOOP;
END;
$$;
GRANT SELECT ON TABLE public.study_materials TO authenticated;
DROP POLICY IF EXISTS "study_materials_admin_write" ON public.study_materials;
DROP POLICY IF EXISTS "study_materials_published_read" ON public.study_materials;
CREATE POLICY "study_materials_published_read" ON public.study_materials FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND status = 'published'::public.content_status AND visibility IN ('public', 'authenticated')));

-- Durable storage cleanup outbox for DB-first study material deletions (B3-F01 retry / background worker)
CREATE TABLE IF NOT EXISTS public.study_material_storage_cleanup_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL,
  bucket_id TEXT NOT NULL DEFAULT 'study-materials',
  storage_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'dead_letter')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 10 CHECK (max_attempts >= 1),
  worker_claim_token UUID NULL,
  lease_expires_at TIMESTAMPTZ NULL,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  last_error TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  completed_at TIMESTAMPTZ NULL,
  CONSTRAINT chk_cleanup_lease_pair CHECK (
    (status = 'processing' AND worker_claim_token IS NOT NULL AND lease_expires_at IS NOT NULL)
    OR (status <> 'processing' AND worker_claim_token IS NULL AND lease_expires_at IS NULL)
  ),
  CONSTRAINT chk_cleanup_attempt_bounds CHECK (attempt_count >= 0 AND attempt_count <= max_attempts)
);
CREATE INDEX IF NOT EXISTS idx_material_cleanup_queue_due
  ON public.study_material_storage_cleanup_queue (status, next_attempt_at, created_at)
  WHERE status IN ('pending', 'processing');
ALTER TABLE public.study_material_storage_cleanup_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.study_material_storage_cleanup_queue FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.admin_save_study_material(UUID, JSONB, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_save_study_material(
  p_material_id UUID,
  p_payload JSONB,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS public.study_materials
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id      UUID := auth.uid();
  v_op_name       TEXT := 'admin_save_study_material';
  v_batch_id      UUID := p_idempotency_key;
  v_payload_hash  TEXT;
  v_claim_state   TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_mat           public.study_materials%ROWTYPE;
  v_storage_path  TEXT;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_payload IS NULL OR pg_catalog.jsonb_typeof(p_payload) <> 'object' OR v_batch_id IS NULL THEN
    RAISE EXCEPTION 'Object p_payload and p_idempotency_key are required' USING ERRCODE = 'NP400';
  END IF;

  v_payload_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(COALESCE(p_material_id::text, '') || '|' || p_payload::text, 'UTF8')),
    'hex'
  );
  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (v_actor_id, v_op_name, v_batch_id, v_payload_hash, 'in_progress', pg_catalog.clock_timestamp() + interval '7 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256, response_jsonb INTO v_claim_state, v_existing_hash, v_existing_resp
    FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
    IF v_existing_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' AND (v_existing_resp ? 'id') THEN
      SELECT * INTO v_mat FROM public.study_materials WHERE id = (v_existing_resp ->> 'id')::UUID;
      IF FOUND THEN RETURN v_mat; END IF;
    END IF;
    RAISE EXCEPTION 'Concurrent study material save' USING ERRCODE = '55P03';
  END IF;

  IF p_payload ? 'storage_path' THEN
    v_storage_path := NULLIF(btrim(COALESCE(p_payload ->> 'storage_path', '')), '');
    IF v_storage_path IS NOT NULL AND (
      v_storage_path LIKE '/%' OR v_storage_path LIKE '%..%' OR v_storage_path LIKE '%\\%' OR v_storage_path LIKE '%://%'
    ) THEN
      RAISE EXCEPTION 'Unsafe study_materials storage_path' USING ERRCODE = 'NP400';
    END IF;
  END IF;

  IF p_material_id IS NULL THEN
    IF NULLIF(p_payload ->> 'paper_id', '') IS NULL OR NULLIF(btrim(COALESCE(p_payload ->> 'title', '')), '') IS NULL THEN
      RAISE EXCEPTION 'paper_id and non-empty title required' USING ERRCODE = 'NP400';
    END IF;
    INSERT INTO public.study_materials (
      category_id, exam_cycle_id, subject_id, paper_id, unit_id, topic_id, subtopic_id,
      title, description, material_type, file_type, file_size_bytes, language, total_pages,
      storage_path, external_url, is_downloadable, visibility, status, created_by
    )
    VALUES (
      NULLIF(p_payload ->> 'category_id', '')::UUID,
      NULLIF(p_payload ->> 'exam_cycle_id', '')::UUID,
      NULLIF(p_payload ->> 'subject_id', '')::UUID,
      (p_payload ->> 'paper_id')::UUID,
      NULLIF(p_payload ->> 'unit_id', '')::UUID,
      NULLIF(p_payload ->> 'topic_id', '')::UUID,
      NULLIF(p_payload ->> 'subtopic_id', '')::UUID,
      btrim(p_payload ->> 'title'),
      NULLIF(p_payload ->> 'description', ''),
      COALESCE(NULLIF(p_payload ->> 'material_type', ''), 'pdf_notes'),
      COALESCE(NULLIF(p_payload ->> 'file_type', ''), 'pdf'),
      NULLIF(p_payload ->> 'file_size_bytes', '')::BIGINT,
      COALESCE(NULLIF(p_payload ->> 'language', ''), 'English'),
      NULLIF(p_payload ->> 'total_pages', '')::INTEGER,
      v_storage_path,
      NULLIF(p_payload ->> 'external_url', ''),
      COALESCE((p_payload ->> 'is_downloadable')::BOOLEAN, TRUE),
      COALESCE(NULLIF(p_payload ->> 'visibility', ''), 'authenticated'),
      COALESCE(NULLIF(p_payload ->> 'status', ''), 'draft')::public.content_status,
      v_actor_id
    )
    RETURNING * INTO v_mat;
  ELSE
    SELECT * INTO v_mat FROM public.study_materials WHERE id = p_material_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Study material not found' USING ERRCODE = 'NP400'; END IF;

    UPDATE public.study_materials SET
      category_id = CASE WHEN p_payload ? 'category_id' THEN NULLIF(p_payload ->> 'category_id', '')::UUID ELSE category_id END,
      exam_cycle_id = CASE WHEN p_payload ? 'exam_cycle_id' THEN NULLIF(p_payload ->> 'exam_cycle_id', '')::UUID ELSE exam_cycle_id END,
      subject_id = CASE WHEN p_payload ? 'subject_id' THEN NULLIF(p_payload ->> 'subject_id', '')::UUID ELSE subject_id END,
      paper_id = CASE WHEN p_payload ? 'paper_id' THEN (p_payload ->> 'paper_id')::UUID ELSE paper_id END,
      unit_id = CASE WHEN p_payload ? 'unit_id' THEN NULLIF(p_payload ->> 'unit_id', '')::UUID ELSE unit_id END,
      topic_id = CASE WHEN p_payload ? 'topic_id' THEN NULLIF(p_payload ->> 'topic_id', '')::UUID ELSE topic_id END,
      subtopic_id = CASE WHEN p_payload ? 'subtopic_id' THEN NULLIF(p_payload ->> 'subtopic_id', '')::UUID ELSE subtopic_id END,
      title = CASE WHEN p_payload ? 'title' THEN btrim(p_payload ->> 'title') ELSE title END,
      description = CASE WHEN p_payload ? 'description' THEN NULLIF(p_payload ->> 'description', '') ELSE description END,
      material_type = CASE WHEN p_payload ? 'material_type' THEN COALESCE(NULLIF(p_payload ->> 'material_type', ''), material_type) ELSE material_type END,
      file_type = CASE WHEN p_payload ? 'file_type' THEN COALESCE(NULLIF(p_payload ->> 'file_type', ''), file_type) ELSE file_type END,
      file_size_bytes = CASE WHEN p_payload ? 'file_size_bytes' THEN NULLIF(p_payload ->> 'file_size_bytes', '')::BIGINT ELSE file_size_bytes END,
      language = CASE WHEN p_payload ? 'language' THEN COALESCE(NULLIF(p_payload ->> 'language', ''), language) ELSE language END,
      total_pages = CASE WHEN p_payload ? 'total_pages' THEN NULLIF(p_payload ->> 'total_pages', '')::INTEGER ELSE total_pages END,
      storage_path = CASE WHEN p_payload ? 'storage_path' THEN v_storage_path ELSE storage_path END,
      external_url = CASE WHEN p_payload ? 'external_url' THEN NULLIF(p_payload ->> 'external_url', '') ELSE external_url END,
      is_downloadable = CASE WHEN p_payload ? 'is_downloadable' THEN COALESCE((p_payload ->> 'is_downloadable')::BOOLEAN, is_downloadable) ELSE is_downloadable END,
      visibility = CASE WHEN p_payload ? 'visibility' THEN COALESCE(NULLIF(p_payload ->> 'visibility', ''), visibility) ELSE visibility END,
      status = CASE WHEN p_payload ? 'status' THEN (p_payload ->> 'status')::public.content_status ELSE status END
    WHERE id = p_material_id
    RETURNING * INTO v_mat;
  END IF;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id,
    CASE WHEN p_material_id IS NULL THEN 'create_record' ELSE 'update_record' END,
    'study_materials', v_mat.id,
    pg_catalog.jsonb_build_object('status', v_mat.status::text, 'paper_id', v_mat.paper_id::text)
  );

  UPDATE public.admin_rpc_idempotency
  SET state = 'completed', response_jsonb = pg_catalog.jsonb_build_object('id', v_mat.id)
  WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;

  RETURN v_mat;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_save_study_material(UUID, JSONB, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_study_material(UUID, JSONB, UUID) TO authenticated;
ALTER FUNCTION public.admin_save_study_material(UUID, JSONB, UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.admin_delete_study_material(UUID, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_delete_study_material(
  p_material_id UUID,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id      UUID := auth.uid();
  v_op_name       TEXT := 'admin_delete_study_material';
  v_batch_id      UUID := p_idempotency_key;
  v_payload_hash  TEXT;
  v_claim_state   TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_mat           public.study_materials%ROWTYPE;
  v_cleanup_id    UUID := NULL;
  v_resp          JSONB;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_material_id IS NULL OR v_batch_id IS NULL THEN
    RAISE EXCEPTION 'p_material_id and p_idempotency_key are required' USING ERRCODE = 'NP400';
  END IF;

  v_payload_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_material_id::text, 'UTF8')), 'hex');
  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (v_actor_id, v_op_name, v_batch_id, v_payload_hash, 'in_progress', pg_catalog.clock_timestamp() + interval '7 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256, response_jsonb INTO v_claim_state, v_existing_hash, v_existing_resp
    FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
    IF v_existing_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' AND v_existing_resp IS NOT NULL THEN RETURN v_existing_resp; END IF;
    RAISE EXCEPTION 'Concurrent study material delete' USING ERRCODE = '55P03';
  END IF;

  SELECT * INTO v_mat FROM public.study_materials WHERE id = p_material_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Study material not found' USING ERRCODE = 'NP400'; END IF;

  DELETE FROM public.study_materials WHERE id = p_material_id;

  IF NULLIF(btrim(COALESCE(v_mat.storage_path, '')), '') IS NOT NULL THEN
    INSERT INTO public.study_material_storage_cleanup_queue (
      material_id, bucket_id, storage_path, status, next_attempt_at
    )
    VALUES (
      p_material_id,
      'study-materials',
      v_mat.storage_path,
      'pending',
      pg_catalog.clock_timestamp() + interval '30 seconds'
    )
    RETURNING id INTO v_cleanup_id;
  END IF;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id, 'archive_record', 'study_materials', p_material_id,
    pg_catalog.jsonb_build_object('old_status', v_mat.status::text, 'paper_id', v_mat.paper_id::text)
  );

  v_resp := pg_catalog.jsonb_build_object(
    'deleted', TRUE,
    'id', p_material_id,
    'storage_path', v_mat.storage_path,
    'cleanup_queue_id', v_cleanup_id
  );
  UPDATE public.admin_rpc_idempotency SET state = 'completed', response_jsonb = v_resp
  WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;

  RETURN v_resp;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_delete_study_material(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_study_material(UUID, UUID) TO authenticated;
ALTER FUNCTION public.admin_delete_study_material(UUID, UUID) OWNER TO netprep_definer_owner;

-- Remove unauthenticated-proof client completion bypass (B3-F01-C): ONLY the trusted server-side
-- storage-cleanup-worker RPC (system_confirm_material_storage_cleanup) may mark Storage deletions completed.
DROP FUNCTION IF EXISTS public.admin_complete_material_storage_cleanup(UUID) RESTRICT;

-- Trusted worker RPCs for abandoned B3-F01 storage cleanup jobs (PROP-WRK-01 Rev 4 Path A)
DROP FUNCTION IF EXISTS public.system_claim_material_storage_cleanups(UUID, INTEGER, INTEGER) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_claim_material_storage_cleanups(
  p_worker_claim_token UUID,
  p_lease_seconds INTEGER DEFAULT 60,
  p_batch_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
  queue_id UUID,
  material_id UUID,
  bucket_id TEXT,
  storage_path TEXT,
  attempt_count INTEGER,
  max_attempts INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now       TIMESTAMPTZ;
  v_lease_sec INTEGER := LEAST(GREATEST(COALESCE(p_lease_seconds, 60), 10), 300);
  v_lim       INTEGER := LEAST(GREATEST(COALESCE(p_batch_limit, 20), 1), 50);
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_worker_claim_token IS NULL THEN RAISE EXCEPTION 'Worker claim token required' USING ERRCODE = 'NP400'; END IF;

  v_now := pg_catalog.clock_timestamp();

  -- B3-F01-B: Dead-letter abandoned expired-lease jobs that already exhausted max_attempts
  WITH exhausted AS (
    SELECT q.id
    FROM public.study_material_storage_cleanup_queue q
    WHERE q.status = 'processing'
      AND q.lease_expires_at < v_now
      AND q.attempt_count >= q.max_attempts
    ORDER BY q.created_at ASC, q.id ASC
    FOR UPDATE OF q SKIP LOCKED
  )
  UPDATE public.study_material_storage_cleanup_queue q
  SET status = 'dead_letter',
      worker_claim_token = NULL,
      lease_expires_at = NULL,
      last_error = COALESCE(q.last_error, 'ABANDONED_LEASE_MAX_ATTEMPTS')
  FROM exhausted
  WHERE q.id = exhausted.id;

  -- B3-F01-B: Increment attempt_count strictly ON CLAIM (both pending and abandoned expired leases)
  -- so repeated worker crashes consume retry budget without double-counting inside confirmation.
  RETURN QUERY
  WITH due AS (
    SELECT q.id
    FROM public.study_material_storage_cleanup_queue q
    WHERE q.attempt_count < q.max_attempts
      AND (
        (q.status = 'pending' AND q.next_attempt_at <= v_now)
        OR (q.status = 'processing' AND q.lease_expires_at < v_now)
      )
    ORDER BY q.created_at ASC, q.id ASC
    FOR UPDATE OF q SKIP LOCKED
    LIMIT v_lim
  ),
  upd AS (
    UPDATE public.study_material_storage_cleanup_queue q
    SET status = 'processing',
        attempt_count = q.attempt_count + 1,
        worker_claim_token = p_worker_claim_token,
        lease_expires_at = pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => v_lease_sec)
    FROM due
    WHERE q.id = due.id
    RETURNING q.id, q.material_id, q.bucket_id, q.storage_path, q.attempt_count, q.max_attempts
  )
  SELECT upd.id, upd.material_id, upd.bucket_id, upd.storage_path, upd.attempt_count, upd.max_attempts FROM upd;
END;
$$;
REVOKE ALL ON FUNCTION public.system_claim_material_storage_cleanups(UUID, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_claim_material_storage_cleanups(UUID, INTEGER, INTEGER) TO service_role;
ALTER FUNCTION public.system_claim_material_storage_cleanups(UUID, INTEGER, INTEGER) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.system_confirm_material_storage_cleanup(UUID, UUID, TEXT, TEXT) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_confirm_material_storage_cleanup(
  p_queue_id UUID,
  p_worker_claim_token UUID,
  p_outcome TEXT,
  p_error_summary TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now          TIMESTAMPTZ;
  v_row          public.study_material_storage_cleanup_queue%ROWTYPE;
  v_final_status TEXT;
  v_backoff_sec  INTEGER;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_queue_id IS NULL OR p_worker_claim_token IS NULL THEN
    RAISE EXCEPTION 'p_queue_id and p_worker_claim_token required' USING ERRCODE = 'NP400';
  END IF;
  IF p_outcome NOT IN ('completed', 'retry_scheduled', 'dead_lettered') THEN
    RAISE EXCEPTION 'Invalid cleanup outcome' USING ERRCODE = 'NP400';
  END IF;

  SELECT * INTO v_row FROM public.study_material_storage_cleanup_queue WHERE id = p_queue_id FOR UPDATE;
  v_now := pg_catalog.clock_timestamp(); -- Refresh strictly AFTER row lock
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('applied', FALSE, 'not_found', TRUE);
  END IF;
  IF v_row.status = 'completed' THEN
    RETURN pg_catalog.jsonb_build_object('applied', FALSE, 'already_completed', TRUE);
  END IF;
  IF v_row.status IS DISTINCT FROM 'processing'
     OR v_row.worker_claim_token IS DISTINCT FROM p_worker_claim_token
     OR v_row.lease_expires_at IS NULL
     OR v_row.lease_expires_at < v_now THEN
    RETURN pg_catalog.jsonb_build_object('applied', FALSE, 'stale', TRUE);
  END IF;

  -- attempt_count was already incremented atomically when claimed (zero double-counting!)
  IF p_outcome = 'completed' THEN
    UPDATE public.study_material_storage_cleanup_queue
    SET status = 'completed',
        worker_claim_token = NULL,
        lease_expires_at = NULL,
        last_error = NULL,
        completed_at = COALESCE(completed_at, v_now)
    WHERE id = p_queue_id;
    v_final_status := 'completed';
  ELSIF p_outcome = 'retry_scheduled' THEN
    IF v_row.attempt_count >= v_row.max_attempts THEN
      v_final_status := 'dead_letter';
      UPDATE public.study_material_storage_cleanup_queue
      SET status = 'dead_letter',
          worker_claim_token = NULL,
          lease_expires_at = NULL,
          last_error = NULLIF(left(p_error_summary, 200), '')
      WHERE id = p_queue_id;
    ELSE
      v_final_status := 'pending';
      v_backoff_sec := LEAST(3600, (30 * (2 ^ LEAST(GREATEST(v_row.attempt_count - 1, 0), 7)))::integer);
      UPDATE public.study_material_storage_cleanup_queue
      SET status = 'pending',
          worker_claim_token = NULL,
          lease_expires_at = NULL,
          next_attempt_at = v_now + pg_catalog.make_interval(secs => v_backoff_sec),
          last_error = NULLIF(left(p_error_summary, 200), '')
      WHERE id = p_queue_id;
    END IF;
  ELSE
    v_final_status := 'dead_letter';
    UPDATE public.study_material_storage_cleanup_queue
    SET status = 'dead_letter',
        worker_claim_token = NULL,
        lease_expires_at = NULL,
        last_error = NULLIF(left(p_error_summary, 200), '')
    WHERE id = p_queue_id;
  END IF;

  RETURN pg_catalog.jsonb_build_object('applied', TRUE, 'final_status', v_final_status);
END;
$$;
REVOKE ALL ON FUNCTION public.system_confirm_material_storage_cleanup(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_confirm_material_storage_cleanup(UUID, UUID, TEXT, TEXT) TO service_role;
ALTER FUNCTION public.system_confirm_material_storage_cleanup(UUID, UUID, TEXT, TEXT) OWNER TO netprep_definer_owner;

-- Conditional Candidate B ownership & fail-closed trigger ACLs (PROP-OWN-01 + H-05)
REVOKE ALL ON FUNCTION public.guard_submitted_test_attempt_immutability() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_submitted_test_attempt_immutability() OWNER TO netprep_definer_owner;
REVOKE ALL ON FUNCTION public.guard_test_answer_immutability() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_test_answer_immutability() OWNER TO netprep_definer_owner;
REVOKE ALL ON FUNCTION public.guard_mock_attempt_snapshot_immutability() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_mock_attempt_snapshot_immutability() OWNER TO netprep_definer_owner;
REVOKE ALL ON FUNCTION public.verify_test_attempt_snapshot_parity() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.verify_test_attempt_snapshot_parity() OWNER TO netprep_definer_owner;
ALTER FUNCTION public.start_mock_attempt(UUID, UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.get_mock_attempt_presentation(UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.get_mock_attempt_review(UUID) OWNER TO netprep_definer_owner;
REVOKE ALL ON FUNCTION public.guard_account_auth_sync_locks() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_account_auth_sync_locks() OWNER TO netprep_definer_owner;
REVOKE ALL ON FUNCTION public.guard_outbox_original_event_immutability() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_outbox_original_event_immutability() OWNER TO netprep_definer_owner;
REVOKE ALL ON FUNCTION public.guard_delivery_attempts_append_only() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_delivery_attempts_append_only() OWNER TO netprep_definer_owner;

-- H-05 Hardening of 0016 legacy SECURITY DEFINER mock immutability trigger functions
ALTER FUNCTION public.guard_mock_test_immutability() SET search_path = pg_catalog, public, pg_temp;
REVOKE ALL ON FUNCTION public.guard_mock_test_immutability() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_mock_test_immutability() OWNER TO netprep_definer_owner;
ALTER FUNCTION public.guard_mock_child_immutability() SET search_path = pg_catalog, public, pg_temp;
REVOKE ALL ON FUNCTION public.guard_mock_child_immutability() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_mock_child_immutability() OWNER TO netprep_definer_owner;
-- Drop 0018:69 (9-arg) & 0018:179 (2-arg) overloads so start_mock_attempt()'s submit_mock_attempt(id, TRUE) never collides!
DROP FUNCTION IF EXISTS public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) RESTRICT;
DROP FUNCTION IF EXISTS public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) RESTRICT;

CREATE OR REPLACE FUNCTION public.save_mock_answer(
  p_attempt_id UUID,
  p_question_id UUID,
  p_submitted_answer JSONB DEFAULT '{}'::jsonb,
  p_is_visited BOOLEAN DEFAULT TRUE,
  p_is_marked_for_review BOOLEAN DEFAULT FALSE,
  p_response_time_seconds INTEGER DEFAULT 0,
  p_current_section_id UUID DEFAULT NULL,
  p_current_question_index INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ;
  v_attempt public.test_attempts%ROWTYPE; v_q_snap public.mock_attempt_question_snapshots%ROWTYPE;
  v_allow_switch BOOLEAN; v_duration_mins INTEGER; v_cur_ord INTEGER; v_tgt_ord INTEGER;
  v_norm JSONB; v_is_ans BOOLEAN;
BEGIN
  IF v_uid IS NULL OR p_attempt_id IS NULL OR p_question_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = p_attempt_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_attempt.historical_reconstruction_status IS DISTINCT FROM 'complete_immutable_snapshot' THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  v_now := pg_catalog.clock_timestamp();
  IF v_attempt.status <> 'in_progress' THEN
    RAISE EXCEPTION 'Attempt already %', v_attempt.status USING ERRCODE = '42501';
  END IF;

  -- Fix 0018:106 rollback hazard: commit auto-submit cleanly and RETURN JSON without RAISE EXCEPTION!
  IF v_attempt.expires_at IS NOT NULL AND v_now > v_attempt.expires_at THEN
    PERFORM public.submit_mock_attempt(p_attempt_id, TRUE, NULL);
    RETURN pg_catalog.jsonb_build_object('saved', FALSE, 'expired_attempt_auto_submitted', TRUE, 'attempt_id', p_attempt_id);
  END IF;

  SELECT * INTO v_q_snap FROM public.mock_attempt_question_snapshots WHERE attempt_id = p_attempt_id AND question_id = p_question_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question not in attempt snapshot' USING ERRCODE = '42501'; END IF;

  v_allow_switch := COALESCE((v_attempt.pattern_snapshot ->> 'allow_section_switching')::BOOLEAN, TRUE);
  v_duration_mins := GREATEST(1, COALESCE((v_attempt.pattern_snapshot ->> 'duration_minutes')::INTEGER, 180));

  IF NOT v_allow_switch AND v_attempt.current_section_id IS NOT NULL AND v_q_snap.source_section_id IS NOT NULL THEN
    SELECT sort_order INTO v_cur_ord FROM public.mock_attempt_section_snapshots WHERE attempt_id = p_attempt_id AND source_section_id = v_attempt.current_section_id;
    SELECT sort_order INTO v_tgt_ord FROM public.mock_attempt_section_snapshots WHERE attempt_id = p_attempt_id AND source_section_id = v_q_snap.source_section_id;
    IF v_cur_ord IS NOT NULL AND v_tgt_ord IS NOT NULL AND v_tgt_ord < v_cur_ord THEN
      RAISE EXCEPTION 'Backward section switching restricted' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_norm := public.sanitize_student_structured_answer(
    v_q_snap.question_type_snapshot, COALESCE(p_submitted_answer, '{}'::jsonb), v_q_snap.options_snapshot, v_q_snap.match_right_labels_snapshot, FALSE
  );
  v_is_ans := COALESCE((v_norm ->> 'is_answered')::BOOLEAN, FALSE);

  INSERT INTO public.test_answers (
    attempt_id, question_id, section_id, submitted_answer, is_visited, is_answered, is_marked_for_review, response_time_seconds, answered_at
  )
  VALUES (
    p_attempt_id, p_question_id, v_q_snap.source_section_id, COALESCE(v_norm -> 'sanitized_answer', '{}'::jsonb),
    COALESCE(p_is_visited, TRUE), v_is_ans, COALESCE(p_is_marked_for_review, FALSE),
    LEAST(86400, GREATEST(0, COALESCE(p_response_time_seconds, 0))), CASE WHEN v_is_ans THEN v_now ELSE NULL END
  )
  ON CONFLICT (attempt_id, question_id) DO UPDATE
    SET submitted_answer = EXCLUDED.submitted_answer, is_visited = public.test_answers.is_visited OR EXCLUDED.is_visited,
        is_answered = EXCLUDED.is_answered, is_marked_for_review = EXCLUDED.is_marked_for_review,
        response_time_seconds = public.test_answers.response_time_seconds + EXCLUDED.response_time_seconds,
        answered_at = CASE WHEN EXCLUDED.is_answered THEN v_now ELSE NULL END;

  UPDATE public.test_attempts
  SET current_section_id = COALESCE(v_q_snap.source_section_id, current_section_id),
      current_question_index = COALESCE(GREATEST(0, p_current_question_index), current_question_index),
      time_spent_seconds = LEAST(v_duration_mins * 60, GREATEST(0, EXTRACT(EPOCH FROM (v_now - started_at))::INTEGER))
  WHERE id = p_attempt_id;

  RETURN pg_catalog.jsonb_build_object('saved', TRUE, 'is_answered', v_is_ans, 'saved_at', v_now);
END;
$$;
REVOKE ALL ON FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) TO authenticated;
ALTER FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.submit_mock_attempt(UUID, BOOLEAN) RESTRICT;
DROP FUNCTION IF EXISTS public.submit_mock_attempt(UUID, BOOLEAN, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.submit_mock_attempt(
  p_attempt_id UUID,
  p_auto_submit BOOLEAN DEFAULT FALSE,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ;
  v_attempt public.test_attempts%ROWTYPE; v_q_cnt INTEGER := 0; v_g_cnt INTEGER := 0;
  v_duration_mins INTEGER; v_payload_hash TEXT; v_claim TEXT; v_ex_hash TEXT; v_ex_resp JSONB;
  v_rec RECORD; v_is_correct BOOLEAN; v_marks NUMERIC(6,2);
  v_total_q INTEGER := 0; v_attempted INTEGER := 0; v_correct INTEGER := 0; v_incorrect INTEGER := 0;
  v_total_score NUMERIC(7,2) := 0; v_max_marks NUMERIC(7,2) := 0; v_accuracy NUMERIC(5,2) := 0;
  v_percentage NUMERIC(5,2) := 0; v_time_spent INTEGER := 0; v_final_status TEXT; v_breakdown JSONB := '[]'::jsonb; v_resp JSONB;
BEGIN
  IF v_uid IS NULL OR p_attempt_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = p_attempt_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_attempt.historical_reconstruction_status IS DISTINCT FROM 'complete_immutable_snapshot' THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  v_now := pg_catalog.clock_timestamp();

  IF p_idempotency_key IS NOT NULL THEN
    v_payload_hash := pg_catalog.encode(pg_catalog.digest(p_attempt_id::text || '|' || COALESCE(p_auto_submit, FALSE)::text, 'sha256'), 'hex');
    INSERT INTO public.student_rpc_idempotency (user_id, operation, idempotency_key, payload_sha256, status)
    VALUES (v_uid, 'submit_mock_attempt', p_idempotency_key, v_payload_hash, 'pending')
    ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING RETURNING status INTO v_claim;
    IF NOT FOUND THEN
      SELECT status, payload_sha256, response_jsonb INTO v_claim, v_ex_hash, v_ex_resp
      FROM public.student_rpc_idempotency WHERE user_id = v_uid AND operation = 'submit_mock_attempt' AND idempotency_key = p_idempotency_key;
      IF v_ex_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
      IF v_claim = 'completed' THEN RETURN v_ex_resp; END IF;
      IF v_claim = 'expired_tombstone' THEN RAISE EXCEPTION 'Tombstone expired' USING ERRCODE = 'NP410'; END IF;
      RAISE EXCEPTION 'Submission in progress' USING ERRCODE = '55P03';
    END IF;
  END IF;

  IF v_attempt.status IN ('submitted', 'auto_submitted') THEN
    v_resp := pg_catalog.jsonb_build_object(
      'attempt_id', v_attempt.id, 'already_submitted', TRUE, 'status', v_attempt.status,
      'total_questions', COALESCE(v_attempt.expected_question_count, 0), 'attempted_count', v_attempt.attempted_count,
      'correct_count', v_attempt.correct_count, 'incorrect_count', v_attempt.incorrect_count,
      'unattempted_count', v_attempt.unattempted_count, 'total_score', v_attempt.total_score,
      'max_marks', v_attempt.max_marks, 'accuracy_pct', v_attempt.accuracy_pct,
      'percentage_pct', v_attempt.percentage_pct, 'time_spent_seconds', v_attempt.time_spent_seconds,
      'section_breakdown', v_attempt.section_breakdown
    );
    IF p_idempotency_key IS NOT NULL THEN
      UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
      WHERE user_id = v_uid AND operation = 'submit_mock_attempt' AND idempotency_key = p_idempotency_key;
    END IF;
    RETURN v_resp;
  END IF;

  SELECT COUNT(*)::INTEGER INTO v_q_cnt FROM public.mock_attempt_question_snapshots WHERE attempt_id = p_attempt_id;
  SELECT COUNT(*)::INTEGER INTO v_g_cnt FROM public.mock_attempt_grading_snapshots WHERE attempt_id = p_attempt_id;
  IF v_q_cnt <> COALESCE(v_attempt.expected_question_count, -1) OR v_g_cnt <> v_q_cnt THEN
    RAISE EXCEPTION 'NP500_MOCK_SNAPSHOT_INCOMPLETE: q=%, g=%, exp=%', v_q_cnt, v_g_cnt, v_attempt.expected_question_count USING ERRCODE = '23514';
  END IF;

  -- Pure frozen snapshot loop (0 joins to mock_test_questions / questions / question_answer_keys!)
  FOR v_rec IN
    SELECT q.question_id, q.source_section_id, q.question_type_snapshot, q.marks_snapshot, q.negative_marks_snapshot,
           q.evaluation_mode_snapshot, g.numerical_tolerance_snapshot, g.correct_option_labels_snapshot, g.structured_answer_snapshot,
           ta.id AS answer_id, COALESCE(ta.is_answered, FALSE) AS is_answered, COALESCE(ta.submitted_answer, '{}'::jsonb) AS submitted_answer
    FROM public.mock_attempt_question_snapshots q
    JOIN public.mock_attempt_grading_snapshots g ON g.attempt_id = q.attempt_id AND g.question_id = q.question_id
    LEFT JOIN public.test_answers ta ON ta.attempt_id = q.attempt_id AND ta.question_id = q.question_id
    WHERE q.attempt_id = p_attempt_id ORDER BY q.sort_order ASC, q.question_id ASC
  LOOP
    v_total_q := v_total_q + 1;
    v_max_marks := v_max_marks + v_rec.marks_snapshot;
    IF v_rec.is_answered THEN
      v_attempted := v_attempted + 1;
      SELECT ev.is_correct, ev.marks_awarded INTO v_is_correct, v_marks FROM public._evaluate_snapshot_answer(
        v_rec.question_type_snapshot, v_rec.marks_snapshot, v_rec.negative_marks_snapshot, v_rec.evaluation_mode_snapshot,
        v_rec.numerical_tolerance_snapshot, v_rec.correct_option_labels_snapshot, v_rec.structured_answer_snapshot, v_rec.submitted_answer
      ) ev;
      IF v_is_correct THEN v_correct := v_correct + 1; ELSE v_incorrect := v_incorrect + 1; END IF;
      v_total_score := v_total_score + v_marks;
      IF v_rec.answer_id IS NOT NULL THEN
        UPDATE public.test_answers SET is_correct = v_is_correct, marks_awarded = v_marks WHERE id = v_rec.answer_id;
      END IF;
    END IF;
  END LOOP;

  SELECT COALESCE(pg_catalog.jsonb_agg(row_to_json(sec_stats) ORDER BY sec_stats.sec_order), '[]'::jsonb) INTO v_breakdown
  FROM (
    SELECT q.source_section_id AS section_id, COALESCE(ms.title_snapshot, 'General Section') AS title,
           ms.paper_number, COALESCE(ms.sort_order, 1) AS sec_order, COUNT(*) AS total_questions,
           COUNT(*) FILTER (WHERE COALESCE(ta.is_answered, FALSE) = TRUE) AS attempted,
           COUNT(*) FILTER (WHERE ta.is_correct = TRUE) AS correct,
           COUNT(*) FILTER (WHERE COALESCE(ta.is_answered, FALSE) = TRUE AND ta.is_correct = FALSE) AS incorrect,
           COUNT(*) FILTER (WHERE COALESCE(ta.is_answered, FALSE) = FALSE) AS unattempted,
           COALESCE(SUM(COALESCE(ta.marks_awarded, 0)), 0) AS marks_obtained,
           COALESCE(SUM(q.marks_snapshot), 0) AS max_marks,
           COALESCE(SUM(COALESCE(ta.response_time_seconds, 0)), 0) AS time_spent_seconds
    FROM public.mock_attempt_question_snapshots q
    LEFT JOIN public.mock_attempt_section_snapshots ms ON ms.attempt_id = q.attempt_id AND ms.source_section_id = q.source_section_id
    LEFT JOIN public.test_answers ta ON ta.attempt_id = q.attempt_id AND ta.question_id = q.question_id
    WHERE q.attempt_id = p_attempt_id
    GROUP BY q.source_section_id, COALESCE(ms.title_snapshot, 'General Section'), ms.paper_number, COALESCE(ms.sort_order, 1)
  ) sec_stats;

  IF v_attempted > 0 THEN v_accuracy := ROUND((v_correct::NUMERIC / v_attempted) * 100, 2); END IF;
  IF v_max_marks > 0 THEN v_percentage := LEAST(100, GREATEST(0, ROUND((v_total_score / v_max_marks) * 100, 2))); END IF;
  v_duration_mins := GREATEST(1, COALESCE((v_attempt.pattern_snapshot ->> 'duration_minutes')::INTEGER, 180));
  v_time_spent := LEAST(v_duration_mins * 60, GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_attempt.started_at))::INTEGER));
  v_final_status := CASE WHEN p_auto_submit OR (v_attempt.expires_at IS NOT NULL AND v_now >= v_attempt.expires_at) THEN 'auto_submitted' ELSE 'submitted' END;

  UPDATE public.test_attempts
  SET status = v_final_status, submitted_at = v_now, total_score = v_total_score, max_marks = v_max_marks,
      attempted_count = v_attempted, correct_count = v_correct, incorrect_count = v_incorrect,
      unattempted_count = GREATEST(0, v_total_q - v_attempted), accuracy_pct = v_accuracy,
      percentage_pct = v_percentage, time_spent_seconds = v_time_spent, section_breakdown = v_breakdown
  WHERE id = p_attempt_id;

  v_resp := pg_catalog.jsonb_build_object(
    'attempt_id', p_attempt_id, 'already_submitted', FALSE, 'status', v_final_status, 'total_questions', v_total_q,
    'attempted_count', v_attempted, 'correct_count', v_correct, 'incorrect_count', v_incorrect,
    'unattempted_count', GREATEST(0, v_total_q - v_attempted), 'total_score', v_total_score, 'max_marks', v_max_marks,
    'accuracy_pct', v_accuracy, 'percentage_pct', v_percentage, 'time_spent_seconds', v_time_spent, 'section_breakdown', v_breakdown
  );
  IF p_idempotency_key IS NOT NULL THEN
    UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
    WHERE user_id = v_uid AND operation = 'submit_mock_attempt' AND idempotency_key = p_idempotency_key;
  END IF;
  RETURN v_resp;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_mock_attempt(UUID, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_mock_attempt(UUID, BOOLEAN, UUID) TO authenticated;
ALTER FUNCTION public.submit_mock_attempt(UUID, BOOLEAN, UUID) OWNER TO netprep_definer_owner;


-- ============================================================================
-- 2.2 ADMIN MOCK AUTHORING RPCS (mockTestService.ts REPLACEMENT)
-- ============================================================================
DROP FUNCTION IF EXISTS public.admin_save_mock_bundle(UUID, JSONB, JSONB, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_save_mock_bundle(
  p_mock_id UUID DEFAULT NULL,
  p_mock_meta JSONB DEFAULT '{}'::jsonb,
  p_sections JSONB DEFAULT '[]'::jsonb,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS public.mock_tests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id       UUID := auth.uid();
  v_op_name        TEXT := 'admin_save_mock_bundle';
  v_batch_id       UUID := COALESCE(p_idempotency_key, gen_random_uuid());
  v_payload_hash   TEXT;
  v_claim_state    TEXT;
  v_existing_hash  TEXT;
  v_existing_resp  JSONB;
  v_mock           public.mock_tests%ROWTYPE;
  v_target_status  public.content_status := COALESCE(NULLIF(p_mock_meta ->> 'status', '')::public.content_status, 'draft'::public.content_status);
  v_sec            JSONB;
  v_sec_idx        INTEGER := 0;
  v_new_sec_id     UUID;
  v_q_id           UUID;
  v_q_ids          UUID[] := ARRAY[]::UUID[];
  v_all_q_ids      UUID[] := ARRAY[]::UUID[];
  v_locked_q_cnt   INTEGER := 0;
  v_bad_q_cnt      INTEGER := 0;
  v_global_sort    INTEGER := 0;
  v_computed_marks NUMERIC(7,2) := 0;
  v_title          TEXT := NULLIF(btrim(COALESCE(p_mock_meta ->> 'title', '')), '');
  v_action_txt     TEXT;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: active admin required' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR v_title IS NULL THEN
    RAISE EXCEPTION 'p_idempotency_key and non-empty mock title required' USING ERRCODE = 'NP400';
  END IF;
  IF pg_catalog.jsonb_typeof(p_sections) <> 'array' THEN
    RAISE EXCEPTION 'p_sections must be a JSON array' USING ERRCODE = 'NP400';
  END IF;

  v_payload_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_object('mock_id', p_mock_id, 'meta', p_mock_meta, 'sections', p_sections)::text, 'UTF8'
  )), 'hex');

  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (v_actor_id, v_op_name, v_batch_id, v_payload_hash, 'in_progress', pg_catalog.clock_timestamp() + interval '7 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256, response_jsonb INTO v_claim_state, v_existing_hash, v_existing_resp
    FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
    IF v_existing_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' THEN
      SELECT * INTO v_mock FROM public.mock_tests WHERE id = (v_existing_resp ->> 'id')::UUID;
      RETURN v_mock;
    END IF;
    RAISE EXCEPTION 'Concurrent mock save in progress' USING ERRCODE = '55P03';
  END IF;

  IF p_mock_id IS NOT NULL THEN
    SELECT * INTO v_mock FROM public.mock_tests WHERE id = p_mock_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Mock test not found' USING ERRCODE = 'NP400'; END IF;
    IF v_mock.status IS DISTINCT FROM 'draft'::public.content_status THEN
      RAISE EXCEPTION 'Non-draft mock test cannot be edited directly; revert to draft (if 0 attempts) or clone' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.test_attempts ta WHERE ta.mock_test_id = p_mock_id) THEN
      RAISE EXCEPTION 'Mock test with existing student attempts is permanently locked; use clone_mock_test()' USING ERRCODE = '42501';
    END IF;
    v_action_txt := 'update_record';
  ELSE
    v_action_txt := 'create_record';
  END IF;

  -- Flatten & validate unique question IDs cleanly before locking Class 3 Question Tree
  SELECT ARRAY(
    SELECT (q_elem #>> '{}')::UUID
    FROM pg_catalog.jsonb_array_elements(p_sections) s_elem
    CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(COALESCE(s_elem -> 'questionIds', '[]'::jsonb)) q_elem
  ) INTO v_all_q_ids;

  IF (SELECT COUNT(*) FROM unnest(v_all_q_ids) q) <> (SELECT COUNT(DISTINCT q) FROM unnest(v_all_q_ids) q) THEN
    RAISE EXCEPTION 'Duplicate question_id across mock sections forbidden' USING ERRCODE = 'NP400';
  END IF;

  IF COALESCE(array_length(v_all_q_ids, 1), 0) > 0 THEN
    SELECT COUNT(*) INTO v_locked_q_cnt FROM (
      SELECT id FROM public.questions WHERE id = ANY(v_all_q_ids) ORDER BY id ASC FOR SHARE
    ) q_lock;
    IF v_locked_q_cnt <> array_length(v_all_q_ids, 1) THEN
      RAISE EXCEPTION 'One or more question IDs do not exist' USING ERRCODE = 'NP400';
    END IF;
    PERFORM 1 FROM public.question_answer_keys WHERE question_id = ANY(v_all_q_ids) ORDER BY question_id ASC FOR SHARE;

    IF v_target_status = 'published'::public.content_status THEN
      SELECT COUNT(*) INTO v_bad_q_cnt FROM public.questions q
      LEFT JOIN public.question_answer_keys k ON k.question_id = q.id
      WHERE q.id = ANY(v_all_q_ids)
        AND (q.status IS DISTINCT FROM 'published'::public.content_status
             OR q.verification_status NOT IN ('verified_official'::public.verification_status, 'educational_guidance'::public.verification_status)
             OR k.question_id IS NULL);
      IF v_bad_q_cnt > 0 THEN
        RAISE EXCEPTION 'Cannot publish mock containing unpublished/unverified/keyless question(s)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
  ELSIF v_target_status = 'published'::public.content_status THEN
    RAISE EXCEPTION 'Cannot publish empty mock test' USING ERRCODE = 'NP400';
  END IF;

  IF p_mock_id IS NULL THEN
    INSERT INTO public.mock_tests (
      exam_cycle_id, exam_pattern_id, paper_id, subject_id, unit_id, topic_id,
      title, description, instructions, test_mode, duration_minutes, total_marks,
      positive_mark, negative_mark, negative_marking_enabled, allow_section_switching,
      shuffle_questions, use_question_level_marking, schedule_mode, available_from, available_until,
      answer_release_policy, answers_released_at, max_attempts, status, created_by
    )
    VALUES (
      (p_mock_meta ->> 'exam_cycle_id')::UUID,
      NULLIF(p_mock_meta ->> 'exam_pattern_id', '')::UUID,
      NULLIF(p_mock_meta ->> 'paper_id', '')::UUID,
      NULLIF(p_mock_meta ->> 'subject_id', '')::UUID,
      NULLIF(p_mock_meta ->> 'unit_id', '')::UUID,
      NULLIF(p_mock_meta ->> 'topic_id', '')::UUID,
      v_title,
      NULLIF(p_mock_meta ->> 'description', ''),
      NULLIF(p_mock_meta ->> 'instructions', ''),
      COALESCE(NULLIF(p_mock_meta ->> 'test_mode', ''), 'full_length'),
      GREATEST(1, COALESCE((p_mock_meta ->> 'duration_minutes')::INTEGER, 180)),
      GREATEST(0, COALESCE((p_mock_meta ->> 'total_marks')::NUMERIC, 0)),
      GREATEST(0.01, COALESCE((p_mock_meta ->> 'positive_mark')::NUMERIC, 2.00)),
      GREATEST(0, COALESCE((p_mock_meta ->> 'negative_mark')::NUMERIC, 0)),
      COALESCE((p_mock_meta ->> 'negative_marking_enabled')::BOOLEAN, FALSE),
      COALESCE((p_mock_meta ->> 'allow_section_switching')::BOOLEAN, TRUE),
      COALESCE((p_mock_meta ->> 'shuffle_questions')::BOOLEAN, FALSE),
      COALESCE((p_mock_meta ->> 'use_question_level_marking')::BOOLEAN, FALSE),
      COALESCE(NULLIF(p_mock_meta ->> 'schedule_mode', ''), 'practice'),
      NULLIF(p_mock_meta ->> 'available_from', '')::TIMESTAMPTZ,
      NULLIF(p_mock_meta ->> 'available_until', '')::TIMESTAMPTZ,
      COALESCE(NULLIF(p_mock_meta ->> 'answer_release_policy', ''), 'on_submit'),
      NULLIF(p_mock_meta ->> 'answers_released_at', '')::TIMESTAMPTZ,
      NULLIF(p_mock_meta ->> 'max_attempts', '')::INTEGER,
      v_target_status,
      v_actor_id
    )
    RETURNING * INTO v_mock;
  ELSE
    UPDATE public.mock_tests SET
      exam_cycle_id = (p_mock_meta ->> 'exam_cycle_id')::UUID,
      exam_pattern_id = NULLIF(p_mock_meta ->> 'exam_pattern_id', '')::UUID,
      paper_id = NULLIF(p_mock_meta ->> 'paper_id', '')::UUID,
      subject_id = NULLIF(p_mock_meta ->> 'subject_id', '')::UUID,
      unit_id = NULLIF(p_mock_meta ->> 'unit_id', '')::UUID,
      topic_id = NULLIF(p_mock_meta ->> 'topic_id', '')::UUID,
      title = v_title,
      description = NULLIF(p_mock_meta ->> 'description', ''),
      instructions = NULLIF(p_mock_meta ->> 'instructions', ''),
      test_mode = COALESCE(NULLIF(p_mock_meta ->> 'test_mode', ''), 'full_length'),
      duration_minutes = GREATEST(1, COALESCE((p_mock_meta ->> 'duration_minutes')::INTEGER, 180)),
      positive_mark = GREATEST(0.01, COALESCE((p_mock_meta ->> 'positive_mark')::NUMERIC, 2.00)),
      negative_mark = GREATEST(0, COALESCE((p_mock_meta ->> 'negative_mark')::NUMERIC, 0)),
      negative_marking_enabled = COALESCE((p_mock_meta ->> 'negative_marking_enabled')::BOOLEAN, FALSE),
      allow_section_switching = COALESCE((p_mock_meta ->> 'allow_section_switching')::BOOLEAN, TRUE),
      shuffle_questions = COALESCE((p_mock_meta ->> 'shuffle_questions')::BOOLEAN, FALSE),
      use_question_level_marking = COALESCE((p_mock_meta ->> 'use_question_level_marking')::BOOLEAN, FALSE),
      schedule_mode = COALESCE(NULLIF(p_mock_meta ->> 'schedule_mode', ''), 'practice'),
      available_from = NULLIF(p_mock_meta ->> 'available_from', '')::TIMESTAMPTZ,
      available_until = NULLIF(p_mock_meta ->> 'available_until', '')::TIMESTAMPTZ,
      answer_release_policy = COALESCE(NULLIF(p_mock_meta ->> 'answer_release_policy', ''), 'on_submit'),
      answers_released_at = NULLIF(p_mock_meta ->> 'answers_released_at', '')::TIMESTAMPTZ,
      max_attempts = NULLIF(p_mock_meta ->> 'max_attempts', '')::INTEGER,
      status = v_target_status
    WHERE id = p_mock_id
    RETURNING * INTO v_mock;

    DELETE FROM public.mock_test_questions WHERE mock_test_id = p_mock_id;
    DELETE FROM public.mock_test_sections WHERE mock_test_id = p_mock_id;
  END IF;

  FOR v_sec IN SELECT value FROM pg_catalog.jsonb_array_elements(p_sections) LOOP
    v_sec_idx := v_sec_idx + 1;
    SELECT ARRAY(SELECT (x #>> '{}')::UUID FROM pg_catalog.jsonb_array_elements(COALESCE(v_sec -> 'questionIds', '[]'::jsonb)) x) INTO v_q_ids;
    INSERT INTO public.mock_test_sections (
      mock_test_id, paper_id, paper_number, title, instructions, sort_order, question_count, positive_mark, negative_mark
    )
    VALUES (
      v_mock.id,
      NULLIF(v_sec ->> 'paper_id', '')::UUID,
      NULLIF(v_sec ->> 'paper_number', '')::SMALLINT,
      COALESCE(NULLIF(btrim(COALESCE(v_sec ->> 'title', '')), ''), 'Section ' || v_sec_idx),
      NULLIF(v_sec ->> 'instructions', ''),
      COALESCE((v_sec ->> 'sort_order')::INTEGER, v_sec_idx),
      COALESCE(array_length(v_q_ids, 1), 0),
      NULLIF(v_sec ->> 'positive_mark', '')::NUMERIC,
      NULLIF(v_sec ->> 'negative_mark', '')::NUMERIC
    )
    RETURNING id INTO v_new_sec_id;

    FOREACH v_q_id IN ARRAY v_q_ids LOOP
      v_global_sort := v_global_sort + 1;
      INSERT INTO public.mock_test_questions (mock_test_id, question_id, section_id, section_label, sort_order)
      VALUES (v_mock.id, v_q_id, v_new_sec_id, COALESCE(NULLIF(btrim(COALESCE(v_sec ->> 'title', '')), ''), 'Section ' || v_sec_idx), v_global_sort);
    END LOOP;
  END LOOP;

  SELECT ROUND(COALESCE(SUM(COALESCE(
    mtq.marks_override, mts.positive_mark,
    CASE WHEN v_mock.use_question_level_marking THEN q.marks ELSE NULL END,
    v_mock.positive_mark, q.marks, 2.00
  )), 0.00), 2) INTO v_computed_marks
  FROM public.mock_test_questions mtq
  JOIN public.questions q ON q.id = mtq.question_id
  LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
  WHERE mtq.mock_test_id = v_mock.id;

  IF v_computed_marks > 0 THEN
    UPDATE public.mock_tests SET total_marks = v_computed_marks WHERE id = v_mock.id RETURNING * INTO v_mock;
  END IF;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, v_action_txt, 'mock_tests', v_mock.id, pg_catalog.jsonb_build_object('status', v_mock.status::text));

  UPDATE public.admin_rpc_idempotency
  SET state = 'completed', response_jsonb = pg_catalog.jsonb_build_object('id', v_mock.id)
  WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;

  RETURN v_mock;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_save_mock_bundle(UUID, JSONB, JSONB, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_mock_bundle(UUID, JSONB, JSONB, UUID) TO authenticated;
ALTER FUNCTION public.admin_save_mock_bundle(UUID, JSONB, JSONB, UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.admin_set_mock_status(UUID, public.content_status, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_set_mock_status(
  p_mock_id UUID,
  p_new_status public.content_status,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS public.mock_tests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id      UUID := auth.uid();
  v_op_name       TEXT := 'admin_set_mock_status';
  v_batch_id      UUID := COALESCE(p_idempotency_key, gen_random_uuid());
  v_payload_hash  TEXT;
  v_claim_state   TEXT;
  v_existing_hash TEXT;
  v_mock          public.mock_tests%ROWTYPE;
  v_old_status    public.content_status;
  v_q_ids         UUID[];
  v_bad_cnt       INTEGER := 0;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_mock_id IS NULL OR p_new_status IS NULL OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'p_mock_id, p_new_status, and p_idempotency_key required' USING ERRCODE = 'NP400';
  END IF;

  v_payload_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_mock_id::text || '|' || p_new_status::text, 'UTF8')), 'hex');
  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (v_actor_id, v_op_name, v_batch_id, v_payload_hash, 'in_progress', pg_catalog.clock_timestamp() + interval '7 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256 INTO v_claim_state, v_existing_hash
    FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
    IF v_existing_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' THEN SELECT * INTO v_mock FROM public.mock_tests WHERE id = p_mock_id; RETURN v_mock; END IF;
    RAISE EXCEPTION 'Concurrent mock status update' USING ERRCODE = '55P03';
  END IF;

  SELECT * INTO v_mock FROM public.mock_tests WHERE id = p_mock_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mock test not found' USING ERRCODE = 'NP400'; END IF;
  v_old_status := v_mock.status;

  IF p_new_status = 'draft'::public.content_status AND EXISTS (SELECT 1 FROM public.test_attempts WHERE mock_test_id = p_mock_id) THEN
    RAISE EXCEPTION 'Cannot revert attempted mock back to draft; clone instead' USING ERRCODE = '42501';
  END IF;

  IF p_new_status = 'published'::public.content_status THEN
    SELECT ARRAY(SELECT question_id FROM public.mock_test_questions WHERE mock_test_id = p_mock_id ORDER BY question_id ASC) INTO v_q_ids;
    IF COALESCE(array_length(v_q_ids, 1), 0) = 0 THEN
      RAISE EXCEPTION 'Cannot publish empty mock test' USING ERRCODE = 'NP400';
    END IF;
    PERFORM 1 FROM public.questions WHERE id = ANY(v_q_ids) ORDER BY id ASC FOR SHARE;
    PERFORM 1 FROM public.question_answer_keys WHERE question_id = ANY(v_q_ids) ORDER BY question_id ASC FOR SHARE;
    SELECT COUNT(*) INTO v_bad_cnt FROM public.questions q
    LEFT JOIN public.question_answer_keys k ON k.question_id = q.id
    WHERE q.id = ANY(v_q_ids) AND (
      q.status IS DISTINCT FROM 'published'::public.content_status
      OR q.verification_status NOT IN ('verified_official'::public.verification_status, 'educational_guidance'::public.verification_status)
      OR k.question_id IS NULL
    );
    IF v_bad_cnt > 0 THEN RAISE EXCEPTION 'Unpublished/unverified/keyless question(s) block mock publish' USING ERRCODE = 'NP400'; END IF;
  END IF;

  UPDATE public.mock_tests SET status = p_new_status WHERE id = p_mock_id RETURNING * INTO v_mock;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id,
    CASE WHEN p_new_status = 'published'::public.content_status THEN 'publish_record' WHEN p_new_status = 'archived'::public.content_status THEN 'archive_record' ELSE 'update_record' END,
    'mock_tests', p_mock_id,
    pg_catalog.jsonb_build_object('old_status', v_old_status::text, 'new_status', p_new_status::text)
  );

  UPDATE public.admin_rpc_idempotency SET state = 'completed', response_jsonb = pg_catalog.jsonb_build_object('id', p_mock_id)
  WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
  RETURN v_mock;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_mock_status(UUID, public.content_status, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_mock_status(UUID, public.content_status, UUID) TO authenticated;
ALTER FUNCTION public.admin_set_mock_status(UUID, public.content_status, UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.admin_archive_mock(UUID, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_archive_mock(p_mock_id UUID, p_idempotency_key UUID DEFAULT NULL)
RETURNS public.mock_tests
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT public.admin_set_mock_status(p_mock_id, 'archived'::public.content_status, p_idempotency_key);
$$;
REVOKE ALL ON FUNCTION public.admin_archive_mock(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_archive_mock(UUID, UUID) TO authenticated;
ALTER FUNCTION public.admin_archive_mock(UUID, UUID) OWNER TO netprep_definer_owner;

-- Hardened mock answer-release policy/timestamp RPC (B3-F03 — replaces direct client mock_tests UPDATE)
DROP FUNCTION IF EXISTS public.admin_release_mock_answers(UUID, TEXT, TIMESTAMPTZ, UUID) RESTRICT;
DROP FUNCTION IF EXISTS public.admin_release_mock_answers(UUID, TEXT, TIMESTAMPTZ, BOOLEAN, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_release_mock_answers(
  p_mock_id UUID,
  p_answer_release_policy TEXT DEFAULT NULL,
  p_answers_released_at TIMESTAMPTZ DEFAULT NULL,
  p_clear_released_at BOOLEAN DEFAULT FALSE,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS public.mock_tests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id      UUID := auth.uid();
  v_op_name       TEXT := 'admin_release_mock_answers';
  v_batch_id      UUID := p_idempotency_key;
  v_clear_flag    BOOLEAN := COALESCE(p_clear_released_at, FALSE);
  v_payload_hash  TEXT;
  v_claim_state   TEXT;
  v_existing_hash TEXT;
  v_mock          public.mock_tests%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_mock_id IS NULL OR v_batch_id IS NULL THEN
    RAISE EXCEPTION 'p_mock_id and p_idempotency_key are required' USING ERRCODE = 'NP400';
  END IF;
  IF p_answer_release_policy IS NOT NULL
     AND p_answer_release_policy NOT IN ('on_submit', 'after_window', 'manual_release') THEN
    RAISE EXCEPTION 'Invalid answer_release_policy' USING ERRCODE = 'NP400';
  END IF;
  IF v_clear_flag AND p_answers_released_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot both clear and set answers_released_at' USING ERRCODE = 'NP400';
  END IF;
  IF p_answer_release_policy IS NULL AND p_answers_released_at IS NULL AND NOT v_clear_flag THEN
    RAISE EXCEPTION 'At least one answer release field is required' USING ERRCODE = 'NP400';
  END IF;

  v_payload_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      p_mock_id::text || '|' || COALESCE(p_answer_release_policy, '') || '|' || COALESCE(p_answers_released_at::text, '') || '|' || v_clear_flag::text,
      'UTF8'
    )),
    'hex'
  );
  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (v_actor_id, v_op_name, v_batch_id, v_payload_hash, 'in_progress', pg_catalog.clock_timestamp() + interval '7 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256 INTO v_claim_state, v_existing_hash
    FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
    IF v_existing_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' THEN SELECT * INTO v_mock FROM public.mock_tests WHERE id = p_mock_id; RETURN v_mock; END IF;
    RAISE EXCEPTION 'Concurrent mock release update' USING ERRCODE = '55P03';
  END IF;

  SELECT * INTO v_mock FROM public.mock_tests WHERE id = p_mock_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mock test not found' USING ERRCODE = 'NP400'; END IF;

  UPDATE public.mock_tests
  SET answer_release_policy = COALESCE(p_answer_release_policy, answer_release_policy),
      answers_released_at = CASE
        WHEN v_clear_flag THEN NULL
        ELSE COALESCE(p_answers_released_at, answers_released_at)
      END
  WHERE id = p_mock_id
  RETURNING * INTO v_mock;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'update_record', 'mock_tests', p_mock_id, pg_catalog.jsonb_build_object('status', v_mock.status::text));

  UPDATE public.admin_rpc_idempotency SET state = 'completed', response_jsonb = pg_catalog.jsonb_build_object('id', p_mock_id)
  WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
  RETURN v_mock;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_release_mock_answers(UUID, TEXT, TIMESTAMPTZ, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_release_mock_answers(UUID, TEXT, TIMESTAMPTZ, BOOLEAN, UUID) TO authenticated;
ALTER FUNCTION public.admin_release_mock_answers(UUID, TEXT, TIMESTAMPTZ, BOOLEAN, UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.clone_mock_test(UUID, TEXT) RESTRICT;
CREATE OR REPLACE FUNCTION public.clone_mock_test(
  p_mock_test_id UUID,
  p_new_title TEXT DEFAULT NULL
)
RETURNS public.mock_tests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid(); v_src public.mock_tests%ROWTYPE; v_new_mock public.mock_tests%ROWTYPE;
  v_sec RECORD; v_new_sec_id UUID; v_sec_map JSONB := '{}'::jsonb;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_src FROM public.mock_tests WHERE id = p_mock_test_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Source mock test not found' USING ERRCODE = 'NP400'; END IF;

  INSERT INTO public.mock_tests (
    exam_cycle_id, exam_pattern_id, paper_id, subject_id, unit_id, topic_id,
    title, description, instructions, test_mode, duration_minutes, total_marks,
    positive_mark, negative_mark, negative_marking_enabled, allow_section_switching,
    shuffle_questions, use_question_level_marking, schedule_mode, available_from, available_until,
    answer_release_policy, max_attempts, status, cloned_from_id, created_by
  )
  VALUES (
    v_src.exam_cycle_id, v_src.exam_pattern_id, v_src.paper_id, v_src.subject_id, v_src.unit_id, v_src.topic_id,
    COALESCE(NULLIF(btrim(p_new_title), ''), v_src.title || ' (Copy)'),
    v_src.description, v_src.instructions, v_src.test_mode, v_src.duration_minutes, v_src.total_marks,
    v_src.positive_mark, v_src.negative_mark, v_src.negative_marking_enabled, v_src.allow_section_switching,
    v_src.shuffle_questions, v_src.use_question_level_marking, 'practice', NULL, NULL,
    v_src.answer_release_policy, v_src.max_attempts, 'draft'::public.content_status, v_src.id, v_actor_id
  )
  RETURNING * INTO v_new_mock;

  FOR v_sec IN SELECT * FROM public.mock_test_sections WHERE mock_test_id = p_mock_test_id ORDER BY sort_order ASC, id ASC LOOP
    INSERT INTO public.mock_test_sections (mock_test_id, paper_id, paper_number, title, instructions, sort_order, question_count, positive_mark, negative_mark)
    VALUES (v_new_mock.id, v_sec.paper_id, v_sec.paper_number, v_sec.title, v_sec.instructions, v_sec.sort_order, v_sec.question_count, v_sec.positive_mark, v_sec.negative_mark)
    RETURNING id INTO v_new_sec_id;
    v_sec_map := jsonb_set(v_sec_map, ARRAY[v_sec.id::text], to_jsonb(v_new_sec_id::text));
  END LOOP;

  INSERT INTO public.mock_test_questions (mock_test_id, question_id, section_id, section_label, sort_order, marks_override, negative_marks_override)
  SELECT v_new_mock.id, mtq.question_id, NULLIF(v_sec_map ->> mtq.section_id::text, '')::UUID, mtq.section_label, mtq.sort_order, mtq.marks_override, mtq.negative_marks_override
  FROM public.mock_test_questions mtq WHERE mtq.mock_test_id = p_mock_test_id;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'clone_mock', 'mock_tests', v_new_mock.id, pg_catalog.jsonb_build_object('status', 'draft'));
  RETURN v_new_mock;
END;
$$;
REVOKE ALL ON FUNCTION public.clone_mock_test(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.clone_mock_test(UUID, TEXT) TO authenticated;
ALTER FUNCTION public.clone_mock_test(UUID, TEXT) OWNER TO netprep_definer_owner;

-- ============================================================================
-- 3. SUPER-ADMIN SUSPEND / REACTIVATION + AUTH OUTBOX WORKER RPCS + NONCE TABLE
-- ============================================================================
DROP FUNCTION IF EXISTS public.admin_suspend_account(UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_suspend_account(p_target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid(); v_prof public.profiles%ROWTYPE; v_outbox_id UUID; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
BEGIN
  IF v_actor IS NULL OR NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = v_actor THEN RAISE EXCEPTION 'Invalid target profile' USING ERRCODE = 'NP400'; END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'NP400'; END IF;
  IF v_prof.desired_account_state = 'suspended' AND v_prof.is_active = FALSE THEN
    RETURN pg_catalog.jsonb_build_object('status', 'already_suspended', 'auth_sync_version', v_prof.auth_sync_version);
  END IF;

  INSERT INTO public.account_auth_sync_locks (target_user_id) VALUES (p_target_user_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.account_auth_outbox (target_user_id, action, auth_sync_version, created_by)
  VALUES (p_target_user_id, 'ban', v_prof.auth_sync_version + 1, v_actor)
  RETURNING id INTO v_outbox_id;

  INSERT INTO public.profile_maintenance_auth_log (
    target_profile_id, actor_kind, authorized_operation, actor_id, expected_auth_sync_version, allowed_columns
  )
  VALUES (
    p_target_user_id, 'super_admin_rpc', 'suspend_account', v_actor, v_prof.auth_sync_version,
    ARRAY['is_active', 'desired_account_state', 'effective_account_state', 'auth_sync_status', 'auth_sync_version']
  );

  UPDATE public.profiles
  SET is_active = FALSE, desired_account_state = 'suspended', effective_account_state = 'suspended',
      auth_sync_status = 'pending_sync', auth_sync_version = v_prof.auth_sync_version + 1
  WHERE id = p_target_user_id;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor, 'suspend_user', 'profile', p_target_user_id, '{}'::jsonb);

  RETURN pg_catalog.jsonb_build_object('status', 'suspended_pending_auth_sync', 'outbox_id', v_outbox_id, 'auth_sync_version', v_prof.auth_sync_version + 1, 'updated_at', v_now);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_suspend_account(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_suspend_account(UUID) TO authenticated;
ALTER FUNCTION public.admin_suspend_account(UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.admin_request_account_reactivation(UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_request_account_reactivation(p_target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid(); v_prof public.profiles%ROWTYPE; v_outbox_id UUID; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
BEGIN
  IF v_actor IS NULL OR NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_target_user_id IS NULL THEN RAISE EXCEPTION 'Invalid target profile' USING ERRCODE = 'NP400'; END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'NP400'; END IF;
  IF v_prof.desired_account_state = 'active' AND v_prof.is_active = TRUE THEN
    RETURN pg_catalog.jsonb_build_object('status', 'already_active', 'auth_sync_version', v_prof.auth_sync_version);
  END IF;

  INSERT INTO public.account_auth_sync_locks (target_user_id) VALUES (p_target_user_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.account_auth_outbox (target_user_id, action, auth_sync_version, created_by)
  VALUES (p_target_user_id, 'unban', v_prof.auth_sync_version + 1, v_actor)
  RETURNING id INTO v_outbox_id;

  INSERT INTO public.profile_maintenance_auth_log (
    target_profile_id, actor_kind, authorized_operation, actor_id, expected_auth_sync_version, allowed_columns
  )
  VALUES (
    p_target_user_id, 'super_admin_rpc', 'reactivation_request', v_actor, v_prof.auth_sync_version,
    ARRAY['desired_account_state', 'auth_sync_status', 'auth_sync_version']
  );

  UPDATE public.profiles
  SET desired_account_state = 'active', auth_sync_status = 'pending_sync', auth_sync_version = v_prof.auth_sync_version + 1
  WHERE id = p_target_user_id;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor, 'reactivate_user', 'profile', p_target_user_id, '{}'::jsonb);

  RETURN pg_catalog.jsonb_build_object('status', 'reactivation_pending_auth_sync', 'outbox_id', v_outbox_id, 'auth_sync_version', v_prof.auth_sync_version + 1, 'updated_at', v_now);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_request_account_reactivation(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_request_account_reactivation(UUID) TO authenticated;
ALTER FUNCTION public.admin_request_account_reactivation(UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.system_claim_auth_outbox_events(UUID, INTEGER, INTEGER) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_claim_auth_outbox_events(
  p_worker_claim_token UUID,
  p_lease_seconds INTEGER DEFAULT 60,
  p_batch_limit INTEGER DEFAULT 10
)
RETURNS TABLE (outbox_id UUID, target_user_id UUID, action TEXT, auth_sync_version BIGINT, lock_fencing_epoch BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_lease_secs INTEGER := LEAST(GREATEST(COALESCE(p_lease_seconds, 60), 15), 120);
  v_limit INTEGER := LEAST(GREATEST(COALESCE(p_batch_limit, 10), 1), 25);
  v_rec RECORD;
  v_epoch BIGINT;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_worker_claim_token IS NULL THEN RAISE EXCEPTION 'p_worker_claim_token required' USING ERRCODE = 'NP400'; END IF;

  FOR v_rec IN
    SELECT ob.id, ob.target_user_id, ob.action, ob.auth_sync_version
    FROM public.account_auth_outbox ob
    LEFT JOIN public.account_auth_sync_locks lk ON lk.target_user_id = ob.target_user_id
    WHERE (ob.status = 'pending' AND ob.next_attempt_at <= v_now)
       OR (ob.status = 'processing' AND lk.lease_expires_at IS NOT NULL AND lk.lease_expires_at < v_now)
    ORDER BY ob.created_at ASC, ob.id ASC
    LIMIT v_limit
    FOR UPDATE OF ob SKIP LOCKED
  LOOP
    INSERT INTO public.account_auth_sync_locks (target_user_id, lock_owner_token, lock_fencing_epoch, lease_expires_at)
    VALUES (v_rec.target_user_id, p_worker_claim_token, 1, v_now + pg_catalog.make_interval(secs => v_lease_secs))
    ON CONFLICT (target_user_id) DO UPDATE
      SET lock_owner_token = EXCLUDED.lock_owner_token,
          lock_fencing_epoch = public.account_auth_sync_locks.lock_fencing_epoch + 1,
          lease_expires_at = EXCLUDED.lease_expires_at,
          updated_at = v_now
    RETURNING account_auth_sync_locks.lock_fencing_epoch INTO v_epoch;

    UPDATE public.account_auth_outbox
    SET status = 'processing', attempt_count = attempt_count + 1
    WHERE id = v_rec.id;

    INSERT INTO public.account_auth_delivery_attempts (outbox_id, lock_fencing_epoch, claim_token, outcome)
    VALUES (v_rec.id, v_epoch, p_worker_claim_token, 'dispatched');

    outbox_id := v_rec.id; target_user_id := v_rec.target_user_id; action := v_rec.action;
    auth_sync_version := v_rec.auth_sync_version; lock_fencing_epoch := v_epoch;
    RETURN NEXT;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.system_claim_auth_outbox_events(UUID, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_claim_auth_outbox_events(UUID, INTEGER, INTEGER) TO service_role;
ALTER FUNCTION public.system_claim_auth_outbox_events(UUID, INTEGER, INTEGER) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.system_confirm_account_auth_sync(UUID, UUID, BIGINT, TEXT, TEXT) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_confirm_account_auth_sync(
  p_outbox_id UUID,
  p_worker_claim_token UUID,
  p_fencing_epoch BIGINT,
  p_outcome TEXT,
  p_error_summary TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_ob public.account_auth_outbox%ROWTYPE;
  v_lk public.account_auth_sync_locks%ROWTYPE;
  v_prof public.profiles%ROWTYPE;
  v_op TEXT;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_outcome NOT IN ('confirmed', 'retry_scheduled', 'dead_lettered') THEN RAISE EXCEPTION 'Invalid outcome' USING ERRCODE = 'NP400'; END IF;

  SELECT * INTO v_ob FROM public.account_auth_outbox WHERE id = p_outbox_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Outbox not found' USING ERRCODE = 'NP400'; END IF;

  SELECT * INTO v_lk FROM public.account_auth_sync_locks WHERE target_user_id = v_ob.target_user_id FOR UPDATE;
  IF NOT FOUND OR v_lk.lock_owner_token IS DISTINCT FROM p_worker_claim_token
     OR v_lk.lock_fencing_epoch IS DISTINCT FROM p_fencing_epoch
     OR v_lk.lease_expires_at IS NULL OR v_lk.lease_expires_at < v_now THEN
    INSERT INTO public.account_auth_delivery_attempts (outbox_id, lock_fencing_epoch, claim_token, outcome, error_summary)
    VALUES (p_outbox_id, GREATEST(COALESCE(p_fencing_epoch, 1), 1), COALESCE(p_worker_claim_token, gen_random_uuid()), 'stale_ignored', NULLIF(left(p_error_summary, 200), ''));
    RETURN pg_catalog.jsonb_build_object('applied', FALSE, 'stale', TRUE);
  END IF;

  INSERT INTO public.account_auth_delivery_attempts (outbox_id, lock_fencing_epoch, claim_token, outcome, error_summary)
  VALUES (p_outbox_id, p_fencing_epoch, p_worker_claim_token, p_outcome, NULLIF(left(p_error_summary, 200), ''));

  IF p_outcome = 'confirmed' THEN
    SELECT * INTO v_prof FROM public.profiles WHERE id = v_ob.target_user_id FOR UPDATE;
    IF v_prof.auth_sync_version IS DISTINCT FROM v_ob.auth_sync_version THEN
      UPDATE public.account_auth_outbox SET status = 'confirmed', confirmed_at = v_now WHERE id = p_outbox_id;
      UPDATE public.account_auth_sync_locks SET lock_owner_token = NULL, lease_expires_at = NULL WHERE target_user_id = v_ob.target_user_id;
      RETURN pg_catalog.jsonb_build_object('applied', FALSE, 'superseded_version', TRUE);
    END IF;

    v_op := CASE WHEN v_ob.action = 'ban' THEN 'worker_ban_confirm' ELSE 'worker_reactivation_confirm' END;
    INSERT INTO public.profile_maintenance_auth_log (
      target_profile_id, actor_kind, authorized_operation, actor_id, outbox_id,
      worker_claim_token, worker_fencing_epoch, expected_auth_sync_version, allowed_columns
    )
    VALUES (
      v_ob.target_user_id, 'system_auth_worker', v_op, NULL, p_outbox_id,
      p_worker_claim_token, p_fencing_epoch, v_prof.auth_sync_version,
      ARRAY['is_active', 'effective_account_state', 'auth_sync_status']
    );

    IF v_ob.action = 'ban' THEN
      UPDATE public.profiles SET is_active = FALSE, effective_account_state = 'suspended', auth_sync_status = 'synced' WHERE id = v_ob.target_user_id;
    ELSE
      UPDATE public.profiles SET is_active = TRUE, effective_account_state = 'active', auth_sync_status = 'synced' WHERE id = v_ob.target_user_id;
    END IF;

    UPDATE public.account_auth_outbox SET status = 'confirmed', confirmed_at = v_now WHERE id = p_outbox_id;
  ELSIF p_outcome = 'retry_scheduled' THEN
    UPDATE public.account_auth_outbox SET status = 'pending', next_attempt_at = v_now + interval '30 seconds' WHERE id = p_outbox_id;
  ELSE
    UPDATE public.account_auth_outbox SET status = 'dead_letter' WHERE id = p_outbox_id;
  END IF;

  UPDATE public.account_auth_sync_locks SET lock_owner_token = NULL, lease_expires_at = NULL WHERE target_user_id = v_ob.target_user_id;
  RETURN pg_catalog.jsonb_build_object('applied', TRUE, 'outcome', p_outcome);
END;
$$;
REVOKE ALL ON FUNCTION public.system_confirm_account_auth_sync(UUID, UUID, BIGINT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_confirm_account_auth_sync(UUID, UUID, BIGINT, TEXT, TEXT) TO service_role;
ALTER FUNCTION public.system_confirm_account_auth_sync(UUID, UUID, BIGINT, TEXT, TEXT) OWNER TO netprep_definer_owner;

-- Table #71: Internal Dispatch Anti-Replay Nonce Table (PROP-WRK-01 Rev 4 Sec 4.2)
CREATE TABLE IF NOT EXISTS public.edge_dispatch_nonces (
  nonce_sha256 TEXT PRIMARY KEY CHECK (nonce_sha256 ~ '^[0-9a-f]{64}$'),
  key_version TEXT NOT NULL CHECK (key_version ~ '^[0-9a-z_-]{1,20}$'),
  endpoint_path TEXT NOT NULL CHECK (endpoint_path ~ '^/[a-z0-9/_-]{1,120}$'),
  request_ts TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT chk_edge_nonce_expiry CHECK (expires_at >= request_ts + interval '15 minutes')
);
CREATE INDEX IF NOT EXISTS idx_edge_dispatch_nonces_expires ON public.edge_dispatch_nonces (expires_at);
ALTER TABLE public.edge_dispatch_nonces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.edge_dispatch_nonces FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.edge_dispatch_nonces TO service_role;
