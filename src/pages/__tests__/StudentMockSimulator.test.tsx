import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentMockSimulatorPage } from '../student/StudentMockSimulatorPage';

const mockFetchAttemptDetail = vi.fn();
const mockSaveMockAnswerRpc = vi.fn();
const mockSubmitMockAttemptRpc = vi.fn();
const mockFetchAttemptReviewRpc = vi.fn();

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    isSupabaseReady: true,
    user: {
      id: 'student-1',
      email: 'student@test.local',
      fullName: 'Test Aspirant',
      role: 'student',
      isDemo: false,
      paper2SubjectId: null,
    },
  }),
}));

vi.mock('../../services/mockAttemptService', () => ({
  fetchMockAttemptDetail: (...args: unknown[]) => mockFetchAttemptDetail(...args),
  saveMockAnswerRpc: (...args: unknown[]) => mockSaveMockAnswerRpc(...args),
  submitMockAttemptRpc: (...args: unknown[]) => mockSubmitMockAttemptRpc(...args),
  fetchMockAttemptReviewRpc: (...args: unknown[]) => mockFetchAttemptReviewRpc(...args),
}));

vi.mock('../../services/practiceSessionService', () => ({
  listQuestionBookmarks: vi.fn().mockResolvedValue([]),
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

function renderSimulator() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/student/mocks/att-100']}>
        <Routes>
          <Route path="/student/mocks/:attemptId" element={<StudentMockSimulatorPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Phase 6: Student NTA Mock Simulator UI & Pre-Submit Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();

    const futureIso = new Date(Date.now() + 3600_000).toISOString();
    mockFetchAttemptDetail.mockResolvedValue({
      attempt: {
        id: 'att-100',
        mock_test_id: 'mock-100',
        user_id: 'student-1',
        attempt_number: 1,
        status: 'in_progress',
        started_at: new Date().toISOString(),
        expires_at: futureIso,
        submitted_at: null,
        total_score: 0,
        max_marks: 4,
        attempted_count: 0,
        correct_count: 0,
        incorrect_count: 0,
        unattempted_count: 2,
        accuracy_pct: 0,
        percentage_pct: 0,
        time_spent_seconds: 0,
        section_breakdown: [],
        pattern_snapshot: {},
        current_section_id: 'sec-1',
        current_question_index: 0,
      },
      mockTest: {
        id: 'mock-100',
        title: 'UGC NET Paper I Combined Demo Mock',
        test_mode: 'full_length',
        allow_section_switching: true,
        schedule_mode: 'practice',
        answer_release_policy: 'after_window',
        positive_mark: 2,
        negative_mark: 0.5,
        negative_marking_enabled: true,
      },
      sections: [
        {
          id: 'sec-1',
          mock_test_id: 'mock-100',
          title: 'Paper I - Teaching Aptitude',
          paper_number: 1,
          sort_order: 1,
          question_count: 1,
        },
        {
          id: 'sec-2',
          mock_test_id: 'mock-100',
          title: 'Paper II - Research Methods',
          paper_number: 2,
          sort_order: 2,
          question_count: 1,
        },
      ],
      questions: [
        {
          id: 'q-1',
          paper_id: 'p-1',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Which method emphasizes formative classroom feedback?',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'moderate',
          marks: 2,
          negative_marks: 0.5,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          language: 'English',
          source_reference: null,
          section_id: 'sec-1',
          section_label: 'Paper I - Teaching Aptitude',
          sort_order: 1,
          effective_marks: 2,
          effective_negative_marks: 0.5,
          options: [
            { id: 'o1', question_id: 'q-1', option_label: 'A', option_text: 'Summative', sort_order: 1, match_pair_key: null },
            { id: 'o2', question_id: 'q-1', option_label: 'B', option_text: 'Formative', sort_order: 2, match_pair_key: null },
          ],
        },
        {
          id: 'q-2',
          paper_id: 'p-2',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Which design best controls confounding variables?',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'difficult',
          marks: 2,
          negative_marks: 0.5,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          language: 'English',
          source_reference: null,
          section_id: 'sec-2',
          section_label: 'Paper II - Research Methods',
          sort_order: 2,
          effective_marks: 2,
          effective_negative_marks: 0.5,
          options: [
            { id: 'o3', question_id: 'q-2', option_label: 'A', option_text: 'Randomized Control', sort_order: 1, match_pair_key: null },
            { id: 'o4', question_id: 'q-2', option_label: 'B', option_text: 'Anecdotal', sort_order: 2, match_pair_key: null },
          ],
        },
      ],
      answers: [],
    });

    mockSaveMockAnswerRpc.mockResolvedValue({ ok: true });
    mockSubmitMockAttemptRpc.mockResolvedValue({
      already_submitted: false,
      status: 'submitted',
      total_score: 2,
    });
    mockFetchAttemptReviewRpc.mockRejectedValue(
      new Error('Answer keys locked until scheduled window ends.'),
    );
  });

  it('tracks 5-state palette transitions, section switching, full draft flush, and pre-submit summary', async () => {
    const user = userEvent.setup();
    renderSimulator();

    expect(
      await screen.findByText(/Which method emphasizes formative classroom feedback/i),
    ).toBeInTheDocument();

    // Initially Q1 is visited (not answered) and Q2 is not visited
    expect(screen.getByRole('button', { name: /Question 1 \(not answered\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Question 2 \(not visited\)/i })).toBeInTheDocument();

    // Select option B on Q1 -> palette flips to "answered"
    await user.click(screen.getByText('Formative'));
    expect(screen.getByRole('button', { name: /Question 1 \(answered\)/i })).toBeInTheDocument();

    // Switch to section 2 ("Paper II - Research Methods")
    await user.click(screen.getByRole('button', { name: /Paper II - Research Methods \(1\)/i }));
    expect(
      await screen.findByText(/Which design best controls confounding variables/i),
    ).toBeInTheDocument();

    // Mark Q2 for review without answering -> palette state "marked"
    await user.click(screen.getByRole('button', { name: /Mark for Review/i }));
    expect(screen.getByRole('button', { name: /Question 2 \(marked\)/i })).toBeInTheDocument();

    // Open pre-submit summary dialog and confirm submission
    await user.click(screen.getByRole('button', { name: /Submit Exam/i }));
    expect(
      await screen.findByText(/Pre-Submission Examination Summary/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirm Final Submission/i }));

    await waitFor(() => {
      expect(mockSaveMockAnswerRpc).toHaveBeenCalled();
      expect(mockSubmitMockAttemptRpc).toHaveBeenCalledWith('att-100', false);
    });
  });

  it('restores saved current_question_index on reload and locks backward sections when sequential mode is active', async () => {
    const futureIso = new Date(Date.now() + 1800_000).toISOString();
    mockFetchAttemptDetail.mockResolvedValue({
      attempt: {
        id: 'att-100',
        mock_test_id: 'mock-100',
        user_id: 'student-1',
        attempt_number: 1,
        status: 'in_progress',
        started_at: new Date().toISOString(),
        expires_at: futureIso,
        submitted_at: null,
        total_score: 0,
        max_marks: 4,
        attempted_count: 1,
        correct_count: 0,
        incorrect_count: 0,
        unattempted_count: 1,
        accuracy_pct: 0,
        percentage_pct: 0,
        time_spent_seconds: 120,
        section_breakdown: [],
        pattern_snapshot: {},
        current_section_id: 'sec-2',
        current_question_index: 1,
      },
      mockTest: {
        id: 'mock-100',
        title: 'Restricted Sequential Mock',
        test_mode: 'full_length',
        allow_section_switching: false,
        schedule_mode: 'scheduled',
        answer_release_policy: 'after_window',
        positive_mark: 2,
        negative_mark: 0.5,
        negative_marking_enabled: true,
      },
      sections: [
        {
          id: 'sec-1',
          mock_test_id: 'mock-100',
          title: 'Paper I - Teaching Aptitude',
          paper_number: 1,
          sort_order: 1,
          question_count: 1,
        },
        {
          id: 'sec-2',
          mock_test_id: 'mock-100',
          title: 'Paper II - Research Methods',
          paper_number: 2,
          sort_order: 2,
          question_count: 1,
        },
      ],
      questions: [
        {
          id: 'q-1',
          paper_id: 'p-1',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Which method emphasizes formative classroom feedback?',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'moderate',
          marks: 2,
          negative_marks: 0.5,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          language: 'English',
          source_reference: null,
          section_id: 'sec-1',
          section_label: 'Paper I - Teaching Aptitude',
          sort_order: 1,
          effective_marks: 2,
          effective_negative_marks: 0.5,
          options: [
            { id: 'o1', question_id: 'q-1', option_label: 'A', option_text: 'Summative', sort_order: 1, match_pair_key: null },
          ],
        },
        {
          id: 'q-2',
          paper_id: 'p-2',
          subject_id: null,
          unit_id: null,
          topic_id: null,
          subtopic_id: null,
          question_type: 'single_correct',
          source_type: 'verified_practice',
          stem: 'Which design best controls confounding variables?',
          secondary_stem: null,
          passage_text: null,
          difficulty_level: 'difficult',
          marks: 2,
          negative_marks: 0.5,
          evaluation_mode: 'all_or_nothing',
          numerical_tolerance: 0,
          language: 'English',
          source_reference: null,
          section_id: 'sec-2',
          section_label: 'Paper II - Research Methods',
          sort_order: 2,
          effective_marks: 2,
          effective_negative_marks: 0.5,
          options: [
            { id: 'o3', question_id: 'q-2', option_label: 'A', option_text: 'Randomized Control', sort_order: 1, match_pair_key: null },
          ],
        },
      ],
      answers: [],
    });

    renderSimulator();

    // Restores to Q2 instead of resetting to Q1
    expect(
      await screen.findByText(/Which design best controls confounding variables/i),
    ).toBeInTheDocument();

    // Section 1 palette button stays disabled when allow_section_switching is false
    expect(screen.getByRole('button', { name: /Question 1/i })).toBeDisabled();
  });

  it('auto-submits immediately on load when server expires_at deadline has passed', async () => {
    const expiredIso = new Date(Date.now() - 5_000).toISOString();
    const base = await mockFetchAttemptDetail();
    mockFetchAttemptDetail.mockResolvedValue({
      ...base,
      attempt: {
        ...base.attempt,
        expires_at: expiredIso,
      },
    });

    renderSimulator();

    await waitFor(() => {
      expect(mockSubmitMockAttemptRpc).toHaveBeenCalledWith('att-100', true);
    });
  });
});
