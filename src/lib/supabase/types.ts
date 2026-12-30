/**
 * Supabase Database TypeScript Contract (Phase 2 Migration Mirror)
 *
 * NOTE: Supabase CLI is not linked to a live project in this environment yet.
 * Regenerate this file from your live project using:
 *   npx supabase gen types typescript --project-id <PROJECT_ID> --schema public > src/lib/supabase/types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AppRoleDb = 'super_admin' | 'admin' | 'student' | 'manager' | 'content_editor';
export type ContentStatusDb = 'draft' | 'review' | 'published' | 'archived';
export type VerificationStatusDb =
  | 'verified_official'
  | 'pending_official_notification'
  | 'under_review'
  | 'archived'
  | 'educational_guidance';

export type TopicMasteryStatusDb =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'needs_revision'
  | 'mastered';

export type QuestionSourceTypeDb =
  | 'official_pyq'
  | 'verified_practice'
  | 'admin_created'
  | 'curated_learning'
  | 'ai_generated_draft';

export type QuestionDifficultyDb =
  | 'easy'
  | 'moderate'
  | 'difficult'
  | 'advanced_jrf'
  | 'hard';

export type MockTestModeDb =
  | 'paper_1'
  | 'paper_2'
  | 'full_length'
  | 'unit_test'
  | 'topic_test'
  | 'pyq_mock'
  | 'custom';

export type MockScheduleModeDb = 'practice' | 'scheduled';
export type AnswerReleasePolicyDb = 'on_submit' | 'after_window' | 'manual_release';
export type TestAttemptStatusDb = 'in_progress' | 'submitted' | 'auto_submitted' | 'abandoned';

export type PracticeModeDb =
  | 'topic'
  | 'unit'
  | 'paper'
  | 'mixed'
  | 'daily'
  | 'custom'
  | 'weak_topic'
  | 'revision';

export type QuestionTypeDb =
  | 'single_correct'
  | 'multiple_correct'
  | 'assertion_reason'
  | 'match_following'
  | 'statement_based'
  | 'comprehension'
  | 'data_interpretation'
  | 'sequence_ordering'
  | 'numerical';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          target_cycle: string;
          paper2_subject_id: string | null;
          paper2_subject_name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          avatar_url?: string | null;
          target_cycle?: string;
          paper2_subject_id?: string | null;
          paper2_subject_name?: string;
          is_active?: boolean;
        };
        Update: {
          full_name?: string;
          avatar_url?: string | null;
          target_cycle?: string;
          paper2_subject_id?: string | null;
          paper2_subject_name?: string;
          is_active?: boolean;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: AppRoleDb;
          assigned_by: string | null;
          assigned_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role?: AppRoleDb;
          assigned_by?: string | null;
        };
        Update: {
          role?: AppRoleDb;
          assigned_by?: string | null;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          theme: 'light' | 'dark' | 'system';
          daily_study_target_minutes: number;
          preferred_language: string;
          progress_weights: Json;
          spaced_intervals_days: number[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          theme?: 'light' | 'dark' | 'system';
          daily_study_target_minutes?: number;
          preferred_language?: string;
          progress_weights?: Json;
          spaced_intervals_days?: number[];
        };
        Update: {
          theme?: 'light' | 'dark' | 'system';
          daily_study_target_minutes?: number;
          preferred_language?: string;
          progress_weights?: Json;
          spaced_intervals_days?: number[];
        };
        Relationships: [];
      };
      official_sources: {
        Row: {
          id: string;
          organization: string;
          title: string;
          url: string;
          document_type: string;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization: string;
          title: string;
          url: string;
          document_type?: string;
          notes?: string | null;
          created_by?: string | null;
        };
        Update: {
          organization?: string;
          title?: string;
          url?: string;
          document_type?: string;
          notes?: string | null;
        };
        Relationships: [];
      };
      exam_cycles: {
        Row: {
          id: string;
          code: string;
          name: string;
          exam_year: number;
          status: ContentStatusDb;
          verification_status: VerificationStatusDb;
          application_start: string | null;
          application_end: string | null;
          exam_start_date: string | null;
          exam_end_date: string | null;
          is_dates_confirmed: boolean;
          official_source_id: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          exam_year: number;
          status?: ContentStatusDb;
          verification_status?: VerificationStatusDb;
          application_start?: string | null;
          application_end?: string | null;
          exam_start_date?: string | null;
          exam_end_date?: string | null;
          is_dates_confirmed?: boolean;
          official_source_id?: string | null;
          created_by?: string | null;
        };
        Update: {
          code?: string;
          name?: string;
          exam_year?: number;
          status?: ContentStatusDb;
          verification_status?: VerificationStatusDb;
          application_start?: string | null;
          application_end?: string | null;
          exam_start_date?: string | null;
          exam_end_date?: string | null;
          is_dates_confirmed?: boolean;
          official_source_id?: string | null;
        };
        Relationships: [];
      };
      exam_subjects: {
        Row: {
          id: string;
          subject_code: string;
          name: string;
          paper_number: number;
          is_default_paper1: boolean;
          is_configurable: boolean;
          description: string | null;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_code: string;
          name: string;
          paper_number: number;
          is_default_paper1?: boolean;
          is_configurable?: boolean;
          description?: string | null;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          subject_code?: string;
          name?: string;
          paper_number?: number;
          is_default_paper1?: boolean;
          is_configurable?: boolean;
          description?: string | null;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      exam_information: {
        Row: {
          id: string;
          exam_cycle_id: string;
          official_source_id: string | null;
          category: string;
          title: string;
          description: string;
          official_source_url: string;
          source_organization: string;
          publication_date: string | null;
          last_verified_date: string;
          relevant_exam_date: string | null;
          verification_status: VerificationStatusDb;
          content_status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id: string;
          official_source_id?: string | null;
          category: string;
          title: string;
          description: string;
          official_source_url: string;
          source_organization?: string;
          publication_date?: string | null;
          last_verified_date?: string;
          relevant_exam_date?: string | null;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string;
          official_source_id?: string | null;
          category?: string;
          title?: string;
          description?: string;
          official_source_url?: string;
          source_organization?: string;
          publication_date?: string | null;
          last_verified_date?: string;
          relevant_exam_date?: string | null;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
        };
        Relationships: [];
      };
      exam_notifications: {
        Row: {
          id: string;
          exam_cycle_id: string;
          official_source_id: string | null;
          title: string;
          summary: string;
          category: string;
          official_url: string | null;
          publication_date: string | null;
          last_verified_date: string;
          expires_at: string | null;
          verification_status: VerificationStatusDb;
          content_status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id: string;
          official_source_id?: string | null;
          title: string;
          summary: string;
          category: string;
          official_url?: string | null;
          publication_date?: string | null;
          last_verified_date?: string;
          expires_at?: string | null;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string;
          official_source_id?: string | null;
          title?: string;
          summary?: string;
          category?: string;
          official_url?: string | null;
          publication_date?: string | null;
          last_verified_date?: string;
          expires_at?: string | null;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
        };
        Relationships: [];
      };
      papers: {
        Row: {
          id: string;
          exam_cycle_id: string;
          subject_id: string;
          paper_number: number;
          code: string;
          title: string;
          description: string | null;
          total_questions: number | null;
          total_marks: number | null;
          duration_minutes: number | null;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id: string;
          subject_id: string;
          paper_number: number;
          code: string;
          title: string;
          description?: string | null;
          total_questions?: number | null;
          total_marks?: number | null;
          duration_minutes?: number | null;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string;
          subject_id?: string;
          paper_number?: number;
          code?: string;
          title?: string;
          description?: string | null;
          total_questions?: number | null;
          total_marks?: number | null;
          duration_minutes?: number | null;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      syllabus_units: {
        Row: {
          id: string;
          paper_id: string;
          unit_number: number;
          title: string;
          description: string | null;
          learning_objectives: string | null;
          estimated_hours: number;
          difficulty_level: 'foundational' | 'moderate' | 'advanced';
          sort_order: number;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          paper_id: string;
          unit_number: number;
          title: string;
          description?: string | null;
          learning_objectives?: string | null;
          estimated_hours?: number;
          difficulty_level?: 'foundational' | 'moderate' | 'advanced';
          sort_order?: number;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          paper_id?: string;
          unit_number?: number;
          title?: string;
          description?: string | null;
          learning_objectives?: string | null;
          estimated_hours?: number;
          difficulty_level?: 'foundational' | 'moderate' | 'advanced';
          sort_order?: number;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      syllabus_topics: {
        Row: {
          id: string;
          unit_id: string;
          topic_code: string | null;
          title: string;
          description: string | null;
          learning_objectives: string | null;
          estimated_minutes: number;
          difficulty_level: 'foundational' | 'moderate' | 'advanced';
          sort_order: number;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          unit_id: string;
          topic_code?: string | null;
          title: string;
          description?: string | null;
          learning_objectives?: string | null;
          estimated_minutes?: number;
          difficulty_level?: 'foundational' | 'moderate' | 'advanced';
          sort_order?: number;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          unit_id?: string;
          topic_code?: string | null;
          title?: string;
          description?: string | null;
          learning_objectives?: string | null;
          estimated_minutes?: number;
          difficulty_level?: 'foundational' | 'moderate' | 'advanced';
          sort_order?: number;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      syllabus_subtopics: {
        Row: {
          id: string;
          topic_id: string;
          title: string;
          description: string | null;
          study_notes_summary: string | null;
          estimated_minutes: number;
          sort_order: number;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic_id: string;
          title: string;
          description?: string | null;
          study_notes_summary?: string | null;
          estimated_minutes?: number;
          sort_order?: number;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          topic_id?: string;
          title?: string;
          description?: string | null;
          study_notes_summary?: string | null;
          estimated_minutes?: number;
          sort_order?: number;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          exam_cycle_id: string | null;
          title: string;
          message: string;
          category: string;
          verification_status: VerificationStatusDb;
          content_status: ContentStatusDb;
          source_label: string | null;
          target_audience: string;
          scheduled_for: string | null;
          expires_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id?: string | null;
          title: string;
          message: string;
          category: string;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
          source_label?: string | null;
          target_audience?: string;
          scheduled_for?: string | null;
          expires_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string | null;
          title?: string;
          message?: string;
          category?: string;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
          source_label?: string | null;
          target_audience?: string;
          scheduled_for?: string | null;
          expires_at?: string | null;
        };
        Relationships: [];
      };
      eligibility_criteria: {
        Row: {
          id: string;
          exam_cycle_id: string;
          official_source_id: string | null;
          criterion_type: string;
          title: string;
          description: string;
          applicable_conditions: string | null;
          min_marks_pct: number | null;
          jrf_max_age_years: number | null;
          relaxation_summary: string | null;
          official_source_url: string | null;
          source_organization: string;
          publication_date: string | null;
          last_verified_date: string;
          verification_status: VerificationStatusDb;
          content_status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id: string;
          official_source_id?: string | null;
          criterion_type: string;
          title: string;
          description: string;
          applicable_conditions?: string | null;
          min_marks_pct?: number | null;
          jrf_max_age_years?: number | null;
          relaxation_summary?: string | null;
          official_source_url?: string | null;
          source_organization?: string;
          publication_date?: string | null;
          last_verified_date?: string;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string;
          official_source_id?: string | null;
          criterion_type?: string;
          title?: string;
          description?: string;
          applicable_conditions?: string | null;
          min_marks_pct?: number | null;
          jrf_max_age_years?: number | null;
          relaxation_summary?: string | null;
          official_source_url?: string | null;
          source_organization?: string;
          publication_date?: string | null;
          last_verified_date?: string;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
        };
        Relationships: [];
      };
      exam_patterns: {
        Row: {
          id: string;
          exam_cycle_id: string;
          subject_id: string | null;
          official_source_id: string | null;
          paper_number: number;
          title: string;
          exam_mode: string;
          duration_minutes: number | null;
          question_count: number | null;
          max_marks: number | null;
          positive_mark: number | null;
          negative_marking_enabled: boolean;
          negative_mark_value: number;
          marking_scheme_summary: string;
          official_source_url: string;
          source_organization: string;
          publication_date: string | null;
          last_verified_date: string;
          verification_status: VerificationStatusDb;
          content_status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id: string;
          subject_id?: string | null;
          official_source_id?: string | null;
          paper_number: number;
          title: string;
          exam_mode?: string;
          duration_minutes?: number | null;
          question_count?: number | null;
          max_marks?: number | null;
          positive_mark?: number | null;
          negative_marking_enabled?: boolean;
          negative_mark_value?: number;
          marking_scheme_summary: string;
          official_source_url: string;
          source_organization?: string;
          publication_date?: string | null;
          last_verified_date?: string;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string;
          subject_id?: string | null;
          official_source_id?: string | null;
          paper_number?: number;
          title?: string;
          exam_mode?: string;
          duration_minutes?: number | null;
          question_count?: number | null;
          max_marks?: number | null;
          positive_mark?: number | null;
          negative_marking_enabled?: boolean;
          negative_mark_value?: number;
          marking_scheme_summary?: string;
          official_source_url?: string;
          source_organization?: string;
          publication_date?: string | null;
          last_verified_date?: string;
          verification_status?: VerificationStatusDb;
          content_status?: ContentStatusDb;
        };
        Relationships: [];
      };
      student_topic_progress: {
        Row: {
          id: string;
          user_id: string;
          topic_id: string;
          status: TopicMasteryStatusDb;
          concept_read_ratio: number;
          video_watched_ratio: number;
          practice_accuracy_ratio: number;
          pyq_solved_ratio: number;
          revision_completed_ratio: number;
          completion_pct: number;
          personal_notes: string | null;
          completed_at: string | null;
          last_revised_at: string | null;
          confidence_level: number;
          is_weak_flagged: boolean;
          last_studied_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          topic_id: string;
          status?: TopicMasteryStatusDb;
          concept_read_ratio?: number;
          video_watched_ratio?: number;
          practice_accuracy_ratio?: number;
          pyq_solved_ratio?: number;
          revision_completed_ratio?: number;
          completion_pct?: number;
          personal_notes?: string | null;
          completed_at?: string | null;
          last_revised_at?: string | null;
          confidence_level?: number;
          is_weak_flagged?: boolean;
          last_studied_at?: string | null;
        };
        Update: {
          status?: TopicMasteryStatusDb;
          concept_read_ratio?: number;
          video_watched_ratio?: number;
          practice_accuracy_ratio?: number;
          pyq_solved_ratio?: number;
          revision_completed_ratio?: number;
          completion_pct?: number;
          personal_notes?: string | null;
          completed_at?: string | null;
          last_revised_at?: string | null;
          confidence_level?: number;
          is_weak_flagged?: boolean;
          last_studied_at?: string | null;
        };
        Relationships: [];
      };
      student_subtopic_progress: {
        Row: {
          id: string;
          user_id: string;
          subtopic_id: string;
          status: TopicMasteryStatusDb;
          personal_notes: string | null;
          completed_at: string | null;
          last_revised_at: string | null;
          confidence_level: number;
          is_weak_flagged: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          subtopic_id: string;
          status?: TopicMasteryStatusDb;
          personal_notes?: string | null;
          completed_at?: string | null;
          last_revised_at?: string | null;
          confidence_level?: number;
          is_weak_flagged?: boolean;
        };
        Update: {
          status?: TopicMasteryStatusDb;
          personal_notes?: string | null;
          completed_at?: string | null;
          last_revised_at?: string | null;
          confidence_level?: number;
          is_weak_flagged?: boolean;
        };
        Relationships: [];
      };
      user_notifications: {
        Row: {
          id: string;
          user_id: string;
          notification_id: string;
          is_read: boolean;
          read_at: string | null;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          notification_id: string;
          is_read?: boolean;
          read_at?: string | null;
          is_archived?: boolean;
        };
        Update: {
          is_read?: boolean;
          read_at?: string | null;
          is_archived?: boolean;
        };
        Relationships: [];
      };
      admin_activity_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_role: AppRoleDb;
          action: string;
          entity_type: string;
          entity_id: string | null;
          summary: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          actor_role: AppRoleDb;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          summary: string;
          metadata?: Json;
        };
        Update: never;
        Relationships: [];
      };
      material_categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
        };
        Update: {
          name?: string;
          slug?: string;
          description?: string | null;
        };
        Relationships: [];
      };
      study_materials: {
        Row: {
          id: string;
          category_id: string | null;
          exam_cycle_id: string | null;
          subject_id: string | null;
          paper_id: string;
          unit_id: string | null;
          topic_id: string | null;
          subtopic_id: string | null;
          title: string;
          description: string | null;
          material_type: string;
          file_type: string;
          file_size_bytes: number | null;
          language: string;
          total_pages: number | null;
          storage_path: string | null;
          external_url: string | null;
          is_downloadable: boolean;
          visibility: 'public' | 'authenticated' | 'admin_only';
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id?: string | null;
          exam_cycle_id?: string | null;
          subject_id?: string | null;
          paper_id: string;
          unit_id?: string | null;
          topic_id?: string | null;
          subtopic_id?: string | null;
          title: string;
          description?: string | null;
          material_type: string;
          file_type?: string;
          file_size_bytes?: number | null;
          language?: string;
          total_pages?: number | null;
          storage_path?: string | null;
          external_url?: string | null;
          is_downloadable?: boolean;
          visibility?: 'public' | 'authenticated' | 'admin_only';
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          category_id?: string | null;
          exam_cycle_id?: string | null;
          subject_id?: string | null;
          paper_id?: string;
          unit_id?: string | null;
          topic_id?: string | null;
          subtopic_id?: string | null;
          title?: string;
          description?: string | null;
          material_type?: string;
          file_type?: string;
          file_size_bytes?: number | null;
          language?: string;
          total_pages?: number | null;
          storage_path?: string | null;
          external_url?: string | null;
          is_downloadable?: boolean;
          visibility?: 'public' | 'authenticated' | 'admin_only';
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      material_reading_progress: {
        Row: {
          id: string;
          user_id: string;
          material_id: string;
          last_opened_page: number;
          total_pages: number | null;
          progress_pct: number;
          is_completed: boolean;
          last_accessed_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          material_id: string;
          last_opened_page?: number;
          total_pages?: number | null;
          progress_pct?: number;
          is_completed?: boolean;
          last_accessed_at?: string;
        };
        Update: {
          last_opened_page?: number;
          total_pages?: number | null;
          progress_pct?: number;
          is_completed?: boolean;
          last_accessed_at?: string;
        };
        Relationships: [];
      };
      material_bookmarks: {
        Row: {
          id: string;
          user_id: string;
          material_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          material_id: string;
        };
        Update: never;
        Relationships: [];
      };
      youtube_resources: {
        Row: {
          id: string;
          paper_id: string;
          subject_id: string | null;
          unit_id: string | null;
          topic_id: string | null;
          subtopic_id: string | null;
          title: string;
          youtube_url: string;
          youtube_video_id: string;
          playlist_id: string | null;
          playlist_title: string | null;
          lecture_sequence: number;
          thumbnail_url: string | null;
          channel_name: string | null;
          faculty_name: string | null;
          duration_seconds: number | null;
          language: string;
          description: string | null;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          paper_id: string;
          subject_id?: string | null;
          unit_id?: string | null;
          topic_id?: string | null;
          subtopic_id?: string | null;
          title: string;
          youtube_url: string;
          youtube_video_id: string;
          playlist_id?: string | null;
          playlist_title?: string | null;
          lecture_sequence?: number;
          thumbnail_url?: string | null;
          channel_name?: string | null;
          faculty_name?: string | null;
          duration_seconds?: number | null;
          language?: string;
          description?: string | null;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          paper_id?: string;
          subject_id?: string | null;
          unit_id?: string | null;
          topic_id?: string | null;
          subtopic_id?: string | null;
          title?: string;
          youtube_url?: string;
          youtube_video_id?: string;
          playlist_id?: string | null;
          playlist_title?: string | null;
          lecture_sequence?: number;
          thumbnail_url?: string | null;
          channel_name?: string | null;
          faculty_name?: string | null;
          duration_seconds?: number | null;
          language?: string;
          description?: string | null;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      video_learning_progress: {
        Row: {
          id: string;
          user_id: string;
          video_id: string;
          opened_count: number;
          last_watched_at: string;
          is_completed: boolean;
          completed_at: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          video_id: string;
          opened_count?: number;
          last_watched_at?: string;
          is_completed?: boolean;
          completed_at?: string | null;
          notes?: string | null;
        };
        Update: {
          opened_count?: number;
          last_watched_at?: string;
          is_completed?: boolean;
          completed_at?: string | null;
          notes?: string | null;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string;
          question_bank_id: string | null;
          exam_cycle_id: string | null;
          paper_id: string;
          subject_id: string | null;
          unit_id: string | null;
          topic_id: string | null;
          subtopic_id: string | null;
          question_type: QuestionTypeDb;
          source_type: QuestionSourceTypeDb;
          stem: string;
          secondary_stem: string | null;
          passage_text: string | null;
          match_right_labels?: string[] | null;
          difficulty_level: QuestionDifficultyDb;
          marks: number;
          negative_marks: number;
          evaluation_mode: 'all_or_nothing' | 'partial_credit';
          numerical_tolerance: number;
          duplicated_from_id: string | null;
          language: string;
          explanation: string | null;
          source_reference: string | null;
          verification_status: VerificationStatusDb;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question_bank_id?: string | null;
          exam_cycle_id?: string | null;
          paper_id: string;
          subject_id?: string | null;
          unit_id?: string | null;
          topic_id?: string | null;
          subtopic_id?: string | null;
          question_type?: QuestionTypeDb;
          source_type?: QuestionSourceTypeDb;
          stem: string;
          secondary_stem?: string | null;
          passage_text?: string | null;
          match_right_labels?: string[] | null;
          difficulty_level?: QuestionDifficultyDb;
          marks?: number;
          negative_marks?: number;
          evaluation_mode?: 'all_or_nothing' | 'partial_credit';
          numerical_tolerance?: number;
          duplicated_from_id?: string | null;
          language?: string;
          explanation?: string | null;
          source_reference?: string | null;
          verification_status?: VerificationStatusDb;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          question_bank_id?: string | null;
          exam_cycle_id?: string | null;
          paper_id?: string;
          subject_id?: string | null;
          unit_id?: string | null;
          topic_id?: string | null;
          subtopic_id?: string | null;
          question_type?: QuestionTypeDb;
          source_type?: QuestionSourceTypeDb;
          stem?: string;
          secondary_stem?: string | null;
          passage_text?: string | null;
          match_right_labels?: string[] | null;
          difficulty_level?: QuestionDifficultyDb;
          marks?: number;
          negative_marks?: number;
          evaluation_mode?: 'all_or_nothing' | 'partial_credit';
          numerical_tolerance?: number;
          duplicated_from_id?: string | null;
          language?: string;
          explanation?: string | null;
          source_reference?: string | null;
          verification_status?: VerificationStatusDb;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      question_options: {
        Row: {
          id: string;
          question_id: string;
          option_label: string;
          option_text: string;
          match_pair_key: string | null;
          is_correct: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          option_label: string;
          option_text: string;
          match_pair_key?: string | null;
          is_correct?: boolean;
          sort_order?: number;
        };
        Update: {
          option_label?: string;
          option_text?: string;
          match_pair_key?: string | null;
          is_correct?: boolean;
          sort_order?: number;
        };
        Relationships: [];
      };
      question_answer_keys: {
        Row: {
          question_id: string;
          correct_option_labels: string[];
          structured_answer: Json;
          explanation: string | null;
          verified_answer_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          question_id: string;
          correct_option_labels?: string[];
          structured_answer?: Json;
          explanation?: string | null;
          verified_answer_key?: string | null;
        };
        Update: {
          correct_option_labels?: string[];
          structured_answer?: Json;
          explanation?: string | null;
          verified_answer_key?: string | null;
        };
        Relationships: [];
      };
      previous_year_questions: {
        Row: {
          id: string;
          question_id: string;
          exam_cycle_id: string | null;
          exam_year: number;
          shift_label: string | null;
          question_paper_code: string | null;
          official_question_number: number | null;
          verified_answer_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          exam_cycle_id?: string | null;
          exam_year: number;
          shift_label?: string | null;
          question_paper_code?: string | null;
          official_question_number?: number | null;
          verified_answer_key?: string | null;
        };
        Update: {
          exam_cycle_id?: string | null;
          exam_year?: number;
          shift_label?: string | null;
          question_paper_code?: string | null;
          official_question_number?: number | null;
          verified_answer_key?: string | null;
        };
        Relationships: [];
      };
      pyq_attempts: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          submitted_answer: Json;
          is_correct: boolean;
          marks_awarded: number;
          time_spent_seconds: number;
          attempted_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          submitted_answer: Json;
          is_correct: boolean;
          marks_awarded?: number;
          time_spent_seconds?: number;
          attempted_at?: string;
        };
        Update: {
          submitted_answer?: Json;
          is_correct?: boolean;
          marks_awarded?: number;
          time_spent_seconds?: number;
        };
        Relationships: [];
      };
      pyq_bookmarks: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          is_difficult_flagged: boolean;
          personal_note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          is_difficult_flagged?: boolean;
          personal_note?: string | null;
        };
        Update: {
          is_difficult_flagged?: boolean;
          personal_note?: string | null;
        };
        Relationships: [];
      };
      question_banks: {
        Row: {
          id: string;
          paper_id: string;
          unit_id: string | null;
          title: string;
          description: string | null;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          paper_id: string;
          unit_id?: string | null;
          title: string;
          description?: string | null;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          paper_id?: string;
          unit_id?: string | null;
          title?: string;
          description?: string | null;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      practice_sessions: {
        Row: {
          id: string;
          user_id: string;
          practice_mode: PracticeModeDb;
          title: string;
          config: Json;
          reveal_policy: 'immediate' | 'on_submit';
          is_timed: boolean;
          time_limit_seconds: number | null;
          expires_at: string | null;
          paused_at: string | null;
          elapsed_seconds: number;
          status: 'active' | 'paused' | 'submitted' | 'expired';
          total_questions: number;
          attempted_count: number;
          correct_count: number;
          incorrect_count: number;
          unattempted_count: number;
          marks_obtained: number;
          max_marks: number;
          accuracy_pct: number;
          started_at: string;
          submitted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          practice_mode: PracticeModeDb;
          title: string;
          config?: Json;
          reveal_policy?: 'immediate' | 'on_submit';
          is_timed?: boolean;
          time_limit_seconds?: number | null;
          expires_at?: string | null;
          paused_at?: string | null;
          elapsed_seconds?: number;
          status?: 'active' | 'paused' | 'submitted' | 'expired';
          total_questions?: number;
          attempted_count?: number;
          correct_count?: number;
          incorrect_count?: number;
          unattempted_count?: number;
          marks_obtained?: number;
          max_marks?: number;
          accuracy_pct?: number;
          started_at?: string;
          submitted_at?: string | null;
        };
        Update: {
          title?: string;
          status?: 'active' | 'paused' | 'submitted' | 'expired';
          paused_at?: string | null;
          expires_at?: string | null;
          elapsed_seconds?: number;
        };
        Relationships: [];
      };
      practice_session_questions: {
        Row: {
          id: string;
          session_id: string;
          question_id: string;
          sort_order: number;
          is_marked_for_review: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          question_id: string;
          sort_order?: number;
          is_marked_for_review?: boolean;
        };
        Update: {
          sort_order?: number;
          is_marked_for_review?: boolean;
        };
        Relationships: [];
      };
      practice_session_answers: {
        Row: {
          id: string;
          session_id: string;
          question_id: string;
          user_id: string;
          submitted_answer: Json;
          is_answered: boolean;
          is_marked_for_review: boolean;
          is_correct: boolean | null;
          marks_awarded: number;
          response_time_seconds: number;
          answered_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          question_id: string;
          user_id: string;
          submitted_answer?: Json;
          is_answered?: boolean;
          is_marked_for_review?: boolean;
          is_correct?: boolean | null;
          marks_awarded?: number;
          response_time_seconds?: number;
          answered_at?: string | null;
        };
        Update: {
          submitted_answer?: Json;
          is_answered?: boolean;
          is_marked_for_review?: boolean;
          response_time_seconds?: number;
          answered_at?: string | null;
        };
        Relationships: [];
      };
      question_bookmarks: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          is_bookmarked: boolean;
          is_difficult_flagged: boolean;
          in_revision_list: boolean;
          personal_note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          is_bookmarked?: boolean;
          is_difficult_flagged?: boolean;
          in_revision_list?: boolean;
          personal_note?: string | null;
        };
        Update: {
          is_bookmarked?: boolean;
          is_difficult_flagged?: boolean;
          in_revision_list?: boolean;
          personal_note?: string | null;
        };
        Relationships: [];
      };
      student_practice_preferences: {
        Row: {
          user_id: string;
          daily_question_target: number;
          preferred_reveal_policy: 'immediate' | 'on_submit';
          preferred_difficulty: 'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          daily_question_target?: number;
          preferred_reveal_policy?: 'immediate' | 'on_submit';
          preferred_difficulty?: 'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf';
        };
        Update: {
          daily_question_target?: number;
          preferred_reveal_policy?: 'immediate' | 'on_submit';
          preferred_difficulty?: 'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf';
        };
        Relationships: [];
      };
      question_import_jobs: {
        Row: {
          id: string;
          actor_id: string | null;
          format: 'csv' | 'json';
          target_paper_id: string | null;
          total_rows: number;
          valid_rows: number;
          duplicate_rows: number;
          invalid_rows: number;
          imported_count: number;
          status: 'completed' | 'partial' | 'failed';
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          format: 'csv' | 'json';
          target_paper_id?: string | null;
          total_rows?: number;
          valid_rows?: number;
          duplicate_rows?: number;
          invalid_rows?: number;
          imported_count?: number;
          status?: 'completed' | 'partial' | 'failed';
        };
        Update: never;
        Relationships: [];
      };
      question_import_errors: {
        Row: {
          id: string;
          job_id: string;
          row_number: number;
          row_summary: string;
          error_reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          job_id: string;
          row_number: number;
          row_summary: string;
          error_reason: string;
        };
        Update: never;
        Relationships: [];
      };
      mock_tests: {
        Row: {
          id: string;
          exam_cycle_id: string;
          exam_pattern_id: string | null;
          paper_id: string | null;
          subject_id: string | null;
          unit_id: string | null;
          topic_id: string | null;
          title: string;
          description: string | null;
          instructions: string | null;
          test_mode: MockTestModeDb;
          duration_minutes: number;
          total_marks: number;
          positive_mark: number;
          negative_mark: number;
          negative_marking_enabled: boolean;
          allow_section_switching: boolean;
          shuffle_questions: boolean;
          use_question_level_marking: boolean;
          schedule_mode: MockScheduleModeDb;
          available_from: string | null;
          available_until: string | null;
          answer_release_policy: AnswerReleasePolicyDb;
          answers_released_at: string | null;
          max_attempts: number | null;
          cloned_from_id: string | null;
          owner_id: string | null;
          status: ContentStatusDb;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_cycle_id: string;
          exam_pattern_id?: string | null;
          paper_id?: string | null;
          subject_id?: string | null;
          unit_id?: string | null;
          topic_id?: string | null;
          title: string;
          description?: string | null;
          instructions?: string | null;
          test_mode: MockTestModeDb;
          duration_minutes: number;
          total_marks: number;
          positive_mark?: number;
          negative_mark?: number;
          negative_marking_enabled?: boolean;
          allow_section_switching?: boolean;
          shuffle_questions?: boolean;
          use_question_level_marking?: boolean;
          schedule_mode?: MockScheduleModeDb;
          available_from?: string | null;
          available_until?: string | null;
          answer_release_policy?: AnswerReleasePolicyDb;
          answers_released_at?: string | null;
          max_attempts?: number | null;
          cloned_from_id?: string | null;
          owner_id?: string | null;
          status?: ContentStatusDb;
          created_by?: string | null;
        };
        Update: {
          exam_cycle_id?: string;
          exam_pattern_id?: string | null;
          paper_id?: string | null;
          subject_id?: string | null;
          unit_id?: string | null;
          topic_id?: string | null;
          title?: string;
          description?: string | null;
          instructions?: string | null;
          test_mode?: MockTestModeDb;
          duration_minutes?: number;
          total_marks?: number;
          positive_mark?: number;
          negative_mark?: number;
          negative_marking_enabled?: boolean;
          allow_section_switching?: boolean;
          shuffle_questions?: boolean;
          use_question_level_marking?: boolean;
          schedule_mode?: MockScheduleModeDb;
          available_from?: string | null;
          available_until?: string | null;
          answer_release_policy?: AnswerReleasePolicyDb;
          answers_released_at?: string | null;
          max_attempts?: number | null;
          status?: ContentStatusDb;
        };
        Relationships: [];
      };
      mock_test_sections: {
        Row: {
          id: string;
          mock_test_id: string;
          paper_id: string | null;
          paper_number: number | null;
          title: string;
          instructions: string | null;
          sort_order: number;
          question_count: number;
          positive_mark: number | null;
          negative_mark: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          mock_test_id: string;
          paper_id?: string | null;
          paper_number?: number | null;
          title: string;
          instructions?: string | null;
          sort_order?: number;
          question_count?: number;
          positive_mark?: number | null;
          negative_mark?: number | null;
        };
        Update: {
          paper_id?: string | null;
          paper_number?: number | null;
          title?: string;
          instructions?: string | null;
          sort_order?: number;
          question_count?: number;
          positive_mark?: number | null;
          negative_mark?: number | null;
        };
        Relationships: [];
      };
      mock_test_questions: {
        Row: {
          id: string;
          mock_test_id: string;
          question_id: string;
          section_id: string | null;
          section_label: string | null;
          sort_order: number;
          marks_override: number | null;
          negative_marks_override: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          mock_test_id: string;
          question_id: string;
          section_id?: string | null;
          section_label?: string | null;
          sort_order?: number;
          marks_override?: number | null;
          negative_marks_override?: number | null;
        };
        Update: {
          section_id?: string | null;
          section_label?: string | null;
          sort_order?: number;
          marks_override?: number | null;
          negative_marks_override?: number | null;
        };
        Relationships: [];
      };
      test_attempts: {
        Row: {
          id: string;
          user_id: string;
          mock_test_id: string;
          attempt_number: number;
          started_at: string;
          expires_at: string | null;
          submitted_at: string | null;
          status: TestAttemptStatusDb;
          total_score: number;
          max_marks: number;
          attempted_count: number;
          correct_count: number;
          incorrect_count: number;
          unattempted_count: number;
          accuracy_pct: number;
          percentage_pct: number;
          time_spent_seconds: number;
          current_section_id: string | null;
          current_question_index: number;
          pattern_snapshot: Json;
          section_breakdown: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mock_test_id: string;
          attempt_number?: number;
          started_at?: string;
          expires_at?: string | null;
          submitted_at?: string | null;
          status?: TestAttemptStatusDb;
          total_score?: number;
          max_marks?: number;
          attempted_count?: number;
          correct_count?: number;
          incorrect_count?: number;
          unattempted_count?: number;
          accuracy_pct?: number;
          percentage_pct?: number;
          time_spent_seconds?: number;
          current_section_id?: string | null;
          current_question_index?: number;
          pattern_snapshot?: Json;
          section_breakdown?: Json;
        };
        Update: never;
        Relationships: [];
      };
      test_answers: {
        Row: {
          id: string;
          attempt_id: string;
          question_id: string;
          section_id: string | null;
          selected_option_ids: string[];
          submitted_answer: Json;
          is_visited: boolean;
          is_answered: boolean;
          is_marked_for_review: boolean;
          is_correct: boolean | null;
          marks_awarded: number;
          response_time_seconds: number;
          answered_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      assign_user_role: {
        Args: { target_user_id: string; new_role: AppRoleDb };
        Returns: undefined;
      };
      has_role: {
        Args: { target_role: AppRoleDb };
        Returns: boolean;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_super_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      admin_list_questions_with_keys: {
        Args: {
          p_source_type?: string | null;
          p_paper_id?: string | null;
          p_status?: ContentStatusDb | null;
          p_question_ids?: string[] | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Json;
      };
      admin_save_question_bundle: {
        Args: {
          p_question_id: string | null;
          p_question: Json;
          p_options: Json;
          p_answer_key: Json;
          p_pyq?: Json | null;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      admin_set_question_status: {
        Args: {
          p_question_id: string;
          p_status: ContentStatusDb;
          p_verification_status?: VerificationStatusDb | null;
        };
        Returns: Json;
      };
      admin_archive_question: {
        Args: {
          p_question_id: string;
        };
        Returns: Json;
      };
      bulk_import_pyq_questions: {
        Args: {
          p_batch_id: string;
          p_target_paper_id: string;
          p_format: string;
          p_rows?: Json;
          p_duplicate_count?: number;
          p_invalid_count?: number;
          p_error_rows?: Json;
          p_duplicate_rows?: Json;
          p_allow_mixed_papers?: boolean;
        };
        Returns: Json;
      };
      submit_pyq_attempt: {
        Args: {
          p_question_id: string;
          p_submitted_answer: Json;
          p_idempotency_key: string;
          p_time_spent_seconds?: number;
        };
        Returns: Json;
      };
      get_pyq_solution: {
        Args: {
          p_question_id: string;
          p_attempt_id?: string | null;
        };
        Returns: Json | null;
      };
      create_practice_session: {
        Args: {
          p_practice_mode: PracticeModeDb;
          p_title: string;
          p_question_ids: string[];
          p_idempotency_key: string;
          p_reveal_policy?: 'immediate' | 'on_submit';
          p_is_timed?: boolean;
          p_time_limit_seconds?: number | null;
          p_config?: Json;
        };
        Returns: Json;
      };
      get_practice_session_presentation: {
        Args: {
          p_session_id: string;
        };
        Returns: {
          question_id: string;
          sort_order: number;
          snapshot_status: string;
          question_type: QuestionTypeDb | null;
          stem: string | null;
          secondary_stem: string | null;
          passage_text: string | null;
          options_snapshot: Json;
          match_right_labels: string[] | null;
          marks: number | null;
          negative_marks: number | null;
          evaluation_mode: 'all_or_nothing' | 'partial_credit' | null;
        }[];
      };
      save_practice_answer: {
        Args: {
          p_session_id: string;
          p_question_id: string;
          p_submitted_answer?: Json;
          p_is_marked_for_review?: boolean;
          p_response_time_seconds?: number;
        };
        Returns: Json;
      };
      commit_practice_answer: {
        Args: {
          p_session_id: string;
          p_question_id: string;
          p_submitted_answer: Json;
          p_response_time_seconds?: number;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      submit_practice_session: {
        Args: {
          p_session_id: string;
          p_elapsed_seconds?: number;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      get_practice_session_review: {
        Args: {
          p_session_id: string;
        };
        Returns: {
          question_id: string;
          snapshot_status?: string;
          correct_option_labels: string[];
          structured_answer: Json;
          explanation: string | null;
          verified_answer_key: string | null;
        }[];
      };
      pause_practice_session: {
        Args: {
          p_session_id: string;
        };
        Returns: Database['public']['Tables']['practice_sessions']['Row'];
      };
      resume_practice_session: {
        Args: {
          p_session_id: string;
        };
        Returns: Database['public']['Tables']['practice_sessions']['Row'];
      };
      bulk_import_bank_questions: {
        Args: {
          p_batch_id: string;
          p_target_paper_id: string;
          p_format: string;
          p_source_type: string;
          p_rows?: Json;
          p_duplicate_count?: number;
          p_invalid_count?: number;
          p_error_rows?: Json;
          p_duplicate_rows?: Json;
          p_allow_mixed_papers?: boolean;
        };
        Returns: Json;
      };
      start_mock_attempt: {
        Args: {
          p_mock_test_id: string;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      get_mock_attempt_presentation: {
        Args: {
          p_attempt_id: string;
        };
        Returns: {
          question_id: string;
          source_section_id: string | null;
          sort_order: number;
          snapshot_status: string;
          question_type: QuestionTypeDb | null;
          stem: string | null;
          secondary_stem: string | null;
          passage_text: string | null;
          options_snapshot: Json;
          match_right_labels: string[] | null;
          marks: number | null;
          negative_marks: number | null;
          evaluation_mode: 'all_or_nothing' | 'partial_credit' | null;
        }[];
      };
      save_mock_answer: {
        Args: {
          p_attempt_id: string;
          p_question_id: string;
          p_submitted_answer?: Json;
          p_is_visited?: boolean;
          p_is_marked_for_review?: boolean;
          p_response_time_seconds?: number;
          p_current_section_id?: string | null;
          p_current_question_index?: number | null;
        };
        Returns: Json;
      };
      submit_mock_attempt: {
        Args: {
          p_attempt_id: string;
          p_auto_submit?: boolean;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      get_mock_attempt_review: {
        Args: {
          p_attempt_id: string;
        };
        Returns: {
          question_id: string;
          snapshot_status?: string;
          correct_option_labels: string[];
          structured_answer: Json;
          explanation: string | null;
          verified_answer_key: string | null;
        }[];
      };
      admin_save_mock_bundle: {
        Args: {
          p_mock_id?: string | null;
          p_mock_meta?: Json;
          p_sections?: Json;
          p_idempotency_key?: string | null;
        };
        Returns: Database['public']['Tables']['mock_tests']['Row'];
      };
      admin_set_mock_status: {
        Args: {
          p_mock_id: string;
          p_new_status: ContentStatusDb;
          p_idempotency_key?: string | null;
        };
        Returns: Database['public']['Tables']['mock_tests']['Row'];
      };
      admin_archive_mock: {
        Args: {
          p_mock_id: string;
          p_idempotency_key?: string | null;
        };
        Returns: Database['public']['Tables']['mock_tests']['Row'];
      };
      admin_release_mock_answers: {
        Args: {
          p_mock_id: string;
          p_answer_release_policy?: AnswerReleasePolicyDb | null;
          p_answers_released_at?: string | null;
          p_clear_released_at?: boolean;
          p_idempotency_key?: string | null;
        };
        Returns: Database['public']['Tables']['mock_tests']['Row'];
      };
      clone_mock_test: {
        Args: {
          p_mock_test_id: string;
          p_new_title?: string | null;
        };
        Returns: Database['public']['Tables']['mock_tests']['Row'];
      };
      admin_create_question_bank: {
        Args: {
          p_paper_id: string;
          p_unit_id?: string | null;
          p_title?: string | null;
          p_description?: string | null;
          p_status?: ContentStatusDb;
          p_idempotency_key?: string | null;
        };
        Returns: Database['public']['Tables']['question_banks']['Row'];
      };
      admin_save_study_material: {
        Args: {
          p_material_id: string | null;
          p_payload: Json;
          p_idempotency_key?: string | null;
        };
        Returns: Database['public']['Tables']['study_materials']['Row'];
      };
      admin_delete_study_material: {
        Args: {
          p_material_id: string;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      admin_complete_material_storage_cleanup: {
        Args: {
          p_cleanup_queue_id: string;
        };
        Returns: boolean;
      };
      admin_suspend_account: {
        Args: {
          p_target_user_id: string;
        };
        Returns: Json;
      };
      admin_request_account_reactivation: {
        Args: {
          p_target_user_id: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      app_role: AppRoleDb;
      content_status: ContentStatusDb;
      verification_status: VerificationStatusDb;
    };
  };
}
