# NETPrep – Phase 6 GitHub Remote Integrity & Consistency Report

**Audit Date:** 2026-12-16  
**Repository:** `https://github.com/adityaraj-projects/UGCNETPrep.git`  
**Local Branch & Upstream:** `main` tracking `origin/main`  
**Audited Commit Before Report:** `f0be4c19c89945d81b46eb3aa8c50a2e9d48f1de`  

---

## 1. Local vs Remote Integrity Findings

Inspected both local git metadata (`git status`, `git branch -vv`, `git log -n 6`, `git diff HEAD origin/main`) and live GitHub `main` branch blobs via `git ls-remote origin`, `git fetch origin`, `git show origin/main:...`, and HTTPS `https://raw.githubusercontent.com/adityaraj-projects/UGCNETPrep/main/docs/...`:

| Check | Observed Result | Meaning |
|---|---|---|
| `git status` | `On branch main`, `Your branch is up to date with 'origin/main'.`, `nothing to commit, working tree clean` | Zero uncommitted local documentation edits existed at `f0be4c1`. |
| `git ls-remote origin` | `HEAD` = `f0be4c19c89945d81b46eb3aa8c50a2e9d48f1de`, `refs/heads/main` = `f0be4c19c89945d81b46eb3aa8c50a2e9d48f1de` | Remote GitHub `main` already points to `f0be4c1`, matching local `HEAD`. |
| `git diff HEAD origin/main` | Empty (0 bytes changed) | Local files and fetched `origin/main` are byte-for-byte identical. |
| Live `raw.githubusercontent.com` check on [PHASE_6_MULTI_USER_SECURITY_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md) | `200 OK` (`23,988` bytes) · `has_WHEN_raise_exception: false`, `has_WHEN_raise_in_sql_fence: false` | Zero `EXCEPTION WHEN raise_exception THEN NULL` exists on live GitHub `main`. |
| Live `raw.githubusercontent.com` check on [PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md) | `200 OK` (`4,466` bytes) · `has_11_neg: true`, `has_9_neg: false`, `has_WHEN_raise_in_sql_fence: false` | Live GitHub `main` accurately reports `11` negative assertion checks across 9 logical categories. |
| Live `raw.githubusercontent.com` check on [PHASE_6_SQL_VERIFICATION_CORRECTIONS.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_VERIFICATION_CORRECTIONS.md) | `200 OK` (`5,250` bytes) · `has_WHEN_raise_in_sql_fence: false` | Historical `048d080` snippet exists only inside a non-executable `text` block for audit history. |
| Live `raw.githubusercontent.com` check on [PHASE_6_SQL_DOCUMENTATION_RECONCILIATION.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_6_SQL_DOCUMENTATION_RECONCILIATION.md) | `200 OK` (`5,410` bytes) · `has_WHEN_raise_in_sql_fence: false` | Matches `origin/main` `DO $$` extraction (`7` blocks, `11/11` `WHEN OTHERS` paired with `11/11` outer guards). |

### Why an Earlier External Inspection Observed Stale Content
Commit history explains the discrepancy across point-in-time snapshots:
1. `048d080` *(initial upload)* contained `EXCEPTION WHEN raise_exception THEN NULL;` in `PHASE_6_MULTI_USER_SECURITY_REPORT.md`.
2. `dbb7d0a` removed that defective block and replaced all `DO $$` blocks with isolated inner `BEGIN ... EXCEPTION` flags + outer `IF NOT v_denied / v_locked` checks.
3. `1aee2a3` added explicit `INSERT test_attempts`, `INSERT test_answers`, `INSERT user_roles`, dual JWT claims, and `0002` trigger checks, **but** initially wrote `9 negative checks` in `PHASE_6_SQL_SCRIPT_FINAL_REVIEW.md`.
4. `f0be4c1` updated the assertion count to `11 negative assertion checks`, converted the historical quote in `PHASE_6_SQL_VERIFICATION_CORRECTIONS.md` to non-executable `text`, and added `PHASE_6_SQL_DOCUMENTATION_RECONCILIATION.md`.

Any web view of `github.com/adityaraj-projects/UGCNETPrep` captured prior to `f0be4c1` (or served from a stale cached browser tab before refreshing `main`) reflected those superseded commits rather than current `origin/main`.

---

## 2. Direct `origin/main` Gate Verification Results

- **Zero executable unsafe exception handlers:** `0` matches across all ` ```sql ` fences in `origin/main:docs/*.md` and `supabase/tests/rls_verification.sql`.
- **All 11 negative assertions guarded outside exception scopes:** `7` `DO $$` blocks extracted from `origin/main:docs/PHASE_6_MULTI_USER_SECURITY_REPORT.md`; `11/11` `WHEN OTHERS` handlers pair 1-for-1 with `11/11` outer `IF NOT v_denied` / `IF NOT v_locked` guards (`8` in Block #3, `2` in Block #4, `1` in Block #6).
- **Production code & migrations untouched:** Only `docs/` documentation files were modified; `0001`–`0018` and `src/` remain intact (`70/70` tests, `0` lint errors, `180/180` Chromium viewport checks verified in prior gates).
- **Live DB execution status:** Still **Pending Owner Run** inside Supabase Dashboard SQL Editor / confirmed JWT sessions; zero live database results were fabricated.
