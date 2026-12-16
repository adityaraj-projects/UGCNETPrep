-- NETPrep Migration 0001: Extensions, Domain Enums, and Shared Trigger Functions

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Extensible role enum: active initial roles (super_admin, admin, student) + future roles
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM (
      'super_admin',
      'admin',
      'student',
      'manager',
      'content_editor'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'content_status') THEN
    CREATE TYPE public.content_status AS ENUM (
      'draft',
      'review',
      'published',
      'archived'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_status') THEN
    CREATE TYPE public.verification_status AS ENUM (
      'verified_official',
      'pending_official_notification',
      'under_review',
      'archived',
      'educational_guidance'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'topic_mastery_status') THEN
    CREATE TYPE public.topic_mastery_status AS ENUM (
      'not_started',
      'in_progress',
      'completed',
      'needs_revision',
      'mastered'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'question_type') THEN
    CREATE TYPE public.question_type AS ENUM (
      'single_correct',
      'multiple_correct',
      'assertion_reason',
      'match_following',
      'statement_based',
      'comprehension',
      'data_interpretation'
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;
