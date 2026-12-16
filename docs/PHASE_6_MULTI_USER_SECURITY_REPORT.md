# NETPrep – Phase 6 Multi-User Security Report

**Supabase Project:** `https://rafoyxeodoawqbdhfdgb.supabase.co`  
**Audit Date:** 2026-12-16 *(Verification script updated & cross-checked against migrations `0001`–`0018`; see [PHASE_6_SQL_VERIFICATION_CORRECTIONS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_VERIFICATION_CORRECTIONS.md) and [PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md))*  
**Honesty Rule:** Live authenticated JWT execution (`Admin`, `Student A`, `Student B`) has **not** run from this local workspace because `GoTrue` enforces email confirmation (`mailer_autoconfirm: false`) and neither user passwords, database passwords, nor `service_role` keys are stored or exposed locally. No live multi-user or SQL Editor execution results are fabricated below.

---

## 1. Permissible Live Probes Executed (`Verified`)

| Probe | Target | Observed Result | Classification |
|---|---|---|---|
| Public Auth Config | `GET /auth/v1/settings` | `200 OK` · `disable_signup: false`, `external.email: true`, `mailer_autoconfirm: false` | **Verified** |
| Seeded Exam Tables (`anon`) | `exam_cycles`, `papers`, `exam_information`, `exam_patterns`, `eligibility_criteria` | `200 OK` (1–2 rows each) | **Verified** |
| Protected Tables (`anon`) | `mock_tests`, `test_attempts`, `test_answers`, `question_answer_keys` | `401 permission denied` | **Verified** |
| Column-Level Restrictions (`anon`) | `questions(id, explanation)`, `question_options(id, is_correct)` | `401 permission denied` | **Verified** |
| Privilege Escalation (`anon`) | `INSERT INTO user_roles ('super_admin')` | `401 new row violates row-level security policy` | **Verified** |
| Admin / Assessment RPCs (`anon`) | `submit_mock_attempt`, `clone_mock_test` | `401 permission denied for function` | **Verified** |
| Private Bucket (`anon`) | `storage.from('study-materials').list()` | `0` items returned | **Verified** |

---

## 2. Authenticated Multi-User Requirements (`Pending Live Owner Execution`)

| Section | Requirement | Status | Blocker / Reason |
|---|---|---|---|
| **1. Admin Account Verification** | Confirm `hackeraddi2003@gmail.com` exists in `auth.users` and has `'super_admin'` in `public.user_roles` | **Pending** | Requires DB owner / Dashboard SQL Editor read on `auth.users` & `public.user_roles`. |
| **2. Two Separate Student Test Accounts** | Register + email-confirm **Student A** and **Student B**; verify `'student'` auto-assignment & session persistence | **Pending** | `mailer_autoconfirm: false` requires real email inbox confirmation (or Admin dashboard verification). |
| **3. Cross-Student RLS Isolation** | Student A vs Student B across `test_attempts`, `test_answers`, `student_topic_progress`, `question_answer_keys`, `questions`/`question_options` | **Pending Live Owner Run** *(Verified statically in `0014`–`0018`)* | Run Section 4 SQL Editor simulation + Section 3 PostgREST JWT steps below. |
| **4. Admin & Immutability Verification** | Admin question create/publish, mock create/publish/clone/archive, immutability lock after attempt #1, and past examinee archive access | **Pending Live Owner Run** | Verified statically (`0016`–`0018`) & mocked service tests; live run pending. |
| **5. Storage Authenticated Access** | Admin upload to `study-materials`, Student signed URL download of published vs unpublished PDF | **Pending Live JWT** | Requires live PostgREST/Storage HTTP calls with real Admin & Student JWTs. |

---

## 3. SQL Editor Role/Claim Simulation vs Real PostgREST Authenticated JWT Testing

Do **not** treat a passing SQL Editor run as complete multi-user HTTP/JWT verification:

1. **PostgreSQL SQL Editor Role/Claim Simulation (`SET LOCAL ROLE authenticated` + `set_config`):**
   - **What it genuinely checks inside PostgreSQL:** RLS policies, `auth.uid()` / `public.is_admin()` checks, column-level `GRANT`/`REVOKE` rules, `SECURITY DEFINER` RPC permissions, and historical immutability triggers inside a zero-trace `BEGIN; ... ROLLBACK;` transaction.
   - **What it does NOT verify:** Supabase GoTrue authentication, email-confirmation gates, real JWT signing/refresh, PostgREST HTTP header parsing & status codes, CORS, or Supabase Storage HTTP signed-URL edge delivery.
2. **Real PostgREST / Frontend Authenticated JWT Testing (Required Separately):**
   - Sign in as real confirmed **Student A**, **Student B**, and **Admin** accounts in the browser app (or `supabase.auth.signInWithPassword`) and verify cross-student API requests, private Storage PDF uploads/signed downloads, and browser refresh persistence end-to-end.

---

## 4. Corrected Zero-Trace SQL Editor Role/Claim Simulation Script (`Pending Execution`)

Run inside Supabase Dashboard → **SQL Editor** (`postgres`).
- Every negative check wraps **only** the statement under test in an isolated nested `BEGIN ... EXCEPTION ... END;` block and evaluates `IF NOT v_denied THEN RAISE EXCEPTION 'SECURITY FAILURE: ...'; END IF;` strictly **outside** that exception block — **no `SECURITY FAILURE` assertion or unrelated SQL error can be swallowed**.
- Both `request.jwt.claim.sub` and `request.jwt.claims` JSON are set on every simulated role switch for compatibility across Supabase PostgreSQL GoTrue versions.
- If any assertion fails mid-script in an interactive editor, execute `ROLLBACK;` before re-running.

```sql
-- =========================================================================
-- STEP A: Verify real Administrator role assignment in public.user_roles
-- =========================================================================
SELECT u.id, u.email, r.role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE u.email = 'hackeraddi2003@gmail.com';

-- =========================================================================
-- STEP B: Transactional Multi-User Role/Claim Simulation (Rolled Back Cleanly)
-- =========================================================================
BEGIN;

-- 1. Provision synthetic auth.users rows (0002 on_auth_user_created trigger creates profiles, default 'student' role & preferences)
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
VALUES
  ('bbbbbbbb-0000-4000-8000-000000000001', 'student_a_gate@test.local', '{"full_name":"Student A"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'student_b_gate@test.local', '{"full_name":"Student B"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000003', 'admin_gate@test.local', '{"full_name":"Admin Gate"}', 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

-- Promote ONLY synthetic Admin account via privileged postgres owner role inside transaction
INSERT INTO public.user_roles (user_id, role)
VALUES ('bbbbbbbb-0000-4000-8000-000000000003', 'admin'::public.app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Verify 0002 handle_new_user() trigger & admin fixture setup
DO $$
DECLARE
  v_profile_cnt INTEGER;
  v_cycle_id UUID;
  v_paper_id UUID;
  v_topic_id UUID;
  v_q_id UUID;
  v_mock_id UUID;
  v_sec_id UUID;
  v_cloned public.mock_tests%ROWTYPE;
BEGIN
  SELECT COUNT(*) INTO v_profile_cnt
  FROM public.profiles
  WHERE id IN (
    'bbbbbbbb-0000-4000-8000-000000000001',
    'bbbbbbbb-0000-4000-8000-000000000002',
    'bbbbbbbb-0000-4000-8000-000000000003'
  );
  IF v_profile_cnt <> 3 THEN
    RAISE EXCEPTION 'PRECONDITION FAILURE: handle_new_user trigger did not populate all 3 synthetic profiles (found %)', v_profile_cnt;
  END IF;

  SELECT id INTO v_cycle_id FROM public.exam_cycles LIMIT 1;
  SELECT id INTO v_paper_id FROM public.papers ORDER BY paper_number ASC LIMIT 1;
  IF v_cycle_id IS NULL OR v_paper_id IS NULL THEN
    RAISE EXCEPTION 'PRECONDITION FAILURE: Missing exam_cycles or papers seed data';
  END IF;

  -- Simulate Admin role/claim inside PostgreSQL
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000003', true);
  PERFORM set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000003","role":"authenticated"}', true);

  SELECT id INTO v_topic_id FROM public.syllabus_topics LIMIT 1;
  IF v_topic_id IS NULL THEN
    WITH u AS (
      INSERT INTO public.syllabus_units (paper_id, unit_number, title, status)
      VALUES (v_paper_id, 99, 'Audit Temp Unit', 'published')
      RETURNING id
    )
    INSERT INTO public.syllabus_topics (unit_id, title, status)
    SELECT id, 'Audit Temp Topic', 'published' FROM u
    RETURNING id INTO v_topic_id;
  END IF;

  -- Admin creates & publishes 1 question + protected answer key
  INSERT INTO public.questions (
    exam_cycle_id, paper_id, topic_id, question_type, source_type,
    stem, difficulty_level, marks, negative_marks, explanation, status, created_by
  )
  VALUES (
    v_cycle_id, v_paper_id, v_topic_id, 'single_correct', 'verified_practice',
    'Gate verification sample question?', 'moderate', 2.00, 0.50, 'Secret explanation',
    'published', 'bbbbbbbb-0000-4000-8000-000000000003'
  )
  RETURNING id INTO v_q_id;

  INSERT INTO public.question_options (question_id, option_label, option_text, is_correct, sort_order)
  VALUES
    (v_q_id, 'A', 'Correct Option', TRUE, 1),
    (v_q_id, 'B', 'Wrong Option', FALSE, 2);

  INSERT INTO public.question_answer_keys (question_id, correct_option_labels, explanation)
  VALUES (v_q_id, ARRAY['A'], 'Secret explanation');

  -- Admin creates & publishes mock + section + question link
  INSERT INTO public.mock_tests (
    exam_cycle_id, paper_id, title, test_mode, duration_minutes, total_marks,
    positive_mark, negative_mark, negative_marking_enabled, status, created_by
  )
  VALUES (
    v_cycle_id, v_paper_id, 'Gate Test Mock', 'paper_1', 30, 2.00,
    2.00, 0.50, TRUE, 'published', 'bbbbbbbb-0000-4000-8000-000000000003'
  )
  RETURNING id INTO v_mock_id;

  INSERT INTO public.mock_test_sections (mock_test_id, paper_id, paper_number, title, sort_order, question_count)
  VALUES (v_mock_id, v_paper_id, 1, 'Paper I Section', 1, 1)
  RETURNING id INTO v_sec_id;

  INSERT INTO public.mock_test_questions (mock_test_id, question_id, section_id, section_label, sort_order)
  VALUES (v_mock_id, v_q_id, v_sec_id, 'Paper I Section', 1);

  -- Admin legitimately clones mock into draft
  SELECT * INTO v_cloned FROM public.clone_mock_test(v_mock_id, 'Gate Mock Cloned Draft');
  IF v_cloned.status <> 'draft' OR v_cloned.cloned_from_id <> v_mock_id THEN
    RAISE EXCEPTION 'ADMIN FAILURE: clone_mock_test did not create draft clone';
  END IF;

  PERFORM set_config('netprep.test_topic_id', v_topic_id::TEXT, true);
  PERFORM set_config('netprep.test_q_id', v_q_id::TEXT, true);
  PERFORM set_config('netprep.test_mock_id', v_mock_id::TEXT, true);
END $$;

-- =========================================================================
-- 2. Simulate Student A: start attempt, save answer, record topic progress
-- =========================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $$
DECLARE
  v_mock_id UUID := current_setting('netprep.test_mock_id')::UUID;
  v_q_id UUID := current_setting('netprep.test_q_id')::UUID;
  v_topic_id UUID := current_setting('netprep.test_topic_id')::UUID;
  v_start JSONB;
  v_att_a UUID;
BEGIN
  v_start := public.start_mock_attempt(v_mock_id);
  v_att_a := (v_start -> 'attempt' ->> 'id')::UUID;
  PERFORM set_config('netprep.test_att_a', v_att_a::TEXT, true);

  PERFORM public.save_mock_answer(v_att_a, v_q_id, '{"selected_labels":["A"]}'::jsonb, TRUE, TRUE, FALSE, 12, NULL, 0);

  INSERT INTO public.student_topic_progress (user_id, topic_id, status, completion_pct)
  VALUES (auth.uid(), v_topic_id, 'in_progress', 45);
END $$;

-- =========================================================================
-- 3. Verify Student A column locks, direct tamper rejection & privilege gates
-- =========================================================================
DO $$
DECLARE
  v_denied BOOLEAN;
  v_err TEXT;
  v_keys_cnt INTEGER;
  v_att_a UUID := current_setting('netprep.test_att_a')::UUID;
  v_mock_id UUID := current_setting('netprep.test_mock_id')::UUID;
  v_q_id UUID := current_setting('netprep.test_q_id')::UUID;
BEGIN
  -- 3a. Answer key direct SELECT must return 0 rows
  SELECT COUNT(*) INTO v_keys_cnt FROM public.question_answer_keys;
  IF v_keys_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student read % rows from question_answer_keys', v_keys_cnt;
  END IF;

  -- 3b. Column privilege check on questions.explanation
  v_denied := FALSE;
  BEGIN
    PERFORM explanation FROM public.questions LIMIT 1;
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (questions.explanation): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student read questions.explanation';
  END IF;

  -- 3c. Column privilege check on question_options.is_correct
  v_denied := FALSE;
  BEGIN
    PERFORM is_correct FROM public.question_options LIMIT 1;
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (question_options.is_correct): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student read question_options.is_correct';
  END IF;

  -- 3d. Direct score/status/timer UPDATE on test_attempts blocked
  v_denied := FALSE;
  BEGIN
    UPDATE public.test_attempts
    SET total_score = 999, status = 'submitted', expires_at = timezone('utc', now()) + interval '10 hours'
    WHERE id = v_att_a;
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (UPDATE test_attempts): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student updated test_attempts directly';
  END IF;

  -- 3e. Direct INSERT on test_attempts blocked
  v_denied := FALSE;
  BEGIN
    INSERT INTO public.test_attempts (user_id, mock_test_id, status, total_score)
    VALUES (auth.uid(), v_mock_id, 'submitted', 999);
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (INSERT test_attempts): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student inserted test_attempts directly';
  END IF;

  -- 3f. Direct UPDATE & INSERT on test_answers blocked
  v_denied := FALSE;
  BEGIN
    UPDATE public.test_answers SET is_correct = TRUE, marks_awarded = 50 WHERE attempt_id = v_att_a;
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (UPDATE test_answers): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student updated test_answers directly';
  END IF;

  v_denied := FALSE;
  BEGIN
    INSERT INTO public.test_answers (attempt_id, question_id, is_correct, marks_awarded)
    VALUES (v_att_a, v_q_id, TRUE, 50);
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (INSERT test_answers): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student inserted test_answers directly';
  END IF;

  -- 3g. Role self-escalation via user_roles blocked
  v_denied := FALSE;
  BEGIN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (auth.uid(), 'super_admin'::public.app_role);
  EXCEPTION
    WHEN insufficient_privilege THEN v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      RAISE EXCEPTION 'UNEXPECTED SQL ERROR (INSERT user_roles): %', v_err;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student escalated own user_roles row';
  END IF;

  -- 3h. Unauthorized clone_mock_test MUST fail specifically due to Admin authorization check
  v_denied := FALSE;
  BEGIN
    PERFORM public.clone_mock_test(v_mock_id, 'Student Hijack');
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_denied := TRUE;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      IF v_err ILIKE '%Admin privileges required to clone mock tests%' THEN
        v_denied := TRUE;
      ELSE
        RAISE EXCEPTION 'UNEXPECTED RPC ERROR (clone_mock_test): %', v_err;
      END IF;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Unauthorized student executed clone_mock_test';
  END IF;
END $$;

-- =========================================================================
-- 4. Simulate Student B: cross-student isolation + symmetric Student A check
-- =========================================================================
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}', true);

DO $$
DECLARE
  v_att_a UUID := current_setting('netprep.test_att_a')::UUID;
  v_mock_id UUID := current_setting('netprep.test_mock_id')::UUID;
  v_q_id UUID := current_setting('netprep.test_q_id')::UUID;
  v_topic_id UUID := current_setting('netprep.test_topic_id')::UUID;
  v_cnt INTEGER;
  v_upd_rows INTEGER;
  v_denied BOOLEAN;
  v_err TEXT;
  v_att_b UUID;
BEGIN
  -- 4a. Student B cannot read Student A attempts, answers, or progress
  SELECT COUNT(*) INTO v_cnt FROM public.test_attempts WHERE user_id = 'bbbbbbbb-0000-4000-8000-000000000001';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student B observed % row(s) of Student A test_attempts', v_cnt;
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.test_answers WHERE attempt_id = v_att_a;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student B observed % row(s) of Student A test_answers', v_cnt;
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.student_topic_progress WHERE user_id = 'bbbbbbbb-0000-4000-8000-000000000001';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student B observed % row(s) of Student A student_topic_progress', v_cnt;
  END IF;

  -- Cross-student UPDATE on student_topic_progress must affect 0 rows
  UPDATE public.student_topic_progress
  SET completion_pct = 100
  WHERE user_id = 'bbbbbbbb-0000-4000-8000-000000000001';
  GET DIAGNOSTICS v_upd_rows = ROW_COUNT;
  IF v_upd_rows <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student B updated % row(s) of Student A student_topic_progress', v_upd_rows;
  END IF;

  -- 4b. Student B cannot save answers or submit Student A's attempt
  v_denied := FALSE;
  BEGIN
    PERFORM public.save_mock_answer(v_att_a, v_q_id, '{"selected_labels":["B"]}'::jsonb, TRUE, TRUE, FALSE, 1, NULL, 0);
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      IF v_err ILIKE '%attempt not found or access denied%' THEN
        v_denied := TRUE;
      ELSE
        RAISE EXCEPTION 'UNEXPECTED RPC ERROR (cross-student save): %', v_err;
      END IF;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student B saved answers into Student A attempt';
  END IF;

  v_denied := FALSE;
  BEGIN
    PERFORM public.submit_mock_attempt(v_att_a, FALSE);
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      IF v_err ILIKE '%attempt not found or access denied%' THEN
        v_denied := TRUE;
      ELSE
        RAISE EXCEPTION 'UNEXPECTED RPC ERROR (cross-student submit): %', v_err;
      END IF;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student B submitted Student A attempt';
  END IF;

  -- 4c. Student B starts own attempt & records own topic progress for symmetric A->B check
  v_att_b := ((public.start_mock_attempt(v_mock_id)) -> 'attempt' ->> 'id')::UUID;
  PERFORM public.save_mock_answer(v_att_b, v_q_id, '{"selected_labels":["B"]}'::jsonb, TRUE, TRUE, FALSE, 5, NULL, 0);
  INSERT INTO public.student_topic_progress (user_id, topic_id, status, completion_pct)
  VALUES (auth.uid(), v_topic_id, 'completed', 90);
  PERFORM set_config('netprep.test_att_b', v_att_b::TEXT, true);
END $$;

-- Switch back to Student A: verify A cannot read B's attempt, answers, or progress
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $$
DECLARE
  v_att_b UUID := current_setting('netprep.test_att_b')::UUID;
  v_cnt INTEGER;
  v_score JSONB;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM public.test_attempts WHERE user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student A observed Student B test_attempts';
  END IF;
  SELECT COUNT(*) INTO v_cnt FROM public.test_answers WHERE attempt_id = v_att_b;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student A observed Student B test_answers';
  END IF;
  SELECT COUNT(*) INTO v_cnt FROM public.student_topic_progress WHERE user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Student A observed Student B student_topic_progress';
  END IF;

  -- Student A submits own attempt cleanly & receives +2.00 server score
  v_score := public.submit_mock_attempt(current_setting('netprep.test_att_a')::UUID, FALSE);
  IF (v_score ->> 'total_score')::NUMERIC <> 2.00 THEN
    RAISE EXCEPTION 'SCORING FAILURE: Expected 2.00, got %', v_score;
  END IF;
END $$;

-- =========================================================================
-- 5. Admin immutability lock + archive + historical read verification
-- =========================================================================
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000003","role":"authenticated"}', true);

DO $$
DECLARE
  v_mock_id UUID := current_setting('netprep.test_mock_id')::UUID;
  v_locked BOOLEAN := FALSE;
  v_err TEXT;
BEGIN
  BEGIN
    UPDATE public.mock_tests SET duration_minutes = 99 WHERE id = v_mock_id;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      IF v_err ILIKE '%cannot be altered after attempts exist%' THEN
        v_locked := TRUE;
      ELSE
        RAISE EXCEPTION 'UNEXPECTED TRIGGER ERROR: %', v_err;
      END IF;
  END;
  IF NOT v_locked THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Immutability trigger allowed scoring edit after attempts exist';
  END IF;

  -- Controlled archival succeeds cleanly
  UPDATE public.mock_tests SET status = 'archived' WHERE id = v_mock_id;
END $$;

-- Verify Student A STILL reads their archived historical mock (0018 P6-GATE-01 fix)
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $$
DECLARE
  v_mock_id UUID := current_setting('netprep.test_mock_id')::UUID;
  v_cnt INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM public.mock_tests WHERE id = v_mock_id;
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'ARCHIVE READ FAILURE: Historical examinee could not read archived mock %', v_mock_id;
  END IF;
END $$;

-- Clean rollback guarantees zero synthetic rows remain in PostgreSQL
ROLLBACK;
```
