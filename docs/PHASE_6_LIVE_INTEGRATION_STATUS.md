# NETPrep – Phase 6 Live Supabase Integration Status

**Supabase Project:** `https://rafoyxeodoawqbdhfdgb.supabase.co`  
**Audit Method:** Direct live client queries (`@supabase/supabase-js` with configured publishable `anon` key in `.env`), static migration verification (`0001`–`0018`), and code review. **Do NOT treat anonymous access denial as sufficient proof of authenticated multi-user RLS security.**

---

## 1. Live Integration Verification Matrix

| Check Area | Classification | Actual Evidence Observed Live / Locally | Remaining Requirement |
|---|---|---|---|
| **Migrations `0001`–`0018` Deployed** | **Verified** | Live queries return `200 OK` on `exam_cycles` (1 row), `papers` (2 rows), `exam_information` (1 row), `exam_patterns` (1 row), `eligibility_criteria` (1 row). | — |
| **Public Examination Information Read** | **Verified** | Public seeded records readable via `VITE_SUPABASE_ANON_KEY` cleanly without exposing protected data. | — |
| **Anonymous Lockdown on Protected Tables** | **Verified** | `anon` `SELECT` on `mock_tests`, `test_attempts`, `test_answers`, `question_answer_keys` returns `401 permission denied`. | Does not replace multi-JWT tests. |
| **Anonymous Column Privilege Lockdown (`0015`)** | **Verified** | `anon` `SELECT id, explanation` on `questions` and `SELECT id, is_correct` on `question_options` return `401 permission denied`. | Verify identically as authenticated Student JWT. |
| **Anonymous RPC & Privilege Escalation Blocks** | **Verified** | `anon` `INSERT` on `user_roles` -> `401 new row violates row-level security policy`; `anon` RPC calls to `submit_mock_attempt` & `clone_mock_test` -> `401 permission denied`. | Verify as authenticated Student JWT. |
| **Storage Private Bucket (`study-materials`)** | **Partially verified** | `anon` `storage.from('study-materials').list()` returns `0` items (`err: none`); `0011` configures `public = FALSE` & admin/published RLS. | Test signed URL upload/download with live Admin & Student JWTs. |
| **Authentication, Profile Creation & Role Promotion** | **Partially verified** | `0002` signup trigger + `AuthContext.tsx` verified statically; user ran super-admin promotion SQL in Dashboard (requires confirmation query `SELECT u.email, r.role FROM auth.users u LEFT JOIN public.user_roles r ...`). | Sign up & confirm Student A, Student B, and Admin sessions live. |
| **Student A / Student B Multi-JWT Isolation** | **Not tested** | Blocked by absence of two separate verified Student A & Student B test credentials in this environment. | Execute Steps 2, 4, 5, 6, 7, 11, 12 in [PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md). |
| **Admin Permissions & Attempt Immutability Live Run** | **Not tested** | Verified statically (`0016`–`0018`) & via mocked tests; no authenticated Admin JWT session executed here. | Run Admin Mock Builder CRUD, Publish, Archive & Clone against live DB. |

---

## 2. Exact Next Live Tests Needed Before Production / Phase 7

1. Verify `hackeraddi2003@gmail.com` has `'super_admin'` in `public.user_roles`:
   ```sql
   SELECT u.id, u.email, r.role
   FROM auth.users u
   LEFT JOIN public.user_roles r ON r.user_id = u.id
   WHERE u.email = 'hackeraddi2003@gmail.com';
   ```
2. Sign in on `/login` with your Admin account and create a sample Question Bank item + Published Mock Test (`/admin/mocks`).
3. Register two student test accounts (**Student A**, **Student B**) and run the cross-user isolation, archive scorecard, 7-format grading, and scheduled cutoff tests in [PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md).
