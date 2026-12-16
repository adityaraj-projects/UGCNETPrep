-- NETPrep Migration 0010: Phase 4 Study Material Library, YouTube Learning Center & PYQ Repository

-- 1. Extend question_type enum for Sequence/Ordering and Numerical PYQs
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'sequence_ordering';
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'numerical';

-- 2. Extend study_materials for complete syllabus, file metadata & visibility tracking
ALTER TABLE public.study_materials
  ADD COLUMN IF NOT EXISTS exam_cycle_id UUID REFERENCES public.exam_cycles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subtopic_id UUID REFERENCES public.syllabus_subtopics (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS file_type TEXT NOT NULL DEFAULT 'pdf',
  ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'English',
  ADD COLUMN IF NOT EXISTS total_pages INTEGER CHECK (total_pages IS NULL OR total_pages > 0),
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'authenticated' CHECK (visibility IN ('public', 'authenticated', 'admin_only'));

CREATE INDEX IF NOT EXISTS idx_study_materials_topic_status
  ON public.study_materials (topic_id, status, visibility);

-- 3. Material Reading Progress & Bookmarks
CREATE TABLE IF NOT EXISTS public.material_reading_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.study_materials (id) ON DELETE CASCADE,
  last_opened_page INTEGER NOT NULL DEFAULT 1 CHECK (last_opened_page >= 1),
  total_pages INTEGER CHECK (total_pages IS NULL OR total_pages > 0),
  progress_pct SMALLINT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_material_reading_progress UNIQUE (user_id, material_id)
);

CREATE TABLE IF NOT EXISTS public.material_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.study_materials (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_material_bookmark UNIQUE (user_id, material_id)
);

CREATE INDEX IF NOT EXISTS idx_material_reading_user ON public.material_reading_progress (user_id, last_accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_material_bookmarks_user ON public.material_bookmarks (user_id);

CREATE TRIGGER trg_material_reading_progress_updated_at
  BEFORE UPDATE ON public.material_reading_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Extend youtube_resources with subject, subtopic, playlist & sequence
ALTER TABLE public.youtube_resources
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subtopic_id UUID REFERENCES public.syllabus_subtopics (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS playlist_id TEXT,
  ADD COLUMN IF NOT EXISTS playlist_title TEXT,
  ADD COLUMN IF NOT EXISTS lecture_sequence INTEGER NOT NULL DEFAULT 1 CHECK (lecture_sequence >= 1);

CREATE INDEX IF NOT EXISTS idx_youtube_resources_playlist
  ON public.youtube_resources (playlist_id, lecture_sequence);

-- 5. Video Learning Progress (honest open/completion tracking without fabricated watch %)
CREATE TABLE IF NOT EXISTS public.video_learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  video_id UUID NOT NULL REFERENCES public.youtube_resources (id) ON DELETE CASCADE,
  opened_count INTEGER NOT NULL DEFAULT 1 CHECK (opened_count >= 0),
  last_watched_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_video_learning_progress UNIQUE (user_id, video_id)
);

CREATE INDEX IF NOT EXISTS idx_video_learning_user ON public.video_learning_progress (user_id, last_watched_at DESC);

CREATE TRIGGER trg_video_learning_progress_updated_at
  BEFORE UPDATE ON public.video_learning_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Extend questions for multilingual support, subject/subtopic links & verification status
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subtopic_id UUID REFERENCES public.syllabus_subtopics (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'English',
  ADD COLUMN IF NOT EXISTS secondary_stem TEXT,
  ADD COLUMN IF NOT EXISTS verification_status public.verification_status NOT NULL DEFAULT 'pending_official_notification';

-- 7. Protected Answer Key & Explanation Storage (Admin-only RLS; never exposed before submission)
CREATE TABLE IF NOT EXISTS public.question_answer_keys (
  question_id UUID PRIMARY KEY REFERENCES public.questions (id) ON DELETE CASCADE,
  correct_option_labels TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  structured_answer JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation TEXT,
  verified_answer_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_question_answer_keys_updated_at
  BEFORE UPDATE ON public.question_answer_keys
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Student PYQ Attempts & Bookmarks (strictly separated from mock test_attempts)
CREATE TABLE IF NOT EXISTS public.pyq_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  submitted_answer JSONB NOT NULL,
  is_correct BOOLEAN NOT NULL,
  marks_awarded NUMERIC(4,2) NOT NULL DEFAULT 0,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.pyq_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  is_difficult_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  personal_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_pyq_bookmark UNIQUE (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_pyq_attempts_user_question ON public.pyq_attempts (user_id, question_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_pyq_bookmarks_user ON public.pyq_bookmarks (user_id, is_difficult_flagged);

CREATE TRIGGER trg_pyq_attempts_updated_at
  BEFORE UPDATE ON public.pyq_attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_pyq_bookmarks_updated_at
  BEFORE UPDATE ON public.pyq_bookmarks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
