# NETPrep Question Bank Architecture (Phase 5)

## 1. Centralized Question Repository Design

NETPrep unifies Previous Year Questions (Phase 4) and General Practice MCQs (Phase 5) inside a normalized PostgreSQL question repository (`public.questions`, `public.question_options`, `public.question_answer_keys`, `public.question_banks`), while cleanly separating PYQ metadata (`public.previous_year_questions`) and future Mock Tests (`public.mock_tests` — deferred to Phase 6).

### Question Source Classification (`source_type`)
Every question carries an immutable-by-default classification enforced via `CHECK` constraints in migration `0012_phase5_question_bank_practice_engine.sql`:
- `official_pyq`: Authenticated UGC NET / NTA Previous Year Questions linked to `previous_year_questions`. Practice or duplicated variants **never** receive this label automatically.
- `verified_practice`: Editorial practice items reviewed and approved against official syllabus coverage.
- `admin_created`: Questions authored by Super Admin / Admin inside the Command Center.
- `curated_learning`: Concept-building drills mapped to specific syllabus units/topics/subtopics.
- `ai_generated_draft`: Reserved for Phase 9 AI workflows; stored strictly as `draft` until human Admin verification.

### Supported Question Metadata & Syllabus Mapping
Each record maps into the existing curriculum hierarchy (`exam_cycles` → `exam_subjects` → `papers` → `syllabus_units` → `syllabus_topics` → `syllabus_subtopics`) and captures:
- `question_type`: `single_correct`, `multiple_correct`, `match_following`, `assertion_reason`, `statement_based`, `comprehension`, `data_interpretation`, `sequence_ordering`, `numerical`
- `difficulty_level`: `easy`, `moderate`, `difficult`, `advanced_jrf` (plus legacy `'hard'` compatibility)
- `evaluation_mode`: `all_or_nothing` | `partial_credit`
- `numerical_tolerance`: Numeric tolerance margin for numerical items
- `stem` and optional bilingual `secondary_stem`
- `passage_text` for Comprehension / Data Interpretation groups
- `marks`, `negative_marks`, `language`, `source_reference`, `verification_status`, `status` (`draft` | `review` | `published` | `archived`), `duplicated_from_id`

## 2. Admin Management & Bulk Import Audit

Implemented in [src/pages/admin/AdminQuestionBankPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/admin/AdminQuestionBankPage.tsx) and [src/services/questionBankService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/questionBankService.ts):
- Full CRUD for `question_banks` and `questions` + `question_options` + `question_answer_keys`.
- One-click **Duplicate Question** (`duplicateBankQuestion`) creating a `draft` clone linked via `duplicated_from_id` and converting `official_pyq` clones to `curated_learning`.
- **CSV & JSON Bulk Import** with mandatory preview, duplicate stem detection, invalid-record rejection, per-row correction/filtering, and persisted audit logs in `question_import_jobs` and `question_import_errors`.
- Admin coverage analytics (`computeAdminQuestionBankAnalytics`) computing totals, draft/published/verified distributions, difficulty spread, format spread, and syllabus topic coverage across published topics.
