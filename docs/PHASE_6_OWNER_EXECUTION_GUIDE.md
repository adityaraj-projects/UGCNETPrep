# NETPrep – Phase 6 Owner SQL Verification Guide

**Target Supabase Project:** `rafoyxeodoawqbdhfdgb` (`https://rafoyxeodoawqbdhfdgb.supabase.co`)  
**Source Script:** [PHASE_6_MULTI_USER_SECURITY_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md) (`origin/main` SHA `55edf01188b4cfc1da84179a6d6ae3a2b6a94448`)  
**Readiness Audit:** [PHASE_6_FINAL_SQL_EXECUTION_READINESS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_FINAL_SQL_EXECUTION_READINESS.md) (`SAFE WITH CONDITIONS`)  
**Live Database Action:** **NOT EXECUTED** — Zero SQL has been run against live Supabase and zero production data, schema objects, RLS policies, migrations, or application files have been modified.

---

## Status Classification & Strict Execution Gate

Status definitions used strictly across this document:
- **`VERIFIED`**: Directly established by available evidence (including completed expected-versus-actual verification).
- **`PENDING`**: Requires owner execution, comparison, or testing.
- **`BLOCKED`**: A prerequisite has failed or remains unresolved.
- **`NOT TESTED`**: No actual test has been performed.

Also note the four distinct verification stages in this workflow:
1. **Object Inventory:** Listing what currently exists in PostgreSQL system catalogs (`pg_tables`, `pg_proc`, `pg_policies`, etc.).
2. **Exact Expected-versus-Actual Comparison:** Query-level comparison against expected names, signatures, ACLs, and seed values (`Check 1C-Q6`, `Check 1C-Q7`, `Check 1C-Q8`, `Check 2B`).
3. **Manual Migration Review:** Line-by-line review of exported catalog DDL/expressions (`pg_get_functiondef`, `pg_policies`, `pg_constraint`, `0014` data-scrub state) against `supabase/migrations/0001`–`0018`.
4. **Independently Verified Result:** Achieved only after owner execution and exact reconciliation confirm zero discrepancies.

| Verification Layer | Current Status | Gate Rule |
|---|---|---|
| Local migrations `0001`–`0018` & `PHASE_6_MULTI_USER_SECURITY_REPORT.md` static audit | **`VERIFIED`** | Audited directly from repo files; `7` `DO $$` blocks and `11` negative assertions preserved intact. |
| Check 1A (Migration Ledger), Check 1B (Smoke Check), Check 1C (15-Category Reconciliation) | **`PENDING`** | Requires read-only owner execution, expected-vs-actual checks, and manual migration review. |
| Check 2A/2B (Exact Seed Verification), Check 3 (15-Category Pre-Execution Residue Check) | **`PENDING`** | Requires read-only owner execution; all seed checks must match and all 15 residue counts must equal `0`. |
| `STEP A` (Real Admin `hackeraddi2003@gmail.com` inspection) | **`PENDING`** | Read-only check separated from `STEP B` synthetic fixtures. |
| `STEP B` (PostgreSQL SQL Editor Role/Claim Simulation) | **`BLOCKED`** | Remains **`BLOCKED`** until **every** prerequisite in Section 5 is independently **`VERIFIED`**. |
| Live GoTrue Auth, Real `Student A`/`Student B`/`Admin` PostgREST JWT & Private Storage Tests | **`NOT TESTED`** | Phase 6 security is **not** fully verified until real HTTP/JWT/Storage tests pass. |

> [!CAUTION]
> **Non-Negotiable Safety Rules**
> - **Never** paste `service_role` keys, database passwords, or JWT secrets into client code, `.env`, or Git commits.
> - **Never** treat an owner statement, an incomplete ledger, or an unverified inventory query as proof of schema reconciliation.
> - **Never** treat Check 1B (Selected-Object Smoke Check) as comprehensive verification of `0001`–`0018`.
> - **Never** blindly rerun migrations `0001`–`0018` or `0007_seed_initial_framework.sql` without exact schema reconciliation (`0002`–`0006`, `0008`–`0014`, `0016` contain non-idempotent `CREATE TRIGGER` / `CREATE POLICY` DDL and `0014` runs one-time data scrubbing).
> - **Never** execute Pre-Flight checks, `STEP A`, and `STEP B` in a single SQL Editor **Run** click: Supabase SQL Editor displays only the final statement's grid (`ROLLBACK;` hides earlier `SELECT` outputs).

---

## 1. Migration Verification & Complete Schema Reconciliation (`0001`–`0018`, Read-Only)

All 18 migration files (`0001_extensions_and_types.sql` through `0018_phase6_audit_remediation.sql`) exist locally under [supabase/migrations/](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations).

### Check 1A — Migration History Ledger
```sql
SELECT version, name
FROM supabase_migrations.schema_migrations
ORDER BY version ASC;
```
- **Match:** Versions `0001` through `0018` appear in order, ending with `0018`.
- **Mismatch / Incomplete / Unavailable:** **`STEP B` is `BLOCKED`**. An incomplete ledger does not prove objects are missing, nor does manual confirmation prove objects match; complete full reconciliation in **Check 1C** against migrations `0001`–`0018` before continuing.

### Check 1B — Selected-Object Smoke Check Only (Crash-Safe)
> **Scope Limit:** Check 1B inspects only **17 selected smoke targets** and is **never sufficient alone** to verify `0001`–`0018`. All checks use `to_regclass()`, `to_regprocedure()`, `pg_attribute`, and `pg_roles` so missing relations/columns return `false` safely without aborting the query.

```sql
SELECT
  to_regclass('public.profiles') IS NOT NULL AS smoke_0002_profiles,
  to_regclass('public.user_roles') IS NOT NULL AS smoke_0002_user_roles,
  to_regclass('public.exam_cycles') IS NOT NULL AS smoke_0003_exam_cycles,
  to_regclass('public.papers') IS NOT NULL AS smoke_0003_papers,
  to_regclass('public.question_answer_keys') IS NOT NULL AS smoke_0010_answer_keys,
  to_regclass('public.practice_sessions') IS NOT NULL AS smoke_0012_practice_sessions,
  to_regclass('public.mock_tests') IS NOT NULL AS smoke_0004_mock_tests,
  to_regclass('public.mock_test_sections') IS NOT NULL AS smoke_0016_mock_sections,
  EXISTS (
    SELECT 1
    FROM pg_trigger t
    WHERE to_regclass('public.mock_tests') IS NOT NULL
      AND t.tgrelid = to_regclass('public.mock_tests')
      AND t.tgname = 'trg_guard_mock_test_immutability'
  ) AS smoke_0016_immutability_trigger,
  COALESCE((
    SELECT NOT has_column_privilege(r.rolname, c.oid, a.attnum, 'SELECT')
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    JOIN pg_roles r ON r.rolname = 'authenticated'
    WHERE n.nspname = 'public'
      AND c.relname = 'questions'
      AND a.attname = 'explanation'
      AND NOT a.attisdropped
  ), FALSE) AS smoke_0015_q_explanation_locked,
  COALESCE((
    SELECT NOT has_column_privilege(r.rolname, c.oid, a.attnum, 'SELECT')
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    JOIN pg_roles r ON r.rolname = 'authenticated'
    WHERE n.nspname = 'public'
      AND c.relname = 'question_options'
      AND a.attname = 'is_correct'
      AND NOT a.attisdropped
  ), FALSE) AS smoke_0015_opt_is_correct_locked,
  to_regprocedure('public.start_mock_attempt(uuid)') IS NOT NULL AS smoke_0017_start_rpc,
  to_regprocedure('public.save_mock_answer(uuid,uuid,jsonb,boolean,boolean,boolean,integer,uuid,integer)') IS NOT NULL AS smoke_0018_save_rpc,
  to_regprocedure('public.submit_mock_attempt(uuid,boolean)') IS NOT NULL AS smoke_0018_submit_rpc,
  to_regprocedure('public.get_mock_attempt_review(uuid)') IS NOT NULL AS smoke_0017_review_rpc,
  to_regprocedure('public.clone_mock_test(uuid,text)') IS NOT NULL AS smoke_0017_clone_rpc,
  EXISTS (
    SELECT 1
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'mock_tests'
      AND p.policyname = 'mock_tests_published_read'
      AND p.qual LIKE '%test_attempts%'
  ) AS smoke_0018_archive_read_policy;
```

---

### Check 1C — Complete Expected-Object Verification Matrix (`0001`–`0018`) & Reconciliation Process

> [!IMPORTANT]
> **Reconciliation Boundary (Inventory ≠ Verification)**
> Object existence or a row-returning inventory query is **not** proof of reconciliation. True reconciliation requires:
> 1. Running all **expected-versus-actual** SQL checks (`1C-Q5`, `1C-Q6`, `1C-Q7`, `1C-Q8`, and `Check 2B`) and all **object inventory** queries (`1C-Q1`–`1C-Q4`, `1C-Q9`–`1C-Q11`).
> 2. Performing **manual migration-by-migration review** comparing exported live definitions (`pg_get_functiondef(oid)`, `pg_policies.qual`/`with_check`, `pg_constraint`, `pg_get_triggerdef(oid)`, schema/default ACLs, and `0014` column-scrubbing effects) directly against `supabase/migrations/0001`–`0018`.
> 3. Confirming zero mismatches before upgrading any prerequisite from `PENDING` to **`VERIFIED`**. **`STEP B` remains `BLOCKED` until this full comparison is completed.**

#### Expected-Object Matrix (All 15 Categories Derived Directly from `0001`–`0018`)

| # | Category | Source Migrations | Expected Exact Definition / Configuration | Live Inspection Query | Match vs. Mismatch Criteria |
|---|---|---|---|---|---|
| **1** | **Tables & Schemas** | `0002`–`0005`, `0008`, `0010`, `0012`, `0016` | **50** tables in `public` (`profiles`, `user_roles`, `user_preferences`, `official_sources`, `exam_cycles`, `exam_subjects`, `exam_information`, `exam_notifications`, `eligibility_criteria`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics`, `material_categories`, `study_materials`, `youtube_resources`, `question_banks`, `questions`, `question_options`, `previous_year_questions`, `mock_tests`, `mock_test_questions`, `test_attempts`, `test_answers`, `student_topic_progress`, `student_paper_progress`, `study_sessions`, `student_weak_topics`, `revision_schedules`, `study_targets`, `notifications`, `user_notifications`, `admin_activity_logs`, `content_approval_logs`, `exam_patterns`, `student_subtopic_progress`, `material_reading_progress`, `material_bookmarks`, `video_learning_progress`, `question_answer_keys`, `pyq_attempts`, `pyq_bookmarks`, `practice_sessions`, `practice_session_questions`, `practice_session_answers`, `question_bookmarks`, `student_practice_preferences`, `question_import_jobs`, `question_import_errors`, `mock_test_sections`), plus `auth.users` & `storage.buckets`/`storage.objects`. | `1C-Q1` (`pg_tables`). | **Match:** Exact 50 expected `public` table names exist. **Mismatch:** Missing/renamed/unexpected conflicting table. |
| **2** | **RLS Enablement (Table by Table)** | `0006` (34 tables), `0009` (2), `0011` (6), `0013` (7), `0017` (1) | Verified individually per migration: **each of the 50 migration-created `public` tables** has `ENABLE ROW LEVEL SECURITY` (`rowsecurity = true`). Do not assume non-migration tables share this unless verified. | `1C-Q1` (`tablename, rowsecurity`). | **Match:** `rowsecurity = true` on all 50 migration-managed tables. **Mismatch:** `rowsecurity = false` on any of the 50 tables. |
| **3** | **Columns, Data Types, Nullability & Defaults** | `0002`–`0005`, `0008`, `0010`, `0012`, `0016` | Exact columns, types (`UUID`, `NUMERIC(7,2)` on `test_attempts.total_score`, `NUMERIC(6,2)` on `test_answers.marks_awarded`, `JSONB`, `UUID[]`, `TEXT[]`), nullability, and defaults across base tables and all `ALTER TABLE` additions (`0008`, `0010`, `0012`, `0016`). | `1C-Q2` (`information_schema.columns`). | **Match:** Manual diff confirms all columns, precision/scale, nullability, and defaults match `0002`–`0016`. **Mismatch:** Missing altered column or narrower numeric scale. |
| **4** | **PK, FK, UNIQUE & CHECK Constraints** | `0002`–`0005`, `0008`, `0010`, `0012`, `0014`, `0016` | All 50 PKs, FKs (`CASCADE`/`SET NULL`/`RESTRICT`), named `UNIQUE` constraints (`uq_user_roles_user_role`, `uq_papers_cycle_code`, `uq_syllabus_units_paper_num`, `uq_question_option_label`, `uq_mock_test_question`, `uq_test_answers_attempt_question`, etc.), and latest `CHECK` predicates (`0008` 10 criterion types, `0012` 5 difficulty levels, `0014` `chk_ai_draft_requires_verification`, `0016` `chk_mock_tests_schedule_window`). | `1C-Q3` (`pg_constraint` + `pg_get_constraintdef`). | **Match:** Exact constraint definitions and delete rules match `0002`–`0016`. **Mismatch:** Pre-`0008`/`0012` check constraints or missing `0014`/`0016` checks. |
| **5** | **Indexes & Partial Predicates** | `0002` (2), `0003` (7), `0004` (7), `0005` (6), `0008` (4), `0010` (7), `0012` (6), `0016` (6: 5 regular + 1 partial unique) | All **45** explicit `CREATE [UNIQUE] INDEX` statements in `public` (plus PK/`UNIQUE` constraint-backed indexes shown by `pg_indexes`), specifically including partial unique index `uq_test_attempts_active_per_user_mock ON public.test_attempts (user_id, mock_test_id) WHERE (status = 'in_progress')` (`0016` lines `91–93`). | `1C-Q4` (`pg_indexes` `indexdef`). | **Match:** All 45 explicit `indexdef` strings match indexed columns, uniqueness, and `WHERE` predicates. **Mismatch:** Missing index or missing partial `WHERE` clause. |
| **6** | **Triggers & Attached Tables** | `0002`, `0003`, `0004`, `0005`, `0008`, `0010`, `0012`, `0016` | **47 distinct non-internal trigger objects** (`46` in `public` + `on_auth_user_created` on `auth.users`): `1` `AFTER INSERT` (`handle_new_user`), `43` `BEFORE UPDATE` (`set_updated_at`), and `3` `0016` multi-event immutability triggers (`trg_guard_mock_test_immutability` `UPDATE OR DELETE`, `trg_guard_mock_sections_immutability` `INSERT OR UPDATE OR DELETE`, `trg_guard_mock_questions_immutability` `INSERT OR UPDATE OR DELETE`). Because multi-event triggers emit 1 row per event, `information_schema.triggers` emits **52** event rows (`1 + 43 + 2 + 3 + 3`). | `1C-Q5A` (`pg_trigger` distinct count & `pg_get_triggerdef`) + `1C-Q5B` (`information_schema.triggers` event rows). | **Match:** `1C-Q5A` counts exact `46` (`public`) + `1` (`auth.users`) = `47` distinct triggers; `1C-Q5B` shows `52` event rows matching `pg_get_triggerdef`. **Mismatch:** Count ≠ 47 distinct triggers / 52 event rows or wrong timing/function. |
| **7, 8, 9** | **Functions, SECURITY Mode & `search_path`** | `0001`, `0002`, `0011`, `0013`–`0014`, `0016`–`0018` | Exact **21** migration-managed `public` functions matched by PostgreSQL type-signature OID (`to_regprocedure()`): **`1` `SECURITY INVOKER` (`prosecdef = false`, `proconfig IS NULL`)** (`public.set_updated_at()`, `0001`) and **`20` `SECURITY DEFINER` (`prosecdef = true`, `proconfig = ARRAY['search_path=public']`)** (`has_role`, `is_admin`, `is_super_admin`, `handle_new_user`, `assign_user_role`, `submit_pyq_attempt`, `get_pyq_solution`, `get_practice_session_review`, `save_practice_answer`, `submit_practice_session`, `pause_practice_session`, `resume_practice_session`, `bulk_import_bank_questions`, `guard_mock_test_immutability`, `guard_mock_child_immutability`, `start_mock_attempt`, `save_mock_answer`, `submit_mock_attempt`, `get_mock_attempt_review`, `clone_mock_test`). Zero unexpected overloads or non-extension `public` functions (excluding extension objects via `pg_depend` `classid = 'pg_proc'::regclass` & `refclassid = 'pg_extension'::regclass`). | `1C-Q6A` (21-row OID-matched `to_regprocedure` matrix) + `1C-Q6B` (unexpected non-extension `public` functions/overloads). | **Match:** All 21 expected functions show `status = 'MATCH_CONFIG_REVIEW_BODY'`, `1C-Q6B` returns `0` unexpected functions/overloads, and manual diff of `pg_get_functiondef` confirms latest `0014`/`0018` bodies. **Mismatch:** Any `'MISSING'` or `'CONFIG_MISMATCH'` row, unexpected overload/function, or stale `0013`/`0017` function body. |
| **10** | **Table, Column, Sequence & Routine Privileges** | `0014`, `0015`, `0017`, `0018` | **Tables & Columns:** `0014`/`0015`/`0017` least-privilege locks (`test_attempts`, `test_answers`, `practice_session_answers` = `SELECT`-only for `authenticated`; table `SELECT` revoked on `questions`/`question_options`/`previous_year_questions` with safe column grants omitting `explanation`, `is_correct`, `match_pair_key`, `verified_answer_key`; zero `PUBLIC`/`anon` grants on locked tables). **Routines (`pg_proc.proacl`):** `13` RPCs (`0014` 8 RPCs + `0017`/`0018` 5 RPCs) have `EXECUTE` revoked from `PUBLIC` & `anon` and granted strictly to `authenticated`; remaining `8` functions (`0001`/`0002`/`0016`) decoded via `aclexplode(COALESCE(proacl, acldefault('f', proowner)))` (note PostgreSQL built-in `PUBLIC` `EXECUTE` applies where no `REVOKE` ran). **Sequences:** Zero custom sequences (`0001`–`0018`). | `1C-Q7A` (`role_table_grants`), `1C-Q7B` (`role_column_grants`), `1C-Q7C` (`role_routine_grants`), `1C-Q7D` (`proacl` + `has_function_privilege` + `aclexplode`). | **Match:** All 13 Phase 4–6 RPCs show `LOCKED_TO_AUTHENTICATED` (`pub_exec = false`, `anon_exec = false`, `auth_exec = true`) and `aclexplode` confirms only expected grantees; remaining 8 functions' exploded ACLs reviewed manually; all locked tables/columns match `0014`/`0015`/`0017`. **Mismatch:** Any `PUBLIC`/`anon` `EXECUTE` on the 13 RPCs or `WRITE` grant for `authenticated` on `test_attempts`/`test_answers`. |
| **11** | **Schema & Default Privileges** | PostgreSQL built-in defaults (`acldefault`), Supabase `public` ACL + `0001`–`0018` + `20` `search_path = public` functions | `CREATE` on `public` MUST be `false` for `PUBLIC`, `anon`, and `authenticated` (critical because `20` `SECURITY DEFINER` functions resolve `search_path = public`); `USAGE` on `public` verified; `pg_namespace.nspacl`, migration owner roles (`pg_class`/`pg_proc`/`pg_type`), built-in `acldefault` fallback (notably PostgreSQL's built-in `PUBLIC` `EXECUTE` on new functions), schema-specific `pg_default_acl` (`'public'::regnamespace`), and global `pg_default_acl` (`defaclnamespace = 0`) reconciled together. | `1C-Q8A` (`has_schema_privilege`), `1C-Q8B` (`pg_namespace` + `aclexplode`), `1C-Q8C` (owner roles, built-in `acldefault`, schema & global `pg_default_acl`). | **Match:** `CREATE` on `public` is `false` for `PUBLIC`, `anon`, and `authenticated`; combined effective defaults (built-in + global + `public`) across tables, sequences, functions, and types for every migration owner role are explicitly reconciled without unintended `PUBLIC`/`anon` exposure. **Mismatch:** Any `CREATE` on `public` for `PUBLIC`/`anon`/`authenticated`, empty `pg_default_acl` assumed safe without checking built-in defaults, or unreviewed permissive default ACLs. |
| **12** | **Every RLS Policy (`USING` & `WITH CHECK`)** | `0006`, `0009`, `0011`, `0013`–`0015`, `0017`, `0018` | **81 active policies total** (**79** on `public`, **2** on `storage.objects`), including `0014` (`practice_sessions_*`, `practice_session_answers_own_select`), `0015` (`practice_session_questions_*`), `0017` (`test_answers_own_select`, `mock_test_sections_admin_write`), `0018` (`test_attempts_own_select`, `mock_tests_published_read`, `mock_test_sections_read`, `mock_test_questions_read`), with superseded Phase 2/4/5 policies dropped. | `1C-Q9` (`pg_policies` `roles`, `cmd`, `qual`, `with_check`). | **Match:** Exact 81 active policy names, roles, commands, and `USING`/`WITH CHECK` expressions match `0006`–`0018`. **Mismatch:** Legacy `*_manage` or `FOR ALL` Phase 2 policy still active or `0018` clauses absent. |
| **13** | **Storage Buckets & Policies** | `0011` (`lines 187–221`) | Private bucket `id = 'study-materials'`, `public = false`, `file_size_limit = 26214400`, 4 `allowed_mime_types`; `2` `storage.objects` policies (`study_materials_storage_admin_all`, `study_materials_storage_student_published_read`). | `1C-Q9` + `1C-Q10` (`storage.buckets`). | **Match:** `public = false`, exact caps/MIME list, and both `0011` policies present. **Mismatch:** `public = true` or missing policy. |
| **14** | **Required Seed Records & Uniqueness** | `0007`, `0009`, `0011` | Exact UUIDs, codes, FKs, verification statuses (`pending_official_notification`), and unique slugs defined in `0007`, `0009`, and `0011`. | `Check 2A` + `Check 2B` (Section 2). | **Match:** Every expected seed row in `Check 2B` reports `'MATCH'` with zero duplicates or FK mismatches. **Mismatch:** Any `'MISSING'`, `'MISMATCH'`, or `'DUPLICATE'`. |
| **15** | **Extensions, Custom Types, Enums & Sequences** | `0001`, `0010` | `pgcrypto` installed; **5** `public` enums (`app_role` 5 labels, `content_status` 4, `verification_status` 5, `topic_mastery_status` 5, `question_type` 9 including `0010` `sequence_ordering` & `numerical`); **0** custom sequences in `public`. | `1C-Q11` (`pg_extension`, `pg_type`/`pg_enum`, `pg_sequences`). | **Match:** `pgcrypto` present, all 5 enums & 28 enum labels match, 0 sequences in `public`. **Mismatch:** Missing `0010` enum labels or `pgcrypto`. |

#### Read-Only Reconciliation SQL Queries (`1C-Q1` through `1C-Q11`)
Run these read-only queries in **Supabase Dashboard → SQL Editor** and manually reconcile against `supabase/migrations/0001`–`0018`:

```sql
-- 1C-Q1: Tables & Per-Table RLS Enablement (Categories 1 & 2 — expect all 50 public tables with rowsecurity = true)
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 1C-Q2: Columns, Exact Data Types, Nullability & Defaults (Category 3)
SELECT table_name, column_name, data_type, udt_name, numeric_precision, numeric_scale, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 1C-Q3: Primary Keys, Foreign Keys, Unique & Check Constraints (Category 4)
SELECT
  CASE WHEN conrelid <> 0 THEN conrelid::regclass::text ELSE contypid::regtype::text END AS target_object,
  conname, contype, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
ORDER BY target_object, conname;

-- 1C-Q4: Index Definitions & Partial Predicates (Category 5 — expect all 45 explicit indexes + PK/UNIQUE constraint indexes)
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;
```

```sql
-- 1C-Q5A: Distinct Non-Internal Trigger Object Count & Definitions (Category 6 — expect 46 in public + 1 on auth.users = 47 distinct triggers)
SELECT
  n.nspname AS table_schema,
  COUNT(DISTINCT (c.oid, t.tgname)) AS distinct_trigger_count
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE NOT t.tgisinternal
  AND (
    n.nspname = 'public'
    OR (n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created')
  )
GROUP BY n.nspname
ORDER BY n.nspname;

SELECT
  n.nspname AS table_schema,
  c.relname AS table_name,
  t.tgname AS trigger_name,
  pg_get_triggerdef(t.oid) AS trigger_definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE NOT t.tgisinternal
  AND (
    n.nspname = 'public'
    OR (n.nspname = 'auth' AND c.relname = 'users')
  )
ORDER BY n.nspname, c.relname, t.tgname;

-- 1C-Q5B: Trigger-Event Rows via information_schema.triggers (expects 52 event rows: 44 single-event + 2 + 3 + 3 for 0016 multi-event triggers)
SELECT event_object_schema, event_object_table, trigger_name, action_timing, event_manipulation, action_statement
FROM information_schema.triggers
WHERE event_object_schema IN ('public', 'auth')
ORDER BY event_object_schema, event_object_table, trigger_name, event_manipulation;
```

```sql
-- 1C-Q6A: OID-Matched Verification for ALL 21 Migration-Managed Functions via to_regprocedure() (Categories 7, 8 & 9)
-- Uses argument-type OID matching (independent of parameter names and session search_path).
WITH expected_functions (regproc_sig, expected_secdef, expected_search_path, source_migration) AS (
  VALUES
    ('public.set_updated_at()', FALSE, NULL::TEXT[], '0001'),
    ('public.has_role(public.app_role)', TRUE, ARRAY['search_path=public'], '0002'),
    ('public.is_admin()', TRUE, ARRAY['search_path=public'], '0002'),
    ('public.is_super_admin()', TRUE, ARRAY['search_path=public'], '0002'),
    ('public.handle_new_user()', TRUE, ARRAY['search_path=public'], '0002'),
    ('public.assign_user_role(uuid, public.app_role)', TRUE, ARRAY['search_path=public'], '0002'),
    ('public.submit_pyq_attempt(uuid, jsonb, integer)', TRUE, ARRAY['search_path=public'], '0011'),
    ('public.get_pyq_solution(uuid)', TRUE, ARRAY['search_path=public'], '0011'),
    ('public.get_practice_session_review(uuid)', TRUE, ARRAY['search_path=public'], '0013'),
    ('public.save_practice_answer(uuid, uuid, jsonb, boolean, boolean, integer)', TRUE, ARRAY['search_path=public'], '0014'),
    ('public.submit_practice_session(uuid, integer)', TRUE, ARRAY['search_path=public'], '0014'),
    ('public.pause_practice_session(uuid)', TRUE, ARRAY['search_path=public'], '0014'),
    ('public.resume_practice_session(uuid)', TRUE, ARRAY['search_path=public'], '0014'),
    ('public.bulk_import_bank_questions(uuid, text, text, integer, jsonb, integer, integer, jsonb)', TRUE, ARRAY['search_path=public'], '0014'),
    ('public.guard_mock_test_immutability()', TRUE, ARRAY['search_path=public'], '0016'),
    ('public.guard_mock_child_immutability()', TRUE, ARRAY['search_path=public'], '0016'),
    ('public.start_mock_attempt(uuid)', TRUE, ARRAY['search_path=public'], '0017'),
    ('public.get_mock_attempt_review(uuid)', TRUE, ARRAY['search_path=public'], '0017'),
    ('public.clone_mock_test(uuid, text)', TRUE, ARRAY['search_path=public'], '0017'),
    ('public.save_mock_answer(uuid, uuid, jsonb, boolean, boolean, boolean, integer, uuid, integer)', TRUE, ARRAY['search_path=public'], '0018'),
    ('public.submit_mock_attempt(uuid, boolean)', TRUE, ARRAY['search_path=public'], '0018')
)
SELECT
  ef.source_migration,
  ef.regproc_sig AS expected_signature,
  (p.oid IS NOT NULL) AS exists_in_db,
  p.oid::regprocedure::text AS actual_regprocedure,
  ef.expected_secdef,
  p.prosecdef AS actual_secdef,
  ef.expected_search_path,
  p.proconfig AS actual_search_path,
  CASE
    WHEN p.oid IS NULL THEN 'MISSING'
    WHEN p.prosecdef IS DISTINCT FROM ef.expected_secdef THEN 'SECDEF_MISMATCH'
    WHEN p.proconfig IS DISTINCT FROM ef.expected_search_path THEN 'SEARCH_PATH_MISMATCH'
    ELSE 'MATCH_CONFIG_REVIEW_BODY'
  END AS check_status,
  pg_get_functiondef(p.oid) AS full_definition
FROM expected_functions ef
LEFT JOIN pg_proc p
  ON p.oid = to_regprocedure(ef.regproc_sig)
ORDER BY ef.source_migration, ef.regproc_sig;

-- 1C-Q6B: Report ANY Unexpected Non-Extension Public Functions or Overloads Separately (expects 0 rows)
-- Excludes ONLY extension-owned routines matched via all pg_depend identifiers and exact expected OIDs via to_regprocedure()
WITH expected_sigs (regproc_sig) AS (
  VALUES
    ('public.set_updated_at()'),
    ('public.has_role(public.app_role)'),
    ('public.is_admin()'),
    ('public.is_super_admin()'),
    ('public.handle_new_user()'),
    ('public.assign_user_role(uuid, public.app_role)'),
    ('public.submit_pyq_attempt(uuid, jsonb, integer)'),
    ('public.get_pyq_solution(uuid)'),
    ('public.get_practice_session_review(uuid)'),
    ('public.save_practice_answer(uuid, uuid, jsonb, boolean, boolean, integer)'),
    ('public.submit_practice_session(uuid, integer)'),
    ('public.pause_practice_session(uuid)'),
    ('public.resume_practice_session(uuid)'),
    ('public.bulk_import_bank_questions(uuid, text, text, integer, jsonb, integer, integer, jsonb)'),
    ('public.guard_mock_test_immutability()'),
    ('public.guard_mock_child_immutability()'),
    ('public.start_mock_attempt(uuid)'),
    ('public.get_mock_attempt_review(uuid)'),
    ('public.clone_mock_test(uuid, text)'),
    ('public.save_mock_answer(uuid, uuid, jsonb, boolean, boolean, boolean, integer, uuid, integer)'),
    ('public.submit_mock_attempt(uuid, boolean)')
)
SELECT
  p.proname AS unexpected_fn_name,
  p.oid::regprocedure::text AS unexpected_regprocedure,
  p.proowner::regrole AS owner_role,
  p.prosecdef,
  p.proconfig,
  p.proacl::text AS proacl
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND NOT EXISTS (
    SELECT 1
    FROM pg_depend d
    WHERE d.classid = 'pg_proc'::regclass
      AND d.objid = p.oid
      AND d.refclassid = 'pg_extension'::regclass
      AND d.deptype = 'e'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM expected_sigs es
    WHERE to_regprocedure(es.regproc_sig) = p.oid
  )
ORDER BY unexpected_regprocedure;
```

```sql
-- 1C-Q7A: Table Privileges (Category 10)
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY table_name, grantee, privilege_type;

-- 1C-Q7B: Column Privileges (Category 10 — verify 0015 omits answer columns)
SELECT table_name, column_name, grantee, privilege_type
FROM information_schema.role_column_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY table_name, column_name, grantee, privilege_type;

-- 1C-Q7C: Routine Privileges via information_schema (Category 10)
SELECT routine_name, specific_name, grantee, privilege_type
FROM information_schema.role_routine_grants
WHERE routine_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY routine_name, grantee, privilege_type;

-- 1C-Q7D-1: Effective EXECUTE Summary & proacl Status for All 21 Migration-Managed Functions (Category 10)
-- Expected for the 13 Phase 4-6 RPCs (0014, 0017, 0018): pub_exec = false, anon_exec = false, auth_exec = true
-- Never classify a function as secure from raw proacl text alone; review 1C-Q7D-2 aclexplode() output alongside this summary.
WITH managed_fns (regproc_sig, expect_locked_execute) AS (
  VALUES
    ('public.set_updated_at()', FALSE),
    ('public.has_role(public.app_role)', FALSE),
    ('public.is_admin()', FALSE),
    ('public.is_super_admin()', FALSE),
    ('public.handle_new_user()', FALSE),
    ('public.assign_user_role(uuid, public.app_role)', FALSE),
    ('public.submit_pyq_attempt(uuid, jsonb, integer)', TRUE),
    ('public.get_pyq_solution(uuid)', TRUE),
    ('public.get_practice_session_review(uuid)', TRUE),
    ('public.save_practice_answer(uuid, uuid, jsonb, boolean, boolean, integer)', TRUE),
    ('public.submit_practice_session(uuid, integer)', TRUE),
    ('public.pause_practice_session(uuid)', TRUE),
    ('public.resume_practice_session(uuid)', TRUE),
    ('public.bulk_import_bank_questions(uuid, text, text, integer, jsonb, integer, integer, jsonb)', TRUE),
    ('public.guard_mock_test_immutability()', FALSE),
    ('public.guard_mock_child_immutability()', FALSE),
    ('public.start_mock_attempt(uuid)', TRUE),
    ('public.get_mock_attempt_review(uuid)', TRUE),
    ('public.clone_mock_test(uuid, text)', TRUE),
    ('public.save_mock_answer(uuid, uuid, jsonb, boolean, boolean, boolean, integer, uuid, integer)', TRUE),
    ('public.submit_mock_attempt(uuid, boolean)', TRUE)
)
SELECT
  mf.regproc_sig AS expected_signature,
  mf.expect_locked_execute,
  p.proowner::regrole AS owner_role,
  p.proacl::text AS raw_proacl,
  has_function_privilege('public', p.oid, 'EXECUTE') AS pub_exec,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
  CASE
    WHEN p.oid IS NULL THEN 'MISSING_FUNCTION'
    WHEN mf.expect_locked_execute AND (
      has_function_privilege('public', p.oid, 'EXECUTE')
      OR has_function_privilege('anon', p.oid, 'EXECUTE')
      OR NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    ) THEN 'ACL_MISMATCH'
    WHEN mf.expect_locked_execute THEN 'LOCKED_TO_AUTHENTICATED'
    WHEN has_function_privilege('public', p.oid, 'EXECUTE') THEN 'BUILTIN_OR_PUBLIC_EXEC_REVIEW_REQUIRED'
    ELSE 'CUSTOM_ACL_REVIEW_REQUIRED'
  END AS acl_status
FROM managed_fns mf
LEFT JOIN pg_proc p
  ON p.oid = to_regprocedure(mf.regproc_sig)
ORDER BY mf.expect_locked_execute DESC, mf.regproc_sig;

-- 1C-Q7D-2: Explicit aclexplode() Inspection of pg_proc.proacl (Uses COALESCE(proacl, acldefault('f', proowner)))
-- Decodes every effective grantee (PUBLIC, anon, authenticated, owner, etc.), privilege_type, and is_grantable.
WITH managed_fns (regproc_sig, expect_locked_execute) AS (
  VALUES
    ('public.set_updated_at()', FALSE),
    ('public.has_role(public.app_role)', FALSE),
    ('public.is_admin()', FALSE),
    ('public.is_super_admin()', FALSE),
    ('public.handle_new_user()', FALSE),
    ('public.assign_user_role(uuid, public.app_role)', FALSE),
    ('public.submit_pyq_attempt(uuid, jsonb, integer)', TRUE),
    ('public.get_pyq_solution(uuid)', TRUE),
    ('public.get_practice_session_review(uuid)', TRUE),
    ('public.save_practice_answer(uuid, uuid, jsonb, boolean, boolean, integer)', TRUE),
    ('public.submit_practice_session(uuid, integer)', TRUE),
    ('public.pause_practice_session(uuid)', TRUE),
    ('public.resume_practice_session(uuid)', TRUE),
    ('public.bulk_import_bank_questions(uuid, text, text, integer, jsonb, integer, integer, jsonb)', TRUE),
    ('public.guard_mock_test_immutability()', FALSE),
    ('public.guard_mock_child_immutability()', FALSE),
    ('public.start_mock_attempt(uuid)', TRUE),
    ('public.get_mock_attempt_review(uuid)', TRUE),
    ('public.clone_mock_test(uuid, text)', TRUE),
    ('public.save_mock_answer(uuid, uuid, jsonb, boolean, boolean, boolean, integer, uuid, integer)', TRUE),
    ('public.submit_mock_attempt(uuid, boolean)', TRUE)
)
SELECT
  mf.regproc_sig AS expected_signature,
  mf.expect_locked_execute,
  p.proowner::regrole AS owner_role,
  (p.proacl IS NULL) AS uses_builtin_default_acl,
  CASE WHEN acl.grantor = 0 THEN 'PUBLIC' ELSE acl.grantor::regrole::text END AS grantor,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE acl.grantee::regrole::text END AS grantee,
  acl.privilege_type,
  acl.is_grantable
FROM managed_fns mf
LEFT JOIN pg_proc p
  ON p.oid = to_regprocedure(mf.regproc_sig)
LEFT JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) AS acl
  ON p.oid IS NOT NULL
ORDER BY mf.expect_locked_execute DESC, mf.regproc_sig, grantee, acl.privilege_type;
```

```sql
-- 1C-Q8A: Schema USAGE & CREATE Checks for PUBLIC, anon & authenticated (Category 11)
-- Critical: ALL three *_create flags MUST be FALSE because 20 SECURITY DEFINER functions set search_path = public
SELECT
  has_schema_privilege('public', 'public', 'USAGE') AS public_usage,
  has_schema_privilege('public', 'public', 'CREATE') AS public_create,
  has_schema_privilege('anon', 'public', 'USAGE') AS anon_usage,
  has_schema_privilege('anon', 'public', 'CREATE') AS anon_create,
  has_schema_privilege('authenticated', 'public', 'USAGE') AS authenticated_usage,
  has_schema_privilege('authenticated', 'public', 'CREATE') AS authenticated_create;

-- 1C-Q8B: Explicit public Schema ACL Entries via pg_namespace + aclexplode (Category 11)
SELECT
  n.nspname AS schema_name,
  n.nspowner::regrole AS owner_role,
  CASE WHEN acl.grantor = 0 THEN 'PUBLIC' ELSE acl.grantor::regrole::text END AS grantor,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE acl.grantee::regrole::text END AS grantee,
  acl.privilege_type,
  acl.is_grantable
FROM pg_namespace n
CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS acl
WHERE n.nspname = 'public'
ORDER BY grantee, acl.privilege_type;

-- 1C-Q8C-1: Identify All Owner Roles Creating Migration-Managed Objects in public (Category 11)
SELECT owner_role, string_agg(DISTINCT object_kind, ', ' ORDER BY object_kind) AS owned_kinds
FROM (
  SELECT relowner::regrole::text AS owner_role, 'relation' AS object_kind
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'S', 'v', 'm')
  UNION ALL
  SELECT p.proowner::regrole::text, 'function'
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND NOT EXISTS (
      SELECT 1 FROM pg_depend d
      WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid
        AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
    )
  UNION ALL
  SELECT t.typowner::regrole::text, 'type'
  FROM pg_type t
  WHERE t.typnamespace = 'public'::regnamespace AND t.typtype = 'e'
) owners
GROUP BY owner_role
ORDER BY owner_role;

-- 1C-Q8C-2: Built-In PostgreSQL Default Privileges (acldefault) for Each Owner Role (Category 11)
-- Important: Even when pg_default_acl is EMPTY, PostgreSQL built-in defaults grant EXECUTE to PUBLIC on new functions ('f')
-- and USAGE to PUBLIC on new types ('T').
WITH owner_roles AS (
  SELECT DISTINCT relowner AS role_oid
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relkind IN ('r', 'p', 'S', 'v', 'm')
  UNION
  SELECT DISTINCT p.proowner
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND NOT EXISTS (
      SELECT 1 FROM pg_depend d
      WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid
        AND d.refclassid = 'pg_extension'::regclass AND d.deptype = 'e'
    )
  UNION
  SELECT DISTINCT t.typowner
  FROM pg_type t
  WHERE t.typnamespace = 'public'::regnamespace AND t.typtype = 'e'
  UNION
  SELECT nspowner FROM pg_namespace WHERE nspname = 'public'
),
obj_types (obj_code, obj_label) AS (
  VALUES ('r'::"char", 'table/view'), ('S'::"char", 'sequence'), ('f'::"char", 'function'), ('T'::"char", 'type')
)
SELECT
  pr.rolname AS for_owner_role,
  ot.obj_label AS object_type,
  CASE WHEN acl.grantor = 0 THEN 'PUBLIC' ELSE acl.grantor::regrole::text END AS builtin_default_grantor,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE acl.grantee::regrole::text END AS builtin_default_grantee,
  acl.privilege_type,
  acl.is_grantable
FROM owner_roles o
JOIN pg_roles pr ON pr.oid = o.role_oid
CROSS JOIN obj_types ot
CROSS JOIN LATERAL aclexplode(acldefault(ot.obj_code, o.role_oid)) AS acl
ORDER BY for_owner_role, object_type, builtin_default_grantee, acl.privilege_type;

-- 1C-Q8C-3: Schema-Specific (public) AND Global (defaclnamespace = 0) Default ACL Overrides (Category 11)
SELECT
  CASE WHEN d.defaclnamespace = 0 THEN 'GLOBAL (defaclnamespace = 0)' ELSE d.defaclnamespace::regnamespace::text END AS target_scope,
  d.defaclrole::regrole AS for_owner_role,
  CASE d.defaclobjtype
    WHEN 'r' THEN 'table/view'
    WHEN 'S' THEN 'sequence'
    WHEN 'f' THEN 'function'
    WHEN 'T' THEN 'type'
    WHEN 'n' THEN 'schema'
    ELSE d.defaclobjtype::text
  END AS object_type,
  CASE WHEN acl.grantor = 0 THEN 'PUBLIC' ELSE acl.grantor::regrole::text END AS grantor,
  CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE acl.grantee::regrole::text END AS grantee,
  acl.privilege_type,
  acl.is_grantable
FROM pg_default_acl d
CROSS JOIN LATERAL aclexplode(d.defaclacl) AS acl
WHERE d.defaclnamespace IN (0, 'public'::regnamespace)
ORDER BY target_scope, for_owner_role, object_type, grantee, acl.privilege_type;
```

> [!IMPORTANT]
> **Category 11 Default-Privilege Analysis & Least-Privilege Reference (Do Not Execute Here)**
> 1. **Built-In Defaults Are Not Empty:** If `1C-Q8C-3` (`pg_default_acl`) returns zero rows for a `(role, scope, object_type)`, PostgreSQL still applies **built-in `acldefault` (`1C-Q8C-2`)**:
>    - New functions (`'f'`) default to **`GRANT EXECUTE TO PUBLIC`** (including `anon` and `authenticated`) unless explicitly revoked.
>    - New types (`'T'`) default to `GRANT USAGE TO PUBLIC`; new tables (`'r'`) and sequences (`'S'`) default to owner-only unless overridden by `pg_default_acl`.
> 2. **Combined Effective Behavior (Built-In + Global + `public`):** In Supabase, managed `ALTER DEFAULT PRIVILEGES` entries on `postgres` (and `supabase_admin`) in `GLOBAL` and/or `public` scopes commonly grant `anon` and `authenticated` privileges on future tables, sequences, and functions in `public`. Combined with PostgreSQL's built-in `PUBLIC` `EXECUTE` default on functions, **any future migration or manually created routine/table in `public` is exposed unless explicitly locked down with per-object `REVOKE`/`GRANT` + RLS (`0014`, `0015`, `0017`, `0018`) or restricted default privileges**.
> 3. **Least-Privilege Reference Template (Documentation Only — Do NOT Run During Verification):** If owner hardening for future `postgres`-owned objects in `public` is later desired after auditing Supabase SDK dependencies, the PostgreSQL pattern is:
>    ```sql
>    -- REFERENCE ONLY (DO NOT EXECUTE DURING PHASE 6 AUDIT):
>    -- Revoke built-in/default public & anon execution/writes for future postgres-created objects in public:
>    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;
>    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon;
>    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon;
>    ```
>    *(Note: Do **not** alter Supabase platform default ACLs blindly on live projects without testing Supabase Dashboard/client flows; current protection relies on explicit per-object `REVOKE`/`GRANT` + `ENABLE ROW LEVEL SECURITY` in `0006`–`0018`.)*
> 4. **Gate:** Do **not** mark Category 11 **`VERIFIED`** until `public_create`, `anon_create`, and `authenticated_create` are confirmed `false`, `1C-Q8B` confirms no unexpected `CREATE` grants on `public`, and `1C-Q8C-1`/`2`/`3` are reconciled together across future tables, sequences, functions, and types.

```sql
-- 1C-Q9: All Active RLS Policies (Categories 12 & 13 — expect 79 on public + 2 on storage.objects = 81)
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

-- 1C-Q10: Private Storage Bucket Configuration (Category 13)
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'study-materials';

-- 1C-Q11: Extensions, Custom Enums & Sequences (Category 15)
SELECT extname, extversion FROM pg_extension WHERE extname = 'pgcrypto';

SELECT t.typname AS enum_name, e.enumsortorder, e.enumlabel
FROM pg_type t
JOIN pg_enum e ON e.enumtypid = t.oid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
ORDER BY t.typname, e.enumsortorder;

SELECT schemaname, sequencename FROM pg_sequences WHERE schemaname = 'public';
```

---

## 2. Exact Baseline Seed Verification (`0007`, `0009`, `0011`, Read-Only)

Run **both** Check 2A (table counts) and Check 2B (exact seed UUIDs, codes, statuses, slugs, duplicates, and FK links extracted directly from `0007`, `0009`, and `0011`) only after Check 1 confirms the tables exist:

```sql
-- Pre-Flight Check 2A: Baseline Table Counts (Category 14)
SELECT
  (SELECT COUNT(*) FROM public.official_sources) AS official_source_count,
  (SELECT COUNT(*) FROM public.exam_cycles) AS exam_cycle_count,
  (SELECT COUNT(*) FROM public.exam_subjects) AS exam_subject_count,
  (SELECT COUNT(*) FROM public.papers) AS paper_count,
  (SELECT COUNT(*) FROM public.exam_information) AS exam_info_count,
  (SELECT COUNT(*) FROM public.eligibility_criteria) AS eligibility_count,
  (SELECT COUNT(*) FROM public.exam_patterns) AS exam_pattern_count,
  (SELECT COUNT(*) FROM public.material_categories) AS material_category_count;

-- Pre-Flight Check 2B: Exact Expected Seed Records, Codes, Statuses & FK Verification (0007, 0009, 0011)
WITH checks AS (
  -- 0007 official_sources (2)
  SELECT '0007' AS mig, 'official_sources' AS tbl, '11111111-1111-4111-8111-111111111101' AS expected_key,
    COUNT(*) AS matched_rows,
    BOOL_AND(organization = 'National Testing Agency (NTA)' AND url = 'https://ugcnet.nta.ac.in/') AS attrs_ok
  FROM public.official_sources WHERE id = '11111111-1111-4111-8111-111111111101'
  UNION ALL
  SELECT '0007', 'official_sources', '11111111-1111-4111-8111-111111111102',
    COUNT(*),
    BOOL_AND(organization = 'University Grants Commission (UGC)' AND url = 'https://www.ugcnetonline.in/syllabus-new.php')
  FROM public.official_sources WHERE id = '11111111-1111-4111-8111-111111111102'
  UNION ALL
  -- 0007 exam_cycles (UGC-NET-2027)
  SELECT '0007', 'exam_cycles', '22222222-2222-4222-8222-222222222201 / UGC-NET-2027',
    COUNT(*),
    BOOL_AND(
      id = '22222222-2222-4222-8222-222222222201'
      AND code = 'UGC-NET-2027'
      AND exam_year = 2027
      AND status = 'published'::public.content_status
      AND verification_status = 'pending_official_notification'::public.verification_status
      AND is_dates_confirmed = FALSE
      AND official_source_id = '11111111-1111-4111-8111-111111111101'
    )
  FROM public.exam_cycles WHERE id = '22222222-2222-4222-8222-222222222201' OR code = 'UGC-NET-2027'
  UNION ALL
  -- 0007 exam_subjects (P1-GEN, P2-CONFIG)
  SELECT '0007', 'exam_subjects', '33333333-3333-4333-8333-333333333301 / P1-GEN',
    COUNT(*),
    BOOL_AND(
      id = '33333333-3333-4333-8333-333333333301'
      AND subject_code = 'P1-GEN'
      AND paper_number = 1
      AND is_default_paper1 = TRUE
      AND is_configurable = FALSE
      AND status = 'published'::public.content_status
    )
  FROM public.exam_subjects WHERE id = '33333333-3333-4333-8333-333333333301' OR subject_code = 'P1-GEN'
  UNION ALL
  SELECT '0007', 'exam_subjects', '33333333-3333-4333-8333-333333333302 / P2-CONFIG',
    COUNT(*),
    BOOL_AND(
      id = '33333333-3333-4333-8333-333333333302'
      AND subject_code = 'P2-CONFIG'
      AND paper_number = 2
      AND is_default_paper1 = FALSE
      AND is_configurable = TRUE
      AND status = 'published'::public.content_status
    )
  FROM public.exam_subjects WHERE id = '33333333-3333-4333-8333-333333333302' OR subject_code = 'P2-CONFIG'
  UNION ALL
  -- 0007 papers (PAPER-1-2027, PAPER-2-2027) + cycle/subject FK checks
  SELECT '0007', 'papers', '44444444-4444-4444-8444-444444444401 / PAPER-1-2027',
    COUNT(*),
    BOOL_AND(
      id = '44444444-4444-4444-8444-444444444401'
      AND code = 'PAPER-1-2027'
      AND exam_cycle_id = '22222222-2222-4222-8222-222222222201'
      AND subject_id = '33333333-3333-4333-8333-333333333301'
      AND paper_number = 1
      AND status = 'published'::public.content_status
    )
  FROM public.papers
  WHERE id = '44444444-4444-4444-8444-444444444401'
     OR (exam_cycle_id = '22222222-2222-4222-8222-222222222201' AND code = 'PAPER-1-2027')
  UNION ALL
  SELECT '0007', 'papers', '44444444-4444-4444-8444-444444444402 / PAPER-2-2027',
    COUNT(*),
    BOOL_AND(
      id = '44444444-4444-4444-8444-444444444402'
      AND code = 'PAPER-2-2027'
      AND exam_cycle_id = '22222222-2222-4222-8222-222222222201'
      AND subject_id = '33333333-3333-4333-8333-333333333302'
      AND paper_number = 2
      AND status = 'published'::public.content_status
    )
  FROM public.papers
  WHERE id = '44444444-4444-4444-8444-444444444402'
     OR (exam_cycle_id = '22222222-2222-4222-8222-222222222201' AND code = 'PAPER-2-2027')
  UNION ALL
  -- 0007 exam_information
  SELECT '0007', 'exam_information', '55555555-5555-4555-8555-555555555501',
    COUNT(*),
    BOOL_AND(
      exam_cycle_id = '22222222-2222-4222-8222-222222222201'
      AND official_source_id = '11111111-1111-4111-8111-111111111101'
      AND category = 'overview'
      AND verification_status = 'pending_official_notification'::public.verification_status
      AND content_status = 'published'::public.content_status
    )
  FROM public.exam_information WHERE id = '55555555-5555-4555-8555-555555555501'
  UNION ALL
  -- 0009 eligibility_criteria
  SELECT '0009', 'eligibility_criteria', '66666666-6666-4666-8666-666666666601',
    COUNT(*),
    BOOL_AND(
      exam_cycle_id = '22222222-2222-4222-8222-222222222201'
      AND official_source_id = '11111111-1111-4111-8111-111111111101'
      AND criterion_type = 'education'
      AND verification_status = 'pending_official_notification'::public.verification_status
      AND content_status = 'published'::public.content_status
    )
  FROM public.eligibility_criteria WHERE id = '66666666-6666-4666-8666-666666666601'
  UNION ALL
  -- 0009 exam_patterns
  SELECT '0009', 'exam_patterns', '77777777-7777-4777-8777-777777777701',
    COUNT(*),
    BOOL_AND(
      exam_cycle_id = '22222222-2222-4222-8222-222222222201'
      AND official_source_id = '11111111-1111-4111-8111-111111111101'
      AND paper_number = 0
      AND verification_status = 'pending_official_notification'::public.verification_status
      AND content_status = 'published'::public.content_status
    )
  FROM public.exam_patterns WHERE id = '77777777-7777-4777-8777-777777777701'
  UNION ALL
  -- 0011 material_categories (4 expected unique slugs)
  SELECT '0011', 'material_categories', 'slug=pdf-study-notes', COUNT(*), BOOL_AND(name = 'PDF Study Notes')
  FROM public.material_categories WHERE slug = 'pdf-study-notes'
  UNION ALL
  SELECT '0011', 'material_categories', 'slug=formula-fact-sheets', COUNT(*), BOOL_AND(name = 'Formula & Fact Sheets')
  FROM public.material_categories WHERE slug = 'formula-fact-sheets'
  UNION ALL
  SELECT '0011', 'material_categories', 'slug=revision-guides', COUNT(*), BOOL_AND(name = 'Revision Guides')
  FROM public.material_categories WHERE slug = 'revision-guides'
  UNION ALL
  SELECT '0011', 'material_categories', 'slug=official-nta-docs', COUNT(*), BOOL_AND(name = 'Official NTA Documents')
  FROM public.material_categories WHERE slug = 'official-nta-docs'
)
SELECT
  mig,
  tbl,
  expected_key,
  matched_rows,
  attrs_ok,
  CASE
    WHEN matched_rows = 0 THEN 'MISSING'
    WHEN matched_rows > 1 THEN 'DUPLICATE_CONFLICT'
    WHEN NOT COALESCE(attrs_ok, FALSE) THEN 'ATTR_OR_FK_MISMATCH'
    ELSE 'MATCH'
  END AS seed_status
FROM checks
ORDER BY mig, tbl, expected_key;
```

- **Gate:** Every row in Check 2B (`14` seed checks) MUST report `seed_status = 'MATCH'`. If any row is `'MISSING'`, `'DUPLICATE_CONFLICT'`, or `'ATTR_OR_FK_MISMATCH'`, **`STEP B` remains `BLOCKED`**; do **not** blindly reapply `0007_seed_initial_framework.sql` without resolving conflicts first.

---

## 3. Pre-Execution Synthetic Residue Check (All 15 Categories, Read-Only)

Before running `STEP B`, run this **read-only** query covering all `15` synthetic and temporary categories (with `synthetic_answers` checking links to **both** synthetic questions and synthetic attempts) to confirm a clean starting state:

```sql
-- Pre-Flight Check 3: Pre-Execution Synthetic Residue Check (ALL 15 counts MUST equal 0)
WITH synth_q AS (
  SELECT id FROM public.questions
  WHERE stem = 'Gate verification sample question?'
     OR created_by = 'bbbbbbbb-0000-4000-8000-000000000003'
),
synth_mock AS (
  SELECT id FROM public.mock_tests
  WHERE title IN ('Gate Test Mock', 'Gate Mock Cloned Draft')
     OR created_by = 'bbbbbbbb-0000-4000-8000-000000000003'
),
synth_att AS (
  SELECT id FROM public.test_attempts
  WHERE user_id IN (
    'bbbbbbbb-0000-4000-8000-000000000001',
    'bbbbbbbb-0000-4000-8000-000000000002',
    'bbbbbbbb-0000-4000-8000-000000000003'
  )
  OR mock_test_id IN (SELECT id FROM synth_mock)
)
SELECT
  (SELECT COUNT(*) FROM auth.users
   WHERE id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   ) OR email IN ('student_a_gate@test.local', 'student_b_gate@test.local', 'admin_gate@test.local')
     OR email LIKE '%\_gate@test.local' ESCAPE '\') AS synthetic_auth_users,
  (SELECT COUNT(*) FROM public.profiles
   WHERE id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   ) OR email IN ('student_a_gate@test.local', 'student_b_gate@test.local', 'admin_gate@test.local')
     OR email LIKE '%\_gate@test.local' ESCAPE '\') AS synthetic_profiles,
  (SELECT COUNT(*) FROM public.user_roles
   WHERE user_id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   )) AS synthetic_user_roles,
  (SELECT COUNT(*) FROM public.user_preferences
   WHERE user_id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   )) AS synthetic_preferences,
  (SELECT COUNT(*) FROM synth_q) AS synthetic_questions,
  (SELECT COUNT(*) FROM public.question_options WHERE question_id IN (SELECT id FROM synth_q)) AS synthetic_question_options,
  (SELECT COUNT(*) FROM public.question_answer_keys WHERE question_id IN (SELECT id FROM synth_q)) AS synthetic_answer_keys,
  (SELECT COUNT(*) FROM synth_mock) AS synthetic_mocks,
  (SELECT COUNT(*) FROM public.mock_test_sections WHERE mock_test_id IN (SELECT id FROM synth_mock)) AS synthetic_mock_sections,
  (SELECT COUNT(*) FROM public.mock_test_questions WHERE mock_test_id IN (SELECT id FROM synth_mock)) AS synthetic_mock_questions,
  (SELECT COUNT(*) FROM synth_att) AS synthetic_attempts,
  (SELECT COUNT(*) FROM public.test_answers
   WHERE question_id IN (SELECT id FROM synth_q)
      OR attempt_id IN (SELECT id FROM synth_att)) AS synthetic_answers,
  (SELECT COUNT(*) FROM public.student_topic_progress
   WHERE user_id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   )) AS synthetic_topic_progress,
  (SELECT COUNT(*) FROM public.syllabus_units WHERE title = 'Audit Temp Unit') AS audit_temp_units,
  (SELECT COUNT(*) FROM public.syllabus_topics WHERE title = 'Audit Temp Topic') AS audit_temp_topics;
```

- **Gate:** Every one of the `15` counts MUST equal **`0`**.
- **If ANY count is `> 0`:** **`STEP B` is strictly `BLOCKED`**. **Do NOT automatically delete records.** First inspect non-zero rows via read-only `SELECT` queries to verify exact IDs and confirm zero overlap with real user or production data before taking any owner-authorized remediation.

---

## 4. Execute `STEP A` Separately (Real Admin Account Inspection)

> [!IMPORTANT]
> **Real Account vs. Synthetic Fixture Separation**
> - `STEP A` is strictly **read-only** against the real platform owner account (`hackeraddi2003@gmail.com`).
> - `STEP B` isolates all test operations onto synthetic UUIDs (`bbbbbbbb-0000-4000-8000-000000000001`–`0003`) inside `BEGIN; ... ROLLBACK;`.

### `public.user_roles` Schema & Authorization Model
Verified against [0001_extensions_and_types.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0001_extensions_and_types.sql), [0002_users_and_rbac.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0002_users_and_rbac.sql), [0006_row_level_security.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0006_row_level_security.sql), [AdminUsersPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminUsersPage.tsx), and [profileService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/profileService.ts):
- `public.user_roles`: `(id, user_id, role, assigned_by, assigned_at, created_at, updated_at)`, `UNIQUE (user_id, role)` (`uq_user_roles_user_role`). A user may hold multiple role rows (e.g., `'student'` from `handle_new_user()` plus `'admin'` or `'super_admin'`).
- `resolvePrimaryRole()` precedence: `super_admin` > `admin` > `manager` > `content_editor` > `student`.
- **`admin` vs. `super_admin`:**
  - `public.is_admin()` returns `TRUE` for `'super_admin'` or `'admin'` (`/admin` workspace + content/exam/syllabus/PYQ/question-bank/mock CRUD).
  - `public.is_super_admin()` returns `TRUE` **only** for `'super_admin'` (`user_roles_super_admin_only`, `profiles_admin_manage`, `public.assign_user_role()`).

### Read-Only `STEP A` Query (`PHASE_6_MULTI_USER_SECURITY_REPORT.md` lines `58–61`)
Open a **new SQL Editor tab**, paste **only** `STEP A`, and click **Run**:

```sql
-- STEP A: Verify real Administrator role assignment in public.user_roles
SELECT u.id, u.email, r.role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE u.email = 'hackeraddi2003@gmail.com';
```

- **If `role = 'super_admin'` is present:** Verified; leave untouched.
- **If another role is present (e.g., `'student'` or `'admin'`) without `'super_admin'`, or no row exists:** Do **not** blindly insert another role; determine why the current role state exists and obtain explicit owner authorization before any out-of-band role promotion.

---

## 5. Strict Execution Gate & `STEP B` Procedure

**`STEP B` remains `BLOCKED` until ALL of the following are independently `VERIFIED`:**
1. **Check 1A** (`supabase_migrations.schema_migrations`) is reconciled (`0001`–`0018`).
2. **Check 1B** (selected-object smoke check) passes and is treated strictly as a smoke check.
3. **Check 1C** (`1C-Q1`–`1C-Q11`) completes full migration-to-live-schema reconciliation across all **15 categories**, including manual migration-by-migration definition diffing, verification of all **47** triggers (`1C-Q5A`), all **21** expected functions & zero unexpected non-extension functions (`1C-Q6A`/`1C-Q6B`), `pg_proc.proacl` exploded ACLs (`1C-Q7D-1`/`1C-Q7D-2`), and zero `CREATE` privileges on `public` + reconciled built-in, global, and `public`-scoped default ACLs (`1C-Q8A`/`1C-Q8B`/`1C-Q8C`).
4. **Check 2A & Check 2B** confirm exact baseline seed UUIDs, codes, statuses, slugs, and FKs (`14` rows all `seed_status = 'MATCH'`).
5. **Check 3** confirms all `15` pre-execution synthetic residue counts equal **`0`**.
6. **`STEP A`** has been executed and inspected separately.

Once—and only once—all 6 checks are independently **`VERIFIED`**:
1. Open a **fresh SQL Editor tab** (no Pre-Flight checks or `STEP A`).
2. Confirm SQL Editor role is `postgres` (default).
3. Copy lines `66–502` of [PHASE_6_MULTI_USER_SECURITY_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md) **verbatim** (`BEGIN;` at line `66` through `ROLLBACK;` at line `502`).
4. **Preserve intact without modification or weakening:**
   - Single uninterrupted transaction (`BEGIN;` ... `ROLLBACK;`). Never change `ROLLBACK;` to `COMMIT;`.
   - All `7` `DO $$` blocks (`DO #1`–`DO #7`).
   - All `11` negative security assertions (`3b`, `3c`, `3d`, `3e`, `3f` UPDATE, `3f` INSERT, `3g`, `3h`, `4b` save, `4b` submit, `5`).
   - Isolated nested `BEGIN ... EXCEPTION ... END;` blocks catching only expected authorization failures, re-raising unexpected errors (`UNEXPECTED SQL/RPC/TRIGGER ERROR`), and keeping `IF NOT v_denied` / `IF NOT v_locked` assertions strictly outside exception handlers.
5. Click **Run** once.

---

## 6. How to Identify Successful Assertions

Because passing `DO $$` blocks return no rows and `STEP B` concludes with `ROLLBACK;`:
- **Pass Indicator:** Supabase SQL Editor displays **`Success. No rows returned`** (or `Query executed successfully`) with **zero error banners**.
- This confirms all `7` `DO $$` blocks (`82–499`) and all `11` negative assertions (`220–338`, `385–415`, `467–480`) passed without triggering `RAISE EXCEPTION`.

---

## 7. Failure Handling & Transaction-Close Sequencing

If any error banner appears during `STEP B` (`PRECONDITION FAILURE`, `SECURITY FAILURE`, `UNEXPECTED SQL ERROR`, `UNEXPECTED RPC ERROR`, `UNEXPECTED TRIGGER ERROR`, `ADMIN FAILURE`, `SCORING FAILURE`, or `ARCHIVE READ FAILURE`):
1. **Execute `ROLLBACK;` first** in the same SQL Editor tab and **confirm the transaction has ended** (`ROLLBACK` completes or emits `there is no transaction in progress` if PostgreSQL already closed the aborted transaction):
   ```sql
   ROLLBACK;
   ```
2. **Never run residue `SELECT` queries inside an aborted transaction** (`SQLSTATE 25P02`: `current transaction is aborted, commands ignored until end of transaction block`). Confirm transaction termination **before** running Section 8 cleanup verification.
3. Diagnose the failing assertion against migrations `0002`, `0006`, `0011`, `0015`, `0016`, `0017`, or `0018`. Never weaken RLS policies, column grants, or script assertions.

---

## 8. Post-Execution Cleanup Verification (15 Categories) & Recovery

### Exact Sequencing Rules
- **If `STEP B` succeeded:** Confirm `STEP B` reached its final `ROLLBACK;` (`Success. No rows returned`), then execute the 15-category cleanup verification query below in a clean read-only run.
- **If `STEP B` failed:** Execute `ROLLBACK;` first (Section 7), confirm the transaction has completely ended, and **only then** execute the 15-category cleanup verification query below.

```sql
-- Post-Execution Cleanup Verification (Identical to Check 3 — ALL 15 counts MUST equal 0)
WITH synth_q AS (
  SELECT id FROM public.questions
  WHERE stem = 'Gate verification sample question?'
     OR created_by = 'bbbbbbbb-0000-4000-8000-000000000003'
),
synth_mock AS (
  SELECT id FROM public.mock_tests
  WHERE title IN ('Gate Test Mock', 'Gate Mock Cloned Draft')
     OR created_by = 'bbbbbbbb-0000-4000-8000-000000000003'
),
synth_att AS (
  SELECT id FROM public.test_attempts
  WHERE user_id IN (
    'bbbbbbbb-0000-4000-8000-000000000001',
    'bbbbbbbb-0000-4000-8000-000000000002',
    'bbbbbbbb-0000-4000-8000-000000000003'
  )
  OR mock_test_id IN (SELECT id FROM synth_mock)
)
SELECT
  (SELECT COUNT(*) FROM auth.users
   WHERE id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   ) OR email IN ('student_a_gate@test.local', 'student_b_gate@test.local', 'admin_gate@test.local')
     OR email LIKE '%\_gate@test.local' ESCAPE '\') AS synthetic_auth_users,
  (SELECT COUNT(*) FROM public.profiles
   WHERE id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   ) OR email IN ('student_a_gate@test.local', 'student_b_gate@test.local', 'admin_gate@test.local')
     OR email LIKE '%\_gate@test.local' ESCAPE '\') AS synthetic_profiles,
  (SELECT COUNT(*) FROM public.user_roles
   WHERE user_id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   )) AS synthetic_user_roles,
  (SELECT COUNT(*) FROM public.user_preferences
   WHERE user_id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   )) AS synthetic_preferences,
  (SELECT COUNT(*) FROM synth_q) AS synthetic_questions,
  (SELECT COUNT(*) FROM public.question_options WHERE question_id IN (SELECT id FROM synth_q)) AS synthetic_question_options,
  (SELECT COUNT(*) FROM public.question_answer_keys WHERE question_id IN (SELECT id FROM synth_q)) AS synthetic_answer_keys,
  (SELECT COUNT(*) FROM synth_mock) AS synthetic_mocks,
  (SELECT COUNT(*) FROM public.mock_test_sections WHERE mock_test_id IN (SELECT id FROM synth_mock)) AS synthetic_mock_sections,
  (SELECT COUNT(*) FROM public.mock_test_questions WHERE mock_test_id IN (SELECT id FROM synth_mock)) AS synthetic_mock_questions,
  (SELECT COUNT(*) FROM synth_att) AS synthetic_attempts,
  (SELECT COUNT(*) FROM public.test_answers
   WHERE question_id IN (SELECT id FROM synth_q)
      OR attempt_id IN (SELECT id FROM synth_att)) AS synthetic_answers,
  (SELECT COUNT(*) FROM public.student_topic_progress
   WHERE user_id IN (
     'bbbbbbbb-0000-4000-8000-000000000001',
     'bbbbbbbb-0000-4000-8000-000000000002',
     'bbbbbbbb-0000-4000-8000-000000000003'
   )) AS synthetic_topic_progress,
  (SELECT COUNT(*) FROM public.syllabus_units WHERE title = 'Audit Temp Unit') AS audit_temp_units,
  (SELECT COUNT(*) FROM public.syllabus_topics WHERE title = 'Audit Temp Topic') AS audit_temp_topics;
```

- **Expected Result:** All `15` counts equal **`0`**.
- **If Any Count Is `> 0`:** **Halt all testing.** Synthetic records were persisted outside a rolled-back transaction. Do **not** auto-delete; inspect persisted rows with read-only `SELECT` queries first, confirm zero overlap with real user or production curriculum data, and obtain explicit owner authorization before removing verified synthetic fixtures.

---

## 9. Mandatory Live Integration Verification (`NOT TESTED`)

> [!WARNING]
> **Full Phase 6 Security Sign-Off Remains `NOT TESTED`**
> Passing SQL Editor `STEP A` + `STEP B` verifies PostgreSQL engine enforcement under role/claim simulation (`SET LOCAL ROLE authenticated` + `set_config`), **not** live HTTP, GoTrue, or Storage security.

Phase 6 security verification remains incomplete until all three live integration suites pass with real confirmed accounts per [PHASE_6_LIVE_TEST_EXECUTION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_LIVE_TEST_EXECUTION.md):
1. **GoTrue Auth:** Sign-up, email confirmation (`mailer_autoconfirm: false`), login, and session persistence for separate **Student A**, **Student B**, and **Admin** accounts.
2. **PostgREST Bearer JWT Tests:** Cross-student isolation (`test_attempts`, `test_answers`, `student_topic_progress`, `save_mock_answer`, `submit_mock_attempt`, `get_mock_attempt_review`), HTTP column-privilege denials (`questions.explanation`, `question_options.is_correct`, `match_pair_key`), and Admin immutability/archive/clone behavior.
3. **Private Storage (`study-materials`):** Admin upload, Student signed-URL download strictly for published materials, and HTTP rejection of unpublished downloads or unauthorized uploads.
