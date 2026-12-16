# NETPrep – Phase 6 Live Functional Test Report

**Audit Date:** 2026-12-16  
**Scope:** End-to-end functional workflows (Admin question/mock lifecycle, all 7 question formats, live timer/submission/archive flows, storage upload/download).

---

## 1. Live vs Offline Functional Verification Classification

| Workflow Area | Live Supabase Execution | Offline / Mocked / Playwright Evidence | Final Status |
|---|---|---|---|
| **Live Supabase Connectivity & Auth Settings** | Executed against `rafoyxeodoawqbdhfdgb.supabase.co` (`200 OK` on `/auth/v1/settings`, `exam_cycles`, `papers`, `exam_information`, `exam_patterns`, `eligibility_criteria`) | Confirmed `vite.config.ts` enforces SW `NetworkOnly` on `*.supabase.co` in headless Chromium | **Verified (Public & Reachability)** |
| **Admin Question Bank & Mock Lifecycle** *(Create, Publish, Schedule, Archive, Clone, Immutability)* | **Not Tested Live** (requires authenticated Admin JWT session) | Mocked service tests (`phase5Services.test.ts` 5/5, `phase6Services.test.ts` 5/5), Playwright UI route checks (`0` overflows across `/admin/question-bank` & `/admin/mocks`) | **Pending Live Admin JWT** |
| **Student 7-Format Mock Exam Flow** *(Persistence, Server Grading, Timer Expiry, Historical Scorecard)* | **Not Tested Live** (requires confirmed Student JWT + published Admin mock) | Pure TypeScript 7-format evaluator tests (`phase6.test.ts` 7/7), RTL simulator autosave/reload/auto-submit tests (`StudentMockSimulator.test.tsx` 3/3) | **Pending Live Student JWT** |
| **Private Storage Study Materials** *(Admin upload, Student signed URL, Unauthorized reject)* | `anon` storage list verified (`0` items); authenticated Admin upload & Student signed URL **Not Tested Live** | Mocked `phase4Services.test.ts` verified private bucket path & signed URL contract | **Pending Live JWTs** |
| **PWA Shell, Offline Drafts & Responsive UI** | Verified live offline/online shell, manifest, custom icons, and 180 Chromium viewport renders (`0` overflows) against `dist/` | Verified across `320px`–`1920px` + mobile landscape | **Verified in Chromium** *(Physical phone install Pending)* |

---

## 2. Reproducible Live Functional Execution Steps (When Logged In)

Once you confirm your Admin account (`hackeraddi2003@gmail.com`) and two test Student accounts (**Student A**, **Student B**) in Supabase Auth:

1. **Admin Workflow (`/admin/question-bank`, `/admin/mocks`, `/admin/content`)**:
   - Create & publish 7 questions (1 per format: `single_correct`, `multiple_correct` with `partial_credit`, `match_following`, `assertion_reason`, `statement_based`, `sequence_ordering`, `numerical`).
   - Upload 1 published PDF & 1 draft PDF in `/admin/content`.
   - Build a 2-section Mock Test (`allow_section_switching = true`, `negative_marking_enabled = true`), publish it, clone it via **Clone**, and create a 2-minute Scheduled Mock to verify `LEAST(started_at + duration, available_until)`.
2. **Student A Live Exam (`/student/mocks`, `/student/resources`)**:
   - Open `/student/resources`: verify published PDF opens via signed URL while draft PDF is invisible.
   - Launch the Published Mock, answer all 7 formats, mark one for review, reload browser (`F5`) -> confirm active question & server countdown restore.
   - Submit exam -> verify scorecard totals & sectional breakdown.
   - Admin archives the mock (`status = 'archived'`) -> Student A re-opens scorecard URL (`/student/mocks/:attemptId`) -> verify historical scorecard still loads cleanly (`0018`).
3. **Student B Cross-Isolation Check**:
   - Attempt opening Student A's `/student/mocks/<attemptId>` while signed in as Student B -> confirm access denied (`Mock Attempt Unavailable`).
