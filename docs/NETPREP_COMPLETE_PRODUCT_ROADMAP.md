# NETPrep – Complete Product Audit & End-to-End Implementation Roadmap

**Audit & Revision Date:** 2026-12-18  
**Project:** NETPrep (`UGCNETPrep`) — Complete UGC NET & JRF 2027 Preparation Ecosystem  
**Baseline Commit:** `main` (`38ab3713e0f7c6a7796125205d2fa18717800fdf`)  
**Audit Mode:** **STRICT READ-ONLY CODE, DATABASE & TEST AUDIT** *(Documentation-only update. Zero application code, migrations `0001`–`0018`, RLS policies, RPCs, grants, Phase 6 verification reports, or Phase 7.1 plan modified; zero SQL executed).*

> [!CAUTION]
> **Mandatory Security Gates & Non-Negotiable Constraints**
> 1. **Strategy Separation:** Work is explicitly separated into **(A) Feature Development**, **(B) Feature-Specific Security Verification** (pre-migration design audit + PostgreSQL role/RLS/multi-user isolation verification per migration), and **(C) Final Production Acceptance** (Final Gate). Completing features ahead of full production launch never bypasses feature-specific security verification or migration prerequisites.
> 2. **Phase 6 Live Acceptance Remains `PENDING` (`REQUIRES LIVE VERIFICATION`):** Local Phase 1–6 code, static SQL checks, Vitest (`15` files, `70` tests), `oxlint` (`0` errors), and production PWA build pass. Owner-side schema reconciliation (`Check 1A–1C`, `Check 2–3`), `STEP A/B` simulation in [PHASE_6_OWNER_EXECUTION_GUIDE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_OWNER_EXECUTION_GUIDE.md), real **Student A / B / C / Admin** PostgREST JWT isolation, private Storage signed-URL checks, and physical mobile PWA install remain **pending** and are completed at the **Final Gate**.
> 3. **Phase 7.1 Remains `BLOCKED` & Migration `0019` Is `NOT AUTHORIZED`:** Findings `P71-SEC-01` through `P71-SEC-09` in [PHASE_7_1_SECURITY_REVIEW_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_SECURITY_REVIEW_REPORT.md) must be remediated and explicitly reviewed/authorized before creating `0019`.
> 4. **Immutable Baseline & Data Preservation:** Migrations `0001`–`0018` MUST NOT be altered. All future migrations must be forward-only, security-reviewed first, and **never** overwrite or reset existing student data (`student_topic_progress`, `pyq_attempts`, `practice_sessions`, `test_attempts`, `user_preferences`, `student_practice_preferences`).
> 5. **Reconciliation Update (2026-12-24 — Two-Track Execution & Baseline Alignment):** Per the owner-approved Stage 0 V1.0 decisions (`OD-01`–`OD-11`) in [NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/NETPREP_V1_RELEASE_IMPLEMENTATION_BLUEPRINT.md):
>    - **Track A — V1.0 Personal Release (`Blueprint Stages 1–8`, Active Next Track):** Precedes post-V1 phases, targeting Paper 1 + Paper 2 Subject Code `87` (Computer Science & Applications) with public registration disabled initially, strictly separated `Local Development` / `Private Staging` / `Production` environments, `V1-SEC-01`–`08` security/snapshot hardening, PostgreSQL integration testing, and Phase 6 live checks (`BLK-01`–`07`).
>    - **Track B — Post-V1.0 Roadmap (`Phases 7.1–11.0`, Deferred):** `Phase 7.1` (`/student/settings`, blocked on `P71-SEC-01`–`09` and unauthorized migration `0019`), `7.2`–`7.4` (Study Planner, Smart Revision, Readiness), `8.x` (Admin Ops/Analytics/Suspension), and `9.0`–`11.0` run only after V1.0 Personal acceptance.
>    - **Test Baseline Clarification:** The `15` files / `70` tests figure in Note 2 above is a historical Phase 6 snapshot; the latest verified Vitest execution on `10c9bce` passes `21/21` files / `126/126` mocked tests (real PostgreSQL integration remains pending Stage 3). Database `public.question_type` defines **9 enum values** while current UI selectors expose **7** formats in Practice Hub/PYQ Management (`8` with `comprehension` in Question Bank).

---

## 1. Verified Architecture & Feature Inventory (Original Audit Preserved)

### 1.1 Platform Layer Summary

| Layer | Verified Existing Implementation | Status Classification |
|---|---|---|
| **Frontend Core** | React `19.3.1`, TypeScript `~7.0.2`, Vite `8.4.3`, Tailwind CSS `4.3.5`, Framer Motion `15`, React Router `7`, Radix UI + Lucide + Recharts `3`, React Hook Form + Zod `4`, TanStack Query `5`. Code-split routes in [App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx). | **`COMPLETE`** *(Core framework)* |
| **Workspaces & RBAC** | `PublicLayout`, `AuthLayout`, `StudentLayout`, `AdminLayout` + [ProtectedRoute.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/auth/ProtectedRoute.tsx). Roles: `student`, `admin`, `super_admin` (+ schema enums `manager`, `content_editor`). | **`PARTIALLY IMPLEMENTED`** (`manager` / `content_editor` lack scoped Admin UIs; `profiles.is_active` unchecked at runtime). |
| **Database Schema (`0001`–`0018`)** | **50** `public` tables, **5** enums (`28` labels), **47** triggers (`46` `public` + `on_auth_user_created`), **21** `public` functions (`20` `SECURITY DEFINER`, `1` `SECURITY INVOKER`), **81** active RLS policies (`79` `public` + `2` `storage.objects`), private bucket `study-materials`. | **`COMPLETE`** locally; **`REQUIRES LIVE VERIFICATION`** (`Check 1A–1C`, `STEP A/B`). |
| **RPCs & Edge Functions** | **14** client-callable PostgreSQL RPCs (**13** Phase 4–6 RPCs with explicit `REVOKE ALL FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;` — `submit_pyq_attempt`, `get_pyq_solution`, `save_practice_answer`, `submit_practice_session`, `get_practice_session_review`, `pause_practice_session`, `resume_practice_session`, `bulk_import_bank_questions`, `start_mock_attempt`, `save_mock_answer`, `submit_mock_attempt`, `get_mock_attempt_review`, `clone_mock_test` — plus **1** `super_admin`-gated Phase 2 RBAC RPC `assign_user_role(uuid, app_role)` from `0002`), alongside **3** RLS helper functions (`has_role`, `is_admin`, `is_super_admin`) and **4** trigger functions (`set_updated_at`, `handle_new_user`, `guard_mock_test_immutability`, `guard_mock_child_immutability`) = **21** `public` functions total. **Zero Edge Functions (`supabase/functions/` absent).** | DB RPCs **`COMPLETE`** (**`REQUIRES LIVE VERIFICATION`**); Edge Functions **`NOT IMPLEMENTED`**. |
| **PWA & Offline** | `vite-plugin-pwa` `2.0.0` (`generateSW`) in [vite.config.ts](file:///c:/Users/LALIT/Desktop/NETPrep/vite.config.ts), custom PNG icons (`192`, `512`, `maskable 512`, `apple-touch-icon`), [PwaStatusBar.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/common/PwaStatusBar.tsx), `NetworkOnly` for `*.supabase.co`, `localStorage` draft queues (`practiceDraftSync.ts`, mock simulator). Zero `indexedDB` or Web Push. | Headless Chromium verified; physical mobile **`REQUIRES LIVE VERIFICATION`**; IndexedDB & Web Push **`NOT IMPLEMENTED`**. |

### 1.2 Route-by-Route Inventory (Code-Verified Classification)

#### Public & Auth
- `/` ([LandingPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/public/LandingPage.tsx)), `/features` ([FeaturesPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/public/FeaturesPage.tsx)), `/about` ([AboutPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/public/AboutPage.tsx)) — **`COMPLETE`**
- `/exam-info` ([ExamInfoPreviewPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/public/ExamInfoPreviewPage.tsx)) — **`COMPLETE`** *(Public `200 OK` live read verified)*
- `/login`, `/register`, `/forgot-password`, `/reset-password` (`src/pages/auth/*`) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`** *(Email-confirmed multi-user login pending)*

#### Student Workspace
- `/student` ([StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx)) — **`PARTIALLY IMPLEMENTED`** *(Mixed live & demo widgets; targets local-state only; stale Phase 1–3 banner; free-text Paper 2 modal)*
- `/student/syllabus` ([StudentSyllabusPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentSyllabusPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/student/exam-info` ([StudentExamInfoPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentExamInfoPage.tsx)) — **`COMPLETE`**
- `/student/resources` ([StudentResourcesPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentResourcesPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`** *(Signed URL PDF delivery untested with live Student JWT)*
- `/student/practice` ([StudentPyqPracticePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPyqPracticePage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/student/mcq` & `/student/mcq/:sessionId` ([StudentPracticeHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeHubPage.tsx), [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/student/mocks` & `/student/mocks/:attemptId` ([StudentMocksHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentMocksHubPage.tsx), [StudentMockSimulatorPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentMockSimulatorPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/student/analytics` ([StudentPracticeAnalyticsPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeAnalyticsPage.tsx)) — **`PARTIALLY IMPLEMENTED`** *(Practice analytics live; unified Readiness & study-hours analytics missing)*
- `/student/notifications` ([StudentNotificationsPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentNotificationsPage.tsx)) — **`PARTIALLY IMPLEMENTED`** *(Live read/unread persistence works; sidebar `badge: '2'` hardcoded in [navigation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/config/navigation.ts#L169); no archive toggle or Web Push)*
- `/student/planner`, `/student/revision` ([StudentModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentModulePage.tsx)) — **`PLACEHOLDER`**
- `/student/settings` — **`NOT IMPLEMENTED`**

#### Admin Workspace
- `/admin` ([AdminDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminDashboardPage.tsx)) — **`PARTIALLY IMPLEMENTED`** *(Live DB counts/logs coexist with demo `data.pipeline`, `data.pipelineChart`, `data.quickActions`, and non-destructive simulation dialog)*
- `/admin/exam-info` ([AdminExamManagementPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminExamManagementPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/admin/syllabus` ([AdminSyllabusManagementPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminSyllabusManagementPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/admin/content` ([AdminContentManagementPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminContentManagementPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/admin/assessments` ([AdminPyqManagementPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminPyqManagementPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/admin/question-bank` ([AdminQuestionBankPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminQuestionBankPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/admin/mocks` ([AdminMockBuilderPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminMockBuilderPage.tsx)) — **`COMPLETE`** + **`REQUIRES LIVE VERIFICATION`**
- `/admin/users` ([AdminUsersPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminUsersPage.tsx)) — **`PARTIALLY IMPLEMENTED`** *(Lists users & assigns roles via `assign_user_role()`; lacks search/pagination, role removal, `is_active` suspension enforcement, `manager`/`content_editor` UI)*
- `/admin/operations`, `/admin/analytics`, `/admin/settings` ([AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx)) — **`PLACEHOLDER`**
- `/admin/ai-config` ([AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx#L120-L132)) — **`PLACEHOLDER`** / **`NOT IMPLEMENTED`**

### 1.3 Cross-Cutting Technical Debt Discovered
- **7 Unused DB Tables (`50` total -> `43` used in `src/services/`):** `user_preferences`, `student_paper_progress`, `study_sessions`, `student_weak_topics`, `revision_schedules`, `study_targets`, `content_approval_logs` (`5` of these also missing from [types.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/types.ts)).
- **Testing Gaps (`15` Vitest files, `70` tests):** `0` dedicated component tests for `StudentDashboardPage`, the other 7 Student pages, all 8 Admin pages, Auth pages, or `ThemeContext` persistence; `0` live PostgreSQL / multi-JWT tests executed.
- **Framework-Only Live Seed:** `0007`, `0009`, `0011` seed only structural framework rows (`1` cycle, `2` subjects, `2` papers, `4` material categories, `1` info/eligibility/pattern row).

---

## 2. Dependency Validation & Revised Sequencing Analysis

Validating every stage against real codebase and PostgreSQL dependencies establishes a strict acyclic dependency graph (DAG):

1. **Parallel Entry Tracks Before Phase 7.1 (`Phase 7.0` + `Security Gate G71`):**
   - **Phase 7.0 (`Student Dashboard & Existing Integration Gaps`)** runs with **zero new SQL migrations** and cleans live-mode demo widgets (`PYQs Solved`, Paper 1/2 breakdown, `Continue Learning`, `Recent Mock Results`, `Weak Topics`, `Accuracy Trajectory`, stale Phase 1–3 notice, and hardcoded sidebar badge `'2'`) using **only `0001`–`0018` tables/services**, showing honest `"Pending setup"` / `"Insufficient Evidence"` states for `7.1`–`7.4` cards.
   - **Security Gate `G71` (`Remediate P71-SEC-01..09 & Authorize 0019`)** is a design/security-review gate with zero code dependency on `Phase 7.0`. **`Phase 7.0` and `G71` are intentionally parallel prerequisites (can execute in either order or concurrently); BOTH must complete before `Phase 7.1` begins.**
2. **Phase 7.1 (`Student Profile & Preferences`) — Gated Prerequisite for `7.2`, `7.3`, `7.4` & `8.2`:**
   - Remains **`BLOCKED` (`NOT AUTHORIZED`)** until `G71` (`P71-SEC-01`–`09` remediation & explicit `0019` authorization) completes.
   - **Responsibility Boundary (`profiles.is_active`):** Phase 7.1 **only protects `profiles.is_active` against client/student/non-super-admin modification** (`42501`) and displays status read-only; **Phase 8.2** owns standalone PostgreSQL/RLS suspension enforcement, audit logging, and supplementary GoTrue sync.
3. **Phase 8.0 (`Admin Operations`) — Independent of Phase 8.3:**
   - Phase 8.0 uses its own versioned operational template tables (`recommended_study_plans`, `recommended_study_plan_items`, `revision_interval_presets` with explicit `template_version` and `status` lifecycle) and cross-student aggregate oversight RPCs. It depends strictly on **Phase 7.2 and Phase 7.3** schemas — **NOT on Phase 8.3**.
4. **Phase 8.2 (`Admin User Management & RBAC`) — Independent of Phase 6 Full Acceptance & Phase 9 Edge Functions:**
   - Depends on **Phase 7.1** (`profiles.is_active` tamper guard) and **targeted feature-specific multi-user/RLS PostgreSQL tests** (`super_admin`, `admin`, `manager`, `content_editor`, `student`, `is_active = false`). Does **NOT** wait on complete Phase 6 production sign-off (Final Gate).
   - PostgreSQL/RLS suspension enforcement operates **self-contained in Phase 8.2** so suspended users are immediately blocked from all DB/RPC access even before Phase 9.0 Edge Functions exist; GoTrue ban/session revocation in Phase 9.0 is supplementary.
5. **Phase 8.3, Phase 9.0, Phase 10.0 & Phase 11.0:**
   - **Phase 8.3** builds on `8.2` RBAC roles (`content_approval_logs` + `platform_settings`).
   - **Phase 9.0 (`Notifications, Offline & Edge Infra`)** depends on `7.1`, `7.2`, `7.3`, and `8.3` (with `8.2` already completed upstream via `8.2 -> 8.3`, enabling optional GoTrue ban-sync Edge Function hooks). Enforces strict **per-user offline storage isolation** (`user_id`-scoped IndexedDB & sign-out/account-switch purge).
   - **Phase 10.0 (`Verified UGC NET/JRF Content Ecosystem`)** depends on `8.3` (`content_approval_logs`) and stays **100% independent of optional AI (`11.0`)**, preserving all `0001` `verification_status` values (`verified_official`, `pending_official_notification`, `under_review`, `educational_guidance`, `archived`) and separating provenance, verification, and publication lifecycle.
   - **Phase 11.0 (`AI Assistant & AI Content Generation`)** depends on `8.3`, `9.0`, and `10.0`, preserving `chk_ai_draft_requires_verification` (`0014`).
6. **Final Gate:** Consolidates full Phase 6 live verification + complete Phase 7–11 production verification (`BLK-01`–`BLK-07`, live JWT/Storage/PWA physical device sign-off).

```mermaid
flowchart TD
    subgraph Pre71["Parallel Prerequisites for Phase 7.1 (Order Independent)"]
        direction LR
        P70["Phase 7.0: Student Dashboard Cleanup (Zero Migrations)"]
        G71["Security Gate G71: Remediate P71-SEC-01..09 & Authorize 0019"]
    end

    P71["Phase 7.1: Student Profile & Preferences"]
    P72["Phase 7.2: Study Planner & Targets"]
    P73["Phase 7.3: Smart Revision Engine"]
    P74["Phase 7.4: Analytics & Exam Readiness"]
    P80["Phase 8.0: Admin Operations"]
    P81["Phase 8.1: Admin Analytics & Reporting"]
    P82["Phase 8.2: Admin User Management & RBAC (Standalone DB Suspension)"]
    P83["Phase 8.3: Admin Settings & Content Approval"]
    P90["Phase 9.0: Notifications, Offline & Edge Infra (+ Optional GoTrue Sync)"]
    P10["Phase 10.0: Verified UGC NET Content Ecosystem"]
    P11["Phase 11.0: AI Assistant & Content Gen"]
    FG["Final Gate: Phase 6 Live + Full System Production Sign-Off"]

    P70 --> P71
    G71 --> P71
    P71 --> P72
    P71 --> P73
    P72 --> P73
    P70 --> P74
    P71 --> P74
    P72 --> P74
    P73 --> P74
    P72 --> P80
    P73 --> P80
    P74 --> P81
    P71 --> P82
    P82 --> P83
    P71 --> P90
    P72 --> P90
    P73 --> P90
    P83 --> P90
    P83 --> P10
    P83 --> P11
    P90 --> P11
    P10 --> P11
    P74 --> FG
    P80 --> FG
    P81 --> FG
    P82 --> FG
    P90 --> FG
    P10 --> FG
    P11 --> FG
```

---

## 3. Measurable Quality & Testing Framework

Every phase (`7.0`–`11.0` and `Final Gate`) is gated by **8 concrete, realistic engineering criteria** rather than arbitrary 100% coverage targets:
1. **Critical Business-Rule Coverage:** Unit tests on all scoring, formula, interval, streak, cutoff, sufficiency-guard, and readiness math edge cases.
2. **Service & Component Tests:** Mocked Supabase service contracts + React Testing Library tests covering form validation, loading/error/insufficient-data states, and Demo vs Live separation.
3. **Security & Authorization Tests:** Payload-whitelist checks, role guard checks, and negative tests proving unauthorized columns/RPCs fail.
4. **PostgreSQL Integration Tests:** Transaction-safe (`BEGIN; ... ROLLBACK;`) SQL tests verifying constraints, triggers, `SECURITY` modes, `search_path`, and `REVOKE`/`GRANT` privileges for any new migration in that phase.
5. **Multi-User Isolation Tests:** Verified separation across Student A, Student B, Admin, `manager`, `content_editor`, `super_admin`, and suspended (`is_active = false`) accounts.
6. **Responsive & Accessibility Testing:** Chromium checks across `360px`, `390px`, `768px`, `1024px`, `1366px`, `1440px` in Light & Dark mode (`0` horizontal overflow, keyboard navigation, `aria-*` semantics).
7. **Build & Lint Verification:** `npm.cmd run lint` (`0` errors), `npm.cmd run build` (`tsc -b && vite build` + PWA `generateSW`), clean `npx.cmd vitest run --maxWorkers=1`.
8. **Live Integration Acceptance:** Tracked cleanly per feature phase without resetting existing student data, culminating in **Final Gate** full production sign-off.

---

## 4. Detailed Phase-Wise Implementation Roadmap

---

### Phase 7.0 — Student Dashboard & Existing Integration Gaps

1. **Current Implementation Status:** **`PARTIALLY IMPLEMENTED`** — [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) blends 5 live cards with demo top KPI rings, demo Paper 1/2 breakdown, demo `Accuracy Trajectory`, demo `Recent Mock Results`, demo `Continue Learning`, demo `Weak Topics`, local-state targets, and stale Phase 1–3 notice (`line 418`). [navigation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/config/navigation.ts#L169) hardcodes unread badge `'2'`.
2. **Exact Missing Functionality:** Live bindings across all existing Phase 3–6 queries on Dashboard, live unread notification badge count in Sidebar/TopBar, removal of stale Phase 1–3 banner, and honest pending states for `7.1`–`7.4` cards.
3. **Admin-Side Requirements:** None mandatory in `7.0` *(Admin dashboard demo pipeline replacement sits cleanly in `8.0`)*.
4. **Student-Side Requirements:** Live accounts see real Paper 1 & Paper 2 syllabus progress, real `pyqStats`, real `Recent Mock Results`, real `Continue Learning` (from reading/video progress), real `Weak Topics` (`>= 5` attempts & `< 60%` + syllabus weak flags), real `Accuracy Trajectory` points (or clean empty state when `< 2` attempts exist), and live unread notifications badge. Cards awaiting `7.1`–`7.4` (`Study Targets`, `Target Date`, `Composite Readiness`) show explicit `"Pending Planner / Settings setup"` states without fake numbers.
5. **Database Dependencies:** Existing `0001`–`0018` tables only. **Zero new migrations.**
6. **Security Dependencies:** Demo Mode (`user.isDemo`) stays isolated from live DB; live sessions never display fake progress or expose unsubmitted mock answers.
7. **Service Architecture:** Reuse existing `studentProgressService`, `pyqAnalyticsService`, `practiceSessionService`, `mockAttemptService`, `materialProgressService`, `videoProgressService`, and `notificationService` + pure aggregation helpers in `src/lib/`.
8. **UI/UX Requirements:** Zero fake `"12-day streak"` or `"210 days"` on live accounts; clean empty states; responsive Light/Dark parity.
9. **Testing Strategy:** `StudentDashboardPage.test.tsx` testing (a) Demo Mode fallback, (b) Live Supabase mode with empty records (`0` fake metrics), (c) Live mode with populated queries & dynamic unread badge.
10. **Acceptance Criteria:** Zero static demo numbers rendered when `isLiveSupabase = true`; dynamic unread badge verified; `0` lint errors; Vitest & build pass.
11. **Dependencies on Previous Phases:** Phases 1–6 codebase and `0001`–`0018` schema.

---

### Phase 7.1 — Student Profile & Preferences (`/student/settings`)
> **Gate Status:** **`BLOCKED` (`NOT AUTHORIZED` — Resolve `P71-SEC-01`–`09` first)**

1. **Current Implementation Status:** **`NOT IMPLEMENTED`** (`/student/settings` missing; `user_preferences` unused; Paper II free-text modal only; `ThemeContext` `localStorage`-only). Tracked in [PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md) & [PHASE_7_1_SECURITY_REVIEW_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_SECURITY_REVIEW_REPORT.md).
2. **Exact Missing Functionality:** `/student/settings` (7 sections), searchable `Paper2SubjectSelector`, bidirectional `ThemeContext` DB sync, `preferencesService.ts`, and `student_practice_preferences` section.
3. **Admin-Side Requirements:** Published `exam_subjects` (`paper_number = 2`, `status = 'published'`) and `exam_cycles` govern student selectors.
4. **Student-Side Requirements:** Edit `full_name`, `target_cycle`, published Paper II subject (non-destructive switch preserving prior progress), daily study goal (`15–720` min), personal target date, language/study slot, spaced intervals, reminders, practice defaults (`student_practice_preferences`), theme, and password; email strictly read-only.
5. **Database Dependencies:** Forward migration **`0019_phase7_1_student_settings.sql`** (`NOT AUTHORIZED`): `user_preferences` additions (`target_exam_date`, `preferred_study_slot`, `study_reminder_enabled`, NULL-safe `spaced_intervals_days` check `P71-SEC-03`), `profiles` guard trigger, `user_preferences` & `student_practice_preferences` table grants (`P71-SEC-05`, `P71-SEC-08`), `paper2_subject_id` Paper 2 check (`P71-SEC-07`), `progress_weights` lock (`P71-SEC-02`).
6. **Security Dependencies:** Remediate `P71-SEC-01`–`09` first. **`profiles.is_active` Ownership Boundary:** Phase 7.1 protects `profiles.is_active` against student/non-super-admin self-modification (`42501`) and displays account status read-only; server-side suspension enforcement belongs to **Phase 8.2**.
7. **Service Architecture:** `preferencesService.ts` (`ignoreDuplicates: true` self-heal + strict `UPDATE`), `profileService.ts` safe whitelist, reuse `practiceSessionService` (`fetchStudentPracticePreferences`/`upsertStudentPracticePreferences`), `ThemeContext` + `AuthContext` hydration.
8. **UI/UX Requirements:** Accessible 7-section layout, custom/unpublished Paper II notice, upgraded Dashboard `Configure Paper 2` modal using `Paper2SubjectSelector` + `/student/settings` link.
9. **Testing Strategy:** Zod schema boundary tests, `preferencesService` multi-tab non-overwrite tests, RTL Settings tests, PostgreSQL `BEGIN; ... ROLLBACK;` tests verifying `P71-SEC-01`–`09`, `360px`–`1440px` Light/Dark responsive QA.
10. **Acceptance Criteria:** Zero open `P71-SEC-01`–`09` findings, `0019` PostgreSQL security tests pass, existing preferences/progress never overwritten, `0` lint/build errors.
11. **Dependencies on Previous Phases:** **Phase 7.0** and **Security Gate `G71`** (`P71-SEC-01`–`09` remediation & `0019` authorization) — intentionally parallel tracks that must both finish before `7.1` begins.

---

### Phase 7.2 — Study Planner & Persistent Study Targets (`/student/planner`)

1. **Current Implementation Status:** **`PLACEHOLDER`** ([StudentModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentModulePage.tsx#L39-L50)) + local-state Dashboard target widgets (`study_targets` & `study_sessions` unused & untyped).
2. **Exact Missing Functionality:** `plannerService.ts`, `StudentPlannerPage.tsx`, persistent Dashboard `Today's Study Targets` & `Upcoming Tasks`, daily/weekly agenda, overdue target rescheduler, study timer / session logger (`study_sessions`), and dynamic study streak engine.
3. **Admin-Side Requirements:** Published `papers`, `syllabus_units`, and `syllabus_topics` provide optional target deep links.
4. **Student-Side Requirements:** Manage daily/weekly study blocks, reschedule missed/overdue targets (`rescheduled_from_date`), log `study_sessions` minutes against `user_preferences.daily_study_target_minutes`, and track consecutive study streak.
5. **Database Dependencies:** Forward migration **`0020_phase7_2_study_planner.sql`** (security-reviewed): extend `study_targets` (nullable `paper_id`, `unit_id`, `topic_id`, `priority`, `completed_at`, `rescheduled_from_date`, `plan_source`); allow `'mcq'` in `activity_type` check (`study_targets`, `study_sessions`); update `types.ts`; enforce `REVOKE ALL ... FROM PUBLIC, anon`.
6. **Security Dependencies:** Verify `study_targets_own` & `study_sessions_own` (`auth.uid() = user_id`), student-to-student isolation (`Student A` vs `Student B`), zero reset of existing target records.
7. **Service Architecture:** `src/services/plannerService.ts` + pure date/streak/reschedule engine `src/lib/planner.ts`; migrate Dashboard target/task widgets onto TanStack Query mutations.
8. **UI/UX Requirements:** Day/week agenda view, overdue 1-click "Move to Today", study timer widget, Paper 1 vs Paper 2 planned time allocation bar.
9. **Testing Strategy:** Unit tests for streak gaps/local date normalization & rescheduling; mocked `plannerService` & Dashboard persistence RTL tests; PostgreSQL cross-student isolation tests.
10. **Acceptance Criteria:** Targets & logged sessions survive page reloads; Dashboard matches `/student/planner`; streak computes strictly from real sessions/activity; responsive & lint/build clean.
11. **Dependencies on Previous Phases:** **Phase 7.1** (`daily_study_target_minutes`, `preferred_study_slot`, `target_exam_date`).

---

### Phase 7.3 — Smart Revision Engine (`/student/revision`)

1. **Current Implementation Status:** **`PLACEHOLDER`** ([StudentModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentModulePage.tsx#L99-L110)). Partial flags live in `student_topic_progress` (`needs_revision`, `is_weak_flagged`), `question_bookmarks`, and `/student/mcq` (`weak_topic`/`revision` drill tabs); `revision_schedules` & `student_weak_topics` unused & untyped.
2. **Exact Missing Functionality:** `revisionService.ts`, pure spaced-repetition scheduler `src/lib/revision.ts`, `StudentRevisionPage.tsx`, interval advancement (`user_preferences.spaced_intervals_days`), pre/post accuracy deltas, unified weak-topic sync (`student_weak_topics`), and direct drill launch into `/student/mcq`.
3. **Admin-Side Requirements:** None mandatory beyond existing published topics/questions.
4. **Student-Side Requirements:** Manage Due Today / Overdue / Upcoming / Completed queues built from syllabus weak/revision flags, weak practice/PYQ/mock topics (`>= 5` attempts & `< 60%`), and bookmarked difficult/wrong questions; complete reviews or launch drills recording accuracy improvement.
5. **Database Dependencies:** Forward migration **`0021_phase7_3_smart_revision.sql`** (security-reviewed): `CHECK (topic_id IS NOT NULL OR question_id IS NOT NULL)`, `source_reason`, `revision_step >= 1`, `notes` on `revision_schedules`; partial unique pending indexes per `(user_id, topic_id)` / `(user_id, question_id)`; update `types.ts`.
6. **Security Dependencies:** Preserve `0015` column locks — fetch `revision_schedules` question previews using **strictly `SAFE_QUESTION_COLUMNS`** (never `explanation`, `is_correct`, `match_pair_key`, `verified_answer_key`) and execute drills via Phase 5 `createPracticeSession` + `submit_practice_session` RPCs.
7. **Service Architecture:** `src/services/revisionService.ts` reusing `studentProgressService`, `practiceSessionService`, `pyqAnalyticsService`, and `mockAttemptService`.
8. **UI/UX Requirements:** Clear `Topic Revision` vs `Question Drill` pills, pre/post accuracy delta badge, overdue `Complete` / `Snooze` / `Practice Now` controls.
9. **Testing Strategy:** Unit tests for `[1, 3, 7, 21]` interval progression, `>= 5` attempt threshold, overdue math, and deduplication; PostgreSQL partial-unique & safe-column query tests; RTL queue tests.
10. **Acceptance Criteria:** Completing revisions updates `revision_step`, `scheduled_for`, and pre/post accuracy; `< 5` attempt topics never falsely marked weak; zero answer-key exposure; lint/build/tests pass.
11. **Dependencies on Previous Phases:** **Phase 7.1** (`spaced_intervals_days`, `study_reminder_enabled`) and **Phase 7.2** (`study_sessions` time/revision logging).

---

### Phase 7.4 — Student Analytics & Explainable Exam Readiness (`/student/analytics` + Dashboard Ring)

1. **Current Implementation Status:** **`PARTIALLY IMPLEMENTED`** — PYQ (`pyqAnalyticsService.ts`), Practice (`StudentPracticeAnalyticsPage.tsx`), and Mock (`StudentMocksHubPage.tsx` Analytics tab) analytics operate separately; unified **Explainable Exam Readiness**, study-hours analytics, and `student_paper_progress` integration are missing.
2. **Exact Missing Functionality:** `src/lib/readiness.ts` implementing strict evidence-gated composite readiness, Dashboard `Exam Readiness` live integration, expanded `StudentPracticeAnalyticsPage.tsx` (Readiness Breakdown, Study Effort, Revision Gain), and optional `student_paper_progress` snapshot persistence.
3. **Admin-Side Requirements:** Aligns paper-level metric semantics for Phase 8.1 cohort reporting.
4. **Student-Side Requirements — Exact Explainable Readiness Formula, Mock Aggregation & Exhaustive State Rules:**
   - **Strict Decoupling & Zero Double-Counting:** `Syllabus Completion %` (`calculateSyllabusAnalytics`, `1:2` Paper 1 : Paper 2 over `student_topic_progress` [`0005:3–18`, `0008:69–74`]) stays permanently separated from `Exam Readiness %`. Each of the 4 readiness pillars reads strictly from **one disjoint source table** so zero attempts or questions count twice:
     - **Pillar 1 (`45%`) — Timed Mock Performance (`test_attempts`, `mock_tests`, `mock_test_sections`, `papers`):**
       - *Mock `test_mode` Eligibility vs. Schema Enum:* `public.mock_tests.test_mode` (`0004:113`) permits 7 CHECK values: `'paper_1'`, `'paper_2'`, `'full_length'`, `'unit_test'`, `'topic_test'`, `'pyq_mock'`, `'custom'`. **Only standardized full-paper exam simulations enter Pillar 1 readiness: `mock_tests.test_mode IN ('full_length', 'paper_1', 'paper_2')`** (`"Combined Paper I + Paper II"`, `"Paper I Full-Length"`, `"Paper II Subject Full-Length"` in `AdminMockBuilderPage.tsx:67–69` & `StudentMocksHubPage.tsx:207–209`). All other modes remain valid in `Mock Analytics` but are **excluded from Pillar 1**: `'unit_test'` (`"Sectional / Unit Mock"`) and `'topic_test'` (`"Topic-Based Mock"`) measure narrow unit/topic slices rather than full-paper exam stamina and would inflate readiness; `'pyq_mock'` (`"Previous Year Mock"`) is excluded to avoid conceptual overlap with Pillar 2 (`pyq_attempts`); `'custom'` (schema fallback only, omitted from `AdminMockBuilderPage.tsx`) is excluded so non-standard mixes cannot skew readiness.
       - *Mock Attempt Eligibility Filter (Per-Attempt Minimum):* An attempt $k$ in `public.test_attempts` belongs to the qualifying set $\mathcal{A}_{\text{qual}}$ **iff** its parent `mock_tests.test_mode IN ('full_length', 'paper_1', 'paper_2')`, `status IN ('submitted', 'auto_submitted')` (`0004:140`), `submitted_at IS NOT NULL` (`0004:139`), `max_marks > 0` (`0016:82`), AND `attempt_question_count = (correct_count + incorrect_count + unattempted_count) >= 10` (`0004:142–144`) **within that single attempt** (never cumulative across `< 10`-question mini-quizzes). All `in_progress`, `abandoned`, `submitted_at IS NULL`, `max_marks <= 0`, excluded-`test_mode`, and `< 10`-question attempts are filtered out before windowing.
       - *Window Selection & Unambiguous Definition of $M$:* Order $\mathcal{A}_{\text{qual}}$ by `(submitted_at DESC, id DESC)` and select the top `5` rows (`LIMIT 5`) into $\mathcal{A}_{\text{sel}}$. **Everywhere in this specification, $M = |\mathcal{A}_{\text{sel}}| = \min(5, |\mathcal{A}_{\text{qual}}|) \in \{0, 1, 2, 3, 4, 5\}$ denotes the exact count of selected qualifying attempts in this last-five window.** Thus $M \ge 1 \iff |\mathcal{A}_{\text{qual}}| \ge 1$ and $M \ge 3 \iff |\mathcal{A}_{\text{qual}}| \ge 3$. For each $k \in \mathcal{A}_{\text{sel}}$, let $w_k^{\text{rec}} = 1.0$ if `submitted_at >= NOW() - INTERVAL '90 days'` else $0.5$. Eligibility **`P1_eligible`** holds iff $M \ge 1$.
       - *Deterministic Single-Contribution Routing, `max_marks` Normalization & Zero Paper Inference:* Every $k \in \mathcal{A}_{\text{sel}}$ is routed **at most once** using `mock_tests.test_mode`, `test_attempts.percentage_pct` (`0016:84`, normalized $[0, 100]$ across differing `max_marks` such as `100`-mark Paper 1, `200`-mark Paper 2, and `300`-mark combined mocks), and `test_attempts.section_breakdown` JSONB (`0016:88`, `0018:541–571` array of `{ section_id, paper_number, total_questions, marks_obtained, max_marks }`):
         1. **Paper 1 Full-Length (`test_mode = 'paper_1'`):** Enters **Paper 1 Pool ($\mathcal{A}_1$)** once as $(s_{k,1}, w_k^{\text{rec}})$ with normalized $s_{k,1} = \operatorname{clamp}_{[0,100]}(\text{percentage\_pct})$.
         2. **Paper 2 Full-Length (`test_mode = 'paper_2'`):** Enters **Paper 2 Pool ($\mathcal{A}_2$)** once as $(s_{k,2}, w_k^{\text{rec}})$ with normalized $s_{k,2} = \operatorname{clamp}_{[0,100]}(\text{percentage\_pct})$.
         3. **Combined Mock WITH Complete Disjoint Both-Paper Section Attribution (`test_mode = 'full_length'`):** Valid iff `jsonb_array_length(section_breakdown) >= 2`, every entry has `paper_number IN (1, 2)`, `Σ sec.total_questions = attempt_question_count`, `Σ sec.max_marks = attempt.max_marks`, `Σ sec.marks_obtained = attempt.total_score`, AND both $\sum_{\text{paper}=1} \text{max\_marks} > 0$ and $\sum_{\text{paper}=2} \text{max\_marks} > 0$. Decomposes $k$ across strictly disjoint sections into normalized paper percentages:
            $$s_{k,1} = \operatorname{clamp}_{[0,100]}\!\left(\frac{\sum_{\text{sec}:\,\text{paper\_number}=1} \text{marks\_obtained}}{\sum_{\text{sec}:\,\text{paper\_number}=1} \text{max\_marks}} \times 100\right), \qquad s_{k,2} = \operatorname{clamp}_{[0,100]}\!\left(\frac{\sum_{\text{sec}:\,\text{paper\_number}=2} \text{marks\_obtained}}{\sum_{\text{sec}:\,\text{paper\_number}=2} \text{max\_marks}} \times 100\right)$$
            $(s_{k,1}, w_k^{\text{rec}})$ enters $\mathcal{A}_1$ and $(s_{k,2}, w_k^{\text{rec}})$ enters $\mathcal{A}_2$ (zero question overlap -> zero double-counting).
         4. **Combined Mock WITHOUT Complete Both-Paper Section Attribution (`test_mode = 'full_length'` failing Rule 3):** **NEVER infer, split, or prorate Paper 1 or Paper 2 sub-scores from an undivided `percentage_pct`.** Contributes once as $(s_k = \operatorname{clamp}_{[0,100]}(\text{percentage\_pct}), w_k^{\text{rec}})$ solely to the **Undivided Combined Pool ($\mathcal{A}_U$)**. It sets neither `has_p1_mock_evidence` nor `has_p2_mock_evidence`, suppresses Paper 1 vs Paper 2 breakdown for $\mathcal{A}_U$ as unavailable, and contributes to Pillar 1 **only under `Early Baseline`** ($\mathcal{A}_U$ is strictly excluded from both the numerator and denominator of **`Calibrated`**).
       - *Exact State-Dependent Recency-Weighted Pool Aggregation:* Define normalized pool totals over $\mathcal{A}_{\text{sel}}$:
         $$W_1 = \sum_{k \in \mathcal{A}_1} w_k^{\text{rec}}, \quad P_{1,\text{mock}} = \frac{\sum_{k \in \mathcal{A}_1} w_k^{\text{rec}} s_{k,1}}{W_1} \;\; (W_1 > 0); \qquad W_2 = \sum_{k \in \mathcal{A}_2} w_k^{\text{rec}}, \quad P_{2,\text{mock}} = \frac{\sum_{k \in \mathcal{A}_2} w_k^{\text{rec}} s_{k,2}}{W_2} \;\; (W_2 > 0)$$
         $$W_U = \sum_{k \in \mathcal{A}_U} w_k^{\text{rec}}, \quad U_{\text{mock}} = \frac{\sum_{k \in \mathcal{A}_U} w_k^{\text{rec}} s_k}{W_U} \;\; (W_U > 0); \qquad W_{\text{split}} = \sum_{\text{distinct } k \in \mathcal{A}_{\text{sel}} \setminus \mathcal{A}_U} w_k^{\text{rec}}$$
         Notice $W_{\text{split}} + W_U = \sum_{k \in \mathcal{A}_{\text{sel}}} w_k^{\text{rec}}$ counts every selected attempt **exactly once** (a decomposed `full_length` attempt contributes $w_k^{\text{rec}}$ once to $W_{\text{split}}$, never $2 w_k^{\text{rec}}$). Because $\mathcal{A}_U$ is permitted only in **`Early Baseline`**, Pillar 1 uses two state-dependent formulas:
         - **When State = `Early Baseline` ($\text{Score}_{1,\text{early}}$):** Includes $\mathcal{A}_U$ whole-attempt scores via $U_{\text{mock}}$ when $W_U > 0$, without inferring individual Paper 1 or Paper 2 sub-scores.
         - **When State = `Calibrated` ($\text{Score}_{1,\text{cal}}$):** Requires $M \ge 3$, $E = 4$, and `allSixPaperFlags = true` (which guarantees $W_1 > 0$ and $W_2 > 0$). **Excludes $\mathcal{A}_U$ ($W_U$ and $U_{\text{mock}}$) entirely from both the Pillar 1 numerator and denominator** (`0` weight):
           $$\text{Score}_{1,\text{cal}} = \frac{1 \cdot P_{1,\text{mock}} + 2 \cdot P_{2,\text{mock}}}{3} \qquad (W_1 > 0 \;\land\; W_2 > 0)$$
         | Pool Case | Pool Availability (`A_sel`) | `Early Baseline` Formula (`Score_{1,early}`) | `Calibrated` Formula (`Score_{1,cal}`) | Paper Mock Flags |
         |---|---|---|---|---|
         | **M1** | $W_1 > 0,\; W_2 > 0,\; W_U = 0$ | $\frac{1 \cdot P_{1,\text{mock}} + 2 \cdot P_{2,\text{mock}}}{3}$ *(if $M < 3$, $E < 4$, or a PYQ/practice flag is `false`)* | $\frac{1 \cdot P_{1,\text{mock}} + 2 \cdot P_{2,\text{mock}}}{3}$ | `p1 = true`, `p2 = true` |
         | **M2** | $W_1 > 0,\; W_2 > 0,\; W_U > 0$ | $\frac{W_{\text{split}} \cdot \left(\frac{P_{1,\text{mock}} + 2 P_{2,\text{mock}}}{3}\right) + W_U \cdot U_{\text{mock}}}{W_{\text{split}} + W_U}$ | $\frac{1 \cdot P_{1,\text{mock}} + 2 \cdot P_{2,\text{mock}}}{3}$ **($\mathcal{A}_U$ excluded from numerator & denominator)** | `p1 = true`, `p2 = true` |
         | **M3** | $W_1 > 0 \oplus W_2 > 0,\; W_U \ge 0$ | $\frac{W_{\text{split}} \cdot P_{\text{avail},\text{mock}} + W_U \cdot U_{\text{mock}}}{W_{\text{split}} + W_U}$ | **Unreachable** (`allSixPaperFlags = false` blocks `Calibrated`) | One `true`, one `false` |
         | **M4** | $W_1 = 0,\; W_2 = 0,\; W_U > 0$ | $U_{\text{mock}}$ | **Unreachable** (`allSixPaperFlags = false` blocks `Calibrated`) | `p1 = false`, `p2 = false` |
       - *Recalculated Worked Example (Pool Case M2 — `Calibrated` Exclusion vs. `Early Baseline` Inclusion):* Suppose $\mathcal{A}_{\text{sel}}$ has $M = 4$ attempts: `k1` (`paper_1`, `w=1.0`, `72/100 = 72%`), `k2` (`paper_2`, `>90d` so `w=0.5`, `120/200 = 60%`), `k3` (`full_length` with tagged sections: P1 `68/100 = 68%`, P2 `140/200 = 70%`, `w=1.0`), and `k4` (`full_length` without section attribution, `w=1.0`, `192/300 = 64%`), with other pillars $\text{Score}_2 = 74\%$, $\text{Score}_3 = 80\%$, $\text{Score}_4 = 70\%$, $E = 4$:
         - Split pools: $P_{1,\text{mock}} = \frac{1.0(72) + 1.0(68)}{1.0 + 1.0} = 70.00\%$ ($W_1 = 2.0 > 0$), $P_{2,\text{mock}} = \frac{0.5(60) + 1.0(70)}{0.5 + 1.0} = \frac{100}{1.5} = 66.\overline{6}\%$ ($W_2 = 1.5 > 0$), weighted `1:2` split score $= \frac{70 + 2(200/3)}{3} = \frac{610}{9} \approx 67.78\%$ ($W_{\text{split}} = w_{k1}+w_{k2}+w_{k3} = 2.5$). Undivided pool: $U_{\text{mock}} = 64.00\%$ ($W_U = 1.0$).
         - **Case (a) — All 6 coverage flags `true` -> State = `Calibrated`** ($M = 4 \ge 3$, $E = 4$, `has_p1_mock_evidence = true`, `has_p2_mock_evidence = true`, all PYQ/practice flags `true`): **`k4` ($\mathcal{A}_U$) is excluded from both numerator and denominator of Pillar 1**, so $\text{Score}_{1,\text{cal}} = \frac{70.00 + 2(66.\overline{6})}{3} = \frac{610}{9} \approx 67.78\%$, giving **`Calibrated` $= 0.45\left(\frac{610}{9}\right) + 0.25(74) + 0.20(80) + 0.10(70) = 30.50 + 18.50 + 16.00 + 7.00 = 72.00\%$** (`72%` rounded).
         - **Case (b) — Counterfactual with 1 missing paper flag (e.g., `has_p2_practice_evidence = false`, `Score_3 = 80%` from Paper 1 only) -> State = `Early Baseline`:** Because `Calibrated` is blocked, $\mathcal{A}_U$ **does** enter Pillar 1, giving $\text{Score}_{1,\text{early}} = \frac{2.5(67.78) + 1.0(64.00)}{3.5} = 66.70\%$ and **`Early Baseline` $= 0.45(66.70) + 0.25(74) + 0.20(80) + 0.10(70) = 71.52\%$** (`72%` rounded, flagged `Missing Paper 2 Practice`).
     - **Pillar 2 (`25%`) — PYQ Mastery (`pyq_attempts` [`0010:107–118`] joined to `questions.paper_id -> papers.paper_number`):** Distinct latest-per-question `pyq_attempts` (never reading `test_answers` or `practice_session_answers`). Score = `0.70 × PYQ Accuracy % + 0.30 × min(100, (distinct_pyqs / max(20, published_pyqs)) × 100)`, `1:2` Paper 1 : Paper 2 weighted when both papers have `pyq_attempts` (else available paper only + missing-paper flag). **`P2_eligible`:** `distinct_attempted_pyqs >= 10`.
     - **Pillar 3 (`20%`) — Topic Practice Accuracy (`practice_sessions.status = 'submitted'`, `practice_session_answers` [`0012`] joined to `questions.paper_id -> papers.paper_number`):** Recency-weighted accuracy (`answered_at`/`updated_at` `<= 60d` = `1.0×`, `> 60d` = `0.5×`), `1:2` Paper 1 : Paper 2 weighted when both papers have answers (else available paper only + missing-paper flag). **`P3_eligible`:** `submitted_practice_answers >= 15`.
     - **Pillar 4 (`10%`) — Revision & Study Consistency (`revision_schedules` [`0005:62–75`], `study_sessions` [`0005:34–47`], `user_preferences.daily_study_target_minutes` [`0002:29`]):** Trailing `14`-day ratio `0.50 × (completed due revisions / max(1, total due revisions)) + 0.50 × (days with SUM(duration_minutes) >= 0.50 × daily_study_target_minutes / 14)`. **`P4_eligible`:** `due_revisions_14d >= 3 OR qualifying_study_days_14d >= 3`.
   - **Independent Six-Flag Paper Coverage Contract (Mandatory for `Calibrated`):**
     An eligible pillar does **not** imply balanced Paper 1 & Paper 2 coverage. All six independent booleans are evaluated separately:
     1. `has_p1_mock_evidence`: `W_1 > 0` (at least `1` qualifying attempt in $\mathcal{A}_{\text{sel}}$ contributes explicit Paper 1 marks).
     2. `has_p2_mock_evidence`: `W_2 > 0` (at least `1` qualifying attempt in $\mathcal{A}_{\text{sel}}$ contributes explicit Paper 2 marks).
     3. `has_p1_pyq_evidence`: `>= 5` distinct Paper 1 PYQs in `pyq_attempts`.
     4. `has_p2_pyq_evidence`: `>= 5` distinct Paper 2 PYQs in `pyq_attempts`.
     5. `has_p1_practice_evidence`: `>= 5` submitted Paper 1 answers in `practice_session_answers`.
     6. `has_p2_practice_evidence`: `>= 5` submitted Paper 2 answers in `practice_session_answers`.
     `allSixPaperFlags` holds iff **all six booleans are `true`**.
   - **Mutually Exclusive & Exhaustive Readiness States** *(using $M = |\mathcal{A}_{\text{sel}}| \in \{0..5\}$ and $E$ = count of eligible pillars in $\{0..4\}$)*:
     1. **`Insufficient Evidence` (Numeric Score Suppressed -> `null` / `—`, NEVER `0–100%`):** Iff **`NOT P1_eligible`** ($M = 0$) **OR** **`E < 2`**.
     2. **`Early Baseline` ($\sum_{i:\,\text{eligible}} \text{score}_i \cdot w_i \big/ \sum_{i:\,\text{eligible}} w_i$, using `score_1 = Score_{1,early}`):** Iff **`P1_eligible` AND `E >= 2` AND NOT `Calibrated`** (exhaustively covering $M \in \{1, 2\}$; $M \in \{3, 4, 5\}$ with $E \in \{2, 3\}$; or $M \in \{3, 4, 5\}$ and $E = 4$ with `allSixPaperFlags = false`). Explicitly lists missing pillars and any `false` paper flags.
     3. **`Calibrated` (`0.45*Score_{1,cal} + 0.25*P2 + 0.20*P3 + 0.10*P4`, strictly excluding $\mathcal{A}_U$):** Iff **`M >= 3`** (within $\mathcal{A}_{\text{sel}}$) AND **`E = 4`** AND **`allSixPaperFlags = true`**.
   - **Deterministic Edge-Case Matrix:**
     | Case | Scenario | Result |
     |---|---|---|
     | **A** | Both papers in mocks & PYQs (`has_p1/p2_mock = true`, `has_p1/p2_pyq = true`), **only 1 paper in practice** (`has_p2_practice = false`). | **`Early Baseline`** (`Score_{1,early}`) — Practice uses available paper only; flags `Missing Paper 2 Practice`; `Calibrated` blocked (`allSixPaperFlags = false`) even if $M \ge 3, E = 4$. |
     | **B** | Paper 1 PYQ evidence (`has_p2_pyq = false`) & Paper 2 practice evidence (`has_p1_practice = false`), both papers in mocks (`has_p1/p2_mock = true`). | **`Early Baseline`** (`Score_{1,early}`) — P2 uses Paper 1 PYQs, P3 uses Paper 2 Practice; `Calibrated` blocked (`has_p2_pyq` & `has_p1_practice` both `false`). |
     | **C** | Combined (`full_length`) mocks **without** section `paper_number` attribution (`W_1 = W_2 = 0, W_U > 0`). | **`Early Baseline`** (`Score_{1,early} = U_mock`, **Pool Case M4**) if $E \ge 2$, or **`Insufficient Evidence`** if $E < 2$. Zero P1/P2 score inference; `has_p1/p2_mock_evidence = false` locks `Calibrated`. |
     | **D** | Only Paper 1 mocks (`has_p1_mock = true`, `has_p2_mock = false`), both papers in PYQs & practice (`4` PYQ/practice flags `true`). | **`Early Baseline`** — Pillar 1 uses Paper 1 mocks (`Score_{1,early}`, **Pool Case M3**), flags `Missing Paper 2 Timed Mock`, and locks `Calibrated` even if $M \ge 3, E = 4$. |
     | **E** | Multiple Paper 1 & Paper 2 sectional mocks **plus** combined (`full_length`) mocks. | Top `5` qualifying attempts by `(submitted_at DESC, id DESC)` ($M = |\mathcal{A}_{\text{sel}}| \le 5$) routed disjointly into $\mathcal{A}_1, \mathcal{A}_2, \mathcal{A}_U$ with $90\text{d}$ recency weights (**Pool Case M1/M2**). If **`Early Baseline`**, uses $\text{Score}_{1,\text{early}}$ (including $\mathcal{A}_U$ if present); if **`Calibrated`** ($M \ge 3, E = 4$, all 6 flags `true`), uses $\text{Score}_{1,\text{cal}}$ (**$\mathcal{A}_U$ excluded from both numerator & denominator**). Zero double-counting or paper inference. |
     | **F** | Two `5`-question submitted mocks (`10` cumulative questions, `0` mocks with `>= 10`Q). | **`Insufficient Evidence`** — Score suppressed (`—`). Neither mock meets per-attempt `>= 10`Q threshold ($M = 0 \implies \neg\text{P1\_eligible}$). |
     | **G** | One valid `10`-question submitted mock plus several `in_progress` / `abandoned` / `< 10`Q attempts. | Incomplete attempts ignored; $M = 1$ qualifying mock (`P1_eligible = true`). **`Early Baseline`** (`Score_{1,early}`) if $E \ge 2$ (`Calibrated` locked since $M = 1 < 3$); **`Insufficient Evidence`** if $E < 2$. |
5. **Database Dependencies:** Reuse `student_paper_progress` (`0005`, `student_paper_progress_own` RLS), add TS types in `types.ts`, optionally tighten `REVOKE ALL ... FROM PUBLIC, anon`.
6. **Security Dependencies:** Reads strictly student-owned submitted attempts/progress; never reads active drafts or protected keys.
7. **Service Architecture:** Pure `src/lib/readiness.ts` + snapshot sync helper in `studentProgressService.ts`.
8. **UI/UX Requirements:** Dual rings (`Syllabus Completion %` vs `Exam Readiness %`), formula & six-flag inspection drawer listing exact numerator/denominator inputs, missing pillars, and missing-paper notices.
9. **Testing Strategy:** Exhaustive unit tests on `readiness.ts` covering all 7 edge cases (`A`–`G`), mutual exclusivity across `Insufficient Evidence` / `Early Baseline` / `Calibrated`, zero double-counting of decomposed vs undivided mocks, `90d`/`60d`/`14d` decay, and `1:2` Paper weighting; RTL Readiness UI tests.
10. **Acceptance Criteria:** Live Dashboard `Exam Readiness` ring uses `readiness.ts`; all 7 edge cases (`A`–`G`) produce deterministic states without misleading numeric scores or paper inference; Mock/PYQ/Practice remain isolated; `0` lint/build errors.
11. **Dependencies on Previous Phases:** **Phase 7.0**, **Phase 7.1**, **Phase 7.2**, and **Phase 7.3**.

---

### Phase 8.0 — Admin Operations (`/admin/operations`)

1. **Current Implementation Status:** **`PLACEHOLDER`** ([AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx#L90-L106)) + demo pipeline section on `AdminDashboardPage.tsx`.
2. **Exact Missing Functionality:** Versioned Admin study-plan templates (`recommended_study_plans`, `recommended_study_plan_items`), operational revision interval presets, anonymized/aggregated curriculum progress oversight (unit/topic completion bottlenecks), and replacement of demo `Quick Actions` & `Pipeline` on `AdminDashboardPage.tsx` with live aggregates.
3. **Admin-Side Requirements:** Create, version (`template_version`), publish, and archive recommended 2027 study plans; inspect aggregated unit completion rates and weak-topic hotspots across cohorts; view real `AdminDashboardPage.tsx` pipeline counts.
4. **Student-Side Requirements:** Optional additive `"Import Recommended Plan"` action inside `/student/planner` with preview — **never** resetting or overwriting existing `study_targets`.
5. **Database Dependencies:** Forward migration **`0022_phase8_admin_operations.sql`** (security-reviewed): `recommended_study_plans`, `recommended_study_plan_items` (own `status` + `template_version` lifecycle, independent of Phase 8.3 `platform_settings`), and audited `SECURITY DEFINER SET search_path = public` admin oversight RPCs (`is_admin()`).
6. **Security Dependencies:** **Do NOT weaken `student_topic_progress_own` / `study_targets_own` RLS for direct admin table reads** — route cohort aggregates strictly through `is_admin()`-checked `SECURITY DEFINER` RPCs with `REVOKE EXECUTE FROM PUBLIC, anon`.
7. **Service Architecture:** `src/services/adminOperationsService.ts` + live dashboard pipeline queries in `adminService.ts`.
8. **UI/UX Requirements:** `AdminOperationsPage.tsx` (`Study Plan Templates`, `Revision Defaults`, `Curriculum Bottlenecks`) + live `AdminDashboardPage.tsx`.
9. **Testing Strategy:** Service & RTL tests for versioned template CRUD and additive non-destructive student import; PostgreSQL test proving Student JWT fails admin oversight RPCs (`42501`).
10. **Acceptance Criteria:** `/admin/operations` replaces placeholder; `AdminDashboardPage.tsx` shows 100% live pipeline counts; importing a plan appends safely without deleting existing targets.
11. **Dependencies on Previous Phases:** **Phase 7.2** (`study_targets` structure) and **Phase 7.3** (`revision_schedules` / `student_weak_topics` metrics). **Independent of Phase 8.3.**

---

### Phase 8.1 — Admin Analytics & Reporting (`/admin/analytics`)

1. **Current Implementation Status:** **`PLACEHOLDER`** ([AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx#L107-L119)). Only static Question Bank coverage exists on `/admin/question-bank`.
2. **Exact Missing Functionality:** Cohort mock score distributions, question item-difficulty calibration (`attempt_count`, `% correct`, skip rate, avg response time), content/video engagement metrics, and CSV/JSON export.
3. **Admin-Side Requirements:** Filterable cohort & item-calibration dashboards (`By Cycle`, `By Paper`, `By Mock`, `By Format`) + sanitized CSV/JSON export.
4. **Student-Side Requirements:** None directly.
5. **Database Dependencies:** Security-reviewed `is_admin()`-gated `SECURITY DEFINER SET search_path = public` aggregate RPCs (`get_admin_cohort_analytics`, `get_admin_question_calibration`).
6. **Security Dependencies:** `REVOKE EXECUTE FROM PUBLIC, anon`; strict `is_admin()` checks; CSV formula-injection escaping (`=`, `+`, `-`, `@`, `\t`, `\r`) in export helpers.
7. **Service Architecture:** `src/services/adminAnalyticsService.ts` + `src/lib/csvExport.ts`.
8. **UI/UX Requirements:** `AdminAnalyticsPage.tsx` with Recharts distributions, item-flagging table (`< 25%` too hard / `> 95%` trivial), responsive export controls.
9. **Testing Strategy:** Unit tests for CSV formula-injection sanitization & calibration metrics; PostgreSQL negative test blocking Student JWT calls to admin RPCs; RTL chart/table tests.
10. **Acceptance Criteria:** `/admin/analytics` renders live cohort & question diagnostics; Student JWT RPC calls rejected (`42501`); exported CSVs sanitized; lint/Vitest/build pass.
11. **Dependencies on Previous Phases:** **Phase 7.4** (aligned paper/readiness metric semantics) + Phases 5–6 data tables.

---

### Phase 8.2 — Admin User Management & RBAC (`/admin/users`)

1. **Current Implementation Status:** **`PARTIALLY IMPLEMENTED`** — [AdminUsersPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminUsersPage.tsx) lists users & calls `assign_user_role()` for `super_admin`, **but lacks search/pagination, role revocation, `is_active` suspension enforcement, and `manager` / `content_editor` UI scoping**.
2. **Exact Missing Functionality:** User search/role-filter/pagination; safe `revoke_user_role()` RPC (preventing self-demotion & last-`super_admin` removal); standalone **PostgreSQL/RLS `profiles.is_active` suspension/reactivation enforcement** (`set_user_active_status` RPC + `is_active_account()` RLS/RPC guard + mandatory reason in `admin_activity_logs`); supplementary GoTrue auth ban/session revocation sync (via Phase 9.0 Edge Function when available); and DB-backed `manager` & `content_editor` route/RLS scoping.
3. **Admin-Side Requirements (`is_active` Ownership):** `super_admin` can grant/revoke roles (`user_roles`), suspend/reactivate accounts (`profiles.is_active = false/true` via `set_user_active_status` RPC with mandatory reason logged in `admin_activity_logs`), and audit role history; `admin` gets searchable read-only roster visibility; `manager`/`content_editor` get scoped UI views matching RLS.
4. **Student-Side Requirements:** Suspended accounts (`is_active = false`) blocked immediately at the PostgreSQL RLS/RPC layer (even without GoTrue Edge Function availability) and routed in the frontend to a clear "Account Suspended — Contact Support" view.
5. **Database Dependencies:** Dedicated security-reviewed RBAC migration: `revoke_user_role(target_user_id, role)`, `set_user_active_status(target_user_id, is_active, reason)`, standalone `is_active_account()` PostgreSQL guard integrated into RLS/RPC access checks (preserving Phase 6 historical integrity). GoTrue token/ban revocation is **supplementary** (optional Phase 9.0 Edge hook once Edge infrastructure exists, never a prerequisite for blocking DB access).
6. **Security Dependencies:** **Dedicated RBAC Security Design Review required before SQL creation.** Must enforce: (a) **No suspended user (`is_active = false`) may retain PostgreSQL database or RPC access merely because an Edge Function is unavailable or Phase 9.0 is unbuilt**; (b) **Targeted multi-user/RLS verification** proving Student, `admin`, `content_editor`, `manager`, `super_admin`, and suspended (`is_active = false`) isolation; (c) last-`super_admin` non-removability & regular `admin` blocked from modifying `super_admin`; (d) `manager`/`content_editor` enforced in PostgreSQL RLS, never frontend-only checks. **Does NOT require full Phase 6 final production acceptance.**
7. **Service Architecture:** Extend `adminService.ts` + align `ProtectedRoute.tsx`, `ADMIN_NAV_ITEMS`, and `App.tsx` role gates strictly with PostgreSQL RLS; isolate optional GoTrue ban-sync call as non-blocking supplementary step once Phase 9.0 Edge Functions are deployed.
8. **UI/UX Requirements:** Searchable/paginated roster, role badges, `ConfirmDialog` requiring reason text for suspension/role removal, activity log drawer.
9. **Testing Strategy:** PostgreSQL integration tests proving (a) `is_active = false` blocks DB/RPC reads/writes purely inside PostgreSQL with zero Edge Function running, (b) last-`super_admin` lock, (c) `admin` vs `super_admin` boundary, (d) `manager`/`content_editor` RLS matrix; RTL `AdminUsersPage` tests.
10. **Acceptance Criteria:** Zero self-lockout possible; `is_active = false` enforces hard PostgreSQL denial independently of GoTrue/Edge availability; targeted Phase 8.2 multi-user security verification passes; lint/Vitest/build pass.
11. **Dependencies on Previous Phases:** **Phase 7.1** (`profiles.is_active` tamper protection baseline).

---

### Phase 8.3 — Admin Settings & Content Approval Workflow (`/admin/settings` + `content_approval_logs`)

1. **Current Implementation Status:** **`PLACEHOLDER`** ([AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx#L146-L158)) + **`NOT IMPLEMENTED`** (`content_approval_logs` table `0005` unused; `AdminDashboardPage.tsx` simulated guard `line 629`).
2. **Exact Missing Functionality:** Persistent `platform_settings` table (active default `exam_cycle_id`, global `progress_weights` template, verification staleness threshold, multi-exam/SET flags), `/admin/settings` management UI, full `content_approval_logs` recording across Exam Info/Syllabus/Materials/YouTube/PYQs/Questions/Mocks, and removal of Phase 1 dashboard simulation dialog.
3. **Admin-Side Requirements:** Configure platform-wide defaults, review pending `draft`/`review` items across modules, record approval/rejection notes in `content_approval_logs` with clear separation between **review/approval** and **official NTA verification**.
4. **Student-Side Requirements:** Consistent verified provenance metadata on published resources (`content_approval_logs` stays strictly admin-only).
5. **Database Dependencies:** Forward migration (security-reviewed): `public.platform_settings` (`is_admin()`/`is_super_admin()` write, non-secret flag read for `authenticated`) + service integration with existing `public.content_approval_logs` (`0005`, `0006` RLS).
6. **Security Dependencies:** Enforce `reviewer_id = auth.uid()` on `content_approval_logs` (`0006` line `366`); prohibit API secrets in `platform_settings`; validate `progress_weights` positive sum.
7. **Service Architecture:** `src/services/platformSettingsService.ts` + `logContentApproval()` helper in `adminService.ts` wired into publish/archive flows.
8. **UI/UX Requirements:** `AdminSettingsPage.tsx` (`Platform Defaults`, `Progress Weights`, `Content Review Queue & Logs`, `Multi-Exam Flags`).
9. **Testing Strategy:** Service & RTL tests for `platform_settings` validation, `content_approval_logs` insertion on review->publish transitions, and PostgreSQL admin-only write checks.
10. **Acceptance Criteria:** `/admin/settings` persists platform config; publish/archive transitions log `content_approval_logs`; simulated dashboard guard retired; zero placeholder Admin routes remain (outside optional `Phase 11.0`).
11. **Dependencies on Previous Phases:** **Phase 8.2** (RBAC roles & `content_editor`/`admin` reviewer permissions).

---

### Phase 9.0 — Notifications, Offline Capabilities & Advanced Integrations

1. **Current Implementation Status:** **`PARTIALLY IMPLEMENTED`** — In-app `notifications` & `user_notifications` (`StudentNotificationsPage.tsx`), Workbox SW offline shell, `NetworkOnly` Supabase guard, and `localStorage` draft queues work; Edge Functions (`supabase/functions/`), Web Push, `user_notifications` archive UI, and IndexedDB are missing.
2. **Exact Missing Functionality:** Supabase Edge Functions runtime (`supabase/functions/`), opt-in Web Push (`push_subscriptions`), automated reminder generation (`study_reminder_enabled` + overdue planner/revision alerts), notification archive toggle, and **`user_id`-isolated IndexedDB** (`offlineDb.ts`) for safe offline draft queues & published non-secret syllabus/note caches.
3. **Admin-Side Requirements:** Cycle/subject-targeted notifications + optional Web Push dispatch toggle; Edge Function notification worker.
4. **Student-Side Requirements:** Archive/filter notifications cleanly, toggle Web Push in `/student/settings`, reliable offline draft persistence & published study-outline access on mobile/desktop PWA.
5. **Database Dependencies:** Forward migration (security-reviewed): `push_subscriptions` (`auth.uid() = user_id` RLS), optional `notifications` cycle/subject targeting columns.
6. **Security Dependencies — Strict Per-User Offline & PWA Isolation:**
   - **Per-User Storage Namespace:** ALL IndexedDB stores, offline attempt drafts (`practiceDraftSync`, mock offline queue), and cached study outlines MUST be keyed strictly by `userId` (`${userId}:${scope}:${id}` + `userId` index) and filtered strictly by the currently authenticated `session.user.id`.
   - **Shared-Device Sign-Out & Account-Switch Safety:** `signOut()` MUST flush any pending online sync if connected, then **immediately wipe user-scoped offline draft keys, IndexedDB user records, and TanStack Query cache (`queryClient.clear()`)**; `AuthContext` account-switch/restore MUST verify stored offline drafts belong exclusively to `session.user.id` so **Student A can NEVER view or recover Student B's offline drafts, notes, or queues on shared devices**.
   - **Protected Data Never Cached:** Preserve `NetworkOnly` in `vite.config.ts` for all `*.supabase.co` traffic; **never** persist answer keys, `explanation`, `is_correct`, or private Storage signed PDFs into SW CacheStorage or unauthenticated IndexedDB stores; store VAPID private keys strictly in Edge Function secrets.
7. **Service Architecture:** `src/lib/offlineDb.ts`, `src/services/pushService.ts`, Edge Functions in `supabase/functions/`, updated `AuthContext` sign-out purge hooks.
8. **UI/UX Requirements:** Opt-in Push banner (never auto-prompted on load), notification archive tab, clear per-account offline sync badge.
9. **Testing Strategy:** Automated tests proving (a) Student A sign-out clears all offline drafts/IndexedDB rows, (b) Student B login on same browser observes `0` Student A drafts, (c) Chromium SW offline test confirms `0` Supabase/answer-key responses in CacheStorage.
10. **Acceptance Criteria:** Shared-device offline isolation tests pass 100%; dynamic notification badge & archive work; Edge Functions deployed with secrets isolated server-side; physical mobile PWA install readiness validated cleanly.
11. **Dependencies on Previous Phases:** **Phase 7.1** (`study_reminder_enabled`), **Phase 7.2**, **Phase 7.3**, and **Phase 8.3** (Admin dispatch & targeting).

---

### Phase 10.0 — Verified UGC NET/JRF Content Ecosystem
*(Human-Verified Educational Content Only — Strictly Separate From Optional AI)*

1. **Current Implementation Status:** **`NOT IMPLEMENTED` (Content Population Gap)** — All CRUD & CSV/JSON bulk-import engines exist (Phases 3–6), **but live DB has only minimal `0007`/`0009`/`0011` framework seed records**.
2. **Exact Missing Functionality:** Complete, copyright-clean, source-attributed content population across all 7 streams:
   - Paper 1 full 10-unit syllabus (units, topics, subtopics).
   - Configurable Paper 2 subject-wise syllabi (initial priority subjects in `exam_subjects` + `papers`).
   - Official year/shift-tagged PYQs with verified official keys & detailed explanations.
   - Verified multi-format MCQs (all 7 formats) mapped to Topic/Subtopic.
   - Original/licensed PDF study materials & formula sheets uploaded to private `study-materials`.
   - Curated official YouTube resources (links/metadata only).
   - Full-length Paper 1, Paper 2, Combined, Sectional, and Topic Mock Examinations.
3. **Admin-Side Requirements — Three-Layer Verification Model (`0001` + `0012` + `0014` Exact Schema):**
   - Every published item cleanly separates three orthogonal dimensions using existing DB columns/enums (without inventing enum labels):
     - **A. Source Provenance (`questions.source_type` + `official_sources` / `source_reference`):** Exact `0012` values for human content: `'official_pyq'`, `'verified_practice'`, `'admin_created'`, `'curated_learning'`.
     - **B. Verification Status (`public.verification_status` — all 5 existing `0001` enum values):**
       - `'verified_official'`: Strictly reserved for primary UGC/NTA authoritative documents (Official PYQs, Official Exam Notices, Official Eligibility & Pattern Bulletins).
       - `'pending_official_notification'`: Official 2027 dates/rules awaiting NTA public release.
       - `'under_review'`: Initial pre-review state for newly imported/authored items awaiting Admin verification check (`0014` `bulk_import_bank_questions` line `737` defaults omitted status to `'under_review'`).
       - `'educational_guidance'`: Original/curated notes, faculty practice MCQs, simulated mock exams, and YouTube guides. **Human Admin review/approval NEVER converts non-official content into `'verified_official'`.**
       - `'archived'`: Superseded verification record.
     - **C. Human Review & Publication Lifecycle (`content_approval_logs` + `public.content_status`):** `'draft' -> 'review' -> 'published' -> 'archived'` logged with reviewer ID and notes.
4. **Student-Side Requirements:** Full rich curriculum across Paper 1 and selected Paper 2 subject(s) with transparent provenance & verification badges on every resource.
5. **Database Dependencies:** No destructive migrations; uses Phases 3–6 tables + Phase 8.3 `content_approval_logs`. Seed/import datasets maintained cleanly as validated data packages (`CSV`/`JSON`), separate from schema migrations.
6. **Security Dependencies:** Never fabricate NTA 2027 dates, cut-offs, or PYQs; never bypass `content_approval_logs` or `verification_status`; never redistribute copyrighted third-party PDFs/videos.
7. **Service Architecture:** Reuse `importPaperSyllabusJson`, `bulk_import_bank_questions` RPC, PYQ CSV/JSON bulk importer, plus pre-import validator CLI/scripts checking duplicate stems, broken topic FKs, and valid answer-key schemas.
8. **UI/UX Requirements:** Clear distinction in Student UI between `"Verified Official (NTA)"` vs `"Educational Guidance (NETPrep)"` vs `"Pending Official Notification"`.
9. **Testing Strategy:** Pre-import validation tests (all 7 formats, numerical tolerance, match pairs, non-empty explanations, source references), duplicate checks, and Student end-to-end smoke walkthrough across Paper 1 + Paper 2.
10. **Acceptance Criteria:** Paper 1 (10 units) + target Paper 2 subject(s) published with sourced materials, YouTube links, PYQs, 7-format MCQs, and full-length Mocks — every published record carrying provenance, `verification_status`, and `content_approval_logs` approval.
11. **Dependencies on Previous Phases:** Phases 3–6 content modules + **Phase 8.3** (`content_approval_logs` governance).

---

### Phase 11.0 — AI Assistant & AI Content Generation (Optional Modular Layer)

1. **Current Implementation Status:** **`PLACEHOLDER` / `NOT IMPLEMENTED`** ([AdminModulePage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminModulePage.tsx#L120-L132)). Only DB anchor `source_type = 'ai_generated_draft'` and `chk_ai_draft_requires_verification` (`0014`) exist.
2. **Exact Missing Functionality:** Server-side Edge Functions for Admin AI Question/Explanation Drafting (`draft`/`under_review` only) and optional Student AI Doubt Assistant, plus `/admin/ai-config` console (feature kill-switches, rate limits, prompt guardrails, and mandatory human approval queue).
3. **Admin-Side Requirements — Exact `0001` + `0012` + `0014` Verification Model:**
   - Configure AI providers/models/rate limits and review AI-drafted questions before publication.
   - **A. Source Provenance:** AI-drafted questions strictly use `source_type = 'ai_generated_draft'` (`0012` line `14`).
   - **B. Verification Status (`0001` enum + `0014` `chk_ai_draft_requires_verification`):** AI drafts initialize strictly with `verification_status = 'under_review'` (and `status = 'draft'`). Existing DB constraint `chk_ai_draft_requires_verification` (`0014` lines `91–96`) blocks `status = 'published'` whenever `source_type = 'ai_generated_draft'` AND `verification_status IN ('pending_official_notification', 'under_review')`.
   - **C. Human Review & Publication Lifecycle:** Upon human Admin review, Admin transitions `verification_status` from `'under_review'` strictly to **`'educational_guidance'`** (NEVER `'verified_official'`), records review in `content_approval_logs`, and **only then** may promote `content_status` (`status`) to `'published'`. Human approval confirms pedagogical review — it never implies official NTA verification.
4. **Student-Side Requirements:** Optional AI Doubt Assistant clearly labeled `"AI Educational Aid — Not Official NTA Guidance"`; **strictly blocked during active `in_progress` Mock Exams (`/student/mocks/:attemptId`) and unsubmitted/unrevealed Practice sessions**.
5. **Database Dependencies:** Forward migration (security-reviewed): `ai_configurations` (feature flags/limits only — zero raw API keys in DB columns), `ai_usage_logs` (rate limiting & audit), preserving `chk_ai_draft_requires_verification` (`0014`).
6. **Security Dependencies:** **Zero API keys in `VITE_*` or client bundle**; secrets strictly inside Supabase Edge Function environment secrets; JWT + rate-limit validation inside Edge Functions; prompt-injection guardrails & active-assessment blocking.
7. **Service Architecture:** `supabase/functions/ai-doubt-assistant/`, `supabase/functions/ai-question-drafter/`, `src/services/aiService.ts`.
8. **UI/UX Requirements:** `AdminAiConfigPage.tsx` (kill switch, rate limits, human review queue) + compact Student Doubt Assistant drawer disabled during timed mocks.
9. **Testing Strategy:** Security tests verifying active mock/practice question IDs rejected (`403`), rate-limit tests, PostgreSQL check proving `ai_generated_draft` with `under_review` cannot `publish` (`23514`), and `dist/` bundle secret scan (`0` API keys).
10. **Acceptance Criteria:** Server-side Edge Functions operate with zero exposed secrets; 100% of published AI drafts carry `educational_guidance` + `content_approval_logs` entry (zero `verified_official`); live assessment integrity preserved.
11. **Dependencies on Previous Phases:** **Phase 8.3** (Admin approval logs), **Phase 9.0** (Edge Functions infra), and **Phase 10.0** (verified human syllabus taxonomy).

---

### Final Gate — Phase 6 Live Acceptance & Complete System Production Verification

1. **Current Implementation Status:** **`PENDING` / `NOT TESTED`** — Defined in [PHASE_6_FINAL_ACCEPTANCE_DECISION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_FINAL_ACCEPTANCE_DECISION.md), [PHASE_6_REMAINING_BLOCKERS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_REMAINING_BLOCKERS.md), [PHASE_6_OWNER_EXECUTION_GUIDE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_OWNER_EXECUTION_GUIDE.md), and [PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md).
2. **Exact Verification Scope:**
   - **Stage A (Complete Schema Reconciliation):** Reconcile live PostgreSQL against `0001`–`0018` plus all security-reviewed migrations from Phases 7–11 (tables, RLS enablement, columns, constraints, indexes, triggers, functions, `SECURITY` modes, `search_path`, ACLs, `public` schema `CREATE = false`, Storage buckets, seeds).
   - **Stage B (SQL Security Simulation Gate):** Execute `STEP A`, `STEP B` (`BEGIN; ... ROLLBACK;`), and expanded negative assertions for Phase 7–11 triggers/RPCs with `0` synthetic residue.
   - **Stage C (Live Authenticated Multi-User & Storage E2E):** Verify with real confirmed **Super Admin**, **Admin**, **Manager**, **Content Editor**, **Student A**, **Student B**, non-examinee **Student C**, and **Suspended User (`is_active = false`)** JWTs: GoTrue auth/verification, cross-student isolation across all tables, `0015` column `42501` rejections, Storage signed URLs, full 7-format mock CBT lifecycle (timer, refresh recovery, `localStorage`/IndexedDB offline isolation & sync, `LEAST` cutoff, section locks, parent/child immutability, clone, archive non-examinee isolation), Planner/Revision/Readiness/Admin Operations/Analytics/RBAC, and Edge Function secret safety.
   - **Stage D (Production Deployment & Physical Mobile PWA Acceptance):** Deployed HTTPS smoke checks, multi-deploy SW update, physical Android & iOS home-screen install + standalone launch + offline/reconnect recovery.
3. **Final Go-Live Acceptance Criteria:** Every blocker (`BLK-01`–`BLK-07` + Phase 7–11 security gates) passes live verification with zero open Critical/High issues, `0` lint errors, clean build, and verified backup/rollback plan.

---

## 5. Mermaid Dependency Graph Validation Record

- **Cycle Check:** **PASS** — Every edge `(u -> v)` progresses strictly forward in topological order across parallel roots (`P70` / `G71`), Student/Admin tracks (`P71 -> P72 / P82 -> P73 / P83 -> P74 / P80 / P90 / P10 -> P81 / P11`), and `FG`. Zero circular dependencies exist.
- **Parallel Security Gate Clarification:** **`P70` and `G71` have intentionally no edge between them** — they are grouped in `subgraph Pre71` as independent, order-independent parallel prerequisites (frontend-only `P70` vs design/authorization gate `G71`), and **both** converge directly on `P71`.
- **1:1 Prose-to-Graph Parity:** **PASS** —
  - Phase 8.0 connects strictly from `P72` and `P73` (no `P83` dependency).
  - Phase 8.2 connects strictly from `P71` and feeds `P83` & `FG` (standalone DB suspension enforcement requires neither Phase 6 Final Gate nor Phase 9.0 Edge Functions; `P82 -> P83 -> P90` naturally provides optional GoTrue sync order when Phase 9.0 is built).
  - All terminal/leaf workstreams (`P74`, `P80`, `P81`, `P82`, `P90`, `P10`, `P11`) terminate cleanly at `FG`.
- **Sequence Alignment:** Recommended execution order (`[P70 || G71] -> P71 -> P72 -> P73 -> P74`, with Admin track `8.2 -> 8.3` after `7.1`, `8.0` after `7.3`, `8.1` after `7.4`, `9.0` after `7.3 & 8.3`, `10.0` after `8.3`, `11.0` after `8.3, 9.0 & 10.0`, ending at `Final Gate`) is a valid topological execution of the DAG.
