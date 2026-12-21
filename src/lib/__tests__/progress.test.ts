import { describe, expect, it } from 'vitest';
import {
  calculateDailyTargetSummary,
  calculateOverallPreparationSummary,
  calculateSyllabusAnalytics,
  calculateWeightedTopicProgress,
} from '../progress';
import type { DailyTargetItem, PaperProgressMetrics } from '../../types/domain';

describe('progress calculation engine', () => {
  it('computes transparent weighted topic progress and clamps out-of-range inputs', () => {
    const full = calculateWeightedTopicProgress({
      conceptReadRatio: 1,
      videoWatchedRatio: 1,
      practiceAccuracyRatio: 1,
      pyqSolvedRatio: 1,
      revisionCompletedRatio: 1,
    });
    expect(full).toBe(100);

    const partial = calculateWeightedTopicProgress({
      conceptReadRatio: 1, // 20%
      videoWatchedRatio: 0,
      practiceAccuracyRatio: 0.5, // 12.5%
      pyqSolvedRatio: 0.4, // 10%
      revisionCompletedRatio: 0,
    });
    expect(partial).toBe(43);

    const clamped = calculateWeightedTopicProgress({
      conceptReadRatio: 2,
      videoWatchedRatio: -1,
      practiceAccuracyRatio: 0,
      pyqSolvedRatio: 0,
      revisionCompletedRatio: 0,
    });
    expect(clamped).toBe(20);
  });

  it('weights overall preparation 1:2 between Paper 1 and Paper 2', () => {
    const p1: PaperProgressMetrics = {
      paperCode: 'paper_1',
      title: 'Paper 1',
      subtitle: 'General',
      totalUnits: 10,
      completedUnits: 5,
      totalTopics: 50,
      completedTopics: 25,
      masteredTopics: 10,
      needsRevisionTopics: 5,
      syllabusCompletionPct: 60,
      examReadinessPct: 75,
      pyqsSolved: 100,
      pyqsTotal: 300,
      averageAccuracyPct: 70,
    };
    const p2: PaperProgressMetrics = {
      ...p1,
      paperCode: 'paper_2',
      title: 'Paper 2',
      syllabusCompletionPct: 30,
      examReadinessPct: 45,
      pyqsSolved: 200,
      pyqsTotal: 600,
    };

    const summary = calculateOverallPreparationSummary(p1, p2);
    expect(summary.overallSyllabusPct).toBe(40);
    expect(summary.overallReadinessPct).toBe(55);
    expect(summary.totalPyqsSolved).toBe(300);
    expect(summary.totalPyqs).toBe(900);
  });

  it('keeps unresolved syllabus topics in overall progress without assigning them to a paper', () => {
    const summary = calculateSyllabusAnalytics([
      {
        topicId: 'p1-completed',
        unitId: 'u1',
        paperNumber: 1,
        title: 'Paper 1 topic',
        status: 'completed',
        isWeakFlagged: false,
        completedAt: null,
        lastRevisedAt: null,
      },
      {
        topicId: 'p2-pending',
        unitId: 'u2',
        paperNumber: 2,
        title: 'Paper 2 topic',
        status: 'not_started',
        isWeakFlagged: false,
        completedAt: null,
        lastRevisedAt: null,
      },
      {
        topicId: 'unresolved-completed',
        unitId: 'u3',
        paperNumber: null,
        title: 'Unresolved paper topic',
        status: 'completed',
        isWeakFlagged: false,
        completedAt: null,
        lastRevisedAt: null,
      },
    ]);

    expect(summary.totalTopics).toBe(3);
    expect(summary.paper1CompletionPct).toBe(100);
    expect(summary.paper2CompletionPct).toBe(0);
    expect(summary.overallSyllabusPct).toBe(67);
    expect(summary.formulaDescription).toContain('unresolved topics remain in the equal-weight overall');
  });

  it('summarizes daily study targets accurately', () => {
    const targets: DailyTargetItem[] = [
      {
        id: '1',
        title: 'Task A',
        paper: 'Paper 1',
        unit: 'Unit 1',
        estimatedMinutes: 60,
        completedMinutes: 60,
        completed: true,
        activityType: 'reading',
      },
      {
        id: '2',
        title: 'Task B',
        paper: 'Paper 2',
        unit: 'Unit 2',
        estimatedMinutes: 60,
        completedMinutes: 30,
        completed: false,
        activityType: 'pyq',
      },
    ];

    const summary = calculateDailyTargetSummary(targets);
    expect(summary.completedCount).toBe(1);
    expect(summary.totalCount).toBe(2);
    expect(summary.completedMinutes).toBe(90);
    expect(summary.estimatedMinutes).toBe(120);
    expect(summary.completionPct).toBe(75);
  });
});
