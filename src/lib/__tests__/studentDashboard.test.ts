import { describe, expect, it } from 'vitest';
import {
  buildAccuracyTrajectorySeries,
  buildFinalizedAnswerEvents,
  buildLiveContinueLearning,
  buildRecentMockSummaries,
  buildUnifiedWeakTopics,
  dedupeLatestPyqAttempts,
  getAuthoritativeMockQuestionCount,
  isNotificationActiveForStudent,
  mapNotificationsForStudentDisplay,
  parseValidMockPercentage,
  resolveAuthSessionMode,
  resolveExamPaperCode,
  resolvePracticeEventTimestampIso,
} from '../studentDashboard';

describe('studentDashboard pure helpers (Phase 7.0)', () => {
  it('resolveAuthSessionMode classifies unknown, demo, live, and unavailable accurately without demo fallback', () => {
    expect(
      resolveAuthSessionMode({ authLoading: true, isSupabaseConfigured: true, user: { id: '1', isDemo: false } }),
    ).toBe('unknown');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: true, user: null }),
    ).toBe('unknown');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: false, user: { id: 'd', isDemo: true } }),
    ).toBe('demo');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: false, user: { id: '1', isDemo: false } }),
    ).toBe('unavailable');
    expect(
      resolveAuthSessionMode({
        authLoading: false,
        isSupabaseConfigured: true,
        isSupabaseReachable: false,
        user: { id: '1', isDemo: false },
      }),
    ).toBe('unavailable');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: true, user: { id: '1', isDemo: false } }),
    ).toBe('live');
  });

  it('isNotificationActiveForStudent mirrors 0009 RLS scheduled/expiry/audience filters and counts full unread set', () => {
    const now = Date.parse('2027-01-15T10:00:00.000Z');
    const result = mapNotificationsForStudentDisplay({
      nowMs: now,
      readMap: new Map([['n1', true]]),
      rows: [
        {
          id: 'n1',
          title: 'Active read',
          message: 'msg',
          category: 'official_nta',
          verification_status: 'verified_official',
          created_at: '2027-01-10T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: '2027-01-11T00:00:00.000Z',
          expires_at: '2027-02-01T00:00:00.000Z',
        },
        {
          id: 'n2',
          title: 'Active unread 1',
          message: 'msg',
          category: 'mock_announcement',
          verification_status: 'educational_guidance',
          created_at: '2027-01-12T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: null,
          expires_at: null,
        },
        {
          id: 'n3',
          title: 'Future scheduled',
          message: 'msg',
          category: 'study_reminder',
          verification_status: 'educational_guidance',
          created_at: '2027-01-12T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: '2027-01-20T00:00:00.000Z',
          expires_at: null,
        },
        {
          id: 'n4',
          title: 'Expired',
          message: 'msg',
          category: 'study_reminder',
          verification_status: 'educational_guidance',
          created_at: '2027-01-01T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: null,
          expires_at: '2027-01-15T10:00:00.000Z', // <= now is inactive per RLS expires_at > now()
        },
        {
          id: 'n5',
          title: 'Admins only',
          message: 'msg',
          category: 'study_reminder',
          verification_status: 'educational_guidance',
          created_at: '2027-01-12T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'admins',
          scheduled_for: null,
          expires_at: null,
        },
      ],
    });

    expect(result.items.map((i) => i.id)).toEqual(['n1', 'n2']);
    expect(result.unreadCount).toBe(1);
    expect(isNotificationActiveForStudent({ content_status: 'draft', target_audience: 'all_students' })).toBe(false);
  });

  it('parseValidMockPercentage & R5-08 getAuthoritativeMockQuestionCount fail closed on malformed or inconsistent inputs', () => {
    expect(parseValidMockPercentage(0)).toBe(0);
    expect(parseValidMockPercentage('84.6')).toBe(85);
    expect(parseValidMockPercentage(100)).toBe(100);
    expect(parseValidMockPercentage(-1)).toBeNull();
    expect(parseValidMockPercentage(101)).toBeNull();
    expect(parseValidMockPercentage(null)).toBeNull();
    expect(parseValidMockPercentage(Number.NaN)).toBeNull();

    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: 10,
        incorrectCount: 3,
        unattemptedCount: 2,
        sectionBreakdown: [{ total_questions: 5 }, { total_questions: 10 }],
      }),
    ).toBe(15);

    // Mismatched section totals fail closed
    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: 10,
        incorrectCount: 3,
        unattemptedCount: 2,
        sectionBreakdown: [{ total_questions: 5 }, { total_questions: 5 }],
      }),
    ).toBeNull();

    // Negative / unsafe / missing counters fail closed
    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: -1,
        incorrectCount: 0,
        unattemptedCount: 0,
      }),
    ).toBeNull();
    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: 1.5,
        incorrectCount: 0,
        unattemptedCount: 0,
      }),
    ).toBeNull();
  });

  it('P70-IR-06, P70-IR-04 & P70-IR-05: resolves authoritative timestamps, dedupes PYQ retries, and isolates unresolved papers', () => {
    expect(
      resolvePracticeEventTimestampIso({
        sessionStatus: 'submitted',
        answeredAt: '2027-01-12T09:30:00.000Z',
        submittedAt: '2027-01-12T10:00:00.000Z',
      }),
    ).toBe('2027-01-12T09:30:00.000Z');
    expect(
      resolvePracticeEventTimestampIso({
        sessionStatus: 'submitted',
        answeredAt: null,
        submittedAt: '2027-01-12T10:00:00.000Z',
        expiresAt: '2027-01-13T10:00:00.000Z',
      }),
    ).toBe('2027-01-12T10:00:00.000Z');
    expect(
      resolvePracticeEventTimestampIso({
        sessionStatus: 'expired',
        answeredAt: null,
        submittedAt: null,
        expiresAt: '2027-01-12T11:00:00.000Z',
      }),
    ).toBe('2027-01-12T11:00:00.000Z');
    // Missing authoritative timestamps never fall back (and invalid strings return null)
    expect(
      resolvePracticeEventTimestampIso({ sessionStatus: 'expired', answeredAt: null, expiresAt: null }),
    ).toBeNull();
    expect(
      resolvePracticeEventTimestampIso({ answeredAt: 'not-a-date' }),
    ).toBeNull();

    // P70-IR-04: Latest timestamp wins, ties use id DESC, and distinct questions stay separate.
    const q1 = '00000000-0000-4000-8000-000000000001';
    const q2 = '00000000-0000-4000-8000-000000000002';
    const deduped = dedupeLatestPyqAttempts([
      { id: 'pyq-a', question_id: q1, is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
      { id: 'pyq-z', question_id: q1, is_correct: false, attempted_at: '2027-01-11T09:00:00.000001Z' },
      { id: 'pyq-b', question_id: q1, is_correct: false, attempted_at: '2027-01-11T09:00:00.000002Z' },
      { id: 'pyq-c', question_id: q1, is_correct: true, attempted_at: '2027-01-11T09:00:00.000002Z' },
      { id: 'pyq-d', question_id: q2, is_correct: false, attempted_at: '2027-01-09T09:00:00.000Z' },
    ]);
    expect(deduped).toHaveLength(2);
    expect(deduped.find((d) => d.question_id === q1)?.id).toBe('pyq-c');
    expect(deduped.find((d) => d.question_id === q1)?.is_correct).toBe(true);
    expect(deduped.find((d) => d.question_id === q2)?.id).toBe('pyq-d');
    expect(deduped[0].question_id).toBe(q1);

    const invalidIds = dedupeLatestPyqAttempts([
      { id: 'missing', is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
      { id: 'null', question_id: null, is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
      { id: 'empty', question_id: '', is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
      { id: 'whitespace', question_id: '   ', is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
      { id: 'malformed', question_id: 'not-a-uuid', is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
      { id: 'non-string', question_id: 7, is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
    ]);
    expect(invalidIds).toEqual([]);

    // P70-IR-05: Strict paper number resolution (never defaults unresolved to Paper 1)
    expect(resolveExamPaperCode(1)).toBe('paper_1');
    expect(resolveExamPaperCode(2)).toBe('paper_2');
    expect(resolveExamPaperCode(null)).toBeNull();
    expect(resolveExamPaperCode(undefined)).toBeNull();
    for (const paperNumber of [0, 3, -1, NaN, '1', '2']) {
      expect(resolveExamPaperCode(paperNumber)).toBeNull();
    }

    const pyqMeta = new Map([
      [
        q1,
        {
          paperCode: 'paper_1' as const,
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
        },
      ],
      [
        '00000000-0000-4000-8000-000000000003',
        {
          paperCode: null,
          topicId: 't-un',
          topicLabel: 'Unmapped Topic',
          unitId: null,
          unitLabel: null,
        },
      ],
    ]);

    const events = buildFinalizedAnswerEvents({
      pyqAttempts: [
        { id: 'pyq-1', question_id: q1, is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
        { id: 'pyq-2', question_id: q1, is_correct: true, attempted_at: '2027-01-11T09:00:00.000Z' },
        { id: 'pyq-3', question_id: '00000000-0000-4000-8000-000000000003', is_correct: true, attempted_at: '2027-01-10T09:00:00.000Z' },
      ],
      practiceAnswers: [
        // Excluded in_progress draft
        {
          sessionId: 'ps-draft',
          sessionStatus: 'in_progress',
          questionId: q1,
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: true,
          answeredAt: '2027-01-11T10:00:00.000Z',
        },
        // Included submitted practice reusing q1
        {
          sessionId: 'ps-done',
          sessionStatus: 'submitted',
          questionId: q1,
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: true,
          submittedAt: '2027-01-11T11:00:00.000Z',
        },
        // Included expired practice with expiresAt
        {
          sessionId: 'ps-exp',
          sessionStatus: 'expired',
          questionId: q1,
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: false,
          expiresAt: '2027-01-11T11:30:00.000Z',
        },
      ],
      mockAnswers: [
        {
          attemptId: 'm1',
          attemptStatus: 'submitted',
          questionId: q1,
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: false,
          timestampIso: '2027-01-11T12:00:00.000Z',
        },
        {
          attemptId: 'm2',
          attemptStatus: 'auto_submitted',
          questionId: q1,
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: false,
          timestampIso: '2027-01-11T13:00:00.000Z',
        },
        // Excluded mock missing submitted_at
        {
          attemptId: 'm-missing-ts',
          attemptStatus: 'submitted',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: true,
          timestampIso: null,
        },
      ],
      pyqMetaByQuestionId: pyqMeta,
    });

    // 1 canonical q1 PYQ + 1 unresolved PYQ + 2 practice (submitted+expired) + 2 mocks = 6 events
    expect(events).toHaveLength(6);
    expect(events.filter((e) => e.questionId === q1)).toHaveLength(5);
    expect(events.find((e) => e.sourceEventKey === `pyq:${q1}`)?.isCorrect).toBe(true);

    const trend = buildAccuracyTrajectorySeries(events);
    // 2027-01-10 only has q-unresolved (null paperCode), so only 2027-01-11 enters paper series!
    expect(trend).toHaveLength(1);
    expect(trend[0].paper2).toBeNull();
    expect(trend[0].paper1).toBe(40); // 2 correct out of 5 resolved Paper 1 events on 2027-01-11

    const weak = buildUnifiedWeakTopics({ events });
    expect(weak.weakTopics).toHaveLength(1);
    expect(weak.weakTopics[0].accuracyPct).toBe(40);
    expect(weak.weakTopics[0].attemptsCount).toBe(5);
  });

  it('excludes practice answer events without a valid authoritative timestamp', () => {
    const events = buildFinalizedAnswerEvents({
      pyqAttempts: [],
      practiceAnswers: [
        {
          sessionId: 'session-missing-time',
          sessionStatus: 'submitted',
          questionId: 'question-1',
          paperCode: 'paper_1',
          topicId: null,
          topicLabel: null,
          unitId: null,
          unitLabel: null,
          isCorrect: true,
          answeredAt: null,
          submittedAt: null,
        },
        {
          sessionId: 'session-invalid-time',
          sessionStatus: 'expired',
          questionId: 'question-2',
          paperCode: 'paper_1',
          topicId: null,
          topicLabel: null,
          unitId: null,
          unitLabel: null,
          isCorrect: false,
          answeredAt: 'not-a-date',
          submittedAt: null,
          expiresAt: 'also-not-a-date',
        },
      ],
      mockAnswers: [],
      pyqMetaByQuestionId: new Map(),
    });

    expect(events).toEqual([]);
  });

  it('keeps unresolved activity in topic weakness while excluding it from paper accuracy', () => {
    const events = buildFinalizedAnswerEvents({
      pyqAttempts: [],
      practiceAnswers: Array.from({ length: 5 }, (_, index) => ({
        sessionId: `unresolved-session-${index}`,
        sessionStatus: 'submitted',
        questionId: `unresolved-question-${index}`,
        paperCode: null,
        topicId: 'unresolved-topic',
        topicLabel: 'Unresolved Mapping Topic',
        unitId: null,
        unitLabel: null,
        isCorrect: index === 0,
        submittedAt: `2027-01-1${index + 1}T09:00:00.000Z`,
      })),
      mockAnswers: [],
      pyqMetaByQuestionId: new Map(),
    });

    expect(buildAccuracyTrajectorySeries(events)).toEqual([]);
    expect(buildUnifiedWeakTopics({ events }).weakTopics).toMatchObject([
      {
        topicName: 'Unresolved Mapping Topic',
        paper: 'Unassigned',
        attemptsCount: 5,
        accuracyPct: 20,
      },
    ]);
  });

  it('P70-IR-04: deduplicates retries before topic and weak-topic analytics', () => {
    const questionIds = Array.from({ length: 5 }, (_, index) =>
      `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    );
    const pyqMetaByQuestionId = new Map(
      questionIds.map((questionId) => [
        questionId,
        {
          paperCode: 'paper_1' as const,
          topicId: 'topic-retries',
          topicLabel: 'Retry Topic',
          unitId: 'unit-1',
          unitLabel: 'Unit 1',
        },
      ]),
    );
    const events = buildFinalizedAnswerEvents({
      pyqAttempts: [
        {
          id: 'attempt-q1-old',
          question_id: questionIds[0],
          is_correct: false,
          attempted_at: '2027-01-10T09:00:00.000Z',
        },
        {
          id: 'attempt-q1-new',
          question_id: questionIds[0],
          is_correct: true,
          attempted_at: '2027-01-11T09:00:00.000Z',
        },
        ...questionIds.slice(1).map((question_id, index) => ({
          id: `attempt-q${index + 2}`,
          question_id,
          is_correct: false,
          attempted_at: '2027-01-10T09:00:00.000Z',
        })),
      ],
      practiceAnswers: [],
      mockAnswers: [],
      pyqMetaByQuestionId,
    });

    expect(events).toHaveLength(5);
    expect(events.map((event) => event.sourceEventKey)).toContain(`pyq:${questionIds[0]}`);
    expect(events.find((event) => event.sourceEventKey === `pyq:${questionIds[0]}`)?.isCorrect).toBe(
      true,
    );

    const analytics = buildUnifiedWeakTopics({ events });
    expect(analytics.weakTopics).toHaveLength(1);
    expect(analytics.weakTopics[0]).toMatchObject({
      topicName: 'Retry Topic',
      accuracyPct: 20,
      attemptsCount: 5,
    });
  });

  it('P70-IR-03, P70-IR-06 & P70-IR-08: recent mock summaries require valid submitted_at and preserve score/status semantics', () => {
    const summaries = buildRecentMockSummaries({
      attempts: [
        {
          id: 'att-valid',
          mock_test_id: 'm-pub',
          status: 'submitted',
          submitted_at: '2027-01-14T10:00:00.000Z',
          raw_score: 150,
          max_score: 200,
          percentage_pct: 75,
          time_spent_seconds: 1800,
        },
        {
          id: 'att-null-pct',
          mock_test_id: 'm-arch',
          status: 'submitted',
          submitted_at: '2027-01-13T10:00:00.000Z',
          raw_score: 140,
          max_score: 200,
          percentage_pct: null, // MUST stay null (never 70 or 0)
          time_spent_seconds: 1800,
          pattern_snapshot: { title: 'Snapshot Archived Mock', test_mode: 'full_length' },
        },
        {
          id: 'att-neg-pct',
          mock_test_id: 'm-draft',
          status: 'submitted',
          submitted_at: '2027-01-12T10:00:00.000Z',
          raw_score: 120,
          max_score: 200,
          percentage_pct: -10, // invalid -> null
          time_spent_seconds: 1800,
        },
        {
          id: 'att-over-100',
          mock_test_id: 'm-missing',
          status: 'auto_submitted',
          submitted_at: null, // P70-IR-06: exclude from recent summaries
          raw_score: 190,
          max_score: 200,
          percentage_pct: 120, // invalid -> null
          time_spent_seconds: 1800,
        },
        {
          id: 'att-invalid-submitted-at',
          mock_test_id: 'm-pub',
          status: 'submitted',
          submitted_at: 'not-a-date',
          raw_score: 140,
          max_score: 200,
          percentage_pct: 70,
          time_spent_seconds: 1800,
        },
        {
          id: 'att-zero-pct',
          mock_test_id: 'm-pub',
          status: 'submitted',
          submitted_at: '2027-01-10T10:00:00.000Z',
          raw_score: 0,
          max_score: 200,
          percentage_pct: 0,
          time_spent_seconds: 1800,
        },
        {
          id: 'att-nonnumeric-pct',
          mock_test_id: 'm-pub',
          status: 'submitted',
          submitted_at: '2027-01-09T10:00:00.000Z',
          raw_score: 150,
          max_score: 200,
          percentage_pct: 'not-a-percentage',
          time_spent_seconds: 1800,
        },
      ],
      mocksById: new Map([
        ['m-pub', { id: 'm-pub', title: 'Published Mock', test_mode: 'paper_1', status: 'published' }],
        ['m-arch', { id: 'm-arch', title: 'Stale Name', test_mode: 'paper_2', status: 'archived' }],
        ['m-draft', { id: 'm-draft', title: 'Unpublished Draft', test_mode: 'paper_1', status: 'draft' }],
      ]),
      limit: 10,
    });

    expect(summaries).toHaveLength(5);
    expect(summaries.map((summary) => summary.id)).toEqual([
      'att-valid',
      'att-null-pct',
      'att-neg-pct',
      'att-zero-pct',
      'att-nonnumeric-pct',
    ]);
    expect(summaries[0].percentagePct).toBe(75);
    expect(summaries[0].mockStatus).toBe('published');
    expect(summaries[1].percentagePct).toBeNull();
    expect(summaries[1].testTitle).toBe('Snapshot Archived Mock');
    expect(summaries[1].mockStatus).toBe('archived');
    expect(summaries[2].percentagePct).toBeNull();
    expect(summaries[2].mockStatus).toBe('draft');
    expect(summaries[3].percentagePct).toBe(0);
    expect(summaries[4].percentagePct).toBeNull();
  });

  it('buildLiveContinueLearning skips deleted or unpublished items safely', () => {
    const items = buildLiveContinueLearning({
      materialProgress: [
        { material_id: 'm-deleted', progress_pct: 60, is_completed: false, last_accessed_at: '2027-01-12T00:00:00.000Z' },
        { material_id: 'm-pub', progress_pct: 75, is_completed: false, last_accessed_at: '2027-01-11T00:00:00.000Z' },
      ],
      materialsById: new Map([
        ['m-pub', { id: 'm-pub', title: 'Teaching Notes', paper_code: 'paper_1', status: 'published' }],
      ]),
      videoProgress: [
        { video_id: 'v-draft', opened_count: 1, is_completed: false, last_watched_at: '2027-01-13T00:00:00.000Z' },
      ],
      videosById: new Map([
        ['v-draft', { id: 'v-draft', title: 'Draft Video', paper_code: 'paper_2', status: 'draft' }],
      ]),
    });

    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('mat-m-pub');
  });
});
