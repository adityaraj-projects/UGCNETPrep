import type { DailyTargetItem, PaperProgressMetrics, ProgressWeights } from '../types/domain';

export const DEFAULT_PROGRESS_WEIGHTS: ProgressWeights = {
  conceptReading: 0.2,
  videoLectures: 0.15,
  practiceMcqs: 0.25,
  pyqDrills: 0.25,
  revisionCycles: 0.15,
};

export interface TopicActivityInput {
  conceptReadRatio: number; // 0 to 1
  videoWatchedRatio: number; // 0 to 1
  practiceAccuracyRatio: number; // 0 to 1
  pyqSolvedRatio: number; // 0 to 1
  revisionCompletedRatio: number; // 0 to 1
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Computes transparent topic completion percentage using explicit weights.
 * This prevents arbitrary percentage estimates and separates syllabus completion
 * from mock-test examination readiness.
 */
export function calculateWeightedTopicProgress(
  activity: TopicActivityInput,
  weights: ProgressWeights = DEFAULT_PROGRESS_WEIGHTS,
): number {
  const totalWeight =
    weights.conceptReading +
    weights.videoLectures +
    weights.practiceMcqs +
    weights.pyqDrills +
    weights.revisionCycles;

  if (totalWeight <= 0) return 0;

  const weightedSum =
    clampUnit(activity.conceptReadRatio) * weights.conceptReading +
    clampUnit(activity.videoWatchedRatio) * weights.videoLectures +
    clampUnit(activity.practiceAccuracyRatio) * weights.practiceMcqs +
    clampUnit(activity.pyqSolvedRatio) * weights.pyqDrills +
    clampUnit(activity.revisionCompletedRatio) * weights.revisionCycles;

  return Math.round((weightedSum / totalWeight) * 100);
}

/**
 * Computes overall UGC NET preparation progress weighted by official 1:2 Paper 1 to Paper 2 ratio
 * (50 questions in Paper 1, 100 questions in Paper 2).
 */
export function calculateOverallPreparationSummary(
  paper1: PaperProgressMetrics,
  paper2: PaperProgressMetrics,
) {
  const overallSyllabusPct = Math.round(
    (paper1.syllabusCompletionPct * 1 + paper2.syllabusCompletionPct * 2) / 3,
  );
  const overallReadinessPct = Math.round(
    (paper1.examReadinessPct * 1 + paper2.examReadinessPct * 2) / 3,
  );
  const totalPyqsSolved = paper1.pyqsSolved + paper2.pyqsSolved;
  const totalPyqs = paper1.pyqsTotal + paper2.pyqsTotal;

  return {
    overallSyllabusPct,
    overallReadinessPct,
    totalPyqsSolved,
    totalPyqs,
    formulaLabel: 'Weighted 1:2 (Paper 1 : Paper 2)',
  };
}

export function calculateDailyTargetSummary(targets: DailyTargetItem[]) {
  if (targets.length === 0) {
    return {
      completedCount: 0,
      totalCount: 0,
      completedMinutes: 0,
      estimatedMinutes: 0,
      completionPct: 0,
    };
  }

  const completedCount = targets.filter((t) => t.completed).length;
  const completedMinutes = targets.reduce(
    (acc, item) => acc + (item.completed ? item.estimatedMinutes : item.completedMinutes),
    0,
  );
  const estimatedMinutes = targets.reduce((acc, item) => acc + item.estimatedMinutes, 0);
  const completionPct =
    estimatedMinutes > 0
      ? Math.min(100, Math.round((completedMinutes / estimatedMinutes) * 100))
      : Math.round((completedCount / targets.length) * 100);

  return {
    completedCount,
    totalCount: targets.length,
    completedMinutes,
    estimatedMinutes,
    completionPct,
  };
}

export interface TopicProgressSnapshot {
  topicId: string;
  unitId: string;
  paperNumber: 1 | 2 | null;
  title: string;
  status: 'not_started' | 'in_progress' | 'completed' | 'needs_revision' | 'mastered';
  isWeakFlagged: boolean;
  completedAt: string | null;
  lastRevisedAt: string | null;
}

export interface SyllabusAnalyticsSummary {
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  pendingTopics: number;
  needsRevisionTopics: number;
  weakTopicsCount: number;
  paper1CompletionPct: number;
  paper2CompletionPct: number;
  overallSyllabusPct: number;
  recentlyCompleted: TopicProgressSnapshot[];
  formulaDescription: string;
}

/**
 * Deterministic syllabus completion analytics.
 * Each topic contributes 1.0 when completed/mastered, 0.5 when in_progress or needs_revision, 0 when not_started.
 * Overall syllabus completion weights Paper 1 and Paper 2 in the 1:2 ratio, strictly separated from mock exam readiness.
 */
export function calculateSyllabusAnalytics(
  topics: TopicProgressSnapshot[],
): SyllabusAnalyticsSummary {
  const computePaperPct = (paperTopics: TopicProgressSnapshot[]) => {
    if (paperTopics.length === 0) return 0;
    const score = paperTopics.reduce((sum, topic) => {
      if (topic.status === 'completed' || topic.status === 'mastered') return sum + 1;
      if (topic.status === 'in_progress' || topic.status === 'needs_revision') return sum + 0.5;
      return sum;
    }, 0);
    return Math.round((score / paperTopics.length) * 100);
  };

  const paper1Topics = topics.filter((t) => t.paperNumber === 1);
  const paper2Topics = topics.filter((t) => t.paperNumber === 2);

  const paper1CompletionPct = computePaperPct(paper1Topics);
  const paper2CompletionPct = computePaperPct(paper2Topics);
  const hasUnresolvedPaper = topics.some((topic) => topic.paperNumber !== 1 && topic.paperNumber !== 2);
  const usesPaperWeighting =
    !hasUnresolvedPaper && paper1Topics.length > 0 && paper2Topics.length > 0;

  const overallSyllabusPct =
    usesPaperWeighting
      ? Math.round((paper1CompletionPct * 1 + paper2CompletionPct * 2) / 3)
      : topics.length > 0
        ? computePaperPct(topics)
        : 0;

  const completedTopics = topics.filter(
    (t) => t.status === 'completed' || t.status === 'mastered',
  ).length;
  const inProgressTopics = topics.filter((t) => t.status === 'in_progress').length;
  const needsRevisionTopics = topics.filter((t) => t.status === 'needs_revision').length;
  const pendingTopics = topics.filter((t) => t.status === 'not_started').length;
  const weakTopicsCount = topics.filter((t) => t.isWeakFlagged).length;

  const recentlyCompleted = topics
    .filter((t) => (t.status === 'completed' || t.status === 'mastered') && t.completedAt)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    .slice(0, 5);

  return {
    totalTopics: topics.length,
    completedTopics,
    inProgressTopics,
    pendingTopics,
    needsRevisionTopics,
    weakTopicsCount,
    paper1CompletionPct,
    paper2CompletionPct,
    overallSyllabusPct,
    recentlyCompleted,
    formulaDescription: usesPaperWeighting
      ? 'Topic credit (Completed/Mastered = 1.0, In Progress/Needs Revision = 0.5, Not Started = 0); Overall = (Paper 1 + 2 × Paper 2) / 3.'
      : hasUnresolvedPaper
        ? 'Paper-specific totals include only explicitly mapped topics; unresolved topics remain in the equal-weight overall syllabus average.'
        : 'Overall syllabus completion is the equal-weight average of available topics; 1:2 weighting requires both mapped papers.',
  };
}

export function calculateUnitCompletionPct(topics: Pick<TopicProgressSnapshot, 'status'>[]): number {
  if (topics.length === 0) return 0;
  const score = topics.reduce((sum, t) => {
    if (t.status === 'completed' || t.status === 'mastered') return sum + 1;
    if (t.status === 'in_progress' || t.status === 'needs_revision') return sum + 0.5;
    return sum;
  }, 0);
  return Math.round((score / topics.length) * 100);
}
