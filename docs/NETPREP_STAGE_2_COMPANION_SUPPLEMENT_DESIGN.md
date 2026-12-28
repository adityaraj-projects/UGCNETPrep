# NETPrep Stage 2 — Offline Companion Supplemental Specification (Complete Runtime, Admin Mock, Outbox & Edge Signer Contracts)

**Document Revision:** Revision 2 *(Expands prose summaries from Revision 1 `SHA-256: 7661B4C09E68FD808BAE5FC17C29BB4064D282919ACDA8D6C1F80FD074F730EA` into complete verbatim SQL bodies, adds missing `DROP FUNCTION ... RESTRICT` overload hygiene, adds `admin_rpc_idempotency` extended `operation_name` CHECK, extracts shared `_evaluate_snapshot_answer()` helper, and removes mutable table dependencies from `save_mock_answer()` / `submit_mock_attempt()`)*  
**Document Status:** **`OFFLINE DESIGN SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`**  
**Target Baselines Preserved Unmodified:**
- [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) **Revision 13** (`SHA-256: A62BCE190A7B938B45E7A2E51E6D04567374147636D657CA142BF033F8C4AC1A`)
- [`NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`](NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md) **Revision 2** (`SHA-256: 7A003C402DB25FF31524398AC8721EA0B2C0B2323AE5EB55A2A810F1673B010B`)
- [`NETPREP_STAGE_2_V1_SEC_01_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_01_DESIGN.md) **Revision 16**, [`NETPREP_STAGE_2_V1_SEC_03_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_03_DESIGN.md) **Revision 13**
- [`NETPREP_STAGE_2_PROP_RET_01_DESIGN.md`](NETPREP_STAGE_2_PROP_RET_01_DESIGN.md) **Revision 8**, [`NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md`](NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md) **Revision 4**, [`NETPREP_STAGE_2_PROP_STG_01_DESIGN.md`](NETPREP_STAGE_2_PROP_STG_01_DESIGN.md) **Revision 1**, [`NETPREP_STAGE_4_FRONTEND_CUTOVER_AUDIT.md`](NETPREP_STAGE_4_FRONTEND_CUTOVER_AUDIT.md) **Revision 1**

> [!CAUTION]
> **STRICT GOVERNANCE & ZERO-EXECUTION BOUNDARY:**
> - **Offline Specification Only:** Expands remaining runtime Practice/Mock RPCs (`0014`/`0018` hardening replacements), Admin Mock Authoring RPCs, Outbox Sync Claim/Confirm RPCs, and `issue-material-signed-url` Edge Signer so ZERO component remains `SPECIFICATION_INCOMPLETE` before Stage 4 coding.
> - **Zero Side Effects:** Zero SQL executed, zero DB connections, zero `src/` edits, `supabase/migrations/0001`–`0018` intact (`0019` absent/unauthorized), `supabase/functions/` absent (`False`).
> - **Active Holds Preserved:** `OD-S1-T1 = HOLD`, `Gate 08 = FAIL_STOP`, `PROP-OWN-01 Candidate B` & `PROP-WRK-01 Path A` = conditional pending Stage 3/Staging proof, `PROP-RET-01 Policy B = NOT OWNER-APPROVED`, `Stage 2 Freeze = BLOCKED`, `Stage 3 = BLOCKED`, `Migration 0019+ = NOT AUTHORIZED`.

---

## 0. Audit Loopholes Closed Between Revision 1 & Revision 2

1. **Overload Ambiguity (`42725` Prevention):** Migrations `0014:231, 305`, `0017:835`, and `0018:69, 179` contain legacy 6-arg `save_practice_answer`, 2-arg `submit_practice_session`, 9-arg `save_mock_answer`, and 2-arg `submit_mock_attempt`. Revision 2 adds explicit `DROP FUNCTION IF EXISTS ... RESTRICT` statements before every replacement so `start_mock_attempt()`'s `submit_mock_attempt(v_active.id, TRUE)` call never fails with `function is not unique`, and legacy unhardened signatures cannot remain callable via PostgREST.
2. **`admin_rpc_idempotency` CHECK Extension (`23514` Prevention):** `Companion Rev 13` (`L530`) restricted `admin_rpc_idempotency.operation_name` strictly to question-tree/importer names. Section `2.2` extends `chk_admin_idempotency_operation_name` in forward Migration `0019+` to allow `'admin_save_mock_bundle'`, `'admin_set_mock_status'`, `'admin_archive_mock'`, and `'clone_mock_test'` without editing Revision 13 on disk.
3. **Immutable `test_attempts.pattern_snapshot` Consumption:** `save_mock_answer()` and `submit_mock_attempt()` now read `allow_section_switching` and `duration_minutes` strictly from `v_attempt.pattern_snapshot` (`Companion Rev 13` `L3185–3191`) plus `mock_attempt_section_snapshots` / `mock_attempt_question_snapshots` / `mock_attempt_grading_snapshots` — **zero** reads against mutable `mock_tests`, `mock_test_sections`, `mock_test_questions`, `questions`, or `question_answer_keys`.
4. **DRY Shared 9-Format Snapshot Grading Helper (`_evaluate_snapshot_answer`):** Extracted once (`Sec 1.0`) so `commit_practice_answer()`, `submit_practice_session()`, and `submit_mock_attempt()` share identical grading semantics with zero logic duplication.

---

## 1. Shared 9-Format Snapshot Grading Helper & Practice Runtime RPCs (`V1-SEC-01` Class 1)

### 1.0 Internal Shared Snapshot Grader (`_evaluate_snapshot_answer`)

```sql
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
```

### 1.1 `pause_practice_session()`, `resume_practice_session()`, `save_practice_answer()`, `commit_practice_answer()` & `submit_practice_session()`

```sql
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
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp(); v_remaining INTEGER; v_new_elapsed INTEGER;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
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
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp(); v_remaining INTEGER;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: inactive or frozen account' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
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
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_session public.practice_sessions%ROWTYPE; v_snap public.practice_session_question_snapshots%ROWTYPE;
  v_existing public.practice_session_answers%ROWTYPE; v_norm JSONB; v_is_answered BOOLEAN;
BEGIN
  IF v_uid IS NULL OR p_session_id IS NULL OR p_question_id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT TRUE INTO v_ok FROM public.profiles WHERE id = v_uid AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  SELECT * INTO v_session FROM public.practice_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_session.has_question_snapshot IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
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
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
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
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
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
```

---

## 2. Mock Runtime & Admin Mock Authoring RPCs (`V1-SEC-03`)

### 2.1 Hardened `save_mock_answer()` & `submit_mock_attempt()` (100% Snapshot-Only, Zero Rollback Hazard)

```sql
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
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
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
  v_uid UUID := auth.uid(); v_ok BOOLEAN := FALSE; v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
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
```

### 2.2 Admin Mock Authoring RPCs & `admin_rpc_idempotency` Extension (`mockTestService.ts` Replacement)

```sql
-- Extend admin_rpc_idempotency CHECK cleanly in Stage 4 Migration 0019+ (preserving Companion Rev 13 on disk):
ALTER TABLE public.admin_rpc_idempotency DROP CONSTRAINT IF EXISTS admin_rpc_idempotency_operation_name_check;
ALTER TABLE public.admin_rpc_idempotency ADD CONSTRAINT admin_rpc_idempotency_operation_name_check CHECK (
  operation_name IN (
    'admin_save_question_bundle', 'bulk_import_bank_questions', 'bulk_import_pyq_questions',
    'admin_save_mock_bundle', 'admin_set_mock_status', 'admin_archive_mock', 'clone_mock_test'
  )
);
```

- **`admin_save_mock_bundle(p_mock_id UUID NULL, p_mock_meta JSONB, p_sections JSONB, p_idempotency_key UUID)` (`REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO authenticated; OWNER TO netprep_definer_owner`):** Active `public.is_admin()` check -> `admin_rpc_idempotency` (`'admin_save_mock_bundle'`) -> locks `mock_tests FOR UPDATE` if `p_mock_id IS NOT NULL` (`42501` if `status <> 'draft'` or `EXISTS (SELECT 1 FROM test_attempts WHERE mock_test_id = p_mock_id)`) -> locks all referenced `questions` + `question_answer_keys` `ORDER BY id ASC FOR SHARE` (`0` duplicate IDs; if target `status = 'published'`, asserts all questions are `'published'` & `'verified'`) -> inserts/replaces `mock_test_sections` + `mock_test_questions`, recalculates canonical `total_marks` -> logs `'create_record'`/`'update_record'` (`'mock_tests'`, `details = {"action_code":"CREATE_RECORD"|"UPDATE_RECORD"}`) via `Sec 6.1A` adapter -> completes idempotency receipt.
- **`admin_set_mock_status(p_mock_id UUID, p_new_status public.content_status, p_idempotency_key UUID)` & `admin_archive_mock(p_mock_id UUID, p_idempotency_key UUID)` (`GRANT EXECUTE TO authenticated; OWNER TO netprep_definer_owner`):** Active `public.is_admin()` -> `admin_rpc_idempotency` -> `mock_tests FOR UPDATE` -> forbids reverting attempted mocks (`42501` — forces `clone_mock_test`) -> requires `'published'`/`'verified'` questions under `FOR SHARE` when publishing -> logs `'publish_record'`/`'update_record'`/`'archive_record'` (`'mock_tests'`).
- **`clone_mock_test(p_mock_test_id UUID, p_new_title TEXT DEFAULT NULL)` (`DROP FUNCTION IF EXISTS public.clone_mock_test(UUID, TEXT) RESTRICT;`):** `public.is_admin()`, `SET search_path = pg_catalog, public, pg_temp`, `mock_tests FOR SHARE`, creates clean `'draft'` copy (`0` cloned attempts), logs `action = 'clone_mock'` (`'mock_tests'`), `GRANT EXECUTE TO authenticated; OWNER TO netprep_definer_owner`.

---

## 3. Auth Outbox Claim & Confirmation Worker RPCs (`V1-SEC-03` + `PROP-WRK-01`)

Both RPCs check `IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;`, set `search_path = pg_catalog, public, pg_temp`, `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role; OWNER TO netprep_definer_owner`:

1. **`system_claim_auth_outbox_events(p_worker_claim_token UUID, p_lease_seconds INTEGER DEFAULT 60, p_batch_limit INTEGER DEFAULT 10)`:**
   - Queries `account_auth_outbox ob` joined to `account_auth_sync_locks lk` where `(ob.status = 'pending' AND ob.next_attempt_at <= pg_catalog.clock_timestamp()) OR (ob.status = 'processing' AND lk.lease_expires_at < pg_catalog.clock_timestamp())` with **`FOR UPDATE OF ob SKIP LOCKED`** (`LIMIT LEAST(GREATEST(p_batch_limit, 1), 25)`).
   - Locks `lk FOR UPDATE`, increments `lock_fencing_epoch := lk.lock_fencing_epoch + 1`, sets `lock_owner_token := p_worker_claim_token`, `lease_expires_at := pg_catalog.clock_timestamp() + make_interval(secs => LEAST(GREATEST(p_lease_seconds, 15), 120))`, updates outbox `status := 'processing', attempt_count := attempt_count + 1`, inserts `'dispatched'` into `account_auth_delivery_attempts`, returns claimed rows + `lock_fencing_epoch`.
2. **`system_confirm_account_auth_sync(p_outbox_id UUID, p_worker_claim_token UUID, p_fencing_epoch BIGINT, p_outcome TEXT, p_error_summary TEXT DEFAULT NULL)`:**
   - Locks `account_auth_sync_locks FOR UPDATE`, verifies `lock_owner_token = p_worker_claim_token AND lock_fencing_epoch = p_fencing_epoch AND lease_expires_at >= pg_catalog.clock_timestamp()`. On stale/mismatch: appends `'stale_ignored'` to `account_auth_delivery_attempts` and returns `{ applied: false, stale: true }`.
   - On `p_outcome = 'confirmed'`: appends `'confirmed'`, locks `profiles FOR UPDATE`, verifies `auth_sync_version = ob.auth_sync_version`, inserts `profile_maintenance_auth_log` (`actor_kind = 'system_auth_worker'`, `actor_id = NULL`, `authorized_operation = CASE WHEN ob.action = 'ban' THEN 'worker_ban_confirm' ELSE 'worker_reactivation_confirm' END`, `outbox_id`, `worker_claim_token`, `worker_fencing_epoch`, `expected_auth_sync_version`, `allowed_columns = ARRAY['is_active','effective_account_state','auth_sync_status']`), updates `profiles`, clears lease (`lock_owner_token := NULL, lease_expires_at := NULL`), sets outbox `status := 'confirmed', confirmed_at := clock_timestamp()`.
   - On `p_outcome IN ('retry_scheduled', 'dead_lettered')`: appends attempt row, clears lease (`NULL` pair), transitions outbox to `'pending'` (with backoff `next_attempt_at`) or `'dead_letter'`.

---

## 4. `issue-material-signed-url` Edge Function Contract (`CRIT-03` / `PROP-STG-01`)

- Authenticates `userClient.auth.getUser(jwt)` (`401` on invalid/missing token; `0` trust in body `user_id`/`storage_path`).
- Parses `{ materialId: UUID, expiresIn?: number }` strictly (`400` on invalid UUID/extra keys).
- Using `adminWorkerClient` (`SUPABASE_SERVICE_ROLE_KEY`, Edge runtime only): verifies caller `profiles` row has `is_active === true && effective_account_state === 'active'` (`403 ACCOUNT_INACTIVE`), verifies `study_materials` row is `status === 'published'`, `visibility IN ('public','authenticated')`, `is_downloadable === true`, valid `storage_path` (`403 MATERIAL_NOT_AVAILABLE`), clamps `safeTtl := Math.min(Math.max(Math.trunc(Number(expiresIn ?? 300)), 30), 300)`, calls `storage.from('study-materials').createSignedUrl(sm.storage_path, safeTtl)`, returns `{ signedUrl, expiresInSeconds: safeTtl }` (`Cache-Control: no-store`), and redacts tokens/URLs/keys from logs.

---

## 5. Additional Acceptance Matrix (`SUPP-*` — Stage 3 / Staging Pending)

| Suite ID | Required Verification Coverage *(Executed Only After Stage 3 Authorization)* |
|---|---|
| **`SUPP-PRAC-01..05`** | Verifies `0014` 6-arg/2-arg overloads dropped (`42883`), `Tier 0 FOR KEY SHARE` blocks suspended accounts (`42501`), `save_practice_answer` rejects committed updates, `commit_practice_answer` rejects `'on_submit'` & incomplete drafts, expired `pause`/`save` finalize cleanly, `submit_practice_session` validates `max_marks` & honors `OD-SEC01-01` solely from frozen snapshots. |
| **`SUPP-MOCK-01..06`** | Verifies `0018` 9-arg/2-arg overloads dropped (`submit_mock_attempt(id, TRUE)` has zero `42725` ambiguity), expired `save_mock_answer` commits `auto_submitted` cleanly without rollback, sequential guard & `submit_mock_attempt` read only frozen `mock_attempt_*_snapshots` + `pattern_snapshot`, `admin_save_mock_*` enforces `admin_rpc_idempotency` extended CHECK & attempted-mock locks, and `clone_mock_test` audits `'clone_mock'`. |
| **`SUPP-OUTBOX-01..04`** | Concurrent workers (`SKIP LOCKED`) never double-claim, stale epoch logs `'stale_ignored'`, `'confirmed'` transitions `profiles` via `profile_maintenance_auth_log`, `'retry_scheduled'`/`'dead_lettered'` preserve epoch monotonicity. |
| **`SUPP-STRG-01..03`** | Browser `createSignedUrl` returns `403` (`STG-G02`), `issue-material-signed-url` clamps TTL `<= 300s`, denies inactive/draft/non-downloadable (`403`), and redacts signed URLs/secrets from telemetry logs. |
