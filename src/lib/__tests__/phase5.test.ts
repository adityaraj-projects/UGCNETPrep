import { describe, expect, it } from 'vitest';
import {
  computePracticeAnalytics,
  MIN_ATTEMPTS_FOR_WEAK_TOPIC,
  WEAK_TOPIC_ACCURACY_THRESHOLD_PCT,
  type PracticeAnswerMetricRow,
} from '../practiceAnalytics';
import { evaluateQuestionResponse } from '../questionEvaluation';
import {
  adminQuestionSchema,
  practiceSessionConfigSchema,
  questionBankSchema,
} from '../validation';

describe('Phase 5 question evaluation rules (all 7 formats)', () => {
  it('evaluates single_correct, assertion_reason, and statement_based with negative marking', () => {
    const pass = evaluateQuestionResponse(
      {
        questionType: 'single_correct',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['B'],
        structuredAnswer: {},
      },
      { selected_labels: ['b'] },
    );
    expect(pass).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const failAr = evaluateQuestionResponse(
      {
        questionType: 'assertion_reason',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['A'],
        structuredAnswer: {},
      },
      { selected_labels: ['C'] },
    );
    expect(failAr).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });

    const passStmt = evaluateQuestionResponse(
      {
        questionType: 'statement_based',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['D'],
        structuredAnswer: {},
      },
      { selected_labels: ['D'] },
    );
    expect(passStmt).toMatchObject({ isCorrect: true, marksAwarded: 2 });
  });

  it('evaluates multiple_correct under both all_or_nothing and partial_credit', () => {
    const partialGood = evaluateQuestionResponse(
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
    expect(partialGood).toMatchObject({ isCorrect: false, isPartial: true, marksAwarded: 2 });

    const partialWithWrong = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 4,
        negativeMarks: 1,
        evaluationMode: 'partial_credit',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'C'],
        structuredAnswer: {},
      },
      { selected_labels: ['A', 'B'] },
    );
    expect(partialWithWrong).toMatchObject({ isCorrect: false, isPartial: false, marksAwarded: -1 });

    const strictFail = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 4,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'C'],
        structuredAnswer: {},
      },
      { selected_labels: ['A'] },
    );
    expect(strictFail).toMatchObject({ isCorrect: false, isPartial: false, marksAwarded: 0 });
  });

  it('evaluates match_following and sequence_ordering accurately', () => {
    const matchPass = evaluateQuestionResponse(
      {
        questionType: 'match_following',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { pairs: { A: 'ii', B: 'i', C: 'iv', D: 'iii' } },
      },
      { pairs: { A: 'II', B: 'i', C: 'iv', D: 'iii' } },
    );
    expect(matchPass).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const seqPass = evaluateQuestionResponse(
      {
        questionType: 'sequence_ordering',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['C', 'A', 'B', 'D'],
        structuredAnswer: { sequence: ['C', 'A', 'B', 'D'] },
      },
      { sequence: ['c', 'a', 'b', 'd'] },
    );
    expect(seqPass).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const seqFail = evaluateQuestionResponse(
      {
        questionType: 'sequence_ordering',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['C', 'A', 'B', 'D'],
        structuredAnswer: { sequence: ['C', 'A', 'B', 'D'] },
      },
      { sequence: ['A', 'C', 'B', 'D'] },
    );
    expect(seqFail).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });
  });

  it('evaluates numerical answers with tolerance and handles invalid numeric inputs', () => {
    const withinTol = evaluateQuestionResponse(
      {
        questionType: 'numerical',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0.25,
        correctOptionLabels: [],
        structuredAnswer: { value: 42.5 },
      },
      { value: '42.7' },
    );
    expect(withinTol).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const outOfTol = evaluateQuestionResponse(
      {
        questionType: 'numerical',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0.25,
        correctOptionLabels: [],
        structuredAnswer: { value: 42.5 },
      },
      { value: '43.0' },
    );
    expect(outOfTol).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });

    const invalidNum = evaluateQuestionResponse(
      {
        questionType: 'numerical',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { value: 10 },
      },
      { value: '' },
    );
    expect(invalidNum.isCorrect).toBe(false);
  });

  it('handles empty responses, invalid options, duplicate options, and max score boundaries cleanly', () => {
    // Empty responses across formats
    const emptySingle = evaluateQuestionResponse(
      {
        questionType: 'single_correct',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['A'],
        structuredAnswer: {},
      },
      {},
    );
    expect(emptySingle).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });

    const emptyPartial = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 4,
        negativeMarks: 1,
        evaluationMode: 'partial_credit',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'C'],
        structuredAnswer: {},
      },
      { selected_labels: [] },
    );
    expect(emptyPartial).toMatchObject({ isCorrect: false, isPartial: false, marksAwarded: 0 });

    const emptyMatch = evaluateQuestionResponse(
      {
        questionType: 'match_following',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { pairs: { A: 'i', B: 'ii' } },
      },
      {},
    );
    expect(emptyMatch).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });

    const emptyKeyGuard = evaluateQuestionResponse(
      {
        questionType: 'single_correct',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: {},
      },
      { selected_labels: [] },
    );
    expect(emptyKeyGuard.isCorrect).toBe(false);

    // Invalid option selection
    const invalidOption = evaluateQuestionResponse(
      {
        questionType: 'single_correct',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: ['B'],
        structuredAnswer: {},
      },
      { selected_labels: ['Z'] },
    );
    expect(invalidOption).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });

    // Duplicate options in submitted array should deduplicate and still score max marks without double-counting
    const duplicateMulti = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 4,
        negativeMarks: 1,
        evaluationMode: 'partial_credit',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'C', 'A'],
        structuredAnswer: {},
      },
      { selected_labels: ['a', 'A', 'c', 'C'] },
    );
    expect(duplicateMulti).toMatchObject({ isCorrect: true, isPartial: false, marksAwarded: 4 });

    // Fractional partial credit bounded strictly below max marks
    const fractionalPartial = evaluateQuestionResponse(
      {
        questionType: 'multiple_correct',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'partial_credit',
        numericalTolerance: 0,
        correctOptionLabels: ['A', 'B', 'C'],
        structuredAnswer: {},
      },
      { selected_labels: ['A', 'B'] },
    );
    expect(fractionalPartial.marksAwarded).toBe(1.33);
    expect(fractionalPartial.marksAwarded).toBeLessThanOrEqual(2);

    // Exact decimal tolerance boundary (demonstrates IEEE-754 float boundary)
    const exactBoundary = evaluateQuestionResponse(
      {
        questionType: 'numerical',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0.25,
        correctOptionLabels: [],
        structuredAnswer: { value: 42.5 },
      },
      { value: 42.75 },
    );
    expect(exactBoundary).toMatchObject({ isCorrect: true, marksAwarded: 2 });
  });
});

describe('Phase 5 practice analytics and transparent weak-topic rules', () => {
  it('separates insufficient_data (<5 attempts) from true weak topics (>=5 attempts & <60%)', () => {
    const answers: PracticeAnswerMetricRow[] = [
      // Single mistake in topic T1 -> must NOT be classified as weak
      {
        questionId: 'q-t1',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: 'u1',
        unitLabel: 'Teaching Aptitude',
        topicId: 't1',
        topicLabel: 'Learner Characteristics',
        difficulty: 'moderate',
        questionType: 'single_correct',
        isCorrect: false,
        marksAwarded: 0,
        maxMarks: 2,
        answeredAt: '2026-12-01T10:00:00Z',
      },
      // 5 attempts in topic T2 with only 2 correct (40% < 60%) -> WEAK
      ...[false, false, true, false, true].map((ok, i) => ({
        questionId: i < 2 ? 'q-repeat' : `q-t2-${i}`,
        paperId: 'p1',
        paperCode: 'paper_1' as const,
        paperLabel: 'Paper 1',
        unitId: 'u2',
        unitLabel: 'Research Aptitude',
        topicId: 't2',
        topicLabel: 'Hypothesis Testing',
        difficulty: 'difficult' as const,
        questionType: 'assertion_reason' as const,
        isCorrect: ok,
        marksAwarded: ok ? 2 : 0,
        maxMarks: 2,
        answeredAt: `2026-12-0${i + 2}T10:00:00Z`,
      })),
    ];

    const summary = computePracticeAnalytics({
      totalSessions: 2,
      answers,
      allPublishedTopics: [
        { id: 't1', title: 'Learner Characteristics' },
        { id: 't2', title: 'Hypothesis Testing' },
        { id: 't3', title: 'Sampling Methods' },
      ],
    });

    expect(MIN_ATTEMPTS_FOR_WEAK_TOPIC).toBe(5);
    expect(WEAK_TOPIC_ACCURACY_THRESHOLD_PCT).toBe(60);
    expect(summary.weakTopics.map((w) => w.key)).toEqual(['t2']);
    expect(summary.insufficientDataTopics.map((d) => d.key)).toEqual(['t1']);
    expect(summary.repeatedMistakeQuestionIds).toEqual(['q-repeat']);
    expect(summary.recommendations.some((r) => r.category === 'low_accuracy')).toBe(true);
    expect(summary.recommendations.some((r) => r.category === 'not_practiced_recently')).toBe(true);
    expect(summary.recommendations.some((r) => r.category === 'repeated_mistakes')).toBe(true);
  });

  it('retains unresolved answers in overall and topic analytics but not paper totals', () => {
    const answers: PracticeAnswerMetricRow[] = [
      {
        questionId: 'known-p1',
        paperId: 'p1',
        paperCode: 'paper_1',
        paperLabel: 'Paper 1',
        unitId: 'u1',
        unitLabel: 'Unit 1',
        topicId: 'known-topic',
        topicLabel: 'Known Topic',
        difficulty: 'moderate',
        questionType: 'single_correct',
        isCorrect: true,
        marksAwarded: 2,
        maxMarks: 2,
        answeredAt: '2026-12-01T10:00:00Z',
      },
      ...Array.from({ length: 5 }, (_, index) => ({
        questionId: `unresolved-${index}`,
        paperId: `unknown-paper-${index}`,
        paperCode: null,
        paperLabel: 'Unassigned',
        unitId: 'u2',
        unitLabel: 'Unit 2',
        topicId: 'unresolved-topic',
        topicLabel: 'Unresolved Topic',
        difficulty: 'moderate' as const,
        questionType: 'single_correct' as const,
        isCorrect: index === 0,
        marksAwarded: index === 0 ? 2 : 0,
        maxMarks: 2,
        answeredAt: `2026-12-0${index + 2}T10:00:00Z`,
      })),
    ];

    const summary = computePracticeAnalytics({ totalSessions: 1, answers });

    expect(summary.totalAttempted).toBe(6);
    expect(summary.accuracyPct).toBe(33);
    expect(summary.byPaper).toMatchObject([
      { key: 'paper_1', label: 'Paper 1', attempted: 1, correct: 1 },
    ]);
    expect(summary.byTopic).toMatchObject([
      { key: 'known-topic', attempted: 1, correct: 1 },
      { key: 'unresolved-topic', attempted: 5, correct: 1 },
    ]);
    expect(summary.weakTopics).toMatchObject([
      { key: 'unresolved-topic', attempted: 5, accuracyPct: 20 },
    ]);
  });
});

describe('Phase 5 Zod validation schemas', () => {
  it('validates questionBankSchema, adminQuestionSchema, and practiceSessionConfigSchema', () => {
    const bankOk = questionBankSchema.safeParse({
      paper_id: '11111111-1111-4111-8111-111111111111',
      title: 'Paper 1 Research Aptitude Bank',
      status: 'published',
    });
    expect(bankOk.success).toBe(true);

    const qOk = adminQuestionSchema.safeParse({
      paper_id: '11111111-1111-4111-8111-111111111111',
      source_type: 'verified_practice',
      question_type: 'multiple_correct',
      stem: 'Which of the following are non-probability sampling methods?',
      difficulty_level: 'advanced_jrf',
      marks: 2,
      negative_marks: 0,
      evaluation_mode: 'partial_credit',
      numerical_tolerance: 0,
      language: 'English',
      verification_status: 'verified_official',
      status: 'draft',
    });
    expect(qOk.success).toBe(true);

    const sessionBadCount = practiceSessionConfigSchema.safeParse({
      practice_mode: 'custom',
      question_count: 0,
    });
    expect(sessionBadCount.success).toBe(false);
  });
});
