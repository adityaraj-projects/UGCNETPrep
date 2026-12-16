# NETPrep – Phase 6 Architecture Audit Report
## Complete NTA-Style Mock Examination Simulator

**Audit Date:** 2026-12-16  
**Scope:** Architecture, schema, security, routing, reusability, and implementation blueprint for Phase 6 (Mock Examination Simulator) built strictly on top of completed Phases 1–5 (including hardening migrations `0012`–`0015`).  
**Status:** Audit complete — **no Phase 6 implementation code has been written yet.**

---

## 1. Existing Architecture Analysis

### Application Structure & Stack
- **Frontend Stack:** React 19, TypeScript (`strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`), Vite, Tailwind CSS, Framer Motion, React Router, Lucide Icons, Recharts, TanStack Query, React Hook Form, and Zod.
- **Backend & Security Model:** Supabase (PostgreSQL, Auth, Storage, RLS, `SECURITY DEFINER` RPCs). No service-role key exists in frontend code ([client.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/client.ts)).
- **Dual Workspaces + Role Enforcement:**
  - Public Portal & Auth (`/`, `/about`, `/features`, `/exam-info`, `/login`, `/register`, `/forgot-password`, `/reset-password`).
  - Student Panel (`/student/*`) guarded by [ProtectedRoute.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/auth/ProtectedRoute.tsx) allowing `student`, `admin`, `super_admin`, `manager`, `content_editor` (supporting dual-hat owner preparation).
  - Admin Panel (`/admin/*`) allowing `admin`, `super_admin`.
- **Current Mock Placeholders & Navigation ([App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx), [navigation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/config/navigation.ts)):**
  - `/student/mocks` currently renders `<StudentModulePage moduleKey="mocks" />` (a Phase 1 static placeholder).
  - `/student/mocks` is already one of the 4 primary mobile tabs (`STUDENT_MOBILE_TABS`).
  - Admin routes currently expose `/admin/assessments` (`AdminPyqManagementPage`) and `/admin/question-bank` (`AdminQuestionBankPage`), with no dedicated `/admin/mocks` Admin Mock Builder route or sidebar link yet.
- **Demo vs Live Separation:** Every workspace feature checks `isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo)` and never blends demo fixtures into PostgreSQL analytics.
- **Official Exam Pattern Governance (`0008` + `examService.ts`):** Examination patterns (`public.exam_patterns`) already store cycle-specific and subject-specific `paper_number`, `duration_minutes`, `question_count`, `max_marks`, `positive_mark`, `negative_marking_enabled`, `negative_mark_value`, `verification_status`, and `official_source_url` via [AdminExamPatternPanel.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/admin/AdminExamPatternPanel.tsx).

---

## 2. Existing Mock Table Analysis

Inspected directly in [0004_content_and_assessments.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0004_content_and_assessments.sql#L108-L163) and [0006_row_level_security.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql#L251-L299), plus [types.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/types.ts).

### 2.1 `public.mock_tests` (`0004` L108–L122)
- **Existing Columns:** `id`, `exam_cycle_id` (`NOT NULL`), `paper_id` (nullable), `title`, `test_mode` (`paper_1 | paper_2 | full_length | unit_test | topic_test | pyq_mock | custom`), `duration_minutes` (`5..300`), `total_marks`, `positive_mark`, `negative_mark`, `status` (`content_status`), `created_by`, `created_at`, `updated_at`.
- **Identified Gaps:**
  - Missing `exam_pattern_id` (`REFERENCES public.exam_patterns(id)`) to link mocks directly to verified official exam pattern rules instead of ungrounded hardcoded values.
  - Missing `subject_id` (`REFERENCES public.exam_subjects(id)`) needed to target a student's configured Paper II subject or filter Combined Paper I + Paper II mocks cleanly.
  - Missing `unit_id` / `topic_id` / `description` / `instructions` for sectional, unit, and topic mocks and pre-test NTA instruction screens.
  - Missing scheduling & availability fields (`schedule_mode`, `available_from`, `available_until`, `max_attempts`, `shuffle_questions`, `negative_marking_enabled`).
  - Missing `answer_release_policy` (`immediate_on_submit | after_window_close | manual_release` + `answers_released_at`) required for controlled post-test answer review.
  - No database guard preventing Admins from modifying marking rules or removing/replacing questions on a published mock after students already have recorded `test_attempts`.

### 2.2 `public.mock_test_questions` (`0004` L124–L132)
- **Existing Columns:** `id`, `mock_test_id`, `question_id`, `section_label`, `sort_order`, `created_at`, `UNIQUE (mock_test_id, question_id)`.
- **Identified Gaps:**
  - Missing normalized `section_id` referencing a dedicated `mock_test_sections` table (`Paper 1` vs `Paper 2`, sectional timers/instructions, per-section question distribution).
  - Missing optional `marks_override` and `negative_marks_override` so a mock test can apply official pattern/section marking rules without altering underlying Question Bank records.

### 2.3 `public.test_attempts` (`0004` L134–L149)
- **Existing Columns:** `id`, `user_id`, `mock_test_id`, `started_at`, `submitted_at`, `status` (`in_progress | submitted | auto_submitted | abandoned`), `total_score`, `correct_count`, `incorrect_count`, `unattempted_count`, `accuracy_pct`, `time_spent_seconds`, `created_at`, `updated_at`.
- **Identified Gaps & Security Risks:**
  - **Missing `expires_at TIMESTAMPTZ`** — required for server-authoritative countdown enforcement and auto-submit checks.
  - **Missing `max_marks`, `attempted_count`, `percentage_pct`, `attempt_number`, `current_section_id`, `current_question_index`** — needed for percentage results and exact refresh recovery.
  - **Missing `pattern_snapshot JSONB` & `result_summary JSONB`** — freezing the mock's duration, marking rules, and section structure at attempt start preserves historical result integrity even if a mock is later archived or cloned.
  - **CRITICAL RLS GAP (`0006` L280–L283):** `test_attempts_own_manage` grants `FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id)`. Students can directly `UPDATE` `total_score`, `correct_count`, `accuracy_pct`, `status`, `started_at`, or `submitted_at` via PostgREST!

### 2.4 `public.test_answers` (`0004` L151–L163)
- **Existing Columns:** `id`, `attempt_id`, `question_id`, `selected_option_ids UUID[]`, `is_marked_for_review`, `is_correct`, `marks_awarded`, `response_time_seconds`, `created_at`, `updated_at`, `UNIQUE (attempt_id, question_id)`.
- **CRITICAL SCHEMA INCOMPATIBILITY:**
  - `selected_option_ids UUID[]` **cannot** store `match_following` pairs, `sequence_ordering` lists, or `numerical` inputs across NETPrep's 7 question formats, nor distinguish NTA's `Not Visited` vs `Not Answered` vs `Answered` vs `Marked for Review` vs `Answered & Marked for Review` states!
  - Missing `submitted_answer JSONB NOT NULL DEFAULT '{}'::jsonb`, `is_visited BOOLEAN NOT NULL DEFAULT FALSE`, `is_answered BOOLEAN NOT NULL DEFAULT FALSE`, `section_id UUID`, and `answered_at TIMESTAMPTZ`.
  - **NUMERIC OVERFLOW RISK:** `marks_awarded` is `NUMERIC(4,2)` (max `99.99`), whereas custom/multi-part questions could carry different weights; widening to `NUMERIC(6,2)` avoids overflow.
  - **CRITICAL RLS GAP (`0006` L285–L299):** `test_answers_own_manage` uses `FOR ALL`, letting students directly forge `is_correct = TRUE` and `marks_awarded` via PostgREST!

### 2.5 TypeScript Database Contract Gap
- `mock_tests`, `mock_test_questions`, `test_attempts`, and `test_answers` are **missing** from [types.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/types.ts).

---

## 3. Reusable Phase 5 Services & Components

| Existing Module | File | Direct Reuse in Phase 6 |
| --- | --- | --- |
| Deterministic 7-Format Evaluator | [questionEvaluation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/questionEvaluation.ts) | Client review checks & evaluation rules synchronized with hardened SQL (`submit_practice_session` in `0014`). Mock evaluation must support configurable mock/section marking overrides. |
| 7-Format Question Renderer | [PracticeQuestionCard.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/practice/PracticeQuestionCard.tsx) | Reusable core UI for Single/Multiple Correct, Assertion-Reason, Match Following, Statement-Based, Sequence Ordering, and Numerical inputs + bilingual toggle + comprehension passage + post-review explanation display. |
| Per-Question Autosave & Draft Queue | [practiceDraftSync.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceDraftSync.ts) | Per-question monotonic `seq` guard, safe `localStorage` draft buffer (`netprep_mock_draft_${attemptId}`), dirty flushing before submit, and transient network vs server rejection differentiation. |
| Hardened Safe Column Strategy | [pyqService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqService.ts), [0015_phase5_column_privilege_lockdown.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql) | Student mock fetching MUST use `SAFE_QUESTION_PUBLIC_COLS` and safe option columns (no `explanation`, `is_correct`, `match_pair_key`, `verified_answer_key`) and read keys only from `question_answer_keys` via protected RPC. |
| Admin Question Bank Picker | [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts) | `listAdminBankQuestions` supplies published, verified questions with syllabus tags (`paper_id`, `unit_id`, `topic_id`, `difficulty_level`, `source_type`) to Admin Mock Builder. |
| Official Exam Patterns & Syllabus | [examService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/examService.ts), [syllabusService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/syllabusService.ts) | `listExamPatterns`, `listExamCycles`, `listExamSubjects`, `fetchStudentSyllabusTree` drive pattern inheritance and Paper II subject filtering. |
| Shared UI & Feedback Components | `ConfirmDialog`, `PageHeader`, `VerificationBadge`, `PaginationBar`, `CrudAlertBanner`, `PersistenceModeBanner`, Recharts helpers | Consistent NETPrep UI without rebuilding primitives. |

---

## 4. Missing Functionality (Gap List)

1. **Database Type Definitions** for all mock tables and Phase 6 RPCs in `types.ts`.
2. **Mock Test Sections & Exam Pattern Integration** (`mock_test_sections`, `exam_pattern_id`, Paper I + configurable Paper II split, sectional rules, scheduling windows, `answer_release_policy`).
3. **NTA-Style CBT Simulator Interface**:
   - Pre-test General Instructions & official pattern summary screen before starting an attempt.
   - 5-state NTA Question Palette (`Not Visited` [gray], `Not Answered` [rose], `Answered` [emerald], `Marked for Review` [amber/violet], `Answered & Marked for Review` [purple/indigo badge]).
   - Section Switcher bar with per-section question counters and optional section navigation rules.
   - Pre-Submit Test Summary modal showing section-wise `Total`, `Answered`, `Not Answered`, `Marked for Review`, and `Not Visited` counts before confirmation.
4. **Server-Authoritative Mock Attempt Engine RPCs**:
   - `start_mock_attempt` (validates published status, schedule window `available_from..available_until`, `max_attempts`, Paper II compatibility; resumes active in-progress attempt or creates new attempt with server `expires_at` and pattern snapshot; seeds initial `test_answers` rows with `is_visited = FALSE`).
   - `save_mock_answer` (verifies active & unexpired `expires_at`, marks `is_visited = TRUE`, updates `submitted_answer`, `is_answered`, `is_marked_for_review`, accumulates `response_time_seconds`, and saves `current_section_id` / `current_question_index`).
   - `submit_mock_attempt` (locks attempt `FOR UPDATE`, supports `submitted` & `auto_submitted`, idempotent duplicate guard, grades all 7 formats using pattern/section/question marking rules, stores `section_breakdown JSONB`, and updates `test_attempts` + `test_answers`).
   - `get_mock_attempt_review` (verifies ownership, enforces mock `answer_release_policy` before returning `question_answer_keys`).
5. **Detailed Results & Dedicated Mock Analytics**:
   - Total marks, maximum marks, percentage, accuracy, time taken, paper-wise / section-wise / topic-wise breakdowns.
   - Mock-only Analytics tab/page (attempt history, score trajectory charts, mock-to-mock comparison, time-management per question/section, weak mock topics) kept strictly separate from Phase 5 practice analytics and Phase 4 PYQ analytics.
6. **Admin Mock Builder (`/admin/mocks`)**:
   - Create/edit/delete draft mocks, link verified `exam_patterns`, configure sections & question distribution, add/reorder/auto-pick published questions from Question Bank, configure schedule & answer release policy, preview mock before publishing, publish/unpublish/archive, clone mock, and lock structural/marking edits once attempts exist.

---

## 5. Database Changes Required (`0016_phase6_mock_exam_system.sql`)

Forward-only migration extending existing tables cleanly without duplicating tables:

1. **Extend `public.mock_tests`:**
   - Add `exam_pattern_id UUID REFERENCES public.exam_patterns (id) ON DELETE SET NULL`
   - Add `subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL`
   - Add `unit_id UUID REFERENCES public.syllabus_units (id) ON DELETE SET NULL`
   - Add `topic_id UUID REFERENCES public.syllabus_topics (id) ON DELETE SET NULL`
   - Add `description TEXT`, `instructions TEXT`
   - Add `schedule_mode TEXT NOT NULL DEFAULT 'practice' CHECK (schedule_mode IN ('practice', 'scheduled'))`
   - Add `available_from TIMESTAMPTZ`, `available_until TIMESTAMPTZ` (with check `available_until IS NULL OR available_from IS NULL OR available_until > available_from`)
   - Add `answer_release_policy TEXT NOT NULL DEFAULT 'on_submit' CHECK (answer_release_policy IN ('on_submit', 'after_window', 'manual_release'))`
   - Add `answers_released_at TIMESTAMPTZ`
   - Add `max_attempts INTEGER CHECK (max_attempts IS NULL OR max_attempts >= 1)`
   - Add `negative_marking_enabled BOOLEAN NOT NULL DEFAULT FALSE`
   - Add `shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE`
   - Add `use_question_level_marking BOOLEAN NOT NULL DEFAULT FALSE` (false = use section/mock `positive_mark` & `negative_mark` derived from official pattern; true = honor per-question marks).

2. **Create `public.mock_test_sections`:**
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `mock_test_id UUID NOT NULL REFERENCES public.mock_tests (id) ON DELETE CASCADE`
   - `paper_id UUID REFERENCES public.papers (id) ON DELETE SET NULL`
   - `paper_number SMALLINT CHECK (paper_number IS NULL OR paper_number IN (1, 2))`
   - `title TEXT NOT NULL`, `instructions TEXT`
   - `sort_order INTEGER NOT NULL DEFAULT 1`
   - `question_count INTEGER NOT NULL DEFAULT 0`
   - `positive_mark NUMERIC(5,2)`, `negative_mark NUMERIC(5,2)`
   - `created_at`, `updated_at` (`set_updated_at()` trigger).

3. **Extend `public.mock_test_questions`:**
   - Add `section_id UUID REFERENCES public.mock_test_sections (id) ON DELETE SET NULL`
   - Add `marks_override NUMERIC(5,2)`, `negative_marks_override NUMERIC(5,2)`.

4. **Extend `public.test_attempts`:**
   - Add `attempt_number INTEGER NOT NULL DEFAULT 1`
   - Add `expires_at TIMESTAMPTZ`
   - Add `max_marks NUMERIC(7,2) NOT NULL DEFAULT 0`
   - Add `attempted_count INTEGER NOT NULL DEFAULT 0`
   - Add `percentage_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (percentage_pct >= 0 AND percentage_pct <= 100)`
   - Add `current_section_id UUID REFERENCES public.mock_test_sections (id) ON DELETE SET NULL`
   - Add `current_question_index INTEGER NOT NULL DEFAULT 0`
   - Add `pattern_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb`
   - Add `section_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb`
   - Widen `total_score NUMERIC(7,2)`.

5. **Extend `public.test_answers`:**
   - Add `section_id UUID REFERENCES public.mock_test_sections (id) ON DELETE SET NULL`
   - Add `submitted_answer JSONB NOT NULL DEFAULT '{}'::jsonb`
   - Add `is_visited BOOLEAN NOT NULL DEFAULT FALSE`
   - Add `is_answered BOOLEAN NOT NULL DEFAULT FALSE`
   - Add `answered_at TIMESTAMPTZ`
   - Widen `marks_awarded NUMERIC(6,2)`.

6. **Historical Attempt Integrity Triggers:**
   - Trigger on `mock_tests` & `mock_test_questions` preventing destructive mutations to scoring/timing/question membership if `EXISTS (SELECT 1 FROM public.test_attempts WHERE mock_test_id = ...)`, while permitting metadata edits like `answers_released_at`, `available_until` extensions, or archiving (`status = 'archived'`).
   - Indexes on `(mock_test_id, user_id, status)`, `(schedule_mode, status, available_from, available_until)`, `(attempt_id, section_id)`.

---

## 6. RLS & Security Changes Required (`0017_phase6_rls_and_mock_rpcs.sql`)

1. **Lock Down `test_attempts` & `test_answers` (Eliminate `0006` `FOR ALL` Vulnerability):**
   - Drop `test_attempts_own_manage` and `test_answers_own_manage`.
   - Replace with `SELECT`-only policies for students (`auth.uid() = user_id` or `EXISTS (... ta.user_id = auth.uid())`, plus `public.is_admin()` read/audit access if permitted—note: restrict Admin raw read on private student responses or allow aggregate stats only via authorized policy).
   - `REVOKE ALL ON public.test_attempts, public.test_answers FROM PUBLIC, anon;`
   - `REVOKE INSERT, UPDATE, DELETE ON public.test_attempts, public.test_answers FROM authenticated;` (forces **100%** of attempt creation, saving, and grading through `SECURITY DEFINER` RPCs).
2. **RLS & Privileges for `mock_tests`, `mock_test_sections`, `mock_test_questions`:**
   - Enable RLS on `mock_test_sections` (`published` mock read for `authenticated`, `is_admin()` full write).
   - Tighten `mock_tests_published_read` / `mock_test_questions_read` so `anon` has zero access (`REVOKE ALL FROM PUBLIC, anon`), and scheduled mocks hide question links until `available_from <= timezone('utc', now())` for non-admin students.
3. **Server-Authoritative `SECURITY DEFINER` RPCs (All with `SET search_path = public`, `REVOKE ALL FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`):**
   - `start_mock_attempt(p_mock_test_id UUID)`
   - `save_mock_answer(p_attempt_id UUID, p_question_id UUID, p_submitted_answer JSONB, p_is_visited BOOLEAN, p_is_answered BOOLEAN, p_is_marked_for_review BOOLEAN, p_response_time_seconds INTEGER, p_current_section_id UUID, p_current_question_index INTEGER)`
   - `submit_mock_attempt(p_attempt_id UUID, p_auto_submit BOOLEAN DEFAULT FALSE)`
   - `get_mock_attempt_review(p_attempt_id UUID)`
   - `clone_mock_test(p_mock_test_id UUID, p_new_title TEXT)` (`is_admin()` guard).

---

## 7. Frontend Pages & Components Required

### New / Updated Student Views
- **`src/pages/student/StudentMocksHubPage.tsx`** (`/student/mocks`):
  - Browse published mocks filtered by mode (`paper_1`, `paper_2` matching student's active Paper II subject, `full_length`, `unit_test`, `topic_test`, `pyq_mock`, `custom`) and schedule (`practice` vs `scheduled`).
  - Official Exam Pattern badge & source verification display (`VerificationBadge`).
  - Pre-test Instructions modal + Active Attempt Resume banner + Mock Analytics & Attempt History tabs.
- **`src/pages/student/StudentMockSimulatorPage.tsx`** (`/student/mocks/:attemptId`):
  - Full NTA-style CBT exam workspace: top header with official title, section switcher tabs, live server-anchored countdown (`expires_at`), autosave queue status, and manual/auto submission.
  - Reuses `<PracticeQuestionCard />` for question rendering (with `canRevealImmediately = false`, `isRevealed` controlled post-submission by `get_mock_attempt_review`).
  - 5-state NTA Question Palette (`Not Visited`, `Not Answered`, `Answered`, `Marked for Review`, `Answered & Marked for Review`) + section counts.
  - Pre-Submit Summary Confirmation Dialog showing section-by-section counts prior to locking.
  - Detailed Result Screen & Question Review Drawer (honoring `answer_release_policy`).
- **`src/components/mocks/NtaQuestionPalette.tsx`**: Reusable 5-state NTA palette & legend component.
- **`src/components/mocks/MockAnalyticsPanel.tsx`**: Dedicated Mock-Only analytics (attempt history, score trajectory line chart, mock-to-mock comparison table, Paper I vs II split, section performance, time-per-question & time-wasted diagnostics, weak mock topics).

### New Admin Views
- **`src/pages/admin/AdminMockBuilderPage.tsx`** (`/admin/mocks`):
  - Mock Test CRUD, pattern linker (`exam_patterns`), section builder (`Paper 1` / `Paper 2` / custom sections), duration/marking configuration, Question Bank selector with syllabus/difficulty filters & distribution summary, schedule/availability window & answer-release policy controls, Pre-Publication Mock Preview modal, Publish / Unpublish / Archive / Clone to New Version, and lock banner if attempts exist.

### Navigation & Routing Updates
- Update `src/App.tsx`: replace `/student/mocks` placeholder with `StudentMocksHubPage`, add `/student/mocks/:attemptId` (`StudentMockSimulatorPage`), add `/admin/mocks` (`AdminMockBuilderPage`).
- Update `src/config/navigation.ts`: add `Mock Exam Builder` (`/admin/mocks`) to `ADMIN_NAV_ITEMS`, update `/student/mocks` `phaseTag` to `'Phase 6'`.
- Update `StudentDashboardPage.tsx` & `AdminDashboardPage.tsx` with live Phase 6 mock test counts / recent mock results (kept separate from practice & PYQ cards).

---

## 8. Backend Services, Types & RPCs Required

- **`src/lib/supabase/types.ts`**: Add `mock_tests`, `mock_test_sections`, `mock_test_questions`, `test_attempts`, `test_answers` tables and 5 Phase 6 RPC signatures.
- **`src/lib/validation.ts`**: Add `mockTestSchema`, `mockTestSectionSchema`, and custom mock config schema.
- **`src/lib/mockAnalytics.ts`**: Pure deterministic Mock Exam analytics engine (`computeMockAnalytics`) completely separate from `practiceAnalytics.ts` and `pyqAnalyticsService.ts`.
- **`src/services/mockTestService.ts`**:
  - Admin CRUD (`listAdminMockTests`, `createMockTestWithSections`, `updateMockTest`, `deleteDraftMockTest`, `assignMockTestQuestions`, `publishMockTest`, `cloneMockTestRpc`).
  - Student Hub (`listStudentPublishedMocks`, `listStudentMockAttempts`).
- **`src/services/mockAttemptService.ts`**:
  - `startMockAttemptRpc`, `fetchMockAttemptDetail` (using safe column whitelists), `saveMockAnswerRpc`, `submitMockAttemptRpc`, `fetchMockAttemptReviewRpc`, `listStudentMockAnswersWithMeta` (restricted strictly to `status IN ('submitted', 'auto_submitted')`).

---

## 9. Testing Strategy

1. **Unit Tests (`src/lib/__tests__/phase6.test.ts`):**
   - NTA 5-state palette classification (`deriveNtaQuestionState`: `not_visited`, `not_answered`, `answered`, `marked`, `answered_and_marked`).
   - Configurable marking parity (mock-level / section-level / question-level positive & negative marks, partial credit, numerical tolerance).
   - `computeMockAnalytics` (separating `in_progress`/`abandoned` attempts from submitted results, score trends, mock-to-mock deltas, time-management metrics, weak topics threshold).
   - Zod schemas (`mockTestSchema`, `mockTestSectionSchema`, schedule window validation).
2. **Service & Security Tests (`src/services/__tests__/phase6Services.test.ts`, mocked Supabase):**
   - `startMockAttemptRpc` resume existing `in_progress` vs create new attempt, schedule window & `max_attempts` rejection.
   - `fetchMockAttemptDetail` safe column selection (zero `explanation`, `is_correct`, `match_pair_key`, `verified_answer_key`).
   - `saveMockAnswerRpc` server expiration rejection & per-question `is_visited` tracking.
   - `submitMockAttemptRpc` idempotent duplicate submission (`already_submitted`), auto-submit on expiry.
   - `fetchMockAttemptReviewRpc` `answer_release_policy` rejection (`after_window` / `manual_release` before release).
   - Admin immutability guard blocking question/marking changes when attempts exist.
3. **Component / Integration Tests (`StudentMockSimulator.test.tsx`, `AppRoutes.test.tsx`):**
   - NTA 5-state palette transitions (`Visit -> Skip (Not Answered) -> Answer -> Mark for Review -> Answered & Marked`), section switching, pre-submit summary dialog accuracy, per-question autosave flushing before submit, and route guards (`/student/mocks`, `/admin/mocks`).
4. **Live Database Checklist (Pending Live Supabase Config):** SQL migration `0016`–`0017` static checks + documented multi-JWT RLS checklist for post-deployment run.

---

## 10. Implementation Sequence

1. **Step 1 — Database Schema & RLS Migrations:** Write `0016_phase6_mock_exam_system.sql` and `0017_phase6_rls_and_mock_rpcs.sql` + static SQL verification.
2. **Step 2 — Types, Validation & Pure Analytics Engine:** Update `types.ts` and `validation.ts`; build `mockAnalytics.ts` and `ntaPalette.ts` (5-state state machine + grading helper).
3. **Step 3 — Service Layer:** Implement `mockTestService.ts` and `mockAttemptService.ts` reusing Phase 5 safe column whitelists and RPC patterns.
4. **Step 4 — Admin Mock Builder (`/admin/mocks`):** Build `AdminMockBuilderPage.tsx` (section builder, pattern linking, Question Bank picker, schedule/release policies, pre-publish preview, immutability lock & clone).
5. **Step 5 — Student Mock Hub & NTA Simulator (`/student/mocks` & `/student/mocks/:attemptId`):** Build `StudentMocksHubPage.tsx`, `NtaQuestionPalette.tsx`, `StudentMockSimulatorPage.tsx` (instructions, live countdown, section switcher, autosave queue, pre-submit summary, results), and `MockAnalyticsPanel.tsx`.
6. **Step 6 — Routing, Navigation & Dashboard Integration:** Wire `App.tsx`, `navigation.ts`, `AdminDashboardPage.tsx`, and `StudentDashboardPage.tsx`.
7. **Step 7 — Comprehensive Verification & Documentation:** Author unit, service, and RTL integration tests, run `lint` / `build` / `test` / SQL checks, and publish Phase 6 documentation.

---

## 11. Risks & Unresolved Questions (Confirm Before Coding)

1. **"Custom Mock" Scope (`test_mode = 'custom'`):** Should **Custom Mock** in Phase 6 be created primarily by **Admin** inside Mock Builder (custom mix of units/sections/counts), OR should Students also be able to generate a self-configured timed mock from the Mock Hub using published Question Bank items (saved into `mock_tests` via a dedicated `create_student_custom_mock` RPC so it doesn't clutter Admin's curated mock catalog)? *(Recommendation: Support Admin custom mocks + optional private student-owned custom mocks via an `is_student_custom` + `owner_id` flag, OR keep student self-configured drills inside Phase 5 Custom Practice and Admin-curated custom tests in Phase 6.)*
2. **Scheduled Mock Late-Join Expiry Rule:** When a `scheduled` mock has `duration_minutes = 180` and `available_until = 12:00`, if a student starts at `11:30`, should `expires_at` be clamped strictly to `LEAST(started_at + duration, available_until)` (real-exam window cut-off), OR always grant the full `duration_minutes` once started within `[available_from, available_until]`? *(Recommendation: `LEAST(started_at + duration, available_until)` for strict scheduled windows.)*
3. **Section Switching Mode:** Real NTA UGC NET CBT allows **free movement between Paper 1 and Paper 2** throughout the continuous 180-minute exam (single combined timer). Should Phase 6 enforce free section switching matching NTA UGC NET by default, or also add an optional per-mock toggle (`allow_section_switching BOOLEAN DEFAULT TRUE`) for sectional drills? *(Recommendation: `TRUE` by default matching real NTA UGC NET CBT, configurable per mock.)*
4. **Existing Attempt Immutability Policy:** Once at least one `test_attempt` exists for a published mock, we propose **locking** `mock_test_questions`, `duration_minutes`, `positive_mark`, `negative_mark`, `total_marks`, and `mock_test_sections` at DB trigger level, while allowing Admin to **Duplicate/Clone** to a new editable draft mock or toggle `answers_released_at` / `status = 'archived'`. Confirm this behavior aligns with your workflow.
5. **Phase 5 Hardening (`0014`–`0015`) Coexistence:** Remember Phase 6 depends on `0012`–`0015` already being part of the migration chain (`0016` & `0017` must follow sequentially and reuse `question_answer_keys` + safe column grants from `0015`).
