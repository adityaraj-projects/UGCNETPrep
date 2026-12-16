# NETPrep Previous Year Question (PYQ) Repository

## 1. Supported Question Formats (`public.question_type`)
1. `single_correct`
2. `multiple_correct`
3. `match_following`
4. `assertion_reason`
5. `statement_based`
6. `sequence_ordering`
7. `numerical`

Flexible options live in `question_options` (allowing 2+ options or `match_pair_key`, or zero options for `numerical` questions), and multilingual secondary stems are stored in `questions.secondary_stem`.

## 2. CSV & JSON Bulk Import (`src/lib/pyqImport.ts`)
- Validates every row against `pyqBulkItemSchema` + format-specific option/answer rules.
- Detects duplicates against existing `(exam_year, stem)` pairs and within the same batch.
- Renders a full preview distinguishing **Valid**, **Duplicate**, and **Invalid** rows with exact error messages before Admin confirmation; invalid rows are never silently ignored.

## 3. PYQ Performance Analytics (`src/services/pyqAnalyticsService.ts`)
- Computes attempted, correct, incorrect, unattempted, paper/unit/topic accuracy, and weak PYQ topics (`< 60%`) exclusively from `pyq_attempts` — strictly separated from Mock Examination `test_attempts`.
