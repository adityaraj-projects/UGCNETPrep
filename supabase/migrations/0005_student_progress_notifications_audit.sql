-- NETPrep Migration 0005: Student Progress, Notifications, and Admin Audit Logs

CREATE TABLE IF NOT EXISTS public.student_topic_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.syllabus_topics (id) ON DELETE CASCADE,
  status public.topic_mastery_status NOT NULL DEFAULT 'not_started',
  concept_read_ratio NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (concept_read_ratio >= 0 AND concept_read_ratio <= 1),
  video_watched_ratio NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (video_watched_ratio >= 0 AND video_watched_ratio <= 1),
  practice_accuracy_ratio NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (practice_accuracy_ratio >= 0 AND practice_accuracy_ratio <= 1),
  pyq_solved_ratio NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (pyq_solved_ratio >= 0 AND pyq_solved_ratio <= 1),
  revision_completed_ratio NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (revision_completed_ratio >= 0 AND revision_completed_ratio <= 1),
  completion_pct SMALLINT NOT NULL DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100),
  last_studied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_student_topic_progress UNIQUE (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.student_paper_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  paper_id UUID NOT NULL REFERENCES public.papers (id) ON DELETE CASCADE,
  syllabus_completion_pct SMALLINT NOT NULL DEFAULT 0 CHECK (syllabus_completion_pct BETWEEN 0 AND 100),
  exam_readiness_pct SMALLINT NOT NULL DEFAULT 0 CHECK (exam_readiness_pct BETWEEN 0 AND 100),
  pyqs_solved INTEGER NOT NULL DEFAULT 0 CHECK (pyqs_solved >= 0),
  average_accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (average_accuracy_pct >= 0 AND average_accuracy_pct <= 100),
  last_computed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_student_paper_progress UNIQUE (user_id, paper_id)
);

CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  paper_id UUID REFERENCES public.papers (id) ON DELETE SET NULL,
  unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE SET NULL,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('reading', 'video', 'pyq', 'mock', 'revision')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 720),
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  ended_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.student_weak_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.syllabus_topics (id) ON DELETE CASCADE,
  accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (accuracy_pct >= 0 AND accuracy_pct <= 100),
  attempts_count INTEGER NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
  recommended_action TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_student_weak_topic UNIQUE (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.revision_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions (id) ON DELETE CASCADE,
  scheduled_for DATE NOT NULL,
  interval_days INTEGER NOT NULL DEFAULT 3 CHECK (interval_days >= 1),
  completed_at TIMESTAMPTZ,
  pre_revision_accuracy NUMERIC(5,2),
  post_revision_accuracy NUMERIC(5,2),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'overdue', 'skipped')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.study_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  paper_label TEXT NOT NULL CHECK (paper_label IN ('Paper 1', 'Paper 2', 'Mixed')),
  unit_label TEXT NOT NULL,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('reading', 'video', 'pyq', 'mock', 'revision')),
  estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes BETWEEN 10 AND 360),
  completed_minutes INTEGER NOT NULL DEFAULT 0 CHECK (completed_minutes >= 0),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  target_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('official_nta', 'exam_update', 'study_reminder', 'mock_announcement', 'new_material', 'revision_alert')),
  verification_status public.verification_status NOT NULL DEFAULT 'educational_guidance',
  source_label TEXT,
  target_audience TEXT NOT NULL DEFAULT 'all_students' CHECK (target_audience IN ('all_students', 'admins', 'specific_users')),
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  notification_id UUID NOT NULL REFERENCES public.notifications (id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_user_notification UNIQUE (user_id, notification_id)
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  actor_role public.app_role NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.content_approval_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  from_status public.content_status,
  to_status public.content_status NOT NULL,
  reviewer_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_student_topic_progress_user ON public.student_topic_progress (user_id, status);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user ON public.study_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_revision_schedules_user ON public.revision_schedules (user_id, scheduled_for, status);
CREATE INDEX IF NOT EXISTS idx_study_targets_user_date ON public.study_targets (user_id, target_date);
CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON public.user_notifications (user_id, is_read, is_archived);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created ON public.admin_activity_logs (created_at DESC);

-- Updated-at triggers
CREATE TRIGGER trg_student_topic_progress_updated_at BEFORE UPDATE ON public.student_topic_progress FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_student_paper_progress_updated_at BEFORE UPDATE ON public.student_paper_progress FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_study_sessions_updated_at BEFORE UPDATE ON public.study_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_student_weak_topics_updated_at BEFORE UPDATE ON public.student_weak_topics FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_revision_schedules_updated_at BEFORE UPDATE ON public.revision_schedules FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_study_targets_updated_at BEFORE UPDATE ON public.study_targets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_notifications_updated_at BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_user_notifications_updated_at BEFORE UPDATE ON public.user_notifications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
