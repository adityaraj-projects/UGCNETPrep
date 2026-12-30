-- ============================================================================
-- MIGRATION 0019: STAGE 4 PREFLIGHT, RESTRICTED DEFINER ROLE (PROP-OWN-01),
--                 S2-REM-01 RBAC, PROP-WRK-01 WORKER AUTH & PROFILE LOCKDOWN
-- Target Branch: feat/stage4-security-hardening (OFFLINE DRAFT — NOT AUTHORIZED FOR EXECUTION)
-- Governance: PROP-OWN-01 Candidate B & PROP-WRK-01 Path A conditional on Staging proof (STG-G01..08).
-- ============================================================================

-- 1. FAIL-CLOSED PREFLIGHT CHECKS (PROP-SP-01 + CR-RET-10A + S2-REM-01)
DO $$
DECLARE
  v_assign_cnt          INTEGER := 0;
  v_auth_users_oid      OID := to_regclass('auth.users');
  v_handle_new_user_oid OID := to_regprocedure('public.handle_new_user()');
  v_canonical_cnt       INTEGER := 0;
  v_named_total_cnt     INTEGER := 0;
  v_fn_total_refs       INTEGER := 0;
  v_auth_uid_owner      NAME;
  v_auth_uid_secdef     BOOLEAN;
BEGIN
  -- PROP-SP-01 Mandatory Prerequisite: Untrusted roles MUST NOT hold CREATE on schema public
  IF pg_catalog.has_schema_privilege('PUBLIC', 'public', 'CREATE')
     OR pg_catalog.has_schema_privilege('anon', 'public', 'CREATE')
     OR pg_catalog.has_schema_privilege('authenticated', 'public', 'CREATE') THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_PROP_SP_01: PUBLIC/anon/authenticated holds CREATE on schema public'
      USING ERRCODE = '42501';
  END IF;

  -- S2-REM-01 Prerequisite: Verify exact 1 overload of assign_user_role
  SELECT COUNT(*) INTO v_assign_cnt
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'assign_user_role';
  IF v_assign_cnt <> 1 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_S2_REM_01: Expected 1 assign_user_role overload, found %', v_assign_cnt
      USING ERRCODE = '42501';
  END IF;

  -- CR-RET-10A Prerequisite: Strictly 1 canonical enabled AFTER INSERT trigger on auth.users calling handle_new_user()
  IF v_auth_users_oid IS NULL OR v_handle_new_user_oid IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_CR_RET_10A: missing auth.users (%) or public.handle_new_user() (%)',
      v_auth_users_oid, v_handle_new_user_oid USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_canonical_cnt
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal
    AND t.tgrelid = v_auth_users_oid
    AND t.tgname = 'on_auth_user_created'
    AND t.tgenabled = 'O'
    AND (t.tgtype & 127) = 5
    AND t.tgfoid = v_handle_new_user_oid
    AND t.tgqual IS NULL
    AND COALESCE(pg_catalog.array_length(t.tgattr, 1), 0) = 0;

  SELECT COUNT(*) INTO v_named_total_cnt
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal AND t.tgrelid = v_auth_users_oid AND t.tgname = 'on_auth_user_created';

  SELECT COUNT(*) INTO v_fn_total_refs
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal AND t.tgfoid = v_handle_new_user_oid;

  IF v_canonical_cnt <> 1 OR v_named_total_cnt <> 1 OR v_fn_total_refs <> 1 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_CR_RET_10A: canonical=%, named_on_auth=%, total_fn_refs=%',
      v_canonical_cnt, v_named_total_cnt, v_fn_total_refs USING ERRCODE = '42501';
  END IF;

  -- PROP-WRK-01 Prerequisite: Audit & enforce auth.uid() owner + SECURITY INVOKER expectation
  SELECT r.rolname, p.prosecdef INTO v_auth_uid_owner, v_auth_uid_secdef
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_roles r ON r.oid = p.proowner
  WHERE p.oid = to_regprocedure('auth.uid()');

  IF v_auth_uid_owner IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_PROP_WRK_01: auth.uid() missing in auth schema' USING ERRCODE = '42501';
  END IF;
  IF v_auth_uid_owner NOT IN ('supabase_auth_admin', 'supabase_admin', 'postgres')
     OR v_auth_uid_secdef IS DISTINCT FROM FALSE THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_PROP_WRK_01: auth.uid() drift owner=% prosecdef=% (expected platform role & SECURITY INVOKER)',
      v_auth_uid_owner, v_auth_uid_secdef USING ERRCODE = '23514';
  END IF;
END;
$$;

-- 2. CONDITIONAL CANDIDATE B DEFINER OWNER ROLE (PROP-OWN-01) — FAIL-CLOSED EXISTING-ROLE VERIFICATION
DO $$
DECLARE
  v_role             RECORD;
  v_held_memberships INTEGER := 0;
  v_bad_grantees     INTEGER := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'netprep_definer_owner') THEN
    CREATE ROLE netprep_definer_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;

  SELECT oid, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolreplication, rolbypassrls
  INTO STRICT v_role
  FROM pg_catalog.pg_roles
  WHERE rolname = 'netprep_definer_owner';

  IF v_role.rolsuper IS DISTINCT FROM FALSE
     OR v_role.rolinherit IS DISTINCT FROM FALSE
     OR v_role.rolcreaterole IS DISTINCT FROM FALSE
     OR v_role.rolcreatedb IS DISTINCT FROM FALSE
     OR v_role.rolcanlogin IS DISTINCT FROM FALSE
     OR v_role.rolreplication IS DISTINCT FROM FALSE
     OR v_role.rolbypassrls IS DISTINCT FROM FALSE THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_PROP_OWN_01: existing role netprep_definer_owner drifted (super=%, inherit=%, createrole=%, createdb=%, login=%, repl=%, bypassrls=%)',
      v_role.rolsuper, v_role.rolinherit, v_role.rolcreaterole, v_role.rolcreatedb,
      v_role.rolcanlogin, v_role.rolreplication, v_role.rolbypassrls
      USING ERRCODE = '23514';
  END IF;

  SELECT COUNT(*) INTO v_held_memberships
  FROM pg_catalog.pg_auth_members am
  WHERE am.member = v_role.oid;
  IF v_held_memberships <> 0 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_PROP_OWN_01: netprep_definer_owner must hold 0 role memberships (found %)', v_held_memberships
      USING ERRCODE = '23514';
  END IF;

  SELECT COUNT(*) INTO v_bad_grantees
  FROM pg_catalog.pg_auth_members am
  JOIN pg_catalog.pg_roles mr ON mr.oid = am.member
  WHERE am.roleid = v_role.oid
    AND mr.rolsuper IS DISTINCT FROM TRUE
    AND mr.rolname NOT IN ('postgres', 'supabase_admin');
  IF v_bad_grantees <> 0 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_PROP_OWN_01: untrusted non-superuser member(s) granted netprep_definer_owner (found %)', v_bad_grantees
      USING ERRCODE = '23514';
  END IF;
END;
$$;

GRANT USAGE ON SCHEMA public TO netprep_definer_owner, service_role;
GRANT USAGE ON SCHEMA auth TO netprep_definer_owner, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO netprep_definer_owner, service_role;

DO $$
BEGIN
  IF to_regprocedure('auth.jwt()') IS NOT NULL THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION auth.jwt() TO netprep_definer_owner, service_role';
  END IF;
END;
$$;

-- 3. TRUSTED WORKER CONTEXT HELPER (PROP-WRK-01 REV 4 — PATH A ONLY, ZERO PATH B PLACEHOLDER)
CREATE OR REPLACE FUNCTION public._is_trusted_auth_worker_context()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY INVOKER -- Must remain SECURITY INVOKER to inspect invoking session / PostgREST role & JWT GUCs!
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_claim_role       TEXT := NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), '');
  v_claim_sub        TEXT := NULLIF(pg_catalog.current_setting('request.jwt.claim.sub', true), '');
  v_claims_raw       TEXT := NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '');
  v_claims_json      JSONB;
  v_claims_json_role TEXT := NULL;
  v_claims_sub_type  TEXT := NULL;
  v_uid              UUID;
BEGIN
  -- Step 1 (BEFORE auth.uid()): Fail closed on ANY legacy sub claim (valid, conflict, OR malformed string)
  IF v_claim_sub IS NOT NULL THEN
    RETURN FALSE;
  END IF;

  -- Step 2 (BEFORE auth.uid()): Safely parse request.jwt.claims & reject malformed JSON or sub presence
  IF v_claims_raw IS NOT NULL THEN
    BEGIN
      v_claims_json := v_claims_raw::jsonb;
    EXCEPTION WHEN OTHERS THEN
      RETURN FALSE;
    END;

    IF pg_catalog.jsonb_typeof(v_claims_json) <> 'object' THEN
      RETURN FALSE;
    END IF;

    IF v_claims_json ? 'sub' THEN
      v_claims_sub_type := pg_catalog.jsonb_typeof(v_claims_json -> 'sub');
      IF v_claims_sub_type <> 'null' THEN
        RETURN FALSE;
      END IF;
    END IF;

    IF v_claims_json ? 'role' THEN
      IF pg_catalog.jsonb_typeof(v_claims_json -> 'role') NOT IN ('null', 'string') THEN
        RETURN FALSE;
      END IF;
      v_claims_json_role := NULLIF(v_claims_json ->> 'role', '');
    END IF;
  END IF;

  -- Step 3: Require consistent 'service_role' claim & forbid conflicting GUC formats
  IF COALESCE(v_claim_role, v_claims_json_role, '') <> 'service_role' THEN
    RETURN FALSE;
  END IF;
  IF v_claim_role IS NOT NULL AND v_claims_json_role IS NOT NULL
     AND v_claim_role IS DISTINCT FROM v_claims_json_role THEN
    RETURN FALSE;
  END IF;

  -- Step 4: Independently verify active role context & exclude client session logins
  IF pg_catalog.current_setting('role', true) IS DISTINCT FROM 'service_role'
     OR session_user::text IN ('anon', 'authenticated') THEN
    RETURN FALSE;
  END IF;

  -- Step 5 (AFTER all GUC guards pass): Guarded auth.uid() verification
  BEGIN
    v_uid := auth.uid();
  EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
  END;

  RETURN (v_uid IS NULL);
END;
$$;

REVOKE ALL ON FUNCTION public._is_trusted_auth_worker_context() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._is_trusted_auth_worker_context() TO service_role, netprep_definer_owner;

-- 4. STEP 1B: PROFILES SECURITY COLUMNS & LOCKDOWN (CR-01 BACKFILL)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS desired_account_state TEXT NOT NULL DEFAULT 'active'
    CONSTRAINT chk_profiles_desired_account_state CHECK (desired_account_state IN ('active', 'suspended')),
  ADD COLUMN IF NOT EXISTS effective_account_state TEXT NOT NULL DEFAULT 'active'
    CONSTRAINT chk_profiles_effective_account_state CHECK (effective_account_state IN ('active', 'suspended')),
  ADD COLUMN IF NOT EXISTS auth_sync_status TEXT NOT NULL DEFAULT 'unverified'
    CONSTRAINT chk_profiles_auth_sync_status CHECK (
      auth_sync_status IN ('unverified', 'synced', 'pending_sync', 'reconciling', 'failed_dlq')
    ),
  ADD COLUMN IF NOT EXISTS auth_sync_version BIGINT NOT NULL DEFAULT 1
    CONSTRAINT chk_profiles_auth_sync_version CHECK (auth_sync_version >= 1);

UPDATE public.profiles
SET desired_account_state = CASE WHEN is_active THEN 'active' ELSE 'suspended' END,
    effective_account_state = CASE WHEN is_active THEN 'active' ELSE 'suspended' END
WHERE desired_account_state IS DISTINCT FROM CASE WHEN is_active THEN 'active' ELSE 'suspended' END
   OR effective_account_state IS DISTINCT FROM CASE WHEN is_active THEN 'active' ELSE 'suspended' END;

DO $$
DECLARE v_bad INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_bad FROM public.profiles
  WHERE NOT ((is_active = TRUE AND effective_account_state = 'active') OR (is_active = FALSE AND effective_account_state = 'suspended'));
  IF v_bad <> 0 THEN
    RAISE EXCEPTION 'STOP (CR-01): Found % inconsistent profiles prior to chk_profiles_active_state_sync', v_bad USING ERRCODE = '23514';
  END IF;
END;
$$;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS chk_profiles_active_state_sync;
ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profiles_active_state_sync CHECK (
    (is_active = TRUE AND effective_account_state = 'active')
    OR (is_active = FALSE AND effective_account_state = 'suspended')
  );

-- 5. ACCOUNT AUTH LOCKS & CONTROL TABLES (#69, #70, profile_maintenance_auth_log)
CREATE TABLE IF NOT EXISTS public.account_auth_sync_locks (
  target_user_id UUID PRIMARY KEY REFERENCES public.profiles (id) ON DELETE RESTRICT,
  lock_owner_token UUID NULL,
  lock_fencing_epoch BIGINT NOT NULL DEFAULT 1 CHECK (lock_fencing_epoch >= 1),
  lease_expires_at TIMESTAMPTZ NULL,
  reverify_after TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT chk_sync_lock_lease_pair CHECK ((lock_owner_token IS NULL) = (lease_expires_at IS NULL))
);
ALTER TABLE public.account_auth_sync_locks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_auth_sync_locks FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.profile_maintenance_auth_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),
  target_profile_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  actor_kind TEXT NOT NULL CHECK (actor_kind IN ('super_admin_rpc', 'system_auth_worker')),
  authorized_operation TEXT NOT NULL CHECK (
    authorized_operation IN (
      'suspend_account', 'reactivation_request',
      'worker_ban_confirm', 'worker_reactivation_confirm', 'worker_initial_reconcile',
      'account_erasure_freeze'
    )
  ),
  actor_id UUID NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  outbox_id UUID NULL,
  worker_claim_token UUID NULL,
  worker_fencing_epoch BIGINT NULL,
  expected_auth_sync_version BIGINT NOT NULL CHECK (expected_auth_sync_version >= 1),
  allowed_columns TEXT[] NOT NULL CHECK (cardinality(allowed_columns) >= 1),
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  consumed_at TIMESTAMPTZ NULL,
  CONSTRAINT chk_profile_maint_auth_actor_scope CHECK (
    (actor_kind = 'super_admin_rpc' AND actor_id IS NOT NULL AND outbox_id IS NULL AND worker_claim_token IS NULL
       AND worker_fencing_epoch IS NULL AND authorized_operation IN ('suspend_account', 'reactivation_request'))
    OR
    (actor_kind = 'system_auth_worker' AND actor_id IS NULL AND (
      (authorized_operation IN ('worker_ban_confirm', 'worker_reactivation_confirm')
         AND outbox_id IS NOT NULL AND worker_claim_token IS NOT NULL AND worker_fencing_epoch IS NOT NULL)
      OR (authorized_operation = 'worker_initial_reconcile'
         AND outbox_id IS NULL AND worker_claim_token IS NOT NULL AND worker_fencing_epoch IS NOT NULL)
      OR (authorized_operation = 'account_erasure_freeze'
         AND outbox_id IS NULL AND worker_claim_token IS NOT NULL AND worker_fencing_epoch IS NOT NULL)
    ))
  ),
  CONSTRAINT chk_profile_maint_auth_consumed CHECK (
    (consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_profile_maint_auth_lookup
  ON public.profile_maintenance_auth_log (target_profile_id, xact_id, expected_auth_sync_version, consumed);
ALTER TABLE public.profile_maintenance_auth_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profile_maintenance_auth_log FROM PUBLIC, anon, authenticated;

-- Table #70: XID-bound Signup Provisioning Auth Log (CR-RET-10)
CREATE TABLE IF NOT EXISTS public.signup_provisioning_auth_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),
  target_user_id UUID NOT NULL,
  target_table TEXT NOT NULL CHECK (target_table IN ('public.profiles', 'public.user_preferences')),
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT uq_signup_auth_xid_user_table UNIQUE (xact_id, target_user_id, target_table),
  CONSTRAINT chk_signup_auth_consumed CHECK ((consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL))
);
ALTER TABLE public.signup_provisioning_auth_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.signup_provisioning_auth_log FROM PUBLIC, anon, authenticated;

-- Table #69: Time- & Ticket-Bounded Break-Glass Emergency Maintenance Log (replaces blanket postgres bypass)
CREATE TABLE IF NOT EXISTS public.emergency_maintenance_auth_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),
  reason_code TEXT NOT NULL CHECK (reason_code IN ('EMERGENCY_BREAKGLASS_HOTFIX', 'SCHEMA_REPAIR', 'CORRUPT_ROW_MITIGATION')),
  ticket_id TEXT NOT NULL CHECK (ticket_id ~ '^NETPREP-[A-Z0-9-]{3,40}$'),
  owner_auth_ref TEXT NOT NULL CHECK (owner_auth_ref ~ '^OWNER_AUTH_[A-Z0-9_-]{3,40}$'),
  target_table TEXT NOT NULL CHECK (target_table ~ '^public\.[a-z_]{3,60}$'),
  target_op TEXT NOT NULL CHECK (target_op IN ('INSERT', 'UPDATE', 'DELETE')),
  target_pk_id UUID NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT chk_emerg_maint_consumed CHECK ((consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL))
);
ALTER TABLE public.emergency_maintenance_auth_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.emergency_maintenance_auth_log FROM PUBLIC, anon, authenticated;

-- 6. HARDENED handle_new_user() (EXACT TG_NAME BINDING + XID SIGNUP TOKENS)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_full_name TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'aspirant'), '@', 1));
  v_target_cycle TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'target_cycle'), ''), 'UGC NET / JRF 2027');
  v_paper2_subject TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'paper2_subject'), ''), 'Configurable Paper 2 Subject');
BEGIN
  IF TG_RELID <> 'auth.users'::regclass OR TG_OP <> 'INSERT' OR TG_WHEN <> 'AFTER'
     OR TG_LEVEL <> 'ROW' OR TG_NAME <> 'on_auth_user_created' THEN
    RAISE EXCEPTION 'Forbidden: handle_new_user restricted strictly to auth.users.on_auth_user_created' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.signup_provisioning_auth_log (target_user_id, target_table)
  VALUES (NEW.id, 'public.profiles'), (NEW.id, 'public.user_preferences');

  INSERT INTO public.profiles (
    id, full_name, email, target_cycle, paper2_subject_name,
    is_active, desired_account_state, effective_account_state, auth_sync_status, auth_sync_version
  )
  VALUES (NEW.id, v_full_name, COALESCE(NEW.email, ''), v_target_cycle, v_paper2_subject, TRUE, 'active', 'active', 'synced', 1)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student'::public.app_role) ON CONFLICT (user_id, role) DO NOTHING;
  INSERT INTO public.user_preferences (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.handle_new_user() OWNER TO netprep_definer_owner;

-- 7. FAIL-CLOSED ACTIVE HELPER & NON-RECURSIVE RBAC FUNCTIONS + POLICIES
CREATE OR REPLACE FUNCTION public.is_account_active()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    ELSE COALESCE((
      SELECT (p.is_active = TRUE AND p.effective_account_state = 'active'
              AND p.desired_account_state = 'active' AND p.auth_sync_status = 'synced')
      FROM public.profiles p WHERE p.id = auth.uid()
    ), FALSE)
  END;
$$;
REVOKE ALL ON FUNCTION public.is_account_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_account_active() TO authenticated;
ALTER FUNCTION public.is_account_active() OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.has_role(target_role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN FALSE ELSE (
    public.is_account_active() AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = target_role)
  ) END;
$$;
REVOKE ALL ON FUNCTION public.has_role(public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(public.app_role) TO authenticated;
ALTER FUNCTION public.has_role(public.app_role) OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN FALSE ELSE (
    public.is_account_active() AND EXISTS (
      SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('super_admin'::public.app_role, 'admin'::public.app_role)
    )
  ) END;
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
ALTER FUNCTION public.is_admin() OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT public.has_role('super_admin'::public.app_role); $$;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
ALTER FUNCTION public.is_super_admin() OWNER TO netprep_definer_owner;

-- S2-REM-01 Hardened assign_user_role
REVOKE ALL ON FUNCTION public.assign_user_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, public.app_role) TO authenticated;
CREATE OR REPLACE FUNCTION public.assign_user_role(
  target_user_id UUID,
  new_role public.app_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: active super_admin privileges required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.profiles p WHERE p.id = target_user_id FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Target profile % does not exist', target_user_id USING ERRCODE = 'NP400'; END IF;

  INSERT INTO public.user_roles (user_id, role, assigned_by)
  VALUES (target_user_id, new_role, v_actor_id)
  ON CONFLICT (user_id, role) DO UPDATE
    SET assigned_by = EXCLUDED.assigned_by,
        assigned_at = pg_catalog.clock_timestamp();
END;
$$;
ALTER FUNCTION public.assign_user_role(UUID, public.app_role) OWNER TO netprep_definer_owner;

-- Explicit table/column grants & non-recursive RLS
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.profiles FROM authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url, target_cycle, paper2_subject_name, paper2_subject_id)
  ON TABLE public.profiles TO authenticated;

REVOKE ALL ON TABLE public.user_roles FROM PUBLIC, anon;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.user_roles FROM authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;

DROP POLICY IF EXISTS "profiles_admin_manage" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
DROP POLICY IF EXISTS "user_roles_super_admin_only" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;

CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_select_admin" ON public.profiles FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id AND public.is_account_active())
  WITH CHECK (auth.uid() = id AND public.is_account_active());
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles FOR SELECT TO authenticated
  USING ((auth.uid() = user_id AND public.is_account_active()) OR public.is_admin());

-- 8. PROTECTED COLUMN GUARD TRIGGER (BEFORE updated_at: trg_01 < trg_02)
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
DROP TRIGGER IF EXISTS trg_01_guard_profile_protected_columns ON public.profiles;
DROP TRIGGER IF EXISTS trg_02_profiles_updated_at ON public.profiles;

CREATE OR REPLACE FUNCTION public.guard_profile_protected_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_protected_changed BOOLEAN := FALSE;
  v_changed_cols      TEXT[] := ARRAY[]::TEXT[];
  v_log               RECORD;
  v_updated_id        UUID;
  v_lock_valid        BOOLEAN := FALSE;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Forbidden: profile identity columns immutable' USING ERRCODE = '42501';
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'is_active'); END IF;
  IF NEW.desired_account_state IS DISTINCT FROM OLD.desired_account_state THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'desired_account_state'); END IF;
  IF NEW.effective_account_state IS DISTINCT FROM OLD.effective_account_state THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'effective_account_state'); END IF;
  IF NEW.auth_sync_status IS DISTINCT FROM OLD.auth_sync_status THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'auth_sync_status'); END IF;
  IF NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN v_protected_changed := TRUE; v_changed_cols := array_append(v_changed_cols, 'auth_sync_version'); END IF;

  IF NOT v_protected_changed THEN RETURN NEW; END IF;

  SELECT l.* INTO v_log FROM public.profile_maintenance_auth_log l
  WHERE l.xact_id = pg_catalog.pg_current_xact_id()
    AND l.target_profile_id = OLD.id
    AND l.expected_auth_sync_version = OLD.auth_sync_version
    AND l.consumed = FALSE
  ORDER BY l.created_at ASC, l.id ASC LIMIT 1 FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Forbidden (CR-02): missing single-use profile maintenance authorization' USING ERRCODE = '42501';
  END IF;
  IF NOT (v_changed_cols <@ v_log.allowed_columns) THEN
    RAISE EXCEPTION 'Forbidden (CR-02): changed columns % exceed authorized %', v_changed_cols, v_log.allowed_columns USING ERRCODE = '42501';
  END IF;

  IF v_log.actor_kind = 'super_admin_rpc' THEN
    IF v_log.actor_id IS DISTINCT FROM auth.uid() OR NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: super_admin_rpc actor mismatch' USING ERRCODE = '42501';
    END IF;
    IF v_log.authorized_operation = 'suspend_account' THEN
      IF NEW.is_active IS DISTINCT FROM FALSE OR NEW.desired_account_state IS DISTINCT FROM 'suspended'
         OR NEW.effective_account_state IS DISTINCT FROM 'suspended' OR NEW.auth_sync_status IS DISTINCT FROM 'pending_sync'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid state transition for suspend_account' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'reactivation_request' THEN
      IF NEW.is_active IS DISTINCT FROM OLD.is_active OR NEW.effective_account_state IS DISTINCT FROM OLD.effective_account_state
         OR NEW.desired_account_state IS DISTINCT FROM 'active' OR NEW.auth_sync_status IS DISTINCT FROM 'pending_sync'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid state transition for reactivation_request' USING ERRCODE = '42501';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unauthorized super_admin_rpc operation' USING ERRCODE = '42501';
    END IF;
  ELSIF v_log.actor_kind = 'system_auth_worker' THEN
    IF NOT public._is_trusted_auth_worker_context() THEN
      RAISE EXCEPTION 'Forbidden (CRITICAL-02): untrusted worker context' USING ERRCODE = '42501';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.account_auth_sync_locks lk
      WHERE lk.target_user_id = OLD.id AND lk.lock_owner_token = v_log.worker_claim_token
        AND lk.lock_fencing_epoch = v_log.worker_fencing_epoch AND lk.lease_expires_at >= pg_catalog.clock_timestamp()
    ) INTO v_lock_valid;
    IF NOT v_lock_valid THEN
      RAISE EXCEPTION 'Forbidden (CR-RET-10): missing or expired live auth sync lock' USING ERRCODE = '42501';
    END IF;

    IF v_log.authorized_operation = 'worker_initial_reconcile' THEN
      IF OLD.auth_sync_status IS DISTINCT FROM 'unverified' OR NEW.auth_sync_status IS DISTINCT FROM 'synced'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid worker_initial_reconcile transition' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'worker_ban_confirm' THEN
      IF NEW.is_active IS DISTINCT FROM FALSE OR NEW.effective_account_state IS DISTINCT FROM 'suspended'
         OR OLD.desired_account_state IS DISTINCT FROM 'suspended' OR NEW.desired_account_state IS DISTINCT FROM 'suspended'
         OR NEW.auth_sync_status IS DISTINCT FROM 'synced' OR NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN
        RAISE EXCEPTION 'Invalid worker_ban_confirm transition' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'worker_reactivation_confirm' THEN
      IF OLD.desired_account_state IS DISTINCT FROM 'active' OR NEW.desired_account_state IS DISTINCT FROM 'active'
         OR NEW.is_active IS DISTINCT FROM TRUE OR NEW.effective_account_state IS DISTINCT FROM 'active'
         OR NEW.auth_sync_status IS DISTINCT FROM 'synced' OR NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN
        RAISE EXCEPTION 'Invalid worker_reactivation_confirm transition' USING ERRCODE = '42501';
      END IF;
    ELSIF v_log.authorized_operation = 'account_erasure_freeze' THEN
      IF NEW.is_active IS DISTINCT FROM FALSE OR NEW.desired_account_state IS DISTINCT FROM 'suspended'
         OR NEW.effective_account_state IS DISTINCT FROM 'suspended' OR NEW.auth_sync_status IS DISTINCT FROM 'pending_sync'
         OR NEW.auth_sync_version IS DISTINCT FROM (OLD.auth_sync_version + 1) THEN
        RAISE EXCEPTION 'Invalid account_erasure_freeze transition' USING ERRCODE = '42501';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unauthorized worker operation' USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE public.profile_maintenance_auth_log
  SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
  WHERE id = v_log.id AND consumed = FALSE RETURNING id INTO v_updated_id;
  IF v_updated_id IS NULL THEN
    RAISE EXCEPTION 'Failed to consume profile maintenance token' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_profile_protected_columns() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.guard_profile_protected_columns() OWNER TO netprep_definer_owner;

CREATE TRIGGER trg_01_guard_profile_protected_columns BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_protected_columns();
CREATE TRIGGER trg_02_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. INITIAL SYNC RECONCILER (HIGH-04 + CR-RET-10 LIVE FENCING)
CREATE OR REPLACE FUNCTION public.system_reconcile_initial_profile_sync(
  p_target_user_id UUID,
  p_reconcile_batch_token UUID,
  p_gotrue_is_banned BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_prof          RECORD;
  v_now           TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_epoch         BIGINT;
  v_target_active BOOLEAN;
  v_target_state  TEXT;
  v_allowed       TEXT[] := ARRAY['auth_sync_status', 'auth_sync_version', 'is_active', 'desired_account_state', 'effective_account_state'];
  v_unconsumed    INTEGER := 0;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN
    RAISE EXCEPTION 'Forbidden (HIGH-04): trusted worker context required' USING ERRCODE = '42501';
  END IF;
  IF p_target_user_id IS NULL OR p_reconcile_batch_token IS NULL OR p_gotrue_is_banned IS NULL THEN
    RAISE EXCEPTION 'Invalid reconciliation arguments' USING ERRCODE = 'NP400';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile % not found', p_target_user_id USING ERRCODE = 'NP400'; END IF;
  IF v_prof.auth_sync_status IS DISTINCT FROM 'unverified' THEN
    RAISE EXCEPTION 'Profile % already reconciled (status=%)', p_target_user_id, v_prof.auth_sync_status USING ERRCODE = 'NP409';
  END IF;

  INSERT INTO public.account_auth_sync_locks (target_user_id, lock_owner_token, lock_fencing_epoch, lease_expires_at)
  VALUES (v_prof.id, p_reconcile_batch_token, 1, v_now + interval '60 seconds')
  ON CONFLICT (target_user_id) DO UPDATE
    SET lock_owner_token = EXCLUDED.lock_owner_token,
        lock_fencing_epoch = public.account_auth_sync_locks.lock_fencing_epoch + 1,
        lease_expires_at = EXCLUDED.lease_expires_at,
        updated_at = v_now
  RETURNING lock_fencing_epoch INTO v_epoch;

  v_target_active := (v_prof.is_active = TRUE AND NOT p_gotrue_is_banned);
  v_target_state := CASE WHEN v_target_active THEN 'active' ELSE 'suspended' END;

  INSERT INTO public.profile_maintenance_auth_log (
    target_profile_id, actor_kind, authorized_operation, actor_id,
    worker_claim_token, worker_fencing_epoch, expected_auth_sync_version, allowed_columns
  )
  VALUES (
    v_prof.id, 'system_auth_worker', 'worker_initial_reconcile', NULL,
    p_reconcile_batch_token, v_epoch, v_prof.auth_sync_version, v_allowed
  );

  UPDATE public.profiles
  SET is_active = v_target_active,
      desired_account_state = v_target_state,
      effective_account_state = v_target_state,
      auth_sync_status = 'synced',
      auth_sync_version = v_prof.auth_sync_version + 1
  WHERE id = v_prof.id;

  UPDATE public.account_auth_sync_locks
  SET lock_owner_token = NULL, lease_expires_at = NULL, updated_at = v_now
  WHERE target_user_id = v_prof.id;

  SELECT COUNT(*) INTO v_unconsumed
  FROM public.profile_maintenance_auth_log
  WHERE xact_id = pg_catalog.pg_current_xact_id() AND target_profile_id = v_prof.id AND consumed = FALSE;
  IF v_unconsumed <> 0 THEN
    RAISE EXCEPTION 'Reconciliation audit token consumption mismatch' USING ERRCODE = '42501';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'target_user_id', v_prof.id, 'effective_account_state', v_target_state,
    'auth_sync_status', 'synced', 'auth_sync_version', v_prof.auth_sync_version + 1
  );
END;
$$;
REVOKE ALL ON FUNCTION public.system_reconcile_initial_profile_sync(UUID, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_reconcile_initial_profile_sync(UUID, UUID, BOOLEAN) TO service_role;
ALTER FUNCTION public.system_reconcile_initial_profile_sync(UUID, UUID, BOOLEAN) OWNER TO netprep_definer_owner;
