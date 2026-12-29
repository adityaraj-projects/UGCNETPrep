-- ============================================================================
-- MIGRATION 0023: STAGE 4 PROP-RET-01 POLICY B TARGET (AUDITED PRE-PROFILE
--                 FULL PURGE, AUDIT BRIDGE Sec 6.1A, TIER 0 TRIGGERS & RECEIPTS)
-- Target Branch: feat/stage4-security-hardening (OFFLINE DRAFT — NOT AUTHORIZED FOR EXECUTION)
-- Governance: Policy B implementation conditional on Staging proof (STG-G08 / RET-POLB-01..13)
--             and formal Stage 3 / Production owner authorization.
-- ============================================================================

-- 1. ADD MISSING FKS TO SUPPORTING TABLES & HARDEN ALL USER/ACTOR FKS TO RESTRICT
ALTER TABLE public.account_auth_outbox
  DROP CONSTRAINT IF EXISTS fk_outbox_target_user,
  ADD CONSTRAINT fk_outbox_target_user FOREIGN KEY (target_user_id) REFERENCES public.profiles (id) ON DELETE RESTRICT,
  DROP CONSTRAINT IF EXISTS fk_outbox_created_by,
  ADD CONSTRAINT fk_outbox_created_by FOREIGN KEY (created_by) REFERENCES public.profiles (id) ON DELETE RESTRICT;

ALTER TABLE public.student_rpc_idempotency
  DROP CONSTRAINT IF EXISTS fk_student_idemp_user,
  ADD CONSTRAINT fk_student_idemp_user FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE RESTRICT;

ALTER TABLE public.admin_rpc_idempotency
  DROP CONSTRAINT IF EXISTS fk_admin_idemp_actor,
  ADD CONSTRAINT fk_admin_idemp_actor FOREIGN KEY (actor_id) REFERENCES public.profiles (id) ON DELETE RESTRICT;

-- Convert all non-RESTRICT FKs referencing auth.users or public.profiles (plus indirect child CASCADE/SET NULL paths)
DO $$
DECLARE
  r RECORD;
  v_col_list TEXT;
BEGIN
  FOR r IN
    SELECT c.oid, c.conname, c.conrelid::regclass AS tbl, c.confrelid::regclass AS ref_tbl, c.conkey, c.confkey
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.connamespace
    WHERE c.contype = 'f'
      AND n.nspname = 'public'
      AND c.confdeltype <> 'r'
      AND (
        c.confrelid IN ('auth.users'::regclass, 'public.profiles'::regclass)
        OR c.conrelid IN (
          'public.mock_test_sections'::regclass,
          'public.mock_test_questions'::regclass,
          'public.mock_attempt_section_snapshots'::regclass,
          'public.mock_attempt_question_snapshots'::regclass,
          'public.mock_attempt_grading_snapshots'::regclass,
          'public.practice_session_questions'::regclass,
          'public.practice_session_question_snapshots'::regclass,
          'public.practice_session_answers'::regclass,
          'public.pyq_attempt_question_snapshots'::regclass,
          'public.account_auth_delivery_attempts'::regclass
        )
      )
  LOOP
    SELECT pg_catalog.string_agg(pg_catalog.quote_ident(a.attname), ', ' ORDER BY ord)
    INTO v_col_list
    FROM unnest(r.conkey) WITH ORDINALITY AS k(attnum, ord)
    JOIN pg_catalog.pg_attribute a ON a.attrelid = r.tbl AND a.attnum = k.attnum;

    IF v_col_list IS NOT NULL THEN
      EXECUTE pg_catalog.format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', r.tbl, r.conname);
      EXECUTE pg_catalog.format(
        'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s (%s) ON DELETE RESTRICT',
        r.tbl, r.conname, v_col_list, r.ref_tbl,
        (
          SELECT pg_catalog.string_agg(pg_catalog.quote_ident(pa.attname), ', ' ORDER BY ord)
          FROM unnest(r.confkey) WITH ORDINALITY AS fk(attnum, ord)
          JOIN pg_catalog.pg_attribute pa ON pa.attrelid = r.ref_tbl AND pa.attnum = fk.attnum
        )
      );
    END IF;
  END LOOP;
END;
$$;

-- 2. PII-FREE ERASURE LEDGER TABLES (#67, #68) & COUNTS VALIDATOR
CREATE OR REPLACE FUNCTION public._is_valid_erasure_counts_jsonb(p_counts JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_keys TEXT[] := ARRAY['group_a_rows', 'mock_rows', 'practice_rows', 'pyq_rows', 'progress_rows', 'idempotency_rows', 'profile_deleted'];
  k TEXT;
BEGIN
  IF p_counts IS NULL OR pg_catalog.jsonb_typeof(p_counts) <> 'object' THEN RETURN FALSE; END IF;
  IF (SELECT COUNT(*) FROM pg_catalog.jsonb_object_keys(p_counts)) <> 7 THEN RETURN FALSE; END IF;
  FOREACH k IN ARRAY v_keys LOOP
    IF NOT (p_counts ? k) OR pg_catalog.jsonb_typeof(p_counts -> k) <> 'number' THEN RETURN FALSE; END IF;
    IF (p_counts ->> k) !~ '^[0-9]{1,9}$' THEN RETURN FALSE; END IF;
  END LOOP;
  RETURN TRUE;
END;
$$;

CREATE TABLE IF NOT EXISTS public.account_erasure_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  erasure_request_key UUID NOT NULL UNIQUE,
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),
  initiated_by_kind TEXT NOT NULL CHECK (initiated_by_kind IN ('self_service_student', 'super_admin_erasure')),
  binding_hmac_key_version SMALLINT NOT NULL CHECK (binding_hmac_key_version >= 1),
  request_binding_hmac_sha256 TEXT NOT NULL CHECK (request_binding_hmac_sha256 ~ '^[0-9a-f]{64}$'),
  retention_policy_basis TEXT NOT NULL DEFAULT 'PROP-RET-01_POLICY_B' CHECK (retention_policy_basis = 'PROP-RET-01_POLICY_B'),
  pending_auth_user_id UUID NULL,
  receipt_secret_key_version SMALLINT NOT NULL CHECK (receipt_secret_key_version >= 1),
  erasure_receipt_sha256 TEXT NOT NULL CHECK (erasure_receipt_sha256 ~ '^[0-9a-f]{64}$'),
  caller_proof_sha256 TEXT NULL CHECK (caller_proof_sha256 IS NULL OR caller_proof_sha256 ~ '^[0-9a-f]{64}$'),
  receipt_delivery_state TEXT NOT NULL DEFAULT 'not_ready' CHECK (
    receipt_delivery_state IN ('not_ready', 'ready_unclaimed', 'claim_in_progress', 'delivered', 'recovery_expired')
  ),
  receipt_claim_token UUID NULL,
  receipt_claim_expires_at TIMESTAMPTZ NULL,
  receipt_claim_attempts INTEGER NOT NULL DEFAULT 0 CHECK (receipt_claim_attempts >= 0),
  receipt_recovery_expires_at TIMESTAMPTZ NULL,
  receipt_delivered_at TIMESTAMPTZ NULL,
  erasure_state TEXT NOT NULL DEFAULT 'freezing_initiated' CHECK (
    erasure_state IN (
      'freezing_initiated', 'phase1_auth_banned', 'phase1_confirmed_ready_for_purge',
      'phase2_db_purge_in_progress', 'pending_auth_delete', 'failed_auth_retryable', 'auth_deleted'
    )
  ),
  phase1_ban_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  phase1_signout_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  worker_claim_token UUID NULL,
  lease_expires_at TIMESTAMPTZ NULL,
  auth_delete_attempts INTEGER NOT NULL DEFAULT 0 CHECK (auth_delete_attempts >= 0),
  last_auth_error_code TEXT NULL CHECK (
    last_auth_error_code IS NULL OR last_auth_error_code IN (
      'GOTRUE_TIMEOUT', 'GOTRUE_5XX', 'GOTRUE_RATE_LIMIT',
      'GOTRUE_NETWORK_ERR', 'GOTRUE_CONFLICT_RETRY', 'GOTRUE_4XX_UNEXPECTED'
    )
  ),
  purged_counts_jsonb JSONB NOT NULL DEFAULT '{
    "group_a_rows": 0, "mock_rows": 0, "practice_rows": 0,
    "pyq_rows": 0, "progress_rows": 0, "idempotency_rows": 0, "profile_deleted": 0
  }'::jsonb CHECK (public._is_valid_erasure_counts_jsonb(purged_counts_jsonb)),
  initiated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  db_purged_at TIMESTAMPTZ NULL,
  auth_deleted_at TIMESTAMPTZ NULL,
  CONSTRAINT chk_erasure_phase1_flags CHECK (
    (erasure_state IN ('freezing_initiated', 'phase1_auth_banned'))
    OR (phase1_ban_confirmed = TRUE AND phase1_signout_confirmed = TRUE)
  ),
  CONSTRAINT chk_erasure_phase2_ts CHECK (
    (erasure_state IN ('freezing_initiated', 'phase1_auth_banned', 'phase1_confirmed_ready_for_purge', 'phase2_db_purge_in_progress') AND db_purged_at IS NULL)
    OR (erasure_state IN ('pending_auth_delete', 'failed_auth_retryable', 'auth_deleted') AND db_purged_at IS NOT NULL)
  ),
  CONSTRAINT chk_erasure_log_ephemeral_uid CHECK (
    (erasure_state <> 'auth_deleted' AND pending_auth_user_id IS NOT NULL AND auth_deleted_at IS NULL)
    OR (erasure_state = 'auth_deleted' AND pending_auth_user_id IS NULL AND worker_claim_token IS NULL AND lease_expires_at IS NULL AND auth_deleted_at IS NOT NULL)
  ),
  CONSTRAINT chk_receipt_delivery_invariants CHECK (
    (erasure_state <> 'auth_deleted' AND receipt_delivery_state = 'not_ready' AND receipt_claim_token IS NULL AND receipt_delivered_at IS NULL)
    OR (erasure_state = 'auth_deleted' AND receipt_delivery_state = 'ready_unclaimed' AND receipt_claim_token IS NULL AND caller_proof_sha256 IS NOT NULL AND receipt_delivered_at IS NULL)
    OR (erasure_state = 'auth_deleted' AND receipt_delivery_state = 'claim_in_progress' AND receipt_claim_token IS NOT NULL AND receipt_claim_expires_at IS NOT NULL AND caller_proof_sha256 IS NOT NULL)
    OR (erasure_state = 'auth_deleted' AND receipt_delivery_state = 'delivered' AND caller_proof_sha256 IS NULL AND receipt_claim_token IS NULL AND receipt_delivered_at IS NOT NULL)
    OR (erasure_state = 'auth_deleted' AND receipt_delivery_state = 'recovery_expired' AND caller_proof_sha256 IS NULL AND receipt_claim_token IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_erasure_per_user
  ON public.account_erasure_audit_log (pending_auth_user_id)
  WHERE erasure_state <> 'auth_deleted';

ALTER TABLE public.account_erasure_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_erasure_audit_log FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_account_erasure_audit_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'account_erasure_audit_log strictly non-deletable' USING ERRCODE = '42501'; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.erasure_request_key IS DISTINCT FROM OLD.erasure_request_key
     OR NEW.initiated_by_kind IS DISTINCT FROM OLD.initiated_by_kind
     OR NEW.binding_hmac_key_version IS DISTINCT FROM OLD.binding_hmac_key_version
     OR NEW.request_binding_hmac_sha256 IS DISTINCT FROM OLD.request_binding_hmac_sha256
     OR NEW.receipt_secret_key_version IS DISTINCT FROM OLD.receipt_secret_key_version
     OR NEW.erasure_receipt_sha256 IS DISTINCT FROM OLD.erasure_receipt_sha256
     OR NEW.initiated_at IS DISTINCT FROM OLD.initiated_at THEN
    RAISE EXCEPTION 'Immutable erasure binding/receipt fields cannot change' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.guard_account_erasure_audit_immutability() OWNER TO netprep_definer_owner;
CREATE TRIGGER trg_guard_account_erasure_audit_immutability
  BEFORE UPDATE OR DELETE ON public.account_erasure_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.guard_account_erasure_audit_immutability();

CREATE TABLE IF NOT EXISTS public.account_erasure_audit_targets (
  audit_log_id UUID NOT NULL REFERENCES public.account_erasure_audit_log (id) ON DELETE RESTRICT,
  target_kind TEXT NOT NULL CHECK (
    target_kind IN (
      'account_auth_sync_lock', 'account_auth_outbox', 'account_auth_delivery_attempt',
      'profile_maintenance_auth_log', 'tier0_profile_delete',
      'tier0_child_delete:user_preferences', 'tier0_child_delete:student_topic_progress',
      'tier0_child_delete:student_paper_progress', 'tier0_child_delete:study_sessions',
      'tier0_child_delete:student_weak_topics', 'tier0_child_delete:revision_schedules',
      'tier0_child_delete:study_targets', 'tier0_child_delete:user_notifications',
      'tier0_child_delete:student_subtopic_progress', 'tier0_child_delete:material_reading_progress',
      'tier0_child_delete:material_bookmarks', 'tier0_child_delete:video_learning_progress',
      'tier0_child_delete:pyq_bookmarks', 'tier0_child_delete:question_bookmarks',
      'tier0_child_delete:student_practice_preferences'
    )
  ),
  target_row_id TEXT NOT NULL CHECK (target_row_id ~ '^[0-9a-f-]{36}$'),
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ NULL,
  PRIMARY KEY (audit_log_id, target_kind, target_row_id),
  CONSTRAINT chk_erasure_target_consumed CHECK (
    (consumed = FALSE AND consumed_at IS NULL) OR (consumed = TRUE AND consumed_at IS NOT NULL)
  )
);
ALTER TABLE public.account_erasure_audit_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_erasure_audit_targets FROM PUBLIC, anon, authenticated;

-- 3. STAGE 4 AUDIT SCHEMA BRIDGE (CR-RET-04A DUAL-PAYLOAD EXCLUSION & CLOSED VOCABULARIES — ZERO NOT VALID)
ALTER TABLE public.admin_activity_logs ADD COLUMN IF NOT EXISTS details JSONB NULL;

CREATE OR REPLACE FUNCTION public.trg_admin_activity_logs_compat_and_validate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_raw              JSONB;
  v_mapped_summary   TEXT;
  v_mapped_code      TEXT;
  v_clean_meta       JSONB := '{}'::jsonb;
  v_k                TEXT;
  v_v                JSONB;
  v_resolved_role    public.app_role;
  v_allowed_entities TEXT[] := ARRAY[
    'exam_cycle','exam_information','exam_notifications','eligibility_criteria','official_sources',
    'exam_subjects','papers','syllabus_units','syllabus_topics','syllabus_subtopics','exam_patterns',
    'study_materials','youtube_resources','material_categories','question_banks','questions',
    'previous_year_questions','question_import_jobs','mock_tests','notifications','profile','user_role'
  ];
  v_allowed_keys TEXT[] := ARRAY[
    'question_type','status','old_status','new_status','source_type','verification_status','target_role',
    'action_code','batch_id','paper_id','subject_id','erasure_log_id','total_original_rows',
    'server_submitted_rows','server_imported_count','server_failed_count','server_duplicate_count',
    'client_precheck_duplicate_rows','client_precheck_invalid_rows','imported_count','duplicate_count',
    'failed_count','redacted_policy_b'
  ];
BEGIN
  IF NEW.entity_type IS NULL OR NOT (NEW.entity_type = ANY(v_allowed_entities)) THEN
    RAISE EXCEPTION 'NP400_AUDIT_ENTITY_FORBIDDEN: entity_type=%', NEW.entity_type USING ERRCODE = '22023';
  END IF;

  -- Deterministic actor_role resolution when omitted by Companion Rev 13 inserts
  IF NEW.actor_role IS NULL THEN
    IF NEW.actor_id IS NULL THEN
      RAISE EXCEPTION 'Forbidden: actor_id required to resolve actor_role' USING ERRCODE = '42501';
    END IF;
    SELECT ur.role INTO v_resolved_role FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = NEW.actor_id AND p.is_active = TRUE AND ur.role IN ('super_admin'::public.app_role, 'admin'::public.app_role)
    ORDER BY CASE WHEN ur.role = 'super_admin' THEN 1 ELSE 2 END LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: active admin actor required' USING ERRCODE = '42501'; END IF;
    NEW.actor_role := v_resolved_role;
  END IF;

  -- Deterministic finite action -> (summary, action_code) mapping
  CASE NEW.action
    WHEN 'create_question_bundle', 'create_record' THEN v_mapped_summary := 'CONTENT_CREATED'; v_mapped_code := 'CREATE_RECORD';
    WHEN 'update_question_bundle', 'update_record' THEN v_mapped_summary := 'CONTENT_UPDATED'; v_mapped_code := 'UPDATE_RECORD';
    WHEN 'set_question_status' THEN v_mapped_summary := 'CONTENT_STATUS_CHANGED'; v_mapped_code := 'SET_QUESTION_STATUS';
    WHEN 'archive_question', 'archive_record' THEN v_mapped_summary := 'CONTENT_ARCHIVED'; v_mapped_code := 'ARCHIVE_RECORD';
    WHEN 'bulk_import_bank_questions' THEN v_mapped_summary := 'BULK_IMPORT_COMPLETED'; v_mapped_code := 'BULK_IMPORT_BANK';
    WHEN 'bulk_import_pyq_questions' THEN v_mapped_summary := 'BULK_IMPORT_COMPLETED'; v_mapped_code := 'BULK_IMPORT_PYQ';
    WHEN 'publish_record' THEN v_mapped_summary := 'CONTENT_STATUS_CHANGED'; v_mapped_code := 'PUBLISH_RECORD';
    WHEN 'publish_notification' THEN v_mapped_summary := 'NOTIFICATION_PUBLISHED'; v_mapped_code := 'PUBLISH_RECORD';
    WHEN 'clone_mock' THEN v_mapped_summary := 'CONTENT_CREATED'; v_mapped_code := 'CLONE_MOCK';
    WHEN 'suspend_user' THEN v_mapped_summary := 'PROFILE_SUSPENDED'; v_mapped_code := 'SUSPEND_USER';
    WHEN 'reactivate_user' THEN v_mapped_summary := 'PROFILE_REACTIVATION_REQUESTED'; v_mapped_code := 'REACTIVATE_USER';
    WHEN 'assign_role' THEN v_mapped_summary := 'ROLE_ASSIGNED'; v_mapped_code := 'ASSIGN_ROLE';
    WHEN 'policy_b_redact' THEN v_mapped_summary := 'POLICY_B_ERASURE_REDACTED'; v_mapped_code := 'POLICY_B_REDACT';
    WHEN 'legacy_action_normalized' THEN v_mapped_summary := 'LEGACY_ACTION_NORMALIZED'; v_mapped_code := 'LEGACY_NORMALIZED';
    ELSE
      RAISE EXCEPTION 'NP400_AUDIT_ACTION_FORBIDDEN: unmapped action=%', NEW.action USING ERRCODE = '22023';
  END CASE;

  IF NULLIF(btrim(COALESCE(NEW.summary, '')), '') IS NULL THEN
    NEW.summary := v_mapped_summary;
  ELSIF NEW.summary IS DISTINCT FROM v_mapped_summary THEN
    RAISE EXCEPTION 'NP400_AUDIT_ACTION_FORBIDDEN: summary=% mismatches action=%', NEW.summary, NEW.action USING ERRCODE = '22023';
  END IF;

  -- CR-RET-04A Strict Dual-Payload Mutual Exclusion
  IF NEW.metadata IS NULL THEN
    RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: metadata cannot be NULL' USING ERRCODE = '22023';
  END IF;
  IF NEW.details IS NOT NULL AND NEW.metadata <> '{}'::jsonb THEN
    RAISE EXCEPTION 'NP400_AUDIT_DUAL_METADATA_CONFLICT: supply either details or non-empty metadata, never both simultaneously'
      USING ERRCODE = '22023';
  END IF;

  v_raw := CASE WHEN NEW.details IS NOT NULL THEN NEW.details ELSE NEW.metadata END;
  IF pg_catalog.jsonb_typeof(v_raw) <> 'object' THEN
    RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: metadata payload must be JSON object' USING ERRCODE = '22023';
  END IF;

  IF (v_raw ? 'action_code') AND (v_raw ->> 'action_code') IS DISTINCT FROM v_mapped_code THEN
    RAISE EXCEPTION 'NP400_AUDIT_ACTION_CODE_MISMATCH' USING ERRCODE = '22023';
  END IF;

  FOR v_k, v_v IN SELECT key, value FROM pg_catalog.jsonb_each(v_raw) LOOP
    IF NOT (v_k = ANY(v_allowed_keys)) THEN
      RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: unsupported metadata key %', v_k USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.jsonb_typeof(v_v) IN ('object', 'array') THEN
      RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: nested metadata disallowed at %', v_k USING ERRCODE = '22023';
    END IF;

    IF v_k IN ('batch_id', 'paper_id', 'subject_id', 'erasure_log_id') THEN
      IF (v_v #>> '{}') !~ '^[0-9a-f-]{36}$' THEN RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: invalid UUID %', v_k USING ERRCODE = '22023'; END IF;
    ELSIF v_k IN ('total_original_rows','server_submitted_rows','server_imported_count','server_failed_count','server_duplicate_count','client_precheck_duplicate_rows','client_precheck_invalid_rows','imported_count','duplicate_count','failed_count') THEN
      IF pg_catalog.jsonb_typeof(v_v) <> 'number' OR (v_v #>> '{}') !~ '^[0-9]{1,9}$' THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: non-integer count %', v_k USING ERRCODE = '22023';
      END IF;
    ELSIF v_k = 'redacted_policy_b' THEN
      IF v_v IS DISTINCT FROM 'true'::jsonb OR NEW.summary <> 'POLICY_B_ERASURE_REDACTED' THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: invalid redacted_policy_b flag' USING ERRCODE = '22023';
      END IF;
    ELSIF v_k IN ('status','old_status','new_status') THEN
      IF NOT ((v_v #>> '{}') IN ('draft','review','published','archived','completed','partial','failed')) THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: closed status enum mismatch %', v_k USING ERRCODE = '22023';
      END IF;
    ELSIF v_k = 'source_type' THEN
      IF NOT ((v_v #>> '{}') IN ('bank','pyq','verified_practice','admin_created','curated_learning','ai_generated_draft','official_pyq')) THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: closed source_type mismatch' USING ERRCODE = '22023';
      END IF;
    ELSIF v_k = 'target_role' THEN
      IF NOT ((v_v #>> '{}') IN ('student','admin','super_admin')) THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: closed target_role mismatch' USING ERRCODE = '22023';
      END IF;
    ELSIF v_k = 'verification_status' THEN
      IF NOT ((v_v #>> '{}') IN ('verified_official','pending_official_notification','under_review','archived','educational_guidance')) THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: closed verification_status mismatch' USING ERRCODE = '22023';
      END IF;
    ELSIF v_k = 'question_type' THEN
      IF NOT ((v_v #>> '{}') IN ('single_correct','multiple_correct','assertion_reason','match_following','statement_based','comprehension','data_interpretation','sequence_ordering','numerical')) THEN
        RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: closed question_type mismatch' USING ERRCODE = '22023';
      END IF;
    END IF;
    v_clean_meta := pg_catalog.jsonb_set(v_clean_meta, ARRAY[v_k], v_v, true);
  END LOOP;

  v_clean_meta := pg_catalog.jsonb_set(v_clean_meta, ARRAY['action_code'], pg_catalog.to_jsonb(v_mapped_code), true);
  NEW.metadata := v_clean_meta;
  NEW.details := NULL;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.trg_admin_activity_logs_compat_and_validate() OWNER TO netprep_definer_owner;

-- Fail-stop legacy migration backfill across retained audit tables (NOT VALID strictly prohibited)
DO $$
DECLARE v_bad INTEGER := 0;
BEGIN
  UPDATE public.admin_activity_logs
  SET summary = 'LEGACY_ACTION_NORMALIZED',
      action = 'legacy_action_normalized',
      metadata = pg_catalog.jsonb_build_object('action_code', 'LEGACY_NORMALIZED'),
      details = NULL
  WHERE summary NOT IN (
    'CONTENT_CREATED','CONTENT_UPDATED','CONTENT_STATUS_CHANGED','CONTENT_ARCHIVED',
    'BULK_IMPORT_COMPLETED','NOTIFICATION_PUBLISHED','PROFILE_SUSPENDED',
    'PROFILE_REACTIVATION_REQUESTED','ROLE_ASSIGNED','POLICY_B_ERASURE_REDACTED','LEGACY_ACTION_NORMALIZED'
  );

  SELECT COUNT(*) INTO v_bad FROM public.admin_activity_logs
  WHERE entity_type NOT IN (
    'exam_cycle','exam_information','exam_notifications','eligibility_criteria','official_sources',
    'exam_subjects','papers','syllabus_units','syllabus_topics','syllabus_subtopics','exam_patterns',
    'study_materials','youtube_resources','material_categories','question_banks','questions',
    'previous_year_questions','question_import_jobs','mock_tests','notifications','profile','user_role'
  );
  IF v_bad <> 0 THEN
    RAISE EXCEPTION 'MIGRATION_ABORT_UNMAPPABLE_AUDIT_ROWS: % unmappable entity_type rows in admin_activity_logs', v_bad USING ERRCODE = '23514';
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_admin_activity_logs_compat ON public.admin_activity_logs;
CREATE TRIGGER trg_00_admin_activity_logs_compat
  BEFORE INSERT OR UPDATE ON public.admin_activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_admin_activity_logs_compat_and_validate();

ALTER TABLE public.admin_activity_logs DROP CONSTRAINT IF EXISTS chk_admin_activity_summary_closed;
ALTER TABLE public.admin_activity_logs
  ADD CONSTRAINT chk_admin_activity_summary_closed CHECK (
    summary IN (
      'CONTENT_CREATED','CONTENT_UPDATED','CONTENT_STATUS_CHANGED','CONTENT_ARCHIVED',
      'BULK_IMPORT_COMPLETED','NOTIFICATION_PUBLISHED','PROFILE_SUSPENDED',
      'PROFILE_REACTIVATION_REQUESTED','ROLE_ASSIGNED','POLICY_B_ERASURE_REDACTED','LEGACY_ACTION_NORMALIZED'
    )
  );

UPDATE public.content_approval_logs SET notes = 'LEGACY_APPROVAL_NOTE_REDACTED'
WHERE notes IS NOT NULL AND notes NOT IN (
  'INITIAL_PUBLISH_APPROVED','SYLLABUS_VERIFIED','ANSWER_KEY_VERIFIED','NEEDS_FACT_CHECK',
  'DUPLICATE_CONTENT_REJECTED','FORMATTING_FIX_REQUIRED','ARCHIVED_OUTDATED_SYLLABUS',
  'POLICY_ALIGNMENT_UPDATE','LEGACY_APPROVAL_NOTE_REDACTED'
);
ALTER TABLE public.content_approval_logs DROP CONSTRAINT IF EXISTS chk_content_approval_notes_closed;
ALTER TABLE public.content_approval_logs
  ADD CONSTRAINT chk_content_approval_notes_closed CHECK (
    notes IS NULL OR notes IN (
      'INITIAL_PUBLISH_APPROVED','SYLLABUS_VERIFIED','ANSWER_KEY_VERIFIED','NEEDS_FACT_CHECK',
      'DUPLICATE_CONTENT_REJECTED','FORMATTING_FIX_REQUIRED','ARCHIVED_OUTDATED_SYLLABUS',
      'POLICY_ALIGNMENT_UPDATE','LEGACY_APPROVAL_NOTE_REDACTED'
    )
  );

UPDATE public.question_import_errors
SET row_summary = 'IMPORT_ROW_' || GREATEST(row_number, 0)
WHERE row_summary IS NOT NULL AND row_summary !~ '^IMPORT_ROW_[0-9]{1,7}$';

ALTER TABLE public.historical_maintenance_audit_log DROP CONSTRAINT IF EXISTS chk_hist_maint_reason_closed;
ALTER TABLE public.historical_maintenance_audit_log
  ADD CONSTRAINT chk_hist_maint_reason_closed CHECK (
    reason IN ('PROP-RET-01_ACCOUNT_ERASURE', 'LEGACY_RETENTION_PURGE', 'CORRUPT_ATTEMPT_CLEANUP')
    AND retention_policy_basis IN ('PROP-RET-01_POLICY_B', 'STAGE2_RETENTION_BASELINE')
  );

-- 4. OPERATION-SCOPED TIER 0 TRIGGER (trg_00_require_active_unlocked_profile — Branches A-F)
CREATE OR REPLACE FUNCTION public.trg_00_require_active_unlocked_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid           UUID := auth.uid();
  v_jwt_role      TEXT := COALESCE(pg_catalog.current_setting('request.jwt.claim.role', true), '');
  v_row_pk        TEXT;
  v_row_uid       UUID;
  v_kind          TEXT;
  v_changed_cols  TEXT[] := ARRAY[]::TEXT[];
  v_log           RECORD;
  v_lock_valid    BOOLEAN := FALSE;
  v_outbox_valid  BOOLEAN := FALSE;
  v_freeze_valid  BOOLEAN := FALSE;
  v_signup_id     UUID;
  v_consumed_row  TEXT;
  v_emerg_id      UUID;
  v_ok            BOOLEAN := FALSE;
BEGIN
  IF v_jwt_role = 'anon' THEN
    RAISE EXCEPTION 'Forbidden: anonymous DML denied on %', TG_TABLE_NAME USING ERRCODE = '42501';
  END IF;

  IF TG_TABLE_NAME IN ('user_preferences', 'student_practice_preferences') THEN
    v_row_pk  := CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id::text ELSE NEW.user_id::text END;
    v_row_uid := CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END;
    v_kind    := 'tier0_child_delete:' || TG_TABLE_NAME;
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    v_row_pk  := CASE WHEN TG_OP = 'DELETE' THEN OLD.id::text ELSE NEW.id::text END;
    v_row_uid := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
    v_kind    := 'tier0_profile_delete';
  ELSE
    v_row_pk  := CASE WHEN TG_OP = 'DELETE' THEN OLD.id::text ELSE NEW.id::text END;
    v_row_uid := CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END;
    v_kind    := 'tier0_child_delete:' || TG_TABLE_NAME;
  END IF;

  IF TG_TABLE_NAME = 'profiles' AND TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN v_changed_cols := array_append(v_changed_cols, 'id'); END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN v_changed_cols := array_append(v_changed_cols, 'email'); END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN v_changed_cols := array_append(v_changed_cols, 'created_at'); END IF;
    IF NEW.full_name IS DISTINCT FROM OLD.full_name THEN v_changed_cols := array_append(v_changed_cols, 'full_name'); END IF;
    IF NEW.avatar_url IS DISTINCT FROM OLD.avatar_url THEN v_changed_cols := array_append(v_changed_cols, 'avatar_url'); END IF;
    IF NEW.target_cycle IS DISTINCT FROM OLD.target_cycle THEN v_changed_cols := array_append(v_changed_cols, 'target_cycle'); END IF;
    IF NEW.paper2_subject_name IS DISTINCT FROM OLD.paper2_subject_name THEN v_changed_cols := array_append(v_changed_cols, 'paper2_subject_name'); END IF;
    IF NEW.paper2_subject_id IS DISTINCT FROM OLD.paper2_subject_id THEN v_changed_cols := array_append(v_changed_cols, 'paper2_subject_id'); END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN v_changed_cols := array_append(v_changed_cols, 'is_active'); END IF;
    IF NEW.desired_account_state IS DISTINCT FROM OLD.desired_account_state THEN v_changed_cols := array_append(v_changed_cols, 'desired_account_state'); END IF;
    IF NEW.effective_account_state IS DISTINCT FROM OLD.effective_account_state THEN v_changed_cols := array_append(v_changed_cols, 'effective_account_state'); END IF;
    IF NEW.auth_sync_status IS DISTINCT FROM OLD.auth_sync_status THEN v_changed_cols := array_append(v_changed_cols, 'auth_sync_status'); END IF;
    IF NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version THEN v_changed_cols := array_append(v_changed_cols, 'auth_sync_version'); END IF;
  END IF;

  -- Branch A: Authenticated End-User JWT Session
  IF v_jwt_role = 'authenticated' OR v_uid IS NOT NULL THEN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden: uid required' USING ERRCODE = '42501'; END IF;

    IF TG_TABLE_NAME = 'profiles' AND TG_OP = 'UPDATE' AND OLD.id IS DISTINCT FROM v_uid AND public.is_super_admin() THEN
      SELECT l.* INTO v_log FROM public.profile_maintenance_auth_log l
      WHERE l.xact_id = pg_catalog.pg_current_xact_id() AND l.target_profile_id = OLD.id
        AND l.expected_auth_sync_version = OLD.auth_sync_version AND l.actor_kind = 'super_admin_rpc'
        AND l.actor_id = v_uid AND l.authorized_operation IN ('suspend_account', 'reactivation_request')
        AND l.consumed = FALSE
      ORDER BY l.created_at ASC, l.id ASC LIMIT 1 FOR UPDATE;
      IF FOUND AND cardinality(v_changed_cols) >= 1 AND (v_changed_cols <@ v_log.allowed_columns) THEN
        RETURN NEW;
      END IF;
      RAISE EXCEPTION 'Forbidden: invalid super_admin profile maintenance authorization' USING ERRCODE = '42501';
    END IF;

    IF TG_TABLE_NAME = 'profiles' AND TG_OP IN ('INSERT', 'DELETE') THEN
      RAISE EXCEPTION 'Forbidden: client INSERT/DELETE on profiles prohibited' USING ERRCODE = '42501';
    END IF;
    IF v_row_uid IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Forbidden: cross-user DML denied on %', TG_TABLE_NAME USING ERRCODE = '42501';
    END IF;
    IF TG_TABLE_NAME <> 'profiles' AND TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN
      RAISE EXCEPTION 'Forbidden: user_id immutable on %', TG_TABLE_NAME USING ERRCODE = '42501';
    END IF;

    SELECT TRUE INTO v_ok FROM public.profiles p
    WHERE p.id = v_uid AND p.is_active = TRUE AND p.effective_account_state = 'active'
    FOR KEY SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden: account suspended or frozen' USING ERRCODE = '42501'; END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  -- Branch C: XID-Bound Signup Provisioning (tokens minted strictly by handle_new_user ON auth.users.on_auth_user_created)
  IF TG_TABLE_NAME IN ('profiles', 'user_preferences') AND TG_OP = 'INSERT' THEN
    UPDATE public.signup_provisioning_auth_log s
    SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
    WHERE s.xact_id = pg_catalog.pg_current_xact_id()
      AND s.target_user_id = v_row_uid
      AND s.target_table = 'public.' || TG_TABLE_NAME
      AND s.consumed = FALSE
    RETURNING s.id INTO v_signup_id;

    IF v_signup_id IS NOT NULL AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v_row_uid) THEN
      IF TG_TABLE_NAME = 'profiles' AND NOT (
        NEW.is_active = TRUE AND NEW.desired_account_state = 'active'
        AND NEW.effective_account_state = 'active' AND NEW.auth_sync_status = 'synced' AND NEW.auth_sync_version = 1
      ) THEN
        RAISE EXCEPTION 'Forbidden: signup profile state mismatch' USING ERRCODE = '42501';
      END IF;
      RETURN NEW;
    END IF;
  END IF;

  -- Branch D: Trusted Worker Profile Maintenance & Phase 1 Freeze
  IF TG_TABLE_NAME = 'profiles' AND TG_OP = 'UPDATE' AND public._is_trusted_auth_worker_context() THEN
    SELECT l.* INTO v_log FROM public.profile_maintenance_auth_log l
    WHERE l.xact_id = pg_catalog.pg_current_xact_id() AND l.target_profile_id = OLD.id
      AND l.expected_auth_sync_version = OLD.auth_sync_version AND l.actor_kind = 'system_auth_worker'
      AND l.consumed = FALSE
    ORDER BY l.created_at ASC, l.id ASC LIMIT 1 FOR UPDATE;

    IF FOUND AND cardinality(v_changed_cols) >= 1 AND (v_changed_cols <@ v_log.allowed_columns) THEN
      SELECT EXISTS (
        SELECT 1 FROM public.account_auth_sync_locks lk
        WHERE lk.target_user_id = OLD.id AND lk.lock_owner_token = v_log.worker_claim_token
          AND lk.lock_fencing_epoch = v_log.worker_fencing_epoch AND lk.lease_expires_at >= pg_catalog.clock_timestamp()
      ) INTO v_lock_valid;

      IF NOT v_lock_valid THEN
        RAISE EXCEPTION 'Forbidden: invalid or expired live lock' USING ERRCODE = '42501';
      END IF;

      IF v_log.authorized_operation IN ('worker_ban_confirm', 'worker_reactivation_confirm') THEN
        SELECT EXISTS (
          SELECT 1 FROM public.account_auth_outbox ob
          WHERE ob.id = v_log.outbox_id AND ob.target_user_id = OLD.id
            AND ob.auth_sync_version = OLD.auth_sync_version AND ob.status = 'processing'
            AND ob.action = CASE WHEN v_log.authorized_operation = 'worker_ban_confirm' THEN 'ban' ELSE 'unban' END
        ) INTO v_outbox_valid;
        IF v_outbox_valid THEN RETURN NEW; END IF;

      ELSIF v_log.authorized_operation = 'worker_initial_reconcile' THEN
        IF OLD.auth_sync_status = 'unverified' AND NEW.auth_sync_status = 'synced'
           AND NEW.auth_sync_version = OLD.auth_sync_version + 1 THEN
          RETURN NEW;
        END IF;

      ELSIF v_log.authorized_operation = 'account_erasure_freeze' THEN
        SELECT EXISTS (
          SELECT 1 FROM public.account_erasure_audit_log a
          WHERE a.xact_id = pg_catalog.pg_current_xact_id() AND a.erasure_state = 'freezing_initiated'
            AND a.pending_auth_user_id = OLD.id AND a.worker_claim_token = v_log.worker_claim_token
            AND a.lease_expires_at >= pg_catalog.clock_timestamp()
        ) INTO v_freeze_valid;
        IF v_freeze_valid
           AND (v_changed_cols <@ ARRAY['is_active', 'desired_account_state', 'effective_account_state', 'auth_sync_status', 'auth_sync_version'])
           AND NEW.is_active = FALSE AND NEW.desired_account_state = 'suspended'
           AND NEW.effective_account_state = 'suspended' AND NEW.auth_sync_status = 'pending_sync'
           AND NEW.auth_sync_version = OLD.auth_sync_version + 1 THEN
          RETURN NEW;
        END IF;
      END IF;
    END IF;
  END IF;

  -- Branch E: Policy B Phase 2 Audited Child/Profile DELETE ONLY
  IF TG_OP = 'DELETE' AND public._is_trusted_auth_worker_context() THEN
    UPDATE public.account_erasure_audit_targets t
    SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
    FROM public.account_erasure_audit_log a
    WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
      AND a.erasure_state = 'phase2_db_purge_in_progress' AND a.pending_auth_user_id = v_row_uid
      AND t.target_kind = v_kind AND t.target_row_id = v_row_pk AND t.consumed = FALSE
    RETURNING t.target_row_id INTO v_consumed_row;
    IF v_consumed_row IS NOT NULL THEN RETURN OLD; END IF;
  END IF;

  -- Branch F: Strictly Ticket- & XID-Bound Emergency Maintenance (no blanket postgres bypass)
  UPDATE public.emergency_maintenance_auth_log e
  SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
  WHERE e.xact_id = pg_catalog.pg_current_xact_id() AND e.target_table = 'public.' || TG_TABLE_NAME
    AND e.target_op = TG_OP AND e.target_pk_id::text = v_row_pk
    AND e.expires_at >= pg_catalog.clock_timestamp() AND e.consumed = FALSE
  RETURNING e.id INTO v_emerg_id;
  IF v_emerg_id IS NOT NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized % on public.% (operation-scoped check failed)', TG_OP, TG_TABLE_NAME USING ERRCODE = '42501';
END;
$$;
ALTER FUNCTION public.trg_00_require_active_unlocked_profile() OWNER TO netprep_definer_owner;

-- Attach trg_00 across profiles + user_preferences + 13 Group C student tables (trg_00 < trg_01 < trg_02)
DO $$
DECLARE
  v_t TEXT;
  v_tbls TEXT[] := ARRAY[
    'profiles', 'user_preferences', 'student_topic_progress', 'student_paper_progress',
    'study_sessions', 'student_weak_topics', 'revision_schedules', 'study_targets',
    'user_notifications', 'student_subtopic_progress', 'material_reading_progress',
    'material_bookmarks', 'video_learning_progress', 'pyq_bookmarks',
    'question_bookmarks', 'student_practice_preferences'
  ];
BEGIN
  FOREACH v_t IN ARRAY v_tbls LOOP
    EXECUTE pg_catalog.format('DROP TRIGGER IF EXISTS trg_00_require_active_unlocked_profile ON public.%I', v_t);
    EXECUTE pg_catalog.format(
      'CREATE TRIGGER trg_00_require_active_unlocked_profile BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_00_require_active_unlocked_profile()',
      v_t
    );
  END LOOP;
END;
$$;

-- 5. UPGRADE AUTH SYNC TRIGGERS WITH AUDITED POLICY B PHASE 2 RETENTION RELEASE
CREATE OR REPLACE FUNCTION public.guard_account_auth_sync_locks()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_consumed UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF public._is_trusted_auth_worker_context() THEN
      UPDATE public.account_erasure_audit_targets t
      SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
      FROM public.account_erasure_audit_log a
      WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
        AND a.erasure_state = 'phase2_db_purge_in_progress' AND a.pending_auth_user_id = OLD.target_user_id
        AND t.target_kind = 'account_auth_sync_lock' AND t.target_row_id = OLD.target_user_id::text AND t.consumed = FALSE
      RETURNING t.audit_log_id INTO v_consumed;
      IF v_consumed IS NOT NULL THEN RETURN OLD; END IF;
    END IF;
    RAISE EXCEPTION 'R2-HIGH-08: account_auth_sync_locks non-deletable outside audited Policy B Phase 2' USING ERRCODE = '42501';
  END IF;
  IF NEW.target_user_id IS DISTINCT FROM OLD.target_user_id THEN RAISE EXCEPTION 'target_user_id immutable' USING ERRCODE = '42501'; END IF;
  IF NEW.lock_fencing_epoch < OLD.lock_fencing_epoch THEN RAISE EXCEPTION 'Epoch regression forbidden' USING ERRCODE = '42501'; END IF;
  IF NEW.lock_owner_token IS NOT NULL AND NEW.lock_owner_token IS DISTINCT FROM OLD.lock_owner_token
     AND NEW.lock_fencing_epoch <= OLD.lock_fencing_epoch THEN
    RAISE EXCEPTION 'New lock_owner_token MUST increment lock_fencing_epoch' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := pg_catalog.clock_timestamp();
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.guard_account_auth_sync_locks() OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.guard_outbox_original_event_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_consumed UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'processing' THEN RAISE EXCEPTION 'Cannot purge processing outbox event' USING ERRCODE = '42501'; END IF;
    IF public._is_trusted_auth_worker_context() THEN
      UPDATE public.account_erasure_audit_targets t
      SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
      FROM public.account_erasure_audit_log a
      WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
        AND a.erasure_state = 'phase2_db_purge_in_progress' AND a.pending_auth_user_id = OLD.target_user_id
        AND t.target_kind = 'account_auth_outbox' AND t.target_row_id = OLD.id::text AND t.consumed = FALSE
      RETURNING t.audit_log_id INTO v_consumed;
      IF v_consumed IS NOT NULL THEN RETURN OLD; END IF;
    END IF;
    IF OLD.status <> 'confirmed' THEN RAISE EXCEPTION 'Cannot delete unresolved outbox event %', OLD.id USING ERRCODE = '42501'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.target_user_id IS DISTINCT FROM OLD.target_user_id
     OR NEW.action IS DISTINCT FROM OLD.action OR NEW.auth_sync_version IS DISTINCT FROM OLD.auth_sync_version
     OR NEW.payload IS DISTINCT FROM OLD.payload OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Core outbox attributes immutable' USING ERRCODE = '42501';
  END IF;
  IF NEW.attempt_count < OLD.attempt_count THEN RAISE EXCEPTION 'attempt_count cannot decrease' USING ERRCODE = '42501'; END IF;
  IF OLD.status = 'confirmed' AND NEW.status IS DISTINCT FROM 'confirmed' THEN RAISE EXCEPTION 'Confirmed outbox terminal' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.guard_outbox_original_event_immutability() OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.guard_delivery_attempts_append_only()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_consumed UUID; v_parent_status TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'delivery_attempts strictly append-only' USING ERRCODE = '42501'; END IF;
  IF public._is_trusted_auth_worker_context() THEN
    UPDATE public.account_erasure_audit_targets t
    SET consumed = TRUE, consumed_at = pg_catalog.clock_timestamp()
    FROM public.account_erasure_audit_log a
    WHERE t.audit_log_id = a.id AND a.xact_id = pg_catalog.pg_current_xact_id()
      AND a.erasure_state = 'phase2_db_purge_in_progress'
      AND t.target_kind = 'account_auth_delivery_attempt' AND t.target_row_id = OLD.id::text AND t.consumed = FALSE
    RETURNING t.audit_log_id INTO v_consumed;
    IF v_consumed IS NOT NULL THEN RETURN OLD; END IF;
  END IF;
  SELECT status INTO v_parent_status FROM public.account_auth_outbox WHERE id = OLD.outbox_id;
  IF v_parent_status IS DISTINCT FROM 'confirmed' THEN RAISE EXCEPTION 'Parent outbox not confirmed' USING ERRCODE = '42501'; END IF;
  RETURN OLD;
END;
$$;
ALTER FUNCTION public.guard_delivery_attempts_append_only() OWNER TO netprep_definer_owner;

-- 6. POLICY B ERASURE SAGA & CLAIM-FENCED RECEIPT WORKER RPCS (PROP-RET-01 REV 8)
CREATE OR REPLACE FUNCTION public.system_get_erasure_binding_meta(p_erasure_request_key UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_rec RECORD;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  SELECT id, binding_hmac_key_version, initiated_by_kind, erasure_state, receipt_secret_key_version,
         receipt_delivery_state, initiated_at
  INTO v_rec FROM public.account_erasure_audit_log WHERE erasure_request_key = p_erasure_request_key;
  IF NOT FOUND THEN RETURN pg_catalog.jsonb_build_object('found', FALSE); END IF;
  RETURN pg_catalog.jsonb_build_object(
    'found', TRUE, 'erasure_log_id', v_rec.id, 'stored_key_ver', v_rec.binding_hmac_key_version,
    'stored_initiated_by_kind', v_rec.initiated_by_kind, 'erasure_state', v_rec.erasure_state,
    'receipt_secret_key_version', v_rec.receipt_secret_key_version, 'receipt_delivery_state', v_rec.receipt_delivery_state,
    'initiated_at', v_rec.initiated_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.system_get_erasure_binding_meta(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_get_erasure_binding_meta(UUID) TO service_role;
ALTER FUNCTION public.system_get_erasure_binding_meta(UUID) OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.system_begin_or_resume_erasure(
  p_erasure_request_key UUID,
  p_target_user_id UUID,
  p_caller_initiated_by_kind TEXT,
  p_binding_hmac_key_version SMALLINT,
  p_request_binding_hmac_sha256 TEXT,
  p_receipt_secret_key_version SMALLINT,
  p_erasure_receipt_sha256 TEXT,
  p_caller_proof_sha256 TEXT,
  p_worker_claim_token UUID,
  p_erasure_log_id UUID DEFAULT NULL,
  p_initiated_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ;
  v_log_id UUID := COALESCE(p_erasure_log_id, gen_random_uuid());
  v_init_at TIMESTAMPTZ;
  v_log public.account_erasure_audit_log%ROWTYPE;
  v_prof public.profiles%ROWTYPE;
  v_epoch BIGINT;
  v_has_non_student BOOLEAN := FALSE;
  v_has_actor_refs BOOLEAN := FALSE;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_erasure_request_key IS NULL OR p_target_user_id IS NULL OR p_worker_claim_token IS NULL THEN
    RAISE EXCEPTION 'Missing erasure parameters' USING ERRCODE = 'NP400';
  END IF;

  SELECT * INTO v_log FROM public.account_erasure_audit_log WHERE erasure_request_key = p_erasure_request_key FOR UPDATE;
  v_now := pg_catalog.clock_timestamp(); -- Refresh strictly AFTER row lock
  IF FOUND THEN
    IF v_log.initiated_by_kind IS DISTINCT FROM p_caller_initiated_by_kind
       OR v_log.request_binding_hmac_sha256 IS DISTINCT FROM p_request_binding_hmac_sha256 THEN
      RAISE EXCEPTION 'NP409_ERASURE_BINDING_MISMATCH' USING ERRCODE = 'NP409';
    END IF;
    IF v_log.erasure_state = 'auth_deleted' THEN
      RETURN pg_catalog.jsonb_build_object(
        'erasure_log_id', v_log.id, 'erasure_state', v_log.erasure_state,
        'pending_auth_user_id', NULL, 'initiated_at', v_log.initiated_at
      );
    END IF;
    IF v_log.pending_auth_user_id IS DISTINCT FROM p_target_user_id THEN
      RAISE EXCEPTION 'NP409_ERASURE_TARGET_MISMATCH' USING ERRCODE = 'NP409';
    END IF;
    IF v_log.worker_claim_token IS NOT NULL
       AND v_log.worker_claim_token IS DISTINCT FROM p_worker_claim_token
       AND v_log.lease_expires_at >= v_now THEN
      RAISE EXCEPTION 'NP409_ERASURE_LEASE_ACTIVE' USING ERRCODE = 'NP409';
    END IF;

    UPDATE public.account_auth_sync_locks
    SET lock_owner_token = p_worker_claim_token,
        lock_fencing_epoch = lock_fencing_epoch + 1,
        lease_expires_at = v_now + interval '60 seconds',
        updated_at = v_now
    WHERE target_user_id = v_log.pending_auth_user_id;

    UPDATE public.account_erasure_audit_log
    SET worker_claim_token = p_worker_claim_token,
        lease_expires_at = v_now + interval '60 seconds'
    WHERE id = v_log.id
    RETURNING * INTO v_log;

    RETURN pg_catalog.jsonb_build_object(
      'erasure_log_id', v_log.id, 'erasure_state', v_log.erasure_state,
      'pending_auth_user_id', v_log.pending_auth_user_id, 'initiated_at', v_log.initiated_at
    );
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  v_now := pg_catalog.clock_timestamp(); -- Refresh strictly AFTER profile lock
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found for erasure' USING ERRCODE = 'NP400'; END IF;

  v_init_at := COALESCE(p_initiated_at, v_now);
  IF v_init_at < (v_now - interval '60 seconds') OR v_init_at > (v_now + interval '60 seconds') THEN
    RAISE EXCEPTION 'NP400_TIMESTAMP_OUT_OF_RANGE' USING ERRCODE = 'NP400';
  END IF;

  -- Pure-Student Check (non-student roles & ALL privileged/creator RESTRICT actor references rejected 42501)
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = p_target_user_id AND role IS DISTINCT FROM 'student'::public.app_role
  ) INTO v_has_non_student;
  IF v_has_non_student THEN RAISE EXCEPTION 'Forbidden: non-student accounts ineligible for Policy B erasure' USING ERRCODE = '42501'; END IF;

  SELECT (
    EXISTS (SELECT 1 FROM public.user_roles WHERE assigned_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.exam_cycles WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.exam_information WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.exam_notifications WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.eligibility_criteria WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.official_sources WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.exam_subjects WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.papers WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.syllabus_units WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.syllabus_topics WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.syllabus_subtopics WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.exam_patterns WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.material_categories WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.study_materials WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.youtube_resources WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.question_banks WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.questions WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.mock_tests WHERE created_by = p_target_user_id OR owner_id = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.notifications WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.admin_activity_logs WHERE actor_id = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.content_approval_logs WHERE reviewer_id = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.question_import_jobs WHERE actor_id = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.admin_rpc_idempotency WHERE actor_id = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.account_auth_outbox WHERE created_by = p_target_user_id)
    OR EXISTS (SELECT 1 FROM public.profile_maintenance_auth_log WHERE actor_id = p_target_user_id)
  ) INTO v_has_actor_refs;
  IF v_has_actor_refs THEN RAISE EXCEPTION 'Forbidden: privileged actor references present' USING ERRCODE = '42501'; END IF;

  INSERT INTO public.account_auth_sync_locks (target_user_id, lock_owner_token, lock_fencing_epoch, lease_expires_at)
  VALUES (p_target_user_id, p_worker_claim_token, 1, v_now + interval '60 seconds')
  ON CONFLICT (target_user_id) DO UPDATE
    SET lock_owner_token = EXCLUDED.lock_owner_token,
        lock_fencing_epoch = public.account_auth_sync_locks.lock_fencing_epoch + 1,
        lease_expires_at = EXCLUDED.lease_expires_at, updated_at = v_now
  RETURNING lock_fencing_epoch INTO v_epoch;

  INSERT INTO public.account_erasure_audit_log (
    id, erasure_request_key, initiated_by_kind, binding_hmac_key_version, request_binding_hmac_sha256,
    pending_auth_user_id, receipt_secret_key_version, erasure_receipt_sha256, caller_proof_sha256,
    erasure_state, worker_claim_token, lease_expires_at, initiated_at
  )
  VALUES (
    v_log_id, p_erasure_request_key, p_caller_initiated_by_kind, p_binding_hmac_key_version, p_request_binding_hmac_sha256,
    p_target_user_id, p_receipt_secret_key_version, p_erasure_receipt_sha256, p_caller_proof_sha256,
    'freezing_initiated', p_worker_claim_token, v_now + interval '60 seconds', v_init_at
  )
  RETURNING * INTO v_log;

  INSERT INTO public.profile_maintenance_auth_log (
    target_profile_id, actor_kind, authorized_operation, actor_id, worker_claim_token,
    worker_fencing_epoch, expected_auth_sync_version, allowed_columns
  )
  VALUES (
    p_target_user_id, 'system_auth_worker', 'account_erasure_freeze', NULL, p_worker_claim_token,
    v_epoch, v_prof.auth_sync_version,
    ARRAY['is_active','desired_account_state','effective_account_state','auth_sync_status','auth_sync_version']
  );

  UPDATE public.profiles
  SET is_active = FALSE, desired_account_state = 'suspended', effective_account_state = 'suspended',
      auth_sync_status = 'pending_sync', auth_sync_version = v_prof.auth_sync_version + 1
  WHERE id = p_target_user_id;

  RETURN pg_catalog.jsonb_build_object('erasure_log_id', v_log.id, 'erasure_state', v_log.erasure_state, 'pending_auth_user_id', p_target_user_id, 'initiated_at', v_log.initiated_at);
END;
$$;
REVOKE ALL ON FUNCTION public.system_begin_or_resume_erasure(UUID, UUID, TEXT, SMALLINT, TEXT, SMALLINT, TEXT, TEXT, UUID, UUID, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_begin_or_resume_erasure(UUID, UUID, TEXT, SMALLINT, TEXT, SMALLINT, TEXT, TEXT, UUID, UUID, TIMESTAMPTZ) TO service_role;
ALTER FUNCTION public.system_begin_or_resume_erasure(UUID, UUID, TEXT, SMALLINT, TEXT, SMALLINT, TEXT, TEXT, UUID, UUID, TIMESTAMPTZ) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.system_confirm_phase1_auth_ban(UUID, BOOLEAN, BOOLEAN) RESTRICT;
DROP FUNCTION IF EXISTS public.system_confirm_phase1_auth_ban(UUID, UUID, BOOLEAN, BOOLEAN) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_confirm_phase1_auth_ban(
  p_erasure_log_id UUID, p_worker_claim_token UUID, p_ban_confirmed BOOLEAN, p_signout_confirmed BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ;
  v_log public.account_erasure_audit_log%ROWTYPE;
  v_next TEXT;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_erasure_log_id IS NULL OR p_worker_claim_token IS NULL THEN RAISE EXCEPTION 'Claim token required' USING ERRCODE = 'NP400'; END IF;
  SELECT * INTO v_log FROM public.account_erasure_audit_log WHERE id = p_erasure_log_id FOR UPDATE;
  v_now := pg_catalog.clock_timestamp(); -- Refresh strictly AFTER row lock
  IF NOT FOUND THEN RAISE EXCEPTION 'Erasure log not found' USING ERRCODE = 'NP400'; END IF;
  IF v_log.worker_claim_token IS DISTINCT FROM p_worker_claim_token OR v_log.lease_expires_at < v_now THEN
    RAISE EXCEPTION 'NP409_STALE_OR_EXPIRED_CLAIM' USING ERRCODE = 'NP409';
  END IF;
  IF v_log.erasure_state NOT IN ('freezing_initiated', 'phase1_auth_banned') THEN
    RAISE EXCEPTION 'NP409_INVALID_ERASURE_STATE: state=%', v_log.erasure_state USING ERRCODE = 'NP409';
  END IF;

  v_next := CASE WHEN COALESCE(p_ban_confirmed, FALSE) AND COALESCE(p_signout_confirmed, FALSE) THEN 'phase1_confirmed_ready_for_purge'
                 WHEN COALESCE(p_ban_confirmed, FALSE) THEN 'phase1_auth_banned' ELSE v_log.erasure_state END;
  UPDATE public.account_erasure_audit_log
  SET phase1_ban_confirmed = phase1_ban_confirmed OR COALESCE(p_ban_confirmed, FALSE),
      phase1_signout_confirmed = phase1_signout_confirmed OR COALESCE(p_signout_confirmed, FALSE),
      erasure_state = v_next
  WHERE id = p_erasure_log_id RETURNING * INTO v_log;
  RETURN pg_catalog.jsonb_build_object('erasure_log_id', v_log.id, 'erasure_state', v_log.erasure_state);
END;
$$;
REVOKE ALL ON FUNCTION public.system_confirm_phase1_auth_ban(UUID, UUID, BOOLEAN, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_confirm_phase1_auth_ban(UUID, UUID, BOOLEAN, BOOLEAN) TO service_role;
ALTER FUNCTION public.system_confirm_phase1_auth_ban(UUID, UUID, BOOLEAN, BOOLEAN) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.system_execute_policy_b_db_purge(UUID) RESTRICT;
DROP FUNCTION IF EXISTS public.system_execute_policy_b_db_purge(UUID, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_execute_policy_b_db_purge(p_erasure_log_id UUID, p_worker_claim_token UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ;
  v_xid xid8 := pg_catalog.pg_current_xact_id();
  v_log public.account_erasure_audit_log%ROWTYPE;
  v_lock_ok BOOLEAN := FALSE;
  v_uid UUID;
  v_t TEXT;
  v_cnt BIGINT := 0;
  v_mock_rows BIGINT := 0; v_prac_rows BIGINT := 0; v_pyq_rows BIGINT := 0;
  v_grp_a BIGINT := 0; v_prog BIGINT := 0; v_idemp BIGINT := 0; v_prof_del INTEGER := 0;
  v_counts JSONB;
  v_direct_c TEXT[] := ARRAY[
    'user_preferences', 'student_topic_progress', 'student_paper_progress', 'study_sessions',
    'student_weak_topics', 'revision_schedules', 'study_targets', 'user_notifications',
    'student_subtopic_progress', 'material_reading_progress', 'material_bookmarks',
    'video_learning_progress', 'pyq_bookmarks', 'question_bookmarks', 'student_practice_preferences'
  ];
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_erasure_log_id IS NULL OR p_worker_claim_token IS NULL THEN RAISE EXCEPTION 'Claim token required' USING ERRCODE = 'NP400'; END IF;
  SELECT * INTO v_log FROM public.account_erasure_audit_log WHERE id = p_erasure_log_id FOR UPDATE;
  v_now := pg_catalog.clock_timestamp(); -- Refresh strictly AFTER row lock
  IF NOT FOUND THEN RAISE EXCEPTION 'Erasure log not found' USING ERRCODE = 'NP400'; END IF;
  IF v_log.erasure_state = 'auth_deleted' THEN
    RETURN pg_catalog.jsonb_build_object('erasure_log_id', v_log.id, 'already_purged', TRUE, 'erasure_state', v_log.erasure_state);
  END IF;
  IF v_log.worker_claim_token IS DISTINCT FROM p_worker_claim_token OR v_log.lease_expires_at < v_now THEN
    RAISE EXCEPTION 'NP409_STALE_OR_EXPIRED_CLAIM' USING ERRCODE = 'NP409';
  END IF;
  IF v_log.erasure_state IN ('pending_auth_delete', 'failed_auth_retryable') THEN
    RETURN pg_catalog.jsonb_build_object('erasure_log_id', v_log.id, 'already_purged', TRUE, 'erasure_state', v_log.erasure_state);
  END IF;
  IF v_log.erasure_state IS DISTINCT FROM 'phase1_confirmed_ready_for_purge' THEN
    RAISE EXCEPTION 'Phase 1 ban+signOut prerequisite incomplete (state=%)', v_log.erasure_state USING ERRCODE = '42501';
  END IF;

  v_uid := v_log.pending_auth_user_id;
  SELECT EXISTS (
    SELECT 1 FROM public.account_auth_sync_locks lk
    WHERE lk.target_user_id = v_uid AND lk.lock_owner_token = p_worker_claim_token AND lk.lease_expires_at >= v_now
  ) INTO v_lock_ok;
  IF NOT v_lock_ok THEN
    RAISE EXCEPTION 'NP409_LOCK_FENCING_MISMATCH' USING ERRCODE = 'NP409';
  END IF;
  UPDATE public.account_erasure_audit_log SET erasure_state = 'phase2_db_purge_in_progress', xact_id = v_xid WHERE id = p_erasure_log_id;

  -- Redact admin_activity_logs targeting this student (clear metadata first so CR-RET-04A dual-payload guard passes cleanly)
  UPDATE public.admin_activity_logs
  SET entity_id = NULL, action = 'policy_b_redact', summary = 'POLICY_B_ERASURE_REDACTED',
      metadata = '{}'::jsonb,
      details = pg_catalog.jsonb_build_object('redacted_policy_b', TRUE, 'action_code', 'POLICY_B_REDACT', 'erasure_log_id', v_log.id::text)
  WHERE entity_type = 'profile' AND entity_id = v_uid;

  -- Mock retention purge under audited targets (exact composite key attempt_id:target_id per guard_mock_attempt_snapshot_immutability)
  INSERT INTO public.historical_maintenance_audit_log (actor, authorization_ref, reason, retention_policy_basis, operation_type, target_table, authorized_parent_attempt_id)
  SELECT 'PROP-RET-01_WORKER', 'POLICY_B:' || v_log.id::text, 'PROP-RET-01_ACCOUNT_ERASURE', 'PROP-RET-01_POLICY_B', 'mock_attempt_retention_purge', 'public.test_attempts', ta.id
  FROM public.test_attempts ta WHERE ta.user_id = v_uid;

  INSERT INTO public.mock_maintenance_audit_targets (audit_log_id, target_kind, attempt_id, target_row_id)
  SELECT h.id, 'test_attempt', ta.id, ta.id::text
  FROM public.test_attempts ta
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = ta.id AND h.operation_type = 'mock_attempt_retention_purge'
  WHERE ta.user_id = v_uid
  UNION ALL
  SELECT h.id, 'test_answer', ta.id, ans.id::text FROM public.test_answers ans JOIN public.test_attempts ta ON ta.id = ans.attempt_id
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = ta.id AND h.operation_type = 'mock_attempt_retention_purge' WHERE ta.user_id = v_uid
  UNION ALL
  SELECT h.id, 'mock_grading_snapshot', ta.id, ta.id::text || ':' || mg.question_id::text FROM public.mock_attempt_grading_snapshots mg JOIN public.test_attempts ta ON ta.id = mg.attempt_id
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = ta.id AND h.operation_type = 'mock_attempt_retention_purge' WHERE ta.user_id = v_uid
  UNION ALL
  SELECT h.id, 'mock_question_snapshot', ta.id, ta.id::text || ':' || mq.question_id::text FROM public.mock_attempt_question_snapshots mq JOIN public.test_attempts ta ON ta.id = mq.attempt_id
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = ta.id AND h.operation_type = 'mock_attempt_retention_purge' WHERE ta.user_id = v_uid
  UNION ALL
  SELECT h.id, 'mock_section_snapshot', ta.id, ta.id::text || ':' || ms.source_section_id::text FROM public.mock_attempt_section_snapshots ms JOIN public.test_attempts ta ON ta.id = ms.attempt_id
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = ta.id AND h.operation_type = 'mock_attempt_retention_purge' WHERE ta.user_id = v_uid;

  DELETE FROM public.mock_attempt_grading_snapshots mg USING public.test_attempts ta WHERE mg.attempt_id = ta.id AND ta.user_id = v_uid;
  GET DIAGNOSTICS v_cnt = ROW_COUNT; v_mock_rows := v_mock_rows + v_cnt;
  DELETE FROM public.mock_attempt_question_snapshots mq USING public.test_attempts ta WHERE mq.attempt_id = ta.id AND ta.user_id = v_uid;
  GET DIAGNOSTICS v_cnt = ROW_COUNT; v_mock_rows := v_mock_rows + v_cnt;
  DELETE FROM public.mock_attempt_section_snapshots ms USING public.test_attempts ta WHERE ms.attempt_id = ta.id AND ta.user_id = v_uid;
  GET DIAGNOSTICS v_cnt = ROW_COUNT; v_mock_rows := v_mock_rows + v_cnt;
  DELETE FROM public.test_answers ans USING public.test_attempts ta WHERE ans.attempt_id = ta.id AND ta.user_id = v_uid;
  GET DIAGNOSTICS v_cnt = ROW_COUNT; v_mock_rows := v_mock_rows + v_cnt;
  DELETE FROM public.test_attempts WHERE user_id = v_uid;
  GET DIAGNOSTICS v_cnt = ROW_COUNT; v_mock_rows := v_mock_rows + v_cnt;

  -- Practice retention purge
  INSERT INTO public.historical_maintenance_audit_log (actor, authorization_ref, reason, retention_policy_basis, operation_type, target_table, authorized_parent_session_id)
  SELECT 'PROP-RET-01_WORKER', 'POLICY_B:' || v_log.id::text, 'PROP-RET-01_ACCOUNT_ERASURE', 'PROP-RET-01_POLICY_B', 'parent_cascade_purge', 'public.practice_session_answers', ps.id
  FROM public.practice_sessions ps WHERE ps.user_id = v_uid;

  INSERT INTO public.historical_maintenance_audit_targets (audit_log_id, answer_id, session_id, operation_scope)
  SELECT h.id, psa.id, ps.id, 'parent_cascade_purge'
  FROM public.practice_session_answers psa JOIN public.practice_sessions ps ON ps.id = psa.session_id
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_session_id = ps.id AND h.operation_type = 'parent_cascade_purge'
  WHERE ps.user_id = v_uid;

  INSERT INTO public.practice_snapshot_maintenance_audit_targets (audit_log_id, snapshot_id, session_id, operation_scope)
  SELECT h.id, s.id, ps.id, 'parent_cascade_purge'
  FROM public.practice_session_question_snapshots s JOIN public.practice_sessions ps ON ps.id = s.session_id
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_session_id = ps.id AND h.operation_type = 'parent_cascade_purge'
  WHERE ps.user_id = v_uid;

  DELETE FROM public.practice_session_answers WHERE user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_prac_rows := v_prac_rows + v_cnt;
  DELETE FROM public.practice_session_questions psq USING public.practice_sessions ps WHERE psq.session_id = ps.id AND ps.user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_prac_rows := v_prac_rows + v_cnt;
  DELETE FROM public.practice_session_question_snapshots s USING public.practice_sessions ps WHERE s.session_id = ps.id AND ps.user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_prac_rows := v_prac_rows + v_cnt;
  DELETE FROM public.practice_sessions WHERE user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_prac_rows := v_prac_rows + v_cnt;

  -- PYQ child-first, attempt-second purge (R5-CRIT-01 acyclic DAG via pyq_maintenance_audit_targets)
  INSERT INTO public.historical_maintenance_audit_log (actor, authorization_ref, reason, retention_policy_basis, operation_type, target_table, authorized_parent_attempt_id)
  SELECT 'PROP-RET-01_WORKER', 'POLICY_B:' || v_log.id::text, 'PROP-RET-01_ACCOUNT_ERASURE', 'PROP-RET-01_POLICY_B', 'pyq_attempt_retention_purge', 'public.pyq_attempts', pa.id
  FROM public.pyq_attempts pa WHERE pa.user_id = v_uid;

  INSERT INTO public.pyq_maintenance_audit_targets (audit_log_id, target_kind, attempt_id, target_row_id)
  SELECT h.id, 'pyq_attempt', pa.id, pa.id::text
  FROM public.pyq_attempts pa
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = pa.id AND h.operation_type = 'pyq_attempt_retention_purge'
  WHERE pa.user_id = v_uid
  UNION ALL
  SELECT h.id, 'pyq_snapshot', psnap.attempt_id, psnap.id::text
  FROM public.pyq_attempt_question_snapshots psnap
  JOIN public.historical_maintenance_audit_log h ON h.xact_id = v_xid AND h.authorized_parent_attempt_id = psnap.attempt_id AND h.operation_type = 'pyq_attempt_retention_purge'
  WHERE psnap.user_id = v_uid;

  DELETE FROM public.pyq_attempt_question_snapshots WHERE user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_pyq_rows := v_pyq_rows + v_cnt;
  DELETE FROM public.pyq_attempts WHERE user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_pyq_rows := v_pyq_rows + v_cnt;

  -- Stage account_erasure_audit_targets for Group C + Group A + Profile
  FOREACH v_t IN ARRAY v_direct_c LOOP
    IF v_t IN ('user_preferences', 'student_practice_preferences') THEN
      EXECUTE pg_catalog.format('INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id) SELECT $1, $2, user_id::text FROM public.%I WHERE user_id = $3', v_t) USING v_log.id, 'tier0_child_delete:' || v_t, v_uid;
    ELSE
      EXECUTE pg_catalog.format('INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id) SELECT $1, $2, id::text FROM public.%I WHERE user_id = $3', v_t) USING v_log.id, 'tier0_child_delete:' || v_t, v_uid;
    END IF;
    EXECUTE pg_catalog.format('DELETE FROM public.%I WHERE user_id = $1', v_t) USING v_uid;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    IF v_t = 'user_preferences' THEN v_grp_a := v_grp_a + v_cnt; ELSE v_prog := v_prog + v_cnt; END IF;
  END LOOP;

  -- Group A auth/lock/role/idempotency tables
  INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id)
  SELECT v_log.id, 'account_auth_delivery_attempt', da.id::text FROM public.account_auth_delivery_attempts da JOIN public.account_auth_outbox ob ON ob.id = da.outbox_id WHERE ob.target_user_id = v_uid;
  DELETE FROM public.account_auth_delivery_attempts da USING public.account_auth_outbox ob WHERE da.outbox_id = ob.id AND ob.target_user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_grp_a := v_grp_a + v_cnt;

  INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id)
  SELECT v_log.id, 'account_auth_outbox', ob.id::text FROM public.account_auth_outbox ob WHERE ob.target_user_id = v_uid;
  DELETE FROM public.account_auth_outbox WHERE target_user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_grp_a := v_grp_a + v_cnt;

  INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id)
  SELECT v_log.id, 'account_auth_sync_lock', lk.target_user_id::text FROM public.account_auth_sync_locks lk WHERE lk.target_user_id = v_uid;
  DELETE FROM public.account_auth_sync_locks WHERE target_user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_grp_a := v_grp_a + v_cnt;

  INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id)
  SELECT v_log.id, 'profile_maintenance_auth_log', pm.id::text FROM public.profile_maintenance_auth_log pm WHERE pm.target_profile_id = v_uid;
  DELETE FROM public.profile_maintenance_auth_log WHERE target_profile_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_grp_a := v_grp_a + v_cnt;

  -- Note: user_roles & student_rpc_idempotency lack trigger-fenced delete guards and are recorded via aggregate counts in purged_counts_jsonb
  DELETE FROM public.user_roles WHERE user_id = v_uid; GET DIAGNOSTICS v_cnt = ROW_COUNT; v_grp_a := v_grp_a + v_cnt;
  DELETE FROM public.student_rpc_idempotency WHERE user_id = v_uid; GET DIAGNOSTICS v_idemp = ROW_COUNT;

  INSERT INTO public.account_erasure_audit_targets (audit_log_id, target_kind, target_row_id)
  VALUES (v_log.id, 'tier0_profile_delete', v_uid::text);
  DELETE FROM public.profiles WHERE id = v_uid; GET DIAGNOSTICS v_prof_del = ROW_COUNT;

  -- Scrub consumed ephemeral targets before commit (CR-RET-08: 0 raw target_user_id survives commit!)
  DELETE FROM public.account_erasure_audit_targets WHERE audit_log_id = v_log.id;

  v_counts := pg_catalog.jsonb_build_object(
    'group_a_rows', v_grp_a, 'mock_rows', v_mock_rows, 'practice_rows', v_prac_rows,
    'pyq_rows', v_pyq_rows, 'progress_rows', v_prog, 'idempotency_rows', v_idemp, 'profile_deleted', v_prof_del
  );
  UPDATE public.account_erasure_audit_log
  SET erasure_state = 'pending_auth_delete', db_purged_at = v_now, purged_counts_jsonb = v_counts
  WHERE id = p_erasure_log_id;

  RETURN pg_catalog.jsonb_build_object('erasure_log_id', v_log.id, 'erasure_state', 'pending_auth_delete', 'counts', v_counts);
END;
$$;
REVOKE ALL ON FUNCTION public.system_execute_policy_b_db_purge(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_execute_policy_b_db_purge(UUID, UUID) TO service_role;
ALTER FUNCTION public.system_execute_policy_b_db_purge(UUID, UUID) OWNER TO netprep_definer_owner;

DROP FUNCTION IF EXISTS public.system_finalize_auth_deleted(UUID, BOOLEAN, TEXT) RESTRICT;
DROP FUNCTION IF EXISTS public.system_finalize_auth_deleted(UUID, UUID, BOOLEAN, TEXT) RESTRICT;
CREATE OR REPLACE FUNCTION public.system_finalize_auth_deleted(
  p_erasure_log_id UUID, p_worker_claim_token UUID, p_deleted BOOLEAN, p_error_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_now TIMESTAMPTZ; v_log public.account_erasure_audit_log%ROWTYPE;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_erasure_log_id IS NULL OR p_worker_claim_token IS NULL THEN RAISE EXCEPTION 'Claim token required' USING ERRCODE = 'NP400'; END IF;
  SELECT * INTO v_log FROM public.account_erasure_audit_log WHERE id = p_erasure_log_id FOR UPDATE;
  v_now := pg_catalog.clock_timestamp(); -- Refresh strictly AFTER row lock
  IF NOT FOUND THEN RAISE EXCEPTION 'Erasure log not found' USING ERRCODE = 'NP400'; END IF;
  IF v_log.erasure_state = 'auth_deleted' THEN
    RAISE EXCEPTION 'NP409_ERASURE_ALREADY_FINALIZED' USING ERRCODE = 'NP409';
  END IF;
  IF v_log.worker_claim_token IS DISTINCT FROM p_worker_claim_token OR v_log.lease_expires_at < v_now THEN
    RAISE EXCEPTION 'NP409_STALE_OR_EXPIRED_CLAIM' USING ERRCODE = 'NP409';
  END IF;
  IF v_log.erasure_state NOT IN ('pending_auth_delete', 'failed_auth_retryable') THEN
    RAISE EXCEPTION 'NP409_INVALID_ERASURE_STATE: state=%', v_log.erasure_state USING ERRCODE = 'NP409';
  END IF;
  IF p_deleted THEN
    UPDATE public.account_erasure_audit_log
    SET erasure_state = 'auth_deleted', pending_auth_user_id = NULL, worker_claim_token = NULL,
        lease_expires_at = NULL, last_auth_error_code = NULL, auth_deleted_at = v_now,
        receipt_delivery_state = 'ready_unclaimed', receipt_recovery_expires_at = v_now + interval '24 hours'
    WHERE id = p_erasure_log_id RETURNING * INTO v_log;
  ELSE
    UPDATE public.account_erasure_audit_log
    SET erasure_state = 'failed_auth_retryable', auth_delete_attempts = auth_delete_attempts + 1,
        last_auth_error_code = COALESCE(p_error_code, 'GOTRUE_5XX')
    WHERE id = p_erasure_log_id RETURNING * INTO v_log;
  END IF;
  RETURN pg_catalog.jsonb_build_object('erasure_log_id', v_log.id, 'erasure_state', v_log.erasure_state, 'receipt_delivery_state', v_log.receipt_delivery_state);
END;
$$;
REVOKE ALL ON FUNCTION public.system_finalize_auth_deleted(UUID, UUID, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_finalize_auth_deleted(UUID, UUID, BOOLEAN, TEXT) TO service_role;
ALTER FUNCTION public.system_finalize_auth_deleted(UUID, UUID, BOOLEAN, TEXT) OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.system_claim_erasure_receipt(
  p_erasure_request_key UUID, p_incoming_proof_sha256 TEXT, p_receipt_claim_token UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_now TIMESTAMPTZ := pg_catalog.clock_timestamp(); v_log public.account_erasure_audit_log%ROWTYPE;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  UPDATE public.account_erasure_audit_log
  SET receipt_delivery_state = 'claim_in_progress', receipt_claim_token = p_receipt_claim_token,
      receipt_claim_expires_at = v_now + interval '30 seconds', receipt_claim_attempts = receipt_claim_attempts + 1
  WHERE erasure_request_key = p_erasure_request_key AND erasure_state = 'auth_deleted'
    AND caller_proof_sha256 IS NOT NULL AND caller_proof_sha256 = p_incoming_proof_sha256
    AND (receipt_delivery_state = 'ready_unclaimed' OR (receipt_delivery_state = 'claim_in_progress' AND receipt_claim_expires_at < v_now))
  RETURNING * INTO v_log;
  IF NOT FOUND THEN RAISE EXCEPTION '409_RECEIPT_CLAIM_CONFLICT' USING ERRCODE = 'NP409'; END IF;
  RETURN pg_catalog.jsonb_build_object(
    'erasure_log_id', v_log.id, 'erasure_receipt_sha256', v_log.erasure_receipt_sha256,
    'receipt_secret_key_version', v_log.receipt_secret_key_version, 'initiated_at', v_log.initiated_at,
    'receipt_claim_token', v_log.receipt_claim_token
  );
END;
$$;
REVOKE ALL ON FUNCTION public.system_claim_erasure_receipt(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_claim_erasure_receipt(UUID, TEXT, UUID) TO service_role;
ALTER FUNCTION public.system_claim_erasure_receipt(UUID, TEXT, UUID) OWNER TO netprep_definer_owner;

CREATE OR REPLACE FUNCTION public.system_confirm_erasure_receipt_delivered(
  p_erasure_request_key UUID, p_incoming_proof_sha256 TEXT, p_receipt_claim_token UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_now TIMESTAMPTZ := pg_catalog.clock_timestamp(); v_log public.account_erasure_audit_log%ROWTYPE;
BEGIN
  IF NOT public._is_trusted_auth_worker_context() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  UPDATE public.account_erasure_audit_log
  SET receipt_delivery_state = 'delivered', caller_proof_sha256 = NULL,
      receipt_claim_token = NULL, receipt_claim_expires_at = NULL, receipt_delivered_at = v_now
  WHERE erasure_request_key = p_erasure_request_key AND erasure_state = 'auth_deleted'
    AND receipt_delivery_state = 'claim_in_progress' AND receipt_claim_token = p_receipt_claim_token
    AND receipt_claim_expires_at >= v_now AND caller_proof_sha256 IS NOT NULL
    AND caller_proof_sha256 = p_incoming_proof_sha256
  RETURNING * INTO v_log;
  IF NOT FOUND THEN RAISE EXCEPTION '409_STALE_OR_EXPIRED_CLAIM' USING ERRCODE = 'NP409'; END IF;
  RETURN pg_catalog.jsonb_build_object('delivered', TRUE, 'erasure_log_id', v_log.id, 'receipt_delivered_at', v_log.receipt_delivered_at);
END;
$$;
REVOKE ALL ON FUNCTION public.system_confirm_erasure_receipt_delivered(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_confirm_erasure_receipt_delivered(UUID, TEXT, UUID) TO service_role;
ALTER FUNCTION public.system_confirm_erasure_receipt_delivered(UUID, TEXT, UUID) OWNER TO netprep_definer_owner;
