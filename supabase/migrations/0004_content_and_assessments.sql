-- NETPrep Migration 0004: Learning Content & Assessment Management

CREATE TABLE IF NOT EXISTS public.material_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.study_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.material_categories (id) ON DELETE SET NULL,
  paper_id UUID NOT NULL REFERENCES public.papers (id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  material_type TEXT NOT NULL CHECK (material_type IN ('pdf_notes', 'study_guide', 'revision_notes', 'formula_sheet', 'handwritten_notes', 'official_doc', 'current_affairs')),
  storage_path TEXT,
  external_url TEXT CHECK (external_url IS NULL OR external_url ~* '^https?://'),
  is_downloadable BOOLEAN NOT NULL DEFAULT TRUE,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.youtube_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES public.papers (id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  youtube_url TEXT NOT NULL CHECK (youtube_url ~* '^https?://'),
  youtube_video_id TEXT NOT NULL,
  thumbnail_url TEXT,
  channel_name TEXT,
  faculty_name TEXT,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds > 0),
  language TEXT NOT NULL DEFAULT 'English',
  description TEXT,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.question_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES public.papers (id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_bank_id UUID REFERENCES public.question_banks (id) ON DELETE SET NULL,
  paper_id UUID NOT NULL REFERENCES public.papers (id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE SET NULL,
  question_type public.question_type NOT NULL DEFAULT 'single_correct',
  stem TEXT NOT NULL,
  passage_text TEXT,
  difficulty_level TEXT NOT NULL DEFAULT 'moderate' CHECK (difficulty_level IN ('easy', 'moderate', 'hard')),
  marks NUMERIC(4,2) NOT NULL DEFAULT 2.00 CHECK (marks > 0),
  negative_marks NUMERIC(4,2) NOT NULL DEFAULT 0.00 CHECK (negative_marks >= 0),
  explanation TEXT,
  source_reference TEXT,
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.question_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  option_label TEXT NOT NULL,
  option_text TEXT NOT NULL,
  match_pair_key TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_question_option_label UNIQUE (question_id, option_label)
);

CREATE TABLE IF NOT EXISTS public.previous_year_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL UNIQUE REFERENCES public.questions (id) ON DELETE CASCADE,
  exam_cycle_id UUID REFERENCES public.exam_cycles (id) ON DELETE SET NULL,
  exam_year INTEGER NOT NULL CHECK (exam_year BETWEEN 2004 AND 2040),
  shift_label TEXT,
  question_paper_code TEXT,
  official_question_number INTEGER,
  verified_answer_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.mock_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_cycle_id UUID NOT NULL REFERENCES public.exam_cycles (id) ON DELETE CASCADE,
  paper_id UUID REFERENCES public.papers (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  test_mode TEXT NOT NULL CHECK (test_mode IN ('paper_1', 'paper_2', 'full_length', 'unit_test', 'topic_test', 'pyq_mock', 'custom')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 300),
  total_marks NUMERIC(6,2) NOT NULL CHECK (total_marks > 0),
  positive_mark NUMERIC(4,2) NOT NULL DEFAULT 2.00 CHECK (positive_mark > 0),
  negative_mark NUMERIC(4,2) NOT NULL DEFAULT 0.00 CHECK (negative_mark >= 0),
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.mock_test_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mock_test_id UUID NOT NULL REFERENCES public.mock_tests (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  section_label TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_mock_test_question UNIQUE (mock_test_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.test_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  mock_test_id UUID NOT NULL REFERENCES public.mock_tests (id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  submitted_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted', 'abandoned')),
  total_score NUMERIC(6,2) NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unattempted_count INTEGER NOT NULL DEFAULT 0,
  accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (accuracy_pct >= 0 AND accuracy_pct <= 100),
  time_spent_seconds INTEGER NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.test_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.test_attempts (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  selected_option_ids UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  is_marked_for_review BOOLEAN NOT NULL DEFAULT FALSE,
  is_correct BOOLEAN,
  marks_awarded NUMERIC(4,2) NOT NULL DEFAULT 0,
  response_time_seconds INTEGER NOT NULL DEFAULT 0 CHECK (response_time_seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_test_answers_attempt_question UNIQUE (attempt_id, question_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_study_materials_paper_unit ON public.study_materials (paper_id, unit_id, status);
CREATE INDEX IF NOT EXISTS idx_youtube_resources_paper_unit ON public.youtube_resources (paper_id, unit_id, status);
CREATE INDEX IF NOT EXISTS idx_questions_paper_unit_topic ON public.questions (paper_id, unit_id, topic_id, status);
CREATE INDEX IF NOT EXISTS idx_question_options_question ON public.question_options (question_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_pyq_exam_year ON public.previous_year_questions (exam_year);
CREATE INDEX IF NOT EXISTS idx_test_attempts_user ON public.test_attempts (user_id, mock_test_id);
CREATE INDEX IF NOT EXISTS idx_test_answers_attempt ON public.test_answers (attempt_id);

-- Updated-at triggers
CREATE TRIGGER trg_material_categories_updated_at BEFORE UPDATE ON public.material_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_study_materials_updated_at BEFORE UPDATE ON public.study_materials FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_youtube_resources_updated_at BEFORE UPDATE ON public.youtube_resources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_question_banks_updated_at BEFORE UPDATE ON public.question_banks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_questions_updated_at BEFORE UPDATE ON public.questions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_question_options_updated_at BEFORE UPDATE ON public.question_options FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_previous_year_questions_updated_at BEFORE UPDATE ON public.previous_year_questions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_mock_tests_updated_at BEFORE UPDATE ON public.mock_tests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_test_attempts_updated_at BEFORE UPDATE ON public.test_attempts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_test_answers_updated_at BEFORE UPDATE ON public.test_answers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
