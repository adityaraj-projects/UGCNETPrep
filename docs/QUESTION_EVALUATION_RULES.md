# NETPrep Question Evaluation Rules (Phase 5)

Evaluation rules are implemented identically on the PostgreSQL server inside `public.submit_practice_session` (`0013_phase5_rls_and_practice_rpcs.sql`) and deterministically in TypeScript (`evaluateQuestionResponse` inside [src/lib/questionEvaluation.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/questionEvaluation.ts)) for immediate reveal feedback and unit verification. **Final persisted scores are always computed exclusively on the server.**

## Format-Specific Evaluation Matrix

| Question Format | Payload Structure (`submitted_answer`) | Evaluation Rule |
| --- | --- | --- |
| `single_correct`, `assertion_reason`, `statement_based`, `comprehension`, `data_interpretation` | `{ "selected_labels": ["B"] }` | Case-insensitive trimmed equality against non-empty `correct_option_labels`. Exact match = `+marks`; mismatch = `-COALESCE(negative_marks, 0)`. |
| `multiple_correct` (`all_or_nothing`) | `{ "selected_labels": ["A", "C"] }` | Exact sorted trimmed set equality against non-empty `correct_option_labels`. Partial matches earn `0` (or `-negative_marks` if wrong option present / configured). |
| `multiple_correct` (`partial_credit`) | `{ "selected_labels": ["A"] }` | Requires non-empty `correct_option_labels`. Wrong option → `-negative_marks`. Correct subset `k` out of `n` → `ROUND(marks * k / n, 2)` (`marks` when `k = n`). |
| `match_following` | `{ "pairs": { "A": "ii", "B": "i", ... } }` | Non-empty case-insensitive trimmed key/value pair equality against `structured_answer.pairs`. |
| `sequence_ordering` | `{ "sequence": ["C", "A", "B", "D"] }` | Ordered trimmed uppercase array equality against `structured_answer.sequence`, falling back to non-empty `correct_option_labels` when `structured_answer.sequence` is unset. |
| `numerical` | `{ "value": 42.7 }` | Regex-validated finite numeric parsing (`<= 1e15`, safe exception guard rejecting `NaN`/`Infinity`) and decimal-safe tolerance comparison `ABS(submitted - expected) <= MAX(numerical_tolerance, structured_answer.tolerance)`. |

## Hardened Edge-Case Guarantees (`0014` & TS)
- Missing `question_answer_keys` rows or empty expected keys can never evaluate as `TRUE` (`ARRAY[] = ARRAY[]` bug eliminated).
- Invalid/malformed numeric strings never abort the `submit_practice_session` PostgreSQL transaction.
- TypeScript scales tolerance subtraction (`1e6`) to eliminate IEEE-754 boundary discrepancies against PostgreSQL `NUMERIC`.

## Negative Marking & Unattempted Policy
- Unattempted questions (`is_answered = false`) receive `0` marks (never penalized by `negative_marks`).
- Question-level `marks` and `negative_marks` avoid global hardcoded assumptions across NTA cycles.
