-- NETPrep Migration 0018: Phase 6 Audit Remediation (Historical Archive Read, Malformed JSONB Guards & Section Lock Hardening)

-- =========================================================================
-- 1. P6-AUD-01: Preserve Historical Scorecard/Review Access When Mocks Are Archived
-- =========================================================================

DROP POLICY IF EXISTS "mock_tests_published_read" ON public.mock_tests;
CREATE POLICY "mock_tests_published_read"
  ON public.mock_tests FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR status = 'published'
    OR EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.mock_test_id = public.mock_tests.id AND ta.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "mock_test_sections_read" ON public.mock_test_sections;
CREATE POLICY "mock_test_sections_read"
  ON public.mock_test_sections FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.mock_test_id = public.mock_test_sections.mock_test_id
        AND ta.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.mock_tests mt
      WHERE mt.id = public.mock_test_sections.mock_test_id
        AND mt.status = 'published'
        AND (mt.schedule_mode = 'practice' OR mt.available_from <= timezone('utc', now()))
    )
  );

DROP POLICY IF EXISTS "mock_test_questions_read" ON public.mock_test_questions;
CREATE POLICY "mock_test_questions_read"
  ON public.mock_test_questions FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.mock_test_id = public.mock_test_questions.mock_test_id
        AND ta.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.mock_tests mt
      WHERE mt.id = public.mock_test_questions.mock_test_id
        AND mt.status = 'published'
        AND (mt.schedule_mode = 'practice' OR mt.available_from <= timezone('utc', now()))
    )
  );

-- Allow admins to inspect test_attempts aggregate status while keeping individual test_answers strictly student-only
DROP POLICY IF EXISTS "test_attempts_own_select" ON public.test_attempts;
CREATE POLICY "test_attempts_own_select"
  ON public.test_attempts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- =========================================================================
-- 2. P6-AUD-02 & P6-AUD-03: Harden save_mock_answer Payload & Server Section Derivation
-- =========================================================================

CREATE OR REPLACE FUNCTION public.save_mock_answer(
  p_attempt_id UUID,
  p_question_id UUID,
  p_submitted_answer JSONB DEFAULT '{}'::jsonb,
  p_is_visited BOOLEAN DEFAULT TRUE,
  p_is_answered BOOLEAN DEFAULT FALSE,
  p_is_marked_for_review BOOLEAN DEFAULT FALSE,
  p_response_time_seconds INTEGER DEFAULT 0,
  p_current_section_id UUID DEFAULT NULL,
  p_current_question_index INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_mock public.mock_tests%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_q_section_id UUID;
  v_cur_sec_order INTEGER;
  v_tgt_sec_order INTEGER;
  v_safe_payload JSONB := COALESCE(p_submitted_answer, '{}'::jsonb);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF jsonb_typeof(v_safe_payload) <> 'object' THEN
    RAISE EXCEPTION 'Invalid answer payload format: JSON object required';
  END IF;

  SELECT * INTO v_attempt
  FROM public.test_attempts
  WHERE id = p_attempt_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mock test attempt not found or access denied';
  END IF;

  IF v_attempt.status <> 'in_progress' THEN
    RAISE EXCEPTION 'Cannot save answers after attempt status became %', v_attempt.status;
  END IF;

  IF v_attempt.expires_at IS NOT NULL AND v_now > v_attempt.expires_at THEN
    PERFORM public.submit_mock_attempt(p_attempt_id, TRUE);
    RAISE EXCEPTION 'Mock examination timer has expired and attempt was auto-submitted';
  END IF;

  SELECT * INTO v_mock
  FROM public.mock_tests
  WHERE id = v_attempt.mock_test_id;

  SELECT section_id INTO v_q_section_id
  FROM public.mock_test_questions
  WHERE mock_test_id = v_attempt.mock_test_id AND question_id = p_question_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question does not belong to this mock examination';
  END IF;

  IF NOT v_mock.allow_section_switching AND v_attempt.current_section_id IS NOT NULL AND v_q_section_id IS NOT NULL THEN
    SELECT sort_order INTO v_cur_sec_order FROM public.mock_test_sections WHERE id = v_attempt.current_section_id;
    SELECT sort_order INTO v_tgt_sec_order FROM public.mock_test_sections WHERE id = v_q_section_id;
    IF v_cur_sec_order IS NOT NULL AND v_tgt_sec_order IS NOT NULL AND v_tgt_sec_order < v_cur_sec_order THEN
      RAISE EXCEPTION 'Backward section switching is restricted for this mock examination';
    END IF;
  END IF;

  INSERT INTO public.test_answers (
    attempt_id, question_id, section_id, submitted_answer,
    is_visited, is_answered, is_marked_for_review, response_time_seconds, answered_at
  )
  VALUES (
    p_attempt_id,
    p_question_id,
    v_q_section_id,
    v_safe_payload,
    COALESCE(p_is_visited, TRUE),
    COALESCE(p_is_answered, FALSE),
    COALESCE(p_is_marked_for_review, FALSE),
    LEAST(86400, GREATEST(0, COALESCE(p_response_time_seconds, 0))),
    CASE WHEN COALESCE(p_is_answered, FALSE) THEN v_now ELSE NULL END
  )
  ON CONFLICT (attempt_id, question_id) DO UPDATE
    SET submitted_answer = EXCLUDED.submitted_answer,
        is_visited = public.test_answers.is_visited OR EXCLUDED.is_visited,
        is_answered = EXCLUDED.is_answered,
        is_marked_for_review = EXCLUDED.is_marked_for_review,
        response_time_seconds = public.test_answers.response_time_seconds + EXCLUDED.response_time_seconds,
        answered_at = CASE WHEN EXCLUDED.is_answered THEN v_now ELSE NULL END;

  -- Server-authoritative section tracking derived from v_q_section_id rather than trusting p_current_section_id
  UPDATE public.test_attempts
  SET current_section_id = COALESCE(v_q_section_id, current_section_id),
      current_question_index = COALESCE(GREATEST(0, p_current_question_index), current_question_index),
      time_spent_seconds = LEAST(v_mock.duration_minutes * 60, GREATEST(0, EXTRACT(EPOCH FROM (v_now - started_at))::INTEGER))
  WHERE id = p_attempt_id;

  RETURN jsonb_build_object('saved', TRUE, 'saved_at', v_now);
END;
$$;

-- =========================================================================
-- 3. P6-AUD-02: Guard match_following Against Malformed Non-Object JSONB & Duplicate Keys
-- =========================================================================

CREATE OR REPLACE FUNCTION public.submit_mock_attempt(
  p_attempt_id UUID,
  p_auto_submit BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_mock public.mock_tests%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_rec RECORD;
  v_is_correct BOOLEAN;
  v_pos_marks NUMERIC(6,2);
  v_neg_marks NUMERIC(6,2);
  v_marks NUMERIC(6,2);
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
  v_total_score NUMERIC(7,2) := 0;
  v_max_marks NUMERIC(7,2) := 0;
  v_accuracy NUMERIC(5,2) := 0;
  v_percentage NUMERIC(5,2) := 0;
  v_time_spent INTEGER := 0;
  v_final_status TEXT;
  v_section_breakdown JSONB := '[]'::jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_attempt
  FROM public.test_attempts
  WHERE id = p_attempt_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mock test attempt not found or access denied';
  END IF;

  IF v_attempt.status IN ('submitted', 'auto_submitted') THEN
    RETURN jsonb_build_object(
      'attempt_id', v_attempt.id,
      'already_submitted', TRUE,
      'status', v_attempt.status,
      'attempted_count', v_attempt.attempted_count,
      'correct_count', v_attempt.correct_count,
      'incorrect_count', v_attempt.incorrect_count,
      'unattempted_count', v_attempt.unattempted_count,
      'total_score', v_attempt.total_score,
      'max_marks', v_attempt.max_marks,
      'accuracy_pct', v_attempt.accuracy_pct,
      'percentage_pct', v_attempt.percentage_pct,
      'time_spent_seconds', v_attempt.time_spent_seconds,
      'section_breakdown', v_attempt.section_breakdown
    );
  END IF;

  SELECT * INTO v_mock FROM public.mock_tests WHERE id = v_attempt.mock_test_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mock test configuration missing';
  END IF;

  FOR v_rec IN
    SELECT
      mtq.question_id,
      mtq.section_id,
      mtq.marks_override,
      mtq.negative_marks_override,
      mts.positive_mark AS sec_positive_mark,
      mts.negative_mark AS sec_negative_mark,
      q.question_type,
      q.marks AS q_marks,
      COALESCE(q.negative_marks, 0) AS q_negative_marks,
      q.evaluation_mode,
      COALESCE(q.numerical_tolerance, 0) AS numerical_tolerance,
      k.question_id AS key_present,
      k.correct_option_labels,
      k.structured_answer,
      ta.id AS answer_id,
      COALESCE(ta.is_answered, FALSE) AS is_answered,
      CASE
        WHEN jsonb_typeof(ta.submitted_answer) = 'object' THEN ta.submitted_answer
        ELSE '{}'::jsonb
      END AS submitted_answer
    FROM public.mock_test_questions mtq
    JOIN public.questions q ON q.id = mtq.question_id
    LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
    LEFT JOIN public.question_answer_keys k ON k.question_id = q.id
    LEFT JOIN public.test_answers ta
      ON ta.attempt_id = p_attempt_id AND ta.question_id = mtq.question_id
    WHERE mtq.mock_test_id = v_attempt.mock_test_id
  LOOP
    v_total_q := v_total_q + 1;
    v_pos_marks := COALESCE(
      v_rec.marks_override,
      v_rec.sec_positive_mark,
      CASE WHEN v_mock.use_question_level_marking THEN v_rec.q_marks ELSE NULL END,
      v_mock.positive_mark,
      v_rec.q_marks,
      2.00
    );
    v_neg_marks := CASE
      WHEN v_rec.negative_marks_override IS NOT NULL THEN v_rec.negative_marks_override
      WHEN v_rec.sec_negative_mark IS NOT NULL THEN v_rec.sec_negative_mark
      WHEN v_mock.use_question_level_marking THEN COALESCE(v_rec.q_negative_marks, 0)
      WHEN v_mock.negative_marking_enabled THEN COALESCE(v_mock.negative_mark, 0)
      ELSE 0
    END;

    v_max_marks := v_max_marks + v_pos_marks;
    v_is_correct := FALSE;
    v_marks := 0;

    IF v_rec.is_answered THEN
      v_attempted := v_attempted + 1;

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
          WHEN v_is_correct THEN v_pos_marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;

      ELSIF v_rec.question_type = 'match_following' THEN
        WITH exp_pairs AS (
          SELECT DISTINCT ON (UPPER(TRIM(key))) UPPER(TRIM(key)) AS k, UPPER(TRIM(value)) AS v
          FROM jsonb_each_text(
            CASE
              WHEN jsonb_typeof(v_rec.structured_answer -> 'pairs') = 'object'
              THEN v_rec.structured_answer -> 'pairs'
              ELSE '{}'::jsonb
            END
          )
          WHERE NULLIF(UPPER(TRIM(key)), '') IS NOT NULL
        ),
        sub_pairs AS (
          SELECT DISTINCT ON (UPPER(TRIM(key))) UPPER(TRIM(key)) AS k, UPPER(TRIM(value)) AS v
          FROM jsonb_each_text(
            CASE
              WHEN jsonb_typeof(v_rec.submitted_answer -> 'pairs') = 'object'
              THEN v_rec.submitted_answer -> 'pairs'
              ELSE '{}'::jsonb
            END
          )
          WHERE NULLIF(UPPER(TRIM(key)), '') IS NOT NULL
            AND NULLIF(UPPER(TRIM(value)), '') IS NOT NULL
        )
        SELECT
          (SELECT COUNT(*) FROM exp_pairs),
          (SELECT COUNT(*) FROM sub_pairs),
          (SELECT COUNT(*) FROM exp_pairs e JOIN sub_pairs s ON s.k = e.k AND s.v = e.v)
        INTO v_exp_pairs_count, v_sub_pairs_count, v_matched_pairs_count;

        v_is_correct := v_exp_pairs_count > 0
          AND v_exp_pairs_count = v_sub_pairs_count
          AND v_matched_pairs_count = v_exp_pairs_count;
        v_marks := CASE
          WHEN v_is_correct THEN v_pos_marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;

      ELSIF v_rec.question_type = 'sequence_ordering' THEN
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
          WHEN v_is_correct THEN v_pos_marks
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
            v_marks := v_pos_marks;
          ELSIF v_correct_selected > 0 THEN
            v_is_correct := FALSE;
            v_marks := ROUND((v_pos_marks * v_correct_selected::NUMERIC) / array_length(v_expected_labels, 1), 2);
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

        v_is_correct := COALESCE(array_length(v_expected_labels, 1), 0) > 0
          AND COALESCE(v_submitted_labels, ARRAY[]::TEXT[]) = v_expected_labels;
        v_marks := CASE
          WHEN v_is_correct THEN v_pos_marks
          WHEN v_neg_marks > 0 THEN -1 * v_neg_marks
          ELSE 0
        END;
      END IF;

      IF v_is_correct THEN
        v_correct := v_correct + 1;
      ELSE
        v_incorrect := v_incorrect + 1;
      END IF;

      v_total_score := v_total_score + v_marks;

      IF v_rec.answer_id IS NOT NULL THEN
        UPDATE public.test_answers
        SET is_correct = v_is_correct, marks_awarded = v_marks
        WHERE id = v_rec.answer_id;
      END IF;
    END IF;
  END LOOP;

  SELECT COALESCE(jsonb_agg(row_to_json(sec_stats) ORDER BY sec_stats.sec_order), '[]'::jsonb)
  INTO v_section_breakdown
  FROM (
    SELECT
      mtq.section_id,
      COALESCE(mts.title, mtq.section_label, 'General Section') AS title,
      mts.paper_number,
      COALESCE(mts.sort_order, 1) AS sec_order,
      COUNT(*) AS total_questions,
      COUNT(*) FILTER (WHERE COALESCE(ta.is_answered, FALSE) = TRUE) AS attempted,
      COUNT(*) FILTER (WHERE ta.is_correct = TRUE) AS correct,
      COUNT(*) FILTER (WHERE COALESCE(ta.is_answered, FALSE) = TRUE AND ta.is_correct = FALSE) AS incorrect,
      COUNT(*) FILTER (WHERE COALESCE(ta.is_answered, FALSE) = FALSE) AS unattempted,
      COALESCE(SUM(COALESCE(ta.marks_awarded, 0)), 0) AS marks_obtained,
      COALESCE(SUM(COALESCE(
        mtq.marks_override,
        mts.positive_mark,
        CASE WHEN v_mock.use_question_level_marking THEN q.marks ELSE NULL END,
        v_mock.positive_mark,
        q.marks,
        2.00
      )), 0) AS max_marks,
      COALESCE(SUM(COALESCE(ta.response_time_seconds, 0)), 0) AS time_spent_seconds
    FROM public.mock_test_questions mtq
    JOIN public.questions q ON q.id = mtq.question_id
    LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
    LEFT JOIN public.test_answers ta
      ON ta.attempt_id = p_attempt_id AND ta.question_id = mtq.question_id
    WHERE mtq.mock_test_id = v_attempt.mock_test_id
    GROUP BY mtq.section_id, COALESCE(mts.title, mtq.section_label, 'General Section'), mts.paper_number, COALESCE(mts.sort_order, 1)
  ) sec_stats;

  IF v_attempted > 0 THEN
    v_accuracy := ROUND((v_correct::NUMERIC / v_attempted) * 100, 2);
  END IF;

  IF v_max_marks > 0 THEN
    v_percentage := LEAST(100, GREATEST(0, ROUND((v_total_score / v_max_marks) * 100, 2)));
  END IF;

  v_time_spent := LEAST(
    v_mock.duration_minutes * 60,
    GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_attempt.started_at))::INTEGER)
  );

  v_final_status := CASE
    WHEN p_auto_submit OR (v_attempt.expires_at IS NOT NULL AND v_now >= v_attempt.expires_at)
    THEN 'auto_submitted'
    ELSE 'submitted'
  END;

  UPDATE public.test_attempts
  SET status = v_final_status,
      submitted_at = v_now,
      total_score = v_total_score,
      max_marks = v_max_marks,
      attempted_count = v_attempted,
      correct_count = v_correct,
      incorrect_count = v_incorrect,
      unattempted_count = GREATEST(0, v_total_q - v_attempted),
      accuracy_pct = v_accuracy,
      percentage_pct = v_percentage,
      time_spent_seconds = v_time_spent,
      section_breakdown = v_section_breakdown
  WHERE id = p_attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', p_attempt_id,
    'already_submitted', FALSE,
    'status', v_final_status,
    'total_questions', v_total_q,
    'attempted_count', v_attempted,
    'correct_count', v_correct,
    'incorrect_count', v_incorrect,
    'unattempted_count', GREATEST(0, v_total_q - v_attempted),
    'total_score', v_total_score,
    'max_marks', v_max_marks,
    'accuracy_pct', v_accuracy,
    'percentage_pct', v_percentage,
    'time_spent_seconds', v_time_spent,
    'section_breakdown', v_section_breakdown
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_mock_attempt(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_mock_attempt(UUID, BOOLEAN) TO authenticated;
