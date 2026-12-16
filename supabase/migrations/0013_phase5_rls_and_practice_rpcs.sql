-- NETPrep Migration 0013: Phase 5 RLS Policies & Server-Authoritative Practice Engine RPCs

ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_session_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_session_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_practice_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_import_errors ENABLE ROW LEVEL SECURITY;

-- Strict Student Private Isolation
CREATE POLICY "practice_sessions_own"
  ON public.practice_sessions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "practice_session_questions_own"
  ON public.practice_session_questions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = session_id AND ps.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = session_id AND ps.user_id = auth.uid()
    )
  );

CREATE POLICY "practice_session_answers_own"
  ON public.practice_session_answers FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "question_bookmarks_own"
  ON public.question_bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "student_practice_preferences_own"
  ON public.student_practice_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admin-only bulk import logs
CREATE POLICY "question_import_jobs_admin_only"
  ON public.question_import_jobs FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "question_import_errors_admin_only"
  ON public.question_import_errors FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =========================================================================
-- SERVER-AUTHORITATIVE PRACTICE SESSION RPCS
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
  WHERE id = p_session_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice session not found or access denied';
  END IF;

  IF v_session.status IN ('submitted', 'expired') THEN
    RAISE EXCEPTION 'Cannot modify answers after session %', v_session.status;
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
    p_is_answered, p_is_marked_for_review, GREATEST(0, COALESCE(p_response_time_seconds, 0)),
    CASE WHEN p_is_answered THEN timezone('utc', now()) ELSE NULL END
  )
  ON CONFLICT (session_id, question_id) DO UPDATE
    SET submitted_answer = EXCLUDED.submitted_answer,
        is_answered = EXCLUDED.is_answered,
        is_marked_for_review = EXCLUDED.is_marked_for_review,
        response_time_seconds = EXCLUDED.response_time_seconds,
        answered_at = EXCLUDED.answered_at;

  RETURN jsonb_build_object('saved', TRUE, 'saved_at', timezone('utc', now()));
END;
$$;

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
  v_submitted_labels TEXT[];
  v_expected_labels TEXT[];
  v_correct_selected INTEGER;
  v_wrong_selected INTEGER;
  v_submitted_num NUMERIC;
  v_expected_num NUMERIC;
  v_tolerance NUMERIC;
  v_total_q INTEGER := 0;
  v_attempted INTEGER := 0;
  v_correct INTEGER := 0;
  v_incorrect INTEGER := 0;
  v_marks_obtained NUMERIC(7,2) := 0;
  v_max_marks NUMERIC(7,2) := 0;
  v_accuracy NUMERIC(5,2) := 0;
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

  -- Duplicate submission guard: return existing graded summary idempotently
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
      q.negative_marks,
      q.evaluation_mode,
      q.numerical_tolerance,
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

    IF v_rec.is_answered THEN
      v_attempted := v_attempted + 1;

      IF v_rec.question_type = 'numerical' THEN
        v_submitted_num := NULLIF(v_rec.submitted_answer ->> 'value', '')::NUMERIC;
        v_expected_num := NULLIF(v_rec.structured_answer ->> 'value', '')::NUMERIC;
        v_tolerance := GREATEST(
          COALESCE(v_rec.numerical_tolerance, 0),
          COALESCE((v_rec.structured_answer ->> 'tolerance')::NUMERIC, 0)
        );
        IF v_submitted_num IS NOT NULL AND v_expected_num IS NOT NULL THEN
          v_is_correct := ABS(v_submitted_num - v_expected_num) <= v_tolerance;
        END IF;
        v_marks := CASE WHEN v_is_correct THEN v_rec.marks ELSE -1 * v_rec.negative_marks END;

      ELSIF v_rec.question_type = 'match_following' THEN
        v_is_correct := (v_rec.submitted_answer -> 'pairs') = (v_rec.structured_answer -> 'pairs');
        v_marks := CASE WHEN v_is_correct THEN v_rec.marks ELSE -1 * v_rec.negative_marks END;

      ELSIF v_rec.question_type = 'sequence_ordering' THEN
        v_is_correct := (v_rec.submitted_answer -> 'sequence') = (v_rec.structured_answer -> 'sequence');
        v_marks := CASE WHEN v_is_correct THEN v_rec.marks ELSE -1 * v_rec.negative_marks END;

      ELSIF v_rec.question_type = 'multiple_correct' AND v_rec.evaluation_mode = 'partial_credit' THEN
        SELECT ARRAY(
          SELECT DISTINCT jsonb_array_elements_text(COALESCE(v_rec.submitted_answer -> 'selected_labels', '[]'::jsonb))
          ORDER BY 1
        ) INTO v_submitted_labels;
        SELECT ARRAY(
          SELECT DISTINCT unnest(COALESCE(v_rec.correct_option_labels, ARRAY[]::TEXT[]))
          ORDER BY 1
        ) INTO v_expected_labels;

        SELECT COUNT(*) INTO v_correct_selected
        FROM unnest(COALESCE(v_submitted_labels, ARRAY[]::TEXT[])) s
        WHERE s = ANY(COALESCE(v_expected_labels, ARRAY[]::TEXT[]));

        SELECT COUNT(*) INTO v_wrong_selected
        FROM unnest(COALESCE(v_submitted_labels, ARRAY[]::TEXT[])) s
        WHERE NOT (s = ANY(COALESCE(v_expected_labels, ARRAY[]::TEXT[])));

        IF v_wrong_selected > 0 THEN
          v_is_correct := FALSE;
          v_marks := -1 * v_rec.negative_marks;
        ELSIF COALESCE(array_length(v_expected_labels, 1), 0) > 0 AND v_correct_selected = array_length(v_expected_labels, 1) THEN
          v_is_correct := TRUE;
          v_marks := v_rec.marks;
        ELSIF COALESCE(array_length(v_expected_labels, 1), 0) > 0 AND v_correct_selected > 0 THEN
          v_is_correct := FALSE;
          v_marks := ROUND((v_rec.marks * v_correct_selected::NUMERIC) / array_length(v_expected_labels, 1), 2);
        END IF;

      ELSE
        SELECT ARRAY(
          SELECT DISTINCT jsonb_array_elements_text(COALESCE(v_rec.submitted_answer -> 'selected_labels', '[]'::jsonb))
          ORDER BY 1
        ) INTO v_submitted_labels;
        SELECT ARRAY(
          SELECT DISTINCT unnest(COALESCE(v_rec.correct_option_labels, ARRAY[]::TEXT[]))
          ORDER BY 1
        ) INTO v_expected_labels;

        v_is_correct := COALESCE(v_submitted_labels, ARRAY[]::TEXT[]) = COALESCE(v_expected_labels, ARRAY[]::TEXT[]);
        v_marks := CASE WHEN v_is_correct THEN v_rec.marks ELSE -1 * v_rec.negative_marks END;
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

  UPDATE public.practice_sessions
  SET status = 'submitted',
      submitted_at = timezone('utc', now()),
      elapsed_seconds = GREATEST(elapsed_seconds, COALESCE(p_elapsed_seconds, 0)),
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

CREATE OR REPLACE FUNCTION public.get_practice_session_review(p_session_id UUID)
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
  v_session public.practice_sessions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_session
  FROM public.practice_sessions
  WHERE id = p_session_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice session not found or access denied';
  END IF;

  RETURN QUERY
  SELECT
    psq.question_id,
    k.correct_option_labels,
    k.structured_answer,
    k.explanation,
    k.verified_answer_key
  FROM public.practice_session_questions psq
  JOIN public.question_answer_keys k ON k.question_id = psq.question_id
  LEFT JOIN public.practice_session_answers psa
    ON psa.session_id = psq.session_id AND psa.question_id = psq.question_id
  WHERE psq.session_id = p_session_id
    AND (
      v_session.status IN ('submitted', 'expired')
      OR (v_session.reveal_policy = 'immediate' AND COALESCE(psa.is_answered, FALSE) = TRUE)
    );
END;
$$;
