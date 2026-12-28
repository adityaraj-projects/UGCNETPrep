# NETPrep Stage 2 — Offline Live Staging Verification Runbook: `PROP-STG-01`

**Document Revision:** Revision 1 *(Initial Offline Staging Gate & Empirical Verification Specification for Owner/Stage Gate #6 `PROP-STG-01`)*  
**Document Status:** **`OFFLINE DESIGN SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`**  
**Verification Status:** **`0 / 8` LIVE STAGING GATES EXECUTED — PENDING PRIVATE STAGING PROVISIONING & STAGE 3 AUTHORIZATION**  
**Upstream Reference Baselines (All Unmodified):**
- [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) **Revision 13** (`SHA-256: A62BCE190A7B938B45E7A2E51E6D04567374147636D657CA142BF033F8C4AC1A`)
- [`NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md`](NETPREP_STAGE_2_CONSOLIDATED_IMPLEMENTATION_DEPENDENCY_PLAN.md) **Revision 2** (`SHA-256: 7A003C402DB25FF31524398AC8721EA0B2C0B2323AE5EB55A2A810F1673B010B`)
- [`NETPREP_STAGE_2_V1_SEC_03_DESIGN.md`](NETPREP_STAGE_2_V1_SEC_03_DESIGN.md) **Revision 13** (`SHA-256: 6D786F600E9C10C011F3BD23ACF2C64BA1E1CAC9C42D1F01A9530BC5E14ABFD8`)
- [`NETPREP_STAGE_2_PROP_RET_01_DESIGN.md`](NETPREP_STAGE_2_PROP_RET_01_DESIGN.md) **Revision 8** (`SHA-256: E7F99A9423DFA11D413974FF4101A3F86A8E5A306FFC7064CE637231C1AD0C24`)
- [`NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md`](NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md) **Revision 4** (`PROP-WRK-01` Path A Conditional Target)

> [!CAUTION]
> **STRICT GOVERNANCE & ZERO-EXECUTION BOUNDARY:**
> - **Offline Specification Only:** No live database query, no Staging deployment, no Storage policy edit, no GoTrue API call, and no SQL execution occurred when authoring this document.
> - **Mandatory Pre-Production Gate:** ALL live Staging gates (`STG-G01` through `STG-G08`) MUST pass empirically on an isolated Staging project (never Production) **BEFORE** Production migration approval or launch.
> - **Zero Fallback Rule:** Any Staging failure halts promotion immediately for root-cause analysis — zero silent workarounds or downgrades to permissive defaults.
> - **Active Locks Preserved:** `OD-S1-T1 = HOLD`, `Gate 08 = FAIL_STOP`, `PROP-OWN-01 Candidate B` & `PROP-WRK-01 Path A` = conditional pending live verification, `PROP-RET-01 Policy B = NOT OWNER-APPROVED`, `Stage 2 Freeze = BLOCKED`, `Stage 3 = BLOCKED`, `Migration 0019+ = NOT AUTHORIZED`.

---

## 1. Purpose of `PROP-STG-01`

Several critical controls in the Stage 2 design depend on **live Supabase platform runtime behavior** (`storage-api`, `GoTrue`, `PostgREST`, `Supavisor`, `pg_policies` OR-combination, and managed backup retention) that cannot be proven by offline SQL review or local Postgres alone. `PROP-STG-01` consolidates every required Staging probe, negative test, and evidence artifact into one fail-closed gate matrix.

---

## 2. Live Staging Gate Matrix (`STG-G01..08` — All `PENDING` / Unexecuted)

| Gate ID | Cross-Ref IDs | Live Platform Component Verified | Required Read-Only / Staging Evidence & Pass Criteria |
|---|---|---|---|
| **`STG-G01`** | `CRIT-03`, `R2-14`, `SEC03-F37–F38`, `SEC03-ACT-58..61` | **Storage Bucket & `storage.objects` OR-Policy / ACL Audit** | Inspect **100%** of `pg_policies` on `storage.objects`, `storage.buckets` (`study-materials` private, `file_size_limit`, exact allowed MIME list), `pg_class.relrowsecurity`/`relforcerowsecurity`, and `pg_catalog.aclexplode(relacl)` for `PUBLIC`/`anon`/`authenticated`. Confirm dropping `study_materials_storage_student_published_read` leaves **zero** permissive OR-combined student read/sign paths on `storage.objects`. |
| **`STG-G02`** | `SEC03-ACT-65..67, 71`, `Consolidated Plan Sec 4` | **Browser Direct Signing Denial (`403`) & Edge `issue-material-signed-url` Cutover** | Execute live Staging browser/SDK call `supabase.storage.from('study-materials').createSignedUrl(...)` as `anon`, active `student`, and suspended `student` -> MUST return **HTTP `403`**. Execute `issue-material-signed-url` Edge Function -> active student gets signed URL with **`expiresIn <= 300s`** on published downloadable material only; unpublished (`draft`/`review`/`archived`), non-downloadable (`is_downloadable = FALSE`), suspended, or unauthenticated callers return **`401`/`403`**. Verify `0` `service_role` keys in built `dist/` bundle (`VITE_*`). |
| **`STG-G03`** | `V1-SEC-03`, `GoTrue 876000h` | **Deployed GoTrue Ban Integration (`ban_duration = '876000h'`)** | Execute `auth.admin.updateUserById(id, { ban_duration: '876000h' })` against live Staging GoTrue via `auth-sync-worker`. Verify `auth.users.banned_until` (~100 years ahead), existing refresh-token / sign-in calls reject with banned status, and `ban_duration: 'none'` cleanly unbans during reactivation **without** leaving `profiles.effective_account_state` out of sync. |
| **`STG-G04`** | `SEC03-F14`, `Gate 06/07`, `D-B01/02` | **Live Role ACLs, External `service_role` Writers & Object Parity** | Capture `pg_class.relowner`/`relforcerowsecurity`, `pg_roles` (`rolbypassrls`, memberships), `aclexplode` on all `50+` tables, full `pg_proc`/`pg_trigger` inventory (`rls_auto_enable()` + `on_auth_user_created`), deployed Edge Functions inventory, and Cron/Webhook inventory confirming **zero** undocumented external `service_role` writers or schema drift (`0001`–`0018`). |
| **`STG-G05`** | `HIGH-04`, `R3C2-WRK-01..03` | **Initial `'unverified'` Profile Sync Reconciliation** | Seed legacy `auth_sync_status = 'unverified'` Staging accounts across all 4 matrix combinations (`GoTrue active/banned` x `PG is_active TRUE/FALSE`). Run `initial-sync-reconciler` -> verify `system_reconcile_initial_profile_sync()` enforces strictest state (`GoTrue banned` OR `PG is_active = FALSE` -> `'suspended'`), rejects repeat call (`NP409`), and rejects client calls (`42501`). |
| **`STG-G06`** | `PROP-OWN-01`, `PROP-SP-01`, `S2-REM-01` | **Definer Ownership, `public` `CREATE = false` & Non-Recursive `is_account_active()`** | Confirm `has_schema_privilege('PUBLIC'/'anon'/'authenticated', 'public', 'CREATE') = false` + `pg_namespace.nspacl`. Execute `assign_user_role()` (`NEG-01..06`, `POS-01`), `is_account_active()`, and Practice/Mock/PYQ RLS under proposed `netprep_definer_owner` (`Candidate B`) & `FORCE ROW LEVEL SECURITY` verifying **zero infinite RLS recursion** (`42P17`) and **zero privilege escalation**. |
| **`STG-G07`** | `PROP-WRK-01` (`WRK-PATHA-01..06`) | **Path A Edge `service_role` GUC Telemetry, Dispatch Anti-Replay & `auth.uid()` Chain** | Run complete [`NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md`](NETPREP_STAGE_2_PROP_WRK_01_DESIGN.md) Revision 4 suite `WRK-PATHA-01..06`: live 6-attribute GUC propagation across direct + nested trigger calls, Layer 1 vs Layer 2 client rejection, malformed/conflicting `claims`/`sub` failing closed **before `auth.uid()`**, canonical dispatch signature + `edge_dispatch_nonces` replay + cleanup isolation, `auth.uid()` `proowner`/`prosecdef`/transitive grant chain across both paths, and zero-secret bundle/log audit. |
| **`STG-G08`** | `PROP-RET-01` (`RET-POLB-01..13`) *(Conditional on later Policy B approval)* | **Erasure Purge, `admin_activity_logs` Compat & Empirical Backup/DR Proof** | Only if `PROP-RET-01` Policy B receives future Owner approval: run `RET-POLB-01..13` on Staging covering `33`-table purge, Companion Rev 13 `admin_activity_logs` `details` adapter + dual-payload rejection, HMAC/claim-fenced receipts, **captured Supabase PITR/daily backup retention (`<= 30d`) config, lifecycle deletion proof, `0` manual dumps, and pre-traffic DR restore no-zombie drill**. |

---

## 3. Staging Environment Rules & Go/No-Go Sign-Off Contract

1. **Zero Production Data in Staging:** Staging uses dedicated synthetic test users, synthetic questions, and isolated Supabase secrets (`0` shared keys or production user PII).
2. **Evidence Storage:** Every `STG-G01..08` run exports raw query JSON/CSV, Edge Function HTTP responses (redacted), SHA-256 digests, and timestamps into an immutable audit bundle before Stage 4 / Production review.
3. **Go/No-Go Fail-Closed Rule:** `8/8` applicable gates (`STG-G01..07`, plus `STG-G08` if Policy B approved) MUST record **`PASS — EMPIRICALLY VERIFIED`** before Stage 3 closes or Production Migration `0019+` is ever proposed for Owner authorization.
