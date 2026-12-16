-- NETPrep Migration 0009: Phase 3 RLS Policies & Non-Fabricated Reference Updates

-- Enable RLS on newly added tables
ALTER TABLE public.exam_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_subtopic_progress ENABLE ROW LEVEL SECURITY;

-- Public read-only published exam patterns; Admin full CRUD
CREATE POLICY "exam_patterns_public_published_read"
  ON public.exam_patterns FOR SELECT
  USING (content_status = 'published' OR public.is_admin());

CREATE POLICY "exam_patterns_admin_write"
  ON public.exam_patterns FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Strict student private data isolation for subtopic progress
CREATE POLICY "student_subtopic_progress_own"
  ON public.student_subtopic_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Refine notifications read policy so students only see published and active (non-future-scheduled) notifications
DROP POLICY IF EXISTS "notifications_authenticated_read" ON public.notifications;
CREATE POLICY "notifications_authenticated_read"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR (
      content_status = 'published'
      AND target_audience IN ('all_students')
      AND (scheduled_for IS NULL OR scheduled_for <= timezone('utc', now()))
      AND (expires_at IS NULL OR expires_at > timezone('utc', now()))
    )
  );

-- Non-fabricated Phase 3 reference seed for Eligibility & Pattern placeholders (2027 awaiting bulletin)
INSERT INTO public.eligibility_criteria (
  id, exam_cycle_id, official_source_id, criterion_type, title, description,
  applicable_conditions, official_source_url, source_organization,
  last_verified_date, verification_status, content_status
)
VALUES (
  '66666666-6666-4666-8666-666666666601',
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111101',
  'education',
  'UGC NET 2027 Eligibility Criteria (Awaiting Official Bulletin)',
  'Master''s degree percentage thresholds, final-year pursuing provisions, JRF upper age limits, and category-wise age relaxations will be updated strictly upon release of the official NTA UGC NET 2027 Information Bulletin.',
  'Refer directly to official NTA Information Bulletin upon release.',
  'https://ugcnet.nta.ac.in/',
  'National Testing Agency (NTA)',
  '2026-12-16',
  'pending_official_notification',
  'published'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.exam_patterns (
  id, exam_cycle_id, official_source_id, paper_number, title, exam_mode,
  duration_minutes, question_count, max_marks, positive_mark,
  negative_marking_enabled, negative_mark_value, marking_scheme_summary,
  official_source_url, source_organization, last_verified_date,
  verification_status, content_status
)
VALUES (
  '77777777-7777-4777-8777-777777777701',
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111101',
  0,
  'UGC NET 2027 Examination Pattern (Pending Official Bulletin)',
  'To be confirmed by NTA 2027 Bulletin',
  NULL,
  NULL,
  NULL,
  NULL,
  FALSE,
  0.00,
  'Question counts, duration, and marking scheme will be populated strictly from the official NTA 2027 Information Bulletin upon release.',
  'https://ugcnet.nta.ac.in/',
  'National Testing Agency (NTA)',
  '2026-12-16',
  'pending_official_notification',
  'published'
)
ON CONFLICT (id) DO NOTHING;
