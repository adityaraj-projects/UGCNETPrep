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
