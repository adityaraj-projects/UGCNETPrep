-- NETPrep Migration 0011: Phase 4 RLS, Supabase Storage Policies & Server-Side PYQ Grading RPCs

-- 1. Enable RLS on all Phase 4 tables
ALTER TABLE public.material_reading_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pyq_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pyq_bookmarks ENABLE ROW LEVEL SECURITY;

-- 2. Study Material visibility & private student progress/bookmarks
DROP POLICY IF EXISTS "study_materials_published_read" ON public.study_materials;
CREATE POLICY "study_materials_published_read"
  ON public.study_materials FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR (status = 'published' AND visibility IN ('public', 'authenticated'))
  );

CREATE POLICY "material_reading_progress_own"
  ON public.material_reading_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "material_bookmarks_own"
  ON public.material_bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Video learning progress
CREATE POLICY "video_learning_progress_own"
  ON public.video_learning_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Protected Answer Keys: STRICTLY Admin-only direct table access
CREATE POLICY "question_answer_keys_admin_only"
  ON public.question_answer_keys FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Student PYQ Attempts & Bookmarks
CREATE POLICY "pyq_attempts_own"
  ON public.pyq_attempts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "pyq_bookmarks_own"
  ON public.pyq_bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 6. Server-side PYQ Grading & Post-Submission Solution RPCs (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.submit_pyq_attempt(
  p_question_id UUID,
  p_submitted_answer JSONB,
  p_time_spent_seconds INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_question public.questions%ROWTYPE;
  v_key public.question_answer_keys%ROWTYPE;
  v_is_correct BOOLEAN := FALSE;
  v_marks NUMERIC(4,2) := 0;
  v_attempt_id UUID;
  v_submitted_labels TEXT[];
  v_expected_labels TEXT[];
  v_submitted_num NUMERIC;
  v_expected_num NUMERIC;
  v_tolerance NUMERIC;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to submit PYQ attempt';
  END IF;

  SELECT * INTO v_question
  FROM public.questions
  WHERE id = p_question_id AND (status = 'published' OR public.is_admin());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found or not published';
  END IF;

  SELECT * INTO v_key
  FROM public.question_answer_keys
  WHERE question_id = p_question_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Answer key not configured for this question';
  END IF;

  -- Grade according to question_type
  IF v_question.question_type = 'numerical' THEN
    v_submitted_num := NULLIF(p_submitted_answer ->> 'value', '')::NUMERIC;
    v_expected_num := NULLIF(v_key.structured_answer ->> 'value', '')::NUMERIC;
    v_tolerance := COALESCE((v_key.structured_answer ->> 'tolerance')::NUMERIC, 0);
    IF v_submitted_num IS NOT NULL AND v_expected_num IS NOT NULL THEN
      v_is_correct := ABS(v_submitted_num - v_expected_num) <= v_tolerance;
    END IF;
  ELSIF v_question.question_type = 'match_following' THEN
    v_is_correct := (p_submitted_answer -> 'pairs') = (v_key.structured_answer -> 'pairs');
  ELSIF v_question.question_type = 'sequence_ordering' THEN
    v_is_correct := (p_submitted_answer -> 'sequence') = (v_key.structured_answer -> 'sequence');
  ELSE
    SELECT ARRAY(
      SELECT jsonb_array_elements_text(COALESCE(p_submitted_answer -> 'selected_labels', '[]'::jsonb))
      ORDER BY 1
    ) INTO v_submitted_labels;
    SELECT ARRAY(
      SELECT unnest(v_key.correct_option_labels)
      ORDER BY 1
    ) INTO v_expected_labels;
    v_is_correct := COALESCE(v_submitted_labels, ARRAY[]::TEXT[]) = COALESCE(v_expected_labels, ARRAY[]::TEXT[]);
  END IF;

  IF v_is_correct THEN
    v_marks := v_question.marks;
  ELSE
    v_marks := -1 * v_question.negative_marks;
  END IF;

  INSERT INTO public.pyq_attempts (
    user_id, question_id, submitted_answer, is_correct, marks_awarded, time_spent_seconds
  )
  VALUES (
    v_user_id, p_question_id, p_submitted_answer, v_is_correct, v_marks, GREATEST(0, COALESCE(p_time_spent_seconds, 0))
  )
  RETURNING id INTO v_attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'is_correct', v_is_correct,
    'marks_awarded', v_marks,
    'correct_option_labels', v_key.correct_option_labels,
    'structured_answer', v_key.structured_answer,
    'explanation', v_key.explanation,
    'verified_answer_key', v_key.verified_answer_key
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_pyq_solution(p_question_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_key public.question_answer_keys%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM public.pyq_attempts
    WHERE user_id = v_user_id AND question_id = p_question_id
  ) THEN
    RAISE EXCEPTION 'Answer key locked until you submit an attempt';
  END IF;

  SELECT * INTO v_key
  FROM public.question_answer_keys
  WHERE question_id = p_question_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'correct_option_labels', v_key.correct_option_labels,
    'structured_answer', v_key.structured_answer,
    'explanation', v_key.explanation,
    'verified_answer_key', v_key.verified_answer_key
  );
END;
$$;

-- 7. Supabase Private Storage Bucket & Policies for Study Materials
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-materials',
  'study-materials',
  FALSE,
  26214400, -- 25 MB limit
  ARRAY[
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "study_materials_storage_admin_all" ON storage.objects;
CREATE POLICY "study_materials_storage_admin_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'study-materials' AND public.is_admin())
  WITH CHECK (bucket_id = 'study-materials' AND public.is_admin());

DROP POLICY IF EXISTS "study_materials_storage_student_published_read" ON storage.objects;
CREATE POLICY "study_materials_storage_student_published_read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'study-materials'
    AND EXISTS (
      SELECT 1 FROM public.study_materials sm
      WHERE sm.storage_path = name
        AND sm.status = 'published'
        AND sm.visibility IN ('public', 'authenticated')
    )
  );

-- Seed initial Material Categories
INSERT INTO public.material_categories (name, slug, description)
VALUES
  ('PDF Study Notes', 'pdf-study-notes', 'Structured unit and topic study notes'),
  ('Formula & Fact Sheets', 'formula-fact-sheets', 'Quick-reference formulas, definitions, and tables'),
  ('Revision Guides', 'revision-guides', 'Condensed pre-exam revision summaries'),
  ('Official NTA Documents', 'official-nta-docs', 'Official syllabi, bulletins, and public notices')
ON CONFLICT (slug) DO NOTHING;
