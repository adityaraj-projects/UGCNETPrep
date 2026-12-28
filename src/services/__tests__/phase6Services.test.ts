import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('../../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
  requireSupabase: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  }),
}));

describe('Phase 6 Mock Examination Services (mocked Supabase client)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('startMockAttemptRpc invokes server-authoritative start_mock_attempt RPC and propagates window cutoff errors', async () => {
    const { startMockAttemptRpc } = await import('../mockAttemptService');

    mockRpc.mockResolvedValueOnce({
      data: {
        attempt: { id: 'att-1', status: 'in_progress', expires_at: '2026-12-20T12:00:00Z' },
        resumed: false,
      },
      error: null,
    });
    const res = await startMockAttemptRpc('mock-1');
    expect(mockRpc).toHaveBeenCalledWith('start_mock_attempt', {
      p_mock_test_id: 'mock-1',
      p_idempotency_key: expect.any(String),
    });
    expect(res.attempt.id).toBe('att-1');

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Mock test availability window has ended' },
    });
    await expect(startMockAttemptRpc('mock-expired')).rejects.toThrow(
      /availability window has ended/i,
    );
  });

  it('fetchMockAttemptDetail selects explicit review-answer and safe question & option columns', async () => {
    const { fetchMockAttemptDetail } = await import('../mockAttemptService');

    const selectedCols: Record<string, string> = {};
    mockRpc.mockResolvedValueOnce({
      data: [
        {
          question_id: 'q-1',
          source_section_id: null,
          sort_order: 1,
          snapshot_status: 'COMPLETE_IMMUTABLE_SNAPSHOT',
          question_type: 'single_correct',
          stem: 'Immutable snapshot stem',
          secondary_stem: null,
          passage_text: null,
          options_snapshot: [
            { id: 'opt-1', option_label: 'A', option_text: 'Choice A', sort_order: 1 },
          ],
          match_right_labels: null,
          marks: 2,
          negative_marks: 0,
          evaluation_mode: 'all_or_nothing',
        },
      ],
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'test_attempts') {
        return {
          select: () => ({
            eq: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'att-1',
                    mock_test_id: 'mock-1',
                    status: 'in_progress',
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'mock_tests') {
        return {
          select: () => ({
            eq: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'mock-1',
                    title: 'Paper I Mock',
                    positive_mark: 2,
                    negative_mark: 0.5,
                    negative_marking_enabled: true,
                    use_question_level_marking: false,
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'mock_test_sections') {
        return {
          select: () => ({
            eq: () => ({
              order: () => Promise.resolve({ data: [], error: null }),
            }),
          }),
        };
      }
      if (table === 'mock_test_questions') {
        return {
          select: () => ({
            eq: () => ({
              order: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'mtq-1',
                      mock_test_id: 'mock-1',
                      question_id: 'q-1',
                      section_id: null,
                      section_label: null,
                      sort_order: 1,
                      marks_override: null,
                      negative_marks_override: null,
                    },
                  ],
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'test_answers') {
        return {
          select: (cols: string) => {
            selectedCols.test_answers = cols;
            return {
              eq: () => Promise.resolve({ data: [], error: null }),
            };
          },
        };
      }
      if (table === 'questions') {
        return {
          select: (cols: string) => {
            selectedCols.questions = cols;
            return {
              in: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'q-1',
                      paper_id: 'p-1',
                      subject_id: null,
                      unit_id: null,
                      topic_id: null,
                      subtopic_id: null,
                      question_type: 'single_correct',
                      source_type: 'verified_practice',
                      stem: 'Sample stem',
                      secondary_stem: null,
                      passage_text: null,
                      difficulty_level: 'moderate',
                      marks: 2,
                      negative_marks: 0,
                      evaluation_mode: 'all_or_nothing',
                      numerical_tolerance: 0,
                      language: 'English',
                      source_reference: null,
                    },
                  ],
                  error: null,
                }),
            };
          },
        };
      }
      if (table === 'question_options') {
        return {
          select: (cols: string) => {
            selectedCols.question_options = cols;
            return {
              in: () => ({
                order: () =>
                  Promise.resolve({
                    data: [
                      {
                        id: 'opt-1',
                        question_id: 'q-1',
                        option_label: 'A',
                        option_text: 'Choice A',
                        sort_order: 1,
                      },
                    ],
                    error: null,
                  }),
              }),
            };
          },
        };
      }
      return {};
    });

    const bundle = await fetchMockAttemptDetail('att-1');
    expect(bundle.questions).toHaveLength(1);
    expect(mockRpc).toHaveBeenCalledWith('get_mock_attempt_presentation', {
      p_attempt_id: 'att-1',
    });
    expect(selectedCols.questions ?? '').not.toContain('explanation');
    expect(selectedCols.questions ?? '').not.toContain('verified_answer_key');
    expect(selectedCols.questions ?? '').not.toContain('numerical_tolerance');
    expect(selectedCols.question_options ?? '').not.toContain('is_correct');
    expect(selectedCols.question_options ?? '').not.toContain('match_pair_key');
    expect(selectedCols.test_answers).toBe(
      'question_id, submitted_answer, is_visited, is_answered, is_marked_for_review, is_correct, marks_awarded',
    );
  });

  it('saveMockAnswerRpc, submitMockAttemptRpc, and fetchMockAttemptReviewRpc respect server guards', async () => {
    const { saveMockAnswerRpc, submitMockAttemptRpc, fetchMockAttemptReviewRpc } = await import(
      '../mockAttemptService'
    );

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Attempt expired' },
    });
    await expect(
      saveMockAnswerRpc({
        attemptId: 'att-1',
        questionId: 'q-1',
        submittedAnswer: { selected_labels: ['A'] },
        isVisited: true,
        isAnswered: true,
        isMarkedForReview: false,
      }),
    ).rejects.toThrow(/Attempt expired/i);

    mockRpc.mockResolvedValueOnce({
      data: { already_submitted: true, status: 'submitted', total_score: 50 },
      error: null,
    });
    const sub = await submitMockAttemptRpc('att-1', false);
    expect(sub.already_submitted).toBe(true);

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Answer keys locked until scheduled window closes' },
    });
    await expect(fetchMockAttemptReviewRpc('att-1')).rejects.toThrow(/Answer keys locked/i);
  });

  it('cloneMockTestRpc clones locked mocks and updateMockTest propagates DB immutability lock error', async () => {
    const { cloneMockTestRpc, updateMockTest } = await import('../mockTestService');

    mockRpc.mockResolvedValueOnce({
      data: { id: 'mock-clone', title: 'Mock Copy', status: 'draft' },
      error: null,
    });
    const cloned = await cloneMockTestRpc('mock-locked', 'Mock Copy');
    expect(mockRpc).toHaveBeenCalledWith('clone_mock_test', {
      p_mock_test_id: 'mock-locked',
      p_new_title: 'Mock Copy',
    });
    expect(cloned.status).toBe('draft');

    mockFrom.mockImplementationOnce(() => ({
      update: () => ({
        eq: () => ({
          select: () => ({
            single: () =>
              Promise.resolve({
                data: null,
                error: {
                  message:
                    'Mock test has existing student attempts; scoring configuration is immutable. Clone this mock test instead.',
                },
              }),
          }),
        }),
      }),
    }));

    await expect(
      updateMockTest('mock-locked', {
        exam_cycle_id: '11111111-1111-4111-8111-111111111111',
        title: 'Edited Locked Mock',
        test_mode: 'paper_1',
        duration_minutes: 90,
        total_marks: 100,
        positive_mark: 2,
        negative_mark: 0,
        negative_marking_enabled: false,
        allow_section_switching: true,
        shuffle_questions: false,
        use_question_level_marking: false,
        schedule_mode: 'practice',
        answer_release_policy: 'on_submit',
        status: 'published',
      }),
    ).rejects.toThrow(/immutable/i);
  });

  it('listStudentMockAttempts preserves unavailable percentages and valid zero scores', async () => {
    const attempts = [
      {
        id: 'att-null',
        mock_test_id: 'mock-null',
        pattern_snapshot: { title: 'Unavailable score mock', test_mode: 'paper_1' },
        attempt_number: 1,
        status: 'submitted',
        started_at: '2026-12-01T10:00:00Z',
        submitted_at: '2026-12-01T11:00:00Z',
        total_score: 70,
        max_marks: 100,
        attempted_count: 40,
        correct_count: 28,
        incorrect_count: 12,
        unattempted_count: 10,
        accuracy_pct: 70,
        percentage_pct: null,
        time_spent_seconds: 3200,
        section_breakdown: [],
      },
      {
        id: 'att-zero',
        mock_test_id: 'mock-zero',
        pattern_snapshot: { title: 'Zero score mock', test_mode: 'paper_1' },
        attempt_number: 1,
        status: 'submitted',
        started_at: '2026-12-02T10:00:00Z',
        submitted_at: '2026-12-02T11:00:00Z',
        total_score: 0,
        max_marks: 100,
        attempted_count: 40,
        correct_count: 0,
        incorrect_count: 40,
        unattempted_count: 10,
        accuracy_pct: 0,
        percentage_pct: 0,
        time_spent_seconds: 3200,
        section_breakdown: [],
      },
    ];
    mockFrom.mockImplementation((table: string) => {
      if (table === 'test_attempts') {
        const query: any = {
          select: () => query,
          eq: () => query,
          order: () => query,
          limit: async () => ({ data: attempts, error: null }),
        };
        return query;
      }
      if (table === 'mock_tests') {
        return {
          select: () => ({
            in: async () => ({ data: [], error: null }),
          }),
        };
      }
      return {};
    });

    const { listStudentMockAttempts } = await import('../mockAttemptService');
    const results = await listStudentMockAttempts('student-1');

    expect(results.map((attempt) => attempt.percentagePct)).toEqual([null, 0]);
    expect(results[0].accuracyPct).toBe(70);
  });

  it('deterministicMockShuffle preserves section grouping and remains stable across reloads for the same attemptId', async () => {
    const { deterministicMockShuffle } = await import('../mockAttemptService');

    const input = [
      { id: 'q-a1', section_id: 'sec-1' },
      { id: 'q-a2', section_id: 'sec-1' },
      { id: 'q-a3', section_id: 'sec-1' },
      { id: 'q-a4', section_id: 'sec-1' },
      { id: 'q-b1', section_id: 'sec-2' },
      { id: 'q-b2', section_id: 'sec-2' },
      { id: 'q-b3', section_id: 'sec-2' },
      { id: 'q-b4', section_id: 'sec-2' },
    ];

    const run1 = deterministicMockShuffle(input, 'attempt-alpha');
    const run2 = deterministicMockShuffle(input, 'attempt-alpha');
    const runBeta = deterministicMockShuffle(input, 'attempt-beta');

    // Identical across page reloads for the same attempt seed
    expect(run1.map((x) => x.id)).toEqual(run2.map((x) => x.id));
    // Section grouping stays contiguous: first 4 belong to sec-1, last 4 to sec-2
    expect(run1.slice(0, 4).every((x) => x.section_id === 'sec-1')).toBe(true);
    expect(run1.slice(4, 8).every((x) => x.section_id === 'sec-2')).toBe(true);
    // Different attempt ID produces a different deterministic permutation
    expect(run1.map((x) => x.id)).not.toEqual(runBeta.map((x) => x.id));
  });

  it('maps mock paper analytics from paper_number and retains unresolved answer activity', async () => {
    const selectionsByTable: Record<string, string[]> = {};
    const dataByTable: Record<string, unknown[]> = {
      test_attempts: [
        {
          id: 'attempt-1',
          mock_test_id: 'mock-1',
          status: 'submitted',
          started_at: '2026-12-01T10:00:00Z',
          submitted_at: '2026-12-01T11:00:00Z',
          pattern_snapshot: { test_mode: 'full_length' },
        },
      ],
      mock_tests: [{ id: 'mock-1', test_mode: 'full_length', status: 'published' }],
      test_answers: [
        { attempt_id: 'attempt-1', question_id: 'q1', is_answered: true, is_correct: true, marks_awarded: 2, response_time_seconds: 30 },
        { attempt_id: 'attempt-1', question_id: 'q2', is_answered: true, is_correct: false, marks_awarded: 0, response_time_seconds: 30 },
        { attempt_id: 'attempt-1', question_id: 'q3', is_answered: true, is_correct: false, marks_awarded: 0, response_time_seconds: 30 },
        { attempt_id: 'attempt-1', question_id: 'q4', is_answered: true, is_correct: true, marks_awarded: 2, response_time_seconds: 30 },
      ],
      questions: [
        { id: 'q1', paper_id: 'p1', unit_id: null, topic_id: 't1' },
        { id: 'q2', paper_id: 'p2', unit_id: null, topic_id: 't1' },
        { id: 'q3', paper_id: 'invalid-number', unit_id: null, topic_id: 't1' },
        { id: 'q4', paper_id: 'unknown-subject-paper', unit_id: null, topic_id: 't1' },
      ],
      papers: [
        { id: 'p1', paper_number: 1 },
        { id: 'p2', paper_number: 2 },
        { id: 'invalid-number', paper_number: 7 },
      ],
      syllabus_units: [],
      syllabus_topics: [{ id: 't1', title: 'Topic 1' }],
    };
    mockFrom.mockImplementation((table: string) => {
      const rows = dataByTable[table] ?? [];
      const query: any = {
        select: (columns: string) => {
          selectionsByTable[table] = [...(selectionsByTable[table] ?? []), columns];
          return query;
        },
        eq: () => query,
        in: () => query,
        not: () => query,
        order: () => query,
        range: () => query,
        abortSignal: () => query,
        then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) =>
          Promise.resolve({ data: rows, count: rows.length, error: null }).then(resolve, reject),
      };
      return query;
    });

    const { listStudentMockAnswersWithMeta, listStudentMockAnswerMetrics } = await import('../mockAttemptService');
    const { computeMockAnalytics } = await import('../../lib/mockAnalytics');
    const answers = await listStudentMockAnswersWithMeta('student-1');
    const dashboardAnswers = await listStudentMockAnswerMetrics('student-1');

    expect(answers.map((answer) => answer.paperCode)).toEqual([
      'paper_1',
      'paper_2',
      null,
      null,
    ]);
    expect(dashboardAnswers.map((answer) => answer.paperCode)).toEqual([
      'paper_1',
      'paper_2',
      null,
      null,
    ]);
    expect(selectionsByTable.test_answers).toEqual([
      'attempt_id, question_id, is_answered, is_correct, marks_awarded, response_time_seconds',
      'attempt_id, question_id, is_answered, is_correct, marks_awarded, response_time_seconds',
    ]);
    expect(selectionsByTable.test_answers?.some((columns) => columns.includes('submitted_answer'))).toBe(
      false,
    );

    const summary = computeMockAnalytics({
      attempts: [
        {
          attemptId: 'attempt-1',
          mockTestId: 'mock-1',
          mockTitle: 'Mock 1',
          testMode: 'full_length',
          attemptNumber: 1,
          status: 'submitted',
          startedAt: '2026-12-01T10:00:00Z',
          submittedAt: '2026-12-01T11:00:00Z',
          totalScore: 4,
          maxMarks: 8,
          attemptedCount: 4,
          correctCount: 2,
          incorrectCount: 2,
          unattemptedCount: 0,
          accuracyPct: 50,
          percentagePct: 50,
          timeSpentSeconds: 120,
          sectionBreakdown: [],
        },
      ],
      answers,
    });
    expect(summary.averageTimePerQuestionSec).toBe(30);
    expect(summary.paperPerformance.map((paper) => paper.paperLabel).sort()).toEqual([
      'Paper 1',
      'Paper 2',
    ]);
  });

  it('selects submitted_at and excludes mock answer metrics with missing or invalid timestamps', async () => {
    const selectedCols = new Map<string, string>();
    const rowsByTable: Record<string, unknown[]> = {
      test_attempts: [
        {
          id: 'attempt-valid',
          mock_test_id: 'mock-valid',
          status: 'submitted',
          submitted_at: '2026-12-01T11:00:00Z',
          started_at: '2026-12-01T10:00:00Z',
          pattern_snapshot: { test_mode: 'paper_1' },
        },
        {
          id: 'attempt-missing',
          mock_test_id: 'mock-missing',
          status: 'submitted',
          submitted_at: null,
          started_at: '2026-12-02T10:00:00Z',
          pattern_snapshot: { test_mode: 'paper_1' },
        },
        {
          id: 'attempt-invalid',
          mock_test_id: 'mock-invalid',
          status: 'auto_submitted',
          submitted_at: 'not-a-date',
          started_at: '2026-12-03T10:00:00Z',
          pattern_snapshot: { test_mode: 'paper_1' },
        },
      ],
      mock_tests: [
        { id: 'mock-valid', test_mode: 'paper_1', status: 'published' },
        { id: 'mock-missing', test_mode: 'paper_1', status: 'published' },
        { id: 'mock-invalid', test_mode: 'paper_1', status: 'published' },
      ],
      test_answers: [
        { attempt_id: 'attempt-valid', question_id: 'q-valid', is_answered: true, is_correct: true, marks_awarded: 2, response_time_seconds: 30 },
        { attempt_id: 'attempt-missing', question_id: 'q-missing', is_answered: true, is_correct: true, marks_awarded: 2, response_time_seconds: 999 },
        { attempt_id: 'attempt-invalid', question_id: 'q-invalid', is_answered: true, is_correct: true, marks_awarded: 2, response_time_seconds: 999 },
      ],
      questions: ['q-valid', 'q-missing', 'q-invalid'].map((id) => ({
        id,
        paper_id: 'paper-1',
        unit_id: null,
        topic_id: null,
      })),
      papers: [{ id: 'paper-1', paper_number: 1 }],
      syllabus_units: [],
      syllabus_topics: [],
    };

    mockFrom.mockImplementation((table: string) => {
      const query: any = {
        select: (columns: string) => {
          selectedCols.set(table, columns);
          return query;
        },
        eq: () => query,
        in: () => query,
        not: () => query,
        order: () => query,
        range: () => query,
        abortSignal: () => query,
        then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) =>
          Promise.resolve({ data: rowsByTable[table] ?? [], count: (rowsByTable[table] ?? []).length, error: null }).then(resolve, reject),
      };
      return query;
    });

    const { listStudentMockAnswerMetrics } = await import('../mockAttemptService');
    const metrics = await listStudentMockAnswerMetrics('student-1');

    expect(selectedCols.get('test_attempts')).toBe(
      'id, mock_test_id, status, submitted_at, pattern_snapshot',
    );
    expect(selectedCols.get('test_attempts')).not.toContain('started_at');
    expect(metrics).toHaveLength(1);
    expect(metrics[0]).toMatchObject({
      attemptId: 'attempt-valid',
      timestampIso: '2026-12-01T11:00:00Z',
    });
  });
});
