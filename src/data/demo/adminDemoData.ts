import type {
  AdminActivityLog,
  AdminQuickAction,
  AdminStatCard,
  ContentPipelineModule,
} from '../../types/domain';

export const DEMO_ADMIN_STATS: AdminStatCard[] = [
  {
    id: 'stat-syllabus',
    label: 'Published Syllabus Units',
    value: '20',
    changeLabel: '10 Paper 1 · 10 Paper 2 (Configurable)',
    trend: 'neutral',
    moduleRoute: '/admin/syllabus',
  },
  {
    id: 'stat-questions',
    label: 'Validated PYQs & MCQs',
    value: '1,840',
    changeLabel: '+120 queued in Review',
    trend: 'up',
    moduleRoute: '/admin/assessments',
  },
  {
    id: 'stat-materials',
    label: 'Study Materials & Videos',
    value: '264',
    changeLabel: '148 PDFs · 116 Embedded Lectures',
    trend: 'up',
    moduleRoute: '/admin/content',
  },
  {
    id: 'stat-bulletins',
    label: 'Official 2027 Verification',
    value: 'Pending',
    changeLabel: 'Awaiting NTA 2027 Bulletin',
    trend: 'attention',
    moduleRoute: '/admin/exam-info',
  },
];

export const DEMO_CONTENT_PIPELINE: ContentPipelineModule[] = [
  {
    id: 'cp-syllabus',
    moduleName: 'Syllabus Topics & Subtopics',
    draft: 18,
    review: 9,
    published: 134,
    archived: 4,
    route: '/admin/syllabus',
  },
  {
    id: 'cp-materials',
    moduleName: 'Study Materials (PDF & Notes)',
    draft: 12,
    review: 7,
    published: 148,
    archived: 6,
    route: '/admin/content',
  },
  {
    id: 'cp-videos',
    moduleName: 'YouTube Video Resources',
    draft: 8,
    review: 5,
    published: 116,
    archived: 2,
    route: '/admin/content',
  },
  {
    id: 'cp-pyqs',
    moduleName: 'PYQ Archive (Year-Tagged)',
    draft: 45,
    review: 60,
    published: 1120,
    archived: 10,
    route: '/admin/assessments',
  },
  {
    id: 'cp-mcqs',
    moduleName: 'Practice MCQ Bank',
    draft: 64,
    review: 60,
    published: 720,
    archived: 15,
    route: '/admin/assessments',
  },
  {
    id: 'cp-mocks',
    moduleName: 'Mock Examinations',
    draft: 3,
    review: 2,
    published: 14,
    archived: 1,
    route: '/admin/assessments',
  },
];

export const DEMO_ADMIN_ACTIVITY: AdminActivityLog[] = [
  {
    id: 'act-1',
    actor: 'Super Admin (Owner)',
    action: 'Marked official cycle tracker as',
    target: 'Pending NTA 2027 Information Bulletin',
    timestamp: 'Today · 11:20 AM',
    status: 'verified',
  },
  {
    id: 'act-2',
    actor: 'Super Admin (Owner)',
    action: 'Moved 25 Paper 1 PYQs to',
    target: 'Unit 6 · Logical Reasoning Review Queue',
    timestamp: 'Today · 09:45 AM',
    status: 'pending_review',
  },
  {
    id: 'act-3',
    actor: 'Super Admin (Owner)',
    action: 'Published study note',
    target: 'Research Sampling & Validity Matrix (PDF)',
    timestamp: 'Yesterday · 06:15 PM',
    status: 'published',
  },
  {
    id: 'act-4',
    actor: 'Super Admin (Owner)',
    action: 'Updated configurable Paper 2 template',
    target: '10-Unit Subject Hierarchy Blueprint',
    timestamp: '2 days ago',
    status: 'updated',
  },
];

export const DEMO_ADMIN_QUICK_ACTIONS: AdminQuickAction[] = [
  {
    id: 'qa-exam-info',
    label: 'Verify Official NTA Source',
    description: 'Review or attach official 2027 bulletin URL and verification status.',
    route: '/admin/exam-info',
    category: 'exam',
  },
  {
    id: 'qa-syllabus',
    label: 'Configure Paper 2 Subject',
    description: 'Customize Paper 2 subject name, units, and progress weight formula.',
    route: '/admin/syllabus',
    category: 'content',
  },
  {
    id: 'qa-pyq',
    label: 'Add or Validate PYQs',
    description: 'Inspect draft PYQs, answer keys, and year-shift attribution.',
    route: '/admin/assessments',
    category: 'assessment',
  },
  {
    id: 'qa-study-plan',
    label: 'Manage Recommended Plans',
    description: 'Configure daily & weekly preparation templates and spaced intervals.',
    route: '/admin/operations',
    category: 'system',
  },
];

export const DEMO_PIPELINE_CHART_DATA = [
  { name: 'Syllabus', published: 134, review: 9, draft: 18 },
  { name: 'Materials', published: 148, review: 7, draft: 12 },
  { name: 'Videos', published: 116, review: 5, draft: 8 },
  { name: 'PYQs', published: 1120, review: 60, draft: 45 },
  { name: 'MCQs', published: 720, review: 60, draft: 64 },
];
