# NETPrep Student Progress System

## 1. Persistent Data Model
- **`student_topic_progress`** (`UNIQUE(user_id, topic_id)`): stores `status` (`not_started`, `in_progress`, `completed`, `needs_revision`, `mastered`), `personal_notes`, `completed_at`, `last_revised_at`, `confidence_level` (1–5), `is_weak_flagged`, and `completion_pct`.
- **`student_subtopic_progress`** (`UNIQUE(user_id, subtopic_id)`): stores subtopic-level `status`, `personal_notes`, `completed_at`, `last_revised_at`, `confidence_level`, and `is_weak_flagged`.
- Both tables enforce strict Row Level Security (`auth.uid() = user_id`), ensuring one student can never view or modify another student's progress.

## 2. Transparent Progress Formulas (`src/lib/progress.ts`)
- **Topic Credit**:
  - `completed` / `mastered` = `1.0`
  - `in_progress` / `needs_revision` = `0.5`
  - `not_started` = `0.0`
- **Paper Completion %**: `round((sum of topic credits / total topics in paper) * 100)`
- **Overall Syllabus Completion %**: `round((Paper 1 % * 1 + Paper 2 % * 2) / 3)` (reflecting the 1:2 Paper 1 to Paper 2 question structure when both papers are present).
- **Separation of Concerns**: Syllabus completion measures content coverage only and is always kept separate from Mock Examination Readiness %.
