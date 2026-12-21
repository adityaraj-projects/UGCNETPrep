# NETPrep – Phase 7.1 Implementation Plan: Student Profile & Preferences (`/student/settings`)

**Date:** 2026-12-18  
**Project:** NETPrep (`UGCNETPrep`) — UGC NET & JRF 2027 Preparation Ecosystem  
**Baseline Commit:** `main` (`38ab3713e0f7c6a7796125205d2fa18717800fdf`)  
**Phase Status:** Approved Design — Ready for Security Review & Implementation Upon Authorization *(Zero application code, services, or SQL migrations have been modified yet; **Phase 6 live security verification and owner-side SQL reconciliation in `PHASE_6_OWNER_EXECUTION_GUIDE.md` remain pending and are not altered or claimed complete**).*

---

## Approved Architectural Decisions (Phase 7.1)

| # | Area | Approved Decision | Rationale & Guardrails |
|---|---|---|---|
| **1** | **Profile Security** | Additive `BEFORE UPDATE SECURITY DEFINER` trigger (`public.guard_profile_sensitive_columns()`) in forward migration `0019` with `SET search_path = public` and `SQLSTATE '42501'`. | Prevents students/regular admins from modifying `profiles.id`, `profiles.email`, `profiles.is_active`, and `profiles.created_at` while preserving Super Admin (`public.is_super_admin()`) moderation of `is_active`, `service_role` operations, and trusted `auth.users -> profiles` synchronization without breaking existing `profiles` RLS policies or migration `0015` column locks. Must pass explicit pre-migration security review with **zero unrestricted bypasses**. |
| **2** | **Email Identity** | Keep email strictly **read-only** in Phase 7.1. | Displays verified `profiles.email` as account identity on `/student/settings`; eliminates client/DB email-sync race conditions and avoids adding unrequested `auth.users` update flows in Phase 7.1. |
| **3** | **Paper II Selector** | Retain & upgrade the existing Dashboard quick-selection modal alongside `/student/settings` using a shared searchable **`Paper2SubjectSelector`** backed exclusively by published `exam_subjects`, plus a direct link to `/student/settings`. | Eliminates free-text subject divergence (`paper2_subject_id = null`), preserves full historical student progress across subject switches, handles missing/unpublished subjects transparently, and prevents duplicating Paper II logic. |
| **4** | **Practice Preferences** | Include **Practice Preferences** as a dedicated separate section in `/student/settings` backed by existing `public.student_practice_preferences` (`daily_question_target`, `preferred_reveal_policy`, `preferred_difficulty`). | Reuses `fetchStudentPracticePreferences()` and `upsertStudentPracticePreferences()` ([practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L430-L459)) and a single shared Zod validation schema with `/student/mcq` ([StudentPracticeHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeHubPage.tsx)), guaranteeing zero duplicate preference persistence. |

---

## 1. Existing Implementation Analysis

1. **Routing & Navigation ([App.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/App.tsx), [navigation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/config/navigation.ts), [AppSidebar.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/navigation/AppSidebar.tsx), [TopBar.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/navigation/TopBar.tsx))**
   - No `/student/settings` route exists yet.
   - `AppSidebar` renders a static user summary block above Sign Out; `TopBar` hosts workspace switching, Guide, Notifications, Exam Info, and `ThemeToggle`.
2. **Profile & Auth Services ([profileService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/profileService.ts), [authService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/authService.ts), [AuthContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/AuthContext.tsx))**
   - `fetchAuthenticatedUserProfile(userId)` fetches `profiles.*` + `user_roles.role`; `UserProfile` ([domain.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/types/domain.ts#L10-L20)) currently omits `isActive` and `createdAt`.
   - `updateOwnProfile(userId, updates)` updates `profiles` for `{ full_name, target_cycle, paper2_subject_id, paper2_subject_name }`.
   - `authService.updateAccountPassword(newPassword)` wraps `supabase.auth.updateUser({ password })`.
3. **Paper II Selection ([StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx#L306-L334), [syllabusService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/syllabusService.ts#L435-L470))**
   - Dashboard quick modal currently uses a free-text `<Input>` calling `updatePaper2Subject(subjectDraft.trim())` without `subjectId`.
   - `syllabusService.listPublishedPaper2Subjects()` fetches `exam_subjects` where `paper_number = 2` and `status = 'published'`.
4. **Practice Preferences ([practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L430-L459), [StudentPracticeHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeHubPage.tsx#L115-L155))**
   - `student_practice_preferences` (`0012`, `0013` RLS `student_practice_preferences_own`) stores `daily_question_target` (`5..200`, default `20`), `preferred_reveal_policy` (`'immediate' | 'on_submit'`), and `preferred_difficulty` (`'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf'`).
   - `StudentPracticeHubPage` already reads `fetchStudentPracticePreferences` (React Query key `['student', 'practice_preferences', user?.id]`) and updates `daily_question_target` via `upsertStudentPracticePreferences`, but `preferred_reveal_policy` and `preferred_difficulty` are not yet surfaced in a unified Settings UI, and validation is currently inline HTML `min={5} max={200}` rather than a shared Zod schema.
5. **Theme Context ([ThemeContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/ThemeContext.tsx))**
   - Stores `'light' | 'dark' | 'system'` only in `localStorage` (`netprep-theme`), defaulting to `'light'`, with no `user_preferences.theme` synchronization.
6. **Database Baseline ([0002](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0002_users_and_rbac.sql), [0006](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql), [0008](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0008_phase3_eligibility_patterns_progress.sql), [0012](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0012_phase5_question_bank_practice_engine.sql), [0015](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql))**
   - `profiles` RLS (`profiles_update_own`) lacks field-level protection on `id`, `email`, `is_active`, `created_at`.
   - `user_preferences` exists with `user_preferences_own_manage` RLS and signup seeding in `handle_new_user()`, awaiting `target_exam_date`, `preferred_study_slot`, and `study_reminder_enabled`.
   - Migrations `0001`–`0018` and Phase 5/6 column/RPC locks (`0015`, `0017`, `0018`) remain strictly untouched.

---

## 2. Updated Implementation Architecture

### Route, Access & Navigation
- **Route:** `/student/settings` lazy-loaded via `React.lazy()` in `App.tsx` under `<ProtectedRoute allowedRoles={['student', 'admin', 'super_admin', 'manager', 'content_editor']}>`.
- **Entry Points:**
  - `STUDENT_NAV_ITEMS` (`navigation.ts`): `Settings & Profile` under `Account` group.
  - `AppSidebar` footer user card linking cleanly to `/student/settings`.
  - `TopBar` subtle Settings action link (when `workspace === 'student'`).
  - `StudentDashboardPage` upgraded `Configure Paper 2` modal footer link (`"Open full Student Settings →"`).

### Seven Cleanly Separated Sections on `/student/settings`
1. **Personal Profile** — Editable `full_name`; strictly read-only verified `email` account identity, `is_active` account status badge, assigned roles (`user_roles`), and `created_at` date.
2. **Academic Preferences** — Target cycle selector sourced from published `exam_cycles` + shared searchable **`Paper2SubjectSelector`** backed strictly by published `exam_subjects`, preserving all syllabus/practice/PYQ/mock history across switches.
3. **Study Goals** — `user_preferences.daily_study_target_minutes` (`15–720` + presets), `target_exam_date` (*Personal Prep Target* explicitly distinguished from unconfirmed official NTA 2027 dates), `preferred_study_slot` (`morning | afternoon | evening | night | flexible`), and `preferred_language`.
4. **Revision Preferences** — `user_preferences.spaced_intervals_days` (validated presets + custom ascending day array) and `study_reminder_enabled` toggle.
5. **Practice Preferences** *(Separate Section — Decision 4)* — Directly manages `student_practice_preferences` (`daily_question_target`, `preferred_reveal_policy`, `preferred_difficulty`) via `fetchStudentPracticePreferences` + `upsertStudentPracticePreferences` and shared Zod schema, invalidating `['student', 'practice_preferences', user?.id]` so `/student/mcq` reflects changes immediately.
6. **Appearance** — Light / Dark / System selector synced bidirectionally between `ThemeContext` (`localStorage`) and `user_preferences.theme`.
7. **Account Security** — Password update (`authService.updateAccountPassword`) with live session check, complexity rules, and explicit read-only email policy notice.

### Dual-Mode Boundaries
- **Live Supabase Mode:** Reads/persists real PostgreSQL rows (`profiles`, `user_preferences`, `student_practice_preferences`) and GoTrue password updates.
- **Demo Mode (`user.isDemo`):** Renders `DemoDataNotice`; keeps profile/preferences edits local (`localStorage`), disables password update cleanly without calling Supabase.

---

## 3. Proposed Migration `0019` Changes (`supabase/migrations/0019_phase7_1_student_settings.sql`)

All changes are **strictly forward-only and additive** (`0001`–`0018` untouched). Exact trigger SQL below is subject to the Section 4 Security Review before execution.

### 3.1 Additive `user_preferences` Columns & Constraints
```sql
ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS target_exam_date DATE,
  ADD COLUMN IF NOT EXISTS preferred_study_slot TEXT NOT NULL DEFAULT 'flexible',
  ADD COLUMN IF NOT EXISTS study_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.user_preferences
  DROP CONSTRAINT IF EXISTS chk_user_preferences_study_slot;
ALTER TABLE public.user_preferences
  ADD CONSTRAINT chk_user_preferences_study_slot
  CHECK (preferred_study_slot IN ('morning', 'afternoon', 'evening', 'night', 'flexible'));

ALTER TABLE public.user_preferences
  DROP CONSTRAINT IF EXISTS chk_user_preferences_spaced_intervals;
ALTER TABLE public.user_preferences
  ADD CONSTRAINT chk_user_preferences_spaced_intervals
  CHECK (
    coalesce(array_length(spaced_intervals_days, 1), 0) BETWEEN 1 AND 7
    AND 0 < ALL (spaced_intervals_days)
    AND 90 >= ALL (spaced_intervals_days)
  );
```
*(Note: Using PostgreSQL `value < ALL (array)` expressions avoids subqueries inside `CHECK` constraints while guaranteeing every interval is strictly between `1` and `90` days.)*

### 3.2 Least-Privilege Table Grants on `user_preferences` and `profiles`
```sql
REVOKE ALL ON public.user_preferences FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.user_preferences TO authenticated;

REVOKE ALL ON public.profiles FROM PUBLIC, anon;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
```
- `profiles` rows are inserted exclusively by `0002` `handle_new_user()` (`SECURITY DEFINER`, owner `postgres`), never directly by `anon` or `authenticated`.
- Migration `0015` column-level `SELECT` locks (`questions`, `question_options`, `previous_year_questions`) remain completely untouched.

### 3.3 Profile Protected-Column Guard Trigger (`guard_profile_sensitive_columns`)

#### Caller Context Distinction Model (No Unrestricted Bypass)
Inside a `SECURITY DEFINER` function owned by `postgres`, PostgreSQL shifts `CURRENT_USER` to `postgres`, so caller identity MUST **never** rely on `CURRENT_USER` or `auth.uid() IS NULL` alone:

| Execution Context | Distinguishing Signals in PostgreSQL / Supabase | Permitted Mutations on `profiles` |
|---|---|---|
| **Unauthenticated `anon` / Missing Context** | `current_setting('role', true) = 'anon'` OR (`current_setting('role', true) = 'authenticated'` AND `auth.uid() IS NULL`) | **Denied (`42501`)** (also blocked at table `REVOKE` + RLS). |
| **Authenticated Student / Admin / Manager / Content Editor** | `current_setting('role', true) = 'authenticated'` AND `auth.uid() IS NOT NULL` AND `NOT public.is_super_admin()` | Editable safe fields ONLY (`full_name`, `avatar_url`, `target_cycle`, `paper2_subject_id`, `paper2_subject_name`, trigger-maintained `updated_at`). Any change to `id`, `email`, `is_active`, or `created_at` raises **`SQLSTATE '42501'`**. |
| **Authenticated Super Admin** | `current_setting('role', true) = 'authenticated'` AND `auth.uid() IS NOT NULL` AND `public.is_super_admin()` | Safe fields **plus** moderation of `is_active`. Changes to `id`, `email`, or `created_at` still raise **`SQLSTATE '42501'`** (email identity stays tied to `auth.users`). |
| **`service_role` Operations (Backend / Admin SDK)** | `current_setting('role', true) = 'service_role'` (verified by PostgREST service_role JWT or privileged role switch) | Full administrative / backend maintenance access (still preserving immutable PK `id` and `created_at` unless database owner). |
| **Trusted `auth.users` Sync / Direct DB Owner / Migrations** | `SESSION_USER IN ('postgres', 'supabase_admin', 'supabase_auth_admin')` AND `COALESCE(NULLIF(current_setting('role', true), ''), 'none') NOT IN ('authenticated', 'anon')` | Full trusted synchronization of `email` / `is_active` from `auth.users` triggers or owner maintenance scripts. |

#### Proposed Trigger Function Skeleton (Subject to Section 4 Security Review)
```sql
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_role TEXT := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_is_trusted_db_owner BOOLEAN := (
    SESSION_USER IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
    AND v_active_role NOT IN ('authenticated', 'anon')
  );
  v_is_service_role BOOLEAN := (v_active_role = 'service_role');
  v_is_super_admin BOOLEAN := (
    v_active_role = 'authenticated'
    AND auth.uid() IS NOT NULL
    AND public.is_super_admin()
  );
BEGIN
  -- 1. Reject unauthenticated or malformed JWT contexts explicitly (zero unrestricted bypass)
  IF v_active_role = 'anon' OR (v_active_role = 'authenticated' AND auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Insufficient privilege to update profile'
      USING ERRCODE = '42501';
  END IF;

  -- 2. Primary key and creation timestamp are immutable except for direct trusted DB owner maintenance
  IF (NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at)
     AND NOT v_is_trusted_db_owner THEN
    RAISE EXCEPTION 'Protected profile identity columns (id, created_at) cannot be modified'
      USING ERRCODE = '42501';
  END IF;

  -- 3. Email stays synchronized only via trusted auth.users sync / service_role / DB owner
  IF NEW.email IS DISTINCT FROM OLD.email
     AND NOT (v_is_trusted_db_owner OR v_is_service_role) THEN
    RAISE EXCEPTION 'Profile email is synchronized from verified authentication identity and cannot be modified directly'
      USING ERRCODE = '42501';
  END IF;

  -- 4. Account activation status (is_active) restricted to Super Admin, service_role, or trusted DB owner
  IF NEW.is_active IS DISTINCT FROM OLD.is_active
     AND NOT (v_is_trusted_db_owner OR v_is_service_role OR v_is_super_admin) THEN
    RAISE EXCEPTION 'Super Admin privileges required to modify profile is_active status'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_columns();
```

---

## 4. Exact Security Review Checklist (Mandatory Pre-Migration Gate)

Before creating/applying `0019_phase7_1_student_settings.sql`, verify every item below:

1. **Fixed `search_path`:** Confirm `guard_profile_sensitive_columns()` specifies `SECURITY DEFINER SET search_path = public` (checked via `pg_proc.prosecdef = true` and `proconfig = ARRAY['search_path=public']`).
2. **No Unrestricted `auth.uid() IS NULL` Bypass:** Confirm trigger checks explicit `SESSION_USER` + `v_active_role` (`authenticated` / `service_role` / `anon`) rather than allowing any `auth.uid() IS NULL` call to skip checks.
3. **`SECURITY DEFINER` Role-Check Trap:** Verify `current_setting('role', true)` reflects `authenticated` inside `SET LOCAL ROLE authenticated` tests and PostgREST requests, whereas `CURRENT_USER` inside `SECURITY DEFINER` is `postgres` (hence `CURRENT_USER` is intentionally NOT used for caller detection).
4. **SQLSTATE `42501` Verification:** Confirm unauthorized edits to `id`, `email`, `is_active`, and `created_at` all raise exact PostgreSQL SQLSTATE `42501` (`insufficient_privilege`), readable cleanly by PostgREST and test assertions.
5. **Super Admin Moderation Preserved:** Confirm authenticated `super_admin` can `UPDATE public.profiles SET is_active = false WHERE id = <student_id>` under `profiles_admin_manage` (`0006`) without hitting the guard, while non-`super_admin` (`admin`, `student`, `manager`, `content_editor`) receives `42501`.
6. **Student Self-Update Preserved:** Confirm student updating `full_name`, `target_cycle`, `paper2_subject_id`, `paper2_subject_name`, `avatar_url` succeeds when `id`, `email`, `is_active`, `created_at` are unchanged (including when client payload only sends safe columns).
7. **Trusted Auth Sync Preserved:** Confirm `postgres` / `supabase_auth_admin` / `service_role` simulation updating `profiles.email` or `is_active` succeeds cleanly without hitting `42501`.
8. **Trigger Ordering Check:** Confirm `trg_guard_profile_sensitive_columns` and `trg_profiles_updated_at` (`BEFORE UPDATE`, alphabetical execution: `trg_guard_...` runs before `trg_profiles_updated_at`) do not conflict (`trg_profiles_updated_at` sets `NEW.updated_at`, which is permitted).
9. **Phase 5 & 6 Non-Interference:** Confirm `0001`–`0018`, `0015` column locks, `student_practice_preferences_own` RLS (`0013`), and Phase 6 mock RPCs/policies are completely untouched.
10. **Service Payload Hygiene:** Confirm `profileService.updateOwnProfile()`, `preferencesService.updateUserPreferences()`, and `upsertStudentPracticePreferences()` whitelist only allowed fields and never include `email`, `is_active`, `role`, `user_id` mutation, or `progress_weights`.

---

## 5. Service, Type, UI, Validation & Error Handling Design

1. **Types ([types.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/types.ts), [domain.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/types/domain.ts)):**
   - Extend `user_preferences` DB row/insert/update types with `target_exam_date`, `preferred_study_slot`, `study_reminder_enabled`.
   - Add `isActive?: boolean` and `createdAt?: string` to `UserProfile`.
2. **Services:**
   - **`src/services/preferencesService.ts`:** `getUserPreferences(userId)` (self-healing `upsert` default if row absent), `updateUserPreferences(userId, safeUpdates)` (explicitly omits `progress_weights`).
   - **`src/services/profileService.ts`:** Map `isActive` & `createdAt`; whitelist `{ full_name, target_cycle, paper2_subject_id, paper2_subject_name }` in `updateOwnProfile`.
   - **`src/services/practiceSessionService.ts`:** Reuse `fetchStudentPracticePreferences` and `upsertStudentPracticePreferences` verbatim — zero duplicate service functions.
   - **`src/contexts/ThemeContext.tsx` & `src/contexts/AuthContext.tsx`:** Keep `localStorage` (`netprep-theme`) for public/unauthenticated/demo users; hydrate `user_preferences.theme` on live sign-in and sync theme changes back to Supabase non-blockingly. Add `refreshProfile()` / full profile update propagation + React Query invalidation (`['student', 'syllabus']`).
3. **Shared Components & Validation (`src/lib/validation.ts`):**
   - **`src/components/student/Paper2SubjectSelector.tsx`:** Searchable accessible combobox backed exclusively by `listPublishedPaper2Subjects()`. Explicitly warns when `0` published subjects exist or when a student's current `paper2Subject` is custom/unpublished (`paper2SubjectId === null` or absent from published list), preserving prior progress upon switch. Used in **both** `/student/settings` (`Academic Preferences`) and the upgraded `StudentDashboardPage` quick modal (plus `"Open full Student Settings"` link).
   - **Shared Zod Schemas (`src/lib/validation.ts`):**
     - `studentProfileSettingsSchema` (`fullName` 2..80)
     - `studentAcademicSettingsSchema` (`targetCycle`, `paper2SubjectId` UUID, `paper2SubjectName`)
     - `studentStudyGoalsSchema` (`dailyStudyTargetMinutes` 15..720, optional `targetExamDate`, `preferredStudySlot`, `preferredLanguage`)
     - `studentRevisionPrefsSchema` (`spacedIntervalsDays` 1..7 unique ascending ints 1..90, `studyReminderEnabled`)
     - `studentPracticePreferencesSchema` (`dailyQuestionTarget` 5..200, `preferredRevealPolicy`, `preferredDifficulty`) — **shared cleanly with `StudentPracticeHubPage.tsx`**
     - `changePasswordSchema` (8+ chars, uppercase, digit, match) matching `resetPasswordSchema`.
4. **Error Handling:** Per-section inline `role="alert"` error banners retaining unsaved edits, explicit `42501` translation, graceful `maybeSingle()` self-healing on missing `user_preferences` / `student_practice_preferences`, empty `exam_subjects` fallback, and GoTrue password/session-expiry errors.

---

## 6. Implementation Sequence

1. **Step 1 — Security Review & Migration `0019`:** Review Section 3 trigger SQL against Section 4 checklist; create `supabase/migrations/0019_phase7_1_student_settings.sql`.
2. **Step 2 — Types, Validation & Services:** Update `src/lib/supabase/types.ts` & `src/types/domain.ts`; add shared Zod schemas (including `studentPracticePreferencesSchema`) in `src/lib/validation.ts`; implement `src/services/preferencesService.ts`; update `profileService.ts` & `AuthContext.tsx` + `ThemeContext.tsx` sync.
3. **Step 3 — Shared `Paper2SubjectSelector` & Dashboard Upgrade:** Build `src/components/student/Paper2SubjectSelector.tsx` and upgrade `StudentDashboardPage.tsx` `Configure Paper 2` modal + `/student/settings` link.
4. **Step 4 — `/student/settings` Page & MCQ Validation Reuse:** Implement `src/pages/student/StudentSettingsPage.tsx` (all 7 sections), register route & nav links in `App.tsx`, `navigation.ts`, `AppSidebar.tsx`, `TopBar.tsx`, and wire `studentPracticePreferencesSchema` into `StudentPracticeHubPage.tsx` so both UIs share exact validation + `practiceSessionService` calls.
5. **Step 5 — Automated Tests, Build, Chromium QA & GitHub Sync:** Run unit/service/component tests, `oxlint`, `tsc -b && vite build`, Light/Dark mobile-desktop Chromium check (`360px`–`1440px`), and update Phase 6/7 docs cleanly (preserving Phase 6 pending status).

---

## 7. Testing and Acceptance Criteria

### Automated & Security Test Plan
- **Unit (`src/lib/__tests__/phase7Settings.test.ts`):** Boundary tests for all 6 Zod schemas (`14`/`15`/`720`/`721` study minutes, `4`/`5`/`200`/`201` daily questions, invalid/unsorted `spacedIntervalsDays`, password rules).
- **Service Contracts (`src/services/__tests__/phase7SettingsServices.test.ts`):** Verify `preferencesService` (`maybeSingle` self-healing, `progress_weights` omitted), `profileService` (protected fields omitted), and shared `student_practice_preferences` reuse.
- **Component & Routing (`StudentSettingsPage.test.tsx`, `AppRoutes.test.tsx`, `StudentDashboardPage` modal test):** All 7 Settings sections, read-only email enforcement, searchable `Paper2SubjectSelector` (including empty & unpublished legacy subject handling), progress-preservation notice, `ThemeContext` dual-mode persistence, shared `student_practice_preferences` sync with `/student/mcq`, and Demo Mode password disablement.
- **PostgreSQL Trigger Security Verification (`0019`):** Verify SQLSTATE `42501` for student & regular `admin` tampering on `profiles.email` / `is_active` / `id` / `created_at` and for `anon` / null-UID `authenticated`, while confirming `super_admin` (`is_active` only), `service_role`, and `postgres` / `supabase_auth_admin` succeed cleanly.
- **Static & Responsive Checks:** `npm.cmd run lint` (`0` errors), `npx.cmd vitest run --maxWorkers=1` (100% pass), `npm.cmd run build` clean, Chromium Light/Dark responsive check (`360px`–`1440px`, `0` horizontal overflow).

### Phase 7.1 Acceptance Criteria
- `/student/settings` delivers all 7 sections cleanly on mobile & desktop in Light and Dark mode with accessible validation and zero placeholder/fake controls.
- Email is read-only verified identity; students cannot mutate role, `is_active`, `email`, `id`, or `created_at` via UI or PostgREST.
- Both `/student/settings` and the Dashboard `Configure Paper 2` modal use `Paper2SubjectSelector` backed strictly by published `exam_subjects`, preserving student progress across switches.
- Practice Preferences reuse `fetchStudentPracticePreferences`, `upsertStudentPracticePreferences`, and `studentPracticePreferencesSchema` identically with `/student/mcq`.
- `ThemeContext` preserves `localStorage` fallback for unauthenticated/demo visitors and persists `user_preferences.theme` for live users.
- Migrations `0001`–`0018` remain untouched and Phase 6 remains accurately marked as live-verification-pending.

---

## 8. Dependency Considerations for Milestones 7.2–7.5

- **Milestone 7.2 (Study Planner):** Reads `user_preferences.daily_study_target_minutes`, `preferred_study_slot`, and `target_exam_date` to size daily study target blocks cleanly.
- **Milestone 7.3 (Smart Revision):** Consumes `user_preferences.spaced_intervals_days` and `study_reminder_enabled` when scheduling due intervals in `revision_schedules`.
- **Milestone 7.5 (Explainable Exam Readiness & Live Dashboard):** Reads `profiles.paper2_subject_id` and `user_preferences.target_exam_date` (personal milestone days replacing hardcoded `210` demo days) while keeping `progress_weights` tamper-safe and preserving strict Phase 6 Mock/PYQ/Practice separation.
