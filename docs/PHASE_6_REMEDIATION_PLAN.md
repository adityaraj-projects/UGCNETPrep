# NETPrep – Phase 6 Remediation Plan & Execution Tracker

**Reference Audit:** [PHASE_6_FINAL_AUDIT_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_FINAL_AUDIT_REPORT.md) & [PHASE_6_SECURITY_FINDINGS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SECURITY_FINDINGS.md)

---

## 1. Local Code & SQL Remediation Matrix

| Issue ID | Severity | Target Artifact(s) | Remediation Action | Local Status | Verification Proof |
|---|---|---|---|---|---|
| `P6-AUD-01` | **High** | `0018_phase6_audit_remediation.sql` | Preserve `SELECT` on `mock_tests`, `mock_test_sections`, `mock_test_questions` for students who own a `test_attempts` record even after mock archival | **Completed Locally** | Static SQL check (`0018 Archive historical read fix: True`) |
| `P6-AUD-02` | **High** | `0018_phase6_audit_remediation.sql` | Reject non-object `p_submitted_answer` in `save_mock_answer`; guard `jsonb_typeof(... -> 'pairs') = 'object'` and deduplicate blank/duplicate keys in `submit_mock_attempt` | **Completed Locally** | Static SQL check (`0018 Non-object JSONB guard: True`) |
| `P6-AUD-03` | **High** | `0018_phase6_audit_remediation.sql`, `StudentMockSimulatorPage.tsx` | Derive `current_section_id` from server `v_q_section_id`; restore `currentIndex` on reload; block backward `navigateToQuestion`; reset `autoSubmittedRef` on error + add reconnect expiry submit + immediate `0ms` tick | **Completed Locally** | [StudentMockSimulator.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentMockSimulator.test.tsx) (3/3 passed) |
| `P6-AUD-04` | **Medium** | `0018_phase6_audit_remediation.sql` | Restore `OR public.is_admin()` on `test_attempts_own_select` while retaining student-only `test_answers_own_select` | **Completed Locally** | `0018` lines 59–62 verified |
| `P6-AUD-05` | **Medium** | `src/services/mockAttemptService.ts` | Implement attempt-seeded deterministic per-section `deterministicMockShuffle` when `shuffle_questions = true` | **Completed Locally** | [phase6Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase6Services.test.ts) (5/5 passed) |
| `P6-AUD-06` | **Medium** | `StudentDashboardPage.tsx`, `StudentMocksHubPage.tsx` | Align invalidation keys (`test_attempts`, `test_answers_meta`); add 30s window interval tick | **Completed Locally** | `tsc -b`, `oxlint` (0 err), `vite build` |
| `P6-AUD-07` | **Low** | Documentation / Config Guidance | Standardize partial-credit odd-denominator guidance & document simultaneous multi-tab last-writer-wins behavior | **Documented** | [PHASE_6_SECURITY_FINDINGS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SECURITY_FINDINGS.md) |

---

## 2. Mandatory Live Supabase Gate Before Phase 7 / Production Release

Phase 6 code is **development-complete locally** with **0 Critical or High unfixed defects** on disk, **but is NOT production-verified** until these live PostgreSQL checks pass on a configured Supabase project:

1. **Apply Migrations `0001`–`0018`**: Push `0001` through `0018_phase6_audit_remediation.sql` cleanly with zero migration errors.
2. **Verify Multi-User RLS Isolation (Live JWTs)**:
   - Student A `SELECT`/`RPC` against Student B's `attempt_id` -> 0 rows / denied exception.
   - Student A direct `UPDATE` on `test_attempts` (`total_score`, `status`, `expires_at`) and `test_answers` (`is_correct`, `marks_awarded`) -> PostgreSQL permission denied.
   - Student A archiving regression check: Admin archives mock M -> Student A can still load scorecard for prior submitted attempt on M, while Student B (no prior attempt) cannot see archived mock M.
3. **Verify Server Scoring & Malformed JSONB Resilience**:
   - Execute `submit_mock_attempt` across all 7 question formats (`single_correct`, `multiple_correct` partial & all-or-nothing, `match_following` including malformed `{ "pairs": [] }` & duplicate/blank keys, `assertion_reason`, `statement_based`, `sequence_ordering`, `numerical` boundaries).
4. **Verify Scheduled Cutoff & Immutability Triggers**:
   - Confirm late join sets `expires_at = LEAST(started_at + duration, available_until)`.
   - Confirm trigger blocks `duration_minutes` / `mock_test_questions` changes once attempt #1 exists, and confirm `clone_mock_test` creates an editable draft copy cleanly.
