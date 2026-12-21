# NETPrep – Phase 7 Pre-Implementation Audit
## Student Productivity, Smart Revision, Profile & Preferences, and Explainable Exam Readiness

**Audit Date:** 2026-12-18  
**Project:** NETPrep (`UGCNETPrep`) — UGC NET & JRF 2027 Preparation Ecosystem  
**Baseline Commit:** `main` (`38ab3713e0f7c6a7796125205d2fa18717800fdf`)  
**Scope:** Read-only repository, schema, RLS, service, and UI audit prior to Phase 7 implementation. Zero application files or SQL migrations were modified during this audit.

> [!WARNING]
> **Phase 6 Status Boundary (Explicit Disclosure)**
> Phase 6 development is complete locally, **but final live security acceptance, owner-side SQL reconciliation (`Check 1A–1C`, `Check 2–3`, `STEP A/B` in `PHASE_6_OWNER_EXECUTION_GUIDE.md`), live authenticated multi-user JWT isolation, Storage signed-URL tests, and physical mobile PWA install verification remain pending.** Phase 7 design strictly preserves all Phase 1–6 migrations (`0001`–`0018`), RLS policies, column locks, and RPC security without altering Phase 6 behavior or claiming Phase 6 is fully accepted.

---

## 1. Current Implementation Status of All Four Modules

| Module | Route(s) | Current UI & Code Reality | Persistence Status | Audit Classification |
|---|---|---|---|---|
| **1. Study Planner** | `/student/planner` + Dashboard (`Today's Study Targets`, `Upcoming Tasks`) | `/student/planner` renders static placeholder `<StudentModulePage moduleKey="planner" />` ([StudentModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentModulePage.tsx#L39-L50)). Dashboard `Today's Study Targets` and `Upcoming Tasks` ([StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx#L161-L289)) allow adding/toggling items via `addStudyTargetSchema` & `calculateDailyTargetSummary`, **but read from `fetchStudentDashboardData()` demo data and store mutations only in React state (`targetsOverride`, `tasksOverride`)**. | **Local state only (resets on reload)**; `study_targets` & `study_sessions` tables exist in DB (`0005`) but have **no services, no TS types in `types.ts`, and no queries**. | **Placeholder / Demo-Backed** |
| **2. Smart Revision** | `/student/revision` + distributed hooks in Syllabus/MCQ/PYQ | `/student/revision` renders static placeholder `<StudentModulePage moduleKey="revision" />` ([StudentModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentModulePage.tsx#L99-L110)). Partial revision primitives already exist separately: `student_topic_progress` / `student_subtopic_progress` store `needs_revision`, `is_weak_flagged`, `last_revised_at`, `confidence_level` ([StudentSyllabusPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentSyllabusPage.tsx)); `question_bookmarks` stores `in_revision_list` & `is_difficult_flagged`; `StudentPracticeHubPage` already has `weak_topic` & `revision` tabs ([StudentPracticeHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeHubPage.tsx#L685-L752)). Dashboard `Weak Topics` card ([StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx#L1032-L1066)) still renders `data.weakTopics` demo records. | **Partial (Syllabus & MCQ bookmarks persist; spaced repetition missing)**; `revision_schedules` & `student_weak_topics` tables (`0005`) have **no services, no TS types, and no scheduler**. | **Placeholder Page / Fragmented Primitives** |
| **3. Student Profile & Preferences** | **No dedicated route exists** (`/student/profile` or `/student/settings` missing) | Registration collects `fullName`, `targetCycle`, `paper2Subject`. Dashboard offers a free-text `Configure Paper 2` dialog calling `updatePaper2Subject()` -> `updateOwnProfile()` ([profileService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/profileService.ts#L52-L70)). `ThemeContext` stores theme (`light\|dark\|system`) only in `localStorage` ([ThemeContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/ThemeContext.tsx#L14-L54)). Practice daily question target lives separately in `student_practice_preferences` (`StudentPracticeHubPage`). No UI exposes `exam_subjects` dropdown on profile, password change, study-minutes target, preferred language, or spaced-interval settings. | **Partial**: `profiles` read/updated via `profileService.ts`; `user_preferences` row auto-created by `0002` `handle_new_user()`, typed in `types.ts`, **never read or updated by frontend**. | **Missing Dedicated UI / Partial Backend Wiring** |
| **4. Exam Readiness** | Dashboard KPI Rings (`Syllabus` vs `Readiness`), Paper Cards, Analytics pages | Four separate deterministic engines exist: Syllabus (`calculateSyllabusAnalytics` in [progress.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/progress.ts)), PYQ (`computePyqAnalytics` in [pyqAnalyticsService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAnalyticsService.ts)), Practice (`computePracticeAnalytics` in [practiceAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceAnalytics.ts)), and Mocks (`computeMockAnalytics` in [mockAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/mockAnalytics.ts)). **Critical Dashboard Gap:** Even when `isLiveSupabase = true`, [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx#L242-L246) renders **demo data** for the `Exam Readiness` ring (`overall.overallReadinessPct`), `Mock Exam Readiness` KPI, `PYQs Solved` KPI, `210 days` milestone, `12-day study streak active`, Paper 1/Paper 2 cards, `Accuracy Trajectory` chart, `Recent Mock Results`, `Continue Learning`, `Weak Topics`, and stale Phase 1–3 notice (`line 418`). | **Engines isolated & live inside individual pages; Dashboard top summary & `student_paper_progress` table unused.** | **Live Analytics Split / Dashboard Top Cards Demo-Backed** |

---

## 2. Existing Database Schema and Relevant Relationships

Inspected directly across [0002_users_and_rbac.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0002_users_and_rbac.sql), [0005_student_progress_notifications_audit.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0005_student_progress_notifications_audit.sql), [0006_row_level_security.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql), [0008_phase3_eligibility_patterns_progress.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0008_phase3_eligibility_patterns_progress.sql), and [0012_phase5_question_bank_practice_engine.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0012_phase5_question_bank_practice_engine.sql):

### Core Existing Tables & Relationships

1. **`public.profiles`** (`0002` + `0008`)
   - `id UUID PK REFERENCES auth.users(id) ON DELETE CASCADE`
   - `full_name`, `email UNIQUE`, `avatar_url`, `target_cycle`, `paper2_subject_id UUID REFERENCES public.exam_subjects(id) ON DELETE SET NULL`, `paper2_subject_name`, `is_active`.
2. **`public.user_preferences`** (`0002`)
   - `user_id UUID PK REFERENCES public.profiles(id) ON DELETE CASCADE` (auto-created by `handle_new_user()` trigger).
   - `theme IN ('light', 'dark', 'system')`
   - `daily_study_target_minutes INTEGER CHECK (15..720) DEFAULT 180`
   - `preferred_language TEXT DEFAULT 'en'`
   - `progress_weights JSONB DEFAULT '{"conceptReading":0.2,"videoLectures":0.15,"practiceMcqs":0.25,"pyqDrills":0.25,"revisionCycles":0.15}'`
   - `spaced_intervals_days INTEGER[] DEFAULT ARRAY[1, 3, 7, 21]`.
3. **`public.study_targets`** (`0005`, indexed `idx_study_targets_user_date (user_id, target_date)`)
   - `id`, `user_id -> profiles`, `title` (`>= 3 chars`), `paper_label IN ('Paper 1', 'Paper 2', 'Mixed')`, `unit_label`, `activity_type IN ('reading', 'video', 'pyq', 'mock', 'revision')`, `estimated_minutes CHECK (10..360)`, `completed_minutes >= 0`, `is_completed`, `target_date DATE DEFAULT CURRENT_DATE`.
   - *Gap:* No `paper_id`, `unit_id`, `topic_id`, `priority`, `completed_at`, or `rescheduled_from_date` columns; `activity_type` lacks `'mcq'`.
4. **`public.study_sessions`** (`0005`, indexed `idx_study_sessions_user (user_id, started_at DESC)`)
   - `id`, `user_id -> profiles`, `paper_id -> papers`, `unit_id -> syllabus_units`, `topic_id -> syllabus_topics`, `activity_type IN ('reading', 'video', 'pyq', 'mock', 'revision')`, `duration_minutes CHECK (1..720)`, `started_at`, `ended_at`, `notes`.
   - *Gap:* `activity_type` lacks `'mcq'`.
5. **`public.revision_schedules`** (`0005`, indexed `idx_revision_schedules_user (user_id, scheduled_for, status)`)
   - `id`, `user_id -> profiles`, `topic_id -> syllabus_topics ON DELETE CASCADE`, `question_id -> questions ON DELETE CASCADE`, `scheduled_for DATE`, `interval_days >= 1 DEFAULT 3`, `completed_at`, `pre_revision_accuracy`, `post_revision_accuracy`, `status IN ('pending', 'completed', 'overdue', 'skipped')`.
   - *Gaps:* Lacks `CHECK (topic_id IS NOT NULL OR question_id IS NOT NULL)`, `source_reason`, `revision_step` (which interval index `1..N` in `spaced_intervals_days`), `notes`, and active-pending uniqueness constraints to avoid duplicate daily schedule rows.
6. **`public.student_weak_topics`** (`0005`, `UNIQUE (user_id, topic_id)`)
   - `id`, `user_id -> profiles`, `topic_id -> syllabus_topics ON DELETE CASCADE`, `accuracy_pct NUMERIC(5,2)`, `attempts_count INTEGER`, `recommended_action TEXT`, `is_resolved BOOLEAN`.
7. **`public.student_paper_progress`** (`0005`, `UNIQUE (user_id, paper_id)`)
   - `id`, `user_id -> profiles`, `paper_id -> papers ON DELETE CASCADE`, `syllabus_completion_pct SMALLINT`, `exam_readiness_pct SMALLINT`, `pyqs_solved INTEGER`, `average_accuracy_pct NUMERIC(5,2)`, `last_computed_at TIMESTAMPTZ`.
8. **Already Active Upstream Signals (Phases 3–6)**:
   - `student_topic_progress` & `student_subtopic_progress` (`status`, `is_weak_flagged`, `confidence_level`, `completed_at`, `last_revised_at`, `personal_notes`).
   - `material_reading_progress`, `material_bookmarks`, `video_learning_progress`.
   - `pyq_attempts`, `pyq_bookmarks`.
   - `practice_sessions`, `practice_session_answers`, `question_bookmarks` (`is_bookmarked`, `is_difficult_flagged`, `in_revision_list`, `personal_note`), `student_practice_preferences` (`daily_question_target`, `preferred_reveal_policy`, `preferred_difficulty`).
   - `test_attempts`, `test_answers` (strictly submitted/auto-submitted mocks).

**TypeScript Drift Found in [types.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/types.ts):**
- `profiles` and `user_preferences` are typed, **while `study_targets`, `study_sessions`, `revision_schedules`, `student_weak_topics`, and `student_paper_progress` are completely absent from `Database['public']['Tables']`**.

---

## 3. Existing Services and Reusable Components

### Services Available for Direct Reuse (No Duplication Needed)
- [profileService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/profileService.ts): `fetchAuthenticatedUserProfile`, `updateOwnProfile`, `resolvePrimaryRole`.
- [syllabusService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/syllabusService.ts): `fetchStudentSyllabusTree`, `listPublishedPaper2Subjects` (exposes published Paper II `exam_subjects`!).
- [studentProgressService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/studentProgressService.ts): `listStudentTopicProgress`, `upsertStudentTopicProgress`, `listStudentSubtopicProgress`.
- [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts): `createPracticeSession` (already accepts `mode: 'weak_topic' | 'revision'`, `topicIds`, `revisionCandidateIds`!), `listQuestionBookmarks`, `upsertQuestionBookmark`, `getPracticePreferences`, `upsertPracticePreferences`, `listStudentPracticeAnswersWithMeta`, `listStudentPracticeSessions`.
- [pyqService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqService.ts) & [pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts) & [pyqAnalyticsService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAnalyticsService.ts).
- [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts): `listStudentMockAttempts`, `listStudentMockAnswersWithMeta`.
- [materialProgressService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/materialProgressService.ts) & [videoProgressService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/videoProgressService.ts).
- [examService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/examService.ts): `listExamCycles` (to select target exam cycle accurately without hardcoding).

### Reusable Computation & UI Primitives
- [progress.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/progress.ts): `calculateWeightedTopicProgress`, `calculateOverallPreparationSummary`, `calculateDailyTargetSummary`, `calculateSyllabusAnalytics`, `calculateUnitCompletionPct`.
- [practiceAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceAnalytics.ts): `computePracticeAnalytics`, `MIN_ATTEMPTS_FOR_WEAK_TOPIC = 5`, `WEAK_TOPIC_ACCURACY_THRESHOLD_PCT = 60`, rule-based `PracticeRecommendation`.
- [mockAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/mockAnalytics.ts): `computeMockAnalytics`.
- [validation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/validation.ts): `addStudyTargetSchema` (extend cleanly for planner fields).
- UI primitives: `PageHeader`, `DemoDataNotice`, `AnimatedProgressRing`, `ConfirmDialog`, `Tabs`, `Dialog`, `AccuracyTrendChart` (Recharts lazy chunk), `Card`, `Badge`, `Progress`, `WorkspaceShell`, `TopBar`, `AppSidebar`.

---

## 4. Missing Functionality

### A. Study Planner (`StudentPlannerPage.tsx` + `plannerService.ts`)
1. Persist Dashboard `Today's Study Targets` and `Upcoming Tasks` in `study_targets` rather than React local state (`targetsOverride`, `tasksOverride`).
2. Weekly / Daily Study Planner UI on `/student/planner`:
   - Today's agenda, upcoming 7-day / monthly target calendar, Paper 1 vs Paper 2 time allocation bar vs `user_preferences.daily_study_target_minutes`.
   - Overdue / missed-target detection with one-click **Reschedule to Today / Tomorrow** (preserving original date provenance if added).
   - Study Session timer / quick manual logger writing to `study_sessions` (linked optionally to Paper, Unit, Topic).
   - Real **Study Streak** (consecutive UTC/local days with completed `study_sessions`, completed `study_targets`, submitted practice/PYQ/mock activity) replacing hardcoded `"12-day study streak active"`.

### B. Smart Revision (`StudentRevisionPage.tsx` + `revisionService.ts`)
1. Unified **Spaced Repetition Engine** backed by `revision_schedules` and `user_preferences.spaced_intervals_days` (`[1, 3, 7, 21]`):
   - Auto-schedule/sync revision items from: (a) syllabus topics marked `needs_revision` or `is_weak_flagged`, (b) topics classified `weak` (`>= 5` attempts and `< 60%` accuracy) in practice/mocks/PYQs, and (c) `question_bookmarks` (`in_revision_list = true` / repeated mistakes).
   - Queue tabs: **Due Today**, **Overdue**, **Upcoming**, **Completed History**, **Unified Weak Topics**.
   - Completion action recording `completed_at`, computing `post_revision_accuracy` vs `pre_revision_accuracy`, advancing to the next interval in `spaced_intervals_days`, and logging optional `student_topic_progress.last_revised_at`.
   - Direct drill launchers reusing existing `createPracticeSession` (`mode: 'revision'` or `'topic'`) and `/student/syllabus`.

### C. Student Profile & Preferences (`StudentSettingsPage.tsx` + `preferencesService.ts`)
1. Dedicated route `/student/settings` linked from `AppSidebar` footer profile card & `TopBar` / navigation.
2. Profile management (`profiles`): `full_name`, `target_cycle` (`exam_cycles`), configurable Paper 2 selection from published `exam_subjects` (`paper2_subject_id` + `paper2_subject_name`), plus non-destructive switch preservation warning.
3. Study & Revision preferences (`user_preferences`): `theme` (`light | dark | system` synced bidirectionally with `ThemeContext`), `daily_study_target_minutes` (`15–720`), `preferred_language`, `spaced_intervals_days` presets (`[1,3,7,21]`, `[1,2,5,14,30]`, etc.), and personal `target_exam_date` (strictly labeled **personal target**, never pretending to be an unconfirmed NTA 2027 exam date).
4. Unified shortcut/editor to Phase 5 `student_practice_preferences` (`daily_question_target`, `preferred_reveal_policy`, `preferred_difficulty`).
5. Authenticated password update (`supabase.auth.updateUser({ password })`) via `authService.ts`.

### D. Explainable Exam Readiness (`src/lib/readiness.ts` + `StudentDashboardPage.tsx` Live Replacement)
1. **Replace ALL remaining demo metrics on live `StudentDashboardPage.tsx`**:
   - Eliminate demo fallbacks when `isLiveSupabase = true` for `Exam Readiness` ring, `Mock Exam Readiness` KPI, `PYQs Solved` KPI, `210 days` milestone, `12-day study streak`, Paper 1 & Paper 2 cards, `Accuracy Trajectory` chart, `Recent Mock Results`, `Continue Learning`, `Weak Topics`, and remove outdated Phase 1–3 banner copy (`line 418`).
2. **Explainable, Non-Arbitrary Exam Readiness Model (`src/lib/readiness.ts`)**:
   - Strictly **separate** `Syllabus Completion %` from `Exam Readiness %`.
   - Keep `PYQ`, `Topic Practice`, and `Mock Exam` raw analytics segregated in their dedicated widgets while feeding a transparent **4-Pillar Composite Exam Readiness Model**:
     1. **Timed Mock Performance (`45%` weight):** Average score % across up to last 3 submitted/auto-submitted `test_attempts` (weighted 1:2 Paper 1 : Paper 2 when distinct paper attempts exist, or combined full-length mock percentage). *Minimum evidence guard:* requires `>= 1` submitted mock (`< 1` => pillar marked `No Timed Mocks Yet`, readiness confidence flagged `Insufficient Data` / `Baseline Only` rather than fabricating a score).
     2. **PYQ Mastery (`25%` weight):** `0.7 × PYQ Accuracy % + 0.3 × min(100, (Attempted PYQs / max(20, Total Published PYQs)) × 100)`, requiring `>= 10` distinct PYQ attempts for full confidence (`< 10` => flagged `Early Sample`).
     3. **Topic Practice Accuracy (`20%` weight):** Accuracy across submitted `practice_session_answers` (`>= 15` answers for calibrated confidence).
     4. **Revision & Consistency (`10%` weight):** On-time completion ratio of due `revision_schedules` (last 14 days) combined with trailing 14-day study consistency against `user_preferences.daily_study_target_minutes`.
   - **Confidence & Zero-Fabrication Rule:** Every readiness card renders **exact numerator/denominator inputs**, **formula weights**, and **Data Sufficiency Status** (`Insufficient Data` / `Early Baseline` / `Calibrated`), and persists deterministic summary snapshots into `student_paper_progress` (optional cache/sync) without touching `test_attempts` or Phase 6 scoring.

---

## 5. Security and RLS Considerations

All Phase 7 tables (`user_preferences`, `study_targets`, `study_sessions`, `student_weak_topics`, `revision_schedules`, `student_paper_progress`) already have RLS enabled in `0006_row_level_security.sql` with `auth.uid() = user_id` (`USING` and `WITH CHECK`). Audited security gaps to enforce:

1. **Preserve Phase 4–6 Locks Untouched:**
   - **Do NOT alter** RLS, column revokes, triggers, or RPCs on `questions`, `question_options`, `question_answer_keys`, `previous_year_questions`, `practice_sessions`, `practice_session_answers`, `mock_tests`, `mock_test_sections`, `mock_test_questions`, `test_attempts`, or `test_answers`.
2. **Prevent Unauthorized `profiles` Column Mutation (`profiles_update_own` Hardening):**
   - In `0006` line `46`, `"profiles_update_own"` permits `FOR UPDATE` on `public.profiles` without column/field restriction. Because table-level `UPDATE` exists for `authenticated`, a user could craft a direct PostgREST `PATCH` against `profiles.email` or `profiles.is_active`.
   - **Mitigation:** Add a `BEFORE UPDATE` trigger (or column-level restriction in `0019`) blocking non-`is_super_admin()` updates to `profiles.email` and `profiles.is_active`.
3. **Cross-Student Isolation on Planner & Revision:**
   - Client queries MUST still include explicit `.eq('user_id', user.id)` filters alongside RLS enforcement.
   - `revision_schedules.question_id` MUST only link to published questions (`questions.status = 'published'`); student views rendering revision question previews MUST use `SAFE_QUESTION_COLUMNS` (`0015`-compliant — **never** selecting `explanation`, `is_correct`, `match_pair_key`, or `verified_answer_key`) and route drills through `createPracticeSession` + `submit_practice_session` RPCs!
4. **Password Update & Demo Mode Boundary:**
   - In Demo Mode (`user.isDemo`), profile/preference/planner/revision mutations remain client-local and never invoke Supabase writes.
   - Password changes on `/student/settings` use `supabase.auth.updateUser({ password })` only for authenticated live sessions (requires active GoTrue session).
5. **`user_preferences.progress_weights` Validation:**
   - Guard against invalid negative/zero weights (`conceptReading` + ... `<= 0`) both in Zod schema and DB `CHECK` or client fallback so topic progress calculation can never divide by zero.

---

## 6. Required Migrations, With Justification

A single, strictly additive, forward-only migration **`supabase/migrations/0019_phase7_student_productivity.sql`** is justified (**zero edits to `0001`–`0018`**):

| Target Table / Object | Proposed Additive Change | Justification |
|---|---|---|
| `public.study_targets` | Add nullable FKs `paper_id -> papers`, `unit_id -> syllabus_units`, `topic_id -> syllabus_topics` (`ON DELETE SET NULL`), `priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high'))`, `completed_at TIMESTAMPTZ`, `rescheduled_from_date DATE`; update `activity_type` check to include `'mcq'`. | Enables Dashboard `Upcoming Tasks` + `Study Planner` unification, priority tags, overdue rescheduling history, and direct deep-linking to Syllabus/MCQ drills without duplicating tables. |
| `public.study_sessions` | Update `activity_type` check constraint to include `'mcq'`. | Allows logging Phase 5 MCQ drills distinctly from PYQ drills in study time logs. |
| `public.revision_schedules` | Add `CHECK (topic_id IS NOT NULL OR question_id IS NOT NULL)`, `source_reason TEXT NOT NULL DEFAULT 'manual' CHECK (source_reason IN ('manual','syllabus_flag','weak_topic','wrong_answer','bookmark'))`, `revision_step SMALLINT NOT NULL DEFAULT 1 CHECK (revision_step >= 1)`, `notes TEXT`; add partial unique indexes on `(user_id, topic_id) WHERE status = 'pending' AND topic_id IS NOT NULL` and `(user_id, question_id) WHERE status = 'pending' AND question_id IS NOT NULL`. | Prevents orphan revision rows, tracks where a revision came from and which spaced-repetition step (`[1,3,7,21]`) the student is on, and prevents duplicate pending cards for the same topic/question. |
| `public.user_preferences` | Add `target_exam_date DATE NULL`, `study_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE`. | Supports configurable personal countdown target (kept strictly distinct from unconfirmed official NTA 2027 dates) and reminder toggle on Student Settings. |
| `public.profiles` (`guard_profile_sensitive_columns`) | Add `BEFORE UPDATE` trigger (`SECURITY DEFINER SET search_path = public`) rejecting changes to `email` or `is_active` unless `public.is_super_admin()` (or privileged service migration). | Closes the `profiles_update_own` PostgREST column-tampering risk (`is_active`, `email`) without breaking legitimate `full_name`, `target_cycle`, `paper2_subject_*`, or `avatar_url` updates. |

> **Explicit Non-Changes:** No changes to `questions`, `question_options`, `question_answer_keys`, `previous_year_questions`, `mock_tests*`, `test_attempts`, `test_answers`, `practice_sessions*`, or any existing `0001`–`0018` RPC.

---

## 7. Implementation Sequence

1. **Milestone 7.1 — Schema, Types & Foundation Services (`0019` + `types.ts` + `preferencesService.ts` + `plannerService.ts`)**
   - Add `supabase/migrations/0019_phase7_student_productivity.sql`.
   - Extend `src/lib/supabase/types.ts` with `study_targets`, `study_sessions`, `revision_schedules`, `student_weak_topics`, `student_paper_progress`, and new `0019` columns.
   - Build `preferencesService.ts` (read/update `user_preferences`, sync `ThemeContext`) and `plannerService.ts` (CRUD `study_targets` & `study_sessions`, rescheduling, streak computation).
2. **Milestone 7.2 — Student Profile & Preferences (`/student/settings`)**
   - Implement `StudentSettingsPage.tsx` (profile, `exam_subjects` Paper 2 selector, `exam_cycles` target cycle, `user_preferences`, practice preferences integration, live password change).
   - Register `/student/settings` in `App.tsx`, `navigation.ts`, and `AppSidebar` / `TopBar`.
3. **Milestone 7.3 — Study Planner (`/student/planner`) & Dashboard Target Persistence**
   - Build `StudentPlannerPage.tsx` (daily/weekly schedule, overdue rescheduler, study session logger).
   - Wire `StudentDashboardPage.tsx` `Today's Study Targets` and `Upcoming Tasks` to live `study_targets` instead of demo arrays/local React state.
4. **Milestone 7.4 — Smart Revision & Spaced Repetition Engine (`/student/revision`)**
   - Build `revisionService.ts` and pure spaced-repetition scheduler (`src/lib/revision.ts`).
   - Build `StudentRevisionPage.tsx` integrating `revision_schedules`, `student_weak_topics`, `student_topic_progress` flags, `question_bookmarks`, pre/post-revision accuracy deltas, and direct drill launches into `/student/mcq`.
5. **Milestone 7.5 — Explainable Exam Readiness Engine & Full Live Dashboard Parity (`src/lib/readiness.ts`)**
   - Implement deterministic `computeExplainableReadiness()` with explicit 4-pillar breakdown and sufficiency badges.
   - Replace every remaining demo KPI/chart/card on live `StudentDashboardPage.tsx` (Paper 1/2 cards, PYQs solved, streak, milestone days, Accuracy Trajectory from real mock/practice timestamps, Recent Mock Results, Continue Learning from real reading/video progress, Weak Topics).
   - Optional sync of calculated paper snapshot to `student_paper_progress` (strictly student-owned, keeping Mock/PYQ/Practice analytics panels independent).

---

## 8. Testing and Acceptance Criteria

### Automated Unit & Component Tests (`Vitest` + `React Testing Library`)
1. **Pure Engine Tests:**
   - `readiness.test.ts`: Verify `0` mocks => `Insufficient Timed Mock Data` (no invented score); full 4-pillar calculation matches weighted formula (`45/25/20/10`) deterministically; Paper 1 : Paper 2 `1:2` weighting preserved; Syllabus % and Readiness % remain strictly decoupled.
   - `revision.test.ts`: Spaced interval advancement (`[1, 3, 7, 21]`), overdue detection, deduplication of weak/flagged candidates, pre/post accuracy delta computation.
   - `planner.test.ts`: Study streak edge cases (gaps, timezone day boundaries, multiple sessions/day), missed-target rescheduling.
2. **Service & Component Tests:**
   - Mocked Supabase contract tests for `preferencesService`, `plannerService`, `revisionService`, and `StudentSettingsPage` / `StudentPlannerPage` / `StudentRevisionPage` / live `StudentDashboardPage` (asserting live authenticated users never see demo `210 days` or `12-day streak` placeholders).
   - Route protection tests in `AppRoutes.test.tsx` covering `/student/settings`, `/student/planner`, and `/student/revision`.
3. **Security & Isolation Checks (extending Phase 6 verification):**
   - Verify `0019` trigger rejects Student `PATCH` on `profiles.email` and `profiles.is_active` (`42501` / exception) while permitting `full_name` and `paper2_subject_*`.
   - Verify Student A cannot read or mutate Student B's `study_targets`, `study_sessions`, `revision_schedules`, `student_weak_topics`, `student_paper_progress`, or `user_preferences`.
   - Verify `revision_schedules` with `question_id` never exposes `explanation`, `is_correct`, `match_pair_key`, or `verified_answer_key`.
4. **Quality & Responsive Gates:**
   - `npm.cmd run lint` -> `0` errors.
   - `npx.cmd vitest run --maxWorkers=1` -> 100% passing.
   - `npm.cmd run build` -> clean `tsc -b && vite build` + PWA `generateSW`.
   - Real Chromium responsive check (`360px`–`1440px`, light & dark mode) with `0` horizontal overflows on all new routes.

---

## 9. Risks and Dependencies

| Risk / Dependency | Impact | Mitigation |
|---|---|---|
| **Phase 6 Live Verification Still Pending** | `0019` builds on live DB where `Check 1A–1C` & `STEP A/B` haven't been signed off yet. | Complete `PHASE_6_OWNER_EXECUTION_GUIDE.md` read-only reconciliation (`Check 1A–1C`) + `STEP A/B` before pushing `0019` to remote Supabase. |
| **Thin Initial Live Question / Content Pool** | With sparse PYQs/MCQs/Mocks, readiness & weak-topic engines could mislead aspirants. | Enforce explicit `Insufficient Data` / `Early Baseline` guards (`MIN_ATTEMPTS_FOR_WEAK_TOPIC = 5`, `>= 10` PYQs, `>= 1` submitted mock) instead of showing misleading percentages. |
| **Offline PWA & Multi-Device Date Consistency** | Student targets (`target_date`) and streaks depend on local calendar date vs UTC DB timestamps. | Normalize `target_date` / `scheduled_for` to explicit local `YYYY-MM-DD` date strings from the browser while storing UTC timestamps for `completed_at`/`started_at`. |
| **Metric Overlap Confusion** | Users might confuse Syllabus Coverage, Practice Accuracy, PYQ Mastery, and Mock Readiness. | Keep separate pages/tabs untouched (`PYQ Analytics`, `Practice Analytics`, `Mock Analytics`), and display each pillar with an explicit rule tooltip on the Dashboard Readiness card. |
| **Non-Destructive Paper 2 Subject Switching** | Switching `paper2_subject_id` in Settings must never delete historical `student_topic_progress` or `test_attempts`. | Keep `paper2_subject_id` pointer-only (`syllabusService.fetchStudentSyllabusTree` already scopes Paper 2 dynamically without deleting prior rows). |

---

## Recommended First Implementation Milestone

Start with **Milestone 7.1 + 7.2 (`0019` Additive Migration + Types + `preferencesService` & `plannerService` Foundation + `/student/settings`)**:
1. Why first: Every downstream Phase 7 feature depends on `user_preferences` (`daily_study_target_minutes`, `spaced_intervals_days`, `target_exam_date`, `theme`), accurate `profiles.paper2_subject_id` selection via `exam_subjects`, and updated `Database` TypeScript definitions in `types.ts`.
2. It adds clean user value immediately (replacing the dashboard-only free-text Paper 2 modal with full Student Profile, Paper 2 Subject dropdown, Study Goals, Theme Sync, and Password Management) while hardening `profiles_update_own` and preparing `study_targets` / `revision_schedules` schema cleanly — **after** owner-side Phase 6 reconciliation (`Check 1A–1C` & `STEP A/B`) is confirmed on live Supabase.
