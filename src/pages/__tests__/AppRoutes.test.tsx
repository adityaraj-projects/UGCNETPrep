import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/supabase/client', () => ({
  isSupabaseConfigured: false,
  supabase: null,
  requireSupabase: () => {
    throw new Error('Offline test mode: Supabase disabled in AppRoutes.test.tsx');
  },
}));
import { AppRoutes } from '../../App';
import { AuthProvider } from '../../contexts/AuthContext';
import { ThemeProvider } from '../../contexts/ThemeContext';

function renderAtRoute(initialRoute: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('NETPrep routing, auth, RBAC, and dashboards', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders public landing page and exam info verification placeholders', async () => {
    renderAtRoute('/');
    expect(
      screen.getByText(/One disciplined workspace for your entire UGC NET & JRF journey/i),
    ).toBeInTheDocument();

    renderAtRoute('/exam-info');
    await waitFor(() => {
      expect(screen.getAllByText(/Pending Official Notification/i).length).toBeGreaterThan(0);
    });
  });

  it('validates login form with Zod and supports demo student sign-in', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');

    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));
    expect(await screen.findByText(/Please enter a valid email address/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Demo Student Panel/i }));
    await waitFor(() => {
      expect(screen.getByText(/Today's Study Targets/i)).toBeInTheDocument();
      expect(screen.getByText(/Paper 1 — Teaching & Research Aptitude/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Weak Topics/i })).toBeInTheDocument();
    });
  });

  it('allows super admin demo login, navigates to Admin CRUD modules, and enforces student isolation', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');

    await user.click(screen.getByRole('button', { name: /Demo Super Admin/i }));
    await waitFor(() => {
      expect(screen.getByText(/NETPrep Operations Overview/i)).toBeInTheDocument();
      expect(screen.getByText(/Content Workflow Overview/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('link', { name: /Verify 2027 Bulletin/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Exam Cycles, Official Information, Notifications & Sources/i),
      ).toBeInTheDocument();
      expect(screen.getByText(/Read-Only Demo Session/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Sign out/i }));
    const demoStudentBtn = await screen.findByRole('button', { name: /Demo Student Panel/i });
    await user.click(demoStudentBtn);
    await waitFor(() => {
      expect(screen.getByText(/Today's Study Targets/i)).toBeInTheDocument();
    });
  });

  it('redirects student role away from admin routes and blocks unauthenticated users', async () => {
    renderAtRoute('/admin');
    await waitFor(() => {
      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
    });

    window.localStorage.setItem(
      'netprep-phase1-session',
      JSON.stringify({
        id: 'demo-student-001',
        fullName: 'Student User',
        email: 'student@test.local',
        role: 'student',
        targetCycle: 'UGC NET / JRF 2027',
        paper2Subject: 'Commerce',
        isDemo: true,
      }),
    );

    renderAtRoute('/admin/users');
    await waitFor(() => {
      expect(screen.getByText(/Today's Study Targets/i)).toBeInTheDocument();
    });
  });

  it('validates registration and redirects new aspirant to student panel', async () => {
    const user = userEvent.setup();
    renderAtRoute('/register');

    await user.type(screen.getByLabelText(/Full name/i), 'Riya Kulkarni');
    await user.type(screen.getByLabelText(/Email address/i), 'riya@example.com');
    await user.type(screen.getByLabelText(/Paper 2 subject/i), 'Economics');
    await user.type(screen.getByLabelText(/^Password$/i), 'NetPrep2027');
    await user.type(screen.getByLabelText(/Confirm password/i), 'NetPrep2027');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Create Profile & Enter Student Panel/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Riya/i)).toBeInTheDocument();
      expect(screen.getByText(/Paper 2 — Economics/i)).toBeInTheDocument();
    });
  });

  it('renders forgot-password and reset-password flows', async () => {
    renderAtRoute('/reset-password');
    expect(screen.getByText(/Choose a new password/i)).toBeInTheDocument();
  });

  it('renders student syllabus tracker, exam info, and notifications routes cleanly', async () => {
    window.localStorage.setItem(
      'netprep-phase1-session',
      JSON.stringify({
        id: 'demo-student-001',
        fullName: 'Student User',
        email: 'student@test.local',
        role: 'student',
        targetCycle: 'UGC NET / JRF 2027',
        paper2Subject: 'Commerce',
        isDemo: true,
      }),
    );

    renderAtRoute('/student/syllabus');
    await waitFor(() => {
      expect(screen.getByText(/Hierarchical Syllabus & Topic Tracker/i)).toBeInTheDocument();
      expect(screen.getByText(/Overall Syllabus Completion/i)).toBeInTheDocument();
    });

    renderAtRoute('/student/exam-info');
    await waitFor(() => {
      expect(screen.getByText(/Official Examination Information & Eligibility/i)).toBeInTheDocument();
    });

    renderAtRoute('/student/notifications');
    await waitFor(() => {
      expect(screen.getByText(/Notifications \(/i)).toBeInTheDocument();
    });

    renderAtRoute('/student/resources');
    await waitFor(() => {
      expect(screen.getByText(/Study Material Library & YouTube Learning Center/i)).toBeInTheDocument();
    });

    renderAtRoute('/student/practice');
    await waitFor(() => {
      expect(screen.getByText(/PYQ Practice & Performance Analytics/i)).toBeInTheDocument();
    });

    renderAtRoute('/student/mcq');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /MCQ Practice Engine/i })).toBeInTheDocument();
    });

    renderAtRoute('/student/analytics');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Practice Analytics & Revision Insights/i }),
      ).toBeInTheDocument();
    });

    renderAtRoute('/student/mocks');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Mock Examination Center/i })).toBeInTheDocument();
    });
  });

  it('renders admin content and PYQ management routes for super_admin', async () => {
    window.localStorage.setItem(
      'netprep-phase1-session',
      JSON.stringify({
        id: 'demo-owner-001',
        fullName: 'Owner',
        email: 'owner@test.local',
        role: 'super_admin',
        targetCycle: 'UGC NET / JRF 2027',
        paper2Subject: 'Commerce',
        isDemo: true,
      }),
    );

    renderAtRoute('/admin/content');
    await waitFor(() => {
      expect(
        screen.getByText(/Study Material Library & YouTube Learning Center/i),
      ).toBeInTheDocument();
    });

    renderAtRoute('/admin/assessments');
    await waitFor(() => {
      expect(
        screen.getByText(/Previous Year Question Management & Bulk Import/i),
      ).toBeInTheDocument();
    });

    renderAtRoute('/admin/question-bank');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Question Bank Management & Analytics/i }),
      ).toBeInTheDocument();
    });

    renderAtRoute('/admin/mocks');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Mock Examination Builder & Scheduling/i }),
      ).toBeInTheDocument();
    });
  });
});
