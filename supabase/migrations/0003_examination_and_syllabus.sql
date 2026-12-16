-- NETPrep Migration 0003: Examination Management & Hierarchical Syllabus

-- 1. Official Sources
CREATE TABLE IF NOT EXISTS public.official_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL CHECK (url ~* '^https?://'),
  document_type TEXT NOT NULL DEFAULT 'Information Bulletin',
  notes TEXT,
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Examination Cycles
CREATE TABLE IF NOT EXISTS public.exam_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  exam_year INTEGER NOT NULL CHECK (exam_year BETWEEN 2024 AND 2040),
  status public.content_status NOT NULL DEFAULT 'draft',
  verification_status public.verification_status NOT NULL DEFAULT 'pending_official_notification',
  application_start DATE,
  application_end DATE,
  exam_start_date DATE,
  exam_end_date DATE,
  is_dates_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  official_source_id UUID REFERENCES public.official_sources (id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_exam_cycle_dates CHECK (
    (exam_start_date IS NULL OR exam_end_date IS NULL OR exam_end_date >= exam_start_date)
    AND (application_start IS NULL OR application_end IS NULL OR application_end >= application_start)
  )
);

-- 3. Exam Subjects (Paper 1 General + Configurable Paper 2 Subjects)
CREATE TABLE IF NOT EXISTS public.exam_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  paper_number SMALLINT NOT NULL CHECK (paper_number IN (1, 2)),
  is_default_paper1 BOOLEAN NOT NULL DEFAULT FALSE,
  is_configurable BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Official Examination Information Records
CREATE TABLE IF NOT EXISTS public.exam_information (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_cycle_id UUID NOT NULL REFERENCES public.exam_cycles (id) ON DELETE CASCADE,
  official_source_id UUID REFERENCES public.official_sources (id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('overview', 'structure', 'eligibility', 'pattern', 'dates', 'cutoff', 'application', 'certificate')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  official_source_url TEXT NOT NULL CHECK (official_source_url ~* '^https?://'),
  source_organization TEXT NOT NULL DEFAULT 'National Testing Agency (NTA)',
  publication_date DATE,
  last_verified_date DATE NOT NULL DEFAULT CURRENT_DATE,
  relevant_exam_date DATE,
  verification_status public.verification_status NOT NULL DEFAULT 'pending_official_notification',
  content_status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Official Examination Notifications
CREATE TABLE IF NOT EXISTS public.exam_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_cycle_id UUID NOT NULL REFERENCES public.exam_cycles (id) ON DELETE CASCADE,
  official_source_id UUID REFERENCES public.official_sources (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('official_nta', 'exam_update', 'application', 'admit_card', 'answer_key', 'result', 'eligibility')),
  official_url TEXT CHECK (official_url IS NULL OR official_url ~* '^https?://'),
  publication_date DATE,
  last_verified_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expires_at TIMESTAMPTZ,
  verification_status public.verification_status NOT NULL DEFAULT 'pending_official_notification',
  content_status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 6. Eligibility Criteria (strictly source-attributed)
CREATE TABLE IF NOT EXISTS public.eligibility_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_cycle_id UUID NOT NULL REFERENCES public.exam_cycles (id) ON DELETE CASCADE,
  official_source_id UUID REFERENCES public.official_sources (id) ON DELETE SET NULL,
  criterion_type TEXT NOT NULL CHECK (criterion_type IN ('education', 'jrf_age', 'age_relaxation', 'reservation', 'assistant_professor', 'phd_admission')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  min_marks_pct NUMERIC(5,2) CHECK (min_marks_pct IS NULL OR (min_marks_pct >= 0 AND min_marks_pct <= 100)),
  jrf_max_age_years INTEGER CHECK (jrf_max_age_years IS NULL OR jrf_max_age_years > 0),
  relaxation_summary TEXT,
  last_verified_date DATE NOT NULL DEFAULT CURRENT_DATE,
  verification_status public.verification_status NOT NULL DEFAULT 'pending_official_notification',
  content_status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Syllabus Hierarchy: Papers -> Units -> Topics -> Subtopics
CREATE TABLE IF NOT EXISTS public.papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_cycle_id UUID NOT NULL REFERENCES public.exam_cycles (id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.exam_subjects (id) ON DELETE RESTRICT,
  paper_number SMALLINT NOT NULL CHECK (paper_number IN (1, 2)),
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  total_questions INTEGER CHECK (total_questions IS NULL OR total_questions > 0),
  total_marks INTEGER CHECK (total_marks IS NULL OR total_marks > 0),
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_papers_cycle_code UNIQUE (exam_cycle_id, code)
);

CREATE TABLE IF NOT EXISTS public.syllabus_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES public.papers (id) ON DELETE CASCADE,
  unit_number INTEGER NOT NULL CHECK (unit_number >= 1),
  title TEXT NOT NULL,
  description TEXT,
  learning_objectives TEXT,
  estimated_hours NUMERIC(5,1) NOT NULL DEFAULT 10 CHECK (estimated_hours > 0),
  difficulty_level TEXT NOT NULL DEFAULT 'moderate' CHECK (difficulty_level IN ('foundational', 'moderate', 'advanced')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_syllabus_units_paper_num UNIQUE (paper_id, unit_number)
);

CREATE TABLE IF NOT EXISTS public.syllabus_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id UUID NOT NULL REFERENCES public.syllabus_units (id) ON DELETE CASCADE,
  topic_code TEXT,
  title TEXT NOT NULL,
  description TEXT,
  learning_objectives TEXT,
  estimated_minutes INTEGER NOT NULL DEFAULT 60 CHECK (estimated_minutes >= 5),
  difficulty_level TEXT NOT NULL DEFAULT 'moderate' CHECK (difficulty_level IN ('foundational', 'moderate', 'advanced')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.syllabus_subtopics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.syllabus_topics (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  study_notes_summary TEXT,
  estimated_minutes INTEGER NOT NULL DEFAULT 25 CHECK (estimated_minutes >= 5),
  sort_order INTEGER NOT NULL DEFAULT 1,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_exam_information_cycle ON public.exam_information (exam_cycle_id, content_status);
CREATE INDEX IF NOT EXISTS idx_exam_notifications_cycle ON public.exam_notifications (exam_cycle_id, content_status);
CREATE INDEX IF NOT EXISTS idx_eligibility_cycle ON public.eligibility_criteria (exam_cycle_id);
CREATE INDEX IF NOT EXISTS idx_papers_cycle_subject ON public.papers (exam_cycle_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_syllabus_units_paper ON public.syllabus_units (paper_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_syllabus_topics_unit ON public.syllabus_topics (unit_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_syllabus_subtopics_topic ON public.syllabus_subtopics (topic_id, sort_order);

-- Updated-at triggers
CREATE TRIGGER trg_official_sources_updated_at BEFORE UPDATE ON public.official_sources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_exam_cycles_updated_at BEFORE UPDATE ON public.exam_cycles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_exam_subjects_updated_at BEFORE UPDATE ON public.exam_subjects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_exam_information_updated_at BEFORE UPDATE ON public.exam_information FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_exam_notifications_updated_at BEFORE UPDATE ON public.exam_notifications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_eligibility_criteria_updated_at BEFORE UPDATE ON public.eligibility_criteria FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_papers_updated_at BEFORE UPDATE ON public.papers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_syllabus_units_updated_at BEFORE UPDATE ON public.syllabus_units FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_syllabus_topics_updated_at BEFORE UPDATE ON public.syllabus_topics FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_syllabus_subtopics_updated_at BEFORE UPDATE ON public.syllabus_subtopics FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
