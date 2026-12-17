import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AdminLayout } from './layouts/AdminLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { StudentLayout } from './layouts/StudentLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminContentManagementPage } from './pages/admin/AdminContentManagementPage';
import { AdminExamManagementPage } from './pages/admin/AdminExamManagementPage';
import { AdminMockBuilderPage } from './pages/admin/AdminMockBuilderPage';
import { AdminModulePage } from './pages/admin/AdminModulePage';
import { AdminPyqManagementPage } from './pages/admin/AdminPyqManagementPage';
import { AdminQuestionBankPage } from './pages/admin/AdminQuestionBankPage';
import { AdminSyllabusManagementPage } from './pages/admin/AdminSyllabusManagementPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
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
import { StudentMockSimulatorPage } from './pages/student/StudentMockSimulatorPage';
import { StudentMocksHubPage } from './pages/student/StudentMocksHubPage';
import { StudentModulePage } from './pages/student/StudentModulePage';
import { StudentNotificationsPage } from './pages/student/StudentNotificationsPage';
import { StudentPracticeAnalyticsPage } from './pages/student/StudentPracticeAnalyticsPage';
import { StudentPracticeHubPage } from './pages/student/StudentPracticeHubPage';
import { StudentPracticeSessionPage } from './pages/student/StudentPracticeSessionPage';
import { StudentPyqPracticePage } from './pages/student/StudentPyqPracticePage';
import { StudentResourcesPage } from './pages/student/StudentResourcesPage';
import { StudentSyllabusPage } from './pages/student/StudentSyllabusPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppRoutes() {
  return (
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
