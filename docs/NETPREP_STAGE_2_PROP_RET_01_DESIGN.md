# NETPrep Stage 2 — Offline Remediation Design: `PROP-RET-01` (`OD-RET-01` Policy B Target)

**Document Revision:** Revision 8 *(Addresses Revision 7 Independent Review Follow-Up Findings `CR-RET-04A` and `CR-RET-10A` against Revision 7 `SHA-256: 46EAEA8865BAE41C52D290BFCBCABF8DB00939BAD1D59FB06ECB4DA3C0D54E02`, while preserving accepted `CR-RET-03` and `CR-RET-06` designs unchanged)*  
**Document Status:** **`OFFLINE DESIGN SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`**  
**Policy Approval Status:** **`PROPOSED TARGET (POLICY B: AUDITED PRE-PROFILE FULL PURGE) — NOT OWNER-APPROVED`**  
**Unresolved Pre-Approval Dependencies:** **`PROP-WRK-01` (`_is_trusted_auth_worker_context()` + Edge Secret Key Versioning Infrastructure) + Stage 4 Companion RPC, `admin_activity_logs`, & Trigger Harmonization (`Sec 4`, `Sec 6.1A`) + Stage 3/Staging Runtime & Empirical Backup Verification.**  
**Companion Target Baseline:** [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) **Revision 13** (`SHA-256: A62BCE190A7B938B45E7A2E51E6D04567374147636D657CA142BF033F8C4AC1A` — **Unmodified**)  
**Migration Baseline:** `HEAD = 0a1c45c604f5a91b6298e60cdc3ee2ddf3319d22` | Migrations `0001`–`0018` intact (`18` `.sql` files, `50` tables) | Migration `0019` **ABSENT AND NOT AUTHORIZED**.

> [!CAUTION]
> **STRICT GOVERNANCE & ZERO-EXECUTION BOUNDARY:**
> - **Offline Design Only:** `PROP-RET-01` Policy B remains a **proposed target, NOT owner-approved**.
> - **Zero Side Effects:** Companion Spec Revision 13, all 6 frozen Stage 2 baselines, migrations `0001`–`0018`, `src/`, and Git history remain untouched. Zero SQL was executed, zero database connections were opened, and zero Git commits/pushes were made.
> - **Active Companion Locks:** `OD-S1-T1 = HOLD / NOT AUTHORIZED`, `Gate 08 = FAIL_STOP`, `Stage 2 Design Freeze = BLOCKED`, `Stage 3 = BLOCKED`, `Staging / Production = NOT AUTHORIZED`, `Migration 0019+ = NOT AUTHORIZED`.

---

## 0. Independent Review Remediation Disposition (`Revision 7` -> `Revision 8`)

| Finding ID | Revision 7 Verdict | Revision 8 Design Disposition (Offline Design Only — Findings Remain Open Until Independent Review & Stage 3/Staging Verification) | Section(s) |
|---|---|---|---|
| **`CR-RET-03`** | **PASS (Design Level)** | **Preserved Unchanged:** Deterministic caller-supplied `p_caller_initiated_by_kind` + `p_target_user_id` HMAC binding via `KEYS[stored_ver]`, cross-checked against immutable stored `initiated_by_kind` + `request_binding_hmac_sha256`; `NP503_KEY_VERSION_UNAVAILABLE` & overlap retention intact. *(Runtime pending `RET-POLB-06`.)* | `Sec 5.1`, `Sec 7` |
| **`CR-RET-06`** | **PASS (Design Level)** | **Preserved Unchanged:** Mandatory `p_receipt_claim_token` fencing on `POST /erasure-receipt/ack` & `system_confirm_erasure_receipt_delivered()`, `409 STALE_OR_EXPIRED_CLAIM` stale-ACK rejection, deterministic salt-free DB receipt, and key-version retirement gate intact. *(Runtime pending `RET-POLB-07`.)* | `Sec 2.1`, `Sec 6.2`, `Sec 7` |
| **`CR-RET-04A`** (`CR-RET-04`/`11`) | **PARTIAL PASS (`CR-RET-04A` Open)** | **Design Remediation Applied (Pending Review & Runtime Proof):** Replaced silent `COALESCE(NEW.details, NEW.metadata, ...)` precedence with strict fail-closed **Dual-Payload Mutual Exclusion** (`IF NEW.details IS NOT NULL AND NEW.metadata IS NOT NULL AND NEW.metadata <> '{}'::jsonb -> RAISE 'NP400_AUDIT_DUAL_METADATA_CONFLICT'`, accounting for `0005` column default `'{}'::jsonb`), plus `NP400_AUDIT_ACTION_CODE_MISMATCH` guard; expanded `RET-POLB-08` with positive and negative dual-metadata cases. **`RET-POLB-13` (Backup/DR evidence) explicitly remains an empirical Stage 3/Staging gate — NOT claimed passed.** | `Sec 6.1A`, `Sec 6.3`, `Sec 7` |
| **`CR-RET-10A`** (`CR-RET-10`) | **PARTIAL PASS (`CR-RET-10A` Open)** | **Design Remediation Applied (Pending Review & Runtime Proof):** Added executable `pg_catalog.pg_trigger` preflight `DO $$ ... END $$;` assertion verifying strictly `1` enabled `AFTER INSERT FOR EACH ROW` trigger named `on_auth_user_created` on `auth.users` pointing to exact `'public.handle_new_user()'::regprocedure` OID and `0` alternate triggers anywhere referencing `handle_new_user()`, plus expanded `RET-POLB-12 (g)` covering disabled, duplicate, wrong-timing/event/level, wrong-function, and alternate triggers; preserved `worker_initial_reconcile` fencing (`Sec 4.3`). | `Sec 4.2`, `Sec 4.3`, `Sec 7` |
| **`CR-RET-05`** | **OPEN (Retained)** | `PROP-WRK-01` (`_is_trusted_auth_worker_context()` + Edge Secret runtime isolation) remains explicitly **OPEN / UNVERIFIED** pending empirical Stage 3/Staging proof (`RET-POLB-09`). | Header, `Sec 5.3`, `Sec 7` |

---

## 1. Canonical Master Table & Column Inventory (`CR-RET-01` Single Source of Truth)

Every table in [`supabase/migrations/`](../supabase/migrations/) (`0001`–`0018`: **`50`** tables) and [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) Revision 13 (**`16`** tables) = **`66`** distinct existing/Rev-13 tables (+ `storage.objects` + **`4`** newly proposed Policy B control/audit tables `#67–#70`).

### 1.1 Group A — User Root & Account Security / Auth Sync (`7` Tables; All `7` Student-Erased in Phase 2)

| # | Table | Origin | Current User-Root / Child FK(s) | Current Actor FK(s) | Proposed Policy B Classification | Phase 2 Action |
|---|---|---|---|---|---|---|
| 1 | `public.profiles` | `0002:3` | `id -> auth.users(id) CASCADE` | *(none)* | **Root FK -> `id -> auth.users(id) ON DELETE RESTRICT`** *(1 root FK)* | Frozen Phase 1; deleted LAST in Phase 2 (`'tier0_profile_delete'`) |
| 2 | `public.user_roles` | `0002:15` | `user_id -> profiles(id) CASCADE` | `assigned_by -> profiles(id) SET NULL` | **Direct student-child FK `user_id -> profiles(id) RESTRICT`**; `assigned_by -> profiles(id) RESTRICT` | Delete `user_id` rows (`'student'` only) |
| 3 | `public.user_preferences` | `0002:26` | `user_id -> profiles(id) CASCADE` *(PK=`user_id`)* | *(none)* | **Direct student-child FK `user_id -> profiles(id) RESTRICT`** | Delete via consumed `tier0_child_delete:user_preferences` |
| 4 | `public.profile_maintenance_auth_log` | `Spec:207` | `target_profile_id -> profiles(id) RESTRICT` | `actor_id -> profiles(id) RESTRICT` | **Direct student-child FK `target_profile_id -> profiles(id) RESTRICT`**; `actor_id -> profiles(id) RESTRICT` | Delete `target_profile_id` rows via XID receipt |
| 5 | `public.account_auth_sync_locks` | `Spec:3453` | `target_user_id` *(no FK in Rev 13)* | *(none)* | **Direct student-child FK `target_user_id -> profiles(id) RESTRICT`** *(mandatory, CR-RET-07)* | Delete `target_user_id` row via XID receipt AFTER outbox clear |
| 6 | `public.account_auth_outbox` | `Spec:3463` | `target_user_id` *(no FK in Rev 13)* | `created_by` *(no FK in Rev 13)* | **Direct student-child FK `target_user_id -> profiles(id) RESTRICT`**; `created_by -> profiles(id) RESTRICT` | Delete `target_user_id` non-`'processing'` rows via XID receipt |
| 7 | `public.account_auth_delivery_attempts` | `Spec:3479` | Indirect: `outbox_id -> account_auth_outbox(id) RESTRICT` | *(none)* | **Indirect child `RESTRICT` path (`outbox_id`)** | Delete child attempts via XID receipt FIRST |

**Group A Canonical Tally:** **`7`** tables | **`1`** root FK + **`5`** direct student-child FKs + **`1`** indirect child path = **`7`** student-erased tables | **`3`** actor columns.

### 1.2 Group B — Academic Attempts, Answers, Snapshots & Historical Maintenance Audit (`16` Tables)

| # | Table | Origin | User/Parent FK | Category / Phase 2 Action |
|---|---|---|---|---|
| 8 | `public.test_attempts` | `0004:134` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`Direct student-child FK -> profiles(id) RESTRICT`).** |
| 9 | `public.test_answers` | `0004:151` | Indirect: `attempt_id -> test_attempts(id) RESTRICT` (`[5A]`) | **Student-Erased (`Indirect child RESTRICT`).** |
| 10 | `public.mock_attempt_section_snapshots` | `Spec:2633` | Indirect: `attempt_id -> test_attempts(id) RESTRICT` | **Student-Erased (`Indirect child RESTRICT`).** |
| 11 | `public.mock_attempt_question_snapshots` | `Spec:2643` | Indirect: `attempt_id -> test_attempts(id) RESTRICT` | **Student-Erased (`Indirect child RESTRICT`).** |
| 12 | `public.mock_attempt_grading_snapshots` | `Spec:2663` | Indirect: `(attempt_id, question_id) -> question_snapshots RESTRICT` | **Student-Erased (`Indirect child RESTRICT`).** |
| 13 | `public.practice_sessions` | `0012:24` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`Direct student-child FK -> profiles(id) RESTRICT`).** |
| 14 | `public.practice_session_questions` | `0012:53` | Indirect: `session_id -> practice_sessions(id) RESTRICT` (`[5A]`) | **Student-Erased (`Indirect child RESTRICT`).** |
| 15 | `public.practice_session_answers` | `0012:63` | `user_id -> profiles(id) CASCADE`; `session_id` / snapshot `RESTRICT` | **Student-Erased (`Direct student-child FK -> profiles(id) RESTRICT`).** |
| 16 | `public.practice_session_question_snapshots` | `Spec:1641` | Indirect: `session_id -> practice_sessions(id) RESTRICT` | **Student-Erased (`Indirect child RESTRICT`).** |
| 17 | `public.pyq_attempts` | `0010:107` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`Direct student-child FK -> profiles(id) RESTRICT`).** |
| 18 | `public.pyq_attempt_question_snapshots` | `Spec:1699` | `attempt_id -> pyq_attempts(id) RESTRICT`; `user_id -> profiles(id) RESTRICT` | **Student-Erased (`Direct student-child FK -> profiles(id) RESTRICT` + `attempt_id RESTRICT`).** |
| 19 | `public.historical_maintenance_audit_log` | `Spec:1735` | *(no profile/auth FK)* | **RETAINED — Maintenance Audit Ledger (`Sec 6.1`).** |
| 20 | `public.historical_maintenance_audit_targets` | `Spec:1755` | `audit_log_id -> historical_maintenance_audit_log(id) RESTRICT` | **RETAINED — Maintenance Target Log (`Sec 6.1`).** |
| 21 | `public.practice_snapshot_maintenance_audit_targets` | `Spec:1767` | `audit_log_id -> historical_maintenance_audit_log(id) RESTRICT` | **RETAINED — Maintenance Target Log (`Sec 6.1`).** |
| 22 | `public.pyq_maintenance_audit_targets` | `Spec:1841` | `audit_log_id -> historical_maintenance_audit_log(id) RESTRICT` | **RETAINED — Maintenance Target Log (`Sec 6.1`).** |
| 23 | `public.mock_maintenance_audit_targets` | `Spec:2688` | `audit_log_id -> historical_maintenance_audit_log(id) RESTRICT` | **RETAINED — Maintenance Target Log (`Sec 6.1`).** |

**Group B Canonical Tally:** **`16`** tables (`6` migration + `10` Companion Rev 13) | **`11`** student-erased (`5` direct `profiles(id)` FKs + `6` indirect `RESTRICT`) + **`5`** retained maintenance ledger/target tables.

### 1.3 Group C — Student Progress, Bookmarks, Notifications & Idempotency (`16` Tables)

| # | Table | Origin | PK Column | Current User/Actor FK | Proposed Policy B Action (`ON DELETE RESTRICT`) |
|---|---|---|---|---|---|
| 24 | `public.student_topic_progress` | `0005:3` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 25 | `public.student_paper_progress` | `0005:20` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 26 | `public.study_sessions` | `0005:34` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 27 | `public.student_weak_topics` | `0005:49` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 28 | `public.revision_schedules` | `0005:62` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 29 | `public.study_targets` | `0005:77` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 30 | `public.user_notifications` | `0005:106` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 31 | `public.student_subtopic_progress` | `0008:77` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 32 | `public.material_reading_progress` | `0010:22` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 33 | `public.material_bookmarks` | `0010:36` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 34 | `public.video_learning_progress` | `0010:63` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 35 | `public.pyq_bookmarks` | `0010:120` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 36 | `public.question_bookmarks` | `0012:81` | `id` | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 37 | `public.student_practice_preferences` | `0012:95` | **`user_id`** | `user_id -> profiles(id) CASCADE` | **Student-Erased (`-> profiles(id) RESTRICT` + consumed `tier0_child_delete`)** |
| 38 | `public.student_rpc_idempotency` | `Spec:1609` | composite PK | `user_id UUID NOT NULL` *(no FK)* | **Student-Erased (`user_id -> profiles(id) RESTRICT`; purges `'completed'`/`'expired_tombstone'`)** |
| 39 | `public.admin_rpc_idempotency` | `Spec:529` | composite PK | `actor_id UUID NOT NULL` *(placeholder)* | **Privileged Actor Guarded — NOT Student-Erased (`actor_id -> profiles(id) RESTRICT`)** |

**Group C Canonical Tally:** **`16`** tables | **`15`** direct student-child FKs referencing `profiles(id)` (`#24`–`#38`, all student-erased) + **`1`** actor-protected table (`#39`).

### 1.4 Group D — Content Authorship & Admin Accountability (`20` Tables; `21` Actor Columns; None Student-Erased)

| # | Table | Origin | Actor Column(s) (`Current: ON DELETE SET NULL`) | Proposed Policy B FK & Classification |
|---|---|---|---|---|
| 40 | `public.official_sources` | `0003:11` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 41 | `public.exam_cycles` | `0003:30` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 42 | `public.exam_subjects` | `0003:49` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 43 | `public.exam_information` | `0003:69` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 44 | `public.exam_notifications` | `0003:88` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 45 | `public.eligibility_criteria` | `0003:107` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 46 | `public.papers` | `0003:125` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 47 | `public.syllabus_units` | `0003:142` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 48 | `public.syllabus_topics` | `0003:159` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 49 | `public.syllabus_subtopics` | `0003:173` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 50 | `public.study_materials` | `0004:25` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 51 | `public.youtube_resources` | `0004:45` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 52 | `public.question_banks` | `0004:57` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 53 | `public.questions` | `0004:77` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Content)* |
| 54 | `public.mock_tests` | `0004:119`, `0016:28` | `created_by`, `owner_id` *(`2` cols)* | **Both** `-> profiles(id) RESTRICT` *(Curriculum Content)* |
| 55 | `public.notifications` | `0005:101` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Notification Template)* |
| 56 | `public.admin_activity_logs` | `0005:120` | `actor_id` | **RETAINED Audit Log (`actor_id -> RESTRICT`; closed vocabularies Sec 6.1)** |
| 57 | `public.content_approval_logs` | `0005:136` | `reviewer_id` | **RETAINED Audit Log (`reviewer_id -> RESTRICT`; finite `notes` vocabulary Sec 6.1)** |
| 58 | `public.exam_patterns` | `0008:52` | `created_by` | `created_by -> profiles(id) RESTRICT` *(Curriculum Config)* |
| 59 | `public.question_import_jobs` | `0012:107` | `actor_id` | **RETAINED Operational Job Log (`actor_id -> RESTRICT`; `0` free-text cols Sec 6.1)** |

**Group D Canonical Tally:** **`20`** distinct migration tables | **`21`** actor columns.

### 1.5 Group E — Non-User Curriculum / Child Content Tables (`7` Tables) + `storage.objects`

| # | Table | Origin | User-Root / Actor Columns | Classification Under Policy B |
|---|---|---|---|---|
| 60 | `public.material_categories` | `0004:3` | None (`0`) | Unaffected |
| 61 | `public.question_options` | `0004:82` | None (`0`) | Unaffected |
| 62 | `public.previous_year_questions` | `0004:95` | None (`0`) | Unaffected |
| 63 | `public.mock_test_questions` | `0004:124` | None (`0`) | Unaffected |
| 64 | `public.question_answer_keys` | `0010:92` | None (`0`) | Unaffected |
| 65 | `public.question_import_errors` | `0012:119` | None (`0`) | **RETAINED Error Log (`IMPORT_ROW_<N>` + closed `NP*` codes; ZERO hashes Sec 6.1)** |
| 66 | `public.mock_test_sections` | `0016:44` | None (`0`) | Unaffected |
| + | `storage.objects` (`study-materials`) | `0011:187` | Supabase `owner` UUID (`admin` only) | Privileged admins excluded from student Policy B purge |

### 1.6 Master Derived Totals (`100%` Reconciled Across Sections `1.1–1.5`, `2`, `4.4`, & `6.1`)

| Metric | Exact Breakdown Across Canonical Tables `#1–#70` | Exact Count |
|---|---|---|
| Existing Migration Tables (`0001`–`0018`) | Group A(`3`) + Group B(`6`) + Group C(`14`) + Group D(`20`) + Group E(`7`) | **`50`** |
| Stage 2 Companion Spec Rev 13 Tables | Group A(`4`) + Group B(`10`) + Group C(`2`) + Group D(`0`) + Group E(`0`) | **`16`** |
| Newly Proposed Policy B Audit / Control Tables | `#67` `account_erasure_audit_log`, `#68` `account_erasure_audit_targets`, `#69` `emergency_maintenance_auth_log`, `#70` `signup_provisioning_auth_log` | **`4`** |
| **Root FK Referencing `auth.users(id)`** | `#1`: `public.profiles(id) -> auth.users(id) ON DELETE RESTRICT` | **`1`** |
| **Direct Student-Child FKs Referencing `public.profiles(id)`** | Group A(`5`) + Group B(`5`) + Group C(`15`) | **`25`** |
| **Indirect Child `ON DELETE RESTRICT` Paths** | Group A(`1`) + Group B(`6`) | **`7`** |
| **Total Student-Owned / Auth Tables Purged in Phase 2 (`RET-POLB-02`)** | `1 + 25 + 7` = Group A(`7`) + Group B academic(`11`) + Group C student(`15`) | **`33`** |
| **Retained Ledger Tables: Erasure & Maintenance** | Group B `#19..#23` (`5`) + Proposed `#67`, `#68` (`2`) | **`7`** |
| **Retained Operational Audit / Control Logs** | Group D `#56` `admin_activity_logs`, `#57` `content_approval_logs`, `#59` `question_import_jobs` (`3`) + Group E `#65` `question_import_errors` (`1`) + Proposed `#69` `emergency_maintenance_auth_log`, `#70` `signup_provisioning_auth_log` (`2`) | **`6`** |
| **Total Retained Audit & Operational Log Tables (`Sec 6.1`)** | `7` (Ledgers) + `6` (Operational/Break-Glass/Signup Control Logs) | **`13`** |
| **Total Privileged Actor Columns (`ON DELETE RESTRICT`)** | Group D(`21` across `20` tables) + Group A(`3`) + Group C(`1`: `#39`) | **`25` cols across `24` tables** |

---

## 2. Proposed PII-Free Erasure Ledger, Versioned Binding & Atomic Guard Consumption (`CR-RET-03`, `CR-RET-04`, `CR-RET-06`, `CR-RET-08`)

### 2.1 Strictly Typed Erasure Ledger Schema (`7`-State Machine + `5`-State Claim-Fenced Receipt Delivery)

```sql
-- PROPOSED TABLES (#67, #68) — OFFLINE DESIGN ONLY, NOT AUTHORIZED
CREATE TABLE IF NOT EXISTS public.account_erasure_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  erasure_request_key UUID NOT NULL UNIQUE,
  xact_id xid8 NOT NULL DEFAULT pg_catalog.pg_current_xact_id(),

  -- CR-RET-03 Immutable Origin & Versioned Keyed Binding (Never Cleared on auth_deleted!)
  initiated_by_kind TEXT NOT NULL CHECK (initiated_by_kind IN ('self_service_student', 'super_admin_erasure')),
  binding_hmac_key_version SMALLINT NOT NULL CHECK (binding_hmac_key_version >= 1),
  request_binding_hmac_sha256 TEXT NOT NULL CHECK (request_binding_hmac_sha256 ~ '^[0-9a-f]{64}$'),

  retention_policy_basis TEXT NOT NULL DEFAULT 'PROP-RET-01_POLICY_B'
    CHECK (retention_policy_basis = 'PROP-RET-01_POLICY_B'),

  -- Ephemeral coordination UID: present ONLY until Phase 3 GoTrue auth_deleted, then FORCED NULL!
  pending_auth_user_id UUID NULL,

  -- CR-RET-06 Atomic Single-Claim Receipt State & Key Versioning (Salt NEVER persisted in Postgres!)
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

  -- Explicit 7-state execution machine (CR-RET-03)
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
```

- Retain `_is_valid_erasure_counts_jsonb(JSONB)` (`7` integer keys) and `REVOKE ALL FROM PUBLIC, anon, authenticated;`; trigger enforces immutability of `erasure_request_key`, `initiated_by_kind`, `binding_hmac_key_version`, `request_binding_hmac_sha256`, `receipt_secret_key_version`, `erasure_receipt_sha256`, and `initiated_at`.

### 2.2 Atomic Target Consumption & End-of-Phase-2 Scrub (`CR-RET-08`)

Protected triggers execute single-use atomic row consumption (`UPDATE public.account_erasure_audit_targets ... WHERE a.xact_id = pg_catalog.pg_current_xact_id() AND a.erasure_state = 'phase2_db_purge_in_progress' AND t.consumed = FALSE RETURNING t.target_row_id`), and `system_execute_policy_b_db_purge()` deletes consumed rows in `account_erasure_audit_targets` immediately before completing Phase 2 (`0` raw `target_user_id` survives commit).

---

## 3. Unified Foreign-Key & Privileged Actor Rules (`CR-RET-01`, `CR-RET-07`)

1. **`1` Root FK:** `public.profiles(id) -> auth.users(id) ON DELETE RESTRICT`.
2. **`25` Direct Student-Child FKs Referencing `profiles(id)`:** Mandatory `ON DELETE RESTRICT` across Group A (`5`), Group B (`5`), Group C (`15`).
3. **`7` Indirect Child Paths:** `ON DELETE RESTRICT`.
4. **`25` Privileged Actor Columns Across `24` Tables:** All `ON DELETE RESTRICT`; Pure-Student check rejects `42501` if user holds non-`'student'` roles or appears in ANY of the `25` actor columns.

---

## 4. Complete RPC Inventory, Operation-Bound Tier 0 Trigger & XID Signup Auth (`CR-RET-02`, `CR-RET-10`)

### 4.1 Source-Backed Inventory of All Student RPCs (`10` Mutating + `5` Read-Only + `1` Helper = `16`)

1. **`10` Mutating Student RPCs (`0/10` currently Tier 0 compliant — ALL `10` require Stage 4 Tier 0 retrofit):** `create_practice_session`, `pause_practice_session`, `resume_practice_session`, `save_practice_answer`, `commit_practice_answer`, `submit_practice_session`, `submit_pyq_attempt`, `start_mock_attempt`, `save_mock_answer`, `submit_mock_attempt`. Step 0 acquires `SELECT 1 FROM public.profiles WHERE id = v_user_id AND is_active = TRUE AND effective_account_state = 'active' FOR KEY SHARE` strictly **BEFORE** any advisory lock, idempotency insert, parent `FOR UPDATE`, or Class 3 `FOR SHARE`.
2. **`5` Read-Only `STABLE` RPCs + `is_account_active()`:** Pre-freeze in-flight `STABLE` reads intentionally finish on their MVCC snapshot without blocking Phase 1; post-Phase-1 reads reject `42501`/`0` rows; Storage drops direct `SELECT` and rejects signed URLs `403`.

### 4.2 Transaction-Bound Signup Provisioning Auth Table (`#70`) & Hardened `handle_new_user()` (`CR-RET-10`)

Replaces trigger-depth-only signup checking with exact single-use XID authorization generated **exclusively** inside `on_auth_user_created -> handle_new_user()`:

```sql
-- PROPOSED TABLE (#70) — OFFLINE DESIGN ONLY, NOT AUTHORIZED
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

-- Inside Stage 4 hardened handle_new_user() replacement (Companion Spec Rev 13 & 0002 remain untouched on disk):
-- 1. Runtime check ensures handle_new_user() can ONLY act when invoked by the exact canonical auth.users trigger:
--    IF TG_RELID <> 'auth.users'::regclass OR TG_OP <> 'INSERT' OR TG_WHEN <> 'AFTER'
--       OR TG_LEVEL <> 'ROW' OR TG_NAME <> 'on_auth_user_created' THEN
--      RAISE EXCEPTION 'Forbidden: handle_new_user restricted to auth.users.on_auth_user_created' USING ERRCODE = '42501';
--    END IF;
-- 2. Inserts two single-use tokens in current TX BEFORE inserting profiles / user_preferences:
--    INSERT INTO public.signup_provisioning_auth_log (target_user_id, target_table)
--    VALUES (NEW.id, 'public.profiles'), (NEW.id, 'public.user_preferences');
-- 3. trg_00_require_active_unlocked_profile() atomically consumes the matching row (`consumed = FALSE -> TRUE`).

-- EXECUTABLE STAGE 4 MIGRATION 0019+ PREFLIGHT ASSERTION (CR-RET-10A — OFFLINE DESIGN ONLY, NOT EXECUTED):
DO $$
DECLARE
  v_auth_users_oid       OID := to_regclass('auth.users');
  v_handle_new_user_oid  OID := to_regprocedure('public.handle_new_user()');
  v_canonical_cnt        INTEGER := 0;
  v_named_total_cnt      INTEGER := 0;
  v_fn_total_refs        INTEGER := 0;
BEGIN
  IF v_auth_users_oid IS NULL OR v_handle_new_user_oid IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_CR_RET_10A: missing auth.users (%) or public.handle_new_user() (%)',
      v_auth_users_oid, v_handle_new_user_oid USING ERRCODE = '42501';
  END IF;

  -- (1) Strictly 1 enabled ('O') AFTER INSERT FOR EACH ROW (tgtype & 127 = 5) trigger named 'on_auth_user_created'
  --     on auth.users invoking exact public.handle_new_user() OID with no WHEN clause / column filter.
  SELECT COUNT(*) INTO v_canonical_cnt
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal
    AND t.tgrelid = v_auth_users_oid
    AND t.tgname = 'on_auth_user_created'
    AND t.tgenabled = 'O'
    AND (t.tgtype & 127) = 5  -- ROW(1) + INSERT(4); BEFORE(2)=0, DELETE(8)=0, UPDATE(16)=0, TRUNCATE(32)=0, INSTEAD(64)=0
    AND t.tgfoid = v_handle_new_user_oid
    AND t.tgqual IS NULL
    AND COALESCE(pg_catalog.array_length(t.tgattr, 1), 0) = 0;

  -- (2) Total triggers named 'on_auth_user_created' on auth.users (catches disabled/wrong-timing/wrong-function).
  SELECT COUNT(*) INTO v_named_total_cnt
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal
    AND t.tgrelid = v_auth_users_oid
    AND t.tgname = 'on_auth_user_created';

  -- (3) Total triggers ANYWHERE across ALL tables/schemas calling public.handle_new_user() (catches alternates/duplicates).
  SELECT COUNT(*) INTO v_fn_total_refs
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal
    AND t.tgfoid = v_handle_new_user_oid;

  IF v_canonical_cnt <> 1 OR v_named_total_cnt <> 1 OR v_fn_total_refs <> 1 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAIL_CR_RET_10A: canonical=%, named_on_auth=%, total_fn_refs=%',
      v_canonical_cnt, v_named_total_cnt, v_fn_total_refs USING ERRCODE = '42501';
  END IF;
END;
$$;
```

**Stage 4 `profile_maintenance_auth_log` Constraint Hardening (`CR-RET-10`):** Companion Spec Rev 13 (`Spec:224-228`) remains immutable on disk; Stage 4 Migration `0019+` MUST tighten `chk_profile_maint_auth_actor_scope` so `'worker_initial_reconcile'` requires **`worker_claim_token IS NOT NULL AND worker_fencing_epoch IS NOT NULL AND allowed_columns = ARRAY['auth_sync_status', 'auth_sync_version']`** (matching `'worker_ban_confirm'`, `'worker_reactivation_confirm'`, and `'account_erasure_freeze'`).

### 4.3 Complete Operation-Scoped Tier 0 Trigger (`trg_00_require_active_unlocked_profile()` — `CR-RET-10`)

```sql
-- COMPLETE OPERATION-SCOPED TRIGGER (PROPOSED — OFFLINE DESIGN ONLY, NOT AUTHORIZED)
CREATE OR REPLACE FUNCTION public.trg_00_require_active_unlocked_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp -- Per PROP-SP-01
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

  -- Schema-verified PK / owner extraction per TG_TABLE_NAME before inspecting id vs user_id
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

  -- Compute exact changed columns on profiles UPDATE before authorizing any maintenance/freeze branch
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

  -- Branch A (+ D super_admin exception): Authenticated End-User JWT Session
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
        RETURN NEW; -- Handed off to trg_01_guard_profile_protected_columns for state transition & consumption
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

  -- Branch C: Operation-Bound Signup Provisioning (single-use token minted ONLY by handle_new_user ON auth.users!)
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

  -- Branch D (Worker): Operation-, Column-, Claim-Token-, & Fencing-Epoch-Bound Profile Maintenance & Phase 1 Freeze
  IF TG_TABLE_NAME = 'profiles' AND TG_OP = 'UPDATE' AND public._is_trusted_auth_worker_context() THEN
    SELECT l.* INTO v_log FROM public.profile_maintenance_auth_log l
    WHERE l.xact_id = pg_catalog.pg_current_xact_id() AND l.target_profile_id = OLD.id
      AND l.expected_auth_sync_version = OLD.auth_sync_version AND l.actor_kind = 'system_auth_worker'
      AND l.consumed = FALSE
    ORDER BY l.created_at ASC, l.id ASC LIMIT 1 FOR UPDATE;

    IF FOUND AND cardinality(v_changed_cols) >= 1 AND (v_changed_cols <@ v_log.allowed_columns) THEN
      IF v_log.authorized_operation IN ('worker_ban_confirm', 'worker_reactivation_confirm') THEN
        SELECT EXISTS (
          SELECT 1 FROM public.account_auth_sync_locks lk
          WHERE lk.target_user_id = OLD.id AND lk.lock_owner_token = v_log.worker_claim_token
            AND lk.lock_fencing_epoch = v_log.worker_fencing_epoch AND lk.lease_expires_at > pg_catalog.clock_timestamp()
        ) INTO v_lock_valid;
        SELECT EXISTS (
          SELECT 1 FROM public.account_auth_outbox ob
          WHERE ob.id = v_log.outbox_id AND ob.target_user_id = OLD.id
            AND ob.auth_sync_version = OLD.auth_sync_version AND ob.status = 'processing'
            AND ob.action = CASE WHEN v_log.authorized_operation = 'worker_ban_confirm' THEN 'ban' ELSE 'unban' END
        ) INTO v_outbox_valid;
        IF v_lock_valid AND v_outbox_valid THEN RETURN NEW; END IF;

      ELSIF v_log.authorized_operation = 'worker_initial_reconcile'
            AND v_log.worker_claim_token IS NOT NULL
            AND v_log.worker_fencing_epoch IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.account_auth_sync_locks lk
          WHERE lk.target_user_id = OLD.id
            AND lk.lock_owner_token = v_log.worker_claim_token
            AND lk.lock_fencing_epoch = v_log.worker_fencing_epoch
            AND lk.lease_expires_at >= pg_catalog.clock_timestamp()
        ) INTO v_lock_valid;
        IF v_lock_valid
           AND v_log.allowed_columns = ARRAY['auth_sync_status', 'auth_sync_version']
           AND (v_changed_cols <@ v_log.allowed_columns)
           AND v_log.expected_auth_sync_version = OLD.auth_sync_version
           AND OLD.auth_sync_status = 'unverified' AND NEW.auth_sync_status = 'synced'
           AND NEW.auth_sync_version = OLD.auth_sync_version + 1 THEN
          RETURN NEW;
        END IF;

      ELSIF v_log.authorized_operation = 'account_erasure_freeze' THEN
        -- Strict freeze field scope: identity columns untouched; ONLY state/sync cols allowed!
        SELECT EXISTS (
          SELECT 1 FROM public.account_erasure_audit_log a
          JOIN public.account_auth_sync_locks lk ON lk.target_user_id = OLD.id
          WHERE a.xact_id = pg_catalog.pg_current_xact_id() AND a.erasure_state = 'freezing_initiated'
            AND a.pending_auth_user_id = OLD.id AND a.worker_claim_token = v_log.worker_claim_token
            AND a.lease_expires_at >= pg_catalog.clock_timestamp()
            AND lk.lock_owner_token = v_log.worker_claim_token AND lk.lock_fencing_epoch = v_log.worker_fencing_epoch
            AND lk.lease_expires_at >= pg_catalog.clock_timestamp()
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

  -- Branch F: Tightly Scoped Break-Glass Emergency Maintenance (NO blanket postgres bypass!)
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
```

### 4.4 RLS vs. Trigger Layer Separation & Break-Glass Emergency Log (`#69`)

- **RLS (`USING` / `WITH CHECK`):** Enforces row-level security predicates on row access (`SELECT` filtering and `INSERT`/`UPDATE`/`DELETE` row checks per JWT role). RLS does not acquire a blocking `FOR KEY SHARE` lock on `public.profiles`.
- **Trigger (`trg_00_require_active_unlocked_profile`):** Acquires pessimistic row locks (`FOR KEY SHARE` on `profiles`) and enforces exact operation-scoped internal authorization (`Sec 4.3`).
- **`#69` `public.emergency_maintenance_auth_log`:** Time-bounded, ticket-bound (`^NETPREP-[A-Z0-9-]{3,40}$`), `OWNER_AUTH`-bound, `(xact_id, target_table, target_op, target_pk_id)` single-use consumed table (`REVOKE ALL FROM PUBLIC, anon, authenticated;`). Zero blanket `session_user = 'postgres'` bypass remains.

---

## 5. End-to-End 7-State Erasure Saga, Deterministic HMAC Binding & Recovery (`CR-RET-03`, `CR-RET-05`)

### 5.1 Deterministic Key-Versioned HMAC Lookup & Mismatch Protocol (`CR-RET-03`)

1. Worker receives `(p_target_user_id, p_erasure_request_key, p_caller_initiated_by_kind)` after caller JWT authentication.
2. **Pre-Lookup (`system_get_erasure_binding_meta(p_erasure_request_key)`):** Restricted to `_is_trusted_auth_worker_context()`; returns `(found, stored_key_ver, stored_initiated_by_kind, erasure_state)`:
   - **Case 1 (`found = FALSE`):** Worker picks `k_use := ACTIVE_BINDING_HMAC_KEY_VERSION` and computes `v_hmac := HMAC_SHA256(NETPREP_ERASURE_BINDING_HMAC_KEYS[k_use], lower(p_erasure_request_key) || '|' || lower(p_target_user_id) || '|' || p_caller_initiated_by_kind)`. If concurrent insert lost a rotation race (`ON CONFLICT DO NOTHING`), re-reads `stored_key_ver` and jumps cleanly to Case 2.
   - **Case 2 (`found = TRUE`):**
     1. Look up `NETPREP_ERASURE_BINDING_HMAC_KEYS[stored_key_ver]` in Edge Secrets. If absent/retired -> **immediately fail closed `NP503_KEY_VERSION_UNAVAILABLE`** (`503` — NEVER fall back to active key and NEVER return `NP409`!).
     2. Check caller vs stored initiator (`IF p_caller_initiated_by_kind IS DISTINCT FROM stored_initiated_by_kind -> NP409`).
     3. Deterministically recompute `v_verify_hmac` using **`KEYS[stored_key_ver]`** and **caller-supplied** `(lower(p_erasure_request_key), lower(p_target_user_id), p_caller_initiated_by_kind)`.
     4. Inside `system_begin_or_resume_erasure()`, check **BOTH** `existing.initiated_by_kind = p_caller_initiated_by_kind` AND `existing.request_binding_hmac_sha256 = v_verify_hmac`. Any mismatch (`different non-existent user B` OR `different initiator`) **ALWAYS returns `NP409`** even after `'auth_deleted'` (`pending_auth_user_id IS NULL`)!
3. **Key Retention & Retirement:** Previous key `v` stays retained in Edge Secrets until `COUNT(erasure_state <> 'auth_deleted' WHERE binding_hmac_key_version = v) = 0` PLUS the configured recovery audit horizon (minimum `90` days post-`'auth_deleted'`).

### 5.2 Complete 7-State Execution Machine & Phase 1 Freeze Handshake

1. `'freezing_initiated'` (Phase 1a: `profiles FOR UPDATE`, Pure-Student check, inserts `account_erasure_audit_log` + `'account_erasure_freeze'` row in `profile_maintenance_auth_log`, updates `profiles` via `trg_00`+`trg_01`, 60s lease) -> `'phase1_auth_banned'` -> **Scenario A** (`signOut` fail blocks Phase 2) -> `'phase1_confirmed_ready_for_purge'` -> **Phase 2 TX** (`'phase2_db_purge_in_progress'`, `admin_activity_logs` redacted, `33` tables purged via consumed receipts, `#68` targets scrubbed, `profiles` deleted, rollback restores `'phase1_confirmed_ready_for_purge'`) -> `'pending_auth_delete'` (**Scenario B** ambiguous commit resumes Phase 3 cleanly) -> `'failed_auth_retryable'` / **`'auth_deleted'`** (`pending_auth_user_id := NULL`, `receipt_delivery_state := 'ready_unclaimed'`).

### 5.3 Unresolved `PROP-WRK-01` & Edge Secrets Prerequisite (`CR-RET-05`)

- `_is_trusted_auth_worker_context()`, `NETPREP_ERASURE_BINDING_HMAC_KEYS`, and `NETPREP_RECEIPT_SECRET_KEYS` remain **UNVERIFIED / PENDING `PROP-WRK-01` & Stage 3/Staging empirical proof** (`RET-POLB-09`).

---

## 6. Finite Audit Vocabularies, Claim-Fenced Receipt Delivery & Backup Governance (`CR-RET-04`, `CR-RET-06`, `CR-RET-11`)

### 6.1 Finite Closed Enforcement Across All `13` Retained Audit & Control Log Tables (`100%` Reconciled to `Sec 1.6`)

| # | Retained Table | Inspected Fields | Legacy Pre-Policy-B Remediation (`Migration 0019+`) | Closed Finite Vocabulary / DB Enforcement (`NOT VALID` Banned!) |
|---|---|---|---|---|
| 1 | `public.admin_activity_logs` (`#56`) | `entity_type`, `entity_id`, `action`, `summary`, `metadata` *(+ Stage 4 compat `details`)* | Normalize legacy rows deterministically via Stage 4 `Sec 6.1A` mapping (`action`/`details` -> closed `summary` + flat `metadata`); **abort Migration `0019+` fail-stop on ANY unmappable row (`NOT VALID` banned!)**. | **Closed Finite Enumerations + `BEFORE INSERT OR UPDATE` Trigger (`trg_admin_activity_logs_compat_and_validate`):** `entity_type IN ('exam_cycle','exam_information','exam_notifications','eligibility_criteria','official_sources','exam_subjects','papers','syllabus_units','syllabus_topics','syllabus_subtopics','exam_patterns','study_materials','youtube_resources','material_categories','question_banks','questions','previous_year_questions','question_import_jobs','mock_tests','notifications','profile','user_role')`; `summary IN ('CONTENT_CREATED','CONTENT_UPDATED','CONTENT_STATUS_CHANGED','CONTENT_ARCHIVED','BULK_IMPORT_COMPLETED','NOTIFICATION_PUBLISHED','PROFILE_SUSPENDED','PROFILE_REACTIVATION_REQUESTED','ROLE_ASSIGNED','POLICY_B_ERASURE_REDACTED','LEGACY_ACTION_NORMALIZED')`; flat `metadata` (`0` nested objects/arrays) allows ONLY fixed keys with closed value types (`action_code IN ('CREATE_RECORD','UPDATE_RECORD','PUBLISH_RECORD','ARCHIVE_RECORD','SET_QUESTION_STATUS','BULK_IMPORT_BANK','BULK_IMPORT_PYQ','CLONE_MOCK','SUSPEND_USER','REACTIVATE_USER','ASSIGN_ROLE','POLICY_B_REDACT','LEGACY_NORMALIZED')`, status/role/question_type/source_type enums, UUID IDs, integer counts, `redacted_policy_b: true`). Phase 2 redacts target rows -> `entity_id = NULL`, `summary = 'POLICY_B_ERASURE_REDACTED'`, `metadata = {"redacted_policy_b":true,"action_code":"POLICY_B_REDACT","erasure_log_id":...}`. |
| 2 | `public.content_approval_logs` (`#57`) | `entity_type`, `notes` | Overwrite legacy non-NULL `notes -> 'LEGACY_APPROVAL_NOTE_REDACTED'`. | Finite `notes IN ('INITIAL_PUBLISH_APPROVED','SYLLABUS_VERIFIED','ANSWER_KEY_VERIFIED','NEEDS_FACT_CHECK','DUPLICATE_CONTENT_REJECTED','FORMATTING_FIX_REQUIRED','ARCHIVED_OUTDATED_SYLLABUS','POLICY_ALIGNMENT_UPDATE','LEGACY_APPROVAL_NOTE_REDACTED')` (`entity_type` curriculum-only; `reviewer_id -> RESTRICT`). |
| 3 | `public.question_import_jobs` (`#59`) | *(counters/IDs only)* | Assert schema integrity. | `actor_id -> RESTRICT`; `0` free-text columns. |
| 4 | `public.question_import_errors` (`#65`) | `row_summary`, `error_reason` | Overwrite legacy `row_summary := 'IMPORT_ROW_' \|\| GREATEST(row_number,0)` (**0 unkeyed hashes!**); map `error_reason` to closed `NP*` vocabulary. | `CHECK (row_summary ~ '^IMPORT_ROW_[0-9]{1,7}$')` and finite `error_reason IN ('NP400_INVALID_QUESTION_TYPE','NP400_INVALID_STEM','NP400_INVALID_OPTIONS','NP400_INVALID_ANSWER_KEY','NP400_INVALID_PAPER_REF','NP400_MISSING_REQUIRED_FIELD','NP400_CLIENT_PRECHECK_INVALID','NP409_DUPLICATE_QUESTION_IDENTITY','NP409_CLIENT_PRECHECK_DUPLICATE','NP422_SCHEMA_VALIDATION_FAILED')`. |
| 5 | `public.historical_maintenance_audit_log` (`#19`) | `actor`, `authorization_ref`, `reason`, `retention_policy_basis` | Normalize pre-existing rows before validated `ADD CONSTRAINT`. | Closed `operation_type`, `reason IN ('PROP-RET-01_ACCOUNT_ERASURE','LEGACY_RETENTION_PURGE','CORRUPT_ATTEMPT_CLEANUP')`, `retention_policy_basis IN ('PROP-RET-01_POLICY_B','STAGE2_RETENTION_BASELINE')`, structured `actor`/`authorization_ref` constants. |
| 6–9 | `4` `*_audit_targets` (`#20..#23`) | `target_row_id` | Assert UUID syntax. | `CHECK (target_row_id ~ '^[0-9a-f-]{36}$')` (`Sec 6.3` backup control). |
| 10–11 | `public.account_erasure_audit_log` (`#67`), `..._targets` (`#68`) | `pending_auth_user_id`, `caller_proof_sha256`, `last_auth_error_code`, `purged_counts_jsonb`, `target_row_id` | Clean new tables. | `chk_erasure_log_ephemeral_uid`, `chk_receipt_delivery_invariants`, 6-code allowlist, 7-integer counts, end-of-Phase-2 target scrub (`#68` empty on commit). |
| 12 | `public.emergency_maintenance_auth_log` (`#69`) | `reason_code`, `ticket_id`, `owner_auth_ref` | Clean new table. | Closed 3-code `reason_code`, structured ticket/ref patterns (`0` free text). |
| 13 | `public.signup_provisioning_auth_log` (`#70`) | `target_table` | Clean new table. | Closed 2-table enum + auto-consumed XID token only (`0` free text). |

### 6.1A Stage 4 Compatibility Adapter for Immutable Companion Rev 13 `admin_activity_logs` Inserts (`CR-RET-04` / `CR-RET-11`)

Companion Spec Rev 13 (`Spec:1065, 1140, 1156, 1489`) uses `(actor_id, action, entity_type, entity_id, details)` (omitting `actor_role`, `summary`, and using `details`), whereas `0005:118` defines `(actor_id, actor_role public.app_role NOT NULL, action, entity_type, entity_id, summary, metadata)` and `src/services/adminService.ts:15` sends `{ actor_id, actor_role, action, entity_type, entity_id, summary }`. **To reconcile all three without modifying Revision 13 on disk**, Stage 4 Migration `0019+` implements BOTH forward-harmonized RPC bodies AND a fail-closed `BEFORE INSERT OR UPDATE` compatibility/normalization trigger `trg_admin_activity_logs_compat_and_validate` (supported by transitional nullable column `details JSONB NULL` that is ALWAYS scrubbed to `NULL` prior to row storage):

1. **Deterministic `actor_role` Resolution:** When omitted by Companion-style inserts (`NEW.actor_role IS NULL`), resolves strictly from active `public.user_roles` (`'super_admin'` > `'admin'`) for `NEW.actor_id`; fails `42501` if not an active admin/super_admin.
2. **Deterministic `action` -> Closed `summary` & `metadata.action_code` Mapping (Unknown `action` Fails `NP400`):**
   - Companion Rev 13 `L1065` (`entity_type = 'questions'`): `'create_question_bundle'` -> `('CONTENT_CREATED', 'CREATE_RECORD')`; `'update_question_bundle'` -> `('CONTENT_UPDATED', 'UPDATE_RECORD')`.
   - Companion Rev 13 `L1140` (`entity_type = 'questions'`): `'set_question_status'` -> `('CONTENT_STATUS_CHANGED', 'SET_QUESTION_STATUS')`.
   - Companion Rev 13 `L1156` (`entity_type = 'questions'`): `'archive_question'` -> `('CONTENT_ARCHIVED', 'ARCHIVE_RECORD')`.
   - Companion Rev 13 `L1489` (`entity_type = 'question_import_jobs'`): `'bulk_import_bank_questions'` -> `('BULK_IMPORT_COMPLETED', 'BULK_IMPORT_BANK')`; `'bulk_import_pyq_questions'` -> `('BULK_IMPORT_COMPLETED', 'BULK_IMPORT_PYQ')`.
   - UI/`adminService.ts` tokens (`Stage 4` client helper updated concurrently): `'create_record'` / `'update_record'` / `'publish_record'` / `'publish_notification'` / `'clone_mock'` / `'suspend_user'` / `'reactivate_user'` / `'assign_role'` / `'policy_b_redact'` map `1:1` to the closed `summary` and `action_code` enumerations; `'legacy_action_normalized'` maps to `('LEGACY_ACTION_NORMALIZED', 'LEGACY_NORMALIZED')`. **Any unmapped `action` or arbitrary non-vocabulary `summary` raises `NP400_AUDIT_ACTION_FORBIDDEN`.**
3. **Dual-Payload Mutual Exclusion & Deterministic `details` -> Flat `metadata` Adapter (`CR-RET-04A` — Zero Silent Discard):**
   - `0005:125` defines `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`. Therefore, Companion Rev 13 inserts (`INSERT ... (actor_id, action, entity_type, entity_id, details)`) arrive at the `BEFORE INSERT` trigger with `NEW.details IS NOT NULL` and column-default `NEW.metadata = '{}'::jsonb`, whereas `0005`/`adminService.ts` calls arrive with `NEW.details IS NULL` and `NEW.metadata` (`'{}'::jsonb` or a flat payload).
   - **Strict Mutual Exclusion Contract (No Silent Precedence):**
     ```sql
     IF NEW.metadata IS NULL THEN
       RAISE EXCEPTION 'NP400_AUDIT_METADATA_FORBIDDEN: metadata must be a non-NULL JSON object' USING ERRCODE = '22023';
     END IF;
     IF NEW.details IS NOT NULL AND NEW.metadata <> '{}'::jsonb THEN
       RAISE EXCEPTION 'NP400_AUDIT_DUAL_METADATA_CONFLICT: supply either details or non-empty metadata, never both simultaneously'
         USING ERRCODE = '22023';
     END IF;
     v_raw := CASE WHEN NEW.details IS NOT NULL THEN NEW.details ELSE NEW.metadata END;
     ```
     Simultaneous non-NULL `NEW.details` + non-empty `NEW.metadata` (whether equal or differing keys, including on `UPDATE`) ALWAYS fails closed with `NP400_AUDIT_DUAL_METADATA_CONFLICT` (`22023`) — neither payload is ever silently ignored or overwritten.
   - Requires `jsonb_typeof(v_raw) = 'object'` and validates **every** key in `v_raw` against the strict flat allowlist (`0` nested objects/arrays allowed):
     - Closed enums (`TEXT` checked against finite values): `question_type`, `status`, `old_status`, `new_status`, `source_type` (`bank` / `pyq`), `verification_status`, `target_role` (`student` / `admin` / `super_admin`), `action_code`. If `v_raw ? 'action_code'` AND `v_raw ->> 'action_code' IS DISTINCT FROM v_mapped_action_code`, raise **`NP400_AUDIT_ACTION_CODE_MISMATCH`** (`22023`).
     - Validated UUIDs (`^[0-9a-f-]{36}$`): `batch_id`, `paper_id`, `subject_id`, `erasure_log_id`.
     - Non-negative integers: `total_original_rows`, `server_submitted_rows`, `server_imported_count`, `server_failed_count`, `server_duplicate_count`, `client_precheck_duplicate_rows`, `client_precheck_invalid_rows`, `imported_count`, `duplicate_count`, `failed_count`.
     - Boolean constant: `redacted_policy_b` (`true` only when `summary = 'POLICY_B_ERASURE_REDACTED'`).
   - Injects deterministic `action_code` when omitted, rejects **ANY unknown key, nested object/array, or free-text string** with **`NP400_AUDIT_METADATA_FORBIDDEN`**, stores the validated flat object in `NEW.metadata`, and forces **`NEW.details := NULL`** so raw `details` never persists on disk.
4. **Fail-Stop Legacy Migration Rule (`0019+`):** During forward migration, pre-Policy-B rows are deterministically mapped (`summary` + flat `metadata` keys) and validated via `ADD CONSTRAINT ...` (**never `NOT VALID`**). If ANY legacy `admin_activity_logs` row has an unmappable `action`, disallowed `entity_type`, or non-compliant `details`/`metadata`, Migration `0019+` aborts fail-stop for explicit manual remediation.

### 6.2 Claim-Token-Fenced Receipt Delivery, ACK & Key Rotation (`CR-RET-06` Closed)

1. **Key-Versioned Deterministic Derivation (Salt NEVER Stored in DB):**
   - `v_salt_hex := HMAC_SHA256(NETPREP_RECEIPT_SECRET_KEYS[receipt_secret_key_version], 'receipt-salt-v1|' || lower(erasure_request_key) || '|' || lower(erasure_log_id) || '|' || v_ts_canon)` (computed in Edge memory only; **`0`** salt bytes stored in DB; `NP503_RECEIPT_KEY_UNAVAILABLE` if version missing).
   - `v_ts_canon := to_char(initiated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`; `erasure_receipt_sha256 := sha256_hex(v_salt_hex || '|' || lower(erasure_log_id) || '|' || v_ts_canon)`.
2. **Atomic Claim (`POST /erasure-receipt`) vs. Claim-Token-Fenced ACK (`POST /erasure-receipt/ack`):**
   - **Step A (`system_claim_erasure_receipt`):** Atomically transitions `'ready_unclaimed'` (or expired `'claim_in_progress'` where `receipt_claim_expires_at < clock_timestamp()`) -> `'claim_in_progress'`, storing unique `receipt_claim_token = v_claim_token` and 30s `receipt_claim_expires_at`. Concurrent losers fail `409 RECEIPT_CLAIM_CONFLICT` with zero salt derivation. Edge returns `{ erasure_log_id, erasure_salt_hex, utc_ts, erasure_receipt_sha256, receipt_claim_token }`.
   - **Step B (`system_confirm_erasure_receipt_delivered` — Mandatory `p_receipt_claim_token` Fencing!):** Client calls `POST /erasure-receipt/ack` passing `(p_erasure_request_key, p_client_nonce, p_receipt_claim_token)`:
     ```sql
     UPDATE public.account_erasure_audit_log
     SET receipt_delivery_state = 'delivered',
         caller_proof_sha256 = NULL,
         receipt_claim_token = NULL,
         receipt_claim_expires_at = NULL,
         receipt_delivered_at = pg_catalog.clock_timestamp()
     WHERE erasure_request_key = p_erasure_request_key
       AND erasure_state = 'auth_deleted'
       AND receipt_delivery_state = 'claim_in_progress'
       AND receipt_claim_token = p_receipt_claim_token
       AND receipt_claim_expires_at >= pg_catalog.clock_timestamp()
       AND caller_proof_sha256 IS NOT NULL
       AND caller_proof_sha256 = p_incoming_proof_sha256
     RETURNING id, receipt_delivered_at;
     ```
     - **Stale Client A arrives after Lease A expired and Client B holds Claim B (`receipt_claim_token = B`):** Fails **`409 STALE_OR_EXPIRED_CLAIM`** (`p_receipt_claim_token = A <> B`) — Client A can NEVER hijack or ACK Client B's delivery!
     - **Client crash between Claim and ACK:** After 30s lease expiry, retry calls Step A (`new claim_token B`), re-derives identical salt in memory, receives receipt, and ACKs with token `B`.
     - **Lost `client_nonce` / `sessionStorage`:** Automated self-service salt recovery intentionally refused (`401/403`); status check by `erasure_log_id` returns `'auth_deleted'` only (`0` salt/PII); 24h sweeper expires unclaimed rows to `'recovery_expired'` (`caller_proof_sha256 := NULL`).
3. **`NETPREP_RECEIPT_SECRET_KEYS` Rotation, Overlap & Retirement Rule:**
   - New requests stamp `receipt_secret_key_version = ACTIVE_RECEIPT_SECRET_KEY_VERSION`.
   - Previous key `v` MUST stay retained in `NETPREP_RECEIPT_SECRET_KEYS` during overlap until `SELECT COUNT(*) FROM public.account_erasure_audit_log WHERE receipt_secret_key_version = v AND receipt_delivery_state IN ('not_ready', 'ready_unclaimed', 'claim_in_progress') = 0` (every record stamped `v` has reached `'delivered'` or `'recovery_expired'` post-24h TTL). Only then may key `v` be retired/purged.

### 6.3 External Backup Retention, Deletion Process & Re-Identification Governance (`CR-RET-04 E`)

1. **Retention Ceiling (`<= 30` Days Maximum):** Managed Supabase PITR / automated daily PostgreSQL backups that could still hold pre-erasure `user_id -> attempt_id/profile` mappings MUST obey a hard bounded retention window (`<= 30` days; default `7` days on Pro PITR / daily backups, `<= 30`d ceiling for Staging/Production).
2. **Automated Deletion & Access Control:** Aged WAL/backup snapshots expire and purge automatically via platform backup lifecycle at retention horizon; manual ad-hoc logical dumps are prohibited from unencrypted developer storage and must be deleted within `24h` of maintenance close.
3. **Disaster Recovery No-Zombie Safeguard & Control Owner:** In any emergency pre-30d backup restore, the Project Owner (`Supabase Organization Owner`) MUST execute post-restore reconciliation before enabling traffic so any account erased inside the PITR window is re-purged against GoTrue/audit receipts and cannot resurrect. Beyond the `<= 30`d backup horizon, zero mapping exists anywhere linking retained surrogate UUIDs in `*_audit_targets` to erased users.

---

## 7. Stage 3 / Staging Acceptance Matrix (`RET-POLB-01..13`)

1. **`RET-POLB-01` (`ON DELETE RESTRICT`):** Direct `DELETE` on `auth.users`/`profiles` fails `23503` across `1` root FK, `25` direct student-child FKs, and `7` indirect child paths.
2. **`RET-POLB-02` (`33`-Table Purge):** `0` surviving rows across `33` student-erased tables and `auth.users`; reconciles `13` retained audit/control log tables (`#19..#23`, `#67..#70`, `#56`, `#57`, `#59`, `#65`), `admin_rpc_idempotency`, `17` non-audit Group D tables, and `6` non-error Group E tables.
3. **`RET-POLB-03` (`R2-HIGH-08` & Target Scrub):** Direct/double-consumed `DELETE` on protected tables fails `42501`; `account_erasure_audit_targets` leaves `0` surviving rows at Phase 2 commit (`0` raw `target_user_id`).
4. **`RET-POLB-04` (All `10` Mutating RPCs + `STABLE` Reads + Storage):** Tests all `10` mutating RPCs (`Tier 0 FOR KEY SHARE` drain -> post-Phase-1 `42501`); active `STABLE` reads finish cleanly; new reads/Storage URLs fail `42501`/`403`.
5. **`RET-POLB-05` (Privileged / Actor Exclusion):** Non-student roles OR references in ANY of `25` actor columns across `24` tables reject `42501` and block `23503`.
6. **`RET-POLB-06` (Scenario A + Key-Versioned Binding `CR-RET-03`):** Confirms deterministic caller-`initiated_by_kind` vs stored `initiated_by_kind` & `KEYS[stored_ver]` verification post-`auth_deleted` (`different user B` / `different initiator` -> `NP409`; missing/retired key version -> `NP503_KEY_VERSION_UNAVAILABLE`; rotation conflict uses winner version).
7. **`RET-POLB-07` (Scenario B + Claim-Fenced Receipt & Crash Recovery `CR-RET-06`):** Concurrent `/erasure-receipt` grants `1` `'claim_in_progress'` & `409` loser; **stale Claim A ACK arriving after lease expiry / Claim B acquisition ALWAYS fails `409 STALE_OR_EXPIRED_CLAIM`**; valid Claim B ACK sets `'delivered'` + clears `caller_proof_sha256` & `receipt_claim_token`; missing receipt key returns `NP503_RECEIPT_KEY_UNAVAILABLE`; lost `client_nonce` denies `401/403`.
8. **`RET-POLB-08` (Closed-Vocabulary PII Rejection & Rev 13 `admin_activity_logs` Compatibility Suite `CR-RET-04 / 04A / 11`):** Verifies validated `CHECK`s (`convalidated = true`, `0` `NOT VALID`), **executes positive cases** (exact Companion Rev 13 `INSERT INTO public.admin_activity_logs (actor_id, action, entity_type, entity_id, details)` across all `6` mapped RPC actions with default `'{}'::jsonb` `metadata` -> normalized `actor_role`, closed `summary`, flat `metadata`, `details IS NULL`; `0005`/`adminService.ts` `metadata`-only inserts with `details IS NULL`; legacy `details -> metadata` backfill conversion), **executes negative cases** (**simultaneous `NEW.details IS NOT NULL` + non-empty `NEW.metadata` -> `NP400_AUDIT_DUAL_METADATA_CONFLICT`** for both equal and differing payloads, mismatched explicit `action_code` -> `NP400_AUDIT_ACTION_CODE_MISMATCH`, unknown `action`, unknown `details` key or nested object -> `NP400_AUDIT_METADATA_FORBIDDEN`, unmappable legacy row -> **fail-stop migration abort**), and verifies explicit rejection of **names (`"Rahul Verma"`, `"ADITYA_RAJ"`), phone numbers (`"+919876543210"`, `"9876543210"`), email addresses (`"user@example.com"`), addresses (`"221B_BAKER_ST"`), and free text** across all `13` retained audit/control tables.
9. **`RET-POLB-09` (`PROP-WRK-01` & Secret Isolation):** System erasure RPCs reject `PUBLIC`/`anon`/student/admin JWTs `42501`; Edge Secrets never enter Postgres.
10. **`RET-POLB-10` (Curriculum Isolation):** Group E content, `questions`, `question_answer_keys`, `mock_tests`, `storage.objects`, and other students' attempts stay `100%` intact.
11. **`RET-POLB-11` (Tier 0 Trigger Student DML & Self-Lock Suite):** Verifies `profiles` `BEFORE UPDATE` self-locking, `INSERT`/`UPDATE`/`DELETE` `OLD`/`NEW` ownership checks (`user_preferences.user_id` & `student_practice_preferences.user_id` PKs), client GUC bypass rejection (`42501`), and RLS vs trigger separation.
12. **`RET-POLB-12` (Operation-Bound Trusted Auth & Anti-Forgery Negative Suite `CR-RET-10 / 10A`):** Verifies `42501` across EVERY trusted branch: (a) unrelated nested trigger trying `profiles`/`user_preferences` `INSERT` without `on_auth_user_created -> handle_new_user()` `signup_provisioning_auth_log` token fails `42501`; (b) repeating signup `INSERT` in same TX fails because token is `consumed = TRUE`; (c) worker `profiles UPDATE` modifying non-`allowed_columns` (`full_name`/`email`), mismatched `worker_claim_token`/`worker_fencing_epoch`, or invalid state transition fails `42501`; (d) Phase 1 freeze attempting identity/non-freeze column changes fails `42501`; (e) reusing `profile_maintenance_auth_log` / `account_erasure_audit_targets` / `emergency_maintenance_auth_log` receipts fails `42501`; (f) blanket `session_user = 'postgres'` DML without active `emergency_maintenance_auth_log` ticket fails `42501`; **(g) Stage 4 `pg_catalog.pg_trigger` preflight negative fixtures + runtime trigger check**: disabled `on_auth_user_created` (`tgenabled = 'D'`), duplicate trigger on `auth.users`, wrong timing/event/level (`BEFORE INSERT` / `AFTER UPDATE` / `STATEMENT`), wrong trigger function OID (`tgfoid <> 'public.handle_new_user()'::regprocedure`), and alternate trigger (`trg_evil_auth_insert` on `auth.users` OR another table invoking `handle_new_user()`) ALL fail preflight and/or reject `42501` at runtime; **(h) `worker_initial_reconcile` missing/expired `account_auth_sync_locks` lease (`lease_expires_at < clock_timestamp()`), missing/mismatched `worker_claim_token` or `worker_fencing_epoch`, non-exact `allowed_columns`, or stale `expected_auth_sync_version` fails `42501`**.
13. **`RET-POLB-13` (External Backup Governance & DR No-Zombie Acceptance Evidence `CR-RET-04` / `CR-RET-11` — PENDING EMPIRICAL STAGE 3/STAGING PROOF):** Unsatisfied open gate until empirical evidence is attached and verified: (a) captured Supabase PITR/daily backup retention configuration proof confirming hard `<= 30`d ceiling; (b) platform backup lifecycle log confirming automated expiration/deletion past retention horizon; (c) operator sign-off confirming `0` retained unencrypted/ad-hoc manual dumps (`<= 24h` deletion); (d) Stage 3 simulated pre-30d DR restore drill executing pre-traffic no-zombie reconciliation so erased accounts remain purged and unresurrectable across both Postgres and GoTrue.
