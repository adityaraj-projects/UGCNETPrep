import type { QuestionDifficultyDb, QuestionTypeDb } from './supabase/types';
import type { ExamPaperCode } from './examPaper';

export const MIN_ATTEMPTS_FOR_WEAK_TOPIC = 5;
export const WEAK_TOPIC_ACCURACY_THRESHOLD_PCT = 60;

export interface PracticeAnswerMetricRow {
  questionId: string;
  paperId: string;
  paperCode: ExamPaperCode | null;
  paperLabel: string;
  unitId: string | null;
  unitLabel: string | null;
  topicId: string | null;
  topicLabel: string | null;
  difficulty: QuestionDifficultyDb;
  questionType: QuestionTypeDb;
  isCorrect: boolean;
  marksAwarded: number;
  maxMarks: number;
  answeredAt: string;
}

export interface MetricBucket {
  key: string;
  label: string;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracyPct: number;
  classification: 'insufficient_data' | 'weak' | 'moderate' | 'strong';
}

export interface PracticeRecommendation {
  id: string;
  category:
    | 'low_accuracy'
    | 'not_practiced_recently'
    | 'repeated_mistakes'
    | 'paper_imbalance'
    | 'difficulty_progression';
  title: string;
  reason: string;
  ruleLabel: string;
  targetTopicId?: string;
}

export interface PracticeAnalyticsSummary {
  totalSessions: number;
  totalAttempted: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  marksObtained: number;
  maxMarks: number;
  repeatedMistakeQuestionIds: string[];
  dailyActivity: { date: string; attempted: number; accuracyPct: number }[];
  byPaper: MetricBucket[];
  byUnit: MetricBucket[];
  byTopic: MetricBucket[];
  byDifficulty: MetricBucket[];
  byFormat: MetricBucket[];
  weakTopics: MetricBucket[];
  insufficientDataTopics: MetricBucket[];
  improvementDeltaPct: number | null;
  recommendations: PracticeRecommendation[];
}

function classifyBucket(attempted: number, accuracyPct: number): MetricBucket['classification'] {
  if (attempted < MIN_ATTEMPTS_FOR_WEAK_TOPIC) return 'insufficient_data';
  if (accuracyPct < WEAK_TOPIC_ACCURACY_THRESHOLD_PCT) return 'weak';
  if (accuracyPct < 75) return 'moderate';
  return 'strong';
}

function buildBuckets(
  rows: PracticeAnswerMetricRow[],
  getKey: (r: PracticeAnswerMetricRow) => { key: string; label: string } | null,
): MetricBucket[] {
  const map = new Map<string, { label: string; correct: number; incorrect: number }>();
  for (const row of rows) {
    const info = getKey(row);
    if (!info) continue;
    const curr = map.get(info.key) ?? { label: info.label, correct: 0, incorrect: 0 };
    if (row.isCorrect) curr.correct += 1;
    else curr.incorrect += 1;
    map.set(info.key, curr);
  }

  return Array.from(map.entries()).map(([key, v]) => {
    const attempted = v.correct + v.incorrect;
    const accuracyPct = attempted > 0 ? Math.round((v.correct / attempted) * 100) : 0;
    return {
      key,
      label: v.label,
      attempted,
      correct: v.correct,
      incorrect: v.incorrect,
      accuracyPct,
      classification: classifyBucket(attempted, accuracyPct),
    };
  });
}

/**
 * Computes transparent practice analytics & rule-based recommendations purely from real student attempts.
 * Weak-topic formula: requires >= 5 attempted questions in a topic AND accuracy < 60%; fewer than 5 attempts
 * is classified as 'insufficient_data' rather than poor performance.
 */
export function computePracticeAnalytics(params: {
  totalSessions: number;
  answers: PracticeAnswerMetricRow[];
  allPublishedTopics?: { id: string; title: string }[];
  referenceDateIso?: string;
}): PracticeAnalyticsSummary {
  const { totalSessions, answers, allPublishedTopics = [], referenceDateIso } = params;
  const nowMs = referenceDateIso ? new Date(referenceDateIso).getTime() : Date.now();

  const totalAttempted = answers.length;
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const incorrectCount = totalAttempted - correctCount;
  const accuracyPct = totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0;
  const marksObtained = Number(answers.reduce((s, a) => s + a.marksAwarded, 0).toFixed(2));
  const maxMarks = Number(answers.reduce((s, a) => s + a.maxMarks, 0).toFixed(2));

  // Repeated mistakes: questions answered incorrectly >= 2 times
  const wrongCounts = new Map<string, number>();
  for (const ans of answers) {
    if (!ans.isCorrect) {
      wrongCounts.set(ans.questionId, (wrongCounts.get(ans.questionId) ?? 0) + 1);
    }
  }
  const repeatedMistakeQuestionIds = Array.from(wrongCounts.entries())
    .filter(([, count]) => count >= 2)
    .map(([qId]) => qId);

  // Daily activity
  const dailyMap = new Map<string, { total: number; correct: number }>();
  for (const ans of answers) {
    const dateKey = ans.answeredAt.slice(0, 10);
    const curr = dailyMap.get(dateKey) ?? { total: 0, correct: 0 };
    curr.total += 1;
    if (ans.isCorrect) curr.correct += 1;
    dailyMap.set(dateKey, curr);
  }
  const dailyActivity = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({
      date,
      attempted: val.total,
      accuracyPct: val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0,
    }));

  // Improvement delta comparing second half vs first half when >= 10 attempts exist
  let improvementDeltaPct: number | null = null;
  if (answers.length >= 10) {
    const sorted = [...answers].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
    const mid = Math.floor(sorted.length / 2);
    const firstHalf = sorted.slice(0, mid);
    const secondHalf = sorted.slice(mid);
    const firstAcc = Math.round((firstHalf.filter((a) => a.isCorrect).length / firstHalf.length) * 100);
    const secondAcc = Math.round((secondHalf.filter((a) => a.isCorrect).length / secondHalf.length) * 100);
    improvementDeltaPct = secondAcc - firstAcc;
  }

  const byPaper = buildBuckets(answers, (r) =>
    r.paperCode ? { key: r.paperCode, label: r.paperLabel } : null,
  );
  const byUnit = buildBuckets(answers, (r) =>
    r.unitId ? { key: r.unitId, label: r.unitLabel ?? 'Unit' } : null,
  );
  const byTopic = buildBuckets(answers, (r) =>
    r.topicId ? { key: r.topicId, label: r.topicLabel ?? 'Topic' } : null,
  );
  const byDifficulty = buildBuckets(answers, (r) => ({
    key: r.difficulty,
    label: r.difficulty.replace('_', ' '),
  }));
  const byFormat = buildBuckets(answers, (r) => ({
    key: r.questionType,
    label: r.questionType.replace('_', ' '),
  }));

  const weakTopics = byTopic
    .filter((t) => t.classification === 'weak')
    .sort((a, b) => a.accuracyPct - b.accuracyPct);
  const insufficientDataTopics = byTopic.filter((t) => t.classification === 'insufficient_data');

  // Rule-based recommendations (transparent, deterministic, non-AI)
  const recommendations: PracticeRecommendation[] = [];

  for (const weak of weakTopics.slice(0, 3)) {
    recommendations.push({
      id: `rec-weak-${weak.key}`,
      category: 'low_accuracy',
      title: `Strengthen ${weak.label}`,
      reason: `Accuracy is ${weak.accuracyPct}% across ${weak.attempted} attempted questions (below ${WEAK_TOPIC_ACCURACY_THRESHOLD_PCT}% threshold with >= ${MIN_ATTEMPTS_FOR_WEAK_TOPIC} attempts).`,
      ruleLabel: 'Rule: Low Accuracy Threshold',
      targetTopicId: weak.key,
    });
  }

  if (repeatedMistakeQuestionIds.length > 0) {
    recommendations.push({
      id: 'rec-repeated-mistakes',
      category: 'repeated_mistakes',
      title: `Re-practice ${repeatedMistakeQuestionIds.length} Repeatedly Missed Question(s)`,
      reason: `You answered ${repeatedMistakeQuestionIds.length} question(s) incorrectly 2 or more times.`,
      ruleLabel: 'Rule: Repeated Mistake Queue',
    });
  }

  // Topics not practiced recently (>= 7 days or never practiced)
  const lastTopicPractice = new Map<string, number>();
  for (const ans of answers) {
    if (!ans.topicId) continue;
    const ts = new Date(ans.answeredAt).getTime();
    const prev = lastTopicPractice.get(ans.topicId) ?? 0;
    if (ts > prev) lastTopicPractice.set(ans.topicId, ts);
  }
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  for (const topic of allPublishedTopics) {
    const lastMs = lastTopicPractice.get(topic.id);
    if (lastMs !== undefined && nowMs - lastMs >= sevenDaysMs) {
      recommendations.push({
        id: `rec-stale-${topic.id}`,
        category: 'not_practiced_recently',
        title: `Revisit ${topic.title}`,
        reason: 'Last practiced 7 or more days ago.',
        ruleLabel: 'Rule: Recency Decay (>= 7 days)',
        targetTopicId: topic.id,
      });
      if (recommendations.length >= 6) break;
    }
  }

  if (byPaper.length >= 2) {
    const sortedPapers = [...byPaper].sort((a, b) => b.attempted - a.attempted);
    if (sortedPapers[0].attempted >= sortedPapers[1].attempted * 2 + 5) {
      recommendations.push({
        id: 'rec-paper-imbalance',
        category: 'paper_imbalance',
        title: `Balance Practice Toward ${sortedPapers[1].label}`,
        reason: `${sortedPapers[0].label} has ${sortedPapers[0].attempted} attempts vs. ${sortedPapers[1].attempted} in ${sortedPapers[1].label}.`,
        ruleLabel: 'Rule: Paper Balance Check',
      });
    }
  }

  return {
    totalSessions,
    totalAttempted,
    correctCount,
    incorrectCount,
    accuracyPct,
    marksObtained,
    maxMarks,
    repeatedMistakeQuestionIds,
    dailyActivity,
    byPaper,
    byUnit,
    byTopic,
    byDifficulty,
    byFormat,
    weakTopics,
    insufficientDataTopics,
    improvementDeltaPct,
    recommendations,
  };
}
