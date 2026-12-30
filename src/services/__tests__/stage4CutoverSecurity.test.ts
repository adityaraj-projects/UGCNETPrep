import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.fn();
const mockRpc = vi.fn();
const mockStorageFrom = vi.fn();
const mockFunctionsInvoke = vi.fn();

vi.mock('../../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
    storage: { from: (...args: unknown[]) => mockStorageFrom(...args) },
    functions: { invoke: (...args: unknown[]) => mockFunctionsInvoke(...args) },
  },
  requireSupabase: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
    storage: { from: (...args: unknown[]) => mockStorageFrom(...args) },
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

    await updateMockTestMetadataStatus('mock-1', {
      answer_release_policy: 'manual_release',
      answers_released_at: '2026-12-30T10:00:00Z',
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_release_mock_answers',
      expect.objectContaining({
        p_mock_id: 'mock-1',
        p_answer_release_policy: 'manual_release',
        p_answers_released_at: '2026-12-30T10:00:00Z',
        p_clear_released_at: false,
        p_idempotency_key: expect.any(String),
      }),
    );

    await updateMockTestMetadataStatus('mock-1', {
      answers_released_at: null,
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_release_mock_answers',
      expect.objectContaining({
        p_mock_id: 'mock-1',
        p_answer_release_policy: null,
        p_answers_released_at: null,
        p_clear_released_at: true,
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

  it('routes question bank creation and study material CRUD cleanly through hardened RPCs (B3-F01 / B3-F04)', async () => {
    const { createQuestionBank } = await import('../questionBankService');
    const { createStudyMaterial, updateStudyMaterial, deleteStudyMaterial } = await import('../materialService');

    mockRpc.mockResolvedValue({
      data: { id: 'rec-1', status: 'draft', storage_path: 'papers/paper-1/notes.pdf' },
      error: null,
    });

    await createQuestionBank({
      paper_id: 'paper-1',
      title: 'Paper 1 Core Bank',
      status: 'draft',
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_create_question_bank',
      expect.objectContaining({
        p_paper_id: 'paper-1',
        p_title: 'Paper 1 Core Bank',
        p_idempotency_key: expect.any(String),
      }),
    );

    await createStudyMaterial({
      paper_id: 'paper-1',
      title: 'Research Notes PDF',
      material_type: 'pdf_notes',
      storage_path: 'papers/paper-1/notes.pdf',
      created_by: 'spoofed-actor-ignored',
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_save_study_material',
      expect.objectContaining({
        p_material_id: null,
        p_payload: expect.not.objectContaining({ created_by: 'spoofed-actor-ignored' }),
        p_idempotency_key: expect.any(String),
      }),
    );

    await updateStudyMaterial('mat-1', { status: 'published' });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_save_study_material',
      expect.objectContaining({
        p_material_id: 'mat-1',
        p_payload: { status: 'published' },
        p_idempotency_key: expect.any(String),
      }),
    );

    const mockRemove = vi.fn().mockResolvedValue({ error: null });
    mockStorageFrom.mockReturnValue({ remove: mockRemove });
    await deleteStudyMaterial({
      id: 'mat-1',
      paper_id: 'paper-1',
      category_id: null,
      unit_id: null,
      topic_id: null,
      exam_cycle_id: null,
      subject_id: null,
      subtopic_id: null,
      title: 'Research Notes PDF',
      description: null,
      material_type: 'pdf_notes',
      file_type: 'pdf',
      file_size_bytes: 120,
      language: 'English',
      total_pages: null,
      storage_path: 'papers/paper-1/notes.pdf',
      external_url: null,
      is_downloadable: true,
      visibility: 'authenticated',
      status: 'draft',
      created_by: null,
      created_at: '2026-12-30T00:00:00Z',
      updated_at: '2026-12-30T00:00:00Z',
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_delete_study_material',
      expect.objectContaining({
        p_material_id: 'mat-1',
        p_idempotency_key: expect.any(String),
      }),
    );
    expect(mockRemove).toHaveBeenCalledWith(['papers/paper-1/notes.pdf']);

    // Retry reuses original p_idempotency_key after storage failure and marks cleanup queue complete on success
    mockRpc.mockClear();
    mockRpc.mockResolvedValue({
      data: {
        deleted: true,
        id: 'mat-retry',
        storage_path: 'papers/paper-1/retry.pdf',
        cleanup_queue_id: 'queue-1',
      },
      error: null,
    });
    const mockRetryRemove = vi
      .fn()
      .mockResolvedValueOnce({ error: { message: 'Temporary storage 503' } })
      .mockResolvedValueOnce({ error: null });
    mockStorageFrom.mockReturnValue({ remove: mockRetryRemove });

    const retryRow = {
      id: 'mat-retry',
      paper_id: 'paper-1',
      category_id: null,
      unit_id: null,
      topic_id: null,
      exam_cycle_id: null,
      subject_id: null,
      subtopic_id: null,
      title: 'Retry PDF',
      description: null,
      material_type: 'pdf_notes' as const,
      file_type: 'pdf',
      file_size_bytes: 120,
      language: 'English',
      total_pages: null,
      storage_path: 'papers/paper-1/retry.pdf',
      external_url: null,
      is_downloadable: true,
      visibility: 'authenticated' as const,
      status: 'draft' as const,
      created_by: null,
      created_at: '2026-12-30T00:00:00Z',
      updated_at: '2026-12-30T00:00:00Z',
    };

    await expect(deleteStudyMaterial(retryRow)).rejects.toThrow(/Temporary storage 503/);
    const firstArgs = mockRpc.mock.calls[0]?.[1] as { p_idempotency_key: string } | undefined;
    const firstKey = firstArgs?.p_idempotency_key;

    await expect(deleteStudyMaterial(retryRow)).resolves.toBeUndefined();
    const secondArgs = mockRpc.mock.calls[1]?.[1] as { p_idempotency_key: string } | undefined;
    const secondKey = secondArgs?.p_idempotency_key;
    expect(firstKey).toBeTruthy();
    expect(secondKey).toBe(firstKey);
    // B3-F01-C: browser clients must never invoke queue-completion bypass RPCs directly
    expect(mockRpc).not.toHaveBeenCalledWith(
      'admin_complete_material_storage_cleanup',
      expect.anything(),
    );

    // Explicit RPC storage_path: null must NOT fall back to stale caller storage_path
    mockRpc.mockResolvedValueOnce({
      data: { deleted: true, id: 'mat-null', storage_path: null, cleanup_queue_id: null },
      error: null,
    });
    const mockNullRemove = vi.fn();
    mockStorageFrom.mockReturnValue({ remove: mockNullRemove });
    await deleteStudyMaterial({ ...retryRow, id: 'mat-null', storage_path: 'stale/caller/path.pdf' });
    expect(mockNullRemove).not.toHaveBeenCalled();
  });
});
