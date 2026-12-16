# NETPrep – Phase 5 Implementation Plan

## 1. Existing Architecture Audit

- **Reused Tables (`0004`, `0010`, `0011`)**:
  - `question_banks`, `questions`, `question_options`, `question_answer_keys`, `previous_year_questions`
  - `pyq_attempts` (preserved strictly for standalone PYQ drills)
  - `test_attempts`, `test_answers` (preserved strictly for Phase 6 Mock Examination Simulator)
  - `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics`, `study_materials`, `youtube_resources`
- **Reused Security & UI Primitives**:
  - `public.is_admin()`, `public.is_super_admin()`, `question_answer_keys_admin_only` RLS policy
  - `AdminCrudFeedback`, `ConfirmDialog`, `VerificationBadge`, `AccuracyTrendChart`

## 2. Database Extensions (`0012` & `0013`)

1. **Question Classification & Evaluation Metadata (`questions`)**:
   - Add `source_type` (`official_pyq`, `verified_practice`, `admin_created`, `curated_learning`, `ai_generated_draft`).
   - Add `exam_cycle_id`, `evaluation_mode` (`all_or_nothing`, `partial_credit`), `numerical_tolerance`, `duplicated_from_id`.
   - Expand `difficulty_level` check constraint to support `easy`, `moderate`, `difficult`, `advanced_jrf` (plus `hard` backward compatibility).
2. **Practice Engine Entities**:
   - `practice_sessions` (8 practice modes, server-authoritative `expires_at`, pause/resume `paused_at` / `elapsed_seconds`, `reveal_policy`, score breakdown)
   - `practice_session_questions` (ordered question set + mark-for-review flag)
   - `practice_session_answers` (debounced autosave + server-evaluated grading)
   - `question_bookmarks` (bookmarks, difficult flags, personal notes, revision list membership)
   - `student_practice_preferences` (daily target & default practice settings)
   - `question_import_jobs` & `question_import_errors` (Admin bulk import audit trail)
3. **Server-Side Security RPCs (`0013`)**:
   - `create_practice_session`, `save_practice_answer`, `submit_practice_session`, `get_practice_session_review`.

## 3. Modules & Routes

- **Admin**: `/admin/question-bank` (`AdminQuestionBankPage.tsx`) — Full Question Bank CRUD, Duplicate, Preview, Bulk CSV/JSON Import with Audit Logs, and Admin Question Bank Analytics.
- **Student**:
  - `/student/mcq` (`StudentPracticeHubPage.tsx` & `StudentPracticeSessionPage.tsx`) — All 8 practice modes, distraction-free timed/untimed session UI with debounced + localStorage offline-resilient autosave, question palette, result breakdown, and explanation review with related syllabus/materials/videos/PYQs.
  - `/student/analytics` (`StudentPracticeAnalyticsPage.tsx`) — Live practice analytics, weak-topic identification (`>= 5` attempts threshold distinguishing insufficient data from weak topics), and transparent rule-based recommendations.
