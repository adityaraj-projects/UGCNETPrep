# NETPrep Stage 2 — Offline Decision & Architecture Design: `PROP-WRK-01` (Path A Target)

**Document Revision:** Revision 4 *(Addresses 4 additional precision checks against Revision 3 `SHA-256: F660EE579D95A69F004BACC98837D9C9E3CB6D5779E4F18E736E028B9C26034C`; Revisions 1–3 preserved verbatim in scratch archive)*  
**Document Status:** **`OFFLINE DESIGN SPECIFICATION DRAFT — UNEXECUTED / NOT AUTHORIZED`**  
**Decision Approval Status:** **`PROPOSED CONDITIONAL DIRECTION (PATH A: SUPABASE EDGE FUNCTIONS + VERIFIED service_role + EDGE SECRETS) — PENDING INDEPENDENT REVIEW & EMPIRICAL STAGE 3/STAGING PROOF`**  
**Related Conditional Dependency (`PROP-OWN-01`):** **Conditional Candidate B (`netprep_definer_owner` proposed `NOLOGIN` owner) remains subject to final Stage 3/Staging verification & formal Stage 2 Freeze sign-off — NOT claimed unconditionally active.**  
**Companion Target Baseline:** [`NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md`](NETPREP_STAGE_2_COMPANION_SQL_SPECIFICATION.md) **Revision 13** (`SHA-256: A62BCE190A7B938B45E7A2E51E6D04567374147636D657CA142BF033F8C4AC1A` — **Unmodified**)  
**Downstream Policy B Baseline:** [`NETPREP_STAGE_2_PROP_RET_01_DESIGN.md`](NETPREP_STAGE_2_PROP_RET_01_DESIGN.md) **Revision 8** (`SHA-256: E7F99A9423DFA11D413974FF4101A3F86A8E5A306FFC7064CE637231C1AD0C24` — **Unmodified**)  
**Migration Baseline:** `HEAD = 436dddd8dff7dde67a935b6fbc044c4e63973fc2` | Migrations `0001`–`0018` intact (`18` `.sql` files, `50` tables) | Migration `0019` **ABSENT AND NOT AUTHORIZED**.

> [!CAUTION]
> **STRICT GOVERNANCE & ZERO-EXECUTION BOUNDARY:**
> - **Offline Design Only:** `PROP-WRK-01` Path A remains a **conditional target pending Stage 3/Staging empirical verification (`WRK-PATHA-01..06`)**. Live GUC values, live `auth` ACLs, and Edge Function runtime behavior are **NOT** claimed verified.
> - **No Automatic Fallback:** Any Stage 3/Staging Path A blocker requires root-cause analysis and a separate Owner Decision before switching to Path B (dedicated DB login role) or altering security controls.
> - **Zero Side Effects:** Companion Spec Revision 13, `PROP-RET-01` Revision 8, all 6 frozen Stage 2 baselines, migrations `0001`–`0018`, `src/`, Supabase Edge Functions, and Git history remain untouched.
> - **Active Companion Locks:** `PROP-RET-01 Policy B = NOT OWNER-APPROVED`, `OD-S1-T1 = HOLD / NOT AUTHORIZED`, `Gate 08 = FAIL_STOP`, `Stage 2 Design Freeze = BLOCKED`, `Stage 3 = BLOCKED`, `Staging / Production = NOT AUTHORIZED`, `Migration 0019+ = NOT AUTHORIZED`.

---

## 0. Independent Review Remediation Disposition (`Revision 2` -> `Revision 4`)

| Review Finding | Revision 2 Verdict | Revision 4 Remediation Applied (Offline Design Only — Pending Review & Stage 3/Staging Proof) | Section(s) |
|---|---|---|---|
| **1. `PROP-OWN-01` Governance Wording** | **PASS** | Preserved unchanged: Candidate B (`netprep_definer_owner`) framed strictly as a **proposed conditional role** pending final Stage 3/Staging verification & formal Stage 2 Freeze sign-off. | Header, `Sec 3.1` |
| **2. Dual Execution-Identity Privilege Matrix + `auth.uid()` Owner/Transitives** | **PARTIAL -> R4 Polished** | Completed explicit privilege dependency matrix for **BOTH** direct `service_role` invocation AND nested `SECURITY DEFINER` (`netprep_definer_owner`) invocation; Stage 4 preflight ACL audit explicitly verifies `auth.uid()` **`pg_proc.proowner`**, **`prosecdef` (`SECURITY DEFINER`/`INVOKER`)**, and **transitive dependencies (`auth.jwt()`)** across BOTH execution paths (`WRK-PATHA-05`, `0` blanket grants). | `Sec 3.1`, `Sec 3.2`, `Sec 5` |
| **3. Guarded JSON / `sub` Conflicts & Invalid-`sub` Before `auth.uid()`** | **PARTIAL -> R4 Polished** | `_is_trusted_auth_worker_context()` executes `request.jwt.claim.sub` check, raw `request.jwt.claims` guarded JSON parsing, top-level `'object'` check, `'role'` type validation, AND **`sub` presence/conflict/type/UUID guards strictly BEFORE `auth.uid()`** (explicitly verifying `claim.sub` vs `claims->>'sub'` conflicts, missing, `null`, non-string, and non-UUID values fail closed without ever invoking `auth.uid()` in `WRK-PATHA-03`). | `Sec 3.2`, `Sec 3.3`, `Sec 5` |
| **4A. Complete HMAC Canonical Request & UTF-8 / LF / Pathname Rules** | **PARTIAL -> R4 Polished** | Explicit query-parameter ban (`400 DISPATCH_QUERY_FORBIDDEN`) PLUS strict deterministic 7-line UTF-8 canonical preimage (`\n` LF `0x0A` only, exact `URL.pathname` normalization rejecting `..`/`%2e%2e`/`//`/NUL with `400 DISPATCH_PATH_INVALID`, raw UTF-8 body SHA-256, `key_version` & `canonical_query` bound). | `Sec 4.2` |
| **4B. Nonce Lifetime, Expiry Formula, Concurrency & Post-Commit Non-Bypassing Cleanup** | **PARTIAL -> R4 Polished** | Timestamp window (`<= 300s`), expiry (`to_timestamp(req_ts) + interval '15 minutes'`), atomic PK serialization (`409 DISPATCH_REPLAY_REJECTED`), AND **cleanup executes post-commit in a fail-logged caught sub-step strictly over `expires_at < pg_catalog.clock_timestamp()` so cleanup failure NEVER bypasses `DISPATCH_REPLAY_REJECTED`**. | `Sec 4.2`, `Sec 5` |
| **4C. Signer Identity, Verifier & Rotation Synchronization** | **PARTIAL** | Grounded against Stage 1 `D-B02` (`pg_cron`/`pg_net` uninstalled): trusted external/scheduled Edge-dispatch signer vs Edge Function verifier, pre-staging `v_new` `>= 60s` prior to switching signer, `>= 15m` overlap retention, and hard `v_old` retirement (`503 DISPATCH_KEY_VERSION_UNAVAILABLE`). | `Sec 4.2` |
| **`WRK-PATHA-01..06` Completeness** | **PARTIAL -> R4 Polished** | Added `auth.uid()` `proowner`/`prosecdef`/transitive verification across both paths (`WRK-PATHA-05`), explicit `sub`-conflict & non-reachability of `auth.uid()` proof + cleanup-failure non-bypass test (`WRK-PATHA-03`), preserving Layer 1 vs Layer 2 split (`WRK-PATHA-02`). | `Sec 5` |

---

## 1. Scope & Problem Statement (`CRITICAL-02`, `HIGH-04`, & `CR-RET-05`)

Background account-lifecycle operations execute with elevated database authority that **MUST NOT** be reachable from `PUBLIC`, `anon`, student `authenticated`, admin `authenticated`, or `SECURITY DEFINER` owner spoofing:

1. **Auth Ban / Reactivation Outbox Worker (`CRITICAL-02`):** `guard_profile_protected_columns()`, `trg_00_require_active_unlocked_profile()`, `account_auth_outbox`, `account_auth_sync_locks`.
2. **Initial GoTrue Sync Reconciliation (`HIGH-04`):** `system_reconcile_initial_profile_sync()` (reconciling legacy `'unverified'` accounts).
3. **Future Policy B Erasure & Receipt Saga (`CR-RET-05` in `PROP-RET-01`):** `system_get_erasure_binding_meta()`, `system_begin_or_resume_erasure()`, `system_execute_policy_b_db_purge()`, `system_claim_erasure_receipt()`, `system_confirm_erasure_receipt_delivered()`.
4. **Private Study-Material Signed URL Broker (`CRIT-03` / `PROP-STG-01`):** Issues short-lived signed Storage URLs after validating caller JWT, active `profiles` row, and published material visibility.

**Root Risk Eliminated:** Inspecting `current_user = 'postgres'` inside a `SECURITY DEFINER` function is unsafe because `SECURITY DEFINER` switches `current_user` to the function owner even when originally invoked by a normal `authenticated` client.

---

## 2. Conditional Path A Decision & Path B Closure

**Selected Conditional Target Direction:** **Path A — Supabase Edge Functions invoking DB RPCs exclusively via `service_role` JWT + Supabase Edge Function Secrets.**

### 2.1 Candidate Comparison

| Criterion | Path A — Supabase Edge Functions (`service_role`) *(Selected Conditional Target)* | Path B — Dedicated Backend DB Role (`session_user`) *(Closed Unless Path A Fails Root-Cause Review)* |
|---|---|---|
| Trust Boundary | Edge Function validates caller JWT/authorization or anti-replay signed dispatch first, then calls Postgres over an isolated `service_role` client using server-side secret. | Dedicated backend host connects directly over TLS Postgres pooler as dedicated login role. |
| Operational Fit | Native to Supabase Edge Functions & Supabase Secrets; zero extra custom worker daemon or raw DB password rotation outside platform. | Requires managing standalone backend runtime, direct Postgres TLS credentials, and GoTrue Admin API plumbing. |
| Key Unresolved Gate | PostgREST/Supavisor GUC behavior (`request.jwt.claim.role` vs `request.jwt.claims`, `role`, `auth.uid()`) **MUST be proven empirically in Stage 3/Staging (`WRK-PATHA-01`)**. | Direct `session_user` verification avoids JWT GUCs, but introduces external host infrastructure. |

### 2.2 Closing Path B in Stage 4 Migration `0019+`

Companion Spec Revision 13 (`L249–271`) remains unmodified on disk with `<PENDING_PROP_WRK_01>`. When Stage 4 forward migration `0019+` is eventually authorized, it MUST:
1. Remove the `<PENDING_PROP_WRK_01>` `session_user` placeholder branch entirely (strictly fail-closed Path A only — zero placeholder strings or unapproved `session_user` shortcuts).
2. Enforce exact fail-closed verification of **both** PostgREST role switch and JWT claim role (`Sec 3.2–3.3`).

---

## 3. Dual-Path Privilege Matrix, Guarded GUC Check & Context Contract (`Sec 3.1–3.3`)

### 3.1 Complete Privilege Dependency Matrix Across Both Execution Identities

Assuming **conditional Candidate B selection** for `PROP-OWN-01` (proposed `NOLOGIN` role **`netprep_definer_owner`** — pending final Stage 3/Staging verification & formal Stage 2 Freeze sign-off; no automatic `postgres` fallback), `public._is_trusted_auth_worker_context()` MUST remain **`SECURITY INVOKER`**, so its body runs under **whichever execution identity invokes it directly**:

1. **Execution Path 1 (Direct Invocation by `service_role`):** Caller = `service_role` calls `public._is_trusted_auth_worker_context()` directly (`WRK-PATHA-01/05`). Effective privileges inside body = **`service_role`**.
2. **Execution Path 2 (Nested Invocation Inside `SECURITY DEFINER` RPC / Trigger):** `service_role` calls `system_*()` / triggers owned by **`netprep_definer_owner`**, which calls `public._is_trusted_auth_worker_context()`. Effective privileges inside body = **`netprep_definer_owner`**.

**Migration `0019+` Preflight ACL Rule (No Blind Assumptions, No Blanket Grants):** Offline migrations `0001–0018` do not expose live Supabase `auth` schema ACLs or `auth.uid()` internals. Therefore, Stage 4 Migration `0019+` MUST dynamically inspect `pg_catalog.pg_proc` for `auth.uid()` (**`proowner`**, **`prosecdef` [`SECURITY DEFINER`/`INVOKER`]**, and **`prosrc` transitive calls such as `auth.jwt()`**), plus `has_schema_privilege` and `has_function_privilege` across **BOTH** `service_role` AND proposed `netprep_definer_owner`, verifying/applying ONLY the minimal missing privileges below:

| Dependency Object | Execution Path 1: Direct `service_role` | Execution Path 2: Nested `netprep_definer_owner` *(proposed)* | Client Roles (`PUBLIC`, `anon`, `authenticated`) | Stage 4 Verification / Grant Rule |
|---|---|---|---|---|
| `SCHEMA public` | `USAGE` required | `USAGE` required | Existing app `USAGE`; **zero `CREATE`** (`PROP-SP-01`) | Verify via `has_schema_privilege`; grant narrow `USAGE` if absent |
| `FUNCTION public._is_trusted_auth_worker_context()` | **`EXECUTE` required** | **`EXECUTE` required** | **NONE (`REVOKE ALL`)** | Explicit `REVOKE ALL FROM PUBLIC, anon, authenticated`; `GRANT EXECUTE TO service_role, netprep_definer_owner` |
| `SCHEMA auth` | **`USAGE` required** *(verify existing live Supabase ACL; grant only if missing)* | **`USAGE` required** | Unchanged *(do not broaden)* | Preflight checks `has_schema_privilege(..., 'auth', 'USAGE')` for BOTH roles; `0` blanket `ALL TABLES`/`ALL FUNCTIONS` |
| `FUNCTION auth.uid()` (+ transitive `auth.jwt()` if `auth.uid()` is `SECURITY INVOKER`) | **`EXECUTE` required** *(verify `proowner`, `prosecdef`, & live `service_role` ACL; grant only if missing)* | **`EXECUTE` required** *(verify `proowner`/`prosecdef`; + narrow `EXECUTE` on verified transitive `auth` helper if invoked non-definer)* | Unchanged | Preflight inspects `pg_proc` (`proowner`, `prosecdef`, `prosrc`) of `auth.uid()` + checks `has_function_privilege` for BOTH roles; minimal `GRANT EXECUTE` ONLY |
| `SCHEMA pg_catalog` + `current_setting` + `jsonb_typeof` | Built-in `PUBLIC` default | Built-in `PUBLIC` default | Built-in `PUBLIC` | Standard PostgreSQL built-ins; verified clean |
| Outer `system_*` `SECURITY DEFINER` RPCs | `EXECUTE` required for `service_role` | Owned by `netprep_definer_owner` | **NONE (`REVOKE ALL`)** | `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role` |

### 3.2 Hardened Forward SQL Contract (`0019+` Target — Parse/Validate BEFORE Calling `auth.uid()`!)

```sql
-- PROPOSED STAGE 4 HARMONIZATION (OFFLINE DESIGN ONLY — NOT AUTHORIZED)
-- Conditional on PROP-OWN-01 Candidate B (proposed NOLOGIN role: netprep_definer_owner).
-- Companion Spec Rev 13 (L249-271) remains untouched on disk.
CREATE OR REPLACE FUNCTION public._is_trusted_auth_worker_context()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY INVOKER -- Runs as caller: service_role on Path 1, netprep_definer_owner on Path 2!
SET search_path = pg_catalog, public, pg_temp -- Per PROP-SP-01 Conditional Option B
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
  -- Step 1 (BEFORE calling auth.uid()!): Fail closed on ANY legacy sub claim (valid, conflict, OR malformed string!).
  IF v_claim_sub IS NOT NULL THEN
    RETURN FALSE;
  END IF;

  -- Step 2 (BEFORE calling auth.uid()!): Safely parse request.jwt.claims & validate object/field types!
  IF v_claims_raw IS NOT NULL THEN
    BEGIN
      v_claims_json := v_claims_raw::jsonb;
    EXCEPTION WHEN OTHERS THEN
      RETURN FALSE; -- Malformed JSON never reaches auth.uid() and never throws uncaught 500!
    END;

    IF pg_catalog.jsonb_typeof(v_claims_json) <> 'object' THEN
      RETURN FALSE;
    END IF;

    -- Validate 'sub' presence & type (catches valid UUID, missing/empty, JSON null vs non-string, malformed UUID):
    -- Note: ANY 'sub' key with non-'null' JSON type OR non-empty string fails closed BEFORE auth.uid()!
    IF v_claims_json ? 'sub' THEN
      v_claims_sub_type := pg_catalog.jsonb_typeof(v_claims_json -> 'sub');
      IF v_claims_sub_type <> 'null' THEN
        RETURN FALSE;
      END IF;
    END IF;

    -- Validate 'role' type inside claims object.
    IF v_claims_json ? 'role' THEN
      IF pg_catalog.jsonb_typeof(v_claims_json -> 'role') NOT IN ('null', 'string') THEN
        RETURN FALSE;
      END IF;
      v_claims_json_role := NULLIF(v_claims_json ->> 'role', '');
    END IF;
  END IF;

  -- Step 3: Verify consistent 'service_role' JWT claim & forbid conflicting GUC formats!
  IF COALESCE(v_claim_role, v_claims_json_role, '') <> 'service_role' THEN
    RETURN FALSE;
  END IF;
  IF v_claim_role IS NOT NULL AND v_claims_json_role IS NOT NULL
     AND v_claim_role IS DISTINCT FROM v_claims_json_role THEN
    RETURN FALSE;
  END IF;

  -- Step 4: Verify active PostgreSQL role context & exclude anon/authenticated session logins.
  IF pg_catalog.current_setting('role', true) IS DISTINCT FROM 'service_role'
     OR session_user::text IN ('anon', 'authenticated') THEN
    RETURN FALSE;
  END IF;

  -- Step 5 (AFTER all GUC checks pass!): Guarded defense-in-depth auth.uid() check (never uncaught 500).
  BEGIN
    v_uid := auth.uid();
  EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
  END;

  RETURN (v_uid IS NULL);
END;
$$;

REVOKE ALL ON FUNCTION public._is_trusted_auth_worker_context() FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO service_role, netprep_definer_owner;
GRANT EXECUTE ON FUNCTION public._is_trusted_auth_worker_context() TO service_role, netprep_definer_owner;
-- Minimal auth schema/function grants (USAGE ON SCHEMA auth, EXECUTE ON FUNCTION auth.uid(), plus any verified
-- non-definer transitive auth helper) applied for BOTH service_role & netprep_definer_owner after Stage 4 preflight ACL audit.
```

### 3.3 Expected Six-Attribute Context Matrix *(Unverified Until `WRK-PATHA-01`)*

**Important Clarification:** On Supabase PostgREST, `session_user` stays the underlying connection login (`authenticator`), while PostgREST executes `SET LOCAL ROLE` to switch `current_setting('role', true)`. Therefore **`session_user` does NOT prove trusted worker identity**; both (1) verified consistent `service_role` JWT GUCs and (2) active role `'service_role'` MUST hold simultaneously, and **ALL values below remain unverified predictions pending `WRK-PATHA-01`**:

| Execution Context | `session_user` | `current_user` | `current_setting('role', true)` | `request.jwt.claim.role` / `claims->>'role'` | `auth.uid()` | Result |
|---|---|---|---|---|---|---|
| Client `authenticated` direct PostgREST call | `authenticator` | `authenticated` | `'authenticated'` | `'authenticated'` | Caller `UUID` | **Layer 1 `REVOKE` (`42501`)** *(or `FALSE`)* |
| Client `authenticated` inside `SECURITY DEFINER` (`netprep_definer_owner`) | `authenticator` | `netprep_definer_owner` | `'authenticated'` | `'authenticated'` | Caller `UUID` | **`FALSE` -> `42501`** |
| Genuine Edge `service_role` direct call (Path 1) | `authenticator` | `service_role` | `'service_role'` | `'service_role'` *(exact GUC verified in `WRK-PATHA-01`)* | `NULL` | **`TRUE`** |
| Genuine Edge `service_role` inside `SECURITY DEFINER` & nested Trigger (Path 2) | `authenticator` | `netprep_definer_owner` | `'service_role'` | `'service_role'` *(propagated within TX)* | `NULL` | **`TRUE`** |
| Malformed `claims` JSON, invalid/non-UUID `sub`, or conflicting GUCs | any | any | any | invalid / `'bad-sub'` / conflicting | Not called (Steps 1–2 fail closed!) | **`FALSE` -> `42501`** |

---

## 4. Edge Function Security, Internal Dispatch Canonicalization, Nonce Lifecycle & Rotation (`CR-RET-05`)

### 4.1 Two-Client Endpoint Matrix

- `userClient` (`ANON_KEY` + caller `Authorization: Bearer <jwt>`): validates `auth.getUser()` for end-user routes only.
- `adminWorkerClient` (`SUPABASE_SERVICE_ROLE_KEY`, Edge env only): instantiated strictly AFTER caller auth OR signed internal dispatch + nonce verification passes.

| Edge Endpoint / Worker | Caller / Dispatch Gate | DB / GoTrue Actions via `adminWorkerClient` |
|---|---|---|
| `auth-sync-worker` *(internal)* | Internal signed dispatch contract (`Sec 4.2`) | Claims `account_auth_sync_locks` + `account_auth_outbox`, calls GoTrue Admin ban/unban, updates `profiles` via `guard_profile_protected_columns()`. |
| `initial-sync-reconciler` *(internal)* | Internal signed dispatch contract (`Sec 4.2`) | Calls GoTrue Admin `getUserById()`, invokes `system_reconcile_initial_profile_sync()`. |
| `issue-study-material-url` *(user)* | Validated `userClient` JWT + active `profiles` check + published material visibility | Issues short-lived signed Storage URL (`60s`–`300s`) without granting broad Storage `SELECT`. |
| `erasure-request` / `erasure-receipt` / `erasure-receipt-ack` *(Policy B if later approved)* | Validated self-student or `super_admin` JWT + Pure-Student check | Holds `NETPREP_ERASURE_BINDING_HMAC_KEYS` & `NETPREP_RECEIPT_SECRET_KEYS` strictly in Edge memory (`PROP-RET-01 Sec 5–6`). |

### 4.2 Hardened Internal Worker Dispatch Contract (`Sec 4.2`)

Internal endpoints (`auth-sync-worker`, `initial-sync-reconciler`) reject static secrets and enforce **all six contracts**:

1. **Browser-Origin & Query-Parameter Isolation:**
   - Reject ANY request carrying `Origin`, `Referer`, `Sec-Fetch-Site`, `Sec-Fetch-Mode`, or `Sec-Fetch-Dest` (including `OPTIONS` / same-site origins!) immediately **`403 BROWSER_ORIGIN_FORBIDDEN`** with zero CORS allow headers; reject `anon`/`authenticated` `Bearer` tokens.
   - **Prohibit query parameters (`url.search !== ''` -> `400 DISPATCH_QUERY_FORBIDDEN`)** cleanly so query strings cannot alter worker routing or escape signature coverage.
2. **Signer Identity, Verifier & Key Distribution (`D-B02` Alignment):**
   - Because Stage 1 `D-B02` verified `pg_cron` and `pg_net` are **uninstalled** in PostgreSQL, Postgres MUST NOT hold dispatch secrets or initiate calls.
   - **Signer:** Only the authorized server-side scheduler / CI ops runner holding `ACTIVE_DISPATCH_KEY_VERSION` + `NETPREP_INTERNAL_DISPATCH_HMAC_KEYS[ver]` in server secrets manager may sign dispatch requests (NEVER browser JS, NEVER Postgres).
   - **Verifier:** Only the target Supabase Edge Function verifies using `NETPREP_INTERNAL_DISPATCH_HMAC_KEYS` from Supabase Edge Function Secrets and `public.edge_dispatch_nonces` via `adminWorkerClient`.
3. **Exact Deterministic Canonical Request, UTF-8 Rules & Key-Version Binding (`HMAC-SHA256`):**
   - Required headers: `X-Netprep-Key-Version` (`^[0-9a-z_-]{1,20}$`), `X-Netprep-Timestamp` (`^[0-9]{10,12}$` base-10 UTC Unix seconds), `X-Netprep-Nonce` (`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$` case-normalized lowercase UUIDv4), `X-Netprep-Signature` (exact 64 lowercase hex `[0-9a-f]{64}`). Missing/unknown key version immediately fails closed **`503 DISPATCH_KEY_VERSION_UNAVAILABLE`**.
   - **Strict Normalization & UTF-8 Encoding Rules (Identical Signer & Verifier Bytes):**
     - Encoding: ALL canonical string components encoded as **UTF-8**; line separator is strictly single **LF (`\n`, `0x0A`)** — never CRLF (`\r\n`) and never trailing newline after component 7.
     - `canonical_pathname`: Parsed `URL.pathname` beginning `'/'`, case-preserved (never case-folded), rejecting `..`, `%2e` / `%2E`, duplicate `'//'`, control chars, or NUL bytes with **`400 DISPATCH_PATH_INVALID`** BEFORE HMAC check.
     - `raw_body` hashing: `sha256_hex(exact_raw_utf8_request_bytes)` (`""` hashes to `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` lowercase hex).
   - **Canonical Preimage (Exact 7 Components Joined by `\n`):**
     ```text
     X-Netprep-Key-Version || "\n" ||
     upper(http_method)    || "\n" ||
     canonical_pathname    || "\n" ||
     canonical_query       || "\n" ||   -- Strictly "" (non-empty rejected 400 DISPATCH_QUERY_FORBIDDEN)
     timestamp_unix_str    || "\n" ||   -- Base-10 integer UTC Unix seconds
     lower(nonce_uuid)     || "\n" ||   -- Lowercase UUIDv4
     sha256_hex(raw_body)               -- 64 lowercase hex chars
     ```
   - `X-Netprep-Signature` = lowercase 64-hex `HMAC_SHA256(KEYS[ver], utf8(canonical_request))` compared via constant-time `timingSafeEqual`.
4. **Nonce Lifetime, Expiry Formula, Concurrency & Non-Bypassing Cleanup Contract:**
   - **Timestamp Acceptance Window:** `abs(now_unix - req_ts_unix) <= 300` seconds (`401 DISPATCH_TIMESTAMP_EXPIRED` otherwise).
   - **Nonce Retention & Expiry Formula:** Atomic claim row in `public.edge_dispatch_nonces` (`#71`, `REVOKE ALL FROM PUBLIC, anon, authenticated;`): `(nonce_sha256 TEXT PRIMARY KEY, key_version TEXT NOT NULL, endpoint_path TEXT NOT NULL, request_ts TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp())`, setting **`expires_at := pg_catalog.to_timestamp(req_ts_unix) + interval '15 minutes'`** (`900s` retention — strictly exceeding `[req_ts - 300s .. req_ts + 300s]` + `600s` safety buffer).
   - **Verification Order & Concurrency:** Browser-origin/path/query checks -> header syntax -> timestamp window -> key lookup -> constant-time HMAC verification -> atomic `INSERT INTO public.edge_dispatch_nonces ... ON CONFLICT (nonce_sha256) DO NOTHING RETURNING nonce_sha256`. Under concurrent duplicate requests, PostgreSQL PK lock serializes the loser and returns `0` rows -> **`409 DISPATCH_REPLAY_REJECTED`** (`0` duplicate execution).
   - **Post-Commit Non-Bypassing Cleanup:** Bounded batch cleanup `DELETE FROM public.edge_dispatch_nonces WHERE ctid IN (SELECT ctid FROM public.edge_dispatch_nonces WHERE expires_at < pg_catalog.clock_timestamp() LIMIT 500)` runs **strictly AFTER authentication & atomic nonce commit** inside an independent `try/catch` sub-step (`<= 15m` sweep fallback). A cleanup failure logs a sanitized warning ONLY and **NEVER alters, bypasses, or rolls back `DISPATCH_REPLAY_REJECTED` or the committed nonce claim**, and NEVER deletes rows with `expires_at >= pg_catalog.clock_timestamp()`.
5. **Key Rotation Synchronization Protocol (Zero-Downtime Overlap):**
   - Keys require `>= 256`-bit CSPRNG entropy (`<= 90d` rotation or immediate emergency revoke).
   - **Protocol:** (a) Add `v_new` to Edge Verifier `NETPREP_INTERNAL_DISPATCH_HMAC_KEYS` **first** (keeping `v_old` active) and wait `>= 60s` propagation; (b) update Signer `ACTIVE_DISPATCH_KEY_VERSION := v_new`; (c) maintain `v_old` acceptance during overlap `>= 15 minutes` (matching max nonce expiry horizon); (d) delete `v_old` from Edge Secrets (`503 DISPATCH_KEY_VERSION_UNAVAILABLE` thereafter). On compromise, purge compromised version immediately in both Signer and Verifier.
6. **Mandatory Secret Log Redaction & Zero DB Secrets:** Loggers mask `Authorization`, `apikey`, `X-Netprep-Signature`, `X-Netprep-Nonce`, and secret env vars as `'[REDACTED]'`. `SUPABASE_SERVICE_ROLE_KEY`, `NETPREP_INTERNAL_DISPATCH_HMAC_KEYS`, `NETPREP_ERASURE_BINDING_HMAC_KEYS`, and `NETPREP_RECEIPT_SECRET_KEYS` NEVER enter Postgres tables, GUCs, SQL logs, or `VITE_*` browser builds.

---

## 5. Mandatory Stage 3 / Staging Empirical Proof Matrix (`WRK-PATHA-01..06`)

`PROP-WRK-01` transitions from **Conditional Direction** to **Empirically Verified PASS** ONLY when ALL six live Staging proofs pass and are evidenced alongside `R3C2-WRK-01..03` and `RET-POLB-09`:

| Gate ID | Verified Objective & Explicit Acceptance Contract |
|---|---|
| **`WRK-PATHA-01`** | **Live GUC & Dual-Layer Propagation Telemetry:** Genuine `service_role` Edge Function calls RPC owned by proposed `netprep_definer_owner` (`SECURITY DEFINER`), recording actual values of ALL 6 attributes `(session_user, current_user, current_setting('role', true), request.jwt.claim.role, request.jwt.claims, auth.uid())` at **both** top-level RPC entry AND nested table trigger execution (`profiles`/`account_auth_outbox`). Observes `_is_trusted_auth_worker_context() = TRUE` identically in both layers. |
| **`WRK-PATHA-02`** | **Separated Two-Layer Client Rejection (`R3C2-WRK-01..02`, `RET-POLB-09`):** Independently tests **(a) Layer 1 (`REVOKE EXECUTE`):** direct calls by `PUBLIC`, `anon`, student/admin/`super_admin` `authenticated` to `_is_trusted_auth_worker_context()` and `system_*` RPCs MUST reject at Postgres ACL layer (`42501 permission denied`, helper never executes); **(b) Layer 2 (Internal Helper Return):** calling `SECURITY DEFINER` wrapper as `authenticated` / `anon` MUST execute `_is_trusted_auth_worker_context()`, return `FALSE`, and trigger `42501` guard rejection. *(Never conflate Layer 1 ACL denial with Layer 2 `FALSE` return on the same call!)* |
| **`WRK-PATHA-03`** | **Pre-`auth.uid()` Claims/`sub` Conflicts, Exact Byte Canonicalization & Cleanup Isolation Matrix:** Verifies fail-closed rejection (`FALSE -> 42501` or Edge `400`/`401`/`403`/`409`/`503`) with **zero** uncaught 500s AND proves **`auth.uid()` is NEVER reached on Steps 1–2 invalid claims** across: malformed `request.jwt.claims` JSON, non-object `claims` (`[]`/`"str"`), `claim.sub` vs `claims->>'sub'` conflicts, missing/`null`/non-string (`123`, `true`, `{}`) `sub`, invalid non-UUID `sub` (`"not-a-uuid"`), valid `sub` UUID, conflicting role GUCs, path traversal (`/../`, `//` -> `400 DISPATCH_PATH_INVALID`), query smuggling (`?foo=bar` -> `400 DISPATCH_QUERY_FORBIDDEN`), `\r\n`/case signature mismatch, forged signature/key downgrade, expired timestamp (`> 300s`), **concurrent duplicate & sequential replayed nonces (`409 DISPATCH_REPLAY_REJECTED`)**, **simulated nonce cleanup failure confirming replay rejection stays intact (`0` bypass & `0` unexpired deletions)**, retired key (`503`), and browser `Origin`/`Sec-Fetch-*` (`403`). |
| **`WRK-PATHA-04`** | **Live Definition, ACL & Path B Elimination Audit:** Queries `pg_catalog.pg_proc` (`prosecdef = false`, `proacl`, `prosrc`) confirming `PUBLIC`/`anon`/`authenticated` excluded, `0` `<PENDING_PROP_WRK_01>` strings, `0` `session_user IN (...)` backdoors, and `0` Path B fallback. |
| **`WRK-PATHA-05`** | **Both Execution Paths' `auth.uid()` Owner/Transitive Chain Proof (`service_role` & `netprep_definer_owner`):** Inspects `pg_catalog.pg_proc` for `auth.uid()` (**`proowner`**, **`prosecdef`**, **`prosrc` transitive helpers**) and schema/function ACLs (`0` blanket `ALL FUNCTIONS IN SCHEMA auth` / superuser grants), AND executes live Stage 3 calls covering **BOTH**: **(a) Direct `service_role` invocation** of `public._is_trusted_auth_worker_context()` (Path 1: `service_role` -> `auth` `USAGE` -> `auth.uid()` + transitive helpers); AND **(b) Nested Candidate B `netprep_definer_owner` `SECURITY DEFINER` execution** (Path 2: `service_role` -> `netprep_definer_owner` -> `_is_trusted_auth_worker_context()` -> `auth.uid()`). |
| **`WRK-PATHA-06`** | **Full Source, Bundle, DB, Log & Secret-Store Audit:** Inspects `src/`, built `dist/` bundle assets, Edge logs (including error paths proving `'[REDACTED]'` masking), Postgres tables/views/GUCs (`edge_dispatch_nonces` has `0` PII/secrets), and Supabase Secrets config proving `0` leaks of `SUPABASE_SERVICE_ROLE_KEY`, `NETPREP_INTERNAL_DISPATCH_HMAC_KEYS`, `NETPREP_ERASURE_BINDING_HMAC_KEYS`, and `NETPREP_RECEIPT_SECRET_KEYS`. |
