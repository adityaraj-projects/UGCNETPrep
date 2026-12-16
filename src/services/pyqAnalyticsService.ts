import type { PyqAttemptRow } from './pyqAttemptService';
import type { StudentPyqRecord } from './pyqService';

export interface PyqBucketPerformance {
  key: string;
  label: string;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracyPct: number;
}

export interface PyqAnalyticsSummary {
  totalAvailable: number;
  attemptedQuestions: number;
  unattemptedQuestions: number;
  totalSubmissions: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  byPaper: PyqBucketPerformance[];
  byUnit: PyqBucketPerformance[];
  byTopic: PyqBucketPerformance[];
  weakTopics: PyqBucketPerformance[];
}

/**
 * Computes dedicated PYQ practice performance metrics from pyq_attempts.
 * Strictly separated from full mock test scores (test_attempts).
 */
export function computePyqAnalytics(params: {
  pyqs: StudentPyqRecord[];
  attempts: PyqAttemptRow[];
  paperTitles?: Map<string, string>;
  unitTitles?: Map<string, string>;
  topicTitles?: Map<string, string>;
}): PyqAnalyticsSummary {
  const { pyqs, attempts, paperTitles, unitTitles, topicTitles } = params;

  // Latest attempt per question for question-level attempted/accuracy metrics
  const latestByQuestion = new Map<string, PyqAttemptRow>();
  for (const att of attempts) {
    const existing = latestByQuestion.get(att.question_id);
    if (!existing || att.attempted_at > existing.attempted_at) {
      latestByQuestion.set(att.question_id, att);
    }
  }

  const pyqMap = new Map(pyqs.map((p) => [p.question.id, p]));
  let correctCount = 0;
  let incorrectCount = 0;

  const paperBuckets = new Map<string, { label: string; correct: number; incorrect: number }>();
  const unitBuckets = new Map<string, { label: string; correct: number; incorrect: number }>();
  const topicBuckets = new Map<string, { label: string; correct: number; incorrect: number }>();

  const bump = (
    map: Map<string, { label: string; correct: number; incorrect: number }>,
    key: string,
    label: string,
    isCorrect: boolean,
  ) => {
    const curr = map.get(key) ?? { label, correct: 0, incorrect: 0 };
    if (isCorrect) curr.correct += 1;
    else curr.incorrect += 1;
    map.set(key, curr);
  };

  for (const [questionId, attempt] of latestByQuestion.entries()) {
    if (attempt.is_correct) correctCount += 1;
    else incorrectCount += 1;

    const record = pyqMap.get(questionId);
    if (!record) continue;

    const pId = record.question.paper_id;
    bump(paperBuckets, pId, paperTitles?.get(pId) ?? 'Paper', attempt.is_correct);

    if (record.question.unit_id) {
      const uId = record.question.unit_id;
      bump(unitBuckets, uId, unitTitles?.get(uId) ?? 'Unit', attempt.is_correct);
    }
    if (record.question.topic_id) {
      const tId = record.question.topic_id;
      bump(topicBuckets, tId, topicTitles?.get(tId) ?? 'Topic', attempt.is_correct);
    }
  }

  const toList = (
    map: Map<string, { label: string; correct: number; incorrect: number }>,
  ): PyqBucketPerformance[] =>
    Array.from(map.entries()).map(([key, val]) => {
      const attempted = val.correct + val.incorrect;
      return {
        key,
        label: val.label,
        attempted,
        correct: val.correct,
        incorrect: val.incorrect,
        accuracyPct: attempted > 0 ? Math.round((val.correct / attempted) * 100) : 0,
      };
    });

  const attemptedQuestions = latestByQuestion.size;
  const accuracyPct =
    attemptedQuestions > 0 ? Math.round((correctCount / attemptedQuestions) * 100) : 0;

  const byTopic = toList(topicBuckets);
  const weakTopics = byTopic
    .filter((t) => t.accuracyPct < 60 && t.attempted >= 1)
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  return {
    totalAvailable: pyqs.length,
    attemptedQuestions,
    unattemptedQuestions: Math.max(0, pyqs.length - attemptedQuestions),
    totalSubmissions: attempts.length,
    correctCount,
    incorrectCount,
    accuracyPct,
    byPaper: toList(paperBuckets),
    byUnit: toList(unitBuckets),
    byTopic,
    weakTopics,
  };
}
