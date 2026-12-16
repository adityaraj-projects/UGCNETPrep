# NETPrep MCQ Practice Engine (Phase 5)

## 1. Practice Session Architecture

The MCQ Practice Engine sits cleanly beside the PYQ Archive (`/student/practice`) without mixing practice metrics with Phase 6 Mock Examinations (`test_attempts`, `test_answers`).

- **Hub Route**: `/student/mcq` ([StudentPracticeHubPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeHubPage.tsx))
- **Distraction-Free Session Route**: `/student/mcq/:sessionId` ([StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx))
- **Reusable Renderer**: [PracticeQuestionCard.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/practice/PracticeQuestionCard.tsx)

## 2. Eight Supported Practice Modes

| Mode (`practice_mode`) | Selection & Behaviour |
| --- | --- |
| `topic` | Filter by Paper → Unit → Topic → optional Subtopic. |
| `unit` | Generates sets across all topics inside a chosen Syllabus Unit. |
| `paper` | Targeted Paper 1 (General) or configured Paper 2 subject drills. |
| `mixed` | Multi-unit checkbox selection across syllabus units. |
| `daily` | Uses `student_practice_preferences.daily_question_target` minus today's solved count. |
| `custom` | Full combination of Paper, Difficulty, Source Type, Question Formats, Count, Timer, Reveal Policy. |
| `weak_topic` | Automatically targets topics meeting `>= 5` attempts and `< 60%` accuracy. |
| `revision` | De-duplicated pool combining previously incorrect items, bookmarked questions, difficult flags, and revision list items. |

## 3. Session Persistence, Per-Question Autosave & Server-Enforced Timing

1. **Per-Question Debounced Queue & Stale-Response Guard**: Each question maintains its own 450ms debounce timer (`autosaveTimersRef`) and monotonic edit sequence (`latestSeqRef`) in [StudentPracticeSessionPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeSessionPage.tsx) + [practiceDraftSync.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceDraftSync.ts). Switching questions never cancels another question's pending save, and older network responses cannot mark newer local edits as synced.
2. **Offline / Reload / Reconnect Sync**: Draft payloads persist in `localStorage` (`netprep_practice_draft_${sessionId}`). Transient connectivity errors surface as recoverable offline queue entries, server-rejected mutations surface as explicit errors, active mount recovery + `online` events auto-flush unsynced entries, `submitMutation` flushes **all** unsynced questions before submission, and `localStorage` is cleared only after `submit_practice_session` succeeds.
3. **Server-Authoritative Pause & Resume**: `pause_practice_session` and `resume_practice_session` RPCs (`0014_phase5_hardening.sql`) calculate elapsed and remaining time strictly from `timezone('utc', now())` with `FOR UPDATE` locking.
4. **Server Expiration**: Timed sessions track `expires_at` in PostgreSQL; `save_practice_answer` rejects non-active or expired writes server-side while auto-submit triggers client countdown completion cleanly without `useEffect` interval churn.
5. **Idempotent Submission & Additive Time**: `submit_practice_session` locks the session row (`FOR UPDATE`) and returns `already_submitted: true` on repeat clicks, while `save_practice_answer` accumulates `response_time_seconds` additively and `fetchPracticeSessionDetail` merges `is_marked_for_review` across `practice_session_questions` and `practice_session_answers`.
