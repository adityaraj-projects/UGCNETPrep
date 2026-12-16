# NETPrep – Phase 3 Implementation Plan

## 1. Existing Architecture Audit Summary

- **Migrations Inspected (`0001`–`0007`)**:
  - `0003` already defines `official_sources`, `exam_cycles`, `exam_subjects`, `exam_information`, `exam_notifications`, `eligibility_criteria`, `papers`, `syllabus_units`, `syllabus_topics`, and `syllabus_subtopics`.
  - `0005` already defines `student_topic_progress`, `student_paper_progress`, `notifications`, `user_notifications`, and `admin_activity_logs`.
  - `0006` enables RLS across all 34 tables with `is_admin()`, `is_super_admin()`, and `auth.uid() = user_id` student isolation.
- **UI & Services Inspected**:
  - `AdminExamManagementPage.tsx` currently handles Cycles, Exam Info, Exam Notifications, and Official Sources.
  - `AdminSyllabusManagementPage.tsx` currently handles Subjects, Papers, Units, Topics, and Subtopics.
  - `StudentModulePage.tsx` currently serves placeholder cards for `/student/syllabus` and `/student/notifications`.
  - `ExamInfoPreviewPage.tsx` reads `exam_information` from Supabase with fallback to `OFFICIAL_EXAM_RECORDS` only when unconfigured.

## 2. Phase 3 Extensions & Reused Architecture

1. **Database Additions (`0008` & `0009`)**:
   - Extend `eligibility_criteria` with `applicable_conditions`, `official_source_url`, `source_organization`, `publication_date`, and expanded `criterion_type` check values.
   - Add `exam_patterns` table for cycle- and subject-configurable marking schemes, durations, question counts, and verification status.
   - Extend `profiles` with nullable `paper2_subject_id` FK (`ON DELETE SET NULL`) so changing Paper 2 subject preserves all existing `student_topic_progress` and `student_subtopic_progress`.
   - Extend `student_topic_progress` with `personal_notes`, `completed_at`, `last_revised_at`, `confidence_level`, and `is_weak_flagged`; add `student_subtopic_progress` with strict `auth.uid() = user_id` RLS.
   - Extend `notifications` with `exam_cycle_id`, `content_status`, and `scheduled_for` for Admin publishing, scheduling, cycle-targeting, and archiving.

2. **Service Layer Extensions (`src/services/`)**:
   - Extend `examService.ts` with Eligibility CRUD, Exam Pattern CRUD, and unified public/student examination portal loaders (`fetchPublicExaminationPortalData`).
   - Extend `syllabusService.ts` with unit/topic/subtopic reorder, quick publish/unpublish, JSON syllabus export/import (duplicate-safe), and student hierarchy fetchers.
   - Add `studentProgressService.ts` for persistent topic & subtopic progress upserts, personal notes, weak-topic flags, and deterministic analytics calculations (`src/lib/progress.ts`).
   - Extend `notificationService.ts` for Admin notification CRUD (publish/schedule/archive) and Student read/unread tracking.
   - Extend `profileService.ts` for selecting Paper 2 subject from `exam_subjects` without deleting any existing progress.

3. **Frontend Integration**:
   - Upgrade `AdminExamManagementPage.tsx` with **Eligibility** and **Exam Patterns** tabs plus **Platform Notifications** management tab (or dedicated `/admin/notifications` / tab integration).
   - Upgrade `AdminSyllabusManagementPage.tsx` with reordering controls, publish/unpublish toggles, topic search/filtering, and JSON import/export.
   - Upgrade `ExamInfoPreviewPage.tsx` to display Cycles, Exam Info, Eligibility, Exam Patterns, Official Notifications, and Source Links from Supabase.
   - Replace `/student/syllabus` placeholder with `StudentSyllabusPage.tsx` (Paper 1 & selected Paper 2 expandable tree: Paper → Unit → Topic → Subtopic, persistent progress controls, personal notes, confidence level, weak flag, and real progress analytics).
   - Add `/student/exam-info` (`StudentExamInfoPage.tsx`) and upgrade `/student/notifications` (`StudentNotificationsPage.tsx`) backed by PostgreSQL.
