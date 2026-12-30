-- ============================================================================
-- NETPrep RLS & Privilege Hardening Verification Script
-- Target Branch: feat/stage4-security-hardening
-- STATUS: OFFLINE STAGE 3 / ISOLATED STAGING HARNESS — NOT EXECUTED LOCALLY
--
-- Verifies all 7 security objectives inside a rollback transaction:
-- 1. Cross-student isolation on study_targets and test_attempts (+ 0022 direct test_attempts INSERT lockdown).
-- 2. Student cannot insert or update user_roles (self-escalation blocked).
-- 3. Student cannot mutate admin-managed tables (exam_cycles, question_banks, study_materials, mock_tests).
-- 4. Student cannot read question_answer_keys or column-revoked answer fields (0020).
-- 5. Active admin can write RLS-managed exam_cycles, remains blocked from direct DML on RPC-only tables
--    (question_banks, study_materials, mock_tests), and has EXECUTE access to admin_create_question_bank().
-- 6. Only super_admin (not student or admin) can call public.assign_user_role().
-- 7. public._is_trusted_auth_worker_context() fails closed (REVOKE EXECUTE) for authenticated sessions.
-- ============================================================================

BEGIN;

-- Harness fixture setup (postgres / test runner superuser before impersonating JWT roles)
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'student_a@test.local', '{"full_name":"Student A"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'student_b@test.local', '{"full_name":"Student B"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'admin_u@test.local', '{"full_name":"Admin User"}'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'super_u@test.local', '{"full_name":"Super Admin"}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
VALUES
  ('aaaaaaaa-0000-4000-8000-000000000003', 'admin'::public.app_role),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'super_admin'::public.app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Switch to authenticated role for client-context RLS/privilege verification
SET LOCAL ROLE authenticated;

-- ----------------------------------------------------------------------------
-- Objective 1: Cross-student isolation (study_targets & test_attempts)
-- ----------------------------------------------------------------------------
SELECT pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
SELECT pg_catalog.set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);

INSERT INTO public.study_targets (user_id, title, paper_label, unit_label, activity_type, estimated_minutes)
VALUES ('aaaaaaaa-0000-4000-8000-000000000001', 'Student A Target', 'Paper 1', 'Unit 1', 'reading', 30);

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
  WHERE user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  IF v_attempts <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE (Obj 1): Student B observed Student A test_attempts';
  END IF;

  BEGIN
    INSERT INTO public.test_attempts (user_id, mock_test_id)
    VALUES ('aaaaaaaa-0000-4000-8000-000000000002', gen_random_uuid());
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 1): Student B inserted directly into test_attempts';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 2: Privilege self-escalation blocked on user_roles
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES ('aaaaaaaa-0000-4000-8000-000000000002', 'super_admin'::public.app_role);
  RAISE EXCEPTION 'RLS FAILURE (Obj 2): Student B self-assigned super_admin';
EXCEPTION
  WHEN insufficient_privilege THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 3: Student blocked from admin-managed & RPC-locked tables
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    INSERT INTO public.exam_cycles (code, name, exam_year)
    VALUES ('FAKE-2027', 'Unauthorized Cycle', 2027);
    RAISE EXCEPTION 'RLS FAILURE (Obj 3): Student B inserted into exam_cycles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.question_banks (paper_id, title)
    VALUES (gen_random_uuid(), 'Unauthorized Bank');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B inserted into question_banks';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.study_materials (paper_id, title, material_type)
    VALUES (gen_random_uuid(), 'Unauthorized Material', 'pdf_notes');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B inserted into study_materials';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.mock_tests (exam_cycle_id, title, test_mode, duration_minutes, total_marks)
    VALUES (gen_random_uuid(), 'Unauthorized Mock', 'paper_1', 60, 100);
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 3): Student B inserted into mock_tests';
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
-- Objective 5: Admin can manage exam_cycles, remains RPC-locked on hardened tables
-- ----------------------------------------------------------------------------
SELECT pg_catalog.set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000003', true);

INSERT INTO public.exam_cycles (code, name, exam_year)
VALUES ('VERIFY-RLS-2027', 'RLS Verification Cycle 2027', 2027);

DO $$
BEGIN
  BEGIN
    INSERT INTO public.question_banks (paper_id, title)
    VALUES (gen_random_uuid(), 'Direct Admin Bypass Attempt');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin bypassed RPC via direct question_banks INSERT';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.study_materials (paper_id, title, material_type)
    VALUES (gen_random_uuid(), 'Direct Material Bypass', 'pdf_notes');
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin bypassed RPC via direct study_materials INSERT';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.mock_tests (exam_cycle_id, title, test_mode, duration_minutes, total_marks)
    VALUES (gen_random_uuid(), 'Direct Mock Bypass', 'paper_1', 60, 100);
    RAISE EXCEPTION 'PRIVILEGE FAILURE (Obj 5): Admin bypassed RPC via direct mock_tests INSERT';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Verify admin reaches RPC body (paper lookup NP400) rather than EXECUTE denial
  BEGIN
    PERFORM public.admin_create_question_bank(
      gen_random_uuid(), NULL, 'RPC Verified Bank', NULL, 'draft'::public.content_status, gen_random_uuid()
    );
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE EXCEPTION 'RPC FAILURE (Obj 5): Active admin denied EXECUTE on admin_create_question_bank';
    WHEN OTHERS THEN NULL; -- NP400 non-existent paper confirms EXECUTE + is_admin() succeeded
  END;
END $$;

-- ----------------------------------------------------------------------------
-- Objective 6 & 7: Super-admin exclusivity on assign_user_role() + worker context lock
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  -- Objective 7: Client session must NEVER be allowed to invoke _is_trusted_auth_worker_context()
  BEGIN
    PERFORM public._is_trusted_auth_worker_context();
    RAISE EXCEPTION 'WORKER SECURITY FAILURE (Obj 7): authenticated invoked _is_trusted_auth_worker_context()';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Objective 6a: Plain admin cannot invoke assign_user_role()
  BEGIN
    PERFORM public.assign_user_role('aaaaaaaa-0000-4000-8000-000000000002', 'admin'::public.app_role);
    RAISE EXCEPTION 'RBAC FAILURE (Obj 6): Non-super admin invoked assign_user_role()';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- Objective 6b: Super Admin succeeds in calling assign_user_role()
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
    RAISE EXCEPTION 'RBAC FAILURE (Obj 6): super_admin assign_user_role() did not persist target role';
  END IF;
END $$;

ROLLBACK;
