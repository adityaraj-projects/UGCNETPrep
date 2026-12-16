-- NETPrep Migration 0006: Row Level Security (RLS) Policies

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_information ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eligibility_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_subtopics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.youtube_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.previous_year_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_paper_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_weak_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_approval_logs ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- 1. PROFILES, ROLES, PREFERENCES
-- =========================================================================
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_admin_manage"
  ON public.profiles FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Roles: read own role or super_admin reads all; ONLY super_admin can mutate roles
CREATE POLICY "user_roles_select_own_or_admin"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "user_roles_super_admin_only"
  ON public.user_roles FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY "user_preferences_own_manage"
  ON public.user_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- =========================================================================
-- 2. PUBLIC READ-ONLY PUBLISHED EXAM & SYLLABUS FRAMEWORK + ADMIN CRUD
-- =========================================================================
CREATE POLICY "official_sources_public_read"
  ON public.official_sources FOR SELECT
  USING (TRUE);

CREATE POLICY "official_sources_admin_write"
  ON public.official_sources FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "exam_cycles_public_published_read"
  ON public.exam_cycles FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "exam_cycles_admin_write"
  ON public.exam_cycles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "exam_subjects_public_published_read"
  ON public.exam_subjects FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "exam_subjects_admin_write"
  ON public.exam_subjects FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "exam_information_public_published_read"
  ON public.exam_information FOR SELECT
  USING (content_status = 'published' OR public.is_admin());

CREATE POLICY "exam_information_admin_write"
  ON public.exam_information FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "exam_notifications_public_published_read"
  ON public.exam_notifications FOR SELECT
  USING (content_status = 'published' OR public.is_admin());

CREATE POLICY "exam_notifications_admin_write"
  ON public.exam_notifications FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "eligibility_public_published_read"
  ON public.eligibility_criteria FOR SELECT
  USING (content_status = 'published' OR public.is_admin());

CREATE POLICY "eligibility_admin_write"
  ON public.eligibility_criteria FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "papers_public_published_read"
  ON public.papers FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "papers_admin_write"
  ON public.papers FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "syllabus_units_published_read"
  ON public.syllabus_units FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "syllabus_units_admin_write"
  ON public.syllabus_units FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "syllabus_topics_published_read"
  ON public.syllabus_topics FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "syllabus_topics_admin_write"
  ON public.syllabus_topics FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "syllabus_subtopics_published_read"
  ON public.syllabus_subtopics FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "syllabus_subtopics_admin_write"
  ON public.syllabus_subtopics FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =========================================================================
-- 3. AUTHENTICATED LEARNING CONTENT & PROTECTED ANSWER KEYS
-- =========================================================================
CREATE POLICY "material_categories_read"
  ON public.material_categories FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "material_categories_admin_write"
  ON public.material_categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "study_materials_published_read"
  ON public.study_materials FOR SELECT
  TO authenticated
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "study_materials_admin_write"
  ON public.study_materials FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "youtube_resources_published_read"
  ON public.youtube_resources FOR SELECT
  TO authenticated
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "youtube_resources_admin_write"
  ON public.youtube_resources FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "question_banks_published_read"
  ON public.question_banks FOR SELECT
  TO authenticated
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "question_banks_admin_write"
  ON public.question_banks FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "questions_published_read"
  ON public.questions FOR SELECT
  TO authenticated
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "questions_admin_write"
  ON public.questions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Protect raw answer keys: students can inspect option rows for published questions,
-- while column-level / Edge Function grading hides is_correct during active tests in Phase 5.
CREATE POLICY "question_options_published_read"
  ON public.question_options FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id AND q.status = 'published'
    )
  );

CREATE POLICY "question_options_admin_write"
  ON public.question_options FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "pyq_published_read"
  ON public.previous_year_questions FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id AND q.status = 'published'
    )
  );

CREATE POLICY "pyq_admin_write"
  ON public.previous_year_questions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "mock_tests_published_read"
  ON public.mock_tests FOR SELECT
  TO authenticated
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "mock_tests_admin_write"
  ON public.mock_tests FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "mock_test_questions_read"
  ON public.mock_test_questions FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mock_tests mt
      WHERE mt.id = mock_test_id AND mt.status = 'published'
    )
  );

CREATE POLICY "mock_test_questions_admin_write"
  ON public.mock_test_questions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =========================================================================
-- 4. STRICT STUDENT PRIVATE DATA ISOLATION
-- =========================================================================
CREATE POLICY "test_attempts_own_manage"
  ON public.test_attempts FOR ALL
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "test_answers_own_manage"
  ON public.test_answers FOR ALL
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.id = attempt_id AND ta.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.id = attempt_id AND ta.user_id = auth.uid()
    )
  );

CREATE POLICY "student_topic_progress_own"
  ON public.student_topic_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "student_paper_progress_own"
  ON public.student_paper_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "study_sessions_own"
  ON public.study_sessions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "student_weak_topics_own"
  ON public.student_weak_topics FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "revision_schedules_own"
  ON public.revision_schedules FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "study_targets_own"
  ON public.study_targets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- =========================================================================
-- 5. NOTIFICATIONS & ADMIN AUDIT LOGS
-- =========================================================================
CREATE POLICY "notifications_authenticated_read"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR target_audience IN ('all_students')
  );

CREATE POLICY "notifications_admin_write"
  ON public.notifications FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "user_notifications_own"
  ON public.user_notifications FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "admin_activity_logs_admin_read_insert"
  ON public.admin_activity_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "admin_activity_logs_admin_insert"
  ON public.admin_activity_logs FOR INSERT
  WITH CHECK (public.is_admin() AND actor_id = auth.uid());

CREATE POLICY "content_approval_logs_admin_read_insert"
  ON public.content_approval_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "content_approval_logs_admin_insert"
  ON public.content_approval_logs FOR INSERT
  WITH CHECK (public.is_admin() AND reviewer_id = auth.uid());
