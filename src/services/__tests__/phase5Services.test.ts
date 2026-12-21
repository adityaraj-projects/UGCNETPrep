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

describe('Phase 5 Question Bank & Practice Engine Services (mocked client)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('duplicateBankQuestion clones question fields, options, and protected answer key as draft', async () => {
    const { duplicateBankQuestion } = await import('../questionBankService');

    const insertedPayloads: Record<string, unknown>[] = [];
    mockFrom.mockImplementation((table: string) => {
      if (table === 'questions') {
        return {
          insert: (payload: Record<string, unknown>) => {
            insertedPayloads.push(payload);
            return {
              select: () => ({
                single: () =>
                  Promise.resolve({
                    data: { ...payload, id: 'q-cloned' },
                    error: null,
                  }),
              }),
            };
          },
        };
      }
      if (table === 'question_options') {
        return {
          insert: (rows: unknown[]) => ({
            select: () => Promise.resolve({ data: rows, error: null }),
          }),
        };
      }
      if (table === 'question_answer_keys') {
        return {
          insert: (payload: Record<string, unknown>) => ({
            select: () => ({
              single: () => Promise.resolve({ data: payload, error: null }),
            }),
          }),
        };
      }
      return {};
    });

    const cloned = await duplicateBankQuestion(
      {
        question: {
          id: 'q-orig',
          question_bank_id: null,
          exam_cycle_id: null,
          paper_id: 'paper-1',
          subject_id: null,
          unit_id: 'u1',
          topic_id: 't1',
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Original stem text',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'moderate',
          marks: 2,
          negative_marks: 0,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          explanation: 'Explanation',
          language: 'English',
          source_reference: null,
          verification_status: 'under_review',
          status: 'published',
          duplicated_from_id: null,
          created_by: null,
          created_at: '',
          updated_at: '',
        },
        options: [
          {
            id: 'opt-1',
            question_id: 'q-orig',
            option_label: 'A',
            option_text: 'Alpha',
            match_pair_key: null,
            is_correct: false,
            sort_order: 1,
            created_at: '',
            updated_at: '',
          },
        ],
        answerKey: {
          question_id: 'q-orig',
          correct_option_labels: ['A'],
          structured_answer: {},
          explanation: 'Explanation',
          verified_answer_key: 'A',
          created_at: '',
          updated_at: '',
        },
      },
      'admin-1',
    );

    expect(cloned.question.id).toBe('q-cloned');
    expect(insertedPayloads[0]).toMatchObject({
      status: 'draft',
      duplicated_from_id: 'q-orig',
    });
  });

  it('bulkImportBankQuestionsWithAudit invokes atomic RPC with error rows and audit summary', async () => {
    const { bulkImportBankQuestionsWithAudit } = await import('../questionBankService');

    mockRpc.mockResolvedValueOnce({
      data: {
        job_id: 'job-atomic-1',
        imported_count: 1,
        invalid_count: 1,
        duplicate_count: 1,
        status: 'partial',
      },
      error: null,
    });

    const summary = await bulkImportBankQuestionsWithAudit({
      actorId: 'admin-1',
      format: 'json',
      paperId: '11111111-1111-4111-8111-111111111111',
      sourceType: 'verified_practice',
      previewRows: [
        {
          rowNumber: 1,
          status: 'valid',
          rawSummary: 'Valid newly imported UGC NET practice question',
          errors: [],
          parsed: {
            stem: 'Valid newly imported UGC NET practice question',
            question_type: 'single_correct',
            difficulty_level: 'advanced_jrf',
            evaluation_mode: 'partial_credit',
            marks: 2,
            negative_marks: 0,
            language: 'English',
            verification_status: 'verified_official',
            options: [
              { option_label: 'A', option_text: 'Opt 1' },
              { option_label: 'B', option_text: 'Opt 2' },
            ],
            correct_option_labels: ['A'],
          },
        },
        {
          rowNumber: 2,
          status: 'duplicate',
          rawSummary: 'Duplicate existing stem in bank',
          errors: ['Duplicate question stem detected'],
        },
        {
          rowNumber: 3,
          status: 'invalid',
          rawSummary: 'Too',
          errors: ['Stem too short'],
        },
      ],
    });

    expect(mockRpc).toHaveBeenCalledWith(
      'bulk_import_bank_questions',
      expect.objectContaining({
        p_target_paper_id: '11111111-1111-4111-8111-111111111111',
        p_format: 'json',
        p_source_type: 'verified_practice',
        p_total_rows: 3,
        p_duplicate_count: 1,
        p_invalid_count: 1,
      }),
    );
    expect(summary.jobId).toBe('job-atomic-1');
    expect(summary.importedCount).toBe(1);
    expect(summary.duplicateCount).toBe(1);
    expect(summary.invalidCount).toBe(1);
  });

  it('createPracticeSession queries safe question columns without answer keys and inserts session links', async () => {
    const { createPracticeSession } = await import('../practiceSessionService');

    let selectedCols = '';
    mockFrom.mockImplementation((table: string) => {
      if (table === 'questions') {
        const chain = {
          select: (cols: string) => {
            selectedCols = cols;
            return chain;
          },
          eq: () => chain,
          in: () => chain,
          limit: () =>
            Promise.resolve({
              data: [
                { id: 'q1', marks: 2 },
                { id: 'q2', marks: 2 },
              ],
              error: null,
            }),
        };
        return chain;
      }
      if (table === 'practice_sessions') {
        return {
          insert: (payload: Record<string, unknown>) => ({
            select: () => ({
              single: () => Promise.resolve({ data: { id: 'sess-1', ...payload }, error: null }),
            }),
          }),
        };
      }
      if (table === 'practice_session_questions') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }
      return {};
    });

    const session = await createPracticeSession({
      userId: 'student-1',
      mode: 'topic',
      title: 'Research Ethics Set',
      topicIds: ['topic-1'],
      questionCount: 5,
      isTimed: true,
      timeLimitSeconds: 600,
      revealPolicy: 'on_submit',
    });

    expect(session.id).toBe('sess-1');
    expect(selectedCols).not.toContain('correct_option_labels');
    expect(selectedCols).not.toContain('structured_answer');
  });

  it('savePracticeAnswerRpc, submitPracticeSessionRpc (idempotent), and review RPC delegate safely to Postgres', async () => {
    const {
      savePracticeAnswerRpc,
      submitPracticeSessionRpc,
      fetchPracticeSessionReviewRpc,
      upsertQuestionBookmark,
    } = await import('../practiceSessionService');

    mockRpc
      .mockResolvedValueOnce({ error: { message: 'Practice session timer has expired' } })
      .mockResolvedValueOnce({
        data: {
          session_id: 'sess-1',
          already_submitted: true,
          total_questions: 10,
          attempted_count: 8,
          correct_count: 6,
          incorrect_count: 2,
          unattempted_count: 2,
          marks_obtained: 12,
          max_marks: 20,
          accuracy_pct: 75,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: [
          {
            question_id: 'q1',
            correct_option_labels: ['B'],
            structured_answer: {},
            explanation: 'Grounded explanation',
            verified_answer_key: 'B',
          },
        ],
        error: null,
      });

    await expect(
      savePracticeAnswerRpc({
        sessionId: 'sess-1',
        questionId: 'q1',
        submittedAnswer: { selected_labels: ['A'] },
        isAnswered: true,
        isMarkedForReview: false,
      }),
    ).rejects.toThrow(/timer has expired/i);

    const submitRes = await submitPracticeSessionRpc('sess-1', 120);
    expect(submitRes.already_submitted).toBe(true);
    expect(submitRes.accuracy_pct).toBe(75);

    const reviews = await fetchPracticeSessionReviewRpc('sess-1');
    expect(reviews[0].correct_option_labels).toEqual(['B']);

    mockFrom.mockReturnValue({
      upsert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: { user_id: 'student-1', question_id: 'q1', is_bookmarked: true },
              error: null,
            }),
        }),
      }),
    });

    const bm = await upsertQuestionBookmark({
      userId: 'student-1',
      questionId: 'q1',
      isBookmarked: true,
    });
    expect(bm.user_id).toBe('student-1');
  });

  it('hardens ISSUE-3, ISSUE-9, ISSUE-11, ISSUE-12, and ISSUE-14 across services', async () => {
    const { updateBankQuestion, updateQuestionStatus } = await import('../questionBankService');
    const {
      pausePracticeSession,
      resumePracticeSession,
      fetchPracticeSessionDetail,
      listStudentPracticeAnswersWithMeta,
    } = await import('../practiceSessionService');
    const { listAdminPyqs, listStudentPyqs } = await import('../pyqService');

    // ISSUE-14: updateBankQuestion downgrades unverified ai_generated_draft from published -> review
    let updatedQPayload: Record<string, unknown> | null = null;
    mockFrom.mockImplementation((table: string) => {
      if (table === 'questions') {
        return {
          update: (p: Record<string, unknown>) => {
            updatedQPayload = p;
            return { eq: () => Promise.resolve({ error: null }) };
          },
          select: (cols: string) => ({
            eq: () => ({
              order: () => Promise.resolve({ data: [], error: null, cols }),
            }),
            order: () => Promise.resolve({ data: [], error: null, cols }),
          }),
        };
      }
      if (table === 'question_options') {
        return {
          delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
          insert: () => Promise.resolve({ error: null }),
          select: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
        };
      }
      if (table === 'question_answer_keys') {
        return {
          upsert: () => Promise.resolve({ error: null }),
          select: () => Promise.resolve({ data: [], error: null }),
        };
      }
      if (table === 'previous_year_questions') {
        return {
          select: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
        };
      }
      return {};
    });

    await updateBankQuestion('q-ai-1', {
      paper_id: 'p1',
      source_type: 'ai_generated_draft',
      question_type: 'single_correct',
      stem: 'Draft AI stem text',
      difficulty_level: 'moderate',
      marks: 2,
      negative_marks: 0,
      evaluation_mode: 'all_or_nothing',
      numerical_tolerance: 0,
      language: 'English',
      verification_status: 'under_review',
      status: 'published',
      options: [],
      correct_option_labels: ['A'],
    });
    expect(updatedQPayload).toMatchObject({ status: 'review', explanation: null });

    await expect(
      updateQuestionStatus('q-ai-1', 'published', {
        sourceType: 'ai_generated_draft',
        verificationStatus: 'under_review',
      }),
    ).rejects.toThrow(/must be reviewed and verified/i);

    // ISSUE-3: Admin/Student PYQ readers exclude explanation, is_correct, verified_answer_key from public tables
    const publicSelectCalls: { table: string; cols: string }[] = [];
    mockFrom.mockImplementation((table: string) => {
      const chain = {
        select: (cols: string) => {
          if (table !== 'question_answer_keys') {
            publicSelectCalls.push({ table, cols });
          }
          return chain;
        },
        eq: () => chain,
        order: () => Promise.resolve({ data: [], error: null }),
      };
      return chain;
    });
    await listAdminPyqs();
    await listStudentPyqs();
    expect(publicSelectCalls.some((c) => c.cols === '*')).toBe(false);
    expect(
      publicSelectCalls.every(
        (c) =>
          !c.cols.includes('is_correct') &&
          !c.cols.includes('verified_answer_key') &&
          !c.cols.includes('explanation') &&
          !c.cols.includes('match_pair_key'),
      ),
    ).toBe(true);

    // ISSUE-9: pause/resume call server-authoritative RPCs without trusting client clocks
    mockRpc
      .mockResolvedValueOnce({ data: { id: 'sess-1', status: 'paused' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'sess-1', status: 'active' }, error: null });
    const paused = await pausePracticeSession('sess-1');
    const resumed = await resumePracticeSession('sess-1');
    expect(paused.status).toBe('paused');
    expect(resumed.status).toBe('active');
    expect(mockRpc).toHaveBeenCalledWith('pause_practice_session', { p_session_id: 'sess-1' });
    expect(mockRpc).toHaveBeenCalledWith('resume_practice_session', { p_session_id: 'sess-1' });

    // ISSUE-11: fetchPracticeSessionDetail merges practice_session_questions.is_marked_for_review
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return {
          select: () => ({
            eq: () => ({
              single: () => Promise.resolve({ data: { id: 'sess-1', status: 'active' }, error: null }),
            }),
          }),
        };
      }
      if (table === 'practice_session_questions') {
        return {
          select: () => ({
            eq: () => ({
              order: () =>
                Promise.resolve({
                  data: [{ question_id: 'q-rev', is_marked_for_review: true, sort_order: 1 }],
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'practice_session_answers') {
        return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
      }
      if (table === 'questions' || table === 'question_options') {
        return {
          select: () => ({
            in: () => Promise.resolve({ data: [], error: null }),
          }),
        };
      }
      return { select: () => ({ in: () => ({ order: () => Promise.resolve({ data: [], error: null }) }) }) };
    });
    // Ensure option select chain with .in().order() also works
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return {
          select: () => ({
            eq: () => ({
              single: () => Promise.resolve({ data: { id: 'sess-1', status: 'active' }, error: null }),
            }),
          }),
        };
      }
      if (table === 'practice_session_questions') {
        return {
          select: () => ({
            eq: () => ({
              order: () =>
                Promise.resolve({
                  data: [{ question_id: 'q-rev', is_marked_for_review: true, sort_order: 1 }],
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'practice_session_answers') {
        return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
      }
      if (table === 'questions') {
        return {
          select: () => ({
            in: () => Promise.resolve({ data: [{ id: 'q-rev', paper_id: 'p1', question_type: 'single_correct', stem: 'S', marks: 2, negative_marks: 0 }], error: null }),
          }),
        };
      }
      if (table === 'question_options') {
        return {
          select: () => ({
            in: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
          }),
        };
      }
      return {};
    });

    const detail = await fetchPracticeSessionDetail('sess-1');
    expect(detail.questionReviewFlags['q-rev']).toBe(true);

    // ISSUE-12: listStudentPracticeAnswersWithMeta filters by submitted/expired sessions only
    let queriedSessionStatuses: unknown = null;
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return {
          select: () => ({
            eq: () => ({
              in: (_col: string, statuses: string[]) => {
                queriedSessionStatuses = statuses;
                return Promise.resolve({ data: [], error: null });
              },
            }),
          }),
        };
      }
      return {};
    });
    const emptyAnalytics = await listStudentPracticeAnswersWithMeta('student-1');
    expect(emptyAnalytics).toEqual([]);
    expect(queriedSessionStatuses).toEqual(['submitted', 'expired']);
  });

  it('maps practice answer paper totals only from valid paper numbers and retains unresolved answers overall', async () => {
    const { listStudentPracticeAnswersWithMeta } = await import('../practiceSessionService');
    const { computePracticeAnalytics } = await import('../../lib/practiceAnalytics');
    const resultByTable: Record<string, unknown[]> = {
      practice_sessions: [{ id: 'session-1' }],
      practice_session_answers: [
        { question_id: 'q1', is_correct: true, answered_at: '2026-12-01T10:00:00Z' },
        { question_id: 'q2', is_correct: false, answered_at: '2026-12-01T10:01:00Z' },
        { question_id: 'q3', is_correct: false, answered_at: '2026-12-01T10:02:00Z' },
        { question_id: 'q4', is_correct: true, answered_at: '2026-12-01T10:03:00Z' },
      ],
      questions: [
        { id: 'q1', paper_id: 'p1', unit_id: null, topic_id: 't1', difficulty_level: 'moderate', question_type: 'single_correct', marks: 2 },
        { id: 'q2', paper_id: 'p2', unit_id: null, topic_id: 't1', difficulty_level: 'moderate', question_type: 'single_correct', marks: 2 },
        { id: 'q3', paper_id: 'invalid-number', unit_id: null, topic_id: 't1', difficulty_level: 'moderate', question_type: 'single_correct', marks: 2 },
        { id: 'q4', paper_id: 'unknown-subject-paper', unit_id: null, topic_id: 't1', difficulty_level: 'moderate', question_type: 'single_correct', marks: 2 },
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
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        not: () => chain,
        then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) =>
          Promise.resolve({ data: resultByTable[table] ?? [], error: null }).then(resolve, reject),
      };
      return chain;
    });

    const answers = await listStudentPracticeAnswersWithMeta('student-1');
    const summary = computePracticeAnalytics({ totalSessions: 1, answers });

    expect(answers.map((answer) => answer.paperCode)).toEqual([
      'paper_1',
      'paper_2',
      null,
      null,
    ]);
    expect(summary.totalAttempted).toBe(4);
    expect(summary.accuracyPct).toBe(50);
    expect(summary.byPaper.map((bucket) => bucket.key).sort()).toEqual(['paper_1', 'paper_2']);
    expect(summary.byTopic[0]).toMatchObject({ attempted: 4, correct: 2 });
  });

  it('uses only valid answered_at values for practice analytics and never selects updated_at', async () => {
    const { listStudentPracticeAnswersWithMeta } = await import('../practiceSessionService');
    const { computePracticeAnalytics } = await import('../../lib/practiceAnalytics');
    const selectedCols = new Map<string, string>();
    const resultByTable: Record<string, unknown[]> = {
      practice_sessions: [{ id: 'session-1' }],
      practice_session_answers: [
        {
          question_id: 'q-valid',
          is_correct: true,
          marks_awarded: 2,
          answered_at: '2026-12-01T10:00:00Z',
          updated_at: '2026-12-03T10:00:00Z',
        },
        {
          question_id: 'q-missing',
          is_correct: false,
          marks_awarded: 0,
          answered_at: null,
          updated_at: '2026-12-02T10:00:00Z',
        },
        {
          question_id: 'q-invalid',
          is_correct: false,
          marks_awarded: 0,
          answered_at: 'not-a-date',
          updated_at: '2026-12-02T11:00:00Z',
        },
      ],
      questions: ['q-valid', 'q-missing', 'q-invalid'].map((id) => ({
        id,
        paper_id: 'p1',
        unit_id: null,
        topic_id: 't1',
        difficulty_level: 'moderate',
        question_type: 'single_correct',
        marks: 2,
      })),
      papers: [{ id: 'p1', paper_number: 1 }],
      syllabus_units: [],
      syllabus_topics: [{ id: 't1', title: 'Topic 1' }],
    };

    mockFrom.mockImplementation((table: string) => {
      const chain: any = {
        select: (columns: string) => {
          selectedCols.set(table, columns);
          return chain;
        },
        eq: () => chain,
        in: () => chain,
        not: () => chain,
        then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) =>
          Promise.resolve({ data: resultByTable[table] ?? [], error: null }).then(resolve, reject),
      };
      return chain;
    });

    const answers = await listStudentPracticeAnswersWithMeta('student-1');
    const summary = computePracticeAnalytics({ totalSessions: 1, answers });

    expect(selectedCols.get('practice_session_answers')).toBe(
      'question_id, is_correct, marks_awarded, answered_at',
    );
    expect(selectedCols.get('practice_session_answers')).not.toContain('updated_at');
    expect(answers).toHaveLength(1);
    expect(answers[0].answeredAt).toBe('2026-12-01T10:00:00.000Z');
    expect(summary.dailyActivity).toEqual([
      { date: '2026-12-01', attempted: 1, accuracyPct: 100 },
    ]);
  });
});
