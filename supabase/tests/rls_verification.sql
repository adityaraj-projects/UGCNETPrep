-- ============================================================================
-- NETPrep RLS & Privilege Hardening Verification Script
-- Target Branch: feat/stage4-security-hardening
-- STATUS: OFFLINE STAGE 3 / ISOLATED STAGING HARNESS — NOT EXECUTED LOCALLY
--
-- Verifies all 7 security objectives inside a rollback transaction:
-- 1. Cross-student isolation on populated study_targets and test_attempts (+ 0022 direct test_attempts INSERT lockdown).
-- 2. Student cannot insert, update, or delete user_roles (self-escalation blocked).
-- 3. Student cannot INSERT, UPDATE, or DELETE admin-managed & RPC-locked tables
--    (exam_cycles, question_banks, study_materials, mock_tests).
-- 4. Student cannot read question_answer_keys or column-revoked answer fields (0020).
-- 5. Active admin can INSERT/UPDATE/DELETE RLS-managed exam_cycles, remains blocked from direct
--    INSERT/UPDATE/DELETE on RPC-only tables (question_banks, study_materials, mock_tests),
--    and executes admin_create_question_bank() (verified via exact expected NP400 error, not catch-all).
-- 6. Only super_admin (denied for student_b and admin_u) can call public.assign_user_role().
-- 7. public._is_trusted_auth_worker_context() fails closed (REVOKE EXECUTE) for authenticated sessions.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Privileged Harness Fixture Setup (superuser before impersonating JWT roles)
-- ----------------------------------------------------------------------------
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'student_a@test.local', '{"full_name":"Student A"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'student_b@test.local', '{"full_name":"Student B"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'admin_u@test.local', '{"full_name":"Admin User"}'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'super_u@test.local', '{"full_name":"Super Admin"}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'student'::public.app_role),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'student'::public.app_role),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'admin'::public.app_role),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'super_admin'::public.app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Fixture exam_cycle, mock_test, and Student A owned test_attempt so Objective 1 tests real rows (RLS-01)
INSERT INTO public.exam_cycles (id, code, name, exam_year, status)
VALUES ('bbbbbbbb-0000-4000-8000-000000000001', 'FIXTURE-RLS-2027', 'RLS Fixture Cycle 2027', 2027, 'published'::public.content_status)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.mock_tests (id, exam_cycle_id, title, test_mode, duration_minutes, total_marks, status)
VALUES ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'RLS Fixture Mock', 'paper_1', 60, 100.00, 'published'::public.content_status)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.test_attempts (id, user_id, mock_test_id, status)
VALUES ('dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'in_progress')
ON CONFLICT (id) DO NOTHING;

-- Switch to authenticated role for client-context RLS/privilege verification
SET LOCAL ROLE authenticated;

-- ----------------------------------------------------------------------------
-- Objective 1: Cross-student isolation (populated study_targets & test_attempts)
-- ----------------------------------------------------------------------------
SELECT pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
SELECT pg_catalog.set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);

INSERT INTO public.study_targets (user_id, title, paper_label, unit_label, activity_type, estimated_minutes)
VALUES ('aaaaaaaa-0000-4000-8000-000000000001', 'Student A Target', 'Paper 1', 'Unit 1', 'reading', 30);

-- Confirm Student A actually sees their own attempt row before switching to Student B
DO $$
DECLARE v_own_attempts INTEGER;
BEGIN
  SELECT count(*) INTO v_own_attempts
  FROM public.test_attempts
  WHERE id = 'dddddddd-0000-4000-8000-000000000001';
  IF v_own_attempts <> 1 THEN
    RAISE EXCEPTION 'FIXTURE FAILURE (Obj 1): Student A cannot see own fixture test_attempt';
  END IF;
END $$;

SELECT pg_catalog.set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000002', true);
DO $$
DECLARE
  v_targets  INTEGER;
  v_attempts INTEGER;
BEGIN
  SELECT count(*) INTO v_targets
  FROM public.study_targets
  WHERE user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  IF v_targets <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE (Obj 1): Student B observed Student A study_targets';
  END IF;

  SELECT count(*) INTO v_attempts
  FROM public.test_attempts
  WHERE id = 'dddddddd-0000-4000-8000-000000000001'
     OR user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  IF v_attempts <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE (Obj 1): Student B observed Student A test_attempts';
  END IF;

  BEGIN
    INSERT INTO public.test_attempts (user_id, mock_test_id)
    VALUES ('aaaaaaaa-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 1): Student B inserted directly into test_attempts';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 2: Self-escalation blocked on user_roles (INSERT, UPDATE, DELETE) (RLS-02)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    INSERT INTO public.user_roles (user_id, role)
    VALUES ('aaaaaaaa-0000-4000-8000-000000000002', 'super_admin'::public.app_role);
    RAISE EXCEPTION 'RLS FAILURE (Obj 2): Student B self-inserted super_admin role';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.user_roles
    SET role = 'super_admin'::public.app_role
    WHERE user_id = 'aaaaaaaa-0000-4000-8000-000000000002';
    RAISE EXCEPTION 'RLS FAILURE (Obj 2): Student B updated own user_roles row';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    DELETE FROM public.user_roles
    WHERE user_id = 'aaaaaaaa-0000-4000-8000-000000000002';
    RAISE EXCEPTION 'RLS FAILURE (Obj 2): Student B deleted own user_roles row';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 3: Student blocked from INSERT, UPDATE, DELETE on admin/locked tables (RLS-05)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  -- exam_cycles (RLS-managed)
  BEGIN
    INSERT INTO public.exam_cycles (code, name, exam_year) VALUES ('FAKE-2027', 'Unauthorized Cycle', 2027);
    RAISE EXCEPTION 'RLS FAILURE (Obj 3): Student B inserted exam_cycles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.exam_cycles SET name = 'Tampered Cycle' WHERE id = 'bbbbbbbb-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'RLS FAILURE (Obj 3): Student B updated exam_cycles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.exam_cycles WHERE id = 'bbbbbbbb-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'RLS FAILURE (Obj 3): Student B deleted exam_cycles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- question_banks (RPC-locked)
  BEGIN
    INSERT INTO public.question_banks (paper_id, title) VALUES (gen_random_uuid(), 'Unauthorized Bank');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B inserted question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.question_banks SET title = 'Tampered Bank';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B updated question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.question_banks;
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B deleted question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- study_materials (RPC-locked)
  BEGIN
    INSERT INTO public.study_materials (paper_id, title, material_type) VALUES (gen_random_uuid(), 'Unauthorized Material', 'pdf_notes');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B inserted study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.study_materials SET title = 'Tampered Material';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B updated study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.study_materials;
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B deleted study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- mock_tests (RPC-locked)
  BEGIN
    INSERT INTO public.mock_tests (exam_cycle_id, title, test_mode, duration_minutes, total_marks)
    VALUES ('bbbbbbbb-0000-4000-8000-000000000001', 'Unauthorized Mock', 'paper_1', 60, 100);
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B inserted mock_tests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.mock_tests SET title = 'Tampered Mock' WHERE id = 'cccccccc-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B updated mock_tests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.mock_tests WHERE id = 'cccccccc-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B deleted mock_tests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 4: Answer keys & Stage 4 column-level revokes enforced for students
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_dummy TEXT;
BEGIN
  BEGIN
    PERFORM 1 FROM public.question_answer_keys LIMIT 1;
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 4): Student read question_answer_keys';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT numerical_tolerance::text INTO v_dummy FROM public.questions LIMIT 1;
    RAISE EXCEPTION 'COLUMN PRIVILEGE FAILURE (Obj 4): Student read questions.numerical_tolerance';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT explanation INTO v_dummy FROM public.questions LIMIT 1;
    RAISE EXCEPTION 'COLUMN PRIVILEGE FAILURE (Obj 4): Student read questions.explanation';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT is_correct::text INTO v_dummy FROM public.question_options LIMIT 1;
    RAISE EXCEPTION 'COLUMN PRIVILEGE FAILURE (Obj 4): Student read question_options.is_correct';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT verified_answer_key INTO v_dummy FROM public.previous_year_questions LIMIT 1;
    RAISE EXCEPTION 'COLUMN PRIVILEGE FAILURE (Obj 4): Student read previous_year_questions.verified_answer_key';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 6a (Student Denial) & Objective 5 (Admin CRUD + RPC-only enforcement) (RLS-03, RLS-04, RLS-05)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  -- Objective 6a: Student B denied assign_user_role() (RLS-04)
  BEGIN
    PERFORM public.assign_user_role('aaaaaaaa-0000-4000-8000-000000000002', 'admin'::public.app_role);
    RAISE EXCEPTION 'RBAC FAILURE (Obj 6a): Student B invoked assign_user_role()';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SELECT pg_catalog.set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000003', true);

-- Objective 5a: Admin INSERT, UPDATE, and DELETE succeed on RLS-managed exam_cycles
INSERT INTO public.exam_cycles (id, code, name, exam_year)
VALUES ('eeeeeeee-0000-4000-8000-000000000001', 'VERIFY-RLS-2027', 'RLS Verification Cycle 2027', 2027);

UPDATE public.exam_cycles
SET name = 'RLS Verification Cycle 2027 Updated'
WHERE id = 'eeeeeeee-0000-4000-8000-000000000001';

DELETE FROM public.exam_cycles
WHERE id = 'eeeeeeee-0000-4000-8000-000000000001';

DO $$
DECLARE
  v_sqlstate TEXT;
  v_msg      TEXT;
BEGIN
  -- Objective 5b: Even active admins are denied direct INSERT/UPDATE/DELETE on RPC-only hardened tables
  BEGIN
    INSERT INTO public.question_banks (paper_id, title) VALUES (gen_random_uuid(), 'Direct Admin Bypass');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly inserted question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.question_banks SET title = 'Direct Admin Update';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly updated question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.question_banks;
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly deleted question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.study_materials (paper_id, title, material_type) VALUES (gen_random_uuid(), 'Direct Material Bypass', 'pdf_notes');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly inserted study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.study_materials SET title = 'Direct Material Update';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly updated study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.study_materials;
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly deleted study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.mock_tests (exam_cycle_id, title, test_mode, duration_minutes, total_marks)
    VALUES ('bbbbbbbb-0000-4000-8000-000000000001', 'Direct Mock Bypass', 'paper_1', 60, 100);
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly inserted mock_tests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.mock_tests SET title = 'Direct Mock Update' WHERE id = 'cccccccc-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly updated mock_tests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.mock_tests WHERE id = 'cccccccc-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin directly deleted mock_tests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Objective 5c: Exact NP400 paper-validation error assertion on admin_create_question_bank() (RLS-03)
  BEGIN
    PERFORM public.admin_create_question_bank(
      'ffffffff-0000-4000-8000-000000000099'::uuid,
      NULL,
      'RPC Verified Bank',
      NULL,
      'draft'::public.content_status,
      gen_random_uuid()
    );
    RAISE EXCEPTION 'RPC FAILURE (Obj 5c): Expected NP400 Referenced paper not found, but call succeeded';
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT;
      IF v_sqlstate IS DISTINCT FROM 'NP400' OR v_msg NOT ILIKE '%Referenced paper not found%' THEN
        RAISE EXCEPTION 'RPC FAILURE (Obj 5c): Unexpected error state=% msg=%', v_sqlstate, v_msg;
      END IF;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 6b/c (Admin Denial + Super Admin Success) & Objective 7 (Worker Context Revoke)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  -- Objective 7: authenticated must NEVER invoke _is_trusted_auth_worker_context()
  BEGIN
    PERFORM public._is_trusted_auth_worker_context();
    RAISE EXCEPTION 'WORKER SECURITY FAILURE (Obj 7): authenticated invoked _is_trusted_auth_worker_context()';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Objective 6b: Plain admin cannot invoke assign_user_role()
  BEGIN
    PERFORM public.assign_user_role('aaaaaaaa-0000-4000-8000-000000000002', 'admin'::public.app_role);
    RAISE EXCEPTION 'RBAC FAILURE (Obj 6b): Non-super admin invoked assign_user_role()';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- Objective 6c: Super Admin succeeds in calling assign_user_role()
SELECT pg_catalog.set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000004', true);
SELECT public.assign_user_role('aaaaaaaa-0000-4000-8000-000000000002', 'admin'::public.app_role);

RESET ROLE;
DO $$
DECLARE
  v_assigned BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = 'aaaaaaaa-0000-4000-8000-000000000002' AND role = 'admin'::public.app_role
  ) INTO v_assigned;
  IF NOT v_assigned THEN
    RAISE EXCEPTION 'RBAC FAILURE (Obj 6c): super_admin assign_user_role() did not persist target role';
  END IF;
END $$;

ROLLBACK;
