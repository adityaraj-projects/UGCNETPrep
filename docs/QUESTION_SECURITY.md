# NETPrep Question Bank & Session Security Model (Phase 5)

## 1. Answer-Key Protection (Zero Pre-Submission Leakage)

Authoritative answers (`correct_option_labels`, `structured_answer`, `explanation`, `verified_answer_key`) are stored in `public.question_answer_keys`, which has Row Level Security enabled:
- **Student / Anon Access**: Completely blocked (`is_admin()` only).
- **Column-Level Legacy Protection (`0014_phase5_hardening.sql`)**: Backfills any legacy non-null values into `question_answer_keys`, scrubs public columns, and applies `REVOKE SELECT (explanation) ON public.questions`, `REVOKE SELECT (is_correct) ON public.question_options`, and `REVOKE SELECT (verified_answer_key) ON public.previous_year_questions` from `authenticated` and `anon`. Both student and admin readers ([pyqService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqService.ts), [questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts), [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts)) select explicit safe column lists.
- **AI Draft Publishing Protection**: `createBankQuestion`, `updateBankQuestion`, `updateQuestionStatus`, and DB check constraint `chk_ai_draft_requires_verification` prevent unverified `ai_generated_draft` questions from becoming `published`.
- **Controlled Reveal (`get_practice_session_review`)**: `SECURITY DEFINER` RPC verifies `auth.uid() = practice_sessions.user_id` and returns answer keys **only** when:
  - `practice_sessions.status IN ('submitted', 'expired')`, OR
  - `practice_sessions.reveal_policy = 'immediate'` AND `practice_session_answers.is_answered = TRUE` for that exact question.

## 2. Row Level Security & Privilege Hardening (`0013` & `0014`)

| Table | Student Access (`auth.uid()`) | Admin Access (`public.is_admin()`) |
| --- | --- | --- |
| `practice_sessions` | `SELECT` + zeroed-initial `INSERT` (`status = 'active'`, `marks_obtained = 0`); `UPDATE`/`DELETE` revoked — pause/resume/submit strictly via RPCs | Full audit read |
| `practice_session_questions` | Scoped via `EXISTS (SELECT 1 FROM practice_sessions WHERE id = session_id AND user_id = auth.uid())` | Full read |
| `practice_session_answers` | `SELECT`-only (`INSERT`/`UPDATE`/`DELETE` revoked; mutations strictly via `save_practice_answer` / `submit_practice_session`) | Prohibited from private raw editing |
| `question_bookmarks` | Private CRUD strictly scoped to `user_id = auth.uid()` | No student note leakage |
| `student_practice_preferences` | Private CRUD strictly scoped to `user_id = auth.uid()` | — |
| `question_import_jobs` & `errors` | Blocked | `ALL` (`public.is_admin()` + transactional `bulk_import_bank_questions` RPC) |

## 3. RPC Integrity, Least-Privilege EXECUTE & Anti-Tampering Guards
- All Phase 5 and PYQ `SECURITY DEFINER` RPCs execute `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION ... TO authenticated;` and pin `SET search_path = public`.
- `save_practice_answer`: Verifies authenticated user owns the target `practice_sessions` row with `FOR UPDATE`, requires `status = 'active'`, rejects writes after `expires_at`, and accumulates `response_time_seconds` additively.
- `pause_practice_session` & `resume_practice_session`: Compute elapsed and remaining time strictly from server `timezone('utc', now())` without trusting client clocks.
- `submit_practice_session`: Uses `SELECT ... FOR UPDATE` row locking to prevent concurrent duplicate submissions, evaluates deterministically on PostgreSQL, bounds elapsed time on the server, and returns the authoritative summary.
