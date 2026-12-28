import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows } from '../lib/supabase/queryUtils';
import type { Database, Json } from '../lib/supabase/types';

export type PyqAttemptRow = Database['public']['Tables']['pyq_attempts']['Row'];
export type PyqBookmarkRow = Database['public']['Tables']['pyq_bookmarks']['Row'];

export const SAFE_PYQ_ATTEMPT_SUMMARY_COLS = 'id, question_id, is_correct, attempted_at';

export interface PyqAttemptSummaryRow {
  id: string;
  question_id: string;
  is_correct: boolean;
  attempted_at: string;
}

export interface PyqSubmissionResult {
  attempt_id: string;
  snapshot_id?: string;
  snapshot_status?: string;
  match_right_labels?: string[] | null;
  is_correct: boolean;
  marks_awarded: number;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

export async function submitPyqAttempt(params: {
  questionId: string;
  submittedAnswer: Json;
  timeSpentSeconds?: number;
  idempotencyKey?: string;
}): Promise<PyqSubmissionResult> {
  const client = requireSupabase();
  const idemKey =
    params.idempotencyKey ??
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

  const { data, error } = await client.rpc('submit_pyq_attempt', {
    p_question_id: params.questionId,
    p_submitted_answer: params.submittedAnswer,
    p_idempotency_key: idemKey,
    p_time_spent_seconds: params.timeSpentSeconds ?? 0,
  });
  if (error) throw new Error(error.message);
  return data as unknown as PyqSubmissionResult;
}

export async function fetchPyqSolution(
  questionId: string,
  attemptId?: string | null,
): Promise<Omit<PyqSubmissionResult, 'attempt_id' | 'is_correct' | 'marks_awarded'> | null> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_pyq_solution', {
    p_question_id: questionId,
    p_attempt_id: attemptId ?? null,
  });
  if (error) throw new Error(error.message);
  return data as unknown as Omit<
    PyqSubmissionResult,
    'attempt_id' | 'is_correct' | 'marks_awarded'
  > | null;
}

export async function listStudentPyqAttempts(userId: string): Promise<PyqAttemptRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pyq_attempts')
    .select('*')
    .eq('user_id', userId)
    .order('attempted_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listStudentPyqAttemptSummaries(
  userId: string,
  signal?: AbortSignal,
): Promise<PyqAttemptSummaryRow[]> {
  const client = requireSupabase();
  return fetchAllPaginatedRows<PyqAttemptSummaryRow>(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('pyq_attempts')
        .select(SAFE_PYQ_ATTEMPT_SUMMARY_COLS, { count: 'exact' })
        .eq('user_id', userId)
        .order('attempted_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as PyqAttemptSummaryRow[], count };
    },
    { signal },
  );
}

export async function listStudentPyqBookmarks(userId: string): Promise<PyqBookmarkRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pyq_bookmarks')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertPyqBookmark(params: {
  userId: string;
  questionId: string;
  isDifficultFlagged?: boolean;
  personalNote?: string | null;
}): Promise<PyqBookmarkRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pyq_bookmarks')
    .upsert(
      {
        user_id: params.userId,
        question_id: params.questionId,
        is_difficult_flagged: params.isDifficultFlagged ?? false,
        personal_note: params.personalNote ?? null,
      },
      { onConflict: 'user_id,question_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function removePyqBookmark(userId: string, questionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('pyq_bookmarks')
    .delete()
    .eq('user_id', userId)
    .eq('question_id', questionId);
  if (error) throw new Error(error.message);
}
