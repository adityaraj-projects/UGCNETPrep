-- NETPrep Migration 0012: Phase 5 Question Bank Architecture & MCQ Practice Engine

-- 1. Extend questions with source_type, cycle, evaluation mode & difficulty levels
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_difficulty_level_check;

ALTER TABLE public.questions
  ADD CONSTRAINT questions_difficulty_level_check
  CHECK (difficulty_level IN ('easy', 'moderate', 'difficult', 'advanced_jrf', 'hard'));

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS exam_cycle_id UUID REFERENCES public.exam_cycles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'admin_created'
    CHECK (source_type IN ('official_pyq', 'verified_practice', 'admin_created', 'curated_learning', 'ai_generated_draft')),
  ADD COLUMN IF NOT EXISTS evaluation_mode TEXT NOT NULL DEFAULT 'all_or_nothing'
    CHECK (evaluation_mode IN ('all_or_nothing', 'partial_credit')),
  ADD COLUMN IF NOT EXISTS numerical_tolerance NUMERIC(8,4) NOT NULL DEFAULT 0 CHECK (numerical_tolerance >= 0),
  ADD COLUMN IF NOT EXISTS duplicated_from_id UUID REFERENCES public.questions (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_questions_source_difficulty
  ON public.questions (source_type, difficulty_level, question_type, status);

-- 2. Practice Sessions (strictly separate from Phase 6 mock test_attempts)
CREATE TABLE IF NOT EXISTS public.practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  practice_mode TEXT NOT NULL CHECK (
    practice_mode IN ('topic', 'unit', 'paper', 'mixed', 'daily', 'custom', 'weak_topic', 'revision')
  ),
  title TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  reveal_policy TEXT NOT NULL DEFAULT 'on_submit' CHECK (reveal_policy IN ('immediate', 'on_submit')),
  is_timed BOOLEAN NOT NULL DEFAULT FALSE,
  time_limit_seconds INTEGER CHECK (time_limit_seconds IS NULL OR time_limit_seconds >= 60),
  expires_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'submitted', 'expired')),
  total_questions INTEGER NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
  attempted_count INTEGER NOT NULL DEFAULT 0 CHECK (attempted_count >= 0),
  correct_count INTEGER NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
  unattempted_count INTEGER NOT NULL DEFAULT 0 CHECK (unattempted_count >= 0),
  marks_obtained NUMERIC(7,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(7,2) NOT NULL DEFAULT 0,
  accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (accuracy_pct >= 0 AND accuracy_pct <= 100),
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.practice_session_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.practice_sessions (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_marked_for_review BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_practice_session_question UNIQUE (session_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.practice_session_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.practice_sessions (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  submitted_answer JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_answered BOOLEAN NOT NULL DEFAULT FALSE,
  is_marked_for_review BOOLEAN NOT NULL DEFAULT FALSE,
  is_correct BOOLEAN,
  marks_awarded NUMERIC(5,2) NOT NULL DEFAULT 0,
  response_time_seconds INTEGER NOT NULL DEFAULT 0 CHECK (response_time_seconds >= 0),
  answered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_practice_session_answer UNIQUE (session_id, question_id)
);

-- 3. Unified Question Bookmarks, Difficult Flags, Personal Notes & Revision List
CREATE TABLE IF NOT EXISTS public.question_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions (id) ON DELETE CASCADE,
  is_bookmarked BOOLEAN NOT NULL DEFAULT TRUE,
  is_difficult_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  in_revision_list BOOLEAN NOT NULL DEFAULT FALSE,
  personal_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_question_bookmark_user UNIQUE (user_id, question_id)
);

-- 4. Student Practice Preferences (Daily Target, Default Reveal & Difficulty)
CREATE TABLE IF NOT EXISTS public.student_practice_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  daily_question_target INTEGER NOT NULL DEFAULT 20 CHECK (daily_question_target BETWEEN 5 AND 200),
  preferred_reveal_policy TEXT NOT NULL DEFAULT 'on_submit' CHECK (preferred_reveal_policy IN ('immediate', 'on_submit')),
  preferred_difficulty TEXT NOT NULL DEFAULT 'all' CHECK (preferred_difficulty IN ('all', 'easy', 'moderate', 'difficult', 'advanced_jrf')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Question Bulk Import History & Invalid Row Logs
CREATE TABLE IF NOT EXISTS public.question_import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  format TEXT NOT NULL CHECK (format IN ('csv', 'json')),
  target_paper_id UUID REFERENCES public.papers (id) ON DELETE SET NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  duplicate_rows INTEGER NOT NULL DEFAULT 0,
  invalid_rows INTEGER NOT NULL DEFAULT 0,
  imported_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'partial', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.question_import_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.question_import_jobs (id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  row_summary TEXT NOT NULL,
  error_reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_status ON public.practice_sessions (user_id, status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_session_questions_session ON public.practice_session_questions (session_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_practice_session_answers_user ON public.practice_session_answers (user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_question_bookmarks_user ON public.question_bookmarks (user_id, is_bookmarked, in_revision_list);
CREATE INDEX IF NOT EXISTS idx_question_import_jobs_created ON public.question_import_jobs (created_at DESC);

-- Updated-at triggers
CREATE TRIGGER trg_practice_sessions_updated_at BEFORE UPDATE ON public.practice_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_practice_session_answers_updated_at BEFORE UPDATE ON public.practice_session_answers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_question_bookmarks_updated_at BEFORE UPDATE ON public.question_bookmarks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_student_practice_preferences_updated_at BEFORE UPDATE ON public.student_practice_preferences FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
