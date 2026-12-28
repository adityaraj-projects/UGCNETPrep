import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.fn();
const mockRpc = vi.fn();
const mockFunctionsInvoke = vi.fn();

vi.mock('../../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
    storage: { from: vi.fn() },
    functions: { invoke: (...args: unknown[]) => mockFunctionsInvoke(...args) },
  },
  requireSupabase: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
    storage: { from: vi.fn() },
    functions: { invoke: (...args: unknown[]) => mockFunctionsInvoke(...args) },
  }),
}));

describe('Stage 4 Frontend Cutover Security Contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes logAdminActivity to closed PROP-RET-01 vocabulary without free-text PII', async () => {
    const { logAdminActivity } = await import('../adminService');
    const inserted: Record<string, unknown>[] = [];
    mockFrom.mockImplementation((table: string) => {
      if (table === 'admin_activity_logs') {
        return {
          insert: (payload: Record<string, unknown>) => {
            inserted.push(payload);
            return Promise.resolve({ error: null });
          },
        };
      }
      return {};
    });

    await logAdminActivity({
      actorId: 'admin-1',
      actorRole: 'admin',
      action: 'created',
      entityType: 'exam_cycles',
      entityId: 'cycle-1',
      summary: 'Sensitive user-typed string should never be stored raw',
    });

    expect(inserted[0]).toEqual({
      actor_id: 'admin-1',
      actor_role: 'admin',
      action: 'create_record',
      entity_type: 'exam_cycle',
      entity_id: 'cycle-1',
      summary: 'CONTENT_CREATED',
      metadata: { action_code: 'CREATE_RECORD' },
    });
  });

  it('enforces PROP-LIM-01 <= 200 per RPC call when paginating admin questions', async () => {
    const { listAdminBankQuestions } = await import('../questionBankService');

    const fakePage = (count: number) =>
      Array.from({ length: count }, (_, idx) => ({
        id: `q-${idx}`,
        question_bank_id: null,
        exam_cycle_id: null,
        paper_id: 'paper-1',
        subject_id: null,
        unit_id: null,
        topic_id: null,
        subtopic_id: null,
        question_type: 'single_correct',
        source_type: 'verified_practice',
        stem: `Stem ${idx}`,
        secondary_stem: null,
        passage_text: null,
        match_right_labels: null,
        difficulty_level: 'moderate',
        marks: 2,
        negative_marks: 0,
        evaluation_mode: 'all_or_nothing',
        numerical_tolerance: 0,
        explanation: null,
        duplicated_from_id: null,
        language: 'English',
        source_reference: null,
        verification_status: 'verified_official',
        status: 'published',
        created_by: null,
        created_at: '',
        updated_at: '',
        options: [],
        answer_key: null,
        pyq: null,
      }));

    mockRpc
      .mockResolvedValueOnce({ data: fakePage(200), error: null })
      .mockResolvedValueOnce({ data: fakePage(50), error: null });

    const rows = await listAdminBankQuestions({ limit: 300 });
    expect(rows).toHaveLength(250);
    expect(mockRpc).toHaveBeenNthCalledWith(
      1,
      'admin_list_questions_with_keys',
      expect.objectContaining({ p_limit: 200, p_offset: 0 }),
    );
    expect(mockRpc).toHaveBeenNthCalledWith(
      2,
      'admin_list_questions_with_keys',
      expect.objectContaining({ p_limit: 100, p_offset: 200 }),
    );
  });

  it('calls exact 5-arg save_practice_answer, commit_practice_answer, and 8-arg save_mock_answer RPCs', async () => {
    const { savePracticeAnswerRpc, commitPracticeAnswerRpc } = await import(
      '../practiceSessionService'
    );
    const { saveMockAnswerRpc } = await import('../mockAttemptService');

    mockRpc.mockResolvedValue({ data: { saved: true, is_correct: true, marks_awarded: 2 }, error: null });

    await savePracticeAnswerRpc({
      sessionId: 'sess-1',
      questionId: 'q-1',
      submittedAnswer: { selected_labels: ['B'] },
      isMarkedForReview: true,
      responseTimeSeconds: 12,
    });
    expect(mockRpc).toHaveBeenCalledWith('save_practice_answer', {
      p_session_id: 'sess-1',
      p_question_id: 'q-1',
      p_submitted_answer: { selected_labels: ['B'] },
      p_is_marked_for_review: true,
      p_response_time_seconds: 12,
    });

    await commitPracticeAnswerRpc({
      sessionId: 'sess-1',
      questionId: 'q-1',
      submittedAnswer: { selected_labels: ['B'] },
      responseTimeSeconds: 15,
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'commit_practice_answer',
      expect.objectContaining({
        p_session_id: 'sess-1',
        p_question_id: 'q-1',
        p_idempotency_key: expect.any(String),
      }),
    );

    await saveMockAnswerRpc({
      attemptId: 'att-1',
      questionId: 'q-1',
      submittedAnswer: { selected_labels: ['A'] },
      isVisited: true,
      isMarkedForReview: false,
      responseTimeSeconds: 8,
      currentSectionId: 'sec-1',
      currentQuestionIndex: 0,
    });
    expect(mockRpc).toHaveBeenCalledWith('save_mock_answer', {
      p_attempt_id: 'att-1',
      p_question_id: 'q-1',
      p_submitted_answer: { selected_labels: ['A'] },
      p_is_visited: true,
      p_is_marked_for_review: false,
      p_response_time_seconds: 8,
      p_current_section_id: 'sec-1',
      p_current_question_index: 0,
    });
  });

  it('routes mock authoring, status updates, and archival through Stage 4 RPCs', async () => {
    const {
      adminSaveMockBundleRpc,
      updateMockTestMetadataStatus,
      deleteMockTest,
    } = await import('../mockTestService');

    mockRpc.mockResolvedValue({ data: { id: 'mock-1', status: 'archived' }, error: null });

    await adminSaveMockBundleRpc({
      mockId: 'mock-1',
      mockMeta: {
        exam_cycle_id: 'cycle-1',
        title: 'Paper I Full Mock',
        test_mode: 'paper_1',
        duration_minutes: 60,
        total_marks: 100,
        positive_mark: 2,
        negative_mark: 0,
        negative_marking_enabled: false,
        allow_section_switching: true,
        shuffle_questions: false,
        use_question_level_marking: false,
        schedule_mode: 'practice',
        answer_release_policy: 'on_submit',
        status: 'draft',
      },
      sections: [{ title: 'Sec 1', sort_order: 1, questionIds: ['q-1'] }],
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_save_mock_bundle',
      expect.objectContaining({
        p_mock_id: 'mock-1',
        p_idempotency_key: expect.any(String),
      }),
    );

    await updateMockTestMetadataStatus('mock-1', { status: 'published' });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_set_mock_status',
      expect.objectContaining({
        p_mock_id: 'mock-1',
        p_new_status: 'published',
        p_idempotency_key: expect.any(String),
      }),
    );

    await deleteMockTest('mock-1');
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_archive_mock',
      expect.objectContaining({
        p_mock_id: 'mock-1',
        p_idempotency_key: expect.any(String),
      }),
    );
  });
});
