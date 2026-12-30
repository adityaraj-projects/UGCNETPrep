-- ============================================================================
-- MIGRATION 0020: STAGE 4 QUESTION-TREE LOCKDOWN, BOUNDED PAGINATION (PROP-LIM-01=200)
--                 & ATOMIC ADMIN QUESTION / IMPORTER RPCS (V1-SEC-02)
-- Target Branch: feat/stage4-security-hardening (OFFLINE DRAFT — NOT AUTHORIZED FOR EXECUTION)
-- Governance: MUST pass isolated Staging BEFORE Production authorization.
-- ============================================================================
-- STEP 2: V1-SEC-02 — Explicit Column Revokes (HIGH-02), Bijection Check (HIGH-01)
--         & Bounded Server-Authoritative Batch Importers (HIGH-03)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_rpc_idempotency (
  actor_id UUID NOT NULL, -- User FK policy completed per PROP-RET-01 [5B]
  operation_name TEXT NOT NULL CHECK (operation_name IN ('admin_save_question_bundle', 'bulk_import_bank_questions', 'bulk_import_pyq_questions')),
  batch_id UUID NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  state TEXT NOT NULL CHECK (state IN ('in_progress', 'completed')),
  job_id UUID NULL REFERENCES public.question_import_jobs (id) ON DELETE SET NULL,
  response_jsonb JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (actor_id, operation_name, batch_id),
  CONSTRAINT chk_admin_idempotency_state_payload CHECK ((state = 'in_progress' AND response_jsonb IS NULL) OR (state = 'completed' AND response_jsonb IS NOT NULL))
);
CREATE TRIGGER trg_admin_rpc_idempotency_updated_at BEFORE UPDATE ON public.admin_rpc_idempotency
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.admin_rpc_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_rpc_idempotency FROM PUBLIC, anon, authenticated;

-- Non-secret List II right-side domain labels (safe pre-submit presentation without exposing mappings)
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS match_right_labels TEXT[] NULL;
ALTER TABLE public.questions DROP CONSTRAINT IF EXISTS chk_questions_match_right_labels_type;
ALTER TABLE public.questions
  ADD CONSTRAINT chk_questions_match_right_labels_type CHECK (
    question_type = 'match_following' OR match_right_labels IS NULL
  );

-- R6-CRIT-01 Shared DB-enforced normalized question identity uniqueness across ALL writers
-- (Stage 3 / Staging precondition: clean/archive any legacy duplicates prior to index creation)
CREATE UNIQUE INDEX IF NOT EXISTS uq_questions_active_normalized_identity
  ON public.questions (
    paper_id,
    question_type,
    lower(pg_catalog.regexp_replace(btrim(stem), '\s+', ' ', 'g'))
  )
  WHERE status <> 'archived'::public.content_status;

CREATE OR REPLACE FUNCTION public._acquire_question_identity_lock(
  p_paper_id UUID, p_question_type public.question_type, p_stem TEXT
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_norm_stem TEXT := lower(pg_catalog.regexp_replace(btrim(COALESCE(p_stem, '')), '\s+', ' ', 'g'));
BEGIN
  IF p_paper_id IS NOT NULL AND p_question_type IS NOT NULL AND char_length(v_norm_stem) > 0 THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('question_identity:' || p_paper_id::text || ':' || p_question_type::text || ':' || v_norm_stem, 0)
    );
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._acquire_question_identity_lock(UUID, public.question_type, TEXT) FROM PUBLIC, anon, authenticated;

-- HIGH-02 Explicit column-level AND table-level revokes on sensitive Question-Tree columns!
REVOKE ALL (numerical_tolerance, explanation) ON TABLE public.questions FROM PUBLIC, anon, authenticated;
REVOKE ALL (is_correct, match_pair_key) ON TABLE public.question_options FROM PUBLIC, anon, authenticated;
REVOKE ALL (verified_answer_key) ON TABLE public.previous_year_questions FROM PUBLIC, anon, authenticated;

REVOKE ALL ON TABLE public.questions, public.question_options, public.question_answer_keys, public.previous_year_questions FROM PUBLIC, anon;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.questions, public.question_options, public.question_answer_keys, public.previous_year_questions FROM authenticated;

GRANT SELECT (id, question_id, option_label, option_text, sort_order, created_at, updated_at)
  ON TABLE public.question_options TO authenticated;
GRANT SELECT (id, question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, created_at, updated_at)
  ON TABLE public.previous_year_questions TO authenticated;

DROP POLICY IF EXISTS "questions_admin_write" ON public.questions;
DROP POLICY IF EXISTS "question_options_admin_write" ON public.question_options;
DROP POLICY IF EXISTS "pyq_admin_write" ON public.previous_year_questions;
DROP POLICY IF EXISTS "question_answer_keys_admin_only" ON public.question_answer_keys;
DROP POLICY IF EXISTS "question_banks_admin_write" ON public.question_banks;

REVOKE ALL ON TABLE public.question_banks FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.question_banks FROM authenticated;
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT a.attname FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.question_banks'::regclass AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE pg_catalog.format('REVOKE ALL (%I) ON TABLE public.question_banks FROM PUBLIC, anon, authenticated', r.attname);
  END LOOP;
END;
$$;
GRANT SELECT ON TABLE public.question_banks TO authenticated;

DROP POLICY IF EXISTS "question_banks_published_read" ON public.question_banks;
CREATE POLICY "question_banks_published_read" ON public.question_banks FOR SELECT TO authenticated
  USING (public.is_admin() OR (status = 'published'::public.content_status AND public.is_account_active()));

DROP POLICY IF EXISTS "questions_published_read" ON public.questions;
CREATE POLICY "questions_published_read" ON public.questions FOR SELECT TO authenticated
  USING (public.is_admin() OR (status = 'published'::public.content_status AND public.is_account_active()));

DROP POLICY IF EXISTS "question_options_published_read" ON public.question_options;
CREATE POLICY "question_options_published_read" ON public.question_options FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND EXISTS (
    SELECT 1 FROM public.questions q WHERE q.id = question_options.question_id AND q.status = 'published'::public.content_status
  )));

DROP POLICY IF EXISTS "pyq_published_read" ON public.previous_year_questions;
CREATE POLICY "pyq_published_read" ON public.previous_year_questions FOR SELECT TO authenticated
  USING (public.is_admin() OR (public.is_account_active() AND EXISTS (
    SELECT 1 FROM public.questions q WHERE q.id = previous_year_questions.question_id AND q.status = 'published'::public.content_status
  )));

DROP FUNCTION IF EXISTS public.bulk_import_bank_questions(UUID, TEXT, TEXT, INTEGER, JSONB, INTEGER, INTEGER, JSONB) RESTRICT;

-- ============================================================================
-- 2.3A admin_list_questions_with_keys(...) — PROP-LIM-01 Hard Cap = 200 / RPC Call
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_list_questions_with_keys(
  p_source_type TEXT DEFAULT NULL,
  p_paper_id UUID DEFAULT NULL,
  p_status public.content_status DEFAULT NULL,
  p_question_ids UUID[] DEFAULT NULL,
  p_limit INTEGER DEFAULT 100,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_max_limit CONSTANT INTEGER := 200; -- Reconciles Companion Rev13 PROP-LIM-01 with Owner Decision #3 (max 200/call; Staging/Prod pending)
  v_max_offset CONSTANT INTEGER := 100000;
  v_safe_offset INTEGER := COALESCE(p_offset, 0);
  v_rows JSONB;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > v_max_limit THEN
    RAISE EXCEPTION 'Invalid p_limit % (allowed 1..%)', p_limit, v_max_limit USING ERRCODE = 'NP400';
  END IF;
  IF p_offset IS NOT NULL AND (v_safe_offset < 0 OR v_safe_offset > v_max_offset) THEN
    RAISE EXCEPTION 'Invalid p_offset % (allowed 0..%)', p_offset, v_max_offset USING ERRCODE = 'NP400';
  END IF;
  v_safe_offset := GREATEST(v_safe_offset, 0);

  SELECT COALESCE(jsonb_agg(item ORDER BY (item ->> 'created_at') DESC, (item ->> 'id') ASC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT pg_catalog.jsonb_build_object(
      'id', q.id, 'question_bank_id', q.question_bank_id, 'exam_cycle_id', q.exam_cycle_id,
      'paper_id', q.paper_id, 'subject_id', q.subject_id, 'unit_id', q.unit_id, 'topic_id', q.topic_id, 'subtopic_id', q.subtopic_id,
      'question_type', q.question_type, 'source_type', q.source_type, 'stem', q.stem, 'secondary_stem', q.secondary_stem,
      'passage_text', q.passage_text, 'difficulty_level', q.difficulty_level, 'marks', q.marks,
      'negative_marks', q.negative_marks, 'evaluation_mode', q.evaluation_mode, 'numerical_tolerance', q.numerical_tolerance,
      'explanation', q.explanation, 'duplicated_from_id', q.duplicated_from_id, 'language', q.language,
      'source_reference', q.source_reference, 'verification_status', q.verification_status, 'status', q.status,
      'created_by', q.created_by, 'created_at', q.created_at, 'updated_at', q.updated_at,
      'options', COALESCE((SELECT jsonb_agg(pg_catalog.jsonb_build_object(
        'id', qo.id, 'option_label', qo.option_label, 'option_text', qo.option_text,
        'match_pair_key', qo.match_pair_key, 'is_correct', qo.is_correct, 'sort_order', qo.sort_order
      ) ORDER BY qo.sort_order ASC, qo.option_label ASC) FROM public.question_options qo WHERE qo.question_id = q.id), '[]'::jsonb),
      'answer_key', (SELECT pg_catalog.jsonb_build_object(
        'correct_option_labels', qak.correct_option_labels, 'structured_answer', qak.structured_answer,
        'explanation', qak.explanation, 'verified_answer_key', qak.verified_answer_key
      ) FROM public.question_answer_keys qak WHERE qak.question_id = q.id),
      'pyq', (SELECT pg_catalog.jsonb_build_object(
        'id', pyq.id, 'exam_cycle_id', pyq.exam_cycle_id, 'exam_year', pyq.exam_year, 'shift_label', pyq.shift_label,
        'question_paper_code', pyq.question_paper_code, 'official_question_number', pyq.official_question_number,
        'verified_answer_key', pyq.verified_answer_key
      ) FROM public.previous_year_questions pyq WHERE pyq.question_id = q.id)
    ) AS item
    FROM public.questions q
    WHERE (p_source_type IS NULL OR q.source_type = p_source_type)
      AND (p_paper_id IS NULL OR q.paper_id = p_paper_id)
      AND (p_status IS NULL OR q.status = p_status)
      AND (p_question_ids IS NULL OR q.id = ANY(p_question_ids))
    ORDER BY q.created_at DESC, q.id ASC LIMIT p_limit OFFSET v_safe_offset
  ) sub;
  RETURN v_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_questions_with_keys(TEXT, UUID, public.content_status, UUID[], INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_questions_with_keys(TEXT, UUID, public.content_status, UUID[], INTEGER, INTEGER) TO authenticated;

-- ============================================================================
-- 2.3B Shared Validator With HIGH-01 True 1-to-1 Match Bijection Check
-- ============================================================================
DROP FUNCTION IF EXISTS public._assert_question_bundle_valid(
  public.question_type, TEXT, public.content_status, public.verification_status, NUMERIC, NUMERIC, NUMERIC, TEXT[], TEXT[], JSONB, BOOLEAN, INTEGER
) RESTRICT;
DROP FUNCTION IF EXISTS public._assert_question_bundle_valid(
  public.question_type, TEXT, public.content_status, public.verification_status, NUMERIC, NUMERIC, NUMERIC, TEXT[], TEXT[], JSONB, BOOLEAN, INTEGER, TEXT[]
) RESTRICT;

CREATE OR REPLACE FUNCTION public._assert_question_bundle_valid(
  p_question_type public.question_type, p_source_type TEXT, p_status public.content_status,
  p_verification_status public.verification_status, p_marks NUMERIC, p_negative_marks NUMERIC,
  p_tolerance NUMERIC, p_opt_labels TEXT[], p_correct_labels TEXT[], p_structured_answer JSONB,
  p_has_pyq BOOLEAN, p_pyq_exam_year INTEGER DEFAULT NULL, p_right_labels TEXT[] DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  v_norm_opts TEXT[];
  v_distinct_opts_cnt INTEGER;
  v_norm_right TEXT[];
  v_distinct_right_cnt INTEGER;
  v_labels TEXT[];
  v_structured JSONB := COALESCE(p_structured_answer, '{}'::jsonb);
  v_seq_labels TEXT[];
  v_non_str_seq_cnt INTEGER := 0;
  v_raw_pairs_cnt INTEGER := 0;
  v_distinct_pair_keys TEXT[];
  v_distinct_pair_vals TEXT[];
  v_non_scalar_vals INTEGER := 0;
  v_canonical_pairs JSONB := '{}'::jsonb;
  v_num_raw TEXT;
BEGIN
  IF p_marks IS NULL OR p_marks <= 0 OR p_negative_marks IS NULL OR p_negative_marks < 0 OR p_tolerance IS NULL OR p_tolerance < 0 THEN
    RAISE EXCEPTION 'Invalid marks/negative_marks/tolerance' USING ERRCODE = 'NP400';
  END IF;
  IF p_source_type NOT IN ('official_pyq', 'verified_practice', 'admin_created', 'curated_learning', 'ai_generated_draft') THEN
    RAISE EXCEPTION 'Invalid source_type %', p_source_type USING ERRCODE = 'NP400';
  END IF;
  IF p_source_type = 'ai_generated_draft' AND p_status = 'published'::public.content_status
     AND p_verification_status IN ('pending_official_notification'::public.verification_status, 'under_review'::public.verification_status) THEN
    RAISE EXCEPTION 'AI drafts require verification before publication' USING ERRCODE = 'NP400';
  END IF;

  IF p_source_type = 'official_pyq' THEN
    IF NOT COALESCE(p_has_pyq, FALSE) OR p_pyq_exam_year IS NULL OR p_pyq_exam_year < 2004 OR p_pyq_exam_year > 2040 THEN
      RAISE EXCEPTION 'official_pyq requires valid PYQ metadata' USING ERRCODE = 'NP400';
    END IF;
  ELSIF COALESCE(p_has_pyq, FALSE) THEN
    RAISE EXCEPTION 'Non-PYQ source_type cannot attach PYQ metadata' USING ERRCODE = 'NP400';
  END IF;

  SELECT COALESCE(array_agg(upper(btrim(o)) ORDER BY ord), ARRAY[]::TEXT[]), COUNT(DISTINCT upper(btrim(o)))
  INTO v_norm_opts, v_distinct_opts_cnt
  FROM unnest(COALESCE(p_opt_labels, ARRAY[]::TEXT[])) WITH ORDINALITY AS u(o, ord) WHERE NULLIF(btrim(o), '') IS NOT NULL;

  IF cardinality(v_norm_opts) <> COALESCE(array_length(p_opt_labels, 1), 0) OR v_distinct_opts_cnt <> cardinality(v_norm_opts) THEN
    RAISE EXCEPTION 'Option labels must be non-empty and unique' USING ERRCODE = 'NP400';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT upper(btrim(l)) ORDER BY upper(btrim(l))), ARRAY[]::TEXT[])
  INTO v_labels FROM unnest(COALESCE(p_correct_labels, ARRAY[]::TEXT[])) AS l WHERE NULLIF(btrim(l), '') IS NOT NULL;

  IF p_question_type IN ('single_correct', 'assertion_reason', 'statement_based', 'comprehension', 'data_interpretation') THEN
    IF cardinality(v_norm_opts) < 2 OR cardinality(v_labels) <> 1 OR NOT (v_labels <@ v_norm_opts) THEN
      RAISE EXCEPTION 'Format % requires >=2 unique options and 1 valid answer label', p_question_type USING ERRCODE = 'NP400';
    END IF;
    v_structured := '{}'::jsonb;
  ELSIF p_question_type = 'multiple_correct' THEN
    IF cardinality(v_norm_opts) < 2 OR cardinality(v_labels) < 1 OR NOT (v_labels <@ v_norm_opts) THEN
      RAISE EXCEPTION 'multiple_correct requires >=2 unique options and >=1 valid answer label' USING ERRCODE = 'NP400';
    END IF;
    v_structured := '{}'::jsonb;
  ELSIF p_question_type = 'match_following' THEN
    -- R4-HIGH-01 True 1-to-1 Bijection Between Independent Left Domain (option_labels) & Independent Right Domain (p_right_labels):
    --   1. Independent non-empty right_labels domain supplied (never derived from pairs) with zero normalized collisions
    --   2. Equal left & right domain cardinality (>= 2)
    --   3. Non-empty JSON scalar pair values only
    --   4. Exact 1-to-1 set equality: pairs.keys == left domain AND pairs.values == right domain
    IF cardinality(v_norm_opts) < 2 OR jsonb_typeof(v_structured -> 'pairs') <> 'object' THEN
      RAISE EXCEPTION 'match_following requires >=2 options and pairs JSON object' USING ERRCODE = 'NP400';
    END IF;

    SELECT COALESCE(array_agg(upper(btrim(r)) ORDER BY ord), ARRAY[]::TEXT[]), COUNT(DISTINCT upper(btrim(r)))
    INTO v_norm_right, v_distinct_right_cnt
    FROM unnest(COALESCE(p_right_labels, ARRAY[]::TEXT[])) WITH ORDINALITY AS rl(r, ord)
    WHERE NULLIF(btrim(r), '') IS NOT NULL;

    IF cardinality(v_norm_right) < 2 OR cardinality(v_norm_right) <> COALESCE(array_length(p_right_labels, 1), 0) THEN
      RAISE EXCEPTION 'match_following requires independent non-empty right_labels target domain (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
    IF v_distinct_right_cnt <> cardinality(v_norm_right) THEN
      RAISE EXCEPTION 'match_following right_labels contains normalized duplicate/colliding labels (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
    IF cardinality(v_norm_right) <> cardinality(v_norm_opts) THEN
      RAISE EXCEPTION 'match_following left and right domain sizes must match 1-to-1 (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;

    SELECT
      COUNT(*),
      COALESCE(array_agg(DISTINCT upper(btrim(kv.key)) ORDER BY upper(btrim(kv.key))), ARRAY[]::TEXT[]),
      COALESCE(array_agg(DISTINCT upper(btrim(kv.val #>> '{}')) ORDER BY upper(btrim(kv.val #>> '{}'))), ARRAY[]::TEXT[]),
      COUNT(*) FILTER (WHERE jsonb_typeof(kv.val) <> 'string' OR NULLIF(btrim(kv.val #>> '{}'), '') IS NULL),
      COALESCE(pg_catalog.jsonb_object_agg(upper(btrim(kv.key)), upper(btrim(kv.val #>> '{}'))), '{}'::jsonb)
    INTO v_raw_pairs_cnt, v_distinct_pair_keys, v_distinct_pair_vals, v_non_scalar_vals, v_canonical_pairs
    FROM pg_catalog.jsonb_each(v_structured -> 'pairs') AS kv(key, val);

    IF v_non_scalar_vals > 0 THEN
      RAISE EXCEPTION 'match_following pairs values must be non-empty JSON strings (R6-MED-01)' USING ERRCODE = 'NP400';
    END IF;
    IF v_raw_pairs_cnt <> cardinality(v_distinct_pair_keys) THEN
      RAISE EXCEPTION 'match_following contains colliding normalized left keys' USING ERRCODE = 'NP400';
    END IF;
    IF v_raw_pairs_cnt <> cardinality(v_distinct_pair_vals) THEN
      RAISE EXCEPTION 'match_following requires unique right-side target values (bijection violated)' USING ERRCODE = 'NP400';
    END IF;
    IF NOT (v_distinct_pair_keys <@ v_norm_opts AND v_norm_opts <@ v_distinct_pair_keys) THEN
      RAISE EXCEPTION 'match_following normalized keys must equal left option_labels 1-to-1' USING ERRCODE = 'NP400';
    END IF;
    IF NOT (v_distinct_pair_vals <@ v_norm_right AND v_norm_right <@ v_distinct_pair_vals) THEN
      RAISE EXCEPTION 'match_following normalized values must match independent right_labels domain 1-to-1 (R4-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
    v_labels := ARRAY[]::TEXT[];
    v_structured := pg_catalog.jsonb_build_object('pairs', v_canonical_pairs, 'right_labels', to_jsonb(v_norm_right));
  ELSIF p_question_type = 'sequence_ordering' THEN
    -- R7-NEW-03 Strict JSON string element enforcement on structured_answer.sequence (never coerce numbers/booleans via jsonb_array_elements_text)
    IF cardinality(v_norm_opts) < 2 THEN RAISE EXCEPTION 'sequence_ordering requires >=2 options' USING ERRCODE = 'NP400'; END IF;
    IF (v_structured ? 'sequence') THEN
      IF jsonb_typeof(v_structured -> 'sequence') <> 'array' OR pg_catalog.jsonb_array_length(v_structured -> 'sequence') = 0 THEN
        RAISE EXCEPTION 'sequence_ordering structured_answer.sequence must be a non-empty JSON string array (R7-NEW-03)' USING ERRCODE = 'NP400';
      END IF;
      SELECT
        COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string' OR NULLIF(btrim(el #>> '{}'), '') IS NULL),
        COALESCE(array_agg(upper(btrim(el #>> '{}')) ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_seq_cnt, v_seq_labels
      FROM pg_catalog.jsonb_array_elements(v_structured -> 'sequence') WITH ORDINALITY AS s(el, ord);
      IF v_non_str_seq_cnt > 0 THEN
        RAISE EXCEPTION 'sequence_ordering elements must be non-empty JSON strings (R7-NEW-03)' USING ERRCODE = 'NP400';
      END IF;
    ELSE
      v_seq_labels := v_labels;
    END IF;
    IF cardinality(v_seq_labels) <> cardinality(v_norm_opts)
       OR NOT (v_seq_labels <@ v_norm_opts AND v_norm_opts <@ v_seq_labels)
       OR (SELECT COUNT(DISTINCT x) FROM unnest(v_seq_labels) x) <> cardinality(v_seq_labels) THEN
      RAISE EXCEPTION 'sequence_ordering requires exact 1-to-1 permutation' USING ERRCODE = 'NP400';
    END IF;
    v_labels := v_seq_labels;
    v_structured := pg_catalog.jsonb_build_object('sequence', to_jsonb(v_seq_labels));
  ELSIF p_question_type = 'numerical' THEN
    v_num_raw := NULLIF(btrim(COALESCE(v_structured ->> 'value', '')), '');
    IF v_num_raw IS NULL OR v_num_raw !~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$' OR abs(v_num_raw::NUMERIC) > 1e15 THEN
      RAISE EXCEPTION 'numerical requires valid finite structured_answer.value' USING ERRCODE = 'NP400';
    END IF;
    v_labels := ARRAY[]::TEXT[];
    v_structured := pg_catalog.jsonb_build_object('value', v_num_raw::NUMERIC, 'tolerance', p_tolerance);
  END IF;

  RETURN pg_catalog.jsonb_build_object('labels', to_jsonb(v_labels), 'structured_answer', v_structured);
END;
$$;
REVOKE ALL ON FUNCTION public._assert_question_bundle_valid(
  public.question_type, TEXT, public.content_status, public.verification_status, NUMERIC, NUMERIC, NUMERIC, TEXT[], TEXT[], JSONB, BOOLEAN, INTEGER, TEXT[]
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_save_question_bundle(
  p_question_id UUID, p_question JSONB, p_options JSONB, p_answer_key JSONB,
  p_pyq JSONB DEFAULT NULL, p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_q_id UUID := COALESCE(p_question_id, gen_random_uuid());
  v_is_update BOOLEAN := (p_question_id IS NOT NULL);
  v_payload_sha256 TEXT; v_existing_state TEXT; v_existing_hash TEXT; v_existing_resp JSONB;
  v_q_type public.question_type; v_marks NUMERIC(5,2); v_neg_marks NUMERIC(5,2); v_tolerance NUMERIC(8,4);
  v_status public.content_status; v_ver_status public.verification_status;
  v_source_type TEXT; v_stem TEXT; v_paper_id UUID;
  v_opt_labels TEXT[] := ARRAY[]::TEXT[]; v_raw_labels TEXT[] := ARRAY[]::TEXT[];
  v_q_right_labels TEXT[] := NULL; v_key_right_labels TEXT[] := NULL;
  v_right_labels TEXT[] := ARRAY[]::TEXT[]; v_final_right_labels TEXT[] := NULL;
  v_non_str_cnt INTEGER := 0; v_norm_stem TEXT; v_dup_q_exists BOOLEAN := FALSE;
  v_validated JSONB; v_final_labels TEXT[]; v_final_structured JSONB;
  v_pyq_year INTEGER; v_has_pyq_attempts BOOLEAN := FALSE; v_opt JSONB; v_resp JSONB;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_idempotency_key IS NOT NULL THEN
    v_payload_sha256 := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
      pg_catalog.jsonb_build_object(
        'question_id', p_question_id, 'question', COALESCE(p_question, '{}'::jsonb),
        'options', COALESCE(p_options, '[]'::jsonb), 'answer_key', COALESCE(p_answer_key, '{}'::jsonb), 'pyq', p_pyq
      )::text, 'UTF8'
    )), 'hex');
    INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
    VALUES (v_actor_id, 'admin_save_question_bundle', p_idempotency_key, v_payload_sha256, 'in_progress', pg_catalog.now() + interval '30 days')
    ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_existing_state;
    IF NOT FOUND THEN
      SELECT state, payload_sha256, response_jsonb INTO v_existing_state, v_existing_hash, v_existing_resp
      FROM public.admin_rpc_idempotency WHERE actor_id = v_actor_id AND operation_name = 'admin_save_question_bundle' AND batch_id = p_idempotency_key;
      IF NOT FOUND THEN RAISE EXCEPTION 'Retry required' USING ERRCODE = '40001'; END IF;
      IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Idempotency conflict' USING ERRCODE = 'NP409'; END IF;
      IF v_existing_state = 'completed' THEN RETURN v_existing_resp; END IF;
      RAISE EXCEPTION 'Concurrent save in progress' USING ERRCODE = '55P03';
    END IF;
  END IF;

  BEGIN
    v_stem := NULLIF(btrim(COALESCE(p_question ->> 'stem', '')), '');
    IF v_stem IS NULL THEN RAISE EXCEPTION 'Stem required' USING ERRCODE = 'NP400'; END IF;
    v_paper_id := (p_question ->> 'paper_id')::UUID;
    v_q_type := (p_question ->> 'question_type')::public.question_type;
    v_marks := COALESCE((p_question ->> 'marks')::NUMERIC, 2.00);
    v_neg_marks := COALESCE((p_question ->> 'negative_marks')::NUMERIC, 0.00);
    v_tolerance := COALESCE((p_question ->> 'numerical_tolerance')::NUMERIC, 0.00);
    v_status := COALESCE((p_question ->> 'status')::public.content_status, 'draft'::public.content_status);
    v_ver_status := COALESCE((p_question ->> 'verification_status')::public.verification_status, 'pending_official_notification'::public.verification_status);
    v_source_type := COALESCE(NULLIF(p_question ->> 'source_type', ''), 'admin_created');
    v_pyq_year := CASE WHEN p_pyq IS NOT NULL THEN (p_pyq ->> 'exam_year')::INTEGER ELSE NULL END;

    -- R6-MED-01 + R7-NEW-02 Strict JSON contract:
    --   * Omitted key (NOT (obj ? key)) = optional field omitted
    --   * Explicit key present with JSON null / non-array OR non-string element = INVALID -> NP400!
    IF p_options IS NULL OR jsonb_typeof(p_options) <> 'array' THEN
      RAISE EXCEPTION 'p_options must be a JSON array' USING ERRCODE = 'NP400';
    END IF;
    SELECT COUNT(*) FILTER (WHERE jsonb_typeof(o) <> 'object' OR jsonb_typeof(o -> 'option_label') <> 'string'),
           COALESCE(array_agg(o ->> 'option_label' ORDER BY COALESCE((o ->> 'sort_order')::INTEGER, 1)), ARRAY[]::TEXT[])
    INTO v_non_str_cnt, v_opt_labels FROM pg_catalog.jsonb_array_elements(p_options) AS o;
    IF v_non_str_cnt > 0 THEN
      RAISE EXCEPTION 'All option_label entries must be JSON strings (R6-MED-01)' USING ERRCODE = 'NP400';
    END IF;

    IF (p_answer_key ? 'correct_option_labels') THEN
      IF jsonb_typeof(p_answer_key -> 'correct_option_labels') <> 'array' THEN
        RAISE EXCEPTION 'correct_option_labels must be a JSON array (explicit JSON null/scalar rejected) (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_raw_labels FROM pg_catalog.jsonb_array_elements(p_answer_key -> 'correct_option_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'correct_option_labels elements must be JSON strings (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;

    -- R5-HIGH-02 + R6-MED-01 + R7-NEW-02: Strict non-null JSON array & JSON string enforcement for match_right_labels / right_labels
    IF (p_question ? 'match_right_labels') THEN
      IF jsonb_typeof(p_question -> 'match_right_labels') <> 'array' THEN
        RAISE EXCEPTION 'question.match_right_labels must be a JSON array (explicit JSON null/scalar rejected) (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_q_right_labels FROM pg_catalog.jsonb_array_elements(p_question -> 'match_right_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'question.match_right_labels elements must be JSON strings (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    IF (p_answer_key ? 'right_labels') THEN
      IF jsonb_typeof(p_answer_key -> 'right_labels') <> 'array' THEN
        RAISE EXCEPTION 'answer_key.right_labels must be a JSON array (explicit JSON null/scalar rejected) (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_key_right_labels FROM pg_catalog.jsonb_array_elements(p_answer_key -> 'right_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'answer_key.right_labels elements must be JSON strings (R7-NEW-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    IF v_q_right_labels IS NOT NULL AND v_key_right_labels IS NOT NULL THEN
      IF ARRAY(SELECT upper(btrim(x)) FROM unnest(v_q_right_labels) x ORDER BY 1)
         IS DISTINCT FROM ARRAY(SELECT upper(btrim(y)) FROM unnest(v_key_right_labels) y ORDER BY 1) THEN
        RAISE EXCEPTION 'match_right_labels mismatch between question and answer_key (R5-HIGH-02)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    v_right_labels := COALESCE(v_q_right_labels, v_key_right_labels, ARRAY[]::TEXT[]);

    v_validated := public._assert_question_bundle_valid(
      v_q_type, v_source_type, v_status, v_ver_status, v_marks, v_neg_marks, v_tolerance,
      v_opt_labels, v_raw_labels, p_answer_key -> 'structured_answer', (p_pyq IS NOT NULL), v_pyq_year, v_right_labels
    );
  EXCEPTION
    WHEN SQLSTATE 'NP400' THEN RAISE;
    WHEN invalid_text_representation OR numeric_value_out_of_range OR not_null_violation THEN
      RAISE EXCEPTION 'Invalid scalar input in question bundle' USING ERRCODE = 'NP400';
  END;

  SELECT COALESCE(array_agg(x), ARRAY[]::TEXT[]) INTO v_final_labels FROM pg_catalog.jsonb_array_elements_text(v_validated -> 'labels') AS x;
  v_final_structured := v_validated -> 'structured_answer';
  v_final_right_labels := CASE
    WHEN v_q_type = 'match_following' AND jsonb_typeof(v_final_structured -> 'right_labels') = 'array'
    THEN ARRAY(SELECT rl FROM pg_catalog.jsonb_array_elements_text(v_final_structured -> 'right_labels') WITH ORDINALITY AS r(rl, ord) ORDER BY ord)
    ELSE NULL
  END;

  -- R6-CRIT-01 Canonical Lock Order: Identity Advisory Lock FIRST -> Class 3 Row Locks
  IF v_status <> 'archived'::public.content_status THEN
    v_norm_stem := lower(pg_catalog.regexp_replace(btrim(v_stem), '\s+', ' ', 'g'));
    PERFORM public._acquire_question_identity_lock(v_paper_id, v_q_type, v_stem);
    SELECT EXISTS (
      SELECT 1 FROM public.questions eq
      WHERE eq.id <> v_q_id
        AND eq.paper_id = v_paper_id
        AND eq.question_type = v_q_type
        AND eq.status <> 'archived'::public.content_status
        AND lower(pg_catalog.regexp_replace(btrim(eq.stem), '\s+', ' ', 'g')) = v_norm_stem
    ) INTO v_dup_q_exists;
    IF v_dup_q_exists THEN
      RAISE EXCEPTION 'Duplicate active question for paper/question_type/stem (R6-CRIT-01)' USING ERRCODE = 'NP409';
    END IF;
  END IF;

  IF v_is_update THEN
    PERFORM 1 FROM public.questions WHERE id = v_q_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Question % not found', v_q_id USING ERRCODE = 'NP400'; END IF;
    PERFORM 1 FROM public.previous_year_questions WHERE question_id = v_q_id ORDER BY question_id ASC FOR UPDATE;
    PERFORM 1 FROM public.question_options WHERE question_id = v_q_id ORDER BY question_id ASC, id ASC FOR UPDATE;
    PERFORM 1 FROM public.question_answer_keys WHERE question_id = v_q_id ORDER BY question_id ASC FOR UPDATE;
    IF v_source_type <> 'official_pyq' THEN
      SELECT EXISTS (SELECT 1 FROM public.pyq_attempts WHERE question_id = v_q_id) INTO v_has_pyq_attempts;
      IF v_has_pyq_attempts THEN RAISE EXCEPTION 'Cannot downgrade official_pyq with pyq_attempts' USING ERRCODE = 'NP400'; END IF;
      DELETE FROM public.previous_year_questions WHERE question_id = v_q_id;
    END IF;
  END IF;

  INSERT INTO public.questions (
    id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id,
    question_type, source_type, stem, secondary_stem, passage_text, match_right_labels, difficulty_level,
    marks, negative_marks, evaluation_mode, numerical_tolerance, explanation,
    duplicated_from_id, language, source_reference, verification_status, status, created_by
  )
  VALUES (
    v_q_id, NULLIF(p_question ->> 'question_bank_id', '')::UUID, NULLIF(p_question ->> 'exam_cycle_id', '')::UUID,
    v_paper_id, NULLIF(p_question ->> 'subject_id', '')::UUID, NULLIF(p_question ->> 'unit_id', '')::UUID,
    NULLIF(p_question ->> 'topic_id', '')::UUID, NULLIF(p_question ->> 'subtopic_id', '')::UUID,
    v_q_type, v_source_type, v_stem, NULLIF(p_question ->> 'secondary_stem', ''), NULLIF(p_question ->> 'passage_text', ''), v_final_right_labels,
    COALESCE(NULLIF(p_question ->> 'difficulty_level', ''), 'moderate'),
    v_marks, v_neg_marks, COALESCE(NULLIF(p_question ->> 'evaluation_mode', ''), 'all_or_nothing'),
    v_tolerance, NULL, NULLIF(p_question ->> 'duplicated_from_id', '')::UUID,
    COALESCE(NULLIF(p_question ->> 'language', ''), 'English'), NULLIF(p_question ->> 'source_reference', ''),
    v_ver_status, v_status, v_actor_id
  )
  ON CONFLICT (id) DO UPDATE SET
    question_bank_id = EXCLUDED.question_bank_id, exam_cycle_id = EXCLUDED.exam_cycle_id,
    paper_id = EXCLUDED.paper_id, subject_id = EXCLUDED.subject_id, unit_id = EXCLUDED.unit_id,
    topic_id = EXCLUDED.topic_id, subtopic_id = EXCLUDED.subtopic_id, question_type = EXCLUDED.question_type,
    source_type = EXCLUDED.source_type, stem = EXCLUDED.stem, secondary_stem = EXCLUDED.secondary_stem,
    passage_text = EXCLUDED.passage_text, match_right_labels = EXCLUDED.match_right_labels, difficulty_level = EXCLUDED.difficulty_level,
    marks = EXCLUDED.marks, negative_marks = EXCLUDED.negative_marks, evaluation_mode = EXCLUDED.evaluation_mode,
    numerical_tolerance = EXCLUDED.numerical_tolerance, explanation = NULL,
    duplicated_from_id = EXCLUDED.duplicated_from_id, language = EXCLUDED.language,
    source_reference = EXCLUDED.source_reference, verification_status = EXCLUDED.verification_status, status = EXCLUDED.status;

  IF p_pyq IS NOT NULL THEN
    INSERT INTO public.previous_year_questions (
      question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, verified_answer_key
    )
    VALUES (
      v_q_id, NULLIF(p_pyq ->> 'exam_cycle_id', '')::UUID, v_pyq_year,
      NULLIF(p_pyq ->> 'shift_label', ''), NULLIF(p_pyq ->> 'question_paper_code', ''),
      NULLIF(p_pyq ->> 'official_question_number', '')::INTEGER, NULL
    )
    ON CONFLICT (question_id) DO UPDATE SET
      exam_cycle_id = EXCLUDED.exam_cycle_id, exam_year = EXCLUDED.exam_year,
      shift_label = EXCLUDED.shift_label, question_paper_code = EXCLUDED.question_paper_code,
      official_question_number = EXCLUDED.official_question_number, verified_answer_key = NULL;
  END IF;

  DELETE FROM public.question_options WHERE question_id = v_q_id;
  FOR v_opt IN SELECT * FROM pg_catalog.jsonb_array_elements(COALESCE(p_options, '[]'::jsonb))
  LOOP
    INSERT INTO public.question_options (question_id, option_label, option_text, match_pair_key, is_correct, sort_order)
    VALUES (v_q_id, upper(btrim(v_opt ->> 'option_label')), btrim(v_opt ->> 'option_text'), NULL, FALSE, COALESCE((v_opt ->> 'sort_order')::INTEGER, 1));
  END LOOP;

  INSERT INTO public.question_answer_keys (question_id, correct_option_labels, structured_answer, explanation, verified_answer_key)
  VALUES (v_q_id, v_final_labels, v_final_structured, NULLIF(p_answer_key ->> 'explanation', ''), NULLIF(p_answer_key ->> 'verified_answer_key', ''))
  ON CONFLICT (question_id) DO UPDATE SET
    correct_option_labels = EXCLUDED.correct_option_labels, structured_answer = EXCLUDED.structured_answer,
    explanation = EXCLUDED.explanation, verified_answer_key = EXCLUDED.verified_answer_key;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, CASE WHEN v_is_update THEN 'update_question_bundle' ELSE 'create_question_bundle' END,
          'questions', v_q_id, pg_catalog.jsonb_build_object('question_type', v_q_type, 'status', v_status, 'source_type', v_source_type));

  v_resp := pg_catalog.jsonb_build_object('question_id', v_q_id, 'status', v_status);
  IF p_idempotency_key IS NOT NULL THEN
    UPDATE public.admin_rpc_idempotency SET state = 'completed', response_jsonb = v_resp
    WHERE actor_id = v_actor_id AND operation_name = 'admin_save_question_bundle' AND batch_id = p_idempotency_key;
  END IF;
  RETURN v_resp;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_question_status(
  p_question_id UUID, p_status public.content_status, p_verification_status public.verification_status DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_pre RECORD; v_q RECORD; v_key RECORD; v_pyq RECORD; v_opt_labels TEXT[];
  v_right_labels TEXT[] := ARRAY[]::TEXT[]; v_non_str_cnt INTEGER := 0;
  v_eff_ver public.verification_status; v_dup_exists BOOLEAN := FALSE;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;

  -- R6-CRIT-01 Lockless pre-read -> Identity Lock FIRST -> Class 3 Row Locks (deadlock-free canonical order!)
  SELECT paper_id, question_type, stem INTO STRICT v_pre FROM public.questions WHERE id = p_question_id;
  IF p_status <> 'archived'::public.content_status THEN
    PERFORM public._acquire_question_identity_lock(v_pre.paper_id, v_pre.question_type, v_pre.stem);
  END IF;

  SELECT * INTO STRICT v_q FROM public.questions WHERE id = p_question_id FOR UPDATE;
  IF (v_q.paper_id IS DISTINCT FROM v_pre.paper_id) OR (v_q.question_type IS DISTINCT FROM v_pre.question_type)
     OR (lower(pg_catalog.regexp_replace(btrim(v_q.stem), '\s+', ' ', 'g')) IS DISTINCT FROM lower(pg_catalog.regexp_replace(btrim(v_pre.stem), '\s+', ' ', 'g'))) THEN
    RAISE EXCEPTION 'Concurrent question identity edit detected; retry' USING ERRCODE = '40001';
  END IF;

  IF p_status <> 'archived'::public.content_status THEN
    SELECT EXISTS (
      SELECT 1 FROM public.questions eq
      WHERE eq.id <> p_question_id AND eq.paper_id = v_q.paper_id AND eq.question_type = v_q.question_type
        AND eq.status <> 'archived'::public.content_status
        AND lower(pg_catalog.regexp_replace(btrim(eq.stem), '\s+', ' ', 'g')) = lower(pg_catalog.regexp_replace(btrim(v_q.stem), '\s+', ' ', 'g'))
    ) INTO v_dup_exists;
    IF v_dup_exists THEN
      RAISE EXCEPTION 'Cannot activate/unarchive duplicate active question identity (R6-CRIT-01)' USING ERRCODE = 'NP409';
    END IF;
  END IF;

  SELECT * INTO v_pyq FROM public.previous_year_questions WHERE question_id = p_question_id ORDER BY question_id ASC FOR UPDATE;
  SELECT COALESCE(array_agg(option_label ORDER BY sort_order ASC, id ASC), ARRAY[]::TEXT[])
  INTO v_opt_labels FROM (SELECT option_label, sort_order, id FROM public.question_options WHERE question_id = p_question_id ORDER BY question_id ASC, id ASC FOR UPDATE) s;
  SELECT * INTO v_key FROM public.question_answer_keys WHERE question_id = p_question_id FOR UPDATE;
  v_eff_ver := COALESCE(p_verification_status, v_q.verification_status);

  IF p_status = 'published'::public.content_status THEN
    IF v_key.question_id IS NULL THEN RAISE EXCEPTION 'Answer key required' USING ERRCODE = 'NP400'; END IF;
    IF v_q.match_right_labels IS NOT NULL THEN
      v_right_labels := v_q.match_right_labels;
    ELSIF jsonb_typeof(v_key.structured_answer -> 'right_labels') = 'array' THEN
      SELECT COUNT(*) FILTER (WHERE jsonb_typeof(el) <> 'string'), COALESCE(array_agg(el #>> '{}' ORDER BY ord), ARRAY[]::TEXT[])
      INTO v_non_str_cnt, v_right_labels
      FROM pg_catalog.jsonb_array_elements(v_key.structured_answer -> 'right_labels') WITH ORDINALITY AS t(el, ord);
      IF v_non_str_cnt > 0 THEN
        RAISE EXCEPTION 'right_labels elements must be JSON strings (R6-MED-01)' USING ERRCODE = 'NP400';
      END IF;
    END IF;
    PERFORM public._assert_question_bundle_valid(
      v_q.question_type, v_q.source_type, p_status, v_eff_ver, v_q.marks, v_q.negative_marks, v_q.numerical_tolerance,
      v_opt_labels, v_key.correct_option_labels, v_key.structured_answer, (v_pyq.question_id IS NOT NULL), v_pyq.exam_year, v_right_labels
    );
  END IF;

  UPDATE public.questions SET status = p_status, verification_status = v_eff_ver WHERE id = p_question_id;
  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'set_question_status', 'questions', p_question_id,
          pg_catalog.jsonb_build_object('status', p_status, 'verification_status', v_eff_ver));
  RETURN pg_catalog.jsonb_build_object('question_id', p_question_id, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_archive_question(p_question_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.questions WHERE id = p_question_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question % not found', p_question_id USING ERRCODE = 'NP400'; END IF;
  UPDATE public.questions SET status = 'archived'::public.content_status WHERE id = p_question_id;
  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'archive_question', 'questions', p_question_id, '{"status":"archived"}'::jsonb);
  RETURN pg_catalog.jsonb_build_object('question_id', p_question_id, 'status', 'archived');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_question_bundle(UUID, JSONB, JSONB, JSONB, JSONB, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_question_bundle(UUID, JSONB, JSONB, JSONB, JSONB, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_set_question_status(UUID, public.content_status, public.verification_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_question_status(UUID, public.content_status, public.verification_status) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_archive_question(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_archive_question(UUID) TO authenticated;

-- ============================================================================
-- ============================================================================
-- 2.3C Bounded Server-Authoritative Batch Importer (R5-HIGH-01 Closed)
-- ============================================================================
ALTER TABLE public.question_import_jobs
  ADD COLUMN IF NOT EXISTS server_submitted_rows INTEGER NOT NULL DEFAULT 0 CHECK (server_submitted_rows >= 0),
  ADD COLUMN IF NOT EXISTS server_failed_rows INTEGER NOT NULL DEFAULT 0 CHECK (server_failed_rows >= 0),
  ADD COLUMN IF NOT EXISTS server_duplicate_rows INTEGER NOT NULL DEFAULT 0 CHECK (server_duplicate_rows >= 0),
  ADD COLUMN IF NOT EXISTS client_precheck_duplicate_rows INTEGER NOT NULL DEFAULT 0 CHECK (client_precheck_duplicate_rows >= 0),
  ADD COLUMN IF NOT EXISTS client_precheck_invalid_rows INTEGER NOT NULL DEFAULT 0 CHECK (client_precheck_invalid_rows >= 0);

ALTER TABLE public.question_import_errors DROP CONSTRAINT IF EXISTS question_import_errors_source_check;
ALTER TABLE public.question_import_errors
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'server_error';
ALTER TABLE public.question_import_errors
  ADD CONSTRAINT question_import_errors_source_check
  CHECK (source IN ('server_error', 'server_duplicate', 'client_precheck_invalid', 'client_precheck_duplicate'));

DROP FUNCTION IF EXISTS public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB) RESTRICT;
DROP FUNCTION IF EXISTS public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB) RESTRICT;

CREATE OR REPLACE FUNCTION public._run_question_batch_import(
  p_actor_id UUID, p_operation_name TEXT, p_batch_id UUID, p_target_paper_id UUID,
  p_allow_mixed_papers BOOLEAN, p_format TEXT, p_default_source_type TEXT, p_rows JSONB,
  p_client_duplicate_count INTEGER DEFAULT 0, p_client_invalid_count INTEGER DEFAULT 0,
  p_client_error_rows JSONB DEFAULT '[]'::jsonb, p_client_duplicate_rows JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_max_batch CONSTANT INTEGER := 1000;
  v_submitted_rows INTEGER;
  v_total_original_rows INTEGER;
  v_payload_sha256 TEXT;
  v_claim_state TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_item JSONB;
  v_q_obj JSONB;
  v_row_paper_id UUID;
  v_effective_paper_id UUID;
  v_norm_q_type public.question_type;
  v_norm_stem TEXT;
  v_dup_fingerprint TEXT;
  v_is_dup BOOLEAN := FALSE;
  v_idx INTEGER := 0;
  v_src_row INTEGER;
  v_has_any_src_row BOOLEAN := FALSE;
  v_seen_pre_err_rows INTEGER[] := ARRAY[]::INTEGER[];
  v_seen_pre_dup_rows INTEGER[] := ARRAY[]::INTEGER[];
  v_seen_sub_rows INTEGER[] := ARRAY[]::INTEGER[];
  v_seen_batch_fingerprints TEXT[] := ARRAY[]::TEXT[];
  v_server_imported INTEGER := 0;
  v_server_failed INTEGER := 0;
  v_server_duplicates INTEGER := 0;
  v_precheck_dup INTEGER := COALESCE(p_client_duplicate_count, 0);
  v_precheck_inv INTEGER := COALESCE(p_client_invalid_count, 0);
  v_sanitized_pre_errors JSONB := '[]'::jsonb;
  v_sanitized_pre_dups JSONB := '[]'::jsonb;
  v_server_events JSONB := '[]'::jsonb;
  v_all_logs JSONB;
  v_job_id UUID;
  v_job_status TEXT;
  v_err_schema TEXT; v_err_table TEXT; v_err_constraint TEXT;
  v_e JSONB; v_row_num INTEGER; v_final_resp JSONB;
BEGIN
  IF p_operation_name NOT IN ('bulk_import_bank_questions', 'bulk_import_pyq_questions') THEN
    RAISE EXCEPTION 'Unsupported operation' USING ERRCODE = '42501';
  END IF;
  IF p_batch_id IS NULL OR p_format NOT IN ('csv', 'json') OR p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Invalid p_batch_id, format, or p_rows' USING ERRCODE = 'NP400';
  END IF;
  IF (p_client_error_rows IS NOT NULL AND jsonb_typeof(p_client_error_rows) <> 'array')
     OR (p_client_duplicate_rows IS NOT NULL AND jsonb_typeof(p_client_duplicate_rows) <> 'array') THEN
    RAISE EXCEPTION 'p_client_error_rows and p_client_duplicate_rows must be arrays' USING ERRCODE = 'NP400';
  END IF;

  v_submitted_rows := jsonb_array_length(p_rows);
  IF v_precheck_dup < 0 OR v_precheck_inv < 0 OR v_precheck_dup > v_max_batch OR v_precheck_inv > v_max_batch THEN
    RAISE EXCEPTION 'Precheck counts out of bounds' USING ERRCODE = 'NP400';
  END IF;
  v_total_original_rows := v_submitted_rows + v_precheck_dup + v_precheck_inv;
  IF v_total_original_rows < 1 OR v_total_original_rows > v_max_batch
     OR v_precheck_inv <> jsonb_array_length(COALESCE(p_client_error_rows, '[]'::jsonb))
     OR v_precheck_dup <> jsonb_array_length(COALESCE(p_client_duplicate_rows, '[]'::jsonb)) THEN
    RAISE EXCEPTION 'Batch bounds [1..1000] or client invalid/duplicate receipt array length mismatch (R5-HIGH-01)' USING ERRCODE = 'NP400';
  END IF;
  IF NOT COALESCE(p_allow_mixed_papers, FALSE) AND p_target_paper_id IS NULL THEN
    RAISE EXCEPTION 'p_target_paper_id required' USING ERRCODE = 'NP400';
  END IF;

  -- R5-HIGH-01 (1) Validate client_precheck_invalid receipts: unique 1-based row_number IN [1..total_original_rows]
  FOR v_e IN SELECT * FROM pg_catalog.jsonb_array_elements(COALESCE(p_client_error_rows, '[]'::jsonb))
  LOOP
    IF jsonb_typeof(v_e) <> 'object' THEN RAISE EXCEPTION 'Invalid precheck error object' USING ERRCODE = 'NP400'; END IF;
    BEGIN v_row_num := (v_e ->> 'row_number')::INTEGER;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Invalid precheck error row_number %', v_e ->> 'row_number' USING ERRCODE = 'NP400';
    END;
    IF v_row_num IS NULL OR v_row_num < 1 OR v_row_num > v_total_original_rows THEN
      RAISE EXCEPTION 'Precheck error row_number % out of range [1..%]', v_row_num, v_total_original_rows USING ERRCODE = 'NP400';
    END IF;
    IF v_row_num = ANY(v_seen_pre_err_rows) THEN
      RAISE EXCEPTION 'Duplicate precheck error row_number %', v_row_num USING ERRCODE = 'NP400';
    END IF;
    v_seen_pre_err_rows := array_append(v_seen_pre_err_rows, v_row_num);
    v_sanitized_pre_errors := v_sanitized_pre_errors || pg_catalog.jsonb_build_object(
      'row_number', v_row_num,
      'source', 'client_precheck_invalid',
      'row_summary', left(COALESCE(NULLIF(btrim(v_e ->> 'row_summary'), ''), 'Precheck invalid row'), 120),
      'error_reason', left(COALESCE(NULLIF(btrim(v_e ->> 'error_reason'), ''), 'Client precheck failed'), 200)
    );
  END LOOP;

  -- R5-HIGH-01 (2) Validate client_precheck_duplicate receipts: unique 1-based row_number, IN [1..total_original_rows], disjoint from precheck errors
  FOR v_e IN SELECT * FROM pg_catalog.jsonb_array_elements(COALESCE(p_client_duplicate_rows, '[]'::jsonb))
  LOOP
    IF jsonb_typeof(v_e) <> 'object' THEN RAISE EXCEPTION 'Invalid precheck duplicate object' USING ERRCODE = 'NP400'; END IF;
    BEGIN v_row_num := (v_e ->> 'row_number')::INTEGER;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Invalid precheck duplicate row_number %', v_e ->> 'row_number' USING ERRCODE = 'NP400';
    END;
    IF v_row_num IS NULL OR v_row_num < 1 OR v_row_num > v_total_original_rows THEN
      RAISE EXCEPTION 'Precheck duplicate row_number % out of range [1..%]', v_row_num, v_total_original_rows USING ERRCODE = 'NP400';
    END IF;
    IF v_row_num = ANY(v_seen_pre_dup_rows) THEN
      RAISE EXCEPTION 'Duplicate precheck duplicate row_number %', v_row_num USING ERRCODE = 'NP400';
    END IF;
    IF v_row_num = ANY(v_seen_pre_err_rows) THEN
      RAISE EXCEPTION 'Precheck duplicate row_number % overlaps precheck error row', v_row_num USING ERRCODE = 'NP400';
    END IF;
    v_seen_pre_dup_rows := array_append(v_seen_pre_dup_rows, v_row_num);
    v_sanitized_pre_dups := v_sanitized_pre_dups || pg_catalog.jsonb_build_object(
      'row_number', v_row_num,
      'source', 'client_precheck_duplicate',
      'row_summary', left(COALESCE(NULLIF(btrim(v_e ->> 'row_summary'), ''), 'Precheck duplicate row'), 120),
      'error_reason', left(COALESCE(NULLIF(btrim(v_e ->> 'error_reason'), ''), 'Client precheck skipped duplicate'), 200)
    );
  END LOOP;

  -- R5-HIGH-01 (3) Enforce exact 3-way disjoint partition {submitted} ⊔ {precheck_invalid} ⊔ {precheck_duplicate} = {1..total_original_rows}
  SELECT EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) AS r WHERE (r ? 'source_row_number'))
  INTO v_has_any_src_row;
  IF (v_precheck_inv > 0 OR v_precheck_dup > 0) AND v_submitted_rows > 0 THEN
    IF EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) AS r WHERE NOT (r ? 'source_row_number')) THEN
      RAISE EXCEPTION 'source_row_number required on all submitted rows when precheck duplicates/invalids > 0 (R5-HIGH-01)' USING ERRCODE = 'NP400';
    END IF;
  END IF;

  v_idx := 0;
  FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(p_rows)
  LOOP
    v_idx := v_idx + 1;
    IF v_has_any_src_row THEN
      BEGIN v_src_row := (v_item ->> 'source_row_number')::INTEGER;
      EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
        RAISE EXCEPTION 'Invalid source_row_number on submitted item %', v_idx USING ERRCODE = 'NP400';
      END;
      IF v_src_row IS NULL OR v_src_row < 1 OR v_src_row > v_total_original_rows THEN
        RAISE EXCEPTION 'Submitted source_row_number % out of range [1..%]', v_src_row, v_total_original_rows USING ERRCODE = 'NP400';
      END IF;
      IF v_src_row = ANY(v_seen_sub_rows) THEN
        RAISE EXCEPTION 'Duplicate submitted source_row_number %', v_src_row USING ERRCODE = 'NP400';
      END IF;
      IF v_src_row = ANY(v_seen_pre_err_rows) OR v_src_row = ANY(v_seen_pre_dup_rows) THEN
        RAISE EXCEPTION 'Submitted source_row_number % overlaps precheck invalid/duplicate receipt', v_src_row USING ERRCODE = 'NP400';
      END IF;
      v_seen_sub_rows := array_append(v_seen_sub_rows, v_src_row);
    ELSE
      v_seen_sub_rows := array_append(v_seen_sub_rows, v_idx);
    END IF;
  END LOOP;

  IF pg_catalog.current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'READ COMMITTED required' USING ERRCODE = '40001';
  END IF;
  SET LOCAL lock_timeout = '10s';

  v_payload_sha256 := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      pg_catalog.jsonb_build_object(
        'op', p_operation_name, 'target_paper_id', p_target_paper_id, 'allow_mixed', COALESCE(p_allow_mixed_papers, FALSE),
        'format', p_format, 'default_source_type', p_default_source_type, 'rows', p_rows,
        'dup', v_precheck_dup, 'inv', v_precheck_inv,
        'pre_errors', v_sanitized_pre_errors, 'pre_dups', v_sanitized_pre_dups
      )::text, 'UTF8'
    )), 'hex'
  );

  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (p_actor_id, p_operation_name, p_batch_id, v_payload_sha256, 'in_progress', pg_catalog.now() + interval '30 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;
  IF NOT FOUND THEN
    SELECT state, payload_sha256, response_jsonb INTO v_claim_state, v_existing_hash, v_existing_resp
    FROM public.admin_rpc_idempotency WHERE actor_id = p_actor_id AND operation_name = p_operation_name AND batch_id = p_batch_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Stale snapshot retry required' USING ERRCODE = '40001'; END IF;
    IF v_existing_hash IS DISTINCT FROM v_payload_sha256 THEN RAISE EXCEPTION 'Batch ID reused with different payload' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' THEN RETURN v_existing_resp; END IF;
    RAISE EXCEPTION 'Batch in progress' USING ERRCODE = '55P03';
  END IF;

  v_idx := 0;
  FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(p_rows)
  LOOP
    v_idx := v_idx + 1;
    v_src_row := v_seen_sub_rows[v_idx];
    v_is_dup := FALSE;
    BEGIN
      v_q_obj := COALESCE(v_item -> 'question', '{}'::jsonb);
      BEGIN v_row_paper_id := NULLIF(btrim(COALESCE(v_q_obj ->> 'paper_id', '')), '')::UUID;
      EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Invalid paper_id' USING ERRCODE = 'NP400'; END;
      IF NOT COALESCE(p_allow_mixed_papers, FALSE) THEN
        IF v_row_paper_id IS NOT NULL AND v_row_paper_id <> p_target_paper_id THEN RAISE EXCEPTION 'paper_id mismatch' USING ERRCODE = 'NP400'; END IF;
        v_effective_paper_id := p_target_paper_id;
        v_q_obj := v_q_obj || pg_catalog.jsonb_build_object('paper_id', p_target_paper_id::text);
      ELSE
        IF v_row_paper_id IS NULL THEN RAISE EXCEPTION 'paper_id required' USING ERRCODE = 'NP400'; END IF;
        v_effective_paper_id := v_row_paper_id;
      END IF;

      -- R5-HIGH-01 (4) Real Server-Confirmed Duplicate Detection:
      --   Classifies as server_duplicate whenever normalized (paper_id, question_type, whitespace-collapsed lower(stem))
      --   matches an earlier accepted row in this batch OR an existing non-archived row in public.questions.
      v_norm_stem := lower(pg_catalog.regexp_replace(btrim(COALESCE(v_q_obj ->> 'stem', '')), '\s+', ' ', 'g'));
      BEGIN
        v_norm_q_type := (v_q_obj ->> 'question_type')::public.question_type;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Invalid question_type' USING ERRCODE = 'NP400';
      END;

      IF char_length(v_norm_stem) > 0 THEN
        v_dup_fingerprint := pg_catalog.encode(
          pg_catalog.sha256(pg_catalog.convert_to(
            pg_catalog.jsonb_build_object('paper_id', v_effective_paper_id, 'question_type', v_norm_q_type::text, 'stem', v_norm_stem)::text, 'UTF8'
          )), 'hex'
        );
        -- R6-CRIT-01 Shared identity lock across BOTH importer and admin_save_question_bundle / admin_set_question_status
        PERFORM public._acquire_question_identity_lock(v_effective_paper_id, v_norm_q_type, v_norm_stem);

        v_is_dup := (v_dup_fingerprint = ANY(v_seen_batch_fingerprints)) OR EXISTS (
          SELECT 1 FROM public.questions eq
          WHERE eq.paper_id = v_effective_paper_id
            AND eq.question_type = v_norm_q_type
            AND eq.status <> 'archived'::public.content_status
            AND lower(pg_catalog.regexp_replace(btrim(eq.stem), '\s+', ' ', 'g')) = v_norm_stem
        );
      END IF;

      IF v_is_dup THEN
        v_server_duplicates := v_server_duplicates + 1;
        v_server_events := v_server_events || pg_catalog.jsonb_build_object(
          'row_number', v_src_row, 'source', 'server_duplicate',
          'row_summary', 'Row ' || v_src_row, 'error_reason', 'Server confirmed duplicate question in batch or paper'
        );
      ELSE
        v_q_obj := v_q_obj || pg_catalog.jsonb_build_object('source_type', COALESCE(NULLIF(v_q_obj ->> 'source_type', ''), p_default_source_type), 'status', 'draft');
        PERFORM public.admin_save_question_bundle(
          NULL, v_q_obj, v_item -> 'options', v_item -> 'answer_key',
          CASE WHEN p_operation_name = 'bulk_import_pyq_questions' THEN (v_item -> 'pyq') ELSE NULL END, NULL
        );
        v_server_imported := v_server_imported + 1;
        IF v_dup_fingerprint IS NOT NULL THEN
          v_seen_batch_fingerprints := array_append(v_seen_batch_fingerprints, v_dup_fingerprint);
        END IF;
      END IF;
    EXCEPTION
      WHEN SQLSTATE 'NP409' THEN
        v_server_duplicates := v_server_duplicates + 1;
        v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_duplicate', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Server confirmed duplicate question across concurrent writer');
      WHEN SQLSTATE 'NP400' THEN v_server_failed := v_server_failed + 1;
        v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_error', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Row validation failed');
      WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS v_err_schema = SCHEMA_NAME, v_err_table = TABLE_NAME, v_err_constraint = CONSTRAINT_NAME;
        IF v_err_schema = 'public' AND v_err_table = 'questions' AND v_err_constraint = 'uq_questions_active_normalized_identity' THEN
          v_server_duplicates := v_server_duplicates + 1;
          v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_duplicate', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Unique normalized question identity conflict');
        ELSIF v_err_schema = 'public' AND v_err_table = 'question_options' AND v_err_constraint = 'uq_question_option_label' THEN
          v_server_failed := v_server_failed + 1;
          v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_error', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Duplicate option label');
        ELSE RAISE; END IF;
      WHEN foreign_key_violation THEN
        GET STACKED DIAGNOSTICS v_err_schema = SCHEMA_NAME, v_err_table = TABLE_NAME, v_err_constraint = CONSTRAINT_NAME;
        IF v_err_schema = 'public' AND ((v_err_table = 'questions' AND v_err_constraint IN (
             'questions_paper_id_fkey', 'questions_subject_id_fkey', 'questions_unit_id_fkey',
             'questions_topic_id_fkey', 'questions_subtopic_id_fkey', 'questions_question_bank_id_fkey', 'questions_exam_cycle_id_fkey'
           )) OR (v_err_table = 'previous_year_questions' AND v_err_constraint = 'previous_year_questions_exam_cycle_id_fkey')) THEN
          v_server_failed := v_server_failed + 1;
          v_server_events := v_server_events || pg_catalog.jsonb_build_object('row_number', v_src_row, 'source', 'server_error', 'row_summary', 'Row ' || v_src_row, 'error_reason', 'Referenced entity missing');
        ELSE RAISE; END IF;
      WHEN OTHERS THEN RAISE;
    END;
  END LOOP;

  -- Reconciliation invariant: v_submitted_rows = v_server_imported + v_server_failed + v_server_duplicates
  v_job_status := CASE
    WHEN v_server_imported = 0 AND v_total_original_rows > 0 THEN 'failed'
    WHEN v_server_failed > 0 OR v_server_duplicates > 0 OR v_precheck_inv > 0 OR v_precheck_dup > 0 THEN 'partial'
    ELSE 'completed'
  END;

  v_all_logs := v_sanitized_pre_errors || v_sanitized_pre_dups || v_server_events;

  INSERT INTO public.question_import_jobs (
    actor_id, format, target_paper_id, total_rows, valid_rows, duplicate_rows, invalid_rows, imported_count,
    server_submitted_rows, server_failed_rows, server_duplicate_rows,
    client_precheck_duplicate_rows, client_precheck_invalid_rows, status
  )
  VALUES (
    p_actor_id, p_format, CASE WHEN COALESCE(p_allow_mixed_papers, FALSE) THEN NULL ELSE p_target_paper_id END,
    v_total_original_rows, v_server_imported, v_server_duplicates, v_server_failed, v_server_imported,
    v_submitted_rows, v_server_failed, v_server_duplicates, v_precheck_dup, v_precheck_inv, v_job_status
  )
  RETURNING id INTO v_job_id;

  IF jsonb_array_length(v_all_logs) > 0 THEN
    INSERT INTO public.question_import_errors (job_id, row_number, source, row_summary, error_reason)
    SELECT v_job_id, (e ->> 'row_number')::INTEGER, e ->> 'source', e ->> 'row_summary', e ->> 'error_reason'
    FROM pg_catalog.jsonb_array_elements(v_all_logs) AS e;
  END IF;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (p_actor_id, p_operation_name, 'question_import_jobs', v_job_id,
          pg_catalog.jsonb_build_object('batch_id', p_batch_id, 'total_original_rows', v_total_original_rows,
                                        'server_submitted_rows', v_submitted_rows, 'server_imported_count', v_server_imported,
                                        'server_failed_count', v_server_failed, 'server_duplicate_count', v_server_duplicates,
                                        'client_precheck_duplicate_rows', v_precheck_dup, 'client_precheck_invalid_rows', v_precheck_inv,
                                        'status', v_job_status));

  v_final_resp := pg_catalog.jsonb_build_object(
    'job_id', v_job_id, 'batch_id', p_batch_id, 'status', v_job_status,
    'total_rows', v_total_original_rows, 'server_submitted_rows', v_submitted_rows,
    'imported_count', v_server_imported, 'server_failed_count', v_server_failed,
    'server_duplicate_count', v_server_duplicates,
    'client_precheck_duplicate_rows', v_precheck_dup, 'client_precheck_invalid_rows', v_precheck_inv,
    'errors', v_all_logs
  );

  UPDATE public.admin_rpc_idempotency SET state = 'completed', job_id = v_job_id, response_jsonb = v_final_resp
  WHERE actor_id = p_actor_id AND operation_name = p_operation_name AND batch_id = p_batch_id;
  RETURN v_final_resp;
END;
$$;
REVOKE ALL ON FUNCTION public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, BOOLEAN) RESTRICT;
DROP FUNCTION IF EXISTS public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, BOOLEAN) RESTRICT;

CREATE OR REPLACE FUNCTION public.bulk_import_bank_questions(
  p_batch_id UUID, p_target_paper_id UUID, p_format TEXT, p_source_type TEXT,
  p_rows JSONB DEFAULT '[]'::jsonb, p_duplicate_count INTEGER DEFAULT 0,
  p_invalid_count INTEGER DEFAULT 0, p_error_rows JSONB DEFAULT '[]'::jsonb,
  p_duplicate_rows JSONB DEFAULT '[]'::jsonb, p_allow_mixed_papers BOOLEAN DEFAULT FALSE
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_source_type NOT IN ('verified_practice', 'admin_created', 'curated_learning', 'ai_generated_draft') THEN
    RAISE EXCEPTION 'Invalid bank source_type %', p_source_type USING ERRCODE = 'NP400';
  END IF;
  RETURN public._run_question_batch_import(
    v_actor_id, 'bulk_import_bank_questions', p_batch_id, p_target_paper_id, p_allow_mixed_papers,
    p_format, p_source_type, p_rows, p_duplicate_count, p_invalid_count, p_error_rows, p_duplicate_rows
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.bulk_import_pyq_questions(
  p_batch_id UUID, p_target_paper_id UUID, p_format TEXT,
  p_rows JSONB DEFAULT '[]'::jsonb, p_duplicate_count INTEGER DEFAULT 0,
  p_invalid_count INTEGER DEFAULT 0, p_error_rows JSONB DEFAULT '[]'::jsonb,
  p_duplicate_rows JSONB DEFAULT '[]'::jsonb, p_allow_mixed_papers BOOLEAN DEFAULT FALSE
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_actor_id UUID := auth.uid();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  RETURN public._run_question_batch_import(
    v_actor_id, 'bulk_import_pyq_questions', p_batch_id, p_target_paper_id, p_allow_mixed_papers,
    p_format, 'official_pyq', p_rows, p_duplicate_count, p_invalid_count, p_error_rows, p_duplicate_rows
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) TO authenticated;
REVOKE ALL ON FUNCTION public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) TO authenticated;

-- Extend admin_rpc_idempotency CHECK to support question banks, mock authoring/release & material RPCs cleanly
ALTER TABLE public.admin_rpc_idempotency DROP CONSTRAINT IF EXISTS admin_rpc_idempotency_operation_name_check;
ALTER TABLE public.admin_rpc_idempotency ADD CONSTRAINT admin_rpc_idempotency_operation_name_check CHECK (
  operation_name IN (
    'admin_save_question_bundle', 'bulk_import_bank_questions', 'bulk_import_pyq_questions',
    'admin_create_question_bank',
    'admin_save_mock_bundle', 'admin_set_mock_status', 'admin_archive_mock', 'admin_release_mock_answers', 'clone_mock_test',
    'admin_save_study_material', 'admin_delete_study_material'
  )
);

-- Hardened question_banks creation RPC (B3-F04 — eliminates direct authenticated table INSERT)
DROP FUNCTION IF EXISTS public.admin_create_question_bank(UUID, UUID, TEXT, TEXT, public.content_status, UUID) RESTRICT;
CREATE OR REPLACE FUNCTION public.admin_create_question_bank(
  p_paper_id UUID,
  p_unit_id UUID DEFAULT NULL,
  p_title TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_status public.content_status DEFAULT 'draft'::public.content_status,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS public.question_banks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor_id      UUID := auth.uid();
  v_op_name       TEXT := 'admin_create_question_bank';
  v_batch_id      UUID := p_idempotency_key;
  v_title         TEXT := NULLIF(btrim(COALESCE(p_title, '')), '');
  v_desc          TEXT := NULLIF(btrim(COALESCE(p_description, '')), '');
  v_status        public.content_status := COALESCE(p_status, 'draft'::public.content_status);
  v_payload_hash  TEXT;
  v_claim_state   TEXT;
  v_existing_hash TEXT;
  v_existing_resp JSONB;
  v_bank          public.question_banks%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
  IF p_paper_id IS NULL OR v_title IS NULL OR v_batch_id IS NULL THEN
    RAISE EXCEPTION 'p_paper_id, non-empty p_title, and p_idempotency_key are required' USING ERRCODE = 'NP400';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.papers WHERE id = p_paper_id) THEN
    RAISE EXCEPTION 'Referenced paper not found' USING ERRCODE = 'NP400';
  END IF;
  IF p_unit_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.syllabus_units WHERE id = p_unit_id AND paper_id = p_paper_id
  ) THEN
    RAISE EXCEPTION 'Referenced syllabus unit does not belong to paper' USING ERRCODE = 'NP400';
  END IF;

  v_payload_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      p_paper_id::text || '|' || COALESCE(p_unit_id::text, '') || '|' || v_title || '|' || COALESCE(v_desc, '') || '|' || v_status::text,
      'UTF8'
    )),
    'hex'
  );

  INSERT INTO public.admin_rpc_idempotency (actor_id, operation_name, batch_id, payload_sha256, state, expires_at)
  VALUES (v_actor_id, v_op_name, v_batch_id, v_payload_hash, 'in_progress', pg_catalog.clock_timestamp() + interval '7 days')
  ON CONFLICT (actor_id, operation_name, batch_id) DO NOTHING RETURNING state INTO v_claim_state;

  IF NOT FOUND THEN
    SELECT state, payload_sha256, response_jsonb INTO v_claim_state, v_existing_hash, v_existing_resp
    FROM public.admin_rpc_idempotency
    WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;
    IF v_existing_hash IS DISTINCT FROM v_payload_hash THEN RAISE EXCEPTION 'Idempotency mismatch' USING ERRCODE = 'NP409'; END IF;
    IF v_claim_state = 'completed' AND (v_existing_resp ? 'id') THEN
      SELECT * INTO v_bank FROM public.question_banks WHERE id = (v_existing_resp ->> 'id')::UUID;
      IF FOUND THEN RETURN v_bank; END IF;
    END IF;
    RAISE EXCEPTION 'Concurrent question bank create in progress' USING ERRCODE = '55P03';
  END IF;

  INSERT INTO public.question_banks (paper_id, unit_id, title, description, status, created_by)
  VALUES (p_paper_id, p_unit_id, v_title, v_desc, v_status, v_actor_id)
  RETURNING * INTO v_bank;

  INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_actor_id, 'create_record', 'question_banks', v_bank.id, pg_catalog.jsonb_build_object('status', v_bank.status::text, 'paper_id', p_paper_id::text));

  UPDATE public.admin_rpc_idempotency
  SET state = 'completed', response_jsonb = pg_catalog.jsonb_build_object('id', v_bank.id)
  WHERE actor_id = v_actor_id AND operation_name = v_op_name AND batch_id = v_batch_id;

  RETURN v_bank;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_create_question_bank(UUID, UUID, TEXT, TEXT, public.content_status, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_question_bank(UUID, UUID, TEXT, TEXT, public.content_status, UUID) TO authenticated;
ALTER FUNCTION public.admin_create_question_bank(UUID, UUID, TEXT, TEXT, public.content_status, UUID) OWNER TO netprep_definer_owner;

-- Safe 26-column SELECT on public.questions (preserves student question presentation; tolerance/explanation stay revoked)
GRANT SELECT (
  id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id,
  question_type, source_type, stem, secondary_stem, passage_text, match_right_labels, difficulty_level,
  marks, negative_marks, evaluation_mode, duplicated_from_id, language, source_reference,
  verification_status, status, created_by, created_at, updated_at
) ON TABLE public.questions TO authenticated;

-- Conditional Candidate B ownership (PROP-OWN-01)
ALTER FUNCTION public._acquire_question_identity_lock(UUID, public.question_type, TEXT) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.admin_list_questions_with_keys(TEXT, UUID, public.content_status, UUID[], INTEGER, INTEGER) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.admin_save_question_bundle(UUID, JSONB, JSONB, JSONB, JSONB, UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.admin_set_question_status(UUID, public.content_status, public.verification_status) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.admin_archive_question(UUID) OWNER TO netprep_definer_owner;
ALTER FUNCTION public._run_question_batch_import(UUID, TEXT, UUID, UUID, BOOLEAN, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.bulk_import_bank_questions(UUID, UUID, TEXT, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) OWNER TO netprep_definer_owner;
ALTER FUNCTION public.bulk_import_pyq_questions(UUID, UUID, TEXT, JSONB, INTEGER, INTEGER, JSONB, JSONB, BOOLEAN) OWNER TO netprep_definer_owner;