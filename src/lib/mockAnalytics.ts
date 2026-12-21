import type { MockTestModeDb, TestAttemptStatusDb } from './supabase/types';
import { formatPaperDisplayLabel } from './examPaper';
import type { ExamPaperCode } from './examPaper';

export const MIN_MOCK_ATTEMPTS_FOR_WEAK_TOPIC = 5;
export const MOCK_WEAK_TOPIC_ACCURACY_THRESHOLD_PCT = 60;

export interface MockSectionBreakdownItem {
  section_id: string | null;
  title: string;
  paper_number: number | null;
  total_questions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  marks_obtained: number;
  max_marks: number;
  time_spent_seconds: number;
}

export interface MockAttemptSummaryRow {
  attemptId: string;
  mockTestId: string;
  mockTitle: string;
  testMode: MockTestModeDb;
  attemptNumber: number;
  status: TestAttemptStatusDb;
  startedAt: string;
  submittedAt: string | null;
  totalScore: number;
  maxMarks: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPct: number;
  percentagePct: number | null;
  timeSpentSeconds: number;
  sectionBreakdown: MockSectionBreakdownItem[];
}

export interface MockAnswerMetricRow {
  attemptId: string;
  questionId: string;
  paperId: string;
  paperCode: ExamPaperCode | null;
  paperLabel: string;
  unitId: string | null;
  unitLabel: string | null;
  topicId: string | null;
  topicLabel: string | null;
  isAnswered: boolean;
  isCorrect: boolean;
  marksAwarded: number;
  responseTimeSeconds: number;
}

export interface MockAnalyticsSummary {
  completedAttemptsCount: number;
  averagePercentagePct: number | null;
  averageAccuracyPct: number;
  bestPercentagePct: number | null;
  scoreDeltaPct: number | null;
  averageTimePerQuestionSec: number;
  avgCorrectResponseTimeSec: number;
  avgIncorrectResponseTimeSec: number;
  scoreTrend: {
    label: string;
    mockTitle: string;
    percentagePct: number | null;
    accuracyPct: number;
    totalScore: number;
    maxMarks: number;
    submittedAt: string;
  }[];
  paperPerformance: {
    paperLabel: string;
    attempted: number;
    correct: number;
    accuracyPct: number;
  }[];
  topicBreakdown: {
    key: string;
    label: string;
    attempted: number;
    correct: number;
    accuracyPct: number;
    classification: 'insufficient_data' | 'weak' | 'moderate' | 'strong';
  }[];
  weakMockTopics: {
    key: string;
    label: string;
    attempted: number;
    correct: number;
    accuracyPct: number;
  }[];
}

/**
 * Pure Mock Examination Analytics Engine (Phase 6).
 * Strictly operates only on submitted/auto_submitted mock attempts, completely isolated from Phase 5 practice & Phase 4 PYQ analytics.
 */
export function computeMockAnalytics(params: {
  attempts: MockAttemptSummaryRow[];
  answers: MockAnswerMetricRow[];
}): MockAnalyticsSummary {
  const completedAttempts = params.attempts
    .filter(
      (a): a is MockAttemptSummaryRow & { submittedAt: string } =>
        (a.status === 'submitted' || a.status === 'auto_submitted') &&
        typeof a.submittedAt === 'string' &&
        Number.isFinite(Date.parse(a.submittedAt)),
    )
    .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));

  const completedIds = new Set(completedAttempts.map((a) => a.attemptId));
  const validAnswers = params.answers.filter((ans) => completedIds.has(ans.attemptId) && ans.isAnswered);

  const scoredAttempts = completedAttempts.filter(
    (attempt): attempt is typeof attempt & { percentagePct: number } =>
      attempt.percentagePct !== null,
  );
  const count = completedAttempts.length;
  const averagePercentagePct =
    scoredAttempts.length > 0
      ? Math.round(
          (scoredAttempts.reduce((s, a) => s + a.percentagePct, 0) / scoredAttempts.length) * 100,
        ) / 100
      : null;
  const averageAccuracyPct =
    count > 0
      ? Math.round(
          (completedAttempts.reduce((s, a) => s + a.accuracyPct, 0) / count) * 100,
        ) / 100
      : 0;
  const bestPercentagePct =
    scoredAttempts.length > 0
      ? Math.max(...scoredAttempts.map((a) => a.percentagePct))
      : null;

  let scoreDeltaPct: number | null = null;
  if (scoredAttempts.length >= 2) {
    const prev = scoredAttempts[scoredAttempts.length - 2].percentagePct;
    const latest = scoredAttempts[scoredAttempts.length - 1].percentagePct;
    scoreDeltaPct = Number((latest - prev).toFixed(2));
  }

  const scoreTrend = completedAttempts.map((a, idx) => ({
    label: `#${idx + 1}`,
    mockTitle: a.mockTitle,
    percentagePct: a.percentagePct,
    accuracyPct: a.accuracyPct,
    totalScore: a.totalScore,
    maxMarks: a.maxMarks,
    submittedAt: a.submittedAt,
  }));

  // Time management diagnostics
  const totalAttemptedQs = validAnswers.length;
  const averageTimePerQuestionSec =
    totalAttemptedQs > 0
      ? Math.round(
          validAnswers.reduce((s, a) => s + a.responseTimeSeconds, 0) / totalAttemptedQs,
        )
      : 0;
  const correctAns = validAnswers.filter((a) => a.isCorrect);
  const incorrectAns = validAnswers.filter((a) => !a.isCorrect);
  const avgCorrectResponseTimeSec =
    correctAns.length > 0
      ? Math.round(correctAns.reduce((s, a) => s + a.responseTimeSeconds, 0) / correctAns.length)
      : 0;
  const avgIncorrectResponseTimeSec =
    incorrectAns.length > 0
      ? Math.round(incorrectAns.reduce((s, a) => s + a.responseTimeSeconds, 0) / incorrectAns.length)
      : 0;

  // Paper breakdown
  const paperMap = new Map<string, { attempted: number; correct: number }>();
  for (const ans of validAnswers) {
    if (!ans.paperCode) continue;
    const paperLabel = formatPaperDisplayLabel(ans.paperCode);
    const cur = paperMap.get(paperLabel) ?? { attempted: 0, correct: 0 };
    cur.attempted += 1;
    if (ans.isCorrect) cur.correct += 1;
    paperMap.set(paperLabel, cur);
  }
  const paperPerformance = Array.from(paperMap.entries()).map(([paperLabel, v]) => ({
    paperLabel,
    attempted: v.attempted,
    correct: v.correct,
    accuracyPct: v.attempted > 0 ? Math.round((v.correct / v.attempted) * 100) : 0,
  }));

  // Topic breakdown & weak topic filtering
  const topicMap = new Map<string, { label: string; attempted: number; correct: number }>();
  for (const ans of validAnswers) {
    if (!ans.topicId) continue;
    const cur = topicMap.get(ans.topicId) ?? {
      label: ans.topicLabel ?? 'Topic',
      attempted: 0,
      correct: 0,
    };
    cur.attempted += 1;
    if (ans.isCorrect) cur.correct += 1;
    topicMap.set(ans.topicId, cur);
  }
  const topicBreakdown = Array.from(topicMap.entries()).map(([key, v]) => {
    const accuracyPct = v.attempted > 0 ? Math.round((v.correct / v.attempted) * 100) : 0;
    const classification: 'insufficient_data' | 'weak' | 'moderate' | 'strong' =
      v.attempted < MIN_MOCK_ATTEMPTS_FOR_WEAK_TOPIC
        ? 'insufficient_data'
        : accuracyPct < MOCK_WEAK_TOPIC_ACCURACY_THRESHOLD_PCT
          ? 'weak'
          : accuracyPct < 75
            ? 'moderate'
            : 'strong';
    return {
      key,
      label: v.label,
      attempted: v.attempted,
      correct: v.correct,
      accuracyPct,
      classification,
    };
  });

  const weakMockTopics = topicBreakdown
    .filter((t) => t.classification === 'weak')
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  return {
    completedAttemptsCount: count,
    averagePercentagePct,
    averageAccuracyPct,
    bestPercentagePct,
    scoreDeltaPct,
    averageTimePerQuestionSec,
    avgCorrectResponseTimeSec,
    avgIncorrectResponseTimeSec,
    scoreTrend,
    paperPerformance,
    topicBreakdown,
    weakMockTopics,
  };
}
