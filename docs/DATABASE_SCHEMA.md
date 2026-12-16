# NETPrep PostgreSQL Database Schema

All tables use `UUID` primary keys (`gen_random_uuid()`), UTC `TIMESTAMPTZ` timestamps (`created_at`, `updated_at`), and automatic `set_updated_at()` triggers. Migrations live in `supabase/migrations/`.

## Migration Inventory

| Migration | Scope |
|---|---|
| `0001_extensions_and_types.sql` | `pgcrypto`, `app_role`, `content_status`, `verification_status`, `topic_mastery_status`, `question_type`, `set_updated_at()` |
| `0002_users_and_rbac.sql` | `profiles`, `user_roles`, `user_preferences`, `has_role()`, `is_admin()`, `is_super_admin()`, `handle_new_user()`, `assign_user_role()` |
| `0003_examination_and_syllabus.sql` | `official_sources`, `exam_cycles`, `exam_subjects`, `exam_information`, `exam_notifications`, `eligibility_criteria`, `papers`, `syllabus_units`, `syllabus_topics`, `syllabus_subtopics` |
| `0004_content_and_assessments.sql` | `material_categories`, `study_materials`, `youtube_resources`, `question_banks`, `questions`, `question_options`, `previous_year_questions`, `mock_tests`, `mock_test_questions`, `test_attempts`, `test_answers` |
| `0005_student_progress_notifications_audit.sql` | `student_topic_progress`, `student_paper_progress`, `study_sessions`, `student_weak_topics`, `revision_schedules`, `study_targets`, `notifications`, `user_notifications`, `admin_activity_logs`, `content_approval_logs` |
| `0006_row_level_security.sql` | Enables RLS and defines policies across all 34 tables |
| `0007_seed_initial_framework.sql` | Non-fabricated 2027 NTA portal seed, Paper 1 & configurable Paper 2 template |

## Entity Groups & Relationships

### 1. User Management (`0002`)
- `profiles.id` → `auth.users.id` (`ON DELETE CASCADE`)
- `user_roles.user_id` → `profiles.id` (`ON DELETE CASCADE`), `UNIQUE(user_id, role)`
- `user_preferences.user_id` → `profiles.id` (`ON DELETE CASCADE`)

### 2. Examination Governance (`0003`)
- `exam_cycles.official_source_id` → `official_sources.id` (`ON DELETE SET NULL`)
- `exam_information.exam_cycle_id` → `exam_cycles.id` (`ON DELETE CASCADE`), `official_source_id` → `official_sources.id`
- `exam_notifications.exam_cycle_id` → `exam_cycles.id` (`ON DELETE CASCADE`)
- `eligibility_criteria.exam_cycle_id` → `exam_cycles.id` (`ON DELETE CASCADE`)
- `exam_subjects`: Paper 1 (`is_default_paper1`) and configurable Paper 2 subjects (`is_configurable`).

### 3. Hierarchical Syllabus (`0003`)
`exam_cycles` + `exam_subjects` → `papers` (`UNIQUE(exam_cycle_id, code)`) → `syllabus_units` (`UNIQUE(paper_id, unit_number)`) → `syllabus_topics` → `syllabus_subtopics`.

### 4. Content & Assessments (`0004`)
- `study_materials` and `youtube_resources` link to `papers` (`ON DELETE CASCADE`), `syllabus_units`, and `syllabus_topics`.
- `questions` links to `question_banks`, `papers`, `syllabus_units`, and `syllabus_topics`.
- `question_options.question_id` → `questions.id` (`UNIQUE(question_id, option_label)`).
- `previous_year_questions.question_id` → `questions.id` (`UNIQUE`, `ON DELETE CASCADE`) preserving `exam_year`, `shift_label`, and `question_paper_code`.
- `mock_tests` → `mock_test_questions` (`UNIQUE(mock_test_id, question_id)`).
- `test_attempts` (`user_id` → `profiles.id`, `mock_test_id` → `mock_tests.id`) → `test_answers` (`UNIQUE(attempt_id, question_id)`).

### 5. Student Progress, Notifications & Audit (`0005`)
- `student_topic_progress` (`UNIQUE(user_id, topic_id)`), `student_paper_progress` (`UNIQUE(user_id, paper_id)`), `study_sessions`, `student_weak_topics` (`UNIQUE(user_id, topic_id)`), `revision_schedules`, `study_targets`.
- `notifications` → `user_notifications` (`UNIQUE(user_id, notification_id)`).
- `admin_activity_logs` and `content_approval_logs` record editorial and governance actions.
