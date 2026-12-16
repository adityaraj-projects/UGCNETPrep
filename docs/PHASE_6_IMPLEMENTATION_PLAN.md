# NETPrep – Phase 6 Implementation Plan
## Complete NTA-Style Mock Examination Simulator

Building strictly on Phases 1–5 (including hardening migrations `0012`–`0015`) per the approved architecture in [PHASE_6_ARCHITECTURE_AUDIT_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_ARCHITECTURE_AUDIT_REPORT.md).

---

## Approved Architecture Boundaries
1. **Admin-Authored Mock Tests (`mock_tests`)**: Mocks are authored, scheduled, and published by `admin` / `super_admin`. Self-configured drills remain in Phase 5 Custom Practice (`/student/mcq`). Schema retains extensible `owner_id` hook.
2. **Strict Scheduled Cutoff**: `expires_at = LEAST(started_at + duration, available_until)` for scheduled mocks; attempts cannot begin before `available_from` or after `available_until`, computed in UTC `TIMESTAMPTZ` inside PostgreSQL.
3. **Database Attempt Immutability**: Triggers lock question membership, ordering, sections, duration, and marking on `mock_tests`, `mock_test_sections`, and `mock_test_questions` once any `test_attempts` row exists. Admins clone mocks via `clone_mock_test` RPC to make substantive updates; non-scoring release/archival metadata remains controllable.
4. **Configurable Section Switching**: Free navigation across Paper I / Paper II sections by default (`allow_section_switching = TRUE`), configurable per mock. No claims of exact NTA UI parity are made without verified official instructions.

## Incremental Build Order
1. **Step 1 — SQL Migrations & Static Verification**:
   - `supabase/migrations/0016_phase6_mock_exam_system.sql`
   - `supabase/migrations/0017_phase6_rls_and_mock_rpcs.sql`
2. **Step 2 — Types, Validation, Palette & Analytics**:
   - Update `src/lib/supabase/types.ts` & `src/lib/validation.ts`
   - Create `src/lib/ntaPalette.ts` (5-state NTA palette state machine) & `src/lib/mockAnalytics.ts`
3. **Step 3 — Backend Services**:
   - `src/services/mockTestService.ts`
   - `src/services/mockAttemptService.ts`
4. **Step 4 — Student Mock Hub & NTA CBT Simulator**:
   - `src/components/mocks/NtaQuestionPalette.tsx`
   - `src/components/mocks/MockAnalyticsPanel.tsx`
   - `src/pages/student/StudentMocksHubPage.tsx`
   - `src/pages/student/StudentMockSimulatorPage.tsx`
5. **Step 5 — Admin Mock Builder & Dashboard/Navigation Wiring**:
   - `src/pages/admin/AdminMockBuilderPage.tsx`
   - Update `src/App.tsx`, `src/config/navigation.ts`, `src/pages/admin/AdminDashboardPage.tsx`, `src/pages/student/StudentDashboardPage.tsx`
6. **Step 6 — Tests, Verification & Documentation**:
   - `src/lib/__tests__/phase6.test.ts`
   - `src/services/__tests__/phase6Services.test.ts`
   - `src/pages/__tests__/StudentMockSimulator.test.tsx`
   - Update `src/pages/__tests__/AppRoutes.test.tsx`
   - Create `docs/PHASE_6_SECURITY_AUDIT.md` & `docs/PHASE_6_COMPLETION_REPORT.md`
