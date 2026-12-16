# NETPrep (UGCNETPrep) — Complete UGC NET & JRF 2027 Preparation Ecosystem

NETPrep is a full-stack, security-hardened UGC NET & Junior Research Fellowship (JRF) preparation and learning management ecosystem built to organize the complete preparation lifecycle:

> **LEARN → UNDERSTAND → PRACTICE → TEST → ANALYZE → REVISE → IMPROVE**

Repository: [github.com/adityaraj-projects/UGCNETPrep](https://github.com/adityaraj-projects/UGCNETPrep)

---

## Core Capabilities (Phases 1–6 Implemented Locally)

### 1. Dual Workspace Architecture & RBAC (Phases 1–2)
- **Public Portal**: Landing (`/`) and Official Examination Info preview (`/exam-info`) displaying strict verification badges (`Verified Official`, `Pending Official Notification`, `Under Review`, `Archived`) without fabricating unconfirmed NTA 2027 rules.
- **Student Preparation Panel (`/student/*`)**: Syllabus mastery tracker, official bulletin viewer, Study Material Library (private signed URLs + reading progress), YouTube Learning Center (official embeds), PYQ Repository, 7-format MCQ Practice Engine, and NTA-Style Mock Examination Simulator.
- **Admin Command Center (`/admin/*`)**: Examination cycles, official bulletins & sources, eligibility criteria, configurable Paper 1 & Paper 2 patterns, hierarchical syllabus management, materials/video/PYQ CRUD + bulk CSV/JSON import, centralized Question Bank, and NTA Mock Builder & Scheduler.
- **Role-Based Access Control**: Server-enforced PostgreSQL roles (`super_admin`, `admin`, `student`, extensible to `manager`, `content_editor`) via `auth.uid()` and RLS across all 50 tables.

### 2. Study Material, YouTube & PYQ Ecosystem (Phases 3–4)
- **Paper 1 + Configurable Paper 2**: Paper 2 subject is dynamically configurable per aspirant without losing prior progress.
- **Private Supabase Storage (`study-materials`)**: Non-public bucket (25 MB limit) accessed strictly via time-limited signed URLs for published resources, with persistent page-level reading progress.
- **PYQ Repository**: Supports CSV/JSON bulk import with preview, duplicate detection, and server-side grading (`submit_pyq_attempt`, `get_pyq_solution`).

### 3. Seven-Format MCQ Practice Engine & Question Bank (Phase 5)
- **7 Question Formats**: `single_correct`, `multiple_correct` (`all_or_nothing` & `partial_credit`), `match_following`, `assertion_reason`, `statement_based`, `sequence_ordering`, and `numerical` (configurable tolerance).
- **Hardened Practice Sessions**: Per-question queued autosave with `localStorage` offline fallback, reconnect flushing, server-authoritative timers, and strict column-level privilege lockdown (`0014`–`0015`) protecting answer keys and explanations before reveal conditions.

### 4. NTA-Style Mock Examination Simulator (Phase 6 — Conditionally Approved)
- **Computer-Based Test Workspace (`/student/mocks/:attemptId`)**: Interactive 5-state NTA palette (`Not Visited`, `Not Answered`, `Answered`, `Marked for Review`, `Answered & Marked`), section switcher, optional sequential section lock (`allow_section_switching = FALSE`), pre-submission section summary dialog, and deterministic per-attempt shuffling (`shuffle_questions`).
- **Server-Authoritative Engine**: `start_mock_attempt`, `save_mock_answer`, `submit_mock_attempt`, `get_mock_attempt_review`, and `clone_mock_test` (`SECURITY DEFINER` with `SET search_path = public` and explicit `REVOKE`/`GRANT`).
- **Strict Scheduled Cutoff**: `expires_at = LEAST(started_at + duration, available_until)` in UTC `TIMESTAMPTZ`.
- **Historical Immutability Triggers**: Database triggers lock mock questions, sections, duration, and marking schemes once any student attempt exists; Admins clone mocks to iterate while retaining historical archive readability for past examinees (`0018`).
- **Isolated Analytics**: Mock Examination history, score trends, and response-time diagnostics stay strictly separated from Phase 5 Topic Practice and Phase 4 PYQ metrics.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Framer Motion, React Router 7
- **UI & Charts**: Radix Dialog/Tabs/Slot primitives, Lucide Icons, Recharts
- **State & Validation**: TanStack Query, React Hook Form, Zod
- **Backend & Database**: Supabase (PostgreSQL, Auth, private Storage, RLS, PL/pgSQL RPCs, 18 sequential migrations `0001`–`0018`)
- **Quality & Testing**: Vitest 5, React Testing Library, JSDOM, Oxlint

---

## Project Structure

```text
NETPrep/
├── docs/                       # Architecture, security audits, setup & verification guides
├── src/
│   ├── components/             # UI primitives, NTA palette, mock analytics, question cards
│   ├── config/                 # Navigation and module metadata
│   ├── contexts/               # AuthContext (Supabase Auth + demo mode separation) & ThemeContext
│   ├── lib/                    # Pure evaluators, NTA palette state machine, mock analytics, Zod schemas
│   ├── pages/                  # Public, Auth, Student Panel, and Admin Command Center routes
│   └── services/               # Supabase & TanStack Query data access layer
└── supabase/
    ├── migrations/             # Sequential SQL schema, RLS, triggers & RPCs (0001–0018)
    └── tests/                  # Live RLS verification SQL harness
```

---

## Getting Started (Local Development)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (`.env` is gitignored — never commit secrets or `service_role` keys):
```bash
cp .env.example .env
```
Populate `.env` with your **Supabase Project Base URL** (without `/rest/v1/`) and **Publishable / Anon Key**:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

### 3. Apply Database Migrations (`0001`–`0018`)
Run all 18 migrations sequentially in your Supabase project (`npx supabase db push` or via the Supabase Dashboard SQL Editor). Full step-by-step instructions are in [docs/PHASE_6_SUPABASE_SETUP_GUIDE.md](docs/PHASE_6_SUPABASE_SETUP_GUIDE.md).

### 4. Run Locally
```bash
npm run dev      # Start Vite dev server at http://localhost:5173
npm run lint     # Run oxlint
npm run build    # TypeScript check + production bundle
npm test         # Run Vitest unit, service & RTL integration suites
```

---

## Current Verification & Roadmap Status

- **Local Unit, Mocked Service & RTL Verification (`Verified`)**: `70/70` tests passing across `15/15` files, `oxlint` `0` errors, `tsc -b && vite build` clean, and static SQL validation passing across migrations `0001`–`0018`.
- **PWA & Responsive UI Audit (`Verified in Headless Chromium`)**: Custom NETPrep `192x192`, `512x512`, `maskable 512x512`, and `180x180` Apple touch icons configured in `manifest.webmanifest`; Workbox SW (`dist/sw.js`) registers and serves offline shell cleanly while keeping `*.supabase.co` strictly `NetworkOnly`; `0` horizontal overflows across `180` headless Chromium renders (`320px`–`1920px` + mobile landscape) across Public, Auth, Student, and Admin routes ([PHASE_6_PWA_ACCEPTANCE_REPORT.md](docs/PHASE_6_PWA_ACCEPTANCE_REPORT.md), [PHASE_6_RESPONSIVE_UI_AUDIT.md](docs/PHASE_6_RESPONSIVE_UI_AUDIT.md)).
- **Live Supabase Integration (`Partially Verified`)**: Migrations `0001`–`0018` confirmed live on `rafoyxeodoawqbdhfdgb.supabase.co` (`200 OK` on seeded public tables; `401 permission denied` on `mock_tests`, `test_attempts`, `test_answers`, `question_answer_keys`, `questions.explanation`, `question_options.is_correct`, and `clone_mock_test` / `submit_mock_attempt` RPCs for `anon`). Authenticated Student A / Student B / Admin multi-JWT isolation and physical Android/iOS install testing remain pending ([PHASE_6_LIVE_INTEGRATION_STATUS.md](docs/PHASE_6_LIVE_INTEGRATION_STATUS.md)).
- **Phase 6 Gate Decision**: **Conditionally Approved** ([PHASE_6_FINAL_SECURITY_SIGNOFF.md](docs/PHASE_6_FINAL_SECURITY_SIGNOFF.md)) — complete authenticated multi-user verification ([PHASE_6_LIVE_TEST_EXECUTION.md](docs/PHASE_6_LIVE_TEST_EXECUTION.md)) before starting Phase 7.
