export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'student'
  | 'manager'
  | 'content_editor';

export type ActiveWorkspace = 'admin' | 'student';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  targetCycle: string;
  paper2SubjectId?: string | null;
  paper2Subject: string;
  isDemo: boolean;
}

export type VerificationStatus =
  | 'verified_official'
  | 'pending_official_2027_bulletin'
  | 'pending_official_notification'
  | 'under_review'
  | 'archived'
  | 'educational_guidance';

export interface OfficialExamRecord {
  id: string;
  title: string;
  category: 'overview' | 'structure' | 'eligibility' | 'pattern' | 'dates' | 'cutoff';
  summary: string;
  details: string[];
  sourceTitle: string;
  sourceUrl: string;
  publicationDate: string | null;
  lastVerifiedDate: string;
  applicableCycle: string;
  verificationStatus: VerificationStatus;
}

export type TopicStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'needs_revision'
  | 'mastered';

export type ContentStatus = 'draft' | 'review' | 'published' | 'archived';

export interface ProgressWeights {
  conceptReading: number;
  videoLectures: number;
  practiceMcqs: number;
  pyqDrills: number;
  revisionCycles: number;
}

export interface PaperProgressMetrics {
  paperCode: 'paper_1' | 'paper_2';
  title: string;
  subtitle: string;
  totalUnits: number;
  completedUnits: number;
  totalTopics: number;
  completedTopics: number;
  masteredTopics: number;
  needsRevisionTopics: number;
  syllabusCompletionPct: number;
  examReadinessPct: number;
  pyqsSolved: number;
  pyqsTotal: number;
  averageAccuracyPct: number;
}

export interface DailyTargetItem {
  id: string;
  title: string;
  paper: 'Paper 1' | 'Paper 2' | 'Mixed';
  unit: string;
  estimatedMinutes: number;
  completedMinutes: number;
  completed: boolean;
  activityType: 'reading' | 'video' | 'pyq' | 'mock' | 'revision';
}

export interface ContinueLearningItem {
  id: string;
  title: string;
  paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
  unitName: string;
  topicName: string;
  resourceType: 'video' | 'notes' | 'pyq';
  progressPct: number;
  lastAccessedLabel: string;
  route: string;
}

export interface UpcomingTaskItem {
  id: string;
  title: string;
  dueLabel: string;
  priority: 'high' | 'medium' | 'low';
  category: 'revision' | 'mock_test' | 'syllabus' | 'pyq';
  paper: 'Paper 1' | 'Paper 2' | 'Full Length';
  completed: boolean;
}

export interface MockTestResultSummary {
  id: string;
  testTitle: string;
  paperLabel: string;
  attemptedAt: string;
  score: number;
  maxScore: number;
  percentagePct: number | null;
  percentileEstimateLabel: string;
  timeTakenMinutes: number;
  mockStatus?: 'published' | 'draft' | 'archived' | 'unknown';
}

export interface WeakTopicItem {
  id: string;
  topicName: string;
  unitName: string;
  paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
  accuracyPct: number;
  attemptsCount: number;
  recommendedAction: string;
  status: TopicStatus;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category:
    | 'official_nta'
    | 'study_reminder'
    | 'mock_announcement'
    | 'new_material'
    | 'revision_alert';
  timestampLabel: string;
  unread: boolean;
  verificationStatus: VerificationStatus;
  sourceLabel?: string;
}

export interface AdminStatCard {
  id: string;
  label: string;
  value: string;
  changeLabel: string;
  trend: 'up' | 'neutral' | 'attention';
  moduleRoute: string;
}

export interface ContentPipelineModule {
  id: string;
  moduleName: string;
  draft: number;
  review: number;
  published: number;
  archived: number;
  route: string;
}

export interface AdminActivityLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  status: 'published' | 'updated' | 'pending_review' | 'verified';
}

export interface AdminQuickAction {
  id: string;
  label: string;
  description: string;
  route: string;
  category: 'content' | 'exam' | 'assessment' | 'system';
}
