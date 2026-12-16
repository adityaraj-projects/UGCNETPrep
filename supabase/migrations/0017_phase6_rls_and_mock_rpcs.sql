-- NETPrep Migration 0017: Phase 6 Mock RLS Hardening & Server-Authoritative CBT Engine RPCs

-- =========================================================================
-- 1. RLS & Privilege Hardening (Eliminates Phase 2 FOR ALL Holes)
-- =========================================================================

ALTER TABLE public.mock_test_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mock_tests_published_read" ON public.mock_tests;
CREATE POLICY "mock_tests_published_read"
  ON public.mock_tests FOR SELECT
  TO authenticated
  USING (public.is_admin() OR status = 'published');

DROP POLICY IF EXISTS "mock_test_sections_read" ON public.mock_test_sections;
CREATE POLICY "mock_test_sections_read"
  ON public.mock_test_sections FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mock_tests mt
      WHERE mt.id = mock_test_id
        AND mt.status = 'published'
        AND (mt.schedule_mode = 'practice' OR mt.available_from <= timezone('utc', now()))
    )
  );

DROP POLICY IF EXISTS "mock_test_sections_admin_write" ON public.mock_test_sections;
CREATE POLICY "mock_test_sections_admin_write"
  ON public.mock_test_sections FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "mock_test_questions_read" ON public.mock_test_questions;
CREATE POLICY "mock_test_questions_read"
  ON public.mock_test_questions FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mock_tests mt
      WHERE mt.id = mock_test_id
        AND mt.status = 'published'
        AND (mt.schedule_mode = 'practice' OR mt.available_from <= timezone('utc', now()))
    )
  );

REVOKE ALL ON public.mock_tests, public.mock_test_sections, public.mock_test_questions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mock_tests, public.mock_test_sections, public.mock_test_questions TO authenticated;

-- Strict Student-Only SELECT on Attempts & Answers; Direct Mutations Revoked
DROP POLICY IF EXISTS "test_attempts_own_manage" ON public.test_attempts;
CREATE POLICY "test_attempts_own_select"
  ON public.test_attempts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "test_answers_own_manage" ON public.test_answers;
CREATE POLICY "test_answers_own_select"
  ON public.test_answers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.id = attempt_id AND ta.user_id = auth.uid()
    )
  );

REVOKE ALL ON public.test_attempts, public.test_answers FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE ON public.test_attempts, public.test_answers FROM authenticated;
GRANT SELECT ON public.test_attempts, public.test_answers TO authenticated;

-- =========================================================================
-- 2. Server-Authoritative Grading RPC: submit_mock_attempt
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

  -- Idempotent duplicate submission protection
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

  SELECT * INTO v_mock
  FROM public.mock_tests
  WHERE id = v_attempt.mock_test_id;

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
      COALESCE(ta.submitted_answer, '{}'::jsonb) AS submitted_answer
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

  -- Compute per-section aggregate snapshot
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

-- =========================================================================
-- 3. Server-Authoritative Start / Resume RPC: start_mock_attempt
-- =========================================================================

CREATE OR REPLACE FUNCTION public.start_mock_attempt(p_mock_test_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_mock public.mock_tests%ROWTYPE;
  v_active public.test_attempts%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_expires TIMESTAMPTZ;
  v_prev_count INTEGER := 0;
  v_q_count INTEGER := 0;
  v_max_marks NUMERIC(7,2) := 0;
  v_first_sec_id UUID;
  v_snapshot JSONB;
  v_attempt public.test_attempts%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_mock
  FROM public.mock_tests
  WHERE id = p_mock_test_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mock test not found';
  END IF;

  IF v_mock.status <> 'published' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Mock test is not published';
  END IF;

  -- Check if an active attempt already exists
  SELECT * INTO v_active
  FROM public.test_attempts
  WHERE user_id = v_user_id AND mock_test_id = p_mock_test_id AND status = 'in_progress'
  FOR UPDATE;

  IF FOUND THEN
    IF v_active.expires_at IS NOT NULL AND v_now >= v_active.expires_at THEN
      PERFORM public.submit_mock_attempt(v_active.id, TRUE);
    ELSE
      RETURN jsonb_build_object(
        'attempt', row_to_json(v_active),
        'resumed', TRUE
      );
    END IF;
  END IF;

  -- Enforce scheduled exam availability window
  IF v_mock.schedule_mode = 'scheduled' THEN
    IF v_mock.available_from IS NOT NULL AND v_now < v_mock.available_from THEN
      RAISE EXCEPTION 'Scheduled mock test opens at % UTC', v_mock.available_from;
    END IF;
    IF v_mock.available_until IS NOT NULL AND v_now >= v_mock.available_until THEN
      RAISE EXCEPTION 'Scheduled mock test availability window has closed';
    END IF;
  END IF;

  -- Enforce max_attempts
  SELECT COUNT(*) INTO v_prev_count
  FROM public.test_attempts
  WHERE user_id = v_user_id AND mock_test_id = p_mock_test_id;

  IF v_mock.max_attempts IS NOT NULL AND v_prev_count >= v_mock.max_attempts THEN
    RAISE EXCEPTION 'Maximum allowed attempts (%) reached for this mock test', v_mock.max_attempts;
  END IF;

  SELECT COUNT(*),
         COALESCE(SUM(COALESCE(
           mtq.marks_override,
           mts.positive_mark,
           CASE WHEN v_mock.use_question_level_marking THEN q.marks ELSE NULL END,
           v_mock.positive_mark,
           q.marks,
           2.00
         )), 0)
  INTO v_q_count, v_max_marks
  FROM public.mock_test_questions mtq
  JOIN public.questions q ON q.id = mtq.question_id
  LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
  WHERE mtq.mock_test_id = p_mock_test_id;

  IF v_q_count = 0 THEN
    RAISE EXCEPTION 'Mock test contains no questions yet';
  END IF;

  SELECT id INTO v_first_sec_id
  FROM public.mock_test_sections
  WHERE mock_test_id = p_mock_test_id
  ORDER BY sort_order ASC
  LIMIT 1;

  -- Strict scheduled late-join expiry cutoff: LEAST(started_at + duration, available_until)
  v_expires := v_now + make_interval(mins => v_mock.duration_minutes);
  IF v_mock.schedule_mode = 'scheduled' AND v_mock.available_until IS NOT NULL THEN
    v_expires := LEAST(v_expires, v_mock.available_until);
  END IF;

  v_snapshot := jsonb_build_object(
    'title', v_mock.title,
    'test_mode', v_mock.test_mode,
    'exam_pattern_id', v_mock.exam_pattern_id,
    'duration_minutes', v_mock.duration_minutes,
    'positive_mark', v_mock.positive_mark,
    'negative_mark', v_mock.negative_mark,
    'negative_marking_enabled', v_mock.negative_marking_enabled,
    'use_question_level_marking', v_mock.use_question_level_marking,
    'allow_section_switching', v_mock.allow_section_switching,
    'schedule_mode', v_mock.schedule_mode,
    'available_until', v_mock.available_until,
    'answer_release_policy', v_mock.answer_release_policy
  );

  INSERT INTO public.test_attempts (
    user_id, mock_test_id, attempt_number, started_at, expires_at,
    status, max_marks, unattempted_count, current_section_id, current_question_index, pattern_snapshot
  )
  VALUES (
    v_user_id, p_mock_test_id, v_prev_count + 1, v_now, v_expires,
    'in_progress', v_max_marks, v_q_count, v_first_sec_id, 0, v_snapshot
  )
  RETURNING * INTO v_attempt;

  -- Seed unvisited answer rows for accurate 5-state NTA palette persistence
  INSERT INTO public.test_answers (
    attempt_id, question_id, section_id, submitted_answer,
    is_visited, is_answered, is_marked_for_review
  )
  SELECT
    v_attempt.id, mtq.question_id, mtq.section_id, '{}'::jsonb,
    (ROW_NUMBER() OVER (ORDER BY COALESCE(mts.sort_order, 1), mtq.sort_order) = 1),
    FALSE,
    FALSE
  FROM public.mock_test_questions mtq
  LEFT JOIN public.mock_test_sections mts ON mts.id = mtq.section_id
  WHERE mtq.mock_test_id = p_mock_test_id
  ON CONFLICT (attempt_id, question_id) DO NOTHING;

  RETURN jsonb_build_object(
    'attempt', row_to_json(v_attempt),
    'resumed', FALSE
  );
END;
$$;

-- =========================================================================
-- 4. Server-Authoritative Autosave RPC: save_mock_answer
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
    COALESCE(p_submitted_answer, '{}'::jsonb),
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

  UPDATE public.test_attempts
  SET current_section_id = COALESCE(p_current_section_id, v_q_section_id, current_section_id),
      current_question_index = COALESCE(p_current_question_index, current_question_index),
      time_spent_seconds = LEAST(v_mock.duration_minutes * 60, GREATEST(0, EXTRACT(EPOCH FROM (v_now - started_at))::INTEGER))
  WHERE id = p_attempt_id;

  RETURN jsonb_build_object('saved', TRUE, 'saved_at', v_now);
END;
$$;

-- =========================================================================
-- 5. Answer-Release Gated Review RPC: get_mock_attempt_review
-- =========================================================================

CREATE OR REPLACE FUNCTION public.get_mock_attempt_review(p_attempt_id UUID)
RETURNS TABLE (
  question_id UUID,
  correct_option_labels TEXT[],
  structured_answer JSONB,
  explanation TEXT,
  verified_answer_key TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_mock public.mock_tests%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_attempt
  FROM public.test_attempts
  WHERE id = p_attempt_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mock test attempt not found or access denied';
  END IF;

  IF v_attempt.status NOT IN ('submitted', 'auto_submitted') THEN
    RAISE EXCEPTION 'Answer key review is locked until the mock attempt is submitted';
  END IF;

  SELECT * INTO v_mock FROM public.mock_tests WHERE id = v_attempt.mock_test_id;

  IF v_mock.answer_release_policy = 'after_window' THEN
    IF v_mock.available_until IS NOT NULL AND v_now < v_mock.available_until THEN
      RAISE EXCEPTION 'Detailed answers will be released after the scheduled test window closes at % UTC', v_mock.available_until;
    END IF;
  ELSIF v_mock.answer_release_policy = 'manual_release' THEN
    IF v_mock.answers_released_at IS NULL OR v_now < v_mock.answers_released_at THEN
      RAISE EXCEPTION 'Detailed answers have not been released by the administrator yet';
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    mtq.question_id,
    k.correct_option_labels,
    k.structured_answer,
    k.explanation,
    k.verified_answer_key
  FROM public.mock_test_questions mtq
  JOIN public.question_answer_keys k ON k.question_id = mtq.question_id
  WHERE mtq.mock_test_id = v_attempt.mock_test_id;
END;
$$;

-- =========================================================================
-- 6. Admin Clone Mock RPC (Enables Safe Iteration Without Mutating Past Attempts)
-- =========================================================================

CREATE OR REPLACE FUNCTION public.clone_mock_test(
  p_mock_test_id UUID,
  p_new_title TEXT DEFAULT NULL
)
RETURNS public.mock_tests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_src public.mock_tests%ROWTYPE;
  v_new_mock public.mock_tests%ROWTYPE;
  v_sec RECORD;
  v_new_sec_id UUID;
  v_sec_map JSONB := '{}'::jsonb;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required to clone mock tests';
  END IF;

  SELECT * INTO v_src FROM public.mock_tests WHERE id = p_mock_test_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source mock test not found';
  END IF;

  INSERT INTO public.mock_tests (
    exam_cycle_id, exam_pattern_id, paper_id, subject_id, unit_id, topic_id,
    title, description, instructions, test_mode, duration_minutes, total_marks,
    positive_mark, negative_mark, negative_marking_enabled, allow_section_switching,
    shuffle_questions, use_question_level_marking, schedule_mode, available_from, available_until,
    answer_release_policy, max_attempts, status, cloned_from_id, created_by
  )
  VALUES (
    v_src.exam_cycle_id, v_src.exam_pattern_id, v_src.paper_id, v_src.subject_id, v_src.unit_id, v_src.topic_id,
    COALESCE(NULLIF(TRIM(p_new_title), ''), v_src.title || ' (Copy)'),
    v_src.description, v_src.instructions, v_src.test_mode, v_src.duration_minutes, v_src.total_marks,
    v_src.positive_mark, v_src.negative_mark, v_src.negative_marking_enabled, v_src.allow_section_switching,
    v_src.shuffle_questions, v_src.use_question_level_marking, 'practice', NULL, NULL,
    v_src.answer_release_policy, v_src.max_attempts, 'draft', v_src.id, v_actor_id
  )
  RETURNING * INTO v_new_mock;

  FOR v_sec IN
    SELECT * FROM public.mock_test_sections WHERE mock_test_id = p_mock_test_id ORDER BY sort_order ASC
  LOOP
    INSERT INTO public.mock_test_sections (
      mock_test_id, paper_id, paper_number, title, instructions,
      sort_order, question_count, positive_mark, negative_mark
    )
    VALUES (
      v_new_mock.id, v_sec.paper_id, v_sec.paper_number, v_sec.title, v_sec.instructions,
      v_sec.sort_order, v_sec.question_count, v_sec.positive_mark, v_sec.negative_mark
    )
    RETURNING id INTO v_new_sec_id;

    v_sec_map := jsonb_set(v_sec_map, ARRAY[v_sec.id::TEXT], to_jsonb(v_new_sec_id::TEXT));
  END LOOP;

  INSERT INTO public.mock_test_questions (
    mock_test_id, question_id, section_id, section_label, sort_order, marks_override, negative_marks_override
  )
  SELECT
    v_new_mock.id,
    mtq.question_id,
    NULLIF(v_sec_map ->> mtq.section_id::TEXT, '')::UUID,
    mtq.section_label,
    mtq.sort_order,
    mtq.marks_override,
    mtq.negative_marks_override
  FROM public.mock_test_questions mtq
  WHERE mtq.mock_test_id = p_mock_test_id;

  RETURN v_new_mock;
END;
$$;

-- =========================================================================
-- 7. Explicit Function Execute Least-Privilege Restrictions
-- =========================================================================

REVOKE ALL ON FUNCTION public.submit_mock_attempt(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_mock_attempt(UUID, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.start_mock_attempt(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_mock_attempt(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_mock_answer(UUID, UUID, JSONB, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER, UUID, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_mock_attempt_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_mock_attempt_review(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.clone_mock_test(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clone_mock_test(UUID, TEXT) TO authenticated;
