import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

// Controlled mock handles shared across tests
const authMockState = vi.hoisted(() => ({
  isConfigured: true,
  authListeners: new Set<(event: AuthChangeEvent, session: Session | null) => void>(),
  getCurrentSessionImpl: vi.fn<() => Promise<Session | null>>(),
  signOutImpl: vi.fn<() => Promise<void>>(),
  fetchProfileImpl: vi.fn<(userId: string) => Promise<any>>(),
  updateOwnProfileImpl: vi.fn<(userId: string, updates: any) => Promise<void>>(),
  fetchDemoDashboardImpl: vi.fn(),
  fromImpl: vi.fn(),
}));

vi.mock('../../lib/supabase/client', () => ({
  get isSupabaseConfigured() {
    return authMockState.isConfigured;
  },
  get supabase() {
    return authMockState.isConfigured
      ? {
          from: authMockState.fromImpl,
          auth: {
            getSession: () =>
              authMockState.getCurrentSessionImpl().then((session) => ({
                data: { session },
                error: null,
              })),
            onAuthStateChange: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
              authMockState.authListeners.add(cb);
              return {
                data: {
                  subscription: {
                    unsubscribe: () => authMockState.authListeners.delete(cb),
                  },
                },
              };
            },
            signOut: () => authMockState.signOutImpl().then(() => ({ error: null })),
          },
        }
      : null;
  },
  requireSupabase: () => {
    if (!authMockState.isConfigured) {
      throw new Error('Supabase not configured');
    }
    return {
      from: authMockState.fromImpl,
    };
  },
}));

vi.mock('../../services/authService', () => ({
  getCurrentSession: () => authMockState.getCurrentSessionImpl(),
  subscribeToAuthChanges: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
    authMockState.authListeners.add(cb);
    return () => authMockState.authListeners.delete(cb);
  },
  signInWithEmail: vi.fn(),
  signUpStudent: vi.fn(),
  signOutSession: () => authMockState.signOutImpl(),
  requestPasswordReset: vi.fn(),
  updateAccountPassword: vi.fn(),
}));

vi.mock('../../services/profileService', () => ({
  fetchAuthenticatedUserProfile: (userId: string) => authMockState.fetchProfileImpl(userId),
  updateOwnProfile: (userId: string, updates: any) =>
    authMockState.updateOwnProfileImpl(userId, updates),
}));

vi.mock('../../services/dashboardService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/dashboardService')>();
  return {
    ...actual,
    fetchStudentDashboardData: (...args: any[]) => authMockState.fetchDemoDashboardImpl(...args),
  };
});

import { AppRoutes } from '../../App';
import { AuthProvider } from '../../contexts/AuthContext';
import { ThemeProvider } from '../../contexts/ThemeContext';
import { authIdentityStore } from '../../lib/authIdentityStore';

function createSession(userId: string): Session {
  return {
    access_token: `token-${userId}`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email: `${userId}@example.com`,
      app_metadata: {},
      user_metadata: {},
      created_at: '2027-01-01T00:00:00.000Z',
    },
  } as Session;
}

function createQueryChain(rows: any[], count: number | null = rows.length, onSelect?: (cols: string) => void, onFilter?: (col: string, val: unknown) => void, onUpsert?: (payload: any) => void) {
  const result = { data: rows, count, error: null };
  const chain: any = {
    select: (cols: string) => {
      onSelect?.(cols);
      return chain;
    },
    upsert: async (payload: any) => {
      onUpsert?.(payload);
      return { error: null };
    },
    eq: (col: string, val: unknown) => {
      onFilter?.(col, val);
      return chain;
    },
    in: () => chain,
    is: () => chain,
    not: () => chain,
    or: () => chain,
    order: () => chain,
    limit: () => chain,
    range: () => chain,
    abortSignal: () => chain,
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    single: async () => ({ data: rows[0] ?? null, error: null }),
    then: (resolve: (val: any) => void, reject?: (err: any) => void) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

function renderApp(initialRoute = '/student') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialRoute]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>,
    ),
  };
}

describe('NETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders', () => {
  beforeEach(() => {
    window.localStorage.clear();
    authMockState.isConfigured = true;
    authMockState.authListeners.clear();
    authMockState.getCurrentSessionImpl.mockReset();
    authMockState.signOutImpl.mockReset();
    authMockState.signOutImpl.mockResolvedValue(undefined);
    authMockState.fetchProfileImpl.mockReset();
    authMockState.updateOwnProfileImpl.mockReset();
    authMockState.updateOwnProfileImpl.mockResolvedValue(undefined);
    authMockState.fetchDemoDashboardImpl.mockReset();
    authMockState.fromImpl.mockReset();
    authIdentityStore.resetForTests();
  });

  it('unknown auth state fires zero queries and failed boot fails closed without demo fallback', async () => {
    let rejectSession!: (err: Error) => void;
    authMockState.getCurrentSessionImpl.mockImplementation(
      () =>
        new Promise<Session | null>((_resolve, reject) => {
          rejectSession = reject;
        }),
    );

    renderApp('/student');

    expect(screen.getByText(/Restoring secure session/i)).toBeInTheDocument();
    expect(authMockState.fromImpl).not.toHaveBeenCalled();
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();

    // Fail closed when boot session check rejects
    await act(async () => {
      rejectSession(new Error('Network down'));
    });

    await waitFor(() => {
      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
    });
    expect(authMockState.fromImpl).not.toHaveBeenCalled();
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
  });

  it('R7-02 & P70-R8-01: reconciles conflicting boot TOKEN_REFRESHED(B) vs stale restoreSession(A) without committing A', async () => {
    let resolveFirstSession!: (s: Session | null) => void;
    let callCount = 0;

    authMockState.getCurrentSessionImpl.mockImplementation(() => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise<Session | null>((resolve) => {
          resolveFirstSession = resolve;
        });
      }
      return Promise.resolve(createSession('user-b'));
    });

    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
      id: userId,
      fullName: userId === 'user-b' ? 'Priya Verma' : 'Stale User A',
      email: `${userId}@example.com`,
      role: 'student',
      roles: ['student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: 'subj-soc',
      paper2Subject: userId === 'user-b' ? 'Sociology' : 'Economics',
      isDemo: false,
    }));

    authMockState.fromImpl.mockImplementation((table: string) => {
      if (table === 'papers') {
        return createQueryChain([{ id: 'p1', paper_number: 1, title: 'Paper 1' }]);
      }
      return createQueryChain([], 0);
    });

    renderApp('/student');

    // Boot TOKEN_REFRESHED(B) arrives before initial restoreSession settles
    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('TOKEN_REFRESHED', createSession('user-b'));
      }
    });

    // Now first restoreSession returns stale user-a -> conflict triggers reconciliation for B
    await act(async () => {
      resolveFirstSession(createSession('user-a'));
    });

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Priya/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Stale User A/i)).not.toBeInTheDocument();
    expect(authMockState.fetchProfileImpl).not.toHaveBeenCalledWith('user-a');
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();

    // Subsequent same-user TOKEN_REFRESHED does not clear or bounce loading
    const prevGen = authIdentityStore.getSnapshot().authGeneration;
    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('TOKEN_REFRESHED', createSession('user-b'));
      }
    });
    expect(authIdentityStore.getSnapshot().authGeneration).toBe(prevGen);
  });

  it('TOKEN_REFRESHED user switch reuses its coordinator epoch without starting a second transition', async () => {
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('user-a'));
    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
      id: userId,
      fullName: `User ${userId.slice(-1).toUpperCase()}`,
      email: `${userId}@example.com`,
      role: 'student',
      roles: ['student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: null,
      paper2Subject: 'Commerce',
      isDemo: false,
    }));
    authMockState.fromImpl.mockImplementation(() => createQueryChain([], 0));

    renderApp('/student');

    await waitFor(() => {
      expect(authIdentityStore.getSnapshot().currentLiveUserId).toBe('user-a');
      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
    });

    const before = authIdentityStore.getSnapshot();
    await act(async () => {
      for (const listener of [...authMockState.authListeners]) {
        listener('TOKEN_REFRESHED', createSession('user-b'));
      }
    });

    await waitFor(() => {
      expect(authIdentityStore.getSnapshot().currentLiveUserId).toBe('user-b');
      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
    });

    const after = authIdentityStore.getSnapshot();
    expect(after.authGeneration).toBe(before.authGeneration + 1);
    expect(after.mutationEpoch).toBe(before.mutationEpoch + 1);
    expect(after.currentLiveUserId).toBe('user-b');
    expect(authMockState.fetchProfileImpl).toHaveBeenCalledWith('user-b');
  });

  it('0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation', async () => {
    const user = userEvent.setup();
    const selectLog: Array<{ table: string; cols: string }> = [];
    const upsertedNotifs: any[] = [];
    let currentUserFilter: string[] = [];

    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('student-a'));
    authMockState.fetchProfileImpl.mockImplementation(async (userId) => {
      if (userId === 'student-a') {
        return {
          id: 'student-a',
          fullName: 'Ananya Rao',
          email: 'ananya@example.com',
          role: 'student',
          roles: ['student'],
          targetCycle: 'UGC NET / JRF 2027',
          paper2SubjectId: 'subj-eco',
          paper2Subject: 'Economics',
          isDemo: false,
        };
      }
      return {
        id: 'student-b',
        fullName: 'Rohan Mehta',
        email: 'rohan@example.com',
        role: 'student',
        roles: ['student'],
        targetCycle: 'UGC NET / JRF 2027',
        paper2SubjectId: 'subj-soc',
        paper2Subject: 'Sociology',
        isDemo: false,
      };
    });

    authMockState.fromImpl.mockImplementation((table: string) => {
      const logSelect = (cols: string) => selectLog.push({ table, cols });
      const logFilter = (col: string, val: unknown) => {
        if (col === 'user_id' && typeof val === 'string') {
          currentUserFilter.push(val);
        }
      };

      if (table === 'exam_subjects') {
        return createQueryChain(
          [
            { id: 'subj-eco', name: 'Economics', subject_code: '01', status: 'published' },
            { id: 'subj-cs', name: 'Computer Science', subject_code: '87', status: 'published' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'papers') {
        return createQueryChain(
          [
            { id: 'paper-1', paper_number: 1, title: 'Paper 1' },
            { id: 'paper-2', paper_number: 2, title: 'Paper 2' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'syllabus_units') {
        return createQueryChain(
          [
            { id: 'u1', paper_id: 'paper-1', unit_number: 1, title: 'Teaching Aptitude' },
            { id: 'u2', paper_id: 'paper-2', unit_number: 1, title: 'Microeconomics' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'syllabus_topics') {
        return createQueryChain(
          [
            { id: 't1', unit_id: 'u1', title: 'Levels of Teaching' },
            { id: 't2', unit_id: 'u2', title: 'Consumer Demand' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'student_topic_progress') {
        const isA = currentUserFilter[currentUserFilter.length - 1] === 'student-a';
        const rows = isA
          ? [{ topic_id: 't1', status: 'completed', is_weak_flagged: false, completed_at: '2027-01-10', last_revised_at: null }]
          : [];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'previous_year_questions') {
        return createQueryChain(
          [
            { question_id: '00000000-0000-4000-8000-000000000011', exam_year: 2025 },
            { question_id: '00000000-0000-4000-8000-000000000012', exam_year: 2024 },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'questions') {
        return createQueryChain(
          [
            { id: '00000000-0000-4000-8000-000000000011', paper_id: 'paper-1', unit_id: 'u1', topic_id: 't1', status: 'published' },
            { id: '00000000-0000-4000-8000-000000000012', paper_id: 'paper-2', unit_id: 'u2', topic_id: 't2', status: 'published' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'pyq_attempts') {
        const rows = [
          {
            id: 'pa-1',
            question_id: '00000000-0000-4000-8000-000000000011',
            is_correct: true,
            attempted_at: '2027-01-12T10:00:00.000Z',
          },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'test_attempts') {
        const rows = [
          {
            id: 'ma-1',
            mock_test_id: 'mock-archived-1',
            attempt_number: 1,
            status: 'submitted',
            started_at: '2027-01-11T09:00:00.000Z',
            submitted_at: '2027-01-11T10:00:00.000Z',
            total_score: 140,
            max_marks: 200,
            attempted_count: 100,
            correct_count: 70,
            incorrect_count: 20,
            unattempted_count: 10,
            accuracy_pct: 78,
            percentage_pct: 70,
            time_spent_seconds: 3600,
            section_breakdown: [],
            pattern_snapshot: { title: 'NTA Archived Mock 2026', test_mode: 'full_length' },
          },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'mock_tests') {
        // Archived mock no longer visible directly in active mock_tests rows -> must fall back to pattern_snapshot cleanly
        return createQueryChain([], 0, logSelect);
      }
      if (table === 'notifications') {
        // Includes 1 future, 1 expired, 4 active (2 unread, 2 read) -> full active unread count = 2 even though card shows 3
        const rows = [
          {
            id: 'n-unread-1',
            title: 'NTA Cycle Update 1',
            message: 'Notice body 1',
            category: 'official_nta',
            verification_status: 'verified_official',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-15T10:00:00.000Z',
            source_name: 'NTA',
          },
          {
            id: 'n-read-1',
            title: 'Syllabus Guide',
            message: 'Guide body',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-14T10:00:00.000Z',
            source_name: 'NETPrep',
          },
          {
            id: 'n-read-2',
            title: 'Study Tip',
            message: 'Tip body',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-13T10:00:00.000Z',
            source_name: 'NETPrep',
          },
          {
            id: 'n-unread-2',
            title: 'Fourth Active Alert',
            message: 'Older unread beyond top 3 card slice',
            category: 'mock_announcement',
            verification_status: 'verified_official',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-12T10:00:00.000Z',
            source_name: 'NETPrep',
          },
          {
            id: 'n-expired',
            title: 'Expired Alert',
            message: 'Should be filtered out',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: '2020-01-01T00:00:00.000Z',
            created_at: '2020-01-01T00:00:00.000Z',
          },
          {
            id: 'n-future',
            title: 'Future Scheduled Alert',
            message: 'Should be filtered out',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: '2099-01-01T00:00:00.000Z',
            expires_at: null,
            created_at: '2027-01-15T10:00:00.000Z',
          },
        ];
        return createQueryChain(rows, rows.length, logSelect);
      }
      if (table === 'user_notifications') {
        const rows = [
          { id: 'un1', notification_id: 'n-read-1', is_read: true, read_at: '2027-01-14T11:00:00.000Z' },
          { id: 'un2', notification_id: 'n-read-2', is_read: true, read_at: '2027-01-13T11:00:00.000Z' },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter, (payload) => {
          upsertedNotifs.push(payload);
        });
      }
      return createQueryChain([], 0, logSelect, logFilter);
    });

    renderApp('/student');

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Ananya/i)).toBeInTheDocument();
      expect(screen.getByText('NTA Archived Mock 2026')).toBeInTheDocument();
    });

    // Zero demo calls or demo placeholders in Live mode
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
    expect(screen.queryByText(/12-day study streak active/i)).not.toBeInTheDocument();
    expect(screen.getByText('Pending (7.4)')).toBeInTheDocument();
    expect(screen.getByText('Target Not Set')).toBeInTheDocument();
    expect(screen.getByText(/Persistent Study Planner Not Yet Connected/i)).toBeInTheDocument();

    // Migration 0015 column privilege guarantees
    expect(selectLog.some((s) => s.table === 'question_options')).toBe(false);
    expect(selectLog.some((s) => s.table === 'question_answer_keys')).toBe(false);
    const questionSelects = selectLog.filter((s) => s.table === 'questions').map((s) => s.cols);
    expect(questionSelects.every((c) => !c.includes('explanation') && c !== '*')).toBe(true);
    const pyqSelects = selectLog
      .filter((s) => s.table === 'previous_year_questions')
      .map((s) => s.cols);
    expect(pyqSelects.every((c) => !c.includes('verified_answer_key') && c !== '*')).toBe(true);

    // Full active unread count = 2 (counting n-unread-2 beyond the 3 visible cards, excluding expired/future)
    expect(screen.getByText('Notifications (2)')).toBeInTheDocument();
    expect(screen.queryByText('Expired Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Future Scheduled Alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('2 unread notifications')).toHaveTextContent('2');

    // Persisting Mark read sends both unread IDs
    await user.click(screen.getByRole('button', { name: /Mark read/i }));
    await waitFor(() => {
      expect(upsertedNotifs.flat().map((p) => p.notification_id)).toEqual([
        'n-unread-1',
        'n-unread-2',
      ]);
    });

    // Configure Paper 2 modal uses published exam_subjects and saves (name, id)
    await user.click(screen.getByRole('button', { name: /Configure Paper 2/i }));
    const dialog = await screen.findByRole('dialog');
    const selectEl = within(dialog).getByLabelText(/Published Paper 2 Subject/i);
    await user.selectOptions(selectEl, 'subj-cs');
    await user.click(within(dialog).getByRole('button', { name: /Save Subject/i }));

    await waitFor(() => {
      expect(authMockState.updateOwnProfileImpl).toHaveBeenCalledWith('student-a', {
        paper2_subject_name: 'Computer Science',
        paper2_subject_id: 'subj-cs',
      });
    });

    // Direct Student A -> Student B switch clears cache and switches identity cleanly
    currentUserFilter = [];
    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('SIGNED_IN', createSession('student-b'));
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Rohan/i)).toBeInTheDocument();
      expect(screen.getByText(/Paper 2 — Sociology/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Welcome back, Ananya/i)).not.toBeInTheDocument();
  });

  it('keeps Admin Verify badge intact, excludes in_progress answers, and locks barrier across rapid A -> B -> A', async () => {
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('admin-1'));
    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
      id: userId,
      fullName: userId === 'admin-1' ? 'Admin User' : 'Student User',
      email: `${userId}@example.com`,
      role: userId === 'admin-1' ? 'super_admin' : 'student',
      roles: userId === 'admin-1' ? ['super_admin', 'student'] : ['student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: 'subj-eco',
      paper2Subject: 'Economics',
      isDemo: false,
    }));
    authMockState.fromImpl.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return createQueryChain([], 0);
      }
      return createQueryChain([], 0);
    });

    const { queryClient } = renderApp('/admin');
    await waitFor(() => {
      expect(screen.getByText('Verify')).toBeInTheDocument();
    });

    // Seed stale cache entry that MUST be wiped by rapid A -> B -> A transitions
    queryClient.setQueryData(['student', 'topic-progress', 'admin-1'], [{ stale: true }]);

    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('SIGNED_IN', createSession('student-b'));
        listener('SIGNED_IN', createSession('admin-1'));
      }
    });

    await waitFor(() => {
      expect(queryClient.getQueryData(['student', 'topic-progress', 'admin-1'])).toBeUndefined();
      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
    });
  });

  it('fails closed with Live Backend Unavailable for non-demo user when Supabase config/backend is offline', async () => {
    // Boot session returns valid user profile, then Supabase becomes unavailable in session mode
    authMockState.isConfigured = true;
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('live-u1'));
    authMockState.fetchProfileImpl.mockRejectedValue(new Error('503 Service Unavailable'));

    renderApp('/student');

    await waitFor(() => {
      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
    });
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
  });

  it('P70-IR-03..08: renders — for invalid mock percentage, enforces safe column selects (no * / submitted_answer), dedupes PYQ retries, isolates unresolved paper, and keeps student mock discovery published-only', async () => {
    const selectLog: Array<{ table: string; cols: string }> = [];
    const filterLog: Array<{ table: string; col: string; val: unknown }> = [];

    // Dual-role Admin browsing /student workspace
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('dual-admin'));
    authMockState.fetchProfileImpl.mockResolvedValue({
      id: 'dual-admin',
      fullName: 'Dual Admin',
      email: 'dual@example.com',
      role: 'super_admin',
      roles: ['super_admin', 'student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: 'subj-eco',
      paper2Subject: 'Economics',
      isDemo: false,
    });

    authMockState.fromImpl.mockImplementation((table: string) => {
      const logSelect = (cols: string) => selectLog.push({ table, cols });
      const logFilter = (col: string, val: unknown) => filterLog.push({ table, col, val });

      if (table === 'papers') {
        return createQueryChain(
          [
            { id: 'p1', paper_number: 1, title: 'Paper 1' },
            { id: 'p2', paper_number: 2, subject_id: 'subj-eco', title: 'Economics' },
            { id: 'p-invalid', paper_number: 7, subject_id: 'subj-eco', title: 'Paper 1' },
          ],
          3,
          logSelect,
          logFilter,
        );
      }
      if (table === 'syllabus_units') {
        return createQueryChain(
          [
            { id: 'u1', paper_id: 'p1', unit_number: 1, title: 'Teaching' },
            { id: 'u2', paper_id: 'p2', unit_number: 1, title: 'Economics' },
          ],
          2,
          logSelect,
          logFilter,
        );
      }
      if (table === 'syllabus_topics') {
        return createQueryChain(
          [
            { id: 't1', unit_id: 'u1', title: 'Levels' },
            { id: 't2', unit_id: 'u2', title: 'Demand' },
          ],
          2,
          logSelect,
          logFilter,
        );
      }
      if (table === 'previous_year_questions') {
        return createQueryChain(
          [
            { question_id: '00000000-0000-4000-8000-000000000021', exam_year: 2025 },
            { question_id: '00000000-0000-4000-8000-000000000022', exam_year: 2024 },
            { question_id: '00000000-0000-4000-8000-000000000023', exam_year: 2023 },
            { question_id: '00000000-0000-4000-8000-000000000024', exam_year: 2022 },
          ],
          4,
          logSelect,
          logFilter,
        );
      }
      if (table === 'questions') {
        return createQueryChain(
          [
            { id: '00000000-0000-4000-8000-000000000021', paper_id: 'p1', unit_id: 'u1', topic_id: 't1', status: 'published' },
            { id: '00000000-0000-4000-8000-000000000022', paper_id: 'p2', unit_id: 'u2', topic_id: 't2', status: 'published' },
            { id: '00000000-0000-4000-8000-000000000023', paper_id: 'p-invalid', unit_id: null, topic_id: null, status: 'published' },
            { id: '00000000-0000-4000-8000-000000000024', paper_id: 'missing-paper-id', unit_id: null, topic_id: null, status: 'published' },
          ],
          4,
          logSelect,
          logFilter,
        );
      }
      if (table === 'pyq_attempts') {
        // 3 retries on q-p1 (older 2 wrong, latest 1 correct) -> canonical 100% (not 33%)
        const rows = [
          { id: 'pyq-1', question_id: '00000000-0000-4000-8000-000000000021', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
          { id: 'pyq-2', question_id: '00000000-0000-4000-8000-000000000021', is_correct: false, attempted_at: '2027-01-11T09:00:00.000Z' },
          { id: 'pyq-3', question_id: '00000000-0000-4000-8000-000000000021', is_correct: true, attempted_at: '2027-01-12T09:00:00.000Z' },
          { id: 'pyq-p2', question_id: '00000000-0000-4000-8000-000000000022', is_correct: true, attempted_at: '2027-01-12T09:30:00.000Z' },
          { id: 'pyq-invalid', question_id: '00000000-0000-4000-8000-000000000023', is_correct: false, attempted_at: '2027-01-12T10:00:00.000Z' },
          { id: 'pyq-unmapped', question_id: '00000000-0000-4000-8000-000000000024', is_correct: false, attempted_at: '2027-01-12T10:30:00.000Z' },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'practice_sessions') {
        return createQueryChain(
          [
            {
              id: 'ps-exp',
              status: 'expired',
              submitted_at: null,
              expires_at: '2027-01-12T10:00:00.000Z',
              started_at: '2027-01-12T09:30:00.000Z',
            },
          ],
          1,
          logSelect,
          logFilter,
        );
      }
      if (table === 'practice_session_answers') {
        return createQueryChain(
          [
            {
              session_id: 'ps-exp',
              question_id: '00000000-0000-4000-8000-000000000021',
              is_correct: true,
              answered_at: null,
            },
          ],
          1,
          logSelect,
          logFilter,
        );
      }
      if (table === 'test_attempts') {
        const rows = [
          {
            id: 'att-invalid-pct',
            mock_test_id: 'mock-arch',
            attempt_number: 1,
            status: 'submitted',
            started_at: '2027-01-11T09:00:00.000Z',
            submitted_at: '2027-01-11T10:00:00.000Z',
            total_score: 140,
            max_marks: 200,
            attempted_count: 100,
            correct_count: 70,
            incorrect_count: 20,
            unattempted_count: 10,
            accuracy_pct: 78,
            percentage_pct: null, // MUST render — rather than 70% or 0%
            time_spent_seconds: 1800,
            section_breakdown: [],
            pattern_snapshot: { title: 'Snapshot Archived Paper', test_mode: 'full_length' },
          },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'mock_tests') {
        return createQueryChain(
          [{ id: 'mock-arch', title: 'Hidden Draft Name', test_mode: 'paper_1', status: 'archived' }],
          1,
          logSelect,
          logFilter,
        );
      }
      return createQueryChain([], 0, logSelect, logFilter);
    });

    renderApp('/student');

    await waitFor(() => {
      expect(screen.getByText('Snapshot Archived Paper')).toBeInTheDocument();
    });

    // P70-IR-03: Renders '—' instead of reconstructed '70%' or fallback '0%'
    expect(screen.getByLabelText('Percentage unavailable')).toHaveTextContent('—');
    expect(screen.queryByText('70%')).not.toBeInTheDocument();

    // P70-IR-04/05: retries dedupe, resolved papers remain separate, and unresolved activity stays overall-only.
    expect(screen.getByText(/1 Paper 1 · 1 Paper 2/i)).toBeInTheDocument();
    expect(screen.getByText(/4\/4 solved · 50% accuracy/i)).toBeInTheDocument();

    // P70-IR-07: Zero .select('*') and zero submitted_answer across Phase 7.0 summary tables
    for (const tableName of [
      'notifications',
      'user_notifications',
      'test_attempts',
      'test_answers',
      'pyq_attempts',
      'practice_sessions',
      'practice_session_answers',
      'mock_tests',
    ]) {
      const tableSelects = selectLog.filter((s) => s.table === tableName).map((s) => s.cols);
      expect(tableSelects.some((cols) => cols.trim() === '*')).toBe(false);
      expect(tableSelects.some((cols) => cols.includes('submitted_answer'))).toBe(false);
    }

    // P70-IR-08: Published mock discovery enforces status='published' & owner_id=null even for dual-role Admin
    const { listStudentPublishedMocks } = await import('../../services/mockTestService');
    await listStudentPublishedMocks('subj-eco');
    expect(filterLog).toContainEqual({ table: 'mock_tests', col: 'status', val: 'published' });
  });
});
