import type { MockTestModeDb, TestAttemptStatusDb } from './supabase/types';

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
  percentagePct: number;
  timeSpentSeconds: number;
  sectionBreakdown: MockSectionBreakdownItem[];
}

export interface MockAnswerMetricRow {
  attemptId: string;
  questionId: string;
  paperId: string;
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
  averagePercentagePct: number;
  averageAccuracyPct: number;
  bestPercentagePct: number;
  scoreDeltaPct: number | null;
  averageTimePerQuestionSec: number;
  avgCorrectResponseTimeSec: number;
  avgIncorrectResponseTimeSec: number;
  scoreTrend: {
    label: string;
    mockTitle: string;
    percentagePct: number;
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
    .filter((a) => a.status === 'submitted' || a.status === 'auto_submitted')
    .sort((a, b) =>
      (a.submittedAt ?? a.startedAt).localeCompare(b.submittedAt ?? b.startedAt),
    );

  const completedIds = new Set(completedAttempts.map((a) => a.attemptId));
  const validAnswers = params.answers.filter((ans) => completedIds.has(ans.attemptId) && ans.isAnswered);

  const count = completedAttempts.length;
  const averagePercentagePct =
    count > 0
      ? Math.round(
          (completedAttempts.reduce((s, a) => s + a.percentagePct, 0) / count) * 100,
        ) / 100
      : 0;
  const averageAccuracyPct =
    count > 0
      ? Math.round(
          (completedAttempts.reduce((s, a) => s + a.accuracyPct, 0) / count) * 100,
        ) / 100
      : 0;
  const bestPercentagePct =
    count > 0 ? Math.max(...completedAttempts.map((a) => a.percentagePct)) : 0;

  let scoreDeltaPct: number | null = null;
  if (completedAttempts.length >= 2) {
    const prev = completedAttempts[completedAttempts.length - 2].percentagePct;
    const latest = completedAttempts[completedAttempts.length - 1].percentagePct;
    scoreDeltaPct = Number((latest - prev).toFixed(2));
  }

  const scoreTrend = completedAttempts.map((a, idx) => ({
    label: `#${idx + 1}`,
    mockTitle: a.mockTitle,
    percentagePct: a.percentagePct,
    accuracyPct: a.accuracyPct,
    totalScore: a.totalScore,
    maxMarks: a.maxMarks,
    submittedAt: a.submittedAt ?? a.startedAt,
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
    const cur = paperMap.get(ans.paperLabel) ?? { attempted: 0, correct: 0 };
    cur.attempted += 1;
    if (ans.isCorrect) cur.correct += 1;
    paperMap.set(ans.paperLabel, cur);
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
