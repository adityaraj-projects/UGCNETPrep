# NETPrep – Phase 6 Remaining Blockers & Live Acceptance Checklist

**Current Gate Status:** **CONDITIONALLY APPROVED** (`0` Critical/High code or static SQL blockers remain; **live database execution & multi-user verification remain mandatory blockers before production launch or Phase 7 sign-off**).

---

## 1. Mandatory Live Blockers (Cannot Be Verified Without Real PostgreSQL / Supabase)

| Blocker ID | Category | Verification Required on Live Supabase Project | Acceptance Criteria |
|---|---|---|---|
| **BLK-01** | Migration Execution | Apply `supabase/migrations/0001` through `0018` sequentially against PostgreSQL 15+ (`supabase db push` or SQL Editor). | Zero SQL errors; all 18 migrations committed cleanly with RLS enabled on all public tables. |
| **BLK-02** | Multi-User JWT & RLS Isolation | Authenticate as **Student A**, **Student B**, and **Admin** JWTs via Supabase REST/RPC APIs. | (1) Student A cannot read Student B's `test_attempts` or `test_answers`. (2) Direct `PATCH`/`POST`/`DELETE` on `test_attempts`/`test_answers` as Student fails (`REVOKE`). (3) Direct `SELECT explanation` on `questions` or `is_correct` on `question_options` fails (`0015`). |
| **BLK-03** | Archive Read Qualification (`P6-GATE-01`) | Student A completes Attempt on Mock M1 (`status = 'published'`). Admin updates Mock M1 `status = 'archived'` and leaves Mock M2 as `status = 'draft'`. | Student A CAN read Mock M1 (`mock_tests`, `mock_test_sections`, `mock_test_questions`) to view scorecard; Student A gets 0 rows on Mock M2 (`draft`) and Mock M3 (`archived`, no attempt). |
| **BLK-04** | All 7 Question Formats & Malformed Payloads | Insert 1 published question per format (`single_correct`, `multiple_correct`, `match_following`, `assertion_reason`, `statement_based`, `sequence_ordering`, `numerical`), submit valid, negative, partial-credit, empty, and malformed JSONB (`{"pairs": []}`, `'[]'`) via `save_mock_answer` & `submit_mock_attempt`. | `save_mock_answer` rejects non-object JSONB cleanly; `submit_mock_attempt` grades without SQL exceptions and matches TypeScript `evaluateQuestionResponse` marks identically. |
| **BLK-05** | Scheduled Cutoff, Expiry & Duplicate Submission | Create a scheduled mock closing in 2 minutes (`duration_minutes = 60`). Start attempt as Student A -> confirm `expires_at = available_until`. Attempt `save_mock_answer` after deadline; call `submit_mock_attempt` twice concurrently. | Late join clamps `expires_at`; post-expiry `save_mock_answer` auto-submits cleanly; second `submit_mock_attempt` returns `already_submitted: true` without altering score. |
| **BLK-06** | Immutability Triggers & Cloning | After Attempt #1 exists on Mock M1, attempt `UPDATE mock_tests SET duration_minutes = 120` and `DELETE FROM mock_test_questions`. Run `clone_mock_test` as Student (expect fail) and as Admin (expect draft copy). | Triggers reject scoring/structure mutation; controlled metadata (`status = 'archived'`, `answers_released_at`) succeeds; Admin clone creates editable draft cleanly. |
| **BLK-07** | End-to-End Browser CBT Flow | Run Vite app configured with real `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) across Chrome tabs: reload mid-exam, disconnect/reconnect offline queue, switch sections (`allow_section_switching = true` vs `false`), verify release policy lock (`after_window` / `manual_release`). | Resumes exact saved question index & answers; offline drafts flush on reconnect; review keys remain hidden until policy unlocks. |

---

## 2. Explicit Scope Guard
- Do **not** begin Phase 7 (Study Planner, Spaced Repetition Revision Engine, AI Tutor Configuration) until `BLK-01` through `BLK-07` are executed against your live Supabase project and signed off in production logs.
