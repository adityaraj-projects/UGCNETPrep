-- NETPrep Migration 0016: Phase 6 Mock Examination System Schema, Sections & Attempt Immutability
-- Extends existing Phase 2 tables (mock_tests, mock_test_questions, test_attempts, test_answers) without duplicating systems.

-- =========================================================================
-- 1. Extend public.mock_tests with Official Pattern Link, Scheduling & Release Controls
-- =========================================================================

ALTER TABLE public.mock_tests
  ADD COLUMN IF NOT EXISTS exam_pattern_id UUID REFERENCES public.exam_patterns (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS instructions TEXT,
  ADD COLUMN IF NOT EXISTS schedule_mode TEXT NOT NULL DEFAULT 'practice'
    CHECK (schedule_mode IN ('practice', 'scheduled')),
  ADD COLUMN IF NOT EXISTS available_from TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS available_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS answer_release_policy TEXT NOT NULL DEFAULT 'on_submit'
    CHECK (answer_release_policy IN ('on_submit', 'after_window', 'manual_release')),
  ADD COLUMN IF NOT EXISTS answers_released_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_attempts INTEGER CHECK (max_attempts IS NULL OR max_attempts >= 1),
  ADD COLUMN IF NOT EXISTS negative_marking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allow_section_switching BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS use_question_level_marking BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cloned_from_id UUID REFERENCES public.mock_tests (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.mock_tests
  DROP CONSTRAINT IF EXISTS chk_mock_tests_schedule_window;

ALTER TABLE public.mock_tests
  ADD CONSTRAINT chk_mock_tests_schedule_window
  CHECK (
    (available_until IS NULL OR available_from IS NULL OR available_until > available_from)
    AND (schedule_mode <> 'scheduled' OR (available_from IS NOT NULL AND available_until IS NOT NULL))
  );

-- =========================================================================
-- 2. Create public.mock_test_sections (Supports Combined Paper I + Paper II & Sectional Mocks)
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.mock_test_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mock_test_id UUID NOT NULL REFERENCES public.mock_tests (id) ON DELETE CASCADE,
  paper_id UUID REFERENCES public.papers (id) ON DELETE SET NULL,
  paper_number SMALLINT CHECK (paper_number IS NULL OR paper_number IN (1, 2)),
  title TEXT NOT NULL,
  instructions TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  question_count INTEGER NOT NULL DEFAULT 0 CHECK (question_count >= 0),
  positive_mark NUMERIC(5,2) CHECK (positive_mark IS NULL OR positive_mark > 0),
  negative_mark NUMERIC(5,2) CHECK (negative_mark IS NULL OR negative_mark >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_mock_test_sections_updated_at
  BEFORE UPDATE ON public.mock_test_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 3. Extend public.mock_test_questions
-- =========================================================================

ALTER TABLE public.mock_test_questions
  ADD COLUMN IF NOT EXISTS section_id UUID REFERENCES public.mock_test_sections (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS marks_override NUMERIC(5,2) CHECK (marks_override IS NULL OR marks_override > 0),
  ADD COLUMN IF NOT EXISTS negative_marks_override NUMERIC(5,2) CHECK (negative_marks_override IS NULL OR negative_marks_override >= 0);

-- =========================================================================
-- 4. Extend public.test_attempts with Authoritative Expiry & Historical Snapshots
-- =========================================================================

ALTER TABLE public.test_attempts
  ALTER COLUMN total_score TYPE NUMERIC(7,2);

ALTER TABLE public.test_attempts
  ADD COLUMN IF NOT EXISTS attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_marks NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (max_marks >= 0),
  ADD COLUMN IF NOT EXISTS attempted_count INTEGER NOT NULL DEFAULT 0 CHECK (attempted_count >= 0),
  ADD COLUMN IF NOT EXISTS percentage_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (percentage_pct >= 0 AND percentage_pct <= 100),
  ADD COLUMN IF NOT EXISTS current_section_id UUID REFERENCES public.mock_test_sections (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_question_index INTEGER NOT NULL DEFAULT 0 CHECK (current_question_index >= 0),
  ADD COLUMN IF NOT EXISTS pattern_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Allow at most one active in_progress attempt per student per mock test
CREATE UNIQUE INDEX IF NOT EXISTS uq_test_attempts_active_per_user_mock
  ON public.test_attempts (user_id, mock_test_id)
  WHERE status = 'in_progress';

-- =========================================================================
-- 5. Extend public.test_answers for All 7 Formats & NTA 5-State Palette
-- =========================================================================

ALTER TABLE public.test_answers
  ALTER COLUMN marks_awarded TYPE NUMERIC(6,2);

ALTER TABLE public.test_answers
  ADD COLUMN IF NOT EXISTS section_id UUID REFERENCES public.mock_test_sections (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS submitted_answer JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_visited BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_answered BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS answered_at TIMESTAMPTZ;

-- =========================================================================
-- 6. Historical Attempt Immutability Triggers (Strict Lock After First Attempt)
-- =========================================================================

CREATE OR REPLACE FUNCTION public.guard_mock_test_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_attempts BOOLEAN;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT EXISTS (SELECT 1 FROM public.test_attempts WHERE mock_test_id = OLD.id) INTO v_has_attempts;
    IF v_has_attempts THEN
      RAISE EXCEPTION 'Cannot delete a mock test that has student attempts. Archive it instead.';
    END IF;
    RETURN OLD;
  END IF;

  -- UPDATE: check if attempts already exist
  SELECT EXISTS (SELECT 1 FROM public.test_attempts WHERE mock_test_id = OLD.id) INTO v_has_attempts;
  IF NOT v_has_attempts THEN
    RETURN NEW;
  END IF;

  -- Allow controlled non-scoring metadata updates ONLY (status archive/publish, answer_release_policy, answers_released_at, description, instructions)
  IF (
    NEW.exam_cycle_id IS DISTINCT FROM OLD.exam_cycle_id
    OR NEW.exam_pattern_id IS DISTINCT FROM OLD.exam_pattern_id
    OR NEW.paper_id IS DISTINCT FROM OLD.paper_id
    OR NEW.subject_id IS DISTINCT FROM OLD.subject_id
    OR NEW.unit_id IS DISTINCT FROM OLD.unit_id
    OR NEW.topic_id IS DISTINCT FROM OLD.topic_id
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.test_mode IS DISTINCT FROM OLD.test_mode
    OR NEW.duration_minutes IS DISTINCT FROM OLD.duration_minutes
    OR NEW.total_marks IS DISTINCT FROM OLD.total_marks
    OR NEW.positive_mark IS DISTINCT FROM OLD.positive_mark
    OR NEW.negative_mark IS DISTINCT FROM OLD.negative_mark
    OR NEW.negative_marking_enabled IS DISTINCT FROM OLD.negative_marking_enabled
    OR NEW.use_question_level_marking IS DISTINCT FROM OLD.use_question_level_marking
    OR NEW.allow_section_switching IS DISTINCT FROM OLD.allow_section_switching
    OR NEW.shuffle_questions IS DISTINCT FROM OLD.shuffle_questions
    OR NEW.schedule_mode IS DISTINCT FROM OLD.schedule_mode
    OR NEW.available_from IS DISTINCT FROM OLD.available_from
    OR NEW.available_until IS DISTINCT FROM OLD.available_until
    OR NEW.max_attempts IS DISTINCT FROM OLD.max_attempts
  ) THEN
    RAISE EXCEPTION 'Mock test scoring, duration, schedule window, and pattern cannot be altered after attempts exist. Clone the mock test to create an editable version.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_mock_child_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mock_id UUID := COALESCE(NEW.mock_test_id, OLD.mock_test_id);
  v_has_attempts BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.test_attempts WHERE mock_test_id = v_mock_id) INTO v_has_attempts;
  IF v_has_attempts THEN
    RAISE EXCEPTION 'Cannot modify mock test sections or question membership after student attempts exist. Clone the mock test instead.';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_mock_test_immutability ON public.mock_tests;
CREATE TRIGGER trg_guard_mock_test_immutability
  BEFORE UPDATE OR DELETE ON public.mock_tests
  FOR EACH ROW EXECUTE FUNCTION public.guard_mock_test_immutability();

DROP TRIGGER IF EXISTS trg_guard_mock_sections_immutability ON public.mock_test_sections;
CREATE TRIGGER trg_guard_mock_sections_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.mock_test_sections
  FOR EACH ROW EXECUTE FUNCTION public.guard_mock_child_immutability();

DROP TRIGGER IF EXISTS trg_guard_mock_questions_immutability ON public.mock_test_questions;
CREATE TRIGGER trg_guard_mock_questions_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.mock_test_questions
  FOR EACH ROW EXECUTE FUNCTION public.guard_mock_child_immutability();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_mock_tests_schedule
  ON public.mock_tests (status, schedule_mode, available_from, available_until);
CREATE INDEX IF NOT EXISTS idx_mock_test_sections_mock
  ON public.mock_test_sections (mock_test_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_mock_test_questions_mock_order
  ON public.mock_test_questions (mock_test_id, section_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_test_attempts_user_status
  ON public.test_attempts (user_id, mock_test_id, status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_test_answers_attempt_section
  ON public.test_answers (attempt_id, section_id);
