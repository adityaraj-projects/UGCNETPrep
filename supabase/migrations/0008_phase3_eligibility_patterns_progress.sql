-- NETPrep Migration 0008: Phase 3 Eligibility Extensions, Exam Patterns, Subtopic Progress & Notifications

-- 1. Extend eligibility_criteria for complete UGC NET provisions
ALTER TABLE public.eligibility_criteria
  DROP CONSTRAINT IF EXISTS eligibility_criteria_criterion_type_check;

ALTER TABLE public.eligibility_criteria
  ADD CONSTRAINT eligibility_criteria_criterion_type_check
  CHECK (
    criterion_type IN (
      'education',
      'masters_degree',
      'minimum_percentage',
      'category_relaxation',
      'final_year_pursuing',
      'jrf_age',
      'age_relaxation',
      'reservation',
      'assistant_professor',
      'phd_admission'
    )
  );

ALTER TABLE public.eligibility_criteria
  ADD COLUMN IF NOT EXISTS applicable_conditions TEXT,
  ADD COLUMN IF NOT EXISTS official_source_url TEXT CHECK (official_source_url IS NULL OR official_source_url ~* '^https?://'),
  ADD COLUMN IF NOT EXISTS source_organization TEXT NOT NULL DEFAULT 'National Testing Agency (NTA)',
  ADD COLUMN IF NOT EXISTS publication_date DATE;

-- 2. Examination Pattern Management (cycle & subject configurable, never hardcoded)
CREATE TABLE IF NOT EXISTS public.exam_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_cycle_id UUID NOT NULL REFERENCES public.exam_cycles (id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL,
  official_source_id UUID REFERENCES public.official_sources (id) ON DELETE SET NULL,
  paper_number SMALLINT NOT NULL CHECK (paper_number IN (0, 1, 2)),
  title TEXT NOT NULL,
  exam_mode TEXT NOT NULL DEFAULT 'Computer Based Test (CBT)',
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 15 AND 360),
  question_count INTEGER CHECK (question_count IS NULL OR question_count BETWEEN 1 AND 300),
  max_marks NUMERIC(6,2) CHECK (max_marks IS NULL OR max_marks > 0),
  positive_mark NUMERIC(4,2) CHECK (positive_mark IS NULL OR positive_mark > 0),
  negative_marking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  negative_mark_value NUMERIC(4,2) NOT NULL DEFAULT 0.00 CHECK (negative_mark_value >= 0),
  marking_scheme_summary TEXT NOT NULL,
  official_source_url TEXT NOT NULL CHECK (official_source_url ~* '^https?://'),
  source_organization TEXT NOT NULL DEFAULT 'National Testing Agency (NTA)',
  publication_date DATE,
  last_verified_date DATE NOT NULL DEFAULT CURRENT_DATE,
  verification_status public.verification_status NOT NULL DEFAULT 'pending_official_notification',
  content_status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_exam_patterns_cycle ON public.exam_patterns (exam_cycle_id, content_status);
CREATE INDEX IF NOT EXISTS idx_exam_patterns_subject ON public.exam_patterns (subject_id);

CREATE TRIGGER trg_exam_patterns_updated_at
  BEFORE UPDATE ON public.exam_patterns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Link profiles to configurable exam_subjects without erasing progress on switch
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS paper2_subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL;

-- 4. Extend student_topic_progress with personal notes, dates, confidence & weak flag
ALTER TABLE public.student_topic_progress
  ADD COLUMN IF NOT EXISTS personal_notes TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_revised_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confidence_level SMALLINT NOT NULL DEFAULT 3 CHECK (confidence_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS is_weak_flagged BOOLEAN NOT NULL DEFAULT FALSE;

-- 5. Add persistent student_subtopic_progress
CREATE TABLE IF NOT EXISTS public.student_subtopic_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  subtopic_id UUID NOT NULL REFERENCES public.syllabus_subtopics (id) ON DELETE CASCADE,
  status public.topic_mastery_status NOT NULL DEFAULT 'not_started',
  personal_notes TEXT,
  completed_at TIMESTAMPTZ,
  last_revised_at TIMESTAMPTZ,
  confidence_level SMALLINT NOT NULL DEFAULT 3 CHECK (confidence_level BETWEEN 1 AND 5),
  is_weak_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_student_subtopic_progress UNIQUE (user_id, subtopic_id)
);

CREATE INDEX IF NOT EXISTS idx_student_subtopic_progress_user ON public.student_subtopic_progress (user_id, status);

CREATE TRIGGER trg_student_subtopic_progress_updated_at
  BEFORE UPDATE ON public.student_subtopic_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Extend notifications for cycle targeting, publishing workflow, and scheduling
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS exam_cycle_id UUID REFERENCES public.exam_cycles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS content_status public.content_status NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_notifications_cycle_status ON public.notifications (exam_cycle_id, content_status);
