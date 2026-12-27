# NETPrep Stage 1 — Dashboard & Control-Plane Evidence Report (`OD-S1-DASH`)

**Document Revision:** **Revision 3** *(Documentation Scope Refinement: Narrows Section 2 item 1 heading/text from "Zero Hidden External Writers" to "No Configured Project-Level Edge Functions, Cron Jobs, or Database Webhooks Observed (`D-B01`, `D-B02`)" and aligns Section 3 reference with Revision 8 frozen `Owner SQL-T1` / `OD-S1-T1_OPTION_B_HOLD_CORRECTION` while keeping `stage1_audit_ledger.jsonl` unaltered. Supersedes Revision 2 SHA-256 `129C6FB1B0A61032B558D702C796F33F31DE105131C2333057A21592444C2017`)*  
**Document Date:** 2026-12-27 (IST; underlying `OD-S1-DASH` inspection collected 2026-12-26 IST)  
**Target Project Ref:** `rafoyxeodoawqbdhfdgb` (Supabase `FREE` Org Tier, `main` Production)  
**Owner Authorization Scope:** Strictly Read-Only `OD-S1-DASH` (`D-B01` through `D-B04`, authorized `2026-12-26 23:02:09 +05:30`)

> **Governance Lock Status (`STRICT HOLD`)**
> - **`OD-S1-08-P2` (`Q-B01`–`Q-B11`):** Executed & Reconciled (Revision 2 accepted).
> - **`OD-S1-DASH` (`D-B01`–`D-B04`):** **EVIDENCE COLLECTED — INDEPENDENT REVIEW PENDING**.
> - **`OD-S1-T1` (`Owner SQL-T1` Inspector Teardown):** **`NOT AUTHORIZED / NOT EXECUTED`** *(Separate owner decision required; `netprep_stage1_inspector` login `VALID UNTIL 2026-12-27 10:42:25+00` / `2026-12-27 16:12:25 IST` stops login only and does NOT drop the role)*.
> - **Stage 1 Overall Status:** **`INCOMPLETE — HALTED AT GATE 08 (FAIL_STOP)`**.
> - **Stage 2 Design Freeze / Stage 3 / Migration `0019+`:** **`BLOCKED / NOT AUTHORIZED`**.

---

## 1. Summary of `D-B01`–`D-B04` Findings

| Check ID | Scope | Verified Result | Screenshot / Query Provenance |
|---|---|---|---|
| **`D-B01`** | **Edge Functions** | **0 deployed Edge Functions** (`DEPLOY YOUR FIRST EDGE FUNCTION` screen shown). | `media_1798307515716_14b22c54.png` (`/functions`) |
| **`D-B02`** | **Cron & Database Webhooks** | **0 active Cron jobs; 0 active Webhooks.** Installed integrations list (`INSTALLED · 2`) contains **only `Data API` and `Vault`**. Both `Database Webhooks` (`pg_net` `REQUIRED`) and `Cron` (`pg_cron` `REQUIRED`) show uninstalled / `"Install integration"`. Matches `Q-B02-1` extension absence. | `media_1798308611028_206fe080.png` (`/integrations/webhooks/overview`), `media_1798308628157_59642b03.png` (`/integrations/cron/overview`) |
| **`D-B03`** | **Storage Bucket Configuration (`OD-S1-07`)** | **1 bucket only:** `study-materials` (`type = STANDARD`, `public = false`, `2` policies, `file_size_limit = 26214400` bytes / `25 MB`). Full `allowed_mime_types`: `application/pdf`, `text/plain`, `text/markdown`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`. | `media_1798306454194_39b1ca3c.png` (SQL Editor), `media_1798307494242_e61bd147.png` (`/storage/files`) |
| **`D-B04`** | **Non-PII Mock/Attempt Counts (`OD-S1-06 Option A`) & Logs (`OP-04`)** | **Non-PII Aggregates:** `published_mocks_total = 0`, `published_mocks_with_unpublished_questions = 0`, `test_attempts_total_count = 0` (`COUNT(*) = 0`).<br>**Logs & Retention (`OP-04`):** `FREE` plan Tier retention ceiling is **Last 24 hours** (`Last 7/14/28 days` locked). In `media_1798308258770_920f8a96.jpg` (`Last 60 minutes`), **only two `Log Type` filters were checked (`API Gateway: 8`, `Postgres: 2`)**, summing cleanly to all **`10 of 10` displayed rows** (`4` `/storage/v1/*` + `4` `/admin/v1/*`/`/rest-admin/v1/*`/`/auth/v1/health` gateway requests, plus `2` Postgres `checkpoint` events). Separate sidebar counters showed `Auth: 0`, `PostgREST: 0`, and **`Storage: 5` (unchecked — not included in the `10` displayed rows)**. No unexpected app/auth errors appeared in the checked window *(no external Log Drains configured)*. | `media_1798306499597_433e5a50.png`, `media_1798306966767_3baacccc.png` (SQL Editor), `media_1798308258770_920f8a96.jpg`, `media_1798308490402_a983b4b9.jpg` (`/logs`) |

---

## 2. Technical Observations & Scope Boundaries

1. **No Configured Project-Level Edge Functions, Cron Jobs, or Database Webhooks Observed (`D-B01`, `D-B02`):** Dashboard inspection observed `0` deployed Edge Functions, `0` active `pg_cron` jobs, and `0` active `pg_net` database webhooks on Production `rafoyxeodoawqbdhfdgb` (matching `Q-B02-1` extension absence); this covers only those project-level integration channels and does not independently rule out all external database writers.
2. **Storage Policy & Signed-URL Scope (`D-B03` + `Q-B03` + `Q-B11`):** Bucket `study-materials` is correctly configured private (`public = false`) with a `25 MB` limit and 4 allowed document MIME types. Policy and ACL evidence (`study_materials_storage_student_published_read` in `Q-B03` paired with `Q-B11` ACLs) establishes a potential direct-client Storage read/signing path that requires effective behavior verification in Staging (`Stage 2 V1-SEC-03` remains required).
3. **Zero Legacy `test_attempts` (`D-B04`):** Production currently holds `0` `test_attempts` rows (`test_attempts_total_count = 0`) and `0` published mock tests — simplifying future Stage 2/4 `test_attempts` snapshot migration while keeping legacy defensive handling in Stage 3 tests.
4. **Log Retention Limitation (`OP-04`):** On Supabase `FREE` tier, Dashboard Unified Logs retain a maximum of **Last 24 hours** (no external Log Drain active). The captured screenshot verified `Last 60 minutes` (`10` rows); longer historical `Auth`/`Postgres` logs (`> 24h`) are unavailable on the current plan tier.

---

## 3. Audit Ledger Seals & Next Step

- **Ledger Events Referenced (`scratch/stage1_audit_ledger.jsonl` — Unchanged):** `OD-S1-DASH_COMPLETE`, `S1-GATE-10B_RECONCILIATION_CORRECTION` (clarifying `S1-GATE-06` parity as **version/name level**, not byte-for-byte SQL content parity, and matching `Gate 07 = EVIDENCE_COLLECTED — SECURITY_REVIEW_PENDING`), plus `OD-S1-T1_OPTION_B_HOLD_CORRECTION` (`CRITICAL-07/08 = OWNER_ACCEPTANCE_PENDING`, `T1-A1`–`T1-E2 = NOT_EXECUTED`, `OD-S1-T1 = NOT AUTHORIZED`).
- **Stage 1 Collection & Teardown Readiness:** No further Dashboard or baseline collection checks are pending. Inspector teardown (`Owner SQL-T1` Revision 8, frozen baseline) and its post-teardown verification remain **NOT EXECUTED / HOLD** pending owner acceptance of `CRITICAL-07`/`08` and separate explicit **`OD-S1-T1`** authorization.
- **Gate 08 Boundary:** Executing `OD-S1-T1` (`SQL-T1` role cleanup) does **NOT** resolve `Gate 08` (`FAIL_STOP` on `public.assign_user_role` `PUBLIC`/`anon` `EXECUTE` remains open until authorized remediation in Stage 2/4).
- **Next Separate Owner Decision Required:** Final independent review of this Revision 3 `.md` file + separate commit/push decision *(docs-only; does NOT authorize `OD-S1-T1` or `0019+`)*. Separate explicit owner acceptance of `CRITICAL-07`/`08` and **`OD-S1-T1`** remains required for teardown (`VALID UNTIL 2026-12-27 10:42:25+00` / `2026-12-27 16:12:25 IST` stops login only and does NOT drop the role).
