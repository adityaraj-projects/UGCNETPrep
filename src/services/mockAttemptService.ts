import type { MockAnswerMetricRow, MockAttemptSummaryRow, MockSectionBreakdownItem } from '../lib/mockAnalytics';
import { createExamPaperCodeMap, formatPaperDisplayLabel } from '../lib/examPaper';
import { getAuthoritativeMockQuestionCount, parseValidMockPercentage } from '../lib/studentDashboard';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type { Database, Json, QuestionDifficultyDb, QuestionSourceTypeDb, QuestionTypeDb } from '../lib/supabase/types';
import type { MockTestRow, MockTestSectionRow } from './mockTestService';
import type { SafeQuestionOption } from './pyqService';

export type TestAttemptRow = Database['public']['Tables']['test_attempts']['Row'];
export type TestAnswerRow = Database['public']['Tables']['test_answers']['Row'];

export interface MockQuestionItem {
  id: string;
  paper_id: string;
  subject_id: string | null;
  unit_id: string | null;
  topic_id: string | null;
  subtopic_id: string | null;
  question_type: QuestionTypeDb;
  source_type: QuestionSourceTypeDb;
  stem: string;
  secondary_stem: string | null;
  passage_text: string | null;
  match_right_labels?: string[] | null;
  difficulty_level: QuestionDifficultyDb;
  marks: number;
  negative_marks: number;
  evaluation_mode: 'all_or_nothing' | 'partial_credit';
  numerical_tolerance?: number;
  language: string;
  source_reference: string | null;
  section_id: string | null;
  section_label: string | null;
  sort_order: number;
  effective_marks: number;
  effective_negative_marks: number;
  snapshot_status?: string;
  options: SafeQuestionOption[];
}

export interface MockAttemptDetailBundle {
  attempt: TestAttemptRow;
  mockTest: MockTestRow;
  sections: MockTestSectionRow[];
  questions: MockQuestionItem[];
  answers: MockAttemptDetailAnswerRow[];
}

export type MockAttemptDetailAnswerRow = Pick<
  TestAnswerRow,
  | 'question_id'
  | 'submitted_answer'
  | 'is_visited'
  | 'is_answered'
  | 'is_marked_for_review'
  | 'is_correct'
  | 'marks_awarded'
>;

export interface MockAttemptReviewItem {
  question_id: string;
  snapshot_status?: string;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

const SAFE_MOCK_QUESTION_COLS =
  'id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, match_right_labels, difficulty_level, marks, negative_marks, evaluation_mode, language, source_reference';
export const SAFE_TEST_ANSWER_DETAIL_COLS =
  'question_id, submitted_answer, is_visited, is_answered, is_marked_for_review, is_correct, marks_awarded';

function generateIdempotencyUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function startMockAttemptRpc(
  mockTestId: string,
  idempotencyKey?: string,
): Promise<{
  attempt: TestAttemptRow;
  started?: boolean;
  resumed: boolean;
  expired_attempt_auto_submitted?: boolean;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('start_mock_attempt', {
    p_mock_test_id: mockTestId,
    p_idempotency_key: idempotencyKey ?? generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
  return data as unknown as {
    attempt: TestAttemptRow;
    started?: boolean;
    resumed: boolean;
    expired_attempt_auto_submitted?: boolean;
  };
}

export function deterministicMockShuffle<T extends { id: string; section_id: string | null }>(
  items: T[],
  seed: string,
): T[] {
  const hashStr = (input: string): number => {
    let h = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  // Preserve section grouping order while deterministically shuffling items within each section
  const buckets = new Map<string, T[]>();
  const orderKeys: string[] = [];
  for (const item of items) {
    const key = item.section_id ?? '__none__';
    if (!buckets.has(key)) {
      buckets.set(key, []);
      orderKeys.push(key);
    }
    buckets.get(key)!.push(item);
  }

  const out: T[] = [];
  for (const key of orderKeys) {
    const group = buckets.get(key) ?? [];
    group.sort((a, b) => hashStr(`${seed}:${a.id}`) - hashStr(`${seed}:${b.id}`));
    out.push(...group);
  }
  return out;
}

export async function fetchMockAttemptDetail(attemptId: string): Promise<MockAttemptDetailBundle> {
  const client = requireSupabase();

  const { data: attempt, error: aErr } = await client
    .from('test_attempts')
    .select('*')
    .eq('id', attemptId)
    .single();
  if (aErr) throw new Error(aErr.message);

  const [mockRes, secRes, linkRes, ansRes, presRes] = await Promise.all([
    client.from('mock_tests').select('*').eq('id', attempt.mock_test_id).single(),
    client
      .from('mock_test_sections')
      .select('*')
      .eq('mock_test_id', attempt.mock_test_id)
      .order('sort_order', { ascending: true }),
    client
      .from('mock_test_questions')
      .select('*')
      .eq('mock_test_id', attempt.mock_test_id)
      .order('sort_order', { ascending: true }),
    client
      .from('test_answers')
      .select(SAFE_TEST_ANSWER_DETAIL_COLS)
      .eq('attempt_id', attemptId),
    client.rpc('get_mock_attempt_presentation', {
      p_attempt_id: attemptId,
    }),
  ]);

  if (mockRes.error) throw new Error(mockRes.error.message);
  if (secRes.error) throw new Error(secRes.error.message);
  if (linkRes.error) throw new Error(linkRes.error.message);
  if (ansRes.error) throw new Error(ansRes.error.message);
  if (presRes.error) throw new Error(presRes.error.message);

  const mockTest = mockRes.data;
  const sections = secRes.data ?? [];
  const secMap = new Map(sections.map((s) => [s.id, s]));
  const links = linkRes.data ?? [];
  const presRows = presRes.data ?? [];
  const qIds =
    presRows.length > 0
      ? presRows.map((p) => p.question_id)
      : links.map((l) => l.question_id);

  if (qIds.length === 0) {
    return { attempt, mockTest, sections, questions: [], answers: ansRes.data ?? [] };
  }

  if (presRows.length > 0 && presRows[0].stem !== null) {
    const metaRes = await client
      .from('questions')
      .select('id, paper_id, subject_id, unit_id, topic_id, subtopic_id, source_type, difficulty_level, language, source_reference')
      .in('id', qIds);
    const metaMap = new Map((metaRes.data ?? []).map((m) => [m.id, m]));

    const questions: MockQuestionItem[] = presRows
      .filter((row) => row.stem !== null && row.question_type !== null)
      .map((row) => {
        const m = metaMap.get(row.question_id);
        const sec = row.source_section_id ? secMap.get(row.source_section_id) : undefined;
        const rawOpts = Array.isArray(row.options_snapshot)
          ? (row.options_snapshot as unknown as Array<{
              id: string;
              option_label: string;
              option_text: string;
              sort_order: number;
            }>)
          : [];
        const effMarks = Number(row.marks ?? 2);
        const effNeg = Number(row.negative_marks ?? 0);
        return {
          id: row.question_id,
          paper_id: m?.paper_id ?? '',
          subject_id: m?.subject_id ?? null,
          unit_id: m?.unit_id ?? null,
          topic_id: m?.topic_id ?? null,
          subtopic_id: m?.subtopic_id ?? null,
          question_type: row.question_type!,
          source_type: m?.source_type ?? 'verified_practice',
          stem: row.stem!,
          secondary_stem: row.secondary_stem,
          passage_text: row.passage_text,
          match_right_labels: row.match_right_labels ?? null,
          difficulty_level: m?.difficulty_level ?? 'moderate',
          marks: effMarks,
          negative_marks: effNeg,
          evaluation_mode: row.evaluation_mode ?? 'all_or_nothing',
          language: m?.language ?? 'English',
          source_reference: m?.source_reference ?? null,
          section_id: row.source_section_id,
          section_label: sec?.title ?? null,
          sort_order: row.sort_order,
          effective_marks: effMarks,
          effective_negative_marks: effNeg,
          snapshot_status: row.snapshot_status,
          options: rawOpts.map((opt) => ({
            id: opt.id,
            question_id: row.question_id,
            option_label: opt.option_label,
            option_text: opt.option_text,
            match_pair_key: null,
            sort_order: opt.sort_order,
          })),
        };
      });

    const orderedQuestions = mockTest.shuffle_questions
      ? deterministicMockShuffle(questions, attempt.id)
      : questions;

    return {
      attempt,
      mockTest,
      sections,
      questions: orderedQuestions,
      answers: ansRes.data ?? [],
    };
  }

  const [qRes, optRes] = await Promise.all([
    client.from('questions').select(SAFE_MOCK_QUESTION_COLS).in('id', qIds),
    client
      .from('question_options')
      .select('id, question_id, option_label, option_text, sort_order')
      .in('question_id', qIds)
      .order('sort_order', { ascending: true }),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (optRes.error) throw new Error(optRes.error.message);

  const optMap = new Map<string, SafeQuestionOption[]>();
  for (const opt of optRes.data ?? []) {
    const arr = optMap.get(opt.question_id) ?? [];
    arr.push({ ...opt, match_pair_key: null });
    optMap.set(opt.question_id, arr);
  }

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));

  const questions: MockQuestionItem[] = links
    .map((link) => {
      const q = qMap.get(link.question_id);
      if (!q) return null;
      const sec = link.section_id ? secMap.get(link.section_id) : undefined;
      const effectiveMarks =
        link.marks_override ??
        sec?.positive_mark ??
        (mockTest.use_question_level_marking ? q.marks : mockTest.positive_mark);
      const effectiveNeg =
        link.negative_marks_override ??
        sec?.negative_mark ??
        (mockTest.use_question_level_marking
          ? q.negative_marks
          : mockTest.negative_marking_enabled
            ? mockTest.negative_mark
            : 0);

      return {
        ...(q as unknown as Omit<MockQuestionItem, 'section_id' | 'section_label' | 'sort_order' | 'effective_marks' | 'effective_negative_marks' | 'options'>),
        section_id: link.section_id,
        section_label: link.section_label ?? sec?.title ?? null,
        sort_order: link.sort_order,
        effective_marks: Number(effectiveMarks),
        effective_negative_marks: Number(effectiveNeg),
        options: optMap.get(q.id) ?? [],
      };
    })
    .filter((item): item is MockQuestionItem => Boolean(item));

  const orderedQuestions = mockTest.shuffle_questions
    ? deterministicMockShuffle(questions, attempt.id)
    : questions;

  return {
    attempt,
    mockTest,
    sections,
    questions: orderedQuestions,
    answers: ansRes.data ?? [],
  };
}

export async function saveMockAnswerRpc(params: {
  attemptId: string;
  questionId: string;
  submittedAnswer: Json;
  isVisited: boolean;
  isAnswered?: boolean;
  isMarkedForReview: boolean;
  responseTimeSeconds?: number;
  currentSectionId?: string | null;
  currentQuestionIndex?: number | null;
}): Promise<Json> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('save_mock_answer', {
    p_attempt_id: params.attemptId,
    p_question_id: params.questionId,
    p_submitted_answer: params.submittedAnswer,
    p_is_visited: params.isVisited,
    p_is_marked_for_review: params.isMarkedForReview,
    p_response_time_seconds: params.responseTimeSeconds ?? 0,
    p_current_section_id: params.currentSectionId ?? null,
    p_current_question_index: params.currentQuestionIndex ?? null,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitMockAttemptRpc(
  attemptId: string,
  autoSubmit = false,
  idempotencyKey?: string,
): Promise<{
  attempt_id: string;
  already_submitted: boolean;
  status: string;
  total_questions: number;
  attempted_count: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  total_score: number;
  max_marks: number;
  accuracy_pct: number;
  percentage_pct: number;
  time_spent_seconds: number;
  section_breakdown: MockSectionBreakdownItem[];
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_mock_attempt', {
    p_attempt_id: attemptId,
    p_auto_submit: autoSubmit,
    p_idempotency_key: idempotencyKey ?? generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
  return data as unknown as {
    attempt_id: string;
    already_submitted: boolean;
    status: string;
    total_questions: number;
    attempted_count: number;
    correct_count: number;
    incorrect_count: number;
    unattempted_count: number;
    total_score: number;
    max_marks: number;
    accuracy_pct: number;
    percentage_pct: number;
    time_spent_seconds: number;
    section_breakdown: MockSectionBreakdownItem[];
  };
}

export async function fetchMockAttemptReviewRpc(
  attemptId: string,
): Promise<MockAttemptReviewItem[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_mock_attempt_review', {
    p_attempt_id: attemptId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as MockAttemptReviewItem[];
}

export async function listStudentMockAttempts(
  userId: string,
): Promise<MockAttemptSummaryRow[]> {
  const client = requireSupabase();
  const { data: attempts, error: aErr } = await client
    .from('test_attempts')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(100);
  if (aErr) throw new Error(aErr.message);

  const list = attempts ?? [];
  const mockIds = Array.from(new Set(list.map((a) => a.mock_test_id)));
  const mockMap = new Map<string, Pick<MockTestRow, 'id' | 'title' | 'test_mode'>>();
  if (mockIds.length > 0) {
    const { data: mocks, error: mErr } = await client
      .from('mock_tests')
      .select('id, title, test_mode')
      .in('id', mockIds);
    if (mErr) throw new Error(mErr.message);
    for (const m of mocks ?? []) {
      mockMap.set(m.id, m);
    }
  }

  return list.map((a) => {
    const m = mockMap.get(a.mock_test_id);
    const snap = a.pattern_snapshot as Record<string, unknown> | null;
    return {
      attemptId: a.id,
      mockTestId: a.mock_test_id,
      mockTitle: m?.title ?? String(snap?.title ?? 'Mock Examination'),
      testMode: m?.test_mode ?? ((snap?.test_mode as MockAttemptSummaryRow['testMode']) ?? 'custom'),
      attemptNumber: a.attempt_number,
      status: a.status,
      startedAt: a.started_at,
      submittedAt: a.submitted_at,
      totalScore: Number(a.total_score ?? 0),
      maxMarks: Number(a.max_marks ?? 0),
      attemptedCount: a.attempted_count,
      correctCount: a.correct_count,
      incorrectCount: a.incorrect_count,
      unattemptedCount: a.unattempted_count,
      accuracyPct: Number(a.accuracy_pct ?? 0),
      percentagePct: parseValidMockPercentage(a.percentage_pct),
      timeSpentSeconds: a.time_spent_seconds,
      sectionBreakdown: Array.isArray(a.section_breakdown)
        ? (a.section_breakdown as unknown as MockSectionBreakdownItem[])
        : [],
    };
  });
}

export async function listStudentMockAnswersWithMeta(
  userId: string,
): Promise<MockAnswerMetricRow[]> {
  const client = requireSupabase();
  const { data: validAttempts, error: aErr } = await client
    .from('test_attempts')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['submitted', 'auto_submitted']);
  if (aErr) throw new Error(aErr.message);

  const attemptIds = (validAttempts ?? []).map((a) => a.id);
  if (attemptIds.length === 0) return [];

  const { data: answers, error: ansErr } = await client
    .from('test_answers')
    .select(SAFE_TEST_ANSWER_SUMMARY_COLS)
    .in('attempt_id', attemptIds)
    .eq('is_answered', true)
    .not('is_correct', 'is', null);
  if (ansErr) throw new Error(ansErr.message);

  const list = answers ?? [];
  const qIds = Array.from(new Set(list.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [qRes, papersRes, unitsRes, topicsRes] = await Promise.all([
    client.from('questions').select('id, paper_id, unit_id, topic_id').in('id', qIds),
    client.from('papers').select('id, paper_number'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);
  if (qRes.error) throw new Error(qRes.error.message);
  if (papersRes.error) throw new Error(papersRes.error.message);

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const paperCodeMap = createExamPaperCodeMap(papersRes.data ?? []);
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return list
    .map((ans): MockAnswerMetricRow | null => {
      const q = qMap.get(ans.question_id);
      if (!q) return null;
      return {
        attemptId: ans.attempt_id,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperCode: paperCodeMap.get(q.paper_id) ?? null,
        paperLabel: formatPaperDisplayLabel(paperCodeMap.get(q.paper_id)),
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        isAnswered: ans.is_answered,
        isCorrect: Boolean(ans.is_correct),
        marksAwarded: Number(ans.marks_awarded ?? 0),
        responseTimeSeconds: ans.response_time_seconds,
      } satisfies MockAnswerMetricRow;
    })
    .filter((row): row is MockAnswerMetricRow => Boolean(row));
}

export const SAFE_TEST_ATTEMPT_SUMMARY_COLS =
  'id, mock_test_id, status, attempt_number, started_at, submitted_at, total_score, max_marks, attempted_count, correct_count, incorrect_count, unattempted_count, accuracy_pct, percentage_pct, time_spent_seconds, pattern_snapshot, section_breakdown';
export const SAFE_TEST_ANSWER_SUMMARY_COLS =
  'attempt_id, question_id, is_answered, is_correct, marks_awarded, response_time_seconds';

const KNOWN_MOCK_MODES = new Set([
  'paper_1',
  'paper_2',
  'full_length',
  'unit_test',
  'topic_test',
  'pyq_mock',
  'custom',
]);

function normalizeMockStatus(raw: unknown): 'published' | 'draft' | 'archived' | 'unknown' {
  if (raw === 'published' || raw === 'draft' || raw === 'archived') {
    return raw;
  }
  return 'unknown';
}

export interface StudentMockAttemptDashboardSummary extends Omit<MockAttemptSummaryRow, 'testMode'> {
  testMode: MockAttemptSummaryRow['testMode'];
  resolvedTestMode: MockAttemptSummaryRow['testMode'] | 'unknown';
  mockStatus: 'published' | 'draft' | 'archived' | 'unknown';
  patternSnapshot: Record<string, unknown> | null;
  authoritativeQuestionCount: number | null;
  validatedPercentagePct: number | null;
}

export async function listStudentMockAttemptSummaries(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentMockAttemptDashboardSummary[]> {
  const client = requireSupabase();

  const attempts = await fetchAllPaginatedRows<
    Pick<
      TestAttemptRow,
      | 'id'
      | 'mock_test_id'
      | 'status'
      | 'attempt_number'
      | 'started_at'
      | 'submitted_at'
      | 'total_score'
      | 'max_marks'
      | 'attempted_count'
      | 'correct_count'
      | 'incorrect_count'
      | 'unattempted_count'
      | 'accuracy_pct'
      | 'percentage_pct'
      | 'time_spent_seconds'
      | 'pattern_snapshot'
      | 'section_breakdown'
    >
  >(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('test_attempts')
        .select(SAFE_TEST_ATTEMPT_SUMMARY_COLS, { count: 'exact' })
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as any[], count };
    },
    { signal },
  );

  if (attempts.length === 0) return [];

  // Scope mock_tests lookup strictly to the student's own attempted mock IDs (preserving archived history).
  const ownAttemptMockIds = Array.from(new Set(attempts.map((a) => a.mock_test_id)));
  const mocks = await runChunkedInQuery<
    Pick<MockTestRow, 'id' | 'title' | 'test_mode' | 'status'>
  >(
    ownAttemptMockIds,
    async (chunk, abortSignal) => {
      let query = client.from('mock_tests').select('id, title, test_mode, status').in('id', chunk);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<Pick<MockTestRow, 'id' | 'title' | 'test_mode' | 'status'>>;
    },
    { signal },
  );

  const mockMap = new Map(mocks.map((m) => [m.id, m]));

  return attempts.map((a) => {
    const m = mockMap.get(a.mock_test_id);
    const snap =
      a.pattern_snapshot && typeof a.pattern_snapshot === 'object'
        ? (a.pattern_snapshot as Record<string, unknown>)
        : null;
    const rawSnapshotTitle =
      typeof snap?.title === 'string' && snap.title.trim() ? snap.title.trim() : null;
    const rawMode = m?.test_mode ?? (typeof snap?.test_mode === 'string' ? snap.test_mode : null);
    const resolvedTestMode: MockAttemptSummaryRow['testMode'] | 'unknown' =
      rawMode && KNOWN_MOCK_MODES.has(rawMode)
        ? (rawMode as MockAttemptSummaryRow['testMode'])
        : 'unknown';

    const breakdown = Array.isArray(a.section_breakdown)
      ? (a.section_breakdown as unknown as MockSectionBreakdownItem[])
      : [];
    const authoritativeQuestionCount = getAuthoritativeMockQuestionCount({
      correctCount: a.correct_count,
      incorrectCount: a.incorrect_count,
      unattemptedCount: a.unattempted_count,
      sectionBreakdown: breakdown,
    });
    const validatedPercentagePct = parseValidMockPercentage(a.percentage_pct);
    const mockStatus = normalizeMockStatus(m?.status);

    return {
      attemptId: a.id,
      mockTestId: a.mock_test_id,
      mockTitle: m?.title ?? rawSnapshotTitle ?? 'Historical Mock Attempt',
      testMode: resolvedTestMode === 'unknown' ? 'custom' : resolvedTestMode,
      resolvedTestMode,
      mockStatus,
      patternSnapshot: snap,
      attemptNumber: a.attempt_number,
      status: a.status,
      startedAt: a.started_at,
      submittedAt: a.submitted_at,
      totalScore: Number(a.total_score ?? 0),
      maxMarks: Number(a.max_marks ?? 0),
      attemptedCount: a.attempted_count,
      correctCount: a.correct_count,
      incorrectCount: a.incorrect_count,
      unattemptedCount: a.unattempted_count,
      accuracyPct: Number(a.accuracy_pct ?? 0),
      percentagePct: validatedPercentagePct,
      timeSpentSeconds: a.time_spent_seconds,
      sectionBreakdown: breakdown,
      authoritativeQuestionCount,
      validatedPercentagePct,
    };
  });
}

export interface StudentMockAnswerDashboardMetric extends MockAnswerMetricRow {
  attemptStatus: string;
  testMode: string | null;
  timestampIso: string;
}

export async function listStudentMockAnswerMetrics(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentMockAnswerDashboardMetric[]> {
  const client = requireSupabase();

  const finalizedAttempts = await fetchAllPaginatedRows<{
    id: string;
    mock_test_id: string;
    status: string;
    submitted_at: string | null;
    pattern_snapshot: Record<string, unknown> | null;
  }>(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('test_attempts')
        .select('id, mock_test_id, status, submitted_at, pattern_snapshot', { count: 'exact' })
        .eq('user_id', userId)
        .in('status', ['submitted', 'auto_submitted'])
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return {
        rows: (data ?? []) as Array<{
          id: string;
          mock_test_id: string;
          status: string;
          submitted_at: string | null;
          pattern_snapshot: Record<string, unknown> | null;
        }>,
        count,
      };
    },
    { signal },
  );

  // Require valid finite submitted_at; NEVER substitute started_at (P70-IR-06)
  const timestampedAttempts = finalizedAttempts.filter(
    (att) => typeof att.submitted_at === 'string' && Number.isFinite(Date.parse(att.submitted_at)),
  );
  if (timestampedAttempts.length === 0) return [];

  const ownMockIds = Array.from(new Set(timestampedAttempts.map((a) => a.mock_test_id)));
  const mocks = await runChunkedInQuery<Pick<MockTestRow, 'id' | 'test_mode' | 'status'>>(
    ownMockIds,
    async (chunk, abortSignal) => {
      let query = client.from('mock_tests').select('id, test_mode, status').in('id', chunk);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<Pick<MockTestRow, 'id' | 'test_mode' | 'status'>>;
    },
    { signal },
  );
  const mockModeMap = new Map(mocks.map((m) => [m.id, m.test_mode]));

  const attemptMetaMap = new Map(timestampedAttempts.map((a) => [a.id, a]));
  const attemptIds = timestampedAttempts.map((a) => a.id);

  const answers = await runChunkedInQuery<
    Pick<
      TestAnswerRow,
      | 'attempt_id'
      | 'question_id'
      | 'is_answered'
      | 'is_correct'
      | 'marks_awarded'
      | 'response_time_seconds'
    >
  >(
    attemptIds,
    async (chunk, abortSignal) => {
      let query = client
        .from('test_answers')
        .select(SAFE_TEST_ANSWER_SUMMARY_COLS)
        .in('attempt_id', chunk)
        .eq('is_answered', true)
        .not('is_correct', 'is', null);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<
        Pick<
          TestAnswerRow,
          | 'attempt_id'
          | 'question_id'
          | 'is_answered'
          | 'is_correct'
          | 'marks_awarded'
          | 'response_time_seconds'
        >
      >;
    },
    { signal },
  );

  const qIds = Array.from(new Set(answers.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [questions, papersRes, unitsRes, topicsRes] = await Promise.all([
    runChunkedInQuery<{
      id: string;
      paper_id: string;
      unit_id: string | null;
      topic_id: string | null;
    }>(
      qIds,
      async (chunk, abortSignal) => {
        let query = client
          .from('questions')
          .select('id, paper_id, unit_id, topic_id')
          .in('id', chunk);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        return (data ?? []) as Array<{
          id: string;
          paper_id: string;
          unit_id: string | null;
          topic_id: string | null;
        }>;
      },
      { signal },
    ),
    client.from('papers').select('id, paper_number'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);

  if (papersRes.error) throw new Error(papersRes.error.message);
  if (unitsRes.error) throw new Error(unitsRes.error.message);
  if (topicsRes.error) throw new Error(topicsRes.error.message);

  const qMap = new Map(questions.map((q) => [q.id, q]));
  const paperCodeMap = createExamPaperCodeMap(papersRes.data ?? []);
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return answers
    .map((ans): StudentMockAnswerDashboardMetric | null => {
      const q = qMap.get(ans.question_id);
      const att = attemptMetaMap.get(ans.attempt_id);
      if (!q || !att || !att.submitted_at) return null;
      const snap = att.pattern_snapshot;
      const mode =
        mockModeMap.get(att.mock_test_id) ??
        (snap && typeof snap.test_mode === 'string' ? snap.test_mode : null);
      if (mode === 'pyq_mock') return null;

      return {
        attemptId: ans.attempt_id,
        attemptStatus: att.status,
        testMode: mode,
        timestampIso: att.submitted_at,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperCode: paperCodeMap.get(q.paper_id) ?? null,
        paperLabel: formatPaperDisplayLabel(paperCodeMap.get(q.paper_id)),
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        isAnswered: ans.is_answered,
        isCorrect: Boolean(ans.is_correct),
        marksAwarded: Number(ans.marks_awarded ?? 0),
        responseTimeSeconds: ans.response_time_seconds,
      } satisfies StudentMockAnswerDashboardMetric;
    })
    .filter((row): row is StudentMockAnswerDashboardMetric => Boolean(row));
}
