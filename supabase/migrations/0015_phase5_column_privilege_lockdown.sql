-- NETPrep Migration 0015: Enforce PostgreSQL Table-Level REVOKE + Column-Level SELECT Grants
-- Fixes the PostgreSQL privilege rule: column-level REVOKE alone is ineffective when table-level SELECT exists.

-- =========================================================================
-- 1. public.questions — Revoke table-level SELECT, grant safe columns only
-- =========================================================================

REVOKE SELECT ON public.questions FROM PUBLIC, authenticated, anon;
REVOKE ALL ON public.questions FROM PUBLIC, anon;

-- Grant SELECT strictly on the 26 non-answer columns (omits: explanation)
GRANT SELECT (
  id,
  question_bank_id,
  exam_cycle_id,
  paper_id,
  subject_id,
  unit_id,
  topic_id,
  subtopic_id,
  question_type,
  source_type,
  stem,
  secondary_stem,
  passage_text,
  difficulty_level,
  marks,
  negative_marks,
  evaluation_mode,
  numerical_tolerance,
  duplicated_from_id,
  language,
  source_reference,
  verification_status,
  status,
  created_by,
  created_at,
  updated_at
) ON public.questions TO authenticated;

-- Admin writes remain controlled by RLS policy questions_admin_write (public.is_admin())
GRANT INSERT, UPDATE, DELETE ON public.questions TO authenticated;

-- =========================================================================
-- 2. public.question_options — Revoke table-level SELECT, grant safe columns
-- =========================================================================

REVOKE SELECT ON public.question_options FROM PUBLIC, authenticated, anon;
REVOKE ALL ON public.question_options FROM PUBLIC, anon;

-- Grant SELECT strictly on the 7 non-answer option columns (omits: is_correct, match_pair_key)
GRANT SELECT (
  id,
  question_id,
  option_label,
  option_text,
  sort_order,
  created_at,
  updated_at
) ON public.question_options TO authenticated;

-- Admin writes remain controlled by RLS policy question_options_admin_write (public.is_admin())
GRANT INSERT, UPDATE, DELETE ON public.question_options TO authenticated;

-- =========================================================================
-- 3. public.previous_year_questions — Revoke table-level SELECT, grant safe columns
-- =========================================================================

REVOKE SELECT ON public.previous_year_questions FROM PUBLIC, authenticated, anon;
REVOKE ALL ON public.previous_year_questions FROM PUBLIC, anon;

-- Grant SELECT strictly on the 9 safe columns (omits: verified_answer_key)
GRANT SELECT (
  id,
  question_id,
  exam_cycle_id,
  exam_year,
  shift_label,
  question_paper_code,
  official_question_number,
  created_at,
  updated_at
) ON public.previous_year_questions TO authenticated;

-- Admin writes remain controlled by RLS policy pyq_admin_write (public.is_admin())
GRANT INSERT, UPDATE, DELETE ON public.previous_year_questions TO authenticated;

-- =========================================================================
-- 4. public.question_answer_keys — Block anon/PUBLIC completely; Admin RLS only
-- =========================================================================

REVOKE ALL ON public.question_answer_keys FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.question_answer_keys TO authenticated;

-- =========================================================================
-- 5. Phase 5 Session & Answer Table Least-Privilege Cleanup
-- =========================================================================

REVOKE ALL ON public.practice_sessions FROM PUBLIC, anon;
GRANT SELECT, INSERT ON public.practice_sessions TO authenticated;

REVOKE ALL ON public.practice_session_answers FROM PUBLIC, anon;
GRANT SELECT ON public.practice_session_answers TO authenticated;

DROP POLICY IF EXISTS "practice_session_questions_own" ON public.practice_session_questions;
CREATE POLICY "practice_session_questions_own_select"
  ON public.practice_session_questions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = session_id AND ps.user_id = auth.uid()
    )
  );

CREATE POLICY "practice_session_questions_own_insert"
  ON public.practice_session_questions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = session_id
        AND ps.user_id = auth.uid()
        AND ps.status = 'active'
    )
  );

REVOKE ALL ON public.practice_session_questions FROM PUBLIC, anon;
REVOKE UPDATE, DELETE ON public.practice_session_questions FROM authenticated;
GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
