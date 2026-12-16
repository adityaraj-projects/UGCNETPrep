import type { UserRole } from '../types/domain';

export interface NavItemConfig {
  id: string;
  label: string;
  path: string;
  iconName:
    | 'LayoutDashboard'
    | 'BookOpen'
    | 'CalendarCheck'
    | 'Library'
    | 'FileQuestion'
    | 'ClipboardCheck'
    | 'BarChart3'
    | 'RotateCcw'
    | 'Bell'
    | 'ShieldCheck'
    | 'Layers'
    | 'Video'
    | 'Users'
    | 'Sparkles'
    | 'Settings'
    | 'FileCheck2';
  group: string;
  badge?: string;
  phaseTag?: string;
  allowedRoles?: UserRole[];
}

export const PUBLIC_NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Features', path: '/features' },
  { label: 'Exam Info', path: '/exam-info' },
  { label: 'About NETPrep', path: '/about' },
] as const;

export const STUDENT_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'student-overview',
    label: 'Dashboard',
    path: '/student',
    iconName: 'LayoutDashboard',
    group: 'Preparation',
  },
  {
    id: 'student-syllabus',
    label: 'Syllabus & Progress',
    path: '/student/syllabus',
    iconName: 'BookOpen',
    group: 'Preparation',
    phaseTag: 'Phase 3',
  },
  {
    id: 'student-exam-info',
    label: 'Exam Info & Eligibility',
    path: '/student/exam-info',
    iconName: 'FileCheck2',
    group: 'Preparation',
    phaseTag: 'Phase 3',
  },
  {
    id: 'student-planner',
    label: 'Study Planner',
    path: '/student/planner',
    iconName: 'CalendarCheck',
    group: 'Preparation',
    phaseTag: 'Phase 6',
  },
  {
    id: 'student-resources',
    label: 'Materials & Videos',
    path: '/student/resources',
    iconName: 'Library',
    group: 'Learning Hub',
    phaseTag: 'Phase 4',
  },
  {
    id: 'student-practice',
    label: 'PYQ Archive',
    path: '/student/practice',
    iconName: 'FileQuestion',
    group: 'Learning Hub',
    phaseTag: 'Phase 4',
  },
  {
    id: 'student-mcq',
    label: 'MCQ Practice Engine',
    path: '/student/mcq',
    iconName: 'FileCheck2',
    group: 'Learning Hub',
    phaseTag: 'Phase 5',
  },
  {
    id: 'student-mocks',
    label: 'Mock Examinations',
    path: '/student/mocks',
    iconName: 'ClipboardCheck',
    group: 'Assessment',
    phaseTag: 'Phase 6',
  },
  {
    id: 'student-analytics',
    label: 'Performance Analytics',
    path: '/student/analytics',
    iconName: 'BarChart3',
    group: 'Assessment',
    phaseTag: 'Phase 5',
  },
  {
    id: 'student-revision',
    label: 'Revision Engine',
    path: '/student/revision',
    iconName: 'RotateCcw',
    group: 'Assessment',
    phaseTag: 'Phase 6',
  },
  {
    id: 'student-notifications',
    label: 'Notifications',
    path: '/student/notifications',
    iconName: 'Bell',
    group: 'Updates',
    badge: '2',
  },
];

export const STUDENT_MOBILE_TABS = [
  '/student',
  '/student/syllabus',
  '/student/practice',
  '/student/mocks',
];

export const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'admin-overview',
    label: 'Overview',
    path: '/admin',
    iconName: 'LayoutDashboard',
    group: 'Command Center',
    allowedRoles: ['super_admin', 'admin'],
  },
  {
    id: 'admin-exam-info',
    label: 'Exam Info & Bulletins',
    path: '/admin/exam-info',
    iconName: 'FileCheck2',
    group: 'Official & Policy',
    badge: 'Verify',
    phaseTag: 'Phase 3',
  },
  {
    id: 'admin-syllabus',
    label: 'Syllabus & Subjects',
    path: '/admin/syllabus',
    iconName: 'Layers',
    group: 'Curriculum',
    phaseTag: 'Phase 3',
  },
  {
    id: 'admin-content',
    label: 'Materials & YouTube',
    path: '/admin/content',
    iconName: 'Video',
    group: 'Curriculum',
    phaseTag: 'Phase 4',
  },
  {
    id: 'admin-assessments',
    label: 'PYQ Repository',
    path: '/admin/assessments',
    iconName: 'ClipboardCheck',
    group: 'Assessment Bank',
    phaseTag: 'Phase 4',
  },
  {
    id: 'admin-question-bank',
    label: 'Question Bank (MCQ)',
    path: '/admin/question-bank',
    iconName: 'Layers',
    group: 'Assessment Bank',
    phaseTag: 'Phase 5',
  },
  {
    id: 'admin-mocks',
    label: 'Mock Exam Builder',
    path: '/admin/mocks',
    iconName: 'ClipboardCheck',
    group: 'Assessment Bank',
    phaseTag: 'Phase 6',
  },
  {
    id: 'admin-operations',
    label: 'Plans, Revision & Progress',
    path: '/admin/operations',
    iconName: 'CalendarCheck',
    group: 'Student Operations',
    phaseTag: 'Phase 6',
  },
  {
    id: 'admin-analytics',
    label: 'Analytics & Reports',
    path: '/admin/analytics',
    iconName: 'BarChart3',
    group: 'Insights',
    phaseTag: 'Phase 7',
  },
  {
    id: 'admin-ai',
    label: 'AI Configuration',
    path: '/admin/ai-config',
    iconName: 'Sparkles',
    group: 'Platform',
    phaseTag: 'Phase 9',
  },
  {
    id: 'admin-users',
    label: 'Users & Roles',
    path: '/admin/users',
    iconName: 'Users',
    group: 'Platform',
    phaseTag: 'Phase 2',
  },
  {
    id: 'admin-settings',
    label: 'Application Settings',
    path: '/admin/settings',
    iconName: 'Settings',
    group: 'Platform',
    phaseTag: 'Phase 2',
  },
];

export const ADMIN_MOBILE_TABS = [
  '/admin',
  '/admin/exam-info',
  '/admin/syllabus',
  '/admin/assessments',
];
