# P70-IR-09 Deployed Supabase Database Evidence Report

- **Revision:** 2 — owner-supplied Production Dashboard evidence addendum
- **Report update date:** 2026-12-21
- **Original local inspection date:** 2026-12-19
- **Mode:** Strictly read-only evidence collection
- **Outcome:** Initial direct inspection stopped at the safety gate. This revision records owner-supplied Production Dashboard evidence. No database connection or query was made by the assistant.

## 1. Executive result

The initial inspection could not safely connect. The project owner subsequently supplied Production Dashboard screenshots and query results for project identity, session safety, role attributes, effective `questions` privileges, and partial RLS state. Those owner-supplied observations are recorded below as **owner-reported Production evidence**; they were not independently queried or authenticated by the assistant.

The supplied evidence **confirms an effective `authenticated` SELECT privilege on `questions.numerical_tolerance`**, despite no effective table-level SELECT for `authenticated`. This is a confirmed privacy exposure in the supplied production results; RLS must not be assumed to remove a column-level SQL privilege.

The inspected transaction was read-only (`transaction_read_only = on`), but ran with `current_user = postgres` and `session_user = postgres`. This is a privileged session, not a dedicated least-privilege read-only database role. A dedicated read-only inspection role has not been established. The owner-reported project reference matches the previously inspected local reference; this does not independently prove every deployed environment configuration.

The screenshots/results available in the task text do not include the actual role-membership edge rows and flags, nor legible policy names/expressions. These details remain unverified rather than inferred.

## 2. Project identity, role, and safety gate

| Requirement | Result | Evidence / limitation |
|---|---|---|
| Intended NETPrep project identity | **OWNER-REPORTED PRODUCTION EVIDENCE; PARTIALLY VERIFIED** | Supplied dashboard evidence identifies Project `NETPrep`, Branch `main`, Environment `PRODUCTION`, project reference `rafoyxeodoawqbdhfdgb`. This matches the local `supabase/.temp/project-ref` value. The match does not independently prove all deployed environment configuration or project ownership. |
| Connected database | **NOT CONNECTED BY ASSISTANT** | The owner supplied screenshots/query results; the assistant did not establish a connection. |
| Effective database role | **OWNER-REPORTED PRODUCTION EVIDENCE** | Supplied query result: `current_user = postgres`, `session_user = postgres`. |
| Read-only enforcement | **OWNER-REPORTED FOR INSPECTED TRANSACTION; PRIVILEGED ROLE** | Supplied query result: `transaction_read_only = on`. This confirms the reported transaction was read-only, not that the session used a least-privilege read-only role. |
| Supabase CLI / PostgreSQL client | **Unavailable during initial local inspection** | `supabase` and `psql` were not found on PATH. |
| Credentials and secrets | **Not accessed or reported** | No credentials, API keys, tokens, or service-role secrets were read, printed, or used. |

**Safety decision:** No direct database inspection was attempted. The owner-reported `postgres` session is privileged; the reported read-only transaction does not establish a dedicated least-privilege inspection environment.

## 3. Inspection methodology and evidence classification

The assistant’s direct inspection was limited to local, read-only repository metadata and tool availability:

- Confirmed the repository’s local logical project ID and linked project reference from `supabase/config.jsonc` and `supabase/.temp/project-ref`.
- Confirmed the local migration directory contains files 0001–0018.
- Confirmed `supabase/config.toml` and `supabase/seed.sql` are absent; local config is `config.jsonc`.
- Checked whether `supabase` and `psql` executables are available. Neither was found.
- Checked relevant process environment variable **names only**; no values were read or emitted.
- Captured Git status and staged-diff fingerprint before and after report creation.

Separately, this revision records facts explicitly supplied by the project owner as Production Dashboard screenshots and query results. The assistant did not connect to Supabase, issue SQL, run a business RPC, read auth/storage data, or validate screenshot provenance independently.

Classification meanings:

- **VERIFIED (owner-supplied):** directly visible in owner-provided deployed dashboard/query evidence summarized in this revision; not independently queried by the assistant.
- **VERIFIED (assistant):** directly confirmed against the deployed database by the assistant. No item met this classification.
- **PARTIALLY VERIFIED:** local/repository evidence exists, but deployed state is unconfirmed.
- **NOT VERIFIED:** insufficient deployed access/evidence.
- **NOT APPLICABLE:** the condition does not apply.

Local migration/config/source evidence below is explicitly distinguished from deployed evidence.

## 4. Migration and schema state

### Repository evidence

The local migration directory contains:

`0001_extensions_and_types.sql`, `0002_users_and_rbac.sql`, `0003_examination_and_syllabus.sql`, `0004_content_and_assessments.sql`, `0005_student_progress_notifications_audit.sql`, `0006_row_level_security.sql`, `0007_seed_initial_framework.sql`, `0008_phase3_eligibility_patterns_progress.sql`, `0009_phase3_rls_and_seed.sql`, `0010_phase4_materials_youtube_pyq.sql`, `0011_phase4_rls_storage_rpc.sql`, `0012_phase5_question_bank_practice_engine.sql`, `0013_phase5_rls_and_practice_rpcs.sql`, `0014_phase5_hardening.sql`, `0015_phase5_column_privilege_lockdown.sql`, `0016_phase6_mock_exam_system.sql`, `0017_phase6_rls_and_mock_rpcs.sql`, and `0018_phase6_audit_remediation.sql`.

The local `supabase/config.jsonc` says `db.major_version` is 17. This is local configuration, not deployed PostgreSQL-version evidence. The linked project reference is present locally but does not prove which deployed project it identifies.

### Deployed evidence

| Check | Classification | Result |
|---|---|---|
| Deployed migration ledger / applied versions | **NOT VERIFIED** | No database session; no migration history read. |
| Deployed PostgreSQL version/extensions | **NOT VERIFIED** | Local major version 17 is not used as a substitute. |
| Deployed tables, columns, indexes, constraints, or schema diff | **NOT VERIFIED** | No schema/catalog inspection or dump was performed. |
| Missing, unexpected, or divergent deployed objects | **NOT VERIFIED** | Cannot compare deployed state with migrations 0001–0018. |

No migration was run or changed. Migration 0019 was not created.

## 5. Effective privilege matrix

**Evidence source:** project-owner-supplied Production Dashboard/query results, not an assistant-run query. The assistant did not independently verify the screenshots or connect to the database.

| Principal / privilege surface | Table-level `SELECT` on `questions` | Column-level `SELECT`, including `numerical_tolerance` | Membership / inherited rights | Schema `USAGE` | Function `EXECUTE` |
|---|---|---|---|---|---|
| `PUBLIC` | NOT VERIFIED | NOT VERIFIED | Exact membership/role edges not transcribed from supplied evidence | NOT VERIFIED | NOT VERIFIED |
| `anon` | **false (owner-reported effective result)** | **false (owner-reported effective result)** | Exact membership/role edges and flags not transcribed | NOT VERIFIED | NOT VERIFIED |
| `authenticated` | **false (owner-reported effective result)** | **true (owner-reported effective result)** | Exact membership/role edges and flags not transcribed | NOT VERIFIED | NOT VERIFIED |
| `service_role` | **true (owner-reported effective result)** | **true (owner-reported effective result)** | Exact membership/role edges and flags not transcribed | NOT VERIFIED | NOT VERIFIED |
| `postgres` / relevant group or definer roles | Not included in supplied `questions` effective-result matrix | Not included in supplied matrix | Exact membership/role edges and flags not transcribed | NOT VERIFIED | NOT VERIFIED |

### Numerical-tolerance exposure

- **CONFIRMED from supplied Production query results:** effective `authenticated` privilege checks report table-level `SELECT = false` and column-level `SELECT` for `numerical_tolerance = true`. `anon` reports false/false; `service_role` reports true/true.
- **CONFIRMED ACL observation from supplied evidence:** a column-level `SELECT` grant exists on `public.questions.numerical_tolerance`, with grantee `authenticated` and grantor `postgres`.
- This confirms a numerical-tolerance privacy exposure in the supplied production evidence. Do not treat RLS as automatically preventing this column-level access. The exact direct/inherited role membership edges were not transcribed in the evidence supplied in the task text, so no additional inheritance explanation is asserted.
- **Still NOT VERIFIED:** whether other table/column grants, `PUBLIC` rights, role memberships, or effective privileges affect other columns/objects; full admin RPC protection; all review response paths.

### Role attributes and memberships

| Role | Owner-reported displayed attribute |
|---|---|
| `postgres` | Superuser; `BYPASSRLS = true` |
| `service_role` | `BYPASSRLS = true` |
| `anon` | No `BYPASSRLS` shown |
| `authenticated` | No `BYPASSRLS` shown |

**Membership edges and flags:** the project owner indicates that membership relationships were shown in screenshots, but the actual member/parent role pairs and per-edge `INHERIT`, `SET OPTION`, and `ADMIN OPTION` values are not present in the textual evidence available for this report revision. They are therefore **NOT TRANSCRIBED / NOT VERIFIED here**. Membership is not interchangeable with automatic privilege inheritance: no inference is made about inherited or settable rights without the edge rows and role attributes. Obtain the uncropped result and record each edge and each flag separately.

## 6. RLS policy inventory

**Evidence source:** owner-supplied screenshots. These report RLS enabled on the inspected tables below and `FORCE ROW LEVEL SECURITY = false`. The assistant did not query catalog metadata.

| Table | RLS enabled | FORCE ROW LEVEL SECURITY | Policy names / expressions |
|---|---|---|---|
| `questions` | **true (owner-reported)** | **false (owner-reported)** | Names and expressions are not legible/transcribed in the evidence available here; NOT VERIFIED. |
| `question_options` | **true (owner-reported)** | **false (owner-reported)** | Names and expressions are not legible/transcribed in the evidence available here; NOT VERIFIED. |
| `question_answer_keys` | **true (owner-reported)** | **false (owner-reported)** | Names and expressions are not legible/transcribed in the evidence available here; NOT VERIFIED. |

The supplied task text does not show complete policy rows, so no policy name, role list, command, `USING`, or `WITH CHECK` expression is reproduced. Any clipped screenshot expression requires full, uncropped query output for verification.

The following requested tables/groups remain uninspected in the deployed database:

- `mock_tests` and `mock_test_questions`;
- mock attempts and attempt answers;
- PYQ records, attempts, and related student records;
- private answer keys, snapshots, practice history, bookmarks, and related data.

Repository migration policies may inform a later comparison but are not reported here as deployed definitions. For the three tables above, the RLS enabled/FORCE flags are owner-reported; policy definitions and their interaction with grants remain unverified. RLS state does not negate the confirmed SQL column privilege.

## 7. RPC and function security inventory

**Classification: NOT VERIFIED for deployed functions.** No function catalog, function body, owner, security mode, configured search path, or `EXECUTE` ACL was inspected. No business RPC was executed.

The following deployed workflows remain unverified:

- question, option, answer-key, status, import, and PYQ writers;
- mock publication, structure/link changes, and clone;
- mock start, answer save, submit/finalize, and review;
- PYQ submit/solution and practice review;
- triggers or functions that write indirectly or affect deletion/immutability.

Local migrations 0011, 0014, 0017, and 0018 are repository evidence only. They do not establish that deployed signatures, bodies, owners, `SECURITY DEFINER` settings, `search_path`, authorization checks, or grants match.

## 8. Question/PYQ relationships and write paths

**Deployed relationship/constraint status: NOT VERIFIED.** No deployed foreign keys, delete actions, indexes, unique constraints, or trigger definitions were read.

| Requested item | Deployed classification | Limitation |
|---|---|---|
| Question-to-option/key/PYQ/mock relationships | NOT VERIFIED | Local migration definitions cannot establish live FK targets or actions. |
| Cascade and historical delete behavior | NOT VERIFIED | No deployed constraints or delete triggers inspected. |
| Question status and published-mock dependencies | NOT VERIFIED | No deployed constraints, triggers, or RPC logic inspected. |
| PYQ duplicate identity / unique constraints | NOT VERIFIED | No deployed uniqueness or data distribution inspected. |
| PYQ batch receipt/idempotency structures | NOT VERIFIED | No deployed tables or constraints inspected. |
| Existing question-write paths | PARTIALLY VERIFIED locally only | The existing blocker plan lists application services and local RPC/migration writers. External jobs, Dashboard SQL, service-role writers, and deployed-only functions remain unverified. |

No question, PYQ, mock, or historical record data was queried.

## 9. Historical attempt integrity

**All deployed checks: NOT VERIFIED.** No attempt, answer, key, or student record was read, even in aggregate.

Unknown deployed facts include:

- whether safe-content or private answer-key snapshot tables exist;
- whether expected-question-count or legacy completeness fields exist;
- whether attempt answers reference immutable snapshots or mutable source questions;
- whether foreign keys/cascades protect attempts, answers, scores, and review history;
- whether historical counts/keys can be proven from reliable metadata;
- aggregate coverage of snapshots, keys, or attempts by status.

No student answers, personal information, or raw student records were exposed.

## 10. Findings mapped to blockers 1–6

| Blocker | Classification and finding |
|---|---|
| **1 — Numerical-tolerance privacy** | **CONFIRMED exposure from owner-supplied Production results.** `authenticated` has effective table SELECT false and `numerical_tolerance` column SELECT true; the supplied ACL shows a column grant to `authenticated` by `postgres`. No RLS-based protection is assumed. Full memberships, other object privileges, admin RPC behavior, and all response redaction remain unverified. |
| **2 — Deployed database evidence** | **PARTIALLY VERIFIED from owner-supplied evidence.** Project `NETPrep`, branch `main`, environment `PRODUCTION`, and ref `rafoyxeodoawqbdhfdgb` are reported; ref matches local. Read-only transaction is reported, but session role is privileged `postgres`. Complete deployed migration history and schema remain NOT VERIFIED. |
| **3 — Complete question-write inventory** | **PARTIALLY VERIFIED locally; NOT VERIFIED deployed.** Repository paths are documented in the blocker plan. External/deployed writers, grants, triggers, and operator paths remain unknown. |
| **4 — PYQ bulk compatibility** | **PARTIALLY VERIFIED locally; NOT VERIFIED deployed.** Local client behavior is documented in the blocker plan; deployed batch tables, uniqueness, RPC behavior, and concurrency guarantees are unknown. |
| **5 — Historical data protection** | **PARTIALLY VERIFIED locally; NOT VERIFIED deployed.** Local migrations show relationships to review; deployed FK actions, snapshots, counts, and historical data integrity were not inspected. |
| **6 — PostgreSQL integration testing** | **PARTIALLY VERIFIED locally; deployed compatibility NOT VERIFIED.** `supabase` CLI and `psql` were unavailable during local inspection; `supabase/config.toml` and `supabase/seed.sql` are absent. No database tests were run. The deployed PostgreSQL version is unknown. |

## 11. Limitations and recommended next steps

This report remains an incomplete deployed-schema audit. Certain session, project, role-attribute, privilege, and RLS-state observations are classified as owner-reported Production evidence; they were not independently queried by the assistant. The supplied transaction evidence is read-only but uses privileged `postgres`, not a dedicated least-privilege read-only role.

To resume safely, an authorized operator should provide an approved inspection path that:

1. retains independent confirmation that project reference `rafoyxeodoawqbdhfdgb` is the intended NETPrep production project and records the branch/environment shown;
2. exposes a dedicated read-only role with catalog and narrowly scoped aggregate access, without service-role credentials;
3. makes effective session identity and complete role-membership edges/flags verifiable before catalog inspection;
4. enforces read-only transactions and prohibits DDL, DML, business RPC execution, and migration execution;
5. provides complete, uncropped policy names and expressions; and
6. permits output redaction and aggregate-only handling of student-related data.

Still **NOT VERIFIED**: complete deployed migration history; full deployed schema; complete function/RPC security definitions; PYQ batch receipt/idempotency implementation; historical attempt snapshot protection; complete foreign-key/deletion behavior; complete effective privilege inventory across every relevant object; full role membership edges and flags; complete policy definitions for the inspected and remaining tables. Do not infer a pass from local migration text or partial screenshots. Do not attempt repairs as part of evidence collection.

## 12. Verification and worktree evidence

### Safety / modification confirmation

- Database connection: **not established**.
- Database queries: **none executed**.
- Database modifications: **none**.
- Migrations executed or modified: **none**.
- Application source modified: **none**.
- Supabase configuration modified: **none**.
- Credentials or secret values accessed/reported: **none**.

### Git status comparison

| Evidence | Before this revision | After this revision |
|---|---:|---:|
| Staged paths | 60 | 60 |
| Tracked unstaged paths | 0 | 0 |
| Untracked documents | 5 | 5 |
| Staged-diff SHA-256 | `A94242F4866E32CB2040C97DDAEB42D3742172F0161A324B3B6BCF89D2CFB059` | `A94242F4866E32CB2040C97DDAEB42D3742172F0161A324B3B6BCF89D2CFB059` |

The complete porcelain path set was unchanged by this revision; only the contents of this already-untracked report were edited. No existing staged or tracked unstaged work was changed.
