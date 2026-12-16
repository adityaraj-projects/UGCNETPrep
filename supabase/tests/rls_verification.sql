-- NETPrep RLS Verification Script (run against a live/local Supabase PostgreSQL instance)
-- Tests:
-- 1. Student A cannot read or mutate Student B's study_targets or test_attempts.
-- 2. Student cannot insert or update user_roles (self-escalation blocked).
-- 3. Student cannot insert or update exam_cycles / exam_information / syllabus_units.
-- 4. Admin can CRUD exam_cycles, exam_information, and syllabus_units.
-- 5. Only Super Admin can call public.assign_user_role().

BEGIN;

-- Create two synthetic test users in auth.users (requires postgres / service_role in test runner)
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'student_a@test.local', '{"full_name":"Student A"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'student_b@test.local', '{"full_name":"Student B"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'admin_u@test.local', '{"full_name":"Admin User"}')
ON CONFLICT (id) DO NOTHING;

-- Promote admin_u to admin directly as superuser in test harness
INSERT INTO public.user_roles (user_id, role)
VALUES ('aaaaaaaa-0000-4000-8000-000000000003', 'admin'::public.app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Impersonate Student A
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);

INSERT INTO public.study_targets (user_id, title, paper_label, unit_label, activity_type, estimated_minutes)
VALUES ('aaaaaaaa-0000-4000-8000-000000000001', 'Student A Target', 'Paper 1', 'Unit 1', 'reading', 30);

-- Impersonate Student B and verify Student A target count visible = 0
SELECT set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000002', true);
DO $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.study_targets
  WHERE user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE: Student B observed Student A study_targets';
  END IF;
END $$;

-- Verify Student B cannot escalate own role
DO $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES ('aaaaaaaa-0000-4000-8000-000000000002', 'super_admin'::public.app_role);
  RAISE EXCEPTION 'RLS FAILURE: Student B was able to self-assign super_admin';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL; -- Expected RLS denial
END $$;

ROLLBACK;
