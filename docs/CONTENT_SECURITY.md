# NETPrep Content & Answer Key Security

## 1. Protected Answer Keys (`public.question_answer_keys`)
- Authoritative answer keys (`correct_option_labels`, `structured_answer`, `explanation`, `verified_answer_key`) are stored in `public.question_answer_keys`.
- RLS policy `question_answer_keys_admin_only` restricts direct table access strictly to `public.is_admin()`.
- Student question queries (`listStudentPyqs()`) never select `explanation`, `is_correct`, or `verified_answer_key`.

## 2. Server-Side Grading & Post-Submission Reveal
- `public.submit_pyq_attempt(p_question_id, p_submitted_answer, p_time_spent_seconds)` (`SECURITY DEFINER`) grades the submission inside PostgreSQL, inserts the row into `pyq_attempts` (`user_id = auth.uid()`), and returns the explanation & answer key only after submission.
- `public.get_pyq_solution(p_question_id)` (`SECURITY DEFINER`) verifies either `public.is_admin()` OR an existing `pyq_attempts` record for `auth.uid()` before returning the solution.

## 3. Storage Bucket Policies (`study-materials`)
- Private bucket (`public = false`, 25 MB limit).
- Admin full CRUD via `public.is_admin()`.
- Authenticated student `SELECT` allowed only when the linked `study_materials` row is `status = 'published'` and `visibility IN ('public', 'authenticated')`.
