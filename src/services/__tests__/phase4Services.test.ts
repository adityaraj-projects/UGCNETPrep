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

describe('Phase 4 Supabase services (mocked client)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uploads materials to private bucket and generates signed URLs via Edge Function', async () => {
    const { uploadMaterialFileToStorage, createSignedMaterialUrl } = await import(
      '../materialService'
    );

    const mockDirectSignedUrl = vi.fn();
    mockStorageFrom.mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: null }),
      createSignedUrl: mockDirectSignedUrl,
    });
    mockFunctionsInvoke.mockResolvedValue({
      data: { signedUrl: 'https://supabase.local/storage/v1/object/sign/study-materials/test.pdf?token=abc' },
      error: null,
    });

    const file = new File(['pdf-bytes'], 'research-notes.pdf', { type: 'application/pdf' });
    const uploaded = await uploadMaterialFileToStorage(file, 'paper-1');
    expect(uploaded.storagePath).toContain('papers/paper-1/');
    expect(uploaded.fileType).toBe('pdf');

    const signed = await createSignedMaterialUrl('mat-1', 300);
    expect(signed).toContain('token=');
    expect(mockFunctionsInvoke).toHaveBeenCalledWith('issue-material-signed-url', {
      body: { materialId: 'mat-1', expiresIn: 300 },
    });
    expect(mockDirectSignedUrl).not.toHaveBeenCalled();
  });

  it('persists material reading progress and bookmarks scoped by user_id', async () => {
    const { upsertMaterialReadingProgress, toggleMaterialBookmark } = await import(
      '../materialProgressService'
    );

    const mockUpsert = vi.fn().mockReturnValue({
      select: () => ({
        single: () =>
          Promise.resolve({
            data: { user_id: 'student-1', material_id: 'm1', last_opened_page: 5, progress_pct: 50 },
            error: null,
          }),
      }),
    });
    mockFrom.mockReturnValue({ upsert: mockUpsert, insert: vi.fn().mockResolvedValue({ error: null }) });

    const prog = await upsertMaterialReadingProgress({
      userId: 'student-1',
      materialId: 'm1',
      lastOpenedPage: 5,
      totalPages: 10,
    });
    expect(prog.progress_pct).toBe(50);

    await toggleMaterialBookmark({ userId: 'student-1', materialId: 'm1', currentlyBookmarked: false });
    expect(mockFrom).toHaveBeenCalledWith('material_bookmarks');
  });

  it('creates YouTube resources with extracted IDs and toggles completion', async () => {
    const { createYouTubeResource } = await import('../youtubeLearningService');
    const { toggleVideoCompleted } = await import('../videoProgressService');

    const mockInsert = vi.fn().mockReturnValue({
      select: () => ({
        single: () =>
          Promise.resolve({
            data: { id: 'vid-1', youtube_video_id: 'dQw4w9WgXcQ' },
            error: null,
          }),
      }),
    });
    mockFrom.mockReturnValue({
      insert: mockInsert,
      upsert: vi.fn().mockReturnValue({
        select: () => ({
          single: () => Promise.resolve({ data: { is_completed: true }, error: null }),
        }),
      }),
    });

    const created = await createYouTubeResource({
      paper_id: 'paper-1',
      title: 'Teaching Aptitude Lecture 1',
      youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    expect(created.youtube_video_id).toBe('dQw4w9WgXcQ');

    const completed = await toggleVideoCompleted({
      userId: 'student-1',
      videoId: 'vid-1',
      isCompleted: true,
    });
    expect(completed.is_completed).toBe(true);
  });

  it('never requests answer keys in listStudentPyqs and grades server-side via submit_pyq_attempt RPC', async () => {
    const { listStudentPyqs } = await import('../pyqService');
    const { submitPyqAttempt, fetchPyqSolution } = await import('../pyqAttemptService');

    const selectCalls: string[] = [];
    mockFrom.mockImplementation((table: string) => ({
      select: (cols: string) => {
        selectCalls.push(`${table}:${cols}`);
        if (table === 'questions') {
          return {
            eq: () => ({
              order: () => Promise.resolve({ data: [{ id: 'q1', paper_id: 'p1' }], error: null }),
            }),
          };
        }
        if (table === 'previous_year_questions') {
          return {
            order: () =>
              Promise.resolve({ data: [{ id: 'pyq1', question_id: 'q1', exam_year: 2024 }], error: null }),
          };
        }
        return {
          in: () => ({
            order: () => Promise.resolve({ data: [], error: null }),
          }),
        };
      },
    }));

    await listStudentPyqs();
    expect(selectCalls.some((c) => c.includes('is_correct'))).toBe(false);
    expect(selectCalls.some((c) => c.includes('verified_answer_key'))).toBe(false);
    expect(selectCalls.some((c) => c.includes('explanation'))).toBe(false);
    expect(selectCalls.some((c) => c.includes('numerical_tolerance'))).toBe(false);

    mockRpc.mockResolvedValueOnce({
      data: {
        attempt_id: 'att-1',
        is_correct: true,
        marks_awarded: 2,
        correct_option_labels: ['A'],
        structured_answer: {},
        explanation: 'Official explanation',
        verified_answer_key: 'A',
      },
      error: null,
    });

    const graded = await submitPyqAttempt({
      questionId: 'q1',
      submittedAnswer: { selected_labels: ['A'] },
    });
    expect(graded.is_correct).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith(
      'submit_pyq_attempt',
      expect.objectContaining({
        p_question_id: 'q1',
        p_idempotency_key: expect.any(String),
      }),
    );

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Answer key locked until you submit an attempt' },
    });
    await expect(fetchPyqSolution('q2')).rejects.toThrow(
      'Answer key locked until you submit an attempt',
    );
  });

  it('orders raw student PYQ attempts by attempted_at and id descending', async () => {
    const rows = [
      {
        id: '00000000-0000-4000-8000-000000000002',
        question_id: '00000000-0000-4000-8000-000000000011',
        attempted_at: '2026-12-19T08:00:00Z',
      },
    ];
    const orderById = vi.fn().mockResolvedValue({ data: rows, error: null });
    const orderByAttemptedAt = vi.fn().mockReturnValue({ order: orderById });
    const eq = vi.fn().mockReturnValue({ order: orderByAttemptedAt });
    const select = vi.fn().mockReturnValue({ eq });
    mockFrom.mockReturnValue({ select });

    const { listStudentPyqAttempts } = await import('../pyqAttemptService');
    await expect(listStudentPyqAttempts('student-1')).resolves.toEqual(rows);

    expect(mockFrom).toHaveBeenCalledWith('pyq_attempts');
    expect(select).toHaveBeenCalledWith('*');
    expect(eq).toHaveBeenCalledWith('user_id', 'student-1');
    expect(orderByAttemptedAt).toHaveBeenCalledWith('attempted_at', { ascending: false });
    expect(orderById).toHaveBeenCalledWith('id', { ascending: false });
  });
});
