import type {
  ContinueLearningItem,
  DailyTargetItem,
  MockTestResultSummary,
  NotificationItem,
  PaperProgressMetrics,
  UpcomingTaskItem,
  WeakTopicItem,
} from '../../types/domain';

export const DEMO_DATASET_LABEL = 'Phase 1 Demo Preparation Profile (Non-Production Sample)';

export const DEMO_PAPER_1_METRICS: PaperProgressMetrics = {
  paperCode: 'paper_1',
  title: 'Paper 1 — Teaching & Research Aptitude',
  subtitle: 'General Paper · 10 Core Units',
  totalUnits: 10,
  completedUnits: 4,
  totalTopics: 54,
  completedTopics: 25,
  masteredTopics: 11,
  needsRevisionTopics: 7,
  syllabusCompletionPct: 46,
  examReadinessPct: 58,
  pyqsSolved: 285,
  pyqsTotal: 600,
  averageAccuracyPct: 68,
};

export function createDemoPaper2Metrics(subjectName: string): PaperProgressMetrics {
  return {
    paperCode: 'paper_2',
    title: `Paper 2 — ${subjectName}`,
    subtitle: 'Configurable Subject Syllabus · 10 Core Units',
    totalUnits: 10,
    completedUnits: 3,
    totalTopics: 80,
    completedTopics: 29,
    masteredTopics: 14,
    needsRevisionTopics: 9,
    syllabusCompletionPct: 36,
    examReadinessPct: 51,
    pyqsSolved: 410,
    pyqsTotal: 1200,
    averageAccuracyPct: 63,
  };
}

export const DEMO_DAILY_TARGETS: DailyTargetItem[] = [
  {
    id: 'dt-1',
    title: 'Research Ethics & Plagiarism Thresholds (Notes + Summary)',
    paper: 'Paper 1',
    unit: 'Unit 2 · Research Aptitude',
    estimatedMinutes: 45,
    completedMinutes: 45,
    completed: true,
    activityType: 'reading',
  },
  {
    id: 'dt-2',
    title: 'Data Interpretation — Ratio & Percentage Table Sets (15 PYQs)',
    paper: 'Paper 1',
    unit: 'Unit 7 · Data Interpretation',
    estimatedMinutes: 40,
    completedMinutes: 25,
    completed: false,
    activityType: 'pyq',
  },
  {
    id: 'dt-3',
    title: 'Core Conceptual Lecture & Worked Examples Block',
    paper: 'Paper 2',
    unit: 'Unit 3 · Core Domain Foundations',
    estimatedMinutes: 60,
    completedMinutes: 0,
    completed: false,
    activityType: 'video',
  },
  {
    id: 'dt-4',
    title: 'Spaced Revision: Indian Logic (Pramanas & Hetvabhasa)',
    paper: 'Paper 1',
    unit: 'Unit 6 · Logical Reasoning',
    estimatedMinutes: 30,
    completedMinutes: 0,
    completed: false,
    activityType: 'revision',
  },
];

export const DEMO_CONTINUE_LEARNING: ContinueLearningItem[] = [
  {
    id: 'cl-1',
    title: 'Types of Research & Experimental Design Validity',
    paper: 'Paper 1',
    unitName: 'Unit 2 · Research Aptitude',
    topicName: 'Research Methodology & Validity',
    resourceType: 'notes',
    progressPct: 72,
    lastAccessedLabel: 'Today · 2 hours ago',
    route: '/student/syllabus',
  },
  {
    id: 'cl-2',
    title: 'Indian Logic: Anumana & Fallacies Lecture Series',
    paper: 'Paper 1',
    unitName: 'Unit 6 · Logical Reasoning',
    topicName: 'Indian Logic (Pramanas)',
    resourceType: 'video',
    progressPct: 48,
    lastAccessedLabel: 'Yesterday',
    route: '/student/resources',
  },
  {
    id: 'cl-3',
    title: 'Paper 2 Unit 3 PYQ Drill (2019–2024 Curated Set)',
    paper: 'Paper 2',
    unitName: 'Unit 3 · Core Domain',
    topicName: 'Analytical & Applied Concepts',
    resourceType: 'pyq',
    progressPct: 60,
    lastAccessedLabel: '2 days ago',
    route: '/student/practice',
  },
];

export const DEMO_UPCOMING_TASKS: UpcomingTaskItem[] = [
  {
    id: 'ut-1',
    title: 'Paper 1 Sectional Mock Test #04 (50 Questions · Timed)',
    dueLabel: 'Tomorrow · 09:00 AM',
    priority: 'high',
    category: 'mock_test',
    paper: 'Paper 1',
    completed: false,
  },
  {
    id: 'ut-2',
    title: 'Re-attempt 18 Incorrect PYQs from ICT & Digital Initiatives',
    dueLabel: 'In 2 days',
    priority: 'medium',
    category: 'revision',
    paper: 'Paper 1',
    completed: false,
  },
  {
    id: 'ut-3',
    title: 'Complete Paper 2 Unit 4 Reading & Formula Sheet',
    dueLabel: 'This Saturday',
    priority: 'medium',
    category: 'syllabus',
    paper: 'Paper 2',
    completed: false,
  },
];

export const DEMO_RECENT_TEST_RESULTS: MockTestResultSummary[] = [
  {
    id: 'mtr-1',
    testTitle: 'Paper 1 Full-Unit Benchmark #03',
    paperLabel: 'Paper 1',
    attemptedAt: '3 days ago',
    score: 72,
    maxScore: 100,
    percentagePct: 72,
    percentileEstimateLabel: 'Demo Benchmark',
    timeTakenMinutes: 54,
  },
  {
    id: 'mtr-2',
    testTitle: 'Paper 2 Diagnostic Sectional #02',
    paperLabel: 'Paper 2',
    attemptedAt: '6 days ago',
    score: 124,
    maxScore: 200,
    percentagePct: 62,
    percentileEstimateLabel: 'Demo Benchmark',
    timeTakenMinutes: 108,
  },
  {
    id: 'mtr-3',
    testTitle: 'Paper 1 PYQ Mixed Sprint (2022–2024)',
    paperLabel: 'Paper 1',
    attemptedAt: '10 days ago',
    score: 64,
    maxScore: 100,
    percentagePct: 64,
    percentileEstimateLabel: 'Demo Benchmark',
    timeTakenMinutes: 57,
  },
];

export const DEMO_WEAK_TOPICS: WeakTopicItem[] = [
  {
    id: 'wt-1',
    topicName: 'Hetvabhasa (Fallacies in Indian Logic)',
    unitName: 'Unit 6 · Logical Reasoning',
    paper: 'Paper 1',
    accuracyPct: 44,
    attemptsCount: 25,
    recommendedAction: 'Review fallacy table & solve 15 targeted PYQs',
    status: 'needs_revision',
  },
  {
    id: 'wt-2',
    topicName: 'Higher Education Policy Commissions & NIRF Parameters',
    unitName: 'Unit 10 · Higher Education System',
    paper: 'Paper 1',
    accuracyPct: 48,
    attemptsCount: 29,
    recommendedAction: 'Read verified policy comparison matrix',
    status: 'needs_revision',
  },
  {
    id: 'wt-3',
    topicName: 'Assertion-Reason Conceptual Traps (Unit 2)',
    unitName: 'Unit 2 · Paper 2 Specialization',
    paper: 'Paper 2',
    accuracyPct: 51,
    attemptsCount: 35,
    recommendedAction: 'Complete 20-question guided practice set',
    status: 'in_progress',
  },
];

export const DEMO_STUDENT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'sn-1',
    title: '2027 Official NTA Information Bulletin Tracker',
    message:
      'Monitoring ugcnet.nta.ac.in. No official 2027 dates or rule changes have been published yet.',
    category: 'official_nta',
    timestampLabel: 'Verified check today',
    unread: true,
    verificationStatus: 'pending_official_2027_bulletin',
    sourceLabel: 'ugcnet.nta.ac.in',
  },
  {
    id: 'sn-2',
    title: 'Revision Cycle Due: Indian Logic & ICT Protocols',
    message:
      '7 topics crossed your 7-day spaced repetition threshold. Schedule a 30-minute drill today.',
    category: 'revision_alert',
    timestampLabel: 'Today · 08:00 AM',
    unread: true,
    verificationStatus: 'educational_guidance',
  },
  {
    id: 'sn-3',
    title: 'New Study Guide Published: Research Sampling Errors',
    message: 'Added concise Type I / Type II error matrix and 12 solved PYQs.',
    category: 'new_material',
    timestampLabel: 'Yesterday',
    unread: false,
    verificationStatus: 'educational_guidance',
  },
];

export const DEMO_ACCURACY_TREND = [
  { session: 'Wk 1', paper1: 54, paper2: 49 },
  { session: 'Wk 2', paper1: 59, paper2: 52 },
  { session: 'Wk 3', paper1: 63, paper2: 56 },
  { session: 'Wk 4', paper1: 68, paper2: 60 },
  { session: 'Wk 5', paper1: 72, paper2: 62 },
];
