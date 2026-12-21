import { describe, expect, it } from 'vitest';
import { computeMockAnalytics, type MockAnswerMetricRow, type MockAttemptSummaryRow } from '../mockAnalytics';
import { computeNtaPaletteCounts, deriveNtaQuestionState } from '../ntaPalette';
import { evaluateQuestionResponse } from '../questionEvaluation';
import { mockTestSchema, mockTestSectionSchema } from '../validation';

describe('Phase 6: NTA 5-State Question Palette Logic', () => {
  it('derives all five NTA palette states deterministically', () => {
    expect(
      deriveNtaQuestionState({ isVisited: false, isAnswered: false, isMarkedForReview: false }),
    ).toBe('not_visited');

    expect(
      deriveNtaQuestionState({ isVisited: true, isAnswered: false, isMarkedForReview: false }),
    ).toBe('not_answered');

    expect(
      deriveNtaQuestionState({ isVisited: true, isAnswered: true, isMarkedForReview: false }),
    ).toBe('answered');

    expect(
      deriveNtaQuestionState({ isVisited: true, isAnswered: false, isMarkedForReview: true }),
    ).toBe('marked');

    expect(
      deriveNtaQuestionState({ isVisited: true, isAnswered: true, isMarkedForReview: true }),
    ).toBe('answered_and_marked');
  });

  it('computes accurate counts across all five NTA states', () => {
    const counts = computeNtaPaletteCounts([
      { isVisited: false, isAnswered: false, isMarkedForReview: false },
      { isVisited: true, isAnswered: false, isMarkedForReview: false },
      { isVisited: true, isAnswered: true, isMarkedForReview: false },
      { isVisited: true, isAnswered: false, isMarkedForReview: true },
      { isVisited: true, isAnswered: true, isMarkedForReview: true },
      { isVisited: true, isAnswered: true, isMarkedForReview: false },
    ]);

    expect(counts).toEqual({
      total: 6,
      notVisited: 1,
      notAnswered: 1,
      answered: 2,
      marked: 1,
      answeredAndMarked: 1,
    });
  });
});

describe('Phase 6: All 7 Question Formats with Mock Positive/Negative/Partial Marking', () => {
  it('evaluates single_correct, assertion_reason, and statement_based with negative marking', () => {
    const singleWrong = evaluateQuestionResponse(
      {
        questionType: 'single_correct',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['B'],
        structuredAnswer: {},
      },
      { selected_labels: ['a'] },
    );
    expect(singleWrong).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });

    const arCorrect = evaluateQuestionResponse(
      {
        questionType: 'assertion_reason',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['A'],
        structuredAnswer: {},
      },
      { selected_labels: [' a '] },
    );
    expect(arCorrect).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const stmtCorrect = evaluateQuestionResponse(
      {
        questionType: 'statement_based',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['C'],
        structuredAnswer: {},
      },
      { selected_labels: ['C'] },
    );
    expect(stmtCorrect).toMatchObject({ isCorrect: true, marksAwarded: 2 });
  });

  it('evaluates multiple_correct with partial_credit vs all_or_nothing', () => {
    const partial = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 4,
        negativeMarks: 1,
        evaluationMode: 'partial_credit',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'C'],
        structuredAnswer: {},
      },
      { selected_labels: ['A'] },
    );
    expect(partial.isCorrect).toBe(false);
    expect(partial.isPartial).toBe(true);
    expect(partial.marksAwarded).toBe(2);

    const allOrNothing = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 4,
        negativeMarks: 1,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'C'],
        structuredAnswer: {},
      },
      { selected_labels: ['A'] },
    );
    expect(allOrNothing).toMatchObject({ isCorrect: false, marksAwarded: -1 });
  });

  it('evaluates match_following, sequence_ordering, and numerical tolerance', () => {
    const match = evaluateQuestionResponse(
      {
        questionType: 'match_following',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { pairs: { A: '2', B: '1' } },
      },
      { pairs: { a: ' 2 ', b: '1' } },
    );
    expect(match).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const seq = evaluateQuestionResponse(
      {
        questionType: 'sequence_ordering',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { sequence: ['C', 'A', 'B'] },
      },
      { sequence: ['c', 'a', 'b'] },
    );
    expect(seq).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const numWithinTolerance = evaluateQuestionResponse(
      {
        questionType: 'numerical',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0.05,
        correctOptionLabels: [],
        structuredAnswer: { value: 12.5 },
      },
      { value: '12.55' },
    );
    expect(numWithinTolerance).toMatchObject({ isCorrect: true, marksAwarded: 2 });
  });
});

describe('Phase 6: Mock Analytics Isolation & Metrics', () => {
  it('excludes unavailable percentages from score aggregates and deltas while preserving a genuine zero', () => {
    const attempts: MockAttemptSummaryRow[] = [
      {
        attemptId: 'zero',
        mockTestId: 'm1',
        mockTitle: 'Zero Score',
        testMode: 'paper_1',
        attemptNumber: 1,
        status: 'submitted',
        startedAt: '2026-12-01T10:00:00Z',
        submittedAt: '2026-12-01T11:00:00Z',
        totalScore: 0,
        maxMarks: 100,
        attemptedCount: 40,
        correctCount: 0,
        incorrectCount: 40,
        unattemptedCount: 10,
        accuracyPct: 0,
        percentagePct: 0,
        timeSpentSeconds: 3200,
        sectionBreakdown: [],
      },
      {
        attemptId: 'valid',
        mockTestId: 'm2',
        mockTitle: 'Valid Score',
        testMode: 'paper_1',
        attemptNumber: 1,
        status: 'submitted',
        startedAt: '2026-12-02T10:00:00Z',
        submittedAt: '2026-12-02T11:00:00Z',
        totalScore: 80,
        maxMarks: 100,
        attemptedCount: 40,
        correctCount: 32,
        incorrectCount: 8,
        unattemptedCount: 10,
        accuracyPct: 80,
        percentagePct: 80,
        timeSpentSeconds: 3200,
        sectionBreakdown: [],
      },
      {
        attemptId: 'unavailable',
        mockTestId: 'm3',
        mockTitle: 'Unavailable Score',
        testMode: 'paper_1',
        attemptNumber: 1,
        status: 'submitted',
        startedAt: '2026-12-03T10:00:00Z',
        submittedAt: '2026-12-03T11:00:00Z',
        totalScore: 70,
        maxMarks: 100,
        attemptedCount: 40,
        correctCount: 28,
        incorrectCount: 12,
        unattemptedCount: 10,
        accuracyPct: 70,
        percentagePct: null,
        timeSpentSeconds: 3200,
        sectionBreakdown: [],
      },
    ];

    const summary = computeMockAnalytics({ attempts, answers: [] });

    expect(summary.completedAttemptsCount).toBe(3);
    expect(summary.averagePercentagePct).toBe(40);
    expect(summary.averageAccuracyPct).toBe(50);
    expect(summary.bestPercentagePct).toBe(80);
    expect(summary.scoreDeltaPct).toBe(80);
    expect(summary.scoreTrend.map((attempt) => attempt.percentagePct)).toEqual([0, 80, null]);
  });

  it('uses only valid submittedAt values for mock analytics and never falls back to startedAt', () => {
    const makeAttempt = (
      attemptId: string,
      submittedAt: string | null,
      startedAt: string,
      percentagePct: number,
    ): MockAttemptSummaryRow => ({
      attemptId,
      mockTestId: `mock-${attemptId}`,
      mockTitle: attemptId,
      testMode: 'paper_1',
      attemptNumber: 1,
      status: 'submitted',
      startedAt,
      submittedAt,
      totalScore: percentagePct,
      maxMarks: 100,
      attemptedCount: 10,
      correctCount: percentagePct / 10,
      incorrectCount: 10 - percentagePct / 10,
      unattemptedCount: 0,
      accuracyPct: percentagePct,
      percentagePct,
      timeSpentSeconds: 600,
      sectionBreakdown: [],
    });
    const attempts = [
      makeAttempt('first-by-submission', '2026-12-01T11:00:00Z', '2026-12-04T10:00:00Z', 40),
      makeAttempt('second-by-submission', '2026-12-02T11:00:00Z', '2026-12-01T10:00:00Z', 80),
      makeAttempt('missing-submission', null, '2026-12-05T10:00:00Z', 99),
      makeAttempt('invalid-submission', 'not-a-date', '2026-12-06T10:00:00Z', 100),
    ];
    const answers: MockAnswerMetricRow[] = [
      {
        attemptId: 'first-by-submission',
        questionId: 'q1',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: null,
        unitLabel: null,
        topicId: null,
        topicLabel: null,
        isAnswered: true,
        isCorrect: true,
        marksAwarded: 2,
        responseTimeSeconds: 20,
      },
      {
        attemptId: 'second-by-submission',
        questionId: 'q2',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: null,
        unitLabel: null,
        topicId: null,
        topicLabel: null,
        isAnswered: true,
        isCorrect: true,
        marksAwarded: 2,
        responseTimeSeconds: 40,
      },
      {
        attemptId: 'missing-submission',
        questionId: 'q3',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: null,
        unitLabel: null,
        topicId: null,
        topicLabel: null,
        isAnswered: true,
        isCorrect: true,
        marksAwarded: 2,
        responseTimeSeconds: 999,
      },
      {
        attemptId: 'invalid-submission',
        questionId: 'q4',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: null,
        unitLabel: null,
        topicId: null,
        topicLabel: null,
        isAnswered: true,
        isCorrect: true,
        marksAwarded: 2,
        responseTimeSeconds: 999,
      },
    ];

    const summary = computeMockAnalytics({ attempts, answers });

    expect(summary.completedAttemptsCount).toBe(2);
    expect(summary.averagePercentagePct).toBe(60);
    expect(summary.bestPercentagePct).toBe(80);
    expect(summary.scoreDeltaPct).toBe(40);
    expect(summary.scoreTrend.map((attempt) => attempt.mockTitle)).toEqual([
      'first-by-submission',
      'second-by-submission',
    ]);
    expect(summary.scoreTrend.map((attempt) => attempt.submittedAt)).toEqual([
      '2026-12-01T11:00:00Z',
      '2026-12-02T11:00:00Z',
    ]);
    expect(summary.averageTimePerQuestionSec).toBe(30);
  });

  it('excludes in_progress attempts and computes deltas, speed, and weak topics', () => {
    const attempts: MockAttemptSummaryRow[] = [
      {
        attemptId: 'a1',
        mockTestId: 'm1',
        mockTitle: 'Paper I Full Mock 1',
        testMode: 'paper_1',
        attemptNumber: 1,
        status: 'submitted',
        startedAt: '2026-12-01T10:00:00Z',
        submittedAt: '2026-12-01T11:00:00Z',
        totalScore: 60,
        maxMarks: 100,
        attemptedCount: 40,
        correctCount: 30,
        incorrectCount: 10,
        unattemptedCount: 10,
        accuracyPct: 75,
        percentagePct: 60,
        timeSpentSeconds: 3200,
        sectionBreakdown: [],
      },
      {
        attemptId: 'a2',
        mockTestId: 'm2',
        mockTitle: 'Paper I Full Mock 2',
        testMode: 'paper_1',
        attemptNumber: 1,
        status: 'auto_submitted',
        startedAt: '2026-12-05T10:00:00Z',
        submittedAt: '2026-12-05T11:00:00Z',
        totalScore: 72,
        maxMarks: 100,
        attemptedCount: 45,
        correctCount: 36,
        incorrectCount: 9,
        unattemptedCount: 5,
        accuracyPct: 80,
        percentagePct: 72,
        timeSpentSeconds: 3500,
        sectionBreakdown: [],
      },
      {
        attemptId: 'a3',
        mockTestId: 'm3',
        mockTitle: 'Active Abandoned Mock',
        testMode: 'paper_1',
        attemptNumber: 1,
        status: 'in_progress',
        startedAt: '2026-12-10T10:00:00Z',
        submittedAt: null,
        totalScore: 0,
        maxMarks: 100,
        attemptedCount: 2,
        correctCount: 0,
        incorrectCount: 0,
        unattemptedCount: 48,
        accuracyPct: 0,
        percentagePct: 0,
        timeSpentSeconds: 120,
        sectionBreakdown: [],
      },
    ];

    const answers: MockAnswerMetricRow[] = [
      // 5 wrong/weak topic attempts in submitted a1 & a2 (2/5 = 40% < 60%)
      ...[true, false, false, true, false].map((ok, i) => ({
        attemptId: i < 3 ? 'a1' : 'a2',
        questionId: `q-${i}`,
        paperId: 'p1',
        paperCode: 'paper_1' as const,
        paperLabel: 'Paper 1',
        unitId: 'u1',
        unitLabel: 'Unit 1: Teaching Aptitude',
        topicId: 't-weak',
        topicLabel: 'Evaluation Systems',
        isAnswered: true,
        isCorrect: ok,
        marksAwarded: ok ? 2 : 0,
        responseTimeSeconds: ok ? 30 : 70,
      })),
      // Ignored answer belonging to in_progress attempt a3
      {
        attemptId: 'a3',
        questionId: 'q-ignored',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: 'u1',
        unitLabel: 'Unit 1',
        topicId: 't-ignored',
        topicLabel: 'Ignored Draft Topic',
        isAnswered: true,
        isCorrect: false,
        marksAwarded: 0,
        responseTimeSeconds: 999,
      },
    ];

    const summary = computeMockAnalytics({ attempts, answers });
    expect(summary.completedAttemptsCount).toBe(2);
    expect(summary.averagePercentagePct).toBe(66);
    expect(summary.bestPercentagePct).toBe(72);
    expect(summary.scoreDeltaPct).toBe(12);
    expect(summary.avgCorrectResponseTimeSec).toBe(30);
    expect(summary.avgIncorrectResponseTimeSec).toBe(70);
    expect(summary.weakMockTopics).toHaveLength(1);
    expect(summary.weakMockTopics[0].label).toBe('Evaluation Systems');
    expect(summary.topicBreakdown.find((t) => t.key === 't-ignored')).toBeUndefined();
  });

  it('keeps unresolved mock answers in overall and weak-topic analytics but not paper totals', () => {
    const attempts: MockAttemptSummaryRow[] = [
      {
        attemptId: 'resolved-attempt',
        mockTestId: 'mock-1',
        mockTitle: 'Mock 1',
        testMode: 'full_length',
        attemptNumber: 1,
        status: 'submitted',
        startedAt: '2026-12-01T10:00:00Z',
        submittedAt: '2026-12-01T11:00:00Z',
        totalScore: 60,
        maxMarks: 100,
        attemptedCount: 5,
        correctCount: 3,
        incorrectCount: 2,
        unattemptedCount: 0,
        accuracyPct: 60,
        percentagePct: 60,
        timeSpentSeconds: 100,
        sectionBreakdown: [],
      },
    ];
    const answers: MockAnswerMetricRow[] = Array.from({ length: 5 }, (_, index) => ({
      attemptId: 'resolved-attempt',
      questionId: `unresolved-${index}`,
      paperId: `unknown-paper-${index}`,
      paperCode: null,
      paperLabel: 'Paper 1',
      unitId: 'u1',
      unitLabel: 'Unit 1',
      topicId: 'unresolved-topic',
      topicLabel: 'Unresolved Mapping Topic',
      isAnswered: true,
      isCorrect: index === 0,
      marksAwarded: index === 0 ? 2 : 0,
      responseTimeSeconds: 20,
    }));

    const summary = computeMockAnalytics({ attempts, answers });

    expect(summary.averageTimePerQuestionSec).toBe(20);
    expect(summary.paperPerformance).toEqual([]);
    expect(summary.weakMockTopics).toMatchObject([
      { key: 'unresolved-topic', attempted: 5, correct: 1, accuracyPct: 20 },
    ]);
  });
});

describe('Phase 6: Mock Test & Section Zod Validation', () => {
  it('enforces valid scheduled windows and section rules', () => {
    const badSchedule = mockTestSchema.safeParse({
      exam_cycle_id: '11111111-1111-4111-8111-111111111111',
      title: 'Scheduled Paper I Mock',
      test_mode: 'paper_1',
      duration_minutes: 60,
      total_marks: 100,
      positive_mark: 2,
      negative_mark: 0,
      schedule_mode: 'scheduled',
      available_from: '2026-12-20T10:00',
      available_until: '2026-12-20T09:00',
      status: 'published',
    });
    expect(badSchedule.success).toBe(false);

    const validSection = mockTestSectionSchema.safeParse({
      title: 'Paper I - General Aptitude',
      paper_number: 1,
      sort_order: 1,
      positive_mark: 2,
      negative_mark: 0,
    });
    expect(validSection.success).toBe(true);
  });
});
