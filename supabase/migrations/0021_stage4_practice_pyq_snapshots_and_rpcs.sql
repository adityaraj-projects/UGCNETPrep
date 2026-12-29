-- ============================================================================
-- MIGRATION 0021: STAGE 4 PRACTICE/PYQ PRIVACY, SNAPSHOTS, CLASS 1/2/3 LOCKS
--                 & RUNTIME HARDENED RPCS (V1-SEC-01 + SUPPLEMENT SEC 1)
-- Target Branch: feat/stage4-security-hardening (OFFLINE DRAFT — NOT AUTHORIZED FOR EXECUTION)
-- Governance: Reconciles V1-SEC-01/Companion Rev13/Supplement Rev2; isolated Staging
--             proof (STG-G01..08) & formal Stage 3/Prod owner authorization required.
-- ============================================================================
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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

-- 5-arg Submission Sanitizer & Completeness Validator (returns {"is_answered": bool, "sanitized_answer": jsonb})
DROP FUNCTION IF EXISTS public.sanitize_student_structured_answer(public.question_type, JSONB, JSONB, TEXT[], BOOLEAN) RESTRICT;
CREATE OR REPLACE FUNCTION public.sanitize_student_structured_answer(
  p_question_type public.question_type,
  p_raw JSONB,
  p_options_snapshot JSONB,
  p_match_right_labels TEXT[],
  p_is_commit BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_opt_labels    TEXT[] := ARRAY[]::TEXT[];
  v_right_labels  TEXT[] := ARRAY[]::TEXT[];
  v_sanitized     JSONB := '{}'::jsonb;
  v_is_answered   BOOLEAN := FALSE;
  v_lbls          TEXT[] := ARRAY[]::TEXT[];
  v_seq           TEXT[] := ARRAY[]::TEXT[];
  v_pairs         JSONB := '{}'::jsonb;
  v_used_rights   TEXT[] := ARRAY[]::TEXT[];
  v_val_txt       TEXT;
  v_num           NUMERIC;
  v_k             TEXT;
  v_v             JSONB;
  v_norm_k        TEXT;
  v_norm_v        TEXT;
  v_pair_cnt      INTEGER := 0;
BEGIN
  SELECT COALESCE(array_agg(upper(btrim(o ->> 'option_label'))), ARRAY[]::TEXT[])
  INTO v_opt_labels
  FROM pg_catalog.jsonb_array_elements(
    CASE WHEN p_options_snapshot IS NOT NULL AND jsonb_typeof(p_options_snapshot) = 'array'
         THEN p_options_snapshot ELSE '[]'::jsonb END
  ) AS o
  WHERE NULLIF(btrim(COALESCE(o ->> 'option_label', '')), '') IS NOT NULL;

  SELECT COALESCE(array_agg(DISTINCT upper(btrim(r))), ARRAY[]::TEXT[])
  INTO v_right_labels
  FROM unnest(COALESCE(p_match_right_labels, ARRAY[]::TEXT[])) AS r
  WHERE NULLIF(btrim(r), '') IS NOT NULL;

  IF p_raw IS NULL OR jsonb_typeof(p_raw) <> 'object' THEN
    IF COALESCE(p_is_commit, FALSE) THEN
      RAISE EXCEPTION 'Submitted response must be a JSON object' USING ERRCODE = 'NP400';
    END IF;
    RETURN pg_catalog.jsonb_build_object('is_answered', FALSE, 'sanitized_answer', '{}'::jsonb);
  END IF;

  IF p_question_type = 'numerical' THEN
    v_val_txt := btrim(COALESCE(p_raw ->> 'value', ''));
    IF v_val_txt = '' THEN
      IF COALESCE(p_is_commit, FALSE) THEN
        RAISE EXCEPTION 'Numerical value required before commit' USING ERRCODE = 'NP400';
      END IF;
      RETURN pg_catalog.jsonb_build_object('is_answered', FALSE, 'sanitized_answer', '{}'::jsonb);
    END IF;
    IF char_length(v_val_txt) > 32 OR v_val_txt !~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' THEN
      IF COALESCE(p_is_commit, FALSE) THEN
        RAISE EXCEPTION 'Invalid numerical response' USING ERRCODE = 'NP400';
      END IF;
      RETURN pg_catalog.jsonb_build_object('is_answered', FALSE, 'sanitized_answer', '{}'::jsonb);
    END IF;
    BEGIN
      v_num := v_val_txt::NUMERIC;
    EXCEPTION WHEN numeric_value_out_of_range OR invalid_text_representation THEN
      IF COALESCE(p_is_commit, FALSE) THEN
        RAISE EXCEPTION 'Numerical response out of bounds' USING ERRCODE = 'NP400';
      END IF;
      RETURN pg_catalog.jsonb_build_object('is_answered', FALSE, 'sanitized_answer', '{}'::jsonb);
    END;
    v_is_answered := TRUE;
    v_sanitized := pg_catalog.jsonb_build_object('value', v_num);

  ELSIF p_question_type = 'match_following' THEN
    IF jsonb_typeof(p_raw -> 'pairs') = 'object' THEN
      FOR v_k, v_v IN SELECT key, value FROM pg_catalog.jsonb_each(p_raw -> 'pairs') LOOP
        v_norm_k := upper(btrim(COALESCE(v_k, '')));
        IF jsonb_typeof(v_v) IN ('string', 'number') THEN
          v_norm_v := upper(btrim(v_v #>> '{}'));
          IF v_norm_k <> '' AND v_norm_v <> ''
             AND (cardinality(v_opt_labels) = 0 OR v_norm_k = ANY(v_opt_labels))
             AND (cardinality(v_right_labels) = 0 OR v_norm_v = ANY(v_right_labels)) THEN
            IF v_norm_v = ANY(v_used_rights) AND COALESCE(p_is_commit, FALSE) THEN
              RAISE EXCEPTION 'Match pairs must map to distinct right-column choices' USING ERRCODE = 'NP400';
            END IF;
            v_pairs := pg_catalog.jsonb_set(v_pairs, ARRAY[v_norm_k], pg_catalog.to_jsonb(v_norm_v), true);
            v_used_rights := array_append(v_used_rights, v_norm_v);
            v_pair_cnt := v_pair_cnt + 1;
          END IF;
        END IF;
      END LOOP;
    END IF;
    IF COALESCE(p_is_commit, FALSE) AND (v_pair_cnt < 2 OR v_pair_cnt <> cardinality(v_opt_labels)) THEN
      RAISE EXCEPTION 'Complete all match pairs before commit' USING ERRCODE = 'NP400';
    END IF;
    v_is_answered := (v_pair_cnt > 0);
    v_sanitized := CASE WHEN v_is_answered THEN pg_catalog.jsonb_build_object('pairs', v_pairs) ELSE '{}'::jsonb END;

  ELSIF p_question_type = 'sequence_ordering' THEN
    IF jsonb_typeof(p_raw -> 'sequence') = 'array' THEN
      SELECT COALESCE(array_agg(s.lbl ORDER BY s.first_ord), ARRAY[]::TEXT[])
      INTO v_seq
      FROM (
        SELECT upper(btrim(el)) AS lbl, MIN(ord) AS first_ord
        FROM pg_catalog.jsonb_array_elements_text(p_raw -> 'sequence') WITH ORDINALITY AS t(el, ord)
        WHERE NULLIF(btrim(el), '') IS NOT NULL
          AND (cardinality(v_opt_labels) = 0 OR upper(btrim(el)) = ANY(v_opt_labels))
        GROUP BY upper(btrim(el))
      ) s;
    END IF;
    IF COALESCE(p_is_commit, FALSE) AND (cardinality(v_seq) < 2 OR cardinality(v_seq) <> cardinality(v_opt_labels)) THEN
      RAISE EXCEPTION 'Complete full sequence ordering before commit' USING ERRCODE = 'NP400';
    END IF;
    v_is_answered := (cardinality(v_seq) > 0);
    v_sanitized := CASE WHEN v_is_answered THEN pg_catalog.jsonb_build_object('sequence', pg_catalog.to_jsonb(v_seq)) ELSE '{}'::jsonb END;

  ELSE
    IF jsonb_typeof(p_raw -> 'selected_labels') = 'array' THEN
      SELECT COALESCE(array_agg(DISTINCT upper(btrim(el)) ORDER BY upper(btrim(el))), ARRAY[]::TEXT[])
      INTO v_lbls
      FROM pg_catalog.jsonb_array_elements_text(p_raw -> 'selected_labels') AS el
      WHERE NULLIF(btrim(el), '') IS NOT NULL
        AND (cardinality(v_opt_labels) = 0 OR upper(btrim(el)) = ANY(v_opt_labels));
    END IF;
    IF p_question_type <> 'multiple_correct' AND cardinality(v_lbls) > 1 THEN
      IF COALESCE(p_is_commit, FALSE) THEN
        RAISE EXCEPTION 'Single-choice format accepts strictly one option label' USING ERRCODE = 'NP400';
      END IF;
      v_lbls := ARRAY[v_lbls[1]];
    END IF;
    IF COALESCE(p_is_commit, FALSE) AND cardinality(v_lbls) = 0 THEN
      RAISE EXCEPTION 'Select an option before committing answer' USING ERRCODE = 'NP400';
    END IF;
    v_is_answered := (cardinality(v_lbls) > 0);
    v_sanitized := CASE WHEN v_is_answered THEN pg_catalog.jsonb_build_object('selected_labels', pg_catalog.to_jsonb(v_lbls)) ELSE '{}'::jsonb END;
  END IF;

  RETURN pg_catalog.jsonb_build_object('is_answered', v_is_answered, 'sanitized_answer', v_sanitized);
END;
$$;
REVOKE ALL ON FUNCTION public.sanitize_student_structured_answer(public.question_type, JSONB, JSONB, TEXT[], BOOLEAN) FROM PUBLIC, anon, authenticated;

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
SET search_path = pg_catalog, public, pg_temp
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
  -- Tier 0 Lock Ordering (CR-RET-02): FOR KEY SHARE on active unlocked profile BEFORE idempotency / Class 3 locks
  PERFORM 1 FROM public.profiles WHERE id = v_user_id AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;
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
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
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
SET search_path = pg_catalog, public, pg_temp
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
  -- Tier 0 Lock Ordering (CR-RET-02): FOR KEY SHARE on active unlocked profile BEFORE idempotency / Class 3 locks
  PERFORM 1 FROM public.profiles WHERE id = v_user_id AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;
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

-- Conditional Candidate B ownership (PROP-OWN-01) for Step 3 functions & triggers
ALTER FUNCTION public.guard_committed_practice_answer_immutability() OWNER TO netprep_definer_owner;
ALTER FUNCTION public.guard_practice_question_snapshot_immutability() OWNER TO netprep_definer_owner;
ALTER FUNCTION public.guard_pyq_attempt_and_snapshot_immutability() OWNER TO netprep_definer_owner;
ALTER FUNCTION public.verify_pyq_attempt_snapshot_parity() OWNER TO netprep_definer_owner;
ALTER FUNCTION public.get_practice_session_presentation(UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.sanitize_student_structured_answer(public.question_type, JSONB, BOOLEAN) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.sanitize_student_structured_answer(public.question_type, JSONB, JSONB, TEXT[], BOOLEAN) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.submit_pyq_attempt(UUID, JSONB, UUID, INTEGER) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.get_pyq_solution(UUID, UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.get_practice_session_review(UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.create_practice_session(TEXT, TEXT, UUID[], UUID, TEXT, BOOLEAN, INTEGER, JSONB) OWNER TO netprep_definer_owner;
-- INTERNAL HELPER (PROPOSED STAGE 4 — REVOKED FROM PUBLIC/anon/authenticated; CALLED BY SECURITY DEFINER RPCS)
DROP FUNCTION IF EXISTS public._evaluate_snapshot_answer(
  public.question_type, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT[], JSONB, JSONB
) RESTRICT;

CREATE OR REPLACE FUNCTION public._evaluate_snapshot_answer(
  p_question_type public.question_type,
  p_marks NUMERIC,
  p_negative_marks NUMERIC,
  p_evaluation_mode TEXT,
  p_numerical_tolerance NUMERIC,
  p_correct_option_labels TEXT[],
  p_structured_answer JSONB,
  p_submitted_answer JSONB
)
RETURNS TABLE (is_correct BOOLEAN, marks_awarded NUMERIC(6,2))
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_pos_marks     NUMERIC(6,2) := GREATEST(0, COALESCE(p_marks, 0));
  v_neg_marks     NUMERIC(6,2) := GREATEST(0, COALESCE(p_negative_marks, 0));
  v_eval_mode     TEXT := COALESCE(NULLIF(p_evaluation_mode, ''), 'all_or_nothing');
  v_tol           NUMERIC := GREATEST(0, COALESCE(p_numerical_tolerance, 0));
  v_is_correct    BOOLEAN := FALSE;
  v_awarded       NUMERIC(6,2) := 0;
  v_sub_num       NUMERIC;
  v_exp_num       NUMERIC;
  v_exp_cnt       INTEGER;
  v_sub_cnt       INTEGER;
  v_match_cnt     INTEGER;
  v_exp_seq       TEXT[];
  v_sub_seq       TEXT[];
  v_sub_lbls      TEXT[];
  v_exp_lbls      TEXT[];
  v_correct_sel   INTEGER;
  v_wrong_sel     INTEGER;
BEGIN
  IF p_question_type = 'numerical' THEN
    IF btrim(COALESCE(p_submitted_answer ->> 'value', '')) ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$'
       AND btrim(COALESCE(p_structured_answer ->> 'value', '')) ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' THEN
      v_sub_num := (btrim(p_submitted_answer ->> 'value'))::NUMERIC;
      v_exp_num := (btrim(p_structured_answer ->> 'value'))::NUMERIC;
      v_is_correct := abs(v_sub_num - v_exp_num) <= v_tol;
    END IF;
    v_awarded := CASE WHEN v_is_correct THEN v_pos_marks WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;

  ELSIF p_question_type = 'match_following' THEN
    SELECT COUNT(*) INTO v_exp_cnt FROM pg_catalog.jsonb_each_text(COALESCE(p_structured_answer -> 'pairs', '{}'::jsonb));
    SELECT COUNT(*) INTO v_sub_cnt FROM pg_catalog.jsonb_each_text(COALESCE(p_submitted_answer -> 'pairs', '{}'::jsonb));
    SELECT COUNT(*) INTO v_match_cnt
    FROM pg_catalog.jsonb_each_text(COALESCE(p_structured_answer -> 'pairs', '{}'::jsonb)) e
    JOIN pg_catalog.jsonb_each_text(COALESCE(p_submitted_answer -> 'pairs', '{}'::jsonb)) s
      ON upper(btrim(s.key)) = upper(btrim(e.key)) AND upper(btrim(s.value)) = upper(btrim(e.value));
    v_is_correct := (v_exp_cnt > 0 AND v_exp_cnt = v_sub_cnt AND v_match_cnt = v_exp_cnt);
    v_awarded := CASE WHEN v_is_correct THEN v_pos_marks WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;

  ELSIF p_question_type = 'sequence_ordering' THEN
    SELECT ARRAY(
      SELECT upper(btrim(v)) FROM pg_catalog.jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(p_structured_answer -> 'sequence') = 'array' AND jsonb_array_length(p_structured_answer -> 'sequence') > 0
             THEN p_structured_answer -> 'sequence' ELSE to_jsonb(COALESCE(p_correct_option_labels, ARRAY[]::TEXT[])) END
      ) WITH ORDINALITY AS t(v, ord) WHERE NULLIF(btrim(v), '') IS NOT NULL ORDER BY ord
    ) INTO v_exp_seq;
    SELECT ARRAY(
      SELECT upper(btrim(v)) FROM pg_catalog.jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(p_submitted_answer -> 'sequence') = 'array' THEN p_submitted_answer -> 'sequence' ELSE '[]'::jsonb END
      ) WITH ORDINALITY AS t(v, ord) WHERE NULLIF(btrim(v), '') IS NOT NULL ORDER BY ord
    ) INTO v_sub_seq;
    v_is_correct := (COALESCE(array_length(v_exp_seq, 1), 0) > 0 AND v_sub_seq = v_exp_seq);
    v_awarded := CASE WHEN v_is_correct THEN v_pos_marks WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;

  ELSE
    SELECT ARRAY(
      SELECT DISTINCT upper(btrim(x)) FROM pg_catalog.jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(p_submitted_answer -> 'selected_labels') = 'array' THEN p_submitted_answer -> 'selected_labels' ELSE '[]'::jsonb END
      ) x WHERE NULLIF(btrim(x), '') IS NOT NULL ORDER BY 1
    ) INTO v_sub_lbls;
    SELECT ARRAY(
      SELECT DISTINCT upper(btrim(x)) FROM unnest(COALESCE(p_correct_option_labels, ARRAY[]::TEXT[])) x
      WHERE NULLIF(btrim(x), '') IS NOT NULL ORDER BY 1
    ) INTO v_exp_lbls;

    IF p_question_type = 'multiple_correct' AND v_eval_mode = 'partial_credit' AND COALESCE(array_length(v_exp_lbls, 1), 0) > 0 THEN
      SELECT COUNT(*) FILTER (WHERE s = ANY(v_exp_lbls)), COUNT(*) FILTER (WHERE NOT (s = ANY(v_exp_lbls)))
      INTO v_correct_sel, v_wrong_sel FROM unnest(v_sub_lbls) s;
      IF v_wrong_sel > 0 THEN
        v_is_correct := FALSE;
        v_awarded := CASE WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;
      ELSIF v_correct_sel = array_length(v_exp_lbls, 1) THEN
        v_is_correct := TRUE; v_awarded := ROUND(v_pos_marks, 2);
      ELSIF v_correct_sel > 0 THEN
        v_is_correct := FALSE; v_awarded := LEAST(v_pos_marks, ROUND((v_pos_marks * v_correct_sel::NUMERIC) / array_length(v_exp_lbls, 1), 2));
      END IF;
    ELSE
      v_is_correct := (COALESCE(array_length(v_exp_lbls, 1), 0) > 0 AND v_sub_lbls = v_exp_lbls);
      v_awarded := CASE WHEN v_is_correct THEN v_pos_marks WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;
    END IF;
  END IF;

  RETURN QUERY SELECT v_is_correct, ROUND(v_awarded, 2)::NUMERIC(6,2);
END;
$$;
REVOKE ALL ON FUNCTION public._evaluate_snapshot_answer(public.question_type, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT[], JSONB, JSONB) FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public._evaluate_snapshot_answer(public.question_type, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT[], JSONB, JSONB) OWNER TO netprep_definer_owner; -- Conditional PROP-OWN-01 Candidate B

-- PROPOSED STAGE 4 REPLACEMENTS (0014:104, 168, 231, 305) — OFFLINE DESIGN ONLY, NOT AUTHORIZED
DROP FUNCTION IF EXISTS public.pause_practice_session(UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.pause_practice_session(p_session_id UUID)
RETURNS public.practice_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_session public.practice_sessions%ROWTYPE;
  v_now TIMESTAMPTZ; v_remaining INTEGER; v_new_elapsed INTEGER;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  v_now := pg_catalog.clock_timestamp();
  IF v_session.status IN ('submitted', 'expired') THEN RAISE EXCEPTION 'Terminal session (%)' , v_session.status USING ERRCODE = '42501'; END IF;
  IF v_session.status = 'paused' THEN RETURN v_session; END IF;

  IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND v_now >= v_session.expires_at THEN
    UPDATE public.practice_sessions SET status = 'expired', elapsed_seconds = COALESCE(v_session.time_limit_seconds, v_session.elapsed_seconds), updated_at = v_now
    WHERE id = p_session_id RETURNING * INTO v_session;
    RETURN v_session;
  END IF;

  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL AND v_session.expires_at IS NOT NULL THEN
    v_remaining := GREATEST(0, EXTRACT(EPOCH FROM (v_session.expires_at - v_now))::INTEGER);
    v_new_elapsed := GREATEST(v_session.elapsed_seconds, v_session.time_limit_seconds - v_remaining);
  ELSE
    v_new_elapsed := v_session.elapsed_seconds + GREATEST(0, EXTRACT(EPOCH FROM (v_now - COALESCE(v_session.updated_at, v_session.started_at)))::INTEGER);
  END IF;

  UPDATE public.practice_sessions SET status = 'paused', paused_at = v_now, elapsed_seconds = v_new_elapsed, updated_at = v_now
  WHERE id = p_session_id RETURNING * INTO v_session;
  RETURN v_session;
END;
$$;
REVOKE ALL ON FUNCTION public.pause_practice_session(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pause_practice_session(UUID) TO authenticated;
ALTER FUNCTION public.pause_practice_session(UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.resume_practice_session(UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.resume_practice_session(p_session_id UUID)
RETURNS public.practice_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_session public.practice_sessions%ROWTYPE;
  v_now TIMESTAMPTZ; v_remaining INTEGER;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  v_now := pg_catalog.clock_timestamp();
  IF v_session.status IN ('submitted', 'expired') THEN RAISE EXCEPTION 'Terminal session' USING ERRCODE = '42501'; END IF;
  IF v_session.status = 'active' THEN RETURN v_session; END IF;

  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL THEN
    v_remaining := GREATEST(0, v_session.time_limit_seconds - COALESCE(v_session.elapsed_seconds, 0));
    IF v_remaining <= 0 THEN
      UPDATE public.practice_sessions SET status = 'expired', updated_at = v_now WHERE id = p_session_id RETURNING * INTO v_session;
      RETURN v_session;
    END IF;
    UPDATE public.practice_sessions SET status = 'active', paused_at = NULL, expires_at = v_now + pg_catalog.make_interval(secs => v_remaining), updated_at = v_now
    WHERE id = p_session_id RETURNING * INTO v_session;
  ELSE
    UPDATE public.practice_sessions SET status = 'active', paused_at = NULL, updated_at = v_now WHERE id = p_session_id RETURNING * INTO v_session;
  END IF;
  RETURN v_session;
END;
$$;
REVOKE ALL ON FUNCTION public.resume_practice_session(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resume_practice_session(UUID) TO authenticated;
ALTER FUNCTION public.resume_practice_session(UUID) OWNER TO netprep_definer_owner;

-- Drop legacy 6-arg overload (0014:231) so caller-supplied p_is_answered cannot bypass server validation!
DROP FUNCTION IF EXISTS public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER) RESTRICT;
DROP FUNCTION IF EXISTS public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, INTEGER) RESTRICT;
CREATE OR REPLACE FUNCTION public.save_practice_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_submitted_answer JSONB DEFAULT '{}'::jsonb,
  p_is_marked_for_review BOOLEAN DEFAULT FALSE,
  p_response_time_seconds INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ;
  v_session public.practice_sessions%ROWTYPE; v_snap public.practice_session_question_snapshots%ROWTYPE;
  v_existing public.practice_session_answers%ROWTYPE; v_norm JSONB; v_is_answered BOOLEAN;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL OR p_question_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  v_now := pg_catalog.clock_timestamp();
  IF v_session.status <> 'active' THEN RAISE EXCEPTION 'Session is %', v_session.status USING ERRCODE = '42501'; END IF;

  IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND v_now > v_session.expires_at THEN
    UPDATE public.practice_sessions SET status = 'expired', updated_at = v_now WHERE id = p_session_id;
    RETURN pg_catalog.jsonb_build_object('saved', FALSE, 'expired', TRUE, 'saved_at', v_now);
  END IF;

  SELECT * INTO v_snap FROM public.practice_session_question_snapshots WHERE session_id = p_session_id AND question_id = p_question_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question not in session snapshot' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_existing FROM public.practice_session_answers WHERE session_id = p_session_id AND question_id = p_question_id FOR UPDATE;
  IF FOUND AND v_existing.is_committed THEN
    RAISE EXCEPTION 'Committed answer is immutable' USING ERRCODE = '42501';
  END IF;
  v_now := pg_catalog.clock_timestamp();

  v_norm := public.sanitize_student_structured_answer(
    v_snap.question_type_snapshot, COALESCE(p_submitted_answer, '{}'::jsonb), v_snap.options_snapshot, v_snap.match_right_labels_snapshot, FALSE
  );
  v_is_answered := COALESCE((v_norm ->> 'is_answered')::BOOLEAN, FALSE);

  UPDATE public.practice_session_questions SET is_marked_for_review = COALESCE(p_is_marked_for_review, FALSE)
  WHERE session_id = p_session_id AND question_id = p_question_id;

  INSERT INTO public.practice_session_answers (
    session_id, question_id, user_id, submitted_answer, is_answered, is_marked_for_review,
    response_time_seconds, answered_at, is_committed, has_question_snapshot, grading_snapshot_id, legacy_record_state
  )
  VALUES (
    p_session_id, p_question_id, v_uid, COALESCE(v_norm -> 'sanitized_answer', '{}'::jsonb), v_is_answered,
    COALESCE(p_is_marked_for_review, FALSE), LEAST(86400, GREATEST(0, COALESCE(p_response_time_seconds, 0))),
    CASE WHEN v_is_answered THEN v_now ELSE NULL END, FALSE, TRUE, v_snap.id, 'snapshotted'
  )
  ON CONFLICT (session_id, question_id) DO UPDATE
    SET submitted_answer = EXCLUDED.submitted_answer, is_answered = EXCLUDED.is_answered,
        is_marked_for_review = EXCLUDED.is_marked_for_review,
        response_time_seconds = public.practice_session_answers.response_time_seconds + EXCLUDED.response_time_seconds,
        answered_at = EXCLUDED.answered_at;

  RETURN pg_catalog.jsonb_build_object('saved', TRUE, 'is_answered', v_is_answered, 'saved_at', v_now);
END;
$$;
REVOKE ALL ON FUNCTION public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, INTEGER) TO authenticated;
ALTER FUNCTION public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, INTEGER) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.commit_practice_answer(UUID, UUID, JSONB, INTEGER, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.commit_practice_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_submitted_answer JSONB,
  p_response_time_seconds INTEGER DEFAULT 0,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ;
  v_session public.practice_sessions%ROWTYPE; v_snap public.practice_session_question_snapshots%ROWTYPE;
  v_existing public.practice_session_answers%ROWTYPE; v_norm JSONB;
  v_payload_hash TEXT; v_claim TEXT; v_ex_hash TEXT; v_ex_resp JSONB;
  v_is_correct BOOLEAN := FALSE; v_marks NUMERIC(6,2) := 0; v_resp JSONB;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL OR p_question_id IS NULL OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Invalid arguments' USING ERRCODE = 'NP400';
  END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  v_now := pg_catalog.clock_timestamp();
  IF v_session.reveal_policy IS DISTINCT FROM 'immediate' THEN RAISE EXCEPTION 'Commit allowed only in immediate mode' USING ERRCODE = '42501'; END IF;
  IF v_session.status <> 'active' THEN RAISE EXCEPTION 'Session is %', v_session.status USING ERRCODE = '42501'; END IF;
  IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND v_now > v_session.expires_at THEN
    RAISE EXCEPTION 'Session timer expired' USING ERRCODE = '42501';
  END IF;

  v_payload_hash := pg_catalog.encode(pg_catalog.digest(
    p_session_id::text || '|' || p_question_id::text || '|' || COALESCE(p_submitted_answer, '{}'::jsonb)::text, 'sha256'
  ), 'hex');
  INSERT INTO public.student_rpc_idempotency (user_id, operation, idempotency_key, payload_sha256, status)
  VALUES (v_uid, 'commit_practice_answer', p_idempotency_key, v_payload_hash, 'pending')
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING RETURNING status INTO v_claim;
  IF NOT FOUND THEN
    SELECT status, payload_sha256, response_jsonb INTO v_claim, v_ex_hash, v_ex_resp
    FROM public.student_rpc_idempotency WHERE user_id = v_uid AND operation = 'commit_practice_answer' AND idempotency_key = p_idempotency_key;
    IF v_ex_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim = 'completed' THEN RETURN v_ex_resp; END IF;
    IF v_claim = 'expired_tombstone' THEN RAISE EXCEPTION 'Tombstone expired' USING ERRCODE = 'NP410'; END IF;
    RAISE EXCEPTION 'Commit in progress' USING ERRCODE = '55P03';
  END IF;

  SELECT * INTO v_snap FROM public.practice_session_question_snapshots WHERE session_id = p_session_id AND question_id = p_question_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Snapshot missing' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_existing FROM public.practice_session_answers WHERE session_id = p_session_id AND question_id = p_question_id FOR UPDATE;
  IF FOUND AND v_existing.is_committed THEN RAISE EXCEPTION 'Already committed with different key' USING ERRCODE = '42501'; END IF;
  v_now := pg_catalog.clock_timestamp();

  -- is_commit = TRUE requires 100% completeness across all 9 formats
  v_norm := public.sanitize_student_structured_answer(
    v_snap.question_type_snapshot, COALESCE(p_submitted_answer, '{}'::jsonb), v_snap.options_snapshot, v_snap.match_right_labels_snapshot, TRUE
  );

  SELECT g.is_correct, g.marks_awarded INTO v_is_correct, v_marks FROM public._evaluate_snapshot_answer(
    v_snap.question_type_snapshot, v_snap.marks_snapshot, v_snap.negative_marks_snapshot, v_snap.evaluation_mode_snapshot,
    v_snap.numerical_tolerance_snapshot, v_snap.correct_option_labels_snapshot, v_snap.structured_answer_snapshot,
    v_norm -> 'sanitized_answer'
  ) g;

  INSERT INTO public.practice_session_answers (
    session_id, question_id, user_id, submitted_answer, is_answered, is_correct, marks_awarded,
    response_time_seconds, answered_at, is_committed, committed_at, has_question_snapshot, grading_snapshot_id, legacy_record_state
  )
  VALUES (
    p_session_id, p_question_id, v_uid, v_norm -> 'sanitized_answer', TRUE, v_is_correct, v_marks,
    LEAST(86400, GREATEST(0, COALESCE(p_response_time_seconds, 0))), v_now, TRUE, v_now, TRUE, v_snap.id, 'snapshotted'
  )
  ON CONFLICT (session_id, question_id) DO UPDATE
    SET submitted_answer = EXCLUDED.submitted_answer, is_answered = TRUE, is_correct = EXCLUDED.is_correct,
        marks_awarded = EXCLUDED.marks_awarded, is_committed = TRUE, committed_at = v_now,
        answered_at = COALESCE(public.practice_session_answers.answered_at, v_now),
        response_time_seconds = public.practice_session_answers.response_time_seconds + EXCLUDED.response_time_seconds;

  -- Sanitized response: numerical_tolerance_snapshot intentionally OMITTED!
  v_resp := pg_catalog.jsonb_build_object(
    'session_id', p_session_id, 'question_id', p_question_id, 'is_committed', TRUE,
    'is_correct', v_is_correct, 'marks_awarded', v_marks,
    'correct_option_labels', v_snap.correct_option_labels_snapshot,
    'structured_answer', v_snap.structured_answer_snapshot - 'tolerance',
    'explanation', v_snap.explanation_snapshot,
    'verified_answer_key', v_snap.verified_answer_key_snapshot
  );
  UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
  WHERE user_id = v_uid AND operation = 'commit_practice_answer' AND idempotency_key = p_idempotency_key;
  RETURN v_resp;
END;
$$;
REVOKE ALL ON FUNCTION public.commit_practice_answer(UUID, UUID, JSONB, INTEGER, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_practice_answer(UUID, UUID, JSONB, INTEGER, UUID) TO authenticated;
ALTER FUNCTION public.commit_practice_answer(UUID, UUID, JSONB, INTEGER, UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.submit_practice_session(UUID, INTEGER) RESTRICT;
DROP FUNCTION IF EXISTS public.submit_practice_session(UUID, INTEGER, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.submit_practice_session(
  p_session_id UUID,
  p_elapsed_seconds INTEGER DEFAULT 0,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ;
  v_session public.practice_sessions%ROWTYPE; v_snap_cnt INTEGER := 0; v_snap_sum NUMERIC(7,2) := 0;
  v_payload_hash TEXT; v_claim TEXT; v_ex_hash TEXT; v_ex_resp JSONB;
  v_rec RECORD; v_is_correct BOOLEAN; v_marks NUMERIC(6,2); v_norm JSONB; v_is_ans BOOLEAN;
  v_total_q INTEGER := 0; v_attempted INTEGER := 0; v_correct INTEGER := 0; v_incorrect INTEGER := 0;
  v_marks_obtained NUMERIC(7,2) := 0; v_accuracy NUMERIC(5,2) := 0; v_server_elapsed INTEGER := 0; v_resp JSONB;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL OR p_idempotency_key IS NULL THEN RAISE EXCEPTION 'Invalid arguments' USING ERRCODE = 'NP400'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  v_now := pg_catalog.clock_timestamp();

  v_payload_hash := pg_catalog.encode(pg_catalog.digest(p_session_id::text, 'sha256'), 'hex');
  INSERT INTO public.student_rpc_idempotency (user_id, operation, idempotency_key, payload_sha256, status)
  VALUES (v_uid, 'submit_practice_session', p_idempotency_key, v_payload_hash, 'pending')
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING RETURNING status INTO v_claim;
  IF NOT FOUND THEN
    SELECT status, payload_sha256, response_jsonb INTO v_claim, v_ex_hash, v_ex_resp
    FROM public.student_rpc_idempotency WHERE user_id = v_uid AND operation = 'submit_practice_session' AND idempotency_key = p_idempotency_key;
    IF v_ex_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim = 'completed' THEN RETURN v_ex_resp; END IF;
    IF v_claim = 'expired_tombstone' THEN RAISE EXCEPTION 'Tombstone expired' USING ERRCODE = 'NP410'; END IF;
    RAISE EXCEPTION 'Submission in progress' USING ERRCODE = '55P03';
  END IF;

  IF v_session.status = 'submitted' THEN
    v_resp := pg_catalog.jsonb_build_object(
      'session_id', v_session.id, 'already_submitted', TRUE, 'total_questions', v_session.total_questions,
      'attempted_count', v_session.attempted_count, 'correct_count', v_session.correct_count,
      'incorrect_count', v_session.incorrect_count, 'unattempted_count', v_session.unattempted_count,
      'marks_obtained', v_session.marks_obtained, 'max_marks', v_session.max_marks, 'accuracy_pct', v_session.accuracy_pct
    );
    UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
    WHERE user_id = v_uid AND operation = 'submit_practice_session' AND idempotency_key = p_idempotency_key;
    RETURN v_resp;
  END IF;

  -- Verify frozen snapshot count & max_marks parity (never recalc from mutable questions!)
  SELECT COUNT(*)::INTEGER, ROUND(COALESCE(SUM(marks_snapshot), 0), 2)::NUMERIC(7,2)
  INTO v_snap_cnt, v_snap_sum FROM public.practice_session_question_snapshots WHERE session_id = p_session_id;
  IF v_snap_cnt <> v_session.total_questions OR v_snap_sum IS DISTINCT FROM v_session.max_marks THEN
    RAISE EXCEPTION 'NP500_SNAPSHOT_INTEGRITY: count=% vs %, sum=% vs %', v_snap_cnt, v_session.total_questions, v_snap_sum, v_session.max_marks USING ERRCODE = '23514';
  END IF;

  FOR v_rec IN
    SELECT s.*, psa.id AS answer_id, COALESCE(psa.is_committed, FALSE) AS is_committed,
           COALESCE(psa.is_answered, FALSE) AS is_answered, psa.is_correct AS prev_correct,
           psa.marks_awarded AS prev_marks, COALESCE(psa.submitted_answer, '{}'::jsonb) AS submitted_answer
    FROM public.practice_session_question_snapshots s
    LEFT JOIN public.practice_session_answers psa ON psa.session_id = s.session_id AND psa.question_id = s.question_id
    WHERE s.session_id = p_session_id ORDER BY s.sort_order ASC, s.id ASC
  LOOP
    v_total_q := v_total_q + 1;
    IF v_rec.is_committed THEN
      v_attempted := v_attempted + 1;
      v_is_correct := COALESCE(v_rec.prev_correct, FALSE);
      v_marks := COALESCE(v_rec.prev_marks, 0);
      IF v_is_correct THEN v_correct := v_correct + 1; ELSE v_incorrect := v_incorrect + 1; END IF;
      v_marks_obtained := v_marks_obtained + v_marks;
    ELSIF v_rec.answer_id IS NOT NULL THEN
      -- Grade once strictly from frozen snapshot (covers both 'on_submit' drafts & OD-SEC01-01 valid uncommitted numerical drafts!)
      v_norm := public.sanitize_student_structured_answer(v_rec.question_type_snapshot, v_rec.submitted_answer, v_rec.options_snapshot, v_rec.match_right_labels_snapshot, FALSE);
      v_is_ans := COALESCE((v_norm ->> 'is_answered')::BOOLEAN, FALSE);
      IF v_is_ans AND (
        v_session.reveal_policy = 'on_submit'
        OR (v_session.reveal_policy = 'immediate' AND v_rec.question_type_snapshot = 'numerical'
            AND btrim(COALESCE((v_norm -> 'sanitized_answer') ->> 'value', '')) ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$')
      ) THEN
        v_attempted := v_attempted + 1;
        SELECT g.is_correct, g.marks_awarded INTO v_is_correct, v_marks FROM public._evaluate_snapshot_answer(
          v_rec.question_type_snapshot, v_rec.marks_snapshot, v_rec.negative_marks_snapshot, v_rec.evaluation_mode_snapshot,
          v_rec.numerical_tolerance_snapshot, v_rec.correct_option_labels_snapshot, v_rec.structured_answer_snapshot,
          v_norm -> 'sanitized_answer'
        ) g;
        IF v_is_correct THEN v_correct := v_correct + 1; ELSE v_incorrect := v_incorrect + 1; END IF;
        v_marks_obtained := v_marks_obtained + v_marks;
        UPDATE public.practice_session_answers
        SET submitted_answer = v_norm -> 'sanitized_answer', is_answered = TRUE, is_correct = v_is_correct, marks_awarded = v_marks,
            is_committed = TRUE, committed_at = v_now, grading_snapshot_id = v_rec.id, has_question_snapshot = TRUE, legacy_record_state = 'snapshotted'
        WHERE id = v_rec.answer_id;
      ELSE
        UPDATE public.practice_session_answers SET is_answered = FALSE, is_correct = NULL, marks_awarded = 0 WHERE id = v_rec.answer_id;
      END IF;
    END IF;
  END LOOP;

  IF v_attempted > 0 THEN v_accuracy := ROUND((v_correct::NUMERIC / v_attempted) * 100, 2); END IF;
  v_server_elapsed := LEAST(COALESCE(v_session.time_limit_seconds, 86400), GREATEST(COALESCE(p_elapsed_seconds, 0), v_session.elapsed_seconds));

  UPDATE public.practice_sessions
  SET status = 'submitted', submitted_at = v_now, attempted_count = v_attempted, correct_count = v_correct,
      incorrect_count = v_incorrect, unattempted_count = GREATEST(0, v_total_q - v_attempted),
      marks_obtained = v_marks_obtained, accuracy_pct = v_accuracy, elapsed_seconds = v_server_elapsed, updated_at = v_now
  WHERE id = p_session_id;

  v_resp := pg_catalog.jsonb_build_object(
    'session_id', p_session_id, 'already_submitted', FALSE, 'total_questions', v_total_q,
    'attempted_count', v_attempted, 'correct_count', v_correct, 'incorrect_count', v_incorrect,
    'unattempted_count', GREATEST(0, v_total_q - v_attempted), 'marks_obtained', v_marks_obtained,
    'max_marks', v_session.max_marks, 'accuracy_pct', v_accuracy
  );
  UPDATE public.student_rpc_idempotency SET status = 'completed', response_jsonb = v_resp
  WHERE user_id = v_uid AND operation = 'submit_practice_session' AND idempotency_key = p_idempotency_key;
  RETURN v_resp;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_practice_session(UUID, INTEGER, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_practice_session(UUID, INTEGER, UUID) TO authenticated;
ALTER FUNCTION public.submit_practice_session(UUID, INTEGER, UUID) OWNER TO netprep_definer_owner;
