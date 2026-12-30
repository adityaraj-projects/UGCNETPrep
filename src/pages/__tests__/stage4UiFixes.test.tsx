import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PracticeQuestionCard } from '../../components/practice/PracticeQuestionCard';
import type { SafePracticeQuestion } from '../../services/practiceSessionService';
import type { StudyMaterialRow } from '../../services/materialService';

const mockCreateSignedMaterialUrl = vi.fn();
const mockSubmitPyqAttempt = vi.fn();
const mockListStudentPyqs = vi.fn();

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    isSupabaseReady: true,
    user: {
      id: 'student-1',
      email: 'student@test.local',
      fullName: 'Test Student',
      role: 'student',
      isDemo: false,
      paper2SubjectId: null,
    },
  }),
}));

vi.mock('../../services/syllabusService', () => ({
  fetchStudentSyllabusTree: vi.fn().mockResolvedValue({ papers: [], units: [], topics: [], subtopics: [] }),
}));

vi.mock('../../services/materialService', () => ({
  listMaterialCategories: vi.fn().mockResolvedValue([]),
  listStudyMaterials: vi.fn().mockResolvedValue([
    {
      id: 'mat-a',
      category_id: null,
      paper_id: 'paper-1',
      unit_id: null,
      topic_id: null,
      exam_cycle_id: null,
      subject_id: null,
      subtopic_id: null,
      title: 'Material Alpha',
      description: 'First doc',
      material_type: 'pdf_notes',
      file_type: 'pdf',
      file_size_bytes: 100,
      language: 'English',
      total_pages: 5,
      storage_path: 'papers/p1/alpha.pdf',
      external_url: null,
      is_downloadable: true,
      visibility: 'authenticated',
      status: 'published',
      created_by: null,
      created_at: '2026-12-30T00:00:00Z',
      updated_at: '2026-12-30T00:00:00Z',
    } satisfies StudyMaterialRow,
    {
      id: 'mat-b',
      category_id: null,
      paper_id: 'paper-1',
      unit_id: null,
      topic_id: null,
      exam_cycle_id: null,
      subject_id: null,
      subtopic_id: null,
      title: 'Material Beta',
      description: 'Second doc',
      material_type: 'pdf_notes',
      file_type: 'pdf',
      file_size_bytes: 100,
      language: 'English',
      total_pages: 5,
      storage_path: 'papers/p1/beta.pdf',
      external_url: null,
      is_downloadable: true,
      visibility: 'authenticated',
      status: 'published',
      created_by: null,
      created_at: '2026-12-30T00:00:00Z',
      updated_at: '2026-12-30T00:00:00Z',
    } satisfies StudyMaterialRow,
  ]),
  createSignedMaterialUrl: (...args: unknown[]) => mockCreateSignedMaterialUrl(...args),
}));

vi.mock('../../services/materialProgressService', () => ({
  listMaterialReadingProgress: vi.fn().mockResolvedValue([]),
  listMaterialBookmarks: vi.fn().mockResolvedValue([]),
  toggleMaterialBookmark: vi.fn(),
  upsertMaterialReadingProgress: vi.fn().mockResolvedValue({}),
}));

vi.mock('../../services/youtubeLearningService', () => ({
  listYouTubeResources: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/videoProgressService', () => ({
  listVideoLearningProgress: vi.fn().mockResolvedValue([]),
  recordVideoOpened: vi.fn(),
  toggleVideoCompleted: vi.fn(),
}));

vi.mock('../../services/pyqService', () => ({
  listStudentPyqs: (...args: unknown[]) => mockListStudentPyqs(...args),
}));

vi.mock('../../services/pyqAttemptService', () => ({
  listStudentPyqAttempts: vi.fn().mockResolvedValue([]),
  listStudentPyqBookmarks: vi.fn().mockResolvedValue([]),
  submitPyqAttempt: (...args: unknown[]) => mockSubmitPyqAttempt(...args),
  fetchPyqSolution: vi.fn(),
  removePyqBookmark: vi.fn(),
  upsertPyqBookmark: vi.fn(),
}));

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Stage 4 Batch 4 UI security & correctness fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('B4-F03: keeps per-question personal note drafts isolated across question switches and preserves draft on save failure', async () => {
    const baseQ = {
      paper_id: 'paper-1',
      subject_id: null,
      unit_id: null,
      topic_id: null,
      subtopic_id: null,
      question_type: 'single_correct',
      source_type: 'verified_practice',
      secondary_stem: null,
      passage_text: null,
      match_right_labels: null,
      difficulty_level: 'moderate',
      marks: 2,
      negative_marks: 0,
      evaluation_mode: 'all_or_nothing',
      options: [{ id: 'o1', question_id: 'q1', option_label: 'A', option_text: 'Opt A', sort_order: 1 }],
    } as Omit<SafePracticeQuestion, 'id' | 'stem'>;

    const onSave = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      wrap(
        <PracticeQuestionCard
          question={{ ...baseQ, id: 'q1', stem: 'Question One' }}
          questionNumber={1}
          totalQuestions={2}
          value={{}}
          onChange={vi.fn()}
          isMarkedForReview={false}
          onToggleMarkForReview={vi.fn()}
          onClearResponse={vi.fn()}
          isBookmarked={false}
          isDifficultFlagged={false}
          inRevisionList={false}
          personalNote="Saved Q1"
          onToggleBookmark={vi.fn()}
          onToggleDifficult={vi.fn()}
          onToggleRevision={vi.fn()}
          onSavePersonalNote={onSave}
        />,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /note/i }));
    const box = screen.getByPlaceholderText(/Write a mnemonic/i) as HTMLTextAreaElement;
    expect(box.value).toBe('Saved Q1');
    fireEvent.change(box, { target: { value: 'Unsaved Q1 Edit' } });

    rerender(
      wrap(
        <PracticeQuestionCard
          question={{ ...baseQ, id: 'q2', stem: 'Question Two' }}
          questionNumber={2}
          totalQuestions={2}
          value={{}}
          onChange={vi.fn()}
          isMarkedForReview={false}
          onToggleMarkForReview={vi.fn()}
          onClearResponse={vi.fn()}
          isBookmarked={false}
          isDifficultFlagged={false}
          inRevisionList={false}
          personalNote="Saved Q2"
          onToggleBookmark={vi.fn()}
          onToggleDifficult={vi.fn()}
          onToggleRevision={vi.fn()}
          onSavePersonalNote={onSave}
        />,
      ),
    );

    expect((screen.getByPlaceholderText(/Write a mnemonic/i) as HTMLTextAreaElement).value).toBe(
      'Saved Q2',
    );
    fireEvent.click(screen.getByRole('button', { name: /save note/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('Saved Q2');
    });

    // Switching back to Q1 preserves its unsaved draft; failed save retains draft and renders error
    onSave.mockRejectedValueOnce(new Error('Network offline while saving note'));
    rerender(
      wrap(
        <PracticeQuestionCard
          question={{ ...baseQ, id: 'q1', stem: 'Question One' }}
          questionNumber={1}
          totalQuestions={2}
          value={{}}
          onChange={vi.fn()}
          isMarkedForReview={false}
          onToggleMarkForReview={vi.fn()}
          onClearResponse={vi.fn()}
          isBookmarked={false}
          isDifficultFlagged={false}
          inRevisionList={false}
          personalNote="Saved Q1"
          onToggleBookmark={vi.fn()}
          onToggleDifficult={vi.fn()}
          onToggleRevision={vi.fn()}
          onSavePersonalNote={onSave}
        />,
      ),
    );
    expect((screen.getByPlaceholderText(/Write a mnemonic/i) as HTMLTextAreaElement).value).toBe(
      'Unsaved Q1 Edit',
    );

    fireEvent.click(screen.getByRole('button', { name: /save note/i }));
    await screen.findByText(/Network offline while saving note/i);
    expect((screen.getByPlaceholderText(/Write a mnemonic/i) as HTMLTextAreaElement).value).toBe(
      'Unsaved Q1 Edit',
    );
  });

  it('B4-F02: blocks blank numerical PYQ submission while preserving explicit zero (0)', async () => {
    const { StudentPyqPracticePage } = await import('../student/StudentPyqPracticePage');
    mockListStudentPyqs.mockResolvedValue([
      {
        question: {
          id: 'pyq-num-1',
          question_bank_id: null,
          exam_cycle_id: null,
          paper_id: 'paper-1',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'numerical',
          source_type: 'official_pyq',
          stem: 'Compute exact remainder',
          secondary_stem: null,
          passage_text: null,
          match_right_labels: null,
          difficulty_level: 'easy',
          marks: 2,
          negative_marks: 0,
          evaluation_mode: 'all_or_nothing',
          duplicated_from_id: null,
          language: 'English',
          source_reference: null,
          verification_status: 'verified_official',
          status: 'published',
          created_by: null,
          created_at: '2026-12-30T00:00:00Z',
          updated_at: '2026-12-30T00:00:00Z',
        },
        options: [],
        pyq: {
          id: 'meta-1',
          question_id: 'pyq-num-1',
          exam_cycle_id: null,
          exam_year: 2024,
          shift_label: 'Shift 1',
          question_paper_code: null,
          official_question_number: 1,
          created_at: '2026-12-30T00:00:00Z',
          updated_at: '2026-12-30T00:00:00Z',
        },
      },
    ]);
    mockSubmitPyqAttempt.mockResolvedValue({
      attempt_id: 'att-0',
      is_correct: true,
      marks_awarded: 2,
      correct_option_labels: [],
      structured_answer: { value: 0 },
      explanation: null,
      verified_answer_key: '0',
    });

    render(wrap(<StudentPyqPracticePage />));
    const numInput = await screen.findByPlaceholderText('Enter numerical answer');
    const submitBtn = screen.getByRole('button', { name: /submit answer/i });
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(numInput, { target: { value: '0' } });
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockSubmitPyqAttempt).toHaveBeenCalledWith({
        questionId: 'pyq-num-1',
        submittedAnswer: { value: 0 },
      });
    });
  });

  it('B4-F04: discards stale signed URL responses when switching materials quickly', async () => {
    const { StudentResourcesPage } = await import('../student/StudentResourcesPage');
    let resolveAlpha!: (url: string) => void;
    let resolveBeta!: (url: string) => void;

    mockCreateSignedMaterialUrl
      .mockImplementationOnce(
        () =>
          new Promise<string>((r) => {
            resolveAlpha = r;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<string>((r) => {
            resolveBeta = r;
          }),
      );

    render(wrap(<StudentResourcesPage />));
    const openButtons = await screen.findAllByRole('button', { name: /open material/i });
    expect(openButtons.length).toBeGreaterThanOrEqual(2);

    // Open Alpha (slow), close dialog via Escape keyDown, then open Beta (fast)
    fireEvent.click(openButtons[0]);
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    fireEvent.click(openButtons[1]);

    resolveBeta('https://signed.local/beta.pdf');
    await waitFor(() => {
      const iframe = screen.getByTitle('Material Beta') as HTMLIFrameElement;
      expect(iframe.src).toContain('https://signed.local/beta.pdf');
    });

    // Stale Alpha resolution must NOT overwrite Beta's iframe URL
    resolveAlpha('https://signed.local/alpha.pdf');
    await waitFor(() => {
      const iframe = screen.getByTitle('Material Beta') as HTMLIFrameElement;
      expect(iframe.src).toContain('https://signed.local/beta.pdf');
      expect(iframe.src).not.toContain('alpha.pdf');
    });
  });
});
