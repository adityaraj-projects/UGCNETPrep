import type { MockAnswerMetricRow, MockAttemptSummaryRow, MockSectionBreakdownItem } from '../lib/mockAnalytics';
import { requireSupabase } from '../lib/supabase/client';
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
  difficulty_level: QuestionDifficultyDb;
  marks: number;
  negative_marks: number;
  evaluation_mode: 'all_or_nothing' | 'partial_credit';
  numerical_tolerance: number;
  language: string;
  source_reference: string | null;
  section_id: string | null;
  section_label: string | null;
  sort_order: number;
  effective_marks: number;
  effective_negative_marks: number;
  options: SafeQuestionOption[];
}

export interface MockAttemptDetailBundle {
  attempt: TestAttemptRow;
  mockTest: MockTestRow;
  sections: MockTestSectionRow[];
  questions: MockQuestionItem[];
  answers: TestAnswerRow[];
}

export interface MockAttemptReviewItem {
  question_id: string;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

const SAFE_MOCK_QUESTION_COLS =
  'id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, difficulty_level, marks, negative_marks, evaluation_mode, numerical_tolerance, language, source_reference';

export async function startMockAttemptRpc(mockTestId: string): Promise<{
  attempt: TestAttemptRow;
  resumed: boolean;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('start_mock_attempt', {
    p_mock_test_id: mockTestId,
  });
  if (error) throw new Error(error.message);
  return data as unknown as { attempt: TestAttemptRow; resumed: boolean };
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

  const [mockRes, secRes, linkRes, ansRes] = await Promise.all([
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
    client.from('test_answers').select('*').eq('attempt_id', attemptId),
  ]);

  if (mockRes.error) throw new Error(mockRes.error.message);
  if (secRes.error) throw new Error(secRes.error.message);
  if (linkRes.error) throw new Error(linkRes.error.message);
  if (ansRes.error) throw new Error(ansRes.error.message);

  const mockTest = mockRes.data;
  const sections = secRes.data ?? [];
  const secMap = new Map(sections.map((s) => [s.id, s]));
  const links = linkRes.data ?? [];
  const qIds = links.map((l) => l.question_id);

  if (qIds.length === 0) {
    return { attempt, mockTest, sections, questions: [], answers: ansRes.data ?? [] };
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
        ...(q as Omit<MockQuestionItem, 'section_id' | 'section_label' | 'sort_order' | 'effective_marks' | 'effective_negative_marks' | 'options'>),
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
  isAnswered: boolean;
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
    p_is_answered: params.isAnswered,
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
      percentagePct: Number(a.percentage_pct ?? 0),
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
    .select('*')
    .in('attempt_id', attemptIds)
    .eq('is_answered', true)
    .not('is_correct', 'is', null);
  if (ansErr) throw new Error(ansErr.message);

  const list = answers ?? [];
  const qIds = Array.from(new Set(list.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [qRes, papersRes, unitsRes, topicsRes] = await Promise.all([
    client.from('questions').select('id, paper_id, unit_id, topic_id').in('id', qIds),
    client.from('papers').select('id, title'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);
  if (qRes.error) throw new Error(qRes.error.message);

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return list
    .map((ans) => {
      const q = qMap.get(ans.question_id);
      if (!q) return null;
      return {
        attemptId: ans.attempt_id,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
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
