import {
  DEMO_ADMIN_ACTIVITY,
  DEMO_ADMIN_QUICK_ACTIONS,
  DEMO_ADMIN_STATS,
  DEMO_CONTENT_PIPELINE,
  DEMO_PIPELINE_CHART_DATA,
} from '../data/demo/adminDemoData';
import { OFFICIAL_EXAM_RECORDS } from '../data/demo/officialExamFramework';
import {
  createDemoPaper2Metrics,
  DEMO_ACCURACY_TREND,
  DEMO_CONTINUE_LEARNING,
  DEMO_DAILY_TARGETS,
  DEMO_PAPER_1_METRICS,
  DEMO_RECENT_TEST_RESULTS,
  DEMO_STUDENT_NOTIFICATIONS,
  DEMO_UPCOMING_TASKS,
  DEMO_WEAK_TOPICS,
} from '../data/demo/studentDemoData';

export async function fetchOfficialExamFramework() {
  return OFFICIAL_EXAM_RECORDS;
}

export async function fetchStudentDashboardData(paper2Subject: string) {
  return {
    paper1: DEMO_PAPER_1_METRICS,
    paper2: createDemoPaper2Metrics(paper2Subject),
    dailyTargets: DEMO_DAILY_TARGETS,
    continueLearning: DEMO_CONTINUE_LEARNING,
    upcomingTasks: DEMO_UPCOMING_TASKS,
    recentTests: DEMO_RECENT_TEST_RESULTS,
    weakTopics: DEMO_WEAK_TOPICS,
    notifications: DEMO_STUDENT_NOTIFICATIONS,
    accuracyTrend: DEMO_ACCURACY_TREND,
    targetExamMilestoneDays: 210, // Configurable aspirant planning milestone, not an official NTA date
  };
}

export async function fetchAdminDashboardData() {
  return {
    stats: DEMO_ADMIN_STATS,
    pipeline: DEMO_CONTENT_PIPELINE,
    recentActivity: DEMO_ADMIN_ACTIVITY,
    quickActions: DEMO_ADMIN_QUICK_ACTIONS,
    pipelineChart: DEMO_PIPELINE_CHART_DATA,
    officialRecords: OFFICIAL_EXAM_RECORDS,
  };
}
