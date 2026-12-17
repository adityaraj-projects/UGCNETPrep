import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AdminLayout } from './layouts/AdminLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { StudentLayout } from './layouts/StudentLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { AboutPage } from './pages/public/AboutPage';
import { ExamInfoPreviewPage } from './pages/public/ExamInfoPreviewPage';
import { FeaturesPage } from './pages/public/FeaturesPage';
import { LandingPage } from './pages/public/LandingPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentExamInfoPage } from './pages/student/StudentExamInfoPage';
import { StudentNotificationsPage } from './pages/student/StudentNotificationsPage';
import { StudentPyqPracticePage } from './pages/student/StudentPyqPracticePage';
import { StudentSyllabusPage } from './pages/student/StudentSyllabusPage';

// Route-level code splitting for heavy Student & Admin workspaces + Recharts modules
const StudentMockSimulatorPage = lazy(() =>
  import('./pages/student/StudentMockSimulatorPage').then((m) => ({
    default: m.StudentMockSimulatorPage,
  })),
);
const StudentMocksHubPage = lazy(() =>
  import('./pages/student/StudentMocksHubPage').then((m) => ({ default: m.StudentMocksHubPage })),
);
const StudentModulePage = lazy(() =>
  import('./pages/student/StudentModulePage').then((m) => ({ default: m.StudentModulePage })),
);
const StudentPracticeAnalyticsPage = lazy(() =>
  import('./pages/student/StudentPracticeAnalyticsPage').then((m) => ({
    default: m.StudentPracticeAnalyticsPage,
  })),
);
const StudentPracticeHubPage = lazy(() =>
  import('./pages/student/StudentPracticeHubPage').then((m) => ({
    default: m.StudentPracticeHubPage,
  })),
);
const StudentPracticeSessionPage = lazy(() =>
  import('./pages/student/StudentPracticeSessionPage').then((m) => ({
    default: m.StudentPracticeSessionPage,
  })),
);
const StudentResourcesPage = lazy(() =>
  import('./pages/student/StudentResourcesPage').then((m) => ({ default: m.StudentResourcesPage })),
);

const AdminContentManagementPage = lazy(() =>
  import('./pages/admin/AdminContentManagementPage').then((m) => ({
    default: m.AdminContentManagementPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminExamManagementPage = lazy(() =>
  import('./pages/admin/AdminExamManagementPage').then((m) => ({
    default: m.AdminExamManagementPage,
  })),
);
const AdminMockBuilderPage = lazy(() =>
  import('./pages/admin/AdminMockBuilderPage').then((m) => ({ default: m.AdminMockBuilderPage })),
);
const AdminModulePage = lazy(() =>
  import('./pages/admin/AdminModulePage').then((m) => ({ default: m.AdminModulePage })),
);
const AdminPyqManagementPage = lazy(() =>
  import('./pages/admin/AdminPyqManagementPage').then((m) => ({
    default: m.AdminPyqManagementPage,
  })),
);
const AdminQuestionBankPage = lazy(() =>
  import('./pages/admin/AdminQuestionBankPage').then((m) => ({
    default: m.AdminQuestionBankPage,
  })),
);
const AdminSyllabusManagementPage = lazy(() =>
  import('./pages/admin/AdminSyllabusManagementPage').then((m) => ({
    default: m.AdminSyllabusManagementPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteLoadingFallback() {
  return (
    <div
      className="mx-auto flex min-h-[45vh] max-w-7xl items-center justify-center px-4 py-12"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 text-sm font-medium text-slate-600 shadow-xs dark:border-slate-800 dark:bg-[#0D1320] dark:text-slate-300">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        <span>Loading NETPrep module…</span>
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        {/* Public Portal */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/exam-info" element={<ExamInfoPreviewPage />} />
        </Route>

        {/* Authentication */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Student Preparation Panel */}
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={['student', 'admin', 'super_admin', 'manager', 'content_editor']}>
              <StudentLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<StudentDashboardPage />} />
          <Route path="syllabus" element={<StudentSyllabusPage />} />
          <Route path="exam-info" element={<StudentExamInfoPage />} />
          <Route path="planner" element={<StudentModulePage moduleKey="planner" />} />
          <Route path="resources" element={<StudentResourcesPage />} />
          <Route path="practice" element={<StudentPyqPracticePage />} />
          <Route path="mcq" element={<StudentPracticeHubPage />} />
          <Route path="mcq/:sessionId" element={<StudentPracticeSessionPage />} />
          <Route path="mocks" element={<StudentMocksHubPage />} />
          <Route path="mocks/:attemptId" element={<StudentMockSimulatorPage />} />
          <Route path="analytics" element={<StudentPracticeAnalyticsPage />} />
          <Route path="revision" element={<StudentModulePage moduleKey="revision" />} />
          <Route path="notifications" element={<StudentNotificationsPage />} />
        </Route>

        {/* Admin Command Center */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin', 'super_admin']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="exam-info" element={<AdminExamManagementPage />} />
          <Route path="syllabus" element={<AdminSyllabusManagementPage />} />
          <Route path="content" element={<AdminContentManagementPage />} />
          <Route path="assessments" element={<AdminPyqManagementPage />} />
          <Route path="question-bank" element={<AdminQuestionBankPage />} />
          <Route path="mocks" element={<AdminMockBuilderPage />} />
          <Route path="operations" element={<AdminModulePage moduleKey="operations" />} />
          <Route path="analytics" element={<AdminModulePage moduleKey="analytics" />} />
          <Route path="ai-config" element={<AdminModulePage moduleKey="ai-config" />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="settings" element={<AdminModulePage moduleKey="settings" />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ThemeProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
