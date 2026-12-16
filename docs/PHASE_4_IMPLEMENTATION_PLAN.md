# NETPrep – Phase 4 Implementation Plan

## 1. Existing Architecture Audit

- **Reused Tables (`0004_content_and_assessments.sql`)**:
  - `material_categories`, `study_materials`
  - `youtube_resources`
  - `questions`, `question_options`, `previous_year_questions`
  - `admin_activity_logs` (`0005`)
- **Reused Syllabus & Security Architecture**:
  - `exam_cycles`, `exam_subjects`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics` (`0003`)
  - `public.is_admin()`, `public.is_super_admin()`, `set_updated_at()` (`0001`–`0002`)
- **Existing Placeholder Pages to Replace**:
  - `/admin/content` (`AdminModulePage` → `AdminContentManagementPage.tsx` for Study Materials & YouTube Learning Center)
  - `/admin/assessments` (`AdminModulePage` → `AdminPyqManagementPage.tsx` for PYQ Repository & Bulk Import)
  - `/student/resources` (`StudentModulePage` → `StudentResourcesPage.tsx` for Material Library + PDF Viewer + YouTube Learning Center)
  - `/student/practice` (`StudentModulePage` → `StudentPyqPracticePage.tsx` for PYQ Practice & PYQ Analytics)

## 2. Phase 4 Database & Storage Design (`0010` & `0011`)

1. **Study Material Library**:
   - Extend `study_materials` with `exam_cycle_id`, `subject_id`, `subtopic_id`, `file_type`, `file_size_bytes`, `language`, `total_pages`, and `visibility` (`public`, `authenticated`, `admin_only`).
   - Add `material_reading_progress` (`last_opened_page`, `total_pages`, `progress_pct`, `is_completed`, `last_accessed_at`) and `material_bookmarks`, both isolated by `auth.uid() = user_id`.
   - Create private Supabase Storage bucket `study-materials` (`public = false`) with Admin upload/delete policies and authenticated published-material signed URL retrieval.

2. **YouTube Learning Center**:
   - Extend `youtube_resources` with `subject_id`, `subtopic_id`, `playlist_id`, `playlist_title`, `lecture_sequence`.
   - Add `video_learning_progress` (`opened_count`, `last_watched_at`, `is_completed`, `completed_at`, `notes`) isolated by `auth.uid() = user_id`.

3. **PYQ Repository & Protected Answer Keys**:
   - Extend `public.question_type` enum with `'sequence_ordering'` and `'numerical'`.
   - Extend `questions` (`subject_id`, `subtopic_id`, `language`, `secondary_stem`, `verification_status`) and store authoritative answer keys + explanations in **`public.question_answer_keys`** (RLS restricted strictly to `public.is_admin()`).
   - Provide `SECURITY DEFINER` RPCs:
     - `public.submit_pyq_attempt(p_question_id, p_submitted_answer, p_time_spent_seconds)` — grades server-side, records row in `pyq_attempts`, and returns answer key + explanation only after submission.
     - `public.get_pyq_solution(p_question_id)` — returns answer key + explanation only if the caller is an Admin OR has an existing row in `pyq_attempts` for that question.
   - Add `pyq_attempts` (distinct from `test_attempts` mock exams) and `pyq_bookmarks` (bookmarks + difficult flag).

## 3. Service Architecture (`src/services/`)

- `materialService.ts` — Material categories, materials CRUD, Supabase Storage upload/signed URL/delete.
- `materialProgressService.ts` — Reading progress & bookmarks.
- `youtubeLearningService.ts` — Safe YouTube URL/ID extraction & Admin/Student video queries.
- `videoProgressService.ts` — Video opened & manual completion tracking.
- `pyqService.ts` — PYQ CRUD, 7-format option handling, CSV/JSON bulk import validation & duplicate detection, JSON export.
- `pyqAttemptService.ts` — Server-side graded PYQ submission, solution retrieval after attempt, bookmarks & difficult flags.
- `pyqAnalyticsService.ts` — Dedicated PYQ performance analytics (separated from Mock Exam analytics).
