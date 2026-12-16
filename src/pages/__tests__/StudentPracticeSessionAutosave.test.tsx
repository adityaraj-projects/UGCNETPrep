import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentPracticeSessionPage } from '../student/StudentPracticeSessionPage';

const mockSavePracticeAnswerRpc = vi.fn();
const mockSubmitPracticeSessionRpc = vi.fn();
const mockFetchPracticeSessionDetail = vi.fn();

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

vi.mock('../../services/practiceSessionService', () => ({
  fetchPracticeSessionDetail: (...args: unknown[]) => mockFetchPracticeSessionDetail(...args),
  fetchPracticeSessionReviewRpc: vi.fn().mockResolvedValue([]),
  listQuestionBookmarks: vi.fn().mockResolvedValue([]),
  savePracticeAnswerRpc: (...args: unknown[]) => mockSavePracticeAnswerRpc(...args),
  submitPracticeSessionRpc: (...args: unknown[]) => mockSubmitPracticeSessionRpc(...args),
  pausePracticeSession: vi.fn(),
  resumePracticeSession: vi.fn(),
  upsertQuestionBookmark: vi.fn(),
}));

vi.mock('../../services/syllabusService', () => ({
  fetchStudentSyllabusTree: vi.fn().mockResolvedValue({ papers: [], units: [], topics: [], subtopics: [] }),
}));
vi.mock('../../services/materialService', () => ({
  listStudyMaterials: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../services/youtubeLearningService', () => ({
  listYouTubeResources: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../services/pyqService', () => ({
  listStudentPyqs: vi.fn().mockResolvedValue([]),
}));

describe('Phase 5 Hardening: Practice Session Autosave Queue & Reconnect Flush (ISSUE-8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();

    mockFetchPracticeSessionDetail.mockResolvedValue({
      session: {
        id: 'sess-hardening',
        user_id: 'student-1',
        practice_mode: 'topic',
        title: 'Hardening Autosave Session',
        config: {},
        reveal_policy: 'on_submit',
        is_timed: false,
        time_limit_seconds: null,
        expires_at: null,
        paused_at: null,
        elapsed_seconds: 0,
        status: 'active',
        total_questions: 2,
        attempted_count: 0,
        correct_count: 0,
        incorrect_count: 0,
        unattempted_count: 2,
        marks_obtained: 0,
        max_marks: 4,
        accuracy_pct: 0,
        started_at: '2026-12-16T04:00:00Z',
        submitted_at: null,
        created_at: '2026-12-16T04:00:00Z',
        updated_at: '2026-12-16T04:00:00Z',
      },
      questions: [
        {
          id: 'q1',
          paper_id: 'p1',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Question 1 rapid edit test?',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'moderate',
          marks: 2,
          negative_marks: 0,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          language: 'English',
          source_reference: null,
          options: [
            { id: 'o1', question_id: 'q1', option_label: 'A', option_text: 'Opt 1A', match_pair_key: null, sort_order: 1 },
            { id: 'o2', question_id: 'q1', option_label: 'B', option_text: 'Opt 1B', match_pair_key: null, sort_order: 2 },
          ],
        },
        {
          id: 'q2',
          paper_id: 'p1',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Question 2 rapid edit test?',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'moderate',
          marks: 2,
          negative_marks: 0,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          language: 'English',
          source_reference: null,
          options: [
            { id: 'o3', question_id: 'q2', option_label: 'A', option_text: 'Opt 2A', match_pair_key: null, sort_order: 1 },
            { id: 'o4', question_id: 'q2', option_label: 'B', option_text: 'Opt 2B', match_pair_key: null, sort_order: 2 },
          ],
        },
      ],
      answers: [],
      questionReviewFlags: {},
    });

    mockSavePracticeAnswerRpc.mockResolvedValue({ saved: true });
    mockSubmitPracticeSessionRpc.mockResolvedValue({
      session_id: 'sess-hardening',
      already_submitted: false,
      total_questions: 2,
      attempted_count: 2,
      correct_count: 2,
      incorrect_count: 0,
      unattempted_count: 0,
      marks_obtained: 4,
      max_marks: 4,
      accuracy_pct: 100,
    });
  });

  it('flushes ALL dirty questions (not only active index) on rapid question switching + submit', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/student/mcq/sess-hardening']}>
          <Routes>
            <Route path="/student/mcq/:sessionId" element={<StudentPracticeSessionPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Question 1 rapid edit test\?/i)).toBeInTheDocument();

    // Answer Q1 and immediately advance to Q2 before 450ms debounce fires
    await user.click(screen.getByText(/Opt 1A/i));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(await screen.findByText(/Question 2 rapid edit test\?/i)).toBeInTheDocument();
    await user.click(screen.getByText(/Opt 2B/i));

    // Immediately open Submit & confirm before waiting
    await user.click(screen.getByRole('button', { name: /Submit Session/i }));
    await user.click(await screen.findByRole('button', { name: /Submit Now/i }));

    await waitFor(() => {
      expect(mockSubmitPracticeSessionRpc).toHaveBeenCalledWith('sess-hardening', expect.any(Number));
    });

    const savedQuestionIds = mockSavePracticeAnswerRpc.mock.calls.map(
      (call) => (call[0] as { questionId: string }).questionId,
    );
    expect(savedQuestionIds).toContain('q1');
    expect(savedQuestionIds).toContain('q2');
  });
});
