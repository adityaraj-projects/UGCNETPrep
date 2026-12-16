# NETPrep Examination Management System

## 1. Architecture
Examination governance is managed in PostgreSQL across `official_sources`, `exam_cycles`, `exam_information`, `exam_notifications`, `eligibility_criteria`, and `exam_patterns`, accessed via `src/services/examService.ts` and administered in `src/pages/admin/AdminExamManagementPage.tsx`.

## 2. Official Source Verification Policy
Every official record enforces:
- `source_organization` & `official_source_url` (validated `https://` URL)
- `publication_date` (nullable until official release)
- `last_verified_date`
- `verification_status`: `verified_official`, `pending_official_notification`, `under_review`, `archived`, or `educational_guidance`
- `content_status`: `draft`, `review`, `published`, `archived`

Unverified or pre-bulletin 2027 items are explicitly labeled **Pending Official Notification** and never fabricated as confirmed NTA dates or patterns.

## 3. Examination Patterns (`exam_patterns`)
- Supports cycle-specific (`exam_cycle_id`) and optional subject-specific (`subject_id`) rules for Paper 1, Paper 2, or Combined (`paper_number = 0`).
- Numeric fields (`duration_minutes`, `question_count`, `max_marks`, `positive_mark`) remain nullable when `verification_status = 'pending_official_notification'` so historical values are never hardcoded onto 2027.
