# NETPrep – Phase 7.1 Security Review Report
## Strict Read-Only Architecture & PostgreSQL Security Audit

**Review Date:** 2026-12-18  
**Project:** NETPrep (`UGCNETPrep`) — UGC NET & JRF 2027 Preparation Ecosystem  
**Primary Document Audited:** [PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md)  
**Baseline Commit:** `main` (`38ab3713e0f7c6a7796125205d2fa18717800fdf`)  
**Audit Mode:** **STRICT READ-ONLY STATIC AUDIT** (Zero migrations created or altered; zero application code modified; zero SQL executed against live Supabase).

---

## Executive Gate & Overall Security Verdict

> [!CAUTION]
> **PHASE 7.1 IMPLEMENTATION STATUS: `BLOCKED` (Hold Until Phase 6 Live Acceptance & Plan Corrections Complete)**
> 1. **Phase 6 Gate Still Open:** Live owner-side schema reconciliation (`Check 1A–1C`, `Check 2–3`, `STEP A/B` in [PHASE_6_OWNER_EXECUTION_GUIDE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_OWNER_EXECUTION_GUIDE.md)), live authenticated multi-user PostgREST JWT isolation, private Storage signed-URL checks, and physical mobile PWA install checks remain **pending**. Deploying Phase 7 (`0019`) prior to Phase 6 reconciliation violates the Phase 6 scope guard and introduces a 22nd `public` function that will fail `Check 1C-Q6B` (`0` unexpected functions).
> 2. **Architecture Review Verdict: `CHANGES REQUIRED BEFORE MIGRATION 0019`**  
>    The read-only inspection uncovered **4 High**, **4 Medium**, and **1 Low** security/correctness findings in the proposed `0019` trigger design, `user_preferences` constraints/RLS, `profiles` table privileges, and client persistence contracts. No static inspection alone establishes runtime security acceptance; actual PostgreSQL execution verification is mandatory once Phase 6 clears and corrections are incorporated.

---

## 1. Trigger & PostgreSQL Execution-Context Analysis (`public.guard_profile_sensitive_columns()`)

The proposed trigger in [PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md#L125-L180) aims to lock `profiles.id`, `profiles.email`, `profiles.is_active`, and `profiles.created_at` while allowing `super_admin` moderation of `is_active`, `service_role` calls, and trusted DB/auth synchronization. Detailed signal-by-signal verification against PostgreSQL 17.12 & Supabase GoTrue v2.199.0 execution semantics:

| Signal / Mechanism | Proposed Usage | Security & Behavioral Assessment |
|---|---|---|
| **`CURRENT_USER` inside `SECURITY DEFINER`** | Avoided (`CURRENT_USER` becomes `'postgres'` inside `SECURITY DEFINER`). | **True, but creates fragility:** Because `SECURITY DEFINER` erases the invoking PostgreSQL role (`CURRENT_USER`), the trigger must reconstruct the caller via GUCs (`role` + `SESSION_USER`). If a trusted `postgres`-owned `SECURITY DEFINER` function updates `profiles` during an authenticated request, `SESSION_USER` (`authenticator`) and `role` (`authenticated`) still point to the outer caller (`P71-SEC-01`). |
| **`current_setting('role', true)`** | Reads active `role` GUC (`authenticated`, `anon`, `service_role`, `'none'`). | **Partially reliable, edge-case flaw:** In PostgREST, `authenticator` runs `SET LOCAL ROLE <jwt_role>`, so `role` reflects `authenticated`/`anon`/`service_role`. However, checking `v_active_role NOT IN ('authenticated', 'anon')` for `v_is_trusted_db_owner` is too permissive by negation and conflates `SET LOCAL ROLE service_role` with DB-owner context (`P71-SEC-01`). |
| **`SESSION_USER`** | `SESSION_USER IN ('postgres', 'supabase_admin', 'supabase_auth_admin')`. | **Correct for direct connections**, **broken for nested `SECURITY DEFINER` calls** initiated under PostgREST (`SESSION_USER = 'authenticator'`). |
| **`auth.uid()`** | Checks `auth.uid() IS NOT NULL` when `v_active_role = 'authenticated'`. | **Sound guard against null-UID `authenticated` calls**, avoiding any `auth.uid() IS NULL` unrestricted bypass. |
| **`public.is_super_admin()`** | Evaluated only when `v_active_role = 'authenticated' AND auth.uid() IS NOT NULL`. | **Safe:** Verified in [0002](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0002_users_and_rbac.sql#L83-L91) (`SECURITY DEFINER SET search_path = public`, reads `public.user_roles`). Can also be called safely from a **`SECURITY INVOKER`** trigger! |
| **Protected Columns (`id`, `email`, `is_active`, `created_at`)** | Checked via `IS DISTINCT FROM` + `SQLSTATE '42501'`. | `id`, `email`, `is_active`, and `created_at` checks are structurally sound; `updated_at` continues to be stamped server-side by `trg_profiles_updated_at` (`0002`). However, `paper2_subject_id` has no cross-paper check (`P71-SEC-07`), and `avatar_url` has no URL-scheme check (`P71-SEC-09`). |

---

## 2. Detailed Security Review Findings

### P71-SEC-01 — High: Caller-Context Detection Pitfall in `SECURITY DEFINER` Trigger vs. `SECURITY INVOKER` & Trusted Backend Calls
- **Affected Component:** `public.guard_profile_sensitive_columns()` ([PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md#L125-L173))
- **Technical Explanation:**
  1. Declaring `guard_profile_sensitive_columns()` as `SECURITY DEFINER` causes PostgreSQL to mask the real invoking role (`CURRENT_USER` becomes `'postgres'`). Because `SESSION_USER` (`'authenticator'`) and `current_setting('role', true)` (`'authenticated'`) remain unchanged across nested `SECURITY DEFINER` boundaries, any legitimate future `postgres`-owned `SECURITY DEFINER` RPC (e.g., an `auth.users` email sync or verified account helper invoked during a user session) attempting to update `profiles.email` or `profiles.is_active` would appear identical to a raw student PostgREST `PATCH` and fail with `42501`.
  2. Defining `v_is_trusted_db_owner` using negative matching (`v_active_role NOT IN ('authenticated', 'anon')`) unnecessarily treats custom or `SET LOCAL ROLE service_role` states inside an owner session as `trusted_db_owner`.
  3. Switching the trigger to **`SECURITY INVOKER`** (matching `public.set_updated_at()` in `0001`, while still specifying `SET search_path = public`) preserves PostgreSQL's native unspoofable `CURRENT_USER` (`'authenticated'`, `'anon'`, `'service_role'`, `'postgres'`, `'supabase_admin'`, `'supabase_auth_admin'`) and still allows calling `public.is_super_admin()` (which is already `SECURITY DEFINER SET search_path = public`).
- **Exploitation / Failure Scenario:**
  - *Failure:* A trusted server-side `SECURITY DEFINER` maintenance or auth-sync function called during a PostgREST `authenticated` request fails unexpectedly with `42501`.
  - *Risk:* Any future RPC that inspects GUCs incorrectly or inherits session state risks privilege misclassification unless native PostgreSQL `CURRENT_USER` (or strict allowlists) is used.
- **Required Correction:**
  - **Preferred:** Use `SECURITY INVOKER SET search_path = public` (matching `0001` `set_updated_at()`) so `CURRENT_USER` unspoofably equals `'authenticated'` / `'anon'` / `'service_role'` / `'postgres'` / `'supabase_admin'` / `'supabase_auth_admin'`.
  - **If `SECURITY DEFINER` is strictly kept:** Replace negative role matching with explicit allowlists (`v_active_role IN ('none', 'postgres', 'supabase_admin', 'supabase_auth_admin')` for `v_is_trusted_db_owner`), check `pg_trigger_depth()` / an explicit transaction-scoped GUC ONLY if nested trusted functions ever mutate `profiles`, and keep `anon` / null-`auth.uid()` explicit rejection intact.
- **Verification Method:** PostgreSQL integration test executing updates under `postgres`, `supabase_auth_admin` (if available), `SET LOCAL ROLE service_role`, `SET LOCAL ROLE authenticated` (Student, Admin, Super Admin), `SET LOCAL ROLE anon`, and inside a nested `SECURITY DEFINER` test helper.

---

### P71-SEC-02 — High: `user_preferences.progress_weights` Left Student-Writable via PostgREST & Self-Healing `upsert` Overwrite Risk
- **Affected Component:** `public.user_preferences` ([0002](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0002_users_and_rbac.sql#L26-L35), [0006](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql#L66-L69)) and planned `preferencesService.ts`
- **Technical Explanation:**
  1. Policy `user_preferences_own_manage` (`FOR ALL`) permits any authenticated student to `PATCH` **every column** of their `user_preferences` row, including `progress_weights JSONB`. Merely omitting `progress_weights` in client TypeScript code does not prevent a student from sending `PATCH /rest/v1/user_preferences` with `{ "progress_weights": {} }` or negative/skewed weights (`{"conceptReading": 1, "practiceMcqs": -5}`), corrupting formula inputs used by `progress.ts` and Milestone 7.5.
  2. The plan's `getUserPreferences(userId)` proposal (*"self-healing `upsert` default if row absent"*) does not forbid `ON CONFLICT DO UPDATE` with default values. If two tabs race or `maybeSingle()` misses due to transient network state and `upsert()` passes default values without `ignoreDuplicates: true`, existing `daily_study_target_minutes`, `spaced_intervals_days`, or `theme` could be silently overwritten.
- **Exploitation / Failure Scenario:**
  - Direct PostgREST `PATCH` corrupts `progress_weights`; or a concurrent `upsert` resets a student's customized `daily_study_target_minutes` (`240`) and `spaced_intervals_days` back to `180` / `[1, 3, 7, 21]`.
- **Required Correction:**
  1. In `0019`, protect `user_preferences.progress_weights` from student/non-admin `authenticated` edits (either via `BEFORE UPDATE` guard trigger matching `profiles`, or revoking table-level `UPDATE` and granting `UPDATE` strictly on student-editable columns `(theme, daily_study_target_minutes, preferred_language, spaced_intervals_days, target_exam_date, preferred_study_slot, study_reminder_enabled)`).
  2. Require `getUserPreferences()` to use `.upsert({ user_id }, { onConflict: 'user_id', ignoreDuplicates: true })` (`ON CONFLICT DO NOTHING`) when seeding a missing row, and require `updateUserPreferences()` to use strictly `.update(safeFields).eq('user_id', userId)`.
- **Verification Method:** Direct PostgREST/SQL `UPDATE public.user_preferences SET progress_weights = '{}'` test as Student (expect rejection); concurrent tab load + partial `theme` update test verifying `spaced_intervals_days` and `daily_study_target_minutes` remain untouched.

---

### P71-SEC-03 — High: PostgreSQL Three-Valued Logic (`NULL` Element Bypass) in `chk_user_preferences_spaced_intervals`
- **Affected Component:** `0019` `chk_user_preferences_spaced_intervals` ([PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md#L88-L94))
- **Technical Explanation:** The proposed constraint `coalesce(array_length(spaced_intervals_days, 1), 0) BETWEEN 1 AND 7 AND 0 < ALL (spaced_intervals_days) AND 90 >= ALL (spaced_intervals_days)` suffers from SQL three-valued logic:
  - For `ARRAY[1, NULL, 7]`, `0 < ALL (ARRAY[1, NULL, 7])` evaluates to **`NULL` (`UNKNOWN`)**, NOT `FALSE`.
  - In PostgreSQL, `CHECK` constraints only reject `FALSE` — `NULL` **passes** the `CHECK`!
  - Additionally, `array_length(arr, 1)` does not forbid multi-dimensional arrays such as `ARRAY[[1, 3], [7, 21]]`.
  - Also, `target_exam_date` currently has no sane date-range `CHECK` constraint against extreme values (e.g. `0001-01-01`).
- **Exploitation / Failure Scenario:** A malformed PostgREST `PATCH` sending `{"spaced_intervals_days": [1, null, 7]}` passes DB validation and crashes or corrupts date arithmetic in the Milestone 7.3 Smart Revision scheduler.
- **Required Correction:** Replace the constraint with:
  ```sql
  CHECK (
    array_ndims(spaced_intervals_days) = 1
    AND array_length(spaced_intervals_days, 1) BETWEEN 1 AND 7
    AND array_position(spaced_intervals_days, NULL) IS NULL
    AND COALESCE(0 < ALL (spaced_intervals_days), FALSE)
    AND COALESCE(90 >= ALL (spaced_intervals_days), FALSE)
  )
  ```
  And add `CHECK (target_exam_date IS NULL OR target_exam_date BETWEEN DATE '2025-01-01' AND DATE '2040-12-31')`.
- **Verification Method:** PostgreSQL `BEGIN; ... ROLLBACK;` negative tests inserting/updating `ARRAY[1, NULL, 7]`, `ARRAY[[1,3]]`, `ARRAY[0, 3]`, `ARRAY[]::INTEGER[]`, and `'1900-01-01'` (all must fail with SQLSTATE `23514`).

---

### P71-SEC-04 — High: Phase 6 Gate Conflict (`1C-Q6B` Function Inventory) & Blocked Sequencing
- **Affected Component:** Phase 7.1 Milestone Sequencing vs. [PHASE_6_OWNER_EXECUTION_GUIDE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_OWNER_EXECUTION_GUIDE.md) and [PHASE_6_REMAINING_BLOCKERS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_REMAINING_BLOCKERS.md)
- **Technical Explanation:** Phase 6 `Check 1A–1C`, `Check 2–3`, `STEP A/B`, live multi-JWT testing, and Storage signed-URL tests remain unexecuted. Creating or pushing `0019` prematurely adds a 22nd function (`guard_profile_sensitive_columns`) to `public`, which will cause `Check 1C-Q6B` in `PHASE_6_OWNER_EXECUTION_GUIDE.md` (hardcoded to expect strictly the 21 functions from `0001`–`0018`) to report an unexpected function mismatch.
- **Exploitation / Failure Scenario:** Premature Phase 7 deployment invalidates the Phase 6 schema reconciliation baseline and leaves foundational RLS boundaries unproven on live PostgreSQL.
- **Required Correction:** Keep Phase 7.1 implementation and `0019` strictly **BLOCKED** until Phase 6 live verification passes and is signed off.
- **Verification Method:** Confirm Phase 6 `Check 1A–1C`, `Check 2–3`, `STEP A/B`, and Live PostgREST/Storage acceptance reports are recorded as verified prior to applying `0019`.

---

### P71-SEC-05 — Medium: Incomplete `REVOKE` Scope on `profiles` & `user_preferences` (Residual `authenticated` Default Grants + `profiles_admin_manage` Friction)
- **Affected Component:** `0019` Section 3.2 ([PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md#L101-L105))
- **Technical Explanation:** In Supabase PostgreSQL, default `pg_default_acl` grants `ALL` (including `INSERT`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`) on new `public` tables to `authenticated` (and `anon`). Writing `REVOKE ALL ON public.profiles FROM PUBLIC, anon; GRANT SELECT, UPDATE ON public.profiles TO authenticated;` **does not revoke** prior `INSERT`, `DELETE`, `TRUNCATE`, `REFERENCES`, or `TRIGGER` grants from `authenticated`! Conversely, running `REVOKE ALL ... FROM PUBLIC, anon, authenticated; GRANT SELECT, UPDATE` would remove `super_admin` `INSERT`/`DELETE` capability under existing `profiles_admin_manage` (`FOR ALL`, `0006` line `51`) because `super_admin` also executes as role `authenticated`.
- **Exploitation / Failure Scenario:** `authenticated` retains `TRUNCATE`/`REFERENCES`/`TRIGGER` permissions on `profiles` and `user_preferences` (flagged by `1C-Q7A` least-privilege audits), OR `super_admin` profile deletion under `profiles_admin_manage` fails unexpectedly if `DELETE` is revoked without an RPC.
- **Required Correction:**
  - On `public.user_preferences`: `REVOKE ALL ON public.user_preferences FROM PUBLIC, anon, authenticated; GRANT SELECT, INSERT, UPDATE ON public.user_preferences TO authenticated;` (students never `DELETE`, `TRUNCATE`, `REFERENCES`, or `TRIGGER` directly).
  - On `public.profiles`: explicitly run `REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.profiles FROM PUBLIC, anon, authenticated; REVOKE ALL ON public.profiles FROM PUBLIC, anon;` and decide explicitly whether `authenticated` should keep `INSERT, DELETE` solely for `profiles_admin_manage` (`is_super_admin()` RLS + adding a `BEFORE INSERT` check if kept) or `REVOKE INSERT, DELETE` (with `super_admin` moderation handled via `is_active` updates instead of hard row deletes).
- **Verification Method:** Query `information_schema.role_table_grants` (`1C-Q7A`) after `0019` confirming zero `PUBLIC`/`anon` grants and zero `TRUNCATE`/`REFERENCES`/`TRIGGER` grants for `authenticated`.

---

### P71-SEC-06 — Medium: `profiles.is_active = false` Has Zero Runtime Enforcement Across RLS, RPCs & `AuthContext`
- **Affected Component:** `public.profiles.is_active` (`0002` line `10`), `AuthContext.tsx`, `ProtectedRoute.tsx`, and Phase 2–6 RLS
- **Technical Explanation:** Repository search across all migrations (`0001`–`0018`) and `src/` confirms `is_active` is never checked in any RLS policy, RPC (`start_mock_attempt`, `save_practice_answer`, etc.), or frontend auth guard (`fetchAuthenticatedUserProfile` does not even select/map it yet). Blocking students from editing `is_active` protects the flag from tampering, **but setting `is_active = false` alone does not lock out an active JWT session**.
- **Exploitation / Failure Scenario:** A Super Admin disables a user via `profiles.is_active = false`, expecting immediate suspension, while the user continues calling `start_mock_attempt`, `study_materials`, and `profiles` APIs until banned in GoTrue `auth.users`.
- **Required Correction:** Keep Phase 6 RLS/RPCs untouched, **clearly document** in `/student/settings` UI and Admin guidance that `is_active` is currently an administrative account-status indicator (true suspension requires Supabase Auth user ban/disable until future RLS/session enforcement is scheduled), and map `is_active` in `fetchAuthenticatedUserProfile` so UI/Admin status reflects reality cleanly (optional client-side sign-out/lock screen notice can also be evaluated if approved without claiming server RLS enforcement).
- **Verification Method:** Inspection of UI copy and live test verifying `is_active = false` account state + clarifying GoTrue ban procedure.

---

### P71-SEC-07 — Medium: Missing Server-Side Validation on `profiles.paper2_subject_id` (Cross-Paper or Unpublished Reference)
- **Affected Component:** `public.profiles.paper2_subject_id` (`0008` line `66`) and `Paper2SubjectSelector`
- **Technical Explanation:** `0008` defines `paper2_subject_id UUID REFERENCES public.exam_subjects (id) ON DELETE SET NULL` without constraining `paper_number = 2` or `status = 'published'`. A student sending a direct PostgREST `PATCH /rest/v1/profiles` could link `paper2_subject_id` to `P1-GEN` (`33333333-3333-4333-8333-333333333301`, a published Paper 1 subject), or mismatch `paper2_subject_name` against `exam_subjects.name`.
- **Exploitation / Failure Scenario:** Direct API call sets `paper2_subject_id` to a Paper 1 subject ID, causing `fetchStudentSyllabusTree(paper2SubjectId)` (`syllabusService.ts` line `467`: `if (paper2SubjectId) return paper.subject_id === paper2SubjectId`) to filter out all Paper 2 subjects.
- **Required Correction:** Inside `0019`'s `profiles` `BEFORE UPDATE` guard (whenever `NEW.paper2_subject_id IS NOT NULL AND NEW.paper2_subject_id IS DISTINCT FROM OLD.paper2_subject_id`), verify `EXISTS (SELECT 1 FROM public.exam_subjects es WHERE es.id = NEW.paper2_subject_id AND es.paper_number = 2 AND es.status = 'published')` (and optionally align `paper2_subject_name` cleanly or leave legacy `NULL` untouched).
- **Verification Method:** PostgreSQL test attempting `UPDATE public.profiles SET paper2_subject_id = '33333333-3333-4333-8333-333333333301'` as Student (must fail cleanly).

---

### P71-SEC-08 — Medium: `student_practice_preferences` Table Privileges & Partial `upsert` Consistency
- **Affected Component:** `public.student_practice_preferences` ([0012](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0012_phase5_question_bank_practice_engine.sql#L95-L102), [0013](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0013_phase5_rls_and_practice_rpcs.sql#L42-L45)), [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts#L443-L459)
- **Technical Explanation:** `0014`/`0015` left `student_practice_preferences` with default grants (`student_practice_preferences_own` is `FOR ALL`), permitting `DELETE`/`TRUNCATE`/`TRIGGER` for `authenticated`. Furthermore, reusing `upsertStudentPracticePreferences` across `/student/settings` and `/student/mcq` must ensure partial field payloads (e.g., saving only `daily_question_target` on `/student/mcq`) never send omitted default fields that overwrite `preferred_reveal_policy` or `preferred_difficulty`.
- **Exploitation / Failure Scenario:** Unintended `upsert` payload expansion resets reveal policy/difficulty when toggling daily target in `/student/mcq`, or `authenticated` retains `DELETE`/`TRUNCATE` on preference rows.
- **Required Correction:** In `0019`, apply `REVOKE ALL ON public.student_practice_preferences FROM PUBLIC, anon, authenticated; GRANT SELECT, INSERT, UPDATE ON public.student_practice_preferences TO authenticated;` (zero Phase 5 RLS or RPC policy alteration), and ensure callers pass strictly modified keys to `upsertStudentPracticePreferences()`.
- **Verification Method:** Service unit test verifying `daily_question_target` save from `/student/mcq` leaves `preferred_reveal_policy` and `preferred_difficulty` unchanged, plus `role_table_grants` check.

---

### P71-SEC-09 — Low: Missing Explicit `EXECUTE` Revocation on `0019` Trigger Function & Unconstrained `profiles.avatar_url`
- **Affected Component:** `public.guard_profile_sensitive_columns()` and `public.profiles.avatar_url` (`0002` line `7`)
- **Technical Explanation:**
  1. Newly created functions in `public` inherit PostgreSQL's built-in `GRANT EXECUTE TO PUBLIC` unless revoked. Explicit `REVOKE ALL ON FUNCTION public.guard_profile_sensitive_columns() FROM PUBLIC, anon, authenticated;` keeps `pg_proc.proacl` cleanly locked without affecting trigger execution.
  2. `profiles.avatar_url` (`0002`) has no URL-scheme check (`^https?://`); if rendered in future phases, unvalidated schemes (`javascript:` / `data:`) could be injected via direct PostgREST `PATCH`.
  3. Although Decision 2 keeps email read-only, an Admin changing `auth.users.email` directly in Supabase Auth Dashboard would leave `profiles.email` stale unless out-of-band synced.
- **Required Correction:** Add `REVOKE ALL ON FUNCTION public.guard_profile_sensitive_columns() FROM PUBLIC, anon, authenticated;` in `0019`; keep `avatar_url` unrendered or constrained to `^https?://` when avatar support is introduced; document Dashboard `auth.users` email sync boundary clearly.
- **Verification Method:** `aclexplode(COALESCE(proacl, acldefault('f', proowner)))` inspection verifying `PUBLIC` and `anon` lack `EXECUTE`.

---

## 3. Compatibility Assessment With Existing Migrations (`0001`–`0018`) & Auth Workflows

| Area | Compatibility Status | Findings |
|---|---|---|
| **`0001`–`0018` Immutability** | **Compatible** *(once Phase 6 gate closes)* | Proposed `0019` makes zero edits to `0001`–`0018` and preserves `0015` column locks (`questions`, `question_options`, `previous_year_questions`), `0016`–`0018` mock triggers/RPCs, and all existing RLS policies. |
| **`0002` `handle_new_user()`** | **Compatible** | `0019` additive columns on `user_preferences` have `NULL` or `DEFAULT` values (`'flexible'`, `TRUE`), so `INSERT INTO public.user_preferences (user_id) VALUES (NEW.id)` inside `handle_new_user()` continues working without editing `0002`. |
| **`0002` `trg_profiles_updated_at`** | **Compatible** | PostgreSQL runs `BEFORE UPDATE` triggers alphabetically (`trg_guard_profile_sensitive_columns` before `trg_profiles_updated_at`). `trg_guard...` does not inspect `NEW.updated_at`, and `trg_profiles_updated_at` overwrites `NEW.updated_at` afterward cleanly. |
| **GoTrue Signup, Login, Password Reset** | **Compatible** | Password update (`supabase.auth.updateUser({ password })`) relies purely on GoTrue authenticated session; email remains read-only per Decision 2. |
| **Phase 5 `/student/mcq` Practice Preferences** | **Compatible** | Reusing `fetchStudentPracticePreferences` / `upsertStudentPracticePreferences` preserves `['student', 'practice_preferences', user?.id]` cache consistency across both views. |

---

## 4. Security Assumptions Requiring Live PostgreSQL Execution Verification

Static analysis **cannot** certify runtime enforcement. The following MUST be verified in an actual PostgreSQL / Supabase execution test (transaction-wrapped `BEGIN; ... ROLLBACK;` plus real PostgREST HTTP JWT tests) before Phase 7.1 can be accepted:

1. **Caller-Role Branching Proof:** Real execution under `SET LOCAL ROLE authenticated` (Student, Admin, Super Admin), `SET LOCAL ROLE anon`, `SET LOCAL ROLE service_role`, `postgres` owner, and simulated nested `SECURITY DEFINER` updates confirming `42501` on unauthorized `id`, `email`, `is_active`, and `created_at` edits while allowing Super Admin `is_active` and Student safe profile edits.
2. **`trg_profiles_updated_at` Ordering:** Confirming `updated_at` still advances on valid Student `full_name` / `paper2_subject_id` updates alongside the new guard trigger.
3. **`user_preferences.progress_weights` Lock & `spaced_intervals_days` NULL-Element Rejection:** Confirming direct Student `UPDATE` on `progress_weights` fails (`42501`) and `ARRAY[1, NULL, 7]` / `ARRAY[[1,3]]` / `ARRAY[0]` / `'1900-01-01'` `target_exam_date` fail with `23514`.
4. **Cross-Paper `paper2_subject_id` Rejection:** Confirming direct Student `UPDATE` pointing `paper2_subject_id` to Paper 1 (`P1-GEN`) or an unpublished subject fails cleanly.
5. **PostgREST Live HTTP Status & Multi-Tab `user_preferences` / `student_practice_preferences` Non-Overwrite:** Confirming live Bearer JWT `PATCH` on protected columns returns `403`/`42501`/`400`, `getUserPreferences()` does not reset existing customizations, and Student A cannot read/modify Student B's `profiles`, `user_preferences`, or `student_practice_preferences`.
6. **Table & Function ACL Catalog Check:** Confirming `role_table_grants` and `pg_proc.proacl` (`aclexplode`) match least-privilege expectations on `profiles`, `user_preferences`, `student_practice_preferences`, and `guard_profile_sensitive_columns()`.

---

## 5. Mandatory Pre-Implementation Gate

1. **Complete Phase 6 Live Acceptance First:** Execute [PHASE_6_OWNER_EXECUTION_GUIDE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_OWNER_EXECUTION_GUIDE.md) (`Check 1A–1C`, `Check 2–3`, `STEP A`, `STEP B`) and live multi-user PostgREST/Storage verification ([PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md)).
2. **Remediate All `CHANGES REQUIRED` Findings in Plan `0019`:** Update `PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md` to incorporate `P71-SEC-01` through `P71-SEC-09` (specifically: `SECURITY INVOKER` or strict role allowlist + `REVOKE EXECUTE` on trigger function, `progress_weights` DB protection + `ignoreDuplicates` / `UPDATE`-only `preferencesService`, NULL-safe `spaced_intervals_days` `CHECK` + `target_exam_date` bounds, complete `REVOKE ALL` table grants on `user_preferences` / `student_practice_preferences` / `profiles`, `paper2_subject_id` Paper 2 published guard, and explicit `is_active` enforcement boundary disclosure).
3. **Authorize Implementation:** Only after Items 1 and 2 pass should migration `0019` and Phase 7.1 code changes begin.
