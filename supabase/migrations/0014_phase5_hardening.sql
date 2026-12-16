-- NETPrep Migration 0014: Phase 5 Production Hardening & Security Remediation
-- Addresses Audit Issues ISSUE-1, ISSUE-2, ISSUE-3, ISSUE-4, ISSUE-5, ISSUE-6, ISSUE-9, ISSUE-10, ISSUE-14, ISSUE-15.

-- =========================================================================
-- 1. ISSUE-1: Prevent Direct Student Manipulation of Scores, Status & Timers
-- =========================================================================

DROP POLICY IF EXISTS "practice_sessions_own" ON public.practice_sessions;
CREATE POLICY "practice_sessions_own_select"
  ON public.practice_sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "practice_sessions_own_insert"
  ON public.practice_sessions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'active'
    AND attempted_count = 0
    AND correct_count = 0
    AND incorrect_count = 0
    AND marks_obtained = 0
    AND accuracy_pct = 0
    AND elapsed_seconds = 0
    AND submitted_at IS NULL
    AND paused_at IS NULL
  );

-- Direct client UPDATE/DELETE on practice_sessions is revoked; pause/resume/submit run via SECURITY DEFINER RPCs.
REVOKE UPDATE, DELETE ON public.practice_sessions FROM authenticated, anon;

DROP POLICY IF EXISTS "practice_session_answers_own" ON public.practice_session_answers;
CREATE POLICY "practice_session_answers_own_select"
  ON public.practice_session_answers FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- All mutations to practice_session_answers must pass through save_practice_answer / submit_practice_session.
REVOKE INSERT, UPDATE, DELETE ON public.practice_session_answers FROM authenticated, anon;

-- =========================================================================
-- 2. ISSUE-3: Legacy Answer-Key Column Scrubbing & Column-Level Revocation
-- =========================================================================

-- Safely preserve any legacy explanation or verified_answer_key inside protected question_answer_keys
INSERT INTO public.question_answer_keys (question_id, correct_option_labels, explanation, verified_answer_key)
SELECT
  q.id,
  COALESCE(
    ARRAY(
      SELECT qo.option_label
      FROM public.question_options qo
      WHERE qo.question_id = q.id AND qo.is_correct = TRUE
      ORDER BY qo.sort_order ASC
    ),
    ARRAY[]::TEXT[]
  ),
  q.explanation,
  pyq.verified_answer_key
FROM public.questions q
LEFT JOIN public.previous_year_questions pyq ON pyq.question_id = q.id
WHERE (q.explanation IS NOT NULL OR pyq.verified_answer_key IS NOT NULL OR EXISTS (
  SELECT 1 FROM public.question_options qo WHERE qo.question_id = q.id AND qo.is_correct = TRUE
))
ON CONFLICT (question_id) DO UPDATE
  SET explanation = COALESCE(public.question_answer_keys.explanation, EXCLUDED.explanation),
      verified_answer_key = COALESCE(public.question_answer_keys.verified_answer_key, EXCLUDED.verified_answer_key),
      correct_option_labels = CASE
        WHEN COALESCE(array_length(public.question_answer_keys.correct_option_labels, 1), 0) = 0
        THEN EXCLUDED.correct_option_labels
        ELSE public.question_answer_keys.correct_option_labels
      END;

UPDATE public.questions SET explanation = NULL WHERE explanation IS NOT NULL;
UPDATE public.question_options SET is_correct = FALSE WHERE is_correct = TRUE;
UPDATE public.previous_year_questions SET verified_answer_key = NULL WHERE verified_answer_key IS NOT NULL;

REVOKE SELECT (explanation) ON public.questions FROM authenticated, anon;
REVOKE SELECT (is_correct) ON public.question_options FROM authenticated, anon;
REVOKE SELECT (verified_answer_key) ON public.previous_year_questions FROM authenticated, anon;

-- =========================================================================
-- 3. ISSUE-14: Database Guard Against Unverified AI Draft Auto-Publishing
-- =========================================================================

ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS chk_ai_draft_requires_verification;

ALTER TABLE public.questions
  ADD CONSTRAINT chk_ai_draft_requires_verification
  CHECK (
    NOT (
      source_type = 'ai_generated_draft'
      AND status = 'published'
      AND verification_status IN ('pending_official_notification', 'under_review')
    )
  );

-- =========================================================================
-- 4. ISSUE-9: Server-Authoritative Pause & Resume RPCs
-- =========================================================================

CREATE OR REPLACE FUNCTION public.pause_practice_session(p_session_id UUID)
RETURNS public.practice_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session public.practice_sessions%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_remaining INTEGER;
  v_new_elapsed INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_session
  FROM public.practice_sessions
  WHERE id = p_session_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice session not found or access denied';
  END IF;

  IF v_session.status IN ('submitted', 'expired') THEN
    RAISE EXCEPTION 'Cannot pause a session that is already %', v_session.status;
  END IF;

  IF v_session.status = 'paused' THEN
    RETURN v_session;
  END IF;

  IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND v_now >= v_session.expires_at THEN
    UPDATE public.practice_sessions
    SET status = 'expired',
        elapsed_seconds = COALESCE(v_session.time_limit_seconds, v_session.elapsed_seconds)
    WHERE id = p_session_id
    RETURNING * INTO v_session;
    RAISE EXCEPTION 'Timed practice session has expired';
  END IF;

  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL AND v_session.expires_at IS NOT NULL THEN
    v_remaining := GREATEST(0, EXTRACT(EPOCH FROM (v_session.expires_at - v_now))::INTEGER);
    v_new_elapsed := GREATEST(v_session.elapsed_seconds, v_session.time_limit_seconds - v_remaining);
  ELSE
    v_new_elapsed := v_session.elapsed_seconds + GREATEST(
      0,
      EXTRACT(EPOCH FROM (v_now - COALESCE(v_session.updated_at, v_session.started_at)))::INTEGER
    );
  END IF;

  UPDATE public.practice_sessions
  SET status = 'paused',
      paused_at = v_now,
      elapsed_seconds = v_new_elapsed
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

CREATE OR REPLACE FUNCTION public.resume_practice_session(p_session_id UUID)
RETURNS public.practice_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session public.practice_sessions%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_remaining INTEGER;
  v_next_expires TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_session
  FROM public.practice_sessions
  WHERE id = p_session_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice session not found or access denied';
  END IF;

  IF v_session.status IN ('submitted', 'expired') THEN
    RAISE EXCEPTION 'Cannot resume a session that is already %', v_session.status;
  END IF;

  IF v_session.status = 'active' THEN
    IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND v_now >= v_session.expires_at THEN
      UPDATE public.practice_sessions SET status = 'expired' WHERE id = p_session_id;
      RAISE EXCEPTION 'Timed practice session has expired';
    END IF;
    RETURN v_session;
  END IF;

  v_next_expires := v_session.expires_at;
  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL THEN
    v_remaining := v_session.time_limit_seconds - v_session.elapsed_seconds;
    IF v_remaining <= 0 THEN
      UPDATE public.practice_sessions SET status = 'expired', paused_at = NULL WHERE id = p_session_id;
      RAISE EXCEPTION 'Timed practice session has expired';
    END IF;
    v_next_expires := v_now + make_interval(secs => v_remaining);
  END IF;

  UPDATE public.practice_sessions
  SET status = 'active',
      paused_at = NULL,
      expires_at = v_next_expires
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

-- =========================================================================
-- 5. ISSUE-10 & ISSUE-1: Update save_practice_answer (Active Guard + Additive Time)
-- =========================================================================

CREATE OR REPLACE FUNCTION public.save_practice_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_submitted_answer JSONB,
  p_is_answered BOOLEAN DEFAULT TRUE,
  p_is_marked_for_review BOOLEAN DEFAULT FALSE,
  p_response_time_seconds INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session public.practice_sessions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_session
  FROM public.practice_sessions
  WHERE id = p_session_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice session not found or access denied';
  END IF;

  IF v_session.status <> 'active' THEN
    RAISE EXCEPTION 'Cannot modify answers while session status is %', v_session.status;
  END IF;

  IF v_session.is_timed AND v_session.expires_at IS NOT NULL AND timezone('utc', now()) > v_session.expires_at THEN
    UPDATE public.practice_sessions SET status = 'expired' WHERE id = p_session_id;
    RAISE EXCEPTION 'Timed practice session has expired';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.practice_session_questions
    WHERE session_id = p_session_id AND question_id = p_question_id
  ) THEN
    RAISE EXCEPTION 'Question does not belong to this practice session';
  END IF;

  UPDATE public.practice_session_questions
  SET is_marked_for_review = p_is_marked_for_review
  WHERE session_id = p_session_id AND question_id = p_question_id;

  INSERT INTO public.practice_session_answers (
    session_id, question_id, user_id, submitted_answer, is_answered,
    is_marked_for_review, response_time_seconds, answered_at
  )
  VALUES (
    p_session_id, p_question_id, v_user_id, COALESCE(p_submitted_answer, '{}'::jsonb),
    p_is_answered, p_is_marked_for_review, LEAST(86400, GREATEST(0, COALESCE(p_response_time_seconds, 0))),
    CASE WHEN p_is_answered THEN timezone('utc', now()) ELSE NULL END
  )
  ON CONFLICT (session_id, question_id) DO UPDATE
    SET submitted_answer = EXCLUDED.submitted_answer,
        is_answered = EXCLUDED.is_answered,
        is_marked_for_review = EXCLUDED.is_marked_for_review,
        response_time_seconds = public.practice_session_answers.response_time_seconds + EXCLUDED.response_time_seconds,
        answered_at = EXCLUDED.answered_at;

  RETURN jsonb_build_object('saved', TRUE, 'saved_at', timezone('utc', now()));
END;
$$;

-- =========================================================================
-- 6. ISSUE-4, ISSUE-5, ISSUE-6: Hardened submit_practice_session Parity
-- =========================================================================

CREATE OR REPLACE FUNCTION public.submit_practice_session(
  p_session_id UUID,
  p_elapsed_seconds INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session public.practice_sessions%ROWTYPE;
  v_rec RECORD;
  v_is_correct BOOLEAN;
  v_marks NUMERIC(5,2);
  v_neg_marks NUMERIC(5,2);
  v_submitted_labels TEXT[];
  v_expected_labels TEXT[];
  v_submitted_seq TEXT[];
  v_expected_seq TEXT[];
  v_correct_selected INTEGER;
  v_wrong_selected INTEGER;
  v_raw_sub TEXT;
  v_raw_exp TEXT;
  v_raw_tol TEXT;
  v_submitted_num NUMERIC;
  v_expected_num NUMERIC;
  v_tolerance NUMERIC;
  v_exp_pairs_count INTEGER;
  v_sub_pairs_count INTEGER;
  v_matched_pairs_count INTEGER;
  v_total_q INTEGER := 0;
  v_attempted INTEGER := 0;
  v_correct INTEGER := 0;
  v_incorrect INTEGER := 0;
  v_marks_obtained NUMERIC(7,2) := 0;
  v_max_marks NUMERIC(7,2) := 0;
  v_accuracy NUMERIC(5,2) := 0;
  v_server_elapsed INTEGER := 0;
  v_now TIMESTAMPTZ := timezone('utc', now());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_session
  FROM public.practice_sessions
  WHERE id = p_session_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice session not found or access denied';
  END IF;

  -- Duplicate submission guard: idempotent return
  IF v_session.status = 'submitted' THEN
    RETURN jsonb_build_object(
      'session_id', v_session.id,
      'already_submitted', TRUE,
      'total_questions', v_session.total_questions,
      'attempted_count', v_session.attempted_count,
      'correct_count', v_session.correct_count,
      'incorrect_count', v_session.incorrect_count,
      'unattempted_count', v_session.unattempted_count,
      'marks_obtained', v_session.marks_obtained,
      'max_marks', v_session.max_marks,
      'accuracy_pct', v_session.accuracy_pct
    );
  END IF;

  FOR v_rec IN
    SELECT
      psq.question_id,
      q.question_type,
      q.marks,
      COALESCE(q.negative_marks, 0) AS negative_marks,
      q.evaluation_mode,
      COALESCE(q.numerical_tolerance, 0) AS numerical_tolerance,
      k.question_id AS key_present,
      k.correct_option_labels,
      k.structured_answer,
      psa.id AS answer_id,
      COALESCE(psa.is_answered, FALSE) AS is_answered,
      COALESCE(psa.submitted_answer, '{}'::jsonb) AS submitted_answer
    FROM public.practice_session_questions psq
    JOIN public.questions q ON q.id = psq.question_id
    LEFT JOIN public.question_answer_keys k ON k.question_id = q.id
    LEFT JOIN public.practice_session_answers psa
      ON psa.session_id = psq.session_id AND psa.question_id = psq.question_id
    WHERE psq.session_id = p_session_id
  LOOP
    v_total_q := v_total_q + 1;
    v_max_marks := v_max_marks + v_rec.marks;
    v_is_correct := FALSE;
    v_marks := 0;
    v_neg_marks := COALESCE(v_rec.negative_marks, 0);

    IF v_rec.is_answered THEN
      v_attempted := v_attempted + 1;

      -- ISSUE-5: Missing answer key can never evaluate as correct
      IF v_rec.key_present IS NULL THEN
        v_is_correct := FALSE;
        v_marks := CASE WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;

      ELSIF v_rec.question_type = 'numerical' THEN
        v_submitted_num := NULL;
        v_expected_num := NULL;
        v_tolerance := v_rec.numerical_tolerance;
        v_raw_sub := TRIM(COALESCE(v_rec.submitted_answer ->> 'value', ''));
        v_raw_exp := TRIM(COALESCE(v_rec.structured_answer ->> 'value', ''));
        v_raw_tol := TRIM(COALESCE(v_rec.structured_answer ->> 'tolerance', ''));

        -- ISSUE-6: Strict numeric regex + magnitude bound before casting
        IF v_raw_sub ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' THEN
          BEGIN
            v_submitted_num := v_raw_sub::NUMERIC;
            IF ABS(v_submitted_num) > 1000000000000000 THEN
              v_submitted_num := NULL;
            END IF;
          EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            v_submitted_num := NULL;
          END;
        END IF;

        IF v_raw_exp ~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' THEN
          BEGIN
            v_expected_num := v_raw_exp::NUMERIC;
          EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            v_expected_num := NULL;
          END;
        END IF;

        IF v_raw_tol ~ '^([0-9]+(\.[0-9]+)?|\.[0-9]+)$' THEN
          BEGIN
            v_tolerance := GREATEST(v_tolerance, v_raw_tol::NUMERIC);
          EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            v_tolerance := v_rec.numerical_tolerance;
          END;
        END IF;

        IF v_submitted_num IS NOT NULL AND v_expected_num IS NOT NULL THEN
          v_is_correct := ABS(v_submitted_num - v_expected_num) <= v_tolerance;
        END IF;
        v_marks := CASE
          WHEN v_is_correct THEN v_rec.marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;

      ELSIF v_rec.question_type = 'match_following' THEN
        -- ISSUE-4 & ISSUE-5: Case-insensitive normalized pair comparison + non-empty guard
        SELECT COUNT(*) INTO v_exp_pairs_count
        FROM jsonb_each_text(COALESCE(v_rec.structured_answer -> 'pairs', '{}'::jsonb));

        SELECT COUNT(*) INTO v_sub_pairs_count
        FROM jsonb_each_text(COALESCE(v_rec.submitted_answer -> 'pairs', '{}'::jsonb));

        SELECT COUNT(*) INTO v_matched_pairs_count
        FROM jsonb_each_text(COALESCE(v_rec.structured_answer -> 'pairs', '{}'::jsonb)) e
        JOIN jsonb_each_text(COALESCE(v_rec.submitted_answer -> 'pairs', '{}'::jsonb)) s
          ON UPPER(TRIM(s.key)) = UPPER(TRIM(e.key))
         AND UPPER(TRIM(s.value)) = UPPER(TRIM(e.value));

        v_is_correct := v_exp_pairs_count > 0
          AND v_exp_pairs_count = v_sub_pairs_count
          AND v_matched_pairs_count = v_exp_pairs_count;
        v_marks := CASE
          WHEN v_is_correct THEN v_rec.marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;

      ELSIF v_rec.question_type = 'sequence_ordering' THEN
        -- ISSUE-4 & ISSUE-5: Fallback to correct_option_labels + ordered case-normalized equality
        SELECT ARRAY(
          SELECT NULLIF(UPPER(TRIM(elem.val)), '')
          FROM jsonb_array_elements_text(
            CASE
              WHEN jsonb_typeof(v_rec.structured_answer -> 'sequence') = 'array'
                AND jsonb_array_length(v_rec.structured_answer -> 'sequence') > 0
              THEN v_rec.structured_answer -> 'sequence'
              ELSE to_jsonb(COALESCE(v_rec.correct_option_labels, ARRAY[]::TEXT[]))
            END
          ) WITH ORDINALITY AS elem(val, ord)
          WHERE NULLIF(UPPER(TRIM(elem.val)), '') IS NOT NULL
          ORDER BY elem.ord
        ) INTO v_expected_seq;

        SELECT ARRAY(
          SELECT NULLIF(UPPER(TRIM(elem.val)), '')
          FROM jsonb_array_elements_text(
            CASE
              WHEN jsonb_typeof(v_rec.submitted_answer -> 'sequence') = 'array'
              THEN v_rec.submitted_answer -> 'sequence'
              ELSE '[]'::jsonb
            END
          ) WITH ORDINALITY AS elem(val, ord)
          WHERE NULLIF(UPPER(TRIM(elem.val)), '') IS NOT NULL
          ORDER BY elem.ord
        ) INTO v_submitted_seq;

        v_is_correct := COALESCE(array_length(v_expected_seq, 1), 0) > 0
          AND COALESCE(v_submitted_seq, ARRAY[]::TEXT[]) = COALESCE(v_expected_seq, ARRAY[]::TEXT[]);
        v_marks := CASE
          WHEN v_is_correct THEN v_rec.marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;

      ELSIF v_rec.question_type = 'multiple_correct' AND v_rec.evaluation_mode = 'partial_credit' THEN
        SELECT ARRAY(
          SELECT DISTINCT val
          FROM (
            SELECT NULLIF(UPPER(TRIM(x)), '') AS val
            FROM jsonb_array_elements_text(
              CASE
                WHEN jsonb_typeof(v_rec.submitted_answer -> 'selected_labels') = 'array'
                THEN v_rec.submitted_answer -> 'selected_labels'
                ELSE '[]'::jsonb
              END
            ) x
          ) s
          WHERE val IS NOT NULL
          ORDER BY 1
        ) INTO v_submitted_labels;

        SELECT ARRAY(
          SELECT DISTINCT val
          FROM (
            SELECT NULLIF(UPPER(TRIM(x)), '') AS val
            FROM unnest(COALESCE(v_rec.correct_option_labels, ARRAY[]::TEXT[])) x
          ) e
          WHERE val IS NOT NULL
          ORDER BY 1
        ) INTO v_expected_labels;

        IF COALESCE(array_length(v_expected_labels, 1), 0) = 0 THEN
          v_is_correct := FALSE;
          v_marks := 0;
        ELSE
          SELECT COUNT(*) INTO v_correct_selected
          FROM unnest(COALESCE(v_submitted_labels, ARRAY[]::TEXT[])) s
          WHERE s = ANY(v_expected_labels);

          SELECT COUNT(*) INTO v_wrong_selected
          FROM unnest(COALESCE(v_submitted_labels, ARRAY[]::TEXT[])) s
          WHERE NOT (s = ANY(v_expected_labels));

          IF v_wrong_selected > 0 THEN
            v_is_correct := FALSE;
            v_marks := CASE WHEN v_neg_marks > 0 THEN -1 * v_neg_marks ELSE 0 END;
          ELSIF v_correct_selected = array_length(v_expected_labels, 1) THEN
            v_is_correct := TRUE;
            v_marks := v_rec.marks;
          ELSIF v_correct_selected > 0 THEN
            v_is_correct := FALSE;
            v_marks := ROUND((v_rec.marks * v_correct_selected::NUMERIC) / array_length(v_expected_labels, 1), 2);
          END IF;
        END IF;

      ELSE
        SELECT ARRAY(
          SELECT DISTINCT val
          FROM (
            SELECT NULLIF(UPPER(TRIM(x)), '') AS val
            FROM jsonb_array_elements_text(
              CASE
                WHEN jsonb_typeof(v_rec.submitted_answer -> 'selected_labels') = 'array'
                THEN v_rec.submitted_answer -> 'selected_labels'
                ELSE '[]'::jsonb
              END
            ) x
          ) s
          WHERE val IS NOT NULL
          ORDER BY 1
        ) INTO v_submitted_labels;

        SELECT ARRAY(
          SELECT DISTINCT val
          FROM (
            SELECT NULLIF(UPPER(TRIM(x)), '') AS val
            FROM unnest(COALESCE(v_rec.correct_option_labels, ARRAY[]::TEXT[])) x
          ) e
          WHERE val IS NOT NULL
          ORDER BY 1
        ) INTO v_expected_labels;

        -- ISSUE-5: Guard against empty expected array evaluating TRUE
        v_is_correct := COALESCE(array_length(v_expected_labels, 1), 0) > 0
          AND COALESCE(v_submitted_labels, ARRAY[]::TEXT[]) = v_expected_labels;
        v_marks := CASE
          WHEN v_is_correct THEN v_rec.marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;
      END IF;

      IF v_is_correct THEN
        v_correct := v_correct + 1;
      ELSE
        v_incorrect := v_incorrect + 1;
      END IF;

      v_marks_obtained := v_marks_obtained + v_marks;

      IF v_rec.answer_id IS NOT NULL THEN
        UPDATE public.practice_session_answers
        SET is_correct = v_is_correct, marks_awarded = v_marks
        WHERE id = v_rec.answer_id;
      END IF;
    END IF;
  END LOOP;

  IF v_attempted > 0 THEN
    v_accuracy := ROUND((v_correct::NUMERIC / v_attempted) * 100, 2);
  END IF;

  -- Server-bounded elapsed seconds calculation (never exceeds time_limit_seconds if timed)
  v_server_elapsed := GREATEST(v_session.elapsed_seconds, LEAST(86400, GREATEST(0, COALESCE(p_elapsed_seconds, 0))));
  IF v_session.is_timed AND v_session.time_limit_seconds IS NOT NULL THEN
    v_server_elapsed := LEAST(v_session.time_limit_seconds, v_server_elapsed);
  END IF;

  UPDATE public.practice_sessions
  SET status = 'submitted',
      submitted_at = v_now,
      paused_at = NULL,
      elapsed_seconds = v_server_elapsed,
      total_questions = v_total_q,
      attempted_count = v_attempted,
      correct_count = v_correct,
      incorrect_count = v_incorrect,
      unattempted_count = GREATEST(0, v_total_q - v_attempted),
      marks_obtained = v_marks_obtained,
      max_marks = v_max_marks,
      accuracy_pct = v_accuracy
  WHERE id = p_session_id;

  RETURN jsonb_build_object(
    'session_id', p_session_id,
    'already_submitted', FALSE,
    'total_questions', v_total_q,
    'attempted_count', v_attempted,
    'correct_count', v_correct,
    'incorrect_count', v_incorrect,
    'unattempted_count', GREATEST(0, v_total_q - v_attempted),
    'marks_obtained', v_marks_obtained,
    'max_marks', v_max_marks,
    'accuracy_pct', v_accuracy
  );
END;
$$;

-- =========================================================================
-- 7. ISSUE-15: Atomic Transactional Bulk Question Import RPC
-- =========================================================================

CREATE OR REPLACE FUNCTION public.bulk_import_bank_questions(
  p_target_paper_id UUID,
  p_format TEXT,
  p_source_type TEXT,
  p_total_rows INTEGER,
  p_valid_rows JSONB DEFAULT '[]'::jsonb,
  p_duplicate_count INTEGER DEFAULT 0,
  p_invalid_count INTEGER DEFAULT 0,
  p_error_rows JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_job_id UUID;
  v_item JSONB;
  v_opt JSONB;
  v_q_id UUID;
  v_imported INTEGER := 0;
  v_opt_idx INTEGER;
  v_safe_status public.content_status := 'draft';
  v_status_text TEXT;
  v_labels TEXT[];
  v_err JSONB;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required for bulk import';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_valid_rows, '[]'::jsonb))
  LOOP
    -- Guard AI draft safety
    v_safe_status := 'draft';
    INSERT INTO public.questions (
      exam_cycle_id,
      paper_id,
      unit_id,
      topic_id,
      source_type,
      question_type,
      stem,
      secondary_stem,
      difficulty_level,
      marks,
      negative_marks,
      evaluation_mode,
      numerical_tolerance,
      language,
      explanation,
      source_reference,
      verification_status,
      status,
      created_by
    )
    VALUES (
      NULLIF(v_item ->> 'exam_cycle_id', '')::UUID,
      p_target_paper_id,
      NULLIF(v_item ->> 'unit_id', '')::UUID,
      NULLIF(v_item ->> 'topic_id', '')::UUID,
      p_source_type,
      v_item ->> 'question_type',
      v_item ->> 'stem',
      NULLIF(v_item ->> 'secondary_stem', ''),
      COALESCE(NULLIF(v_item ->> 'difficulty_level', ''), 'moderate'),
      COALESCE((v_item ->> 'marks')::NUMERIC, 2),
      COALESCE((v_item ->> 'negative_marks')::NUMERIC, 0),
      COALESCE(NULLIF(v_item ->> 'evaluation_mode', ''), 'all_or_nothing'),
      COALESCE((v_item -> 'structured_answer' ->> 'tolerance')::NUMERIC, 0),
      COALESCE(NULLIF(v_item ->> 'language', ''), 'English'),
      NULL,
      NULLIF(v_item ->> 'source_reference', ''),
      COALESCE(NULLIF(v_item ->> 'verification_status', ''), 'under_review')::public.verification_status,
      v_safe_status,
      v_actor_id
    )
    RETURNING id INTO v_q_id;

    v_opt_idx := 0;
    FOR v_opt IN SELECT * FROM jsonb_array_elements(COALESCE(v_item -> 'options', '[]'::jsonb))
    LOOP
      v_opt_idx := v_opt_idx + 1;
      INSERT INTO public.question_options (
        question_id, option_label, option_text, match_pair_key, is_correct, sort_order
      )
      VALUES (
        v_q_id,
        UPPER(TRIM(v_opt ->> 'option_label')),
        TRIM(v_opt ->> 'option_text'),
        NULLIF(TRIM(v_opt ->> 'match_pair_key'), ''),
        FALSE,
        v_opt_idx
      );
    END LOOP;

    SELECT ARRAY(
      SELECT DISTINCT UPPER(TRIM(x))
      FROM jsonb_array_elements_text(COALESCE(v_item -> 'correct_option_labels', '[]'::jsonb)) x
      WHERE TRIM(x) <> ''
      ORDER BY 1
    ) INTO v_labels;

    INSERT INTO public.question_answer_keys (
      question_id, correct_option_labels, structured_answer, explanation, verified_answer_key
    )
    VALUES (
      v_q_id,
      COALESCE(v_labels, ARRAY[]::TEXT[]),
      COALESCE(v_item -> 'structured_answer', '{}'::jsonb),
      NULLIF(v_item ->> 'explanation', ''),
      NULLIF(v_item ->> 'verified_answer_key', '')
    );

    v_imported := v_imported + 1;
  END LOOP;

  v_status_text := CASE
    WHEN COALESCE(p_invalid_count, 0) = 0 AND COALESCE(p_duplicate_count, 0) = 0 THEN 'completed'
    WHEN v_imported > 0 THEN 'partial'
    ELSE 'failed'
  END;

  INSERT INTO public.question_import_jobs (
    actor_id, format, target_paper_id, total_rows, valid_rows,
    duplicate_rows, invalid_rows, imported_count, status
  )
  VALUES (
    v_actor_id, p_format, p_target_paper_id, COALESCE(p_total_rows, 0), v_imported,
    COALESCE(p_duplicate_count, 0), COALESCE(p_invalid_count, 0), v_imported, v_status_text
  )
  RETURNING id INTO v_job_id;

  FOR v_err IN SELECT * FROM jsonb_array_elements(COALESCE(p_error_rows, '[]'::jsonb))
  LOOP
    INSERT INTO public.question_import_errors (job_id, row_number, row_summary, error_reason)
    VALUES (
      v_job_id,
      COALESCE((v_err ->> 'row_number')::INTEGER, 0),
      COALESCE(v_err ->> 'row_summary', ''),
      COALESCE(v_err ->> 'error_reason', 'Invalid row')
    );
  END LOOP;

  RETURN jsonb_build_object(
    'job_id', v_job_id,
    'imported_count', v_imported,
    'invalid_count', COALESCE(p_invalid_count, 0),
    'duplicate_count', COALESCE(p_duplicate_count, 0),
    'status', v_status_text
  );
END;
$$;

-- =========================================================================
-- 8. ISSUE-2: Explicit Function Execute Least-Privilege Restrictions
-- =========================================================================

REVOKE ALL ON FUNCTION public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_practice_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_practice_session(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_practice_session(UUID, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_practice_session_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_practice_session_review(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.pause_practice_session(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pause_practice_session(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.resume_practice_session(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resume_practice_session(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.bulk_import_bank_questions(UUID, TEXT, TEXT, INTEGER, JSONB, INTEGER, INTEGER, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_import_bank_questions(UUID, TEXT, TEXT, INTEGER, JSONB, INTEGER, INTEGER, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_pyq_attempt(UUID, JSONB, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_pyq_attempt(UUID, JSONB, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_pyq_solution(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pyq_solution(UUID) TO authenticated;
