import { ArrowLeft, CheckCircle2, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Progress } from '../../components/ui/progress';
import { useAuth } from '../../contexts/AuthContext';

interface StudentModuleConfig {
  eyebrow: string;
  title: string;
  description: string;
  targetPhase: string;
  plannedCapabilities: string[];
  sampleUnits?: { name: string; status: string; progress: number }[];
}

const MODULE_DETAILS: Record<string, StudentModuleConfig> = {
  syllabus: {
    eyebrow: 'Phase 3 Module · Interactive Foundation',
    title: 'Syllabus & Progress Hierarchy',
    description:
      'Paper 1 (Teaching & Research Aptitude) and your configurable Paper 2 syllabus organized down to Subtopics.',
    targetPhase: 'Phase 3 (Full CRUD & Topic Tracking)',
    plannedCapabilities: [
      'Paper 1 (10 standardized units) + Configurable Paper 2 subject units',
      '5 topic mastery states: Not Started, In Progress, Completed, Needs Revision, Mastered',
      'Weighted progress formula combining reading, videos, MCQs, PYQs, and revision',
    ],
    sampleUnits: [
      { name: 'Unit 1 · Teaching Aptitude', status: 'Completed', progress: 86 },
      { name: 'Unit 2 · Research Aptitude', status: 'In Progress', progress: 64 },
      { name: 'Unit 6 · Logical Reasoning (Indian Logic)', status: 'Needs Revision', progress: 42 },
      { name: 'Unit 7 · Data Interpretation', status: 'In Progress', progress: 55 },
    ],
  },
  planner: {
    eyebrow: 'Phase 6 Module',
    title: 'Personalized Study Planner',
    description:
      'Daily, weekly, and monthly preparation schedules with automatic rescheduling suggestions for missed sessions.',
    targetPhase: 'Phase 6',
    plannedCapabilities: [
      'Subject-wise and topic-wise weekly timetable builder',
      'Calendar view with mock test and spaced revision blocks',
      'Admin-recommended 2027 study plans customizable per student',
    ],
  },
  resources: {
    eyebrow: 'Phase 4 Module',
    title: 'Study Materials & YouTube Learning Center',
    description:
      'Centralized PDF notes, formula sheets, and official embedded YouTube playlists organized by Subject → Paper → Unit → Topic.',
    targetPhase: 'Phase 4',
    plannedCapabilities: [
      'In-app PDF viewer with reading progress and offline cache support',
      'Official YouTube embeds with watch completion tracking (no redistribution)',
      'Bookmarks and recently viewed quick resume',
    ],
  },
  practice: {
    eyebrow: 'Phase 4–5 Module',
    title: 'PYQ Archive & 7-Format MCQ Practice Engine',
    description:
      'Solve year-tagged UGC NET PYQs and topic drills across Single/Multiple Correct, Assertion-Reason, Match the Following, DI, and Comprehension.',
    targetPhase: 'Phase 4–5',
    plannedCapabilities: [
      'Year, shift, paper, unit, and topic filters',
      'Mark for review, auto-save, and detailed official explanations',
      'Automatic error log routing into Revision Engine',
    ],
  },
  mocks: {
    eyebrow: 'Phase 5 Module',
    title: 'Mock Examination Simulator',
    description:
      'Configurable NTA-style timed mock exams for Paper 1, Paper 2, and full-length 3-hour simulations.',
    targetPhase: 'Phase 5',
    plannedCapabilities: [
      'Question palette with answered / marked-for-review states',
      'Configurable marking rules matching verified 2027 NTA pattern',
      'Auto-submit on countdown expiry and post-test breakdown',
    ],
  },
  analytics: {
    eyebrow: 'Phase 7 Module',
    title: 'Performance Analytics & Readiness Diagnostics',
    description:
      'Deep accuracy, response-time, unit mastery, and post-revision improvement metrics.',
    targetPhase: 'Phase 7',
    plannedCapabilities: [
      'Strict separation of Syllabus Completion % vs. Exam Readiness %',
      'Unit-wise and question-type accuracy heatmaps',
      'Mock score trajectory and weak-topic prioritization',
    ],
  },
  revision: {
    eyebrow: 'Phase 6 Module',
    title: 'Spaced Repetition & Revision Engine',
    description:
      'Automated revision queues built from incorrect PYQs, weak topics, and bookmarked concepts.',
    targetPhase: 'Phase 6',
    plannedCapabilities: [
      'Configurable spaced intervals (e.g., 1d, 3d, 7d, 21d)',
      'Tracks whether accuracy actually improved after revision',
      'Incorrect-question re-attempt drills',
    ],
  },
  notifications: {
    eyebrow: 'Phase 8 Module',
    title: 'Notification & NTA Alert Center',
    description:
      'Verified NTA 2027 notices, new study material alerts, mock announcements, and daily reminders.',
    targetPhase: 'Phase 8',
    plannedCapabilities: [
      'Strict separation of verified official NTA alerts vs. platform reminders',
      'In-app & Web Push notification preferences',
      'Read/unread management and archival',
    ],
  },
};

export function StudentModulePage({ moduleKey }: { moduleKey: keyof typeof MODULE_DETAILS }) {
  const { user } = useAuth();
  const config = MODULE_DETAILS[moduleKey];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.description}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/student">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      <DemoDataNotice
        label={`Phase 1 Foundation Route Active — Full backend persistence and interactive workflows for this module arrive in ${config.targetPhase}.`}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Planned Module Architecture
              </CardTitle>
              <Badge variant="indigo">{config.targetPhase}</Badge>
            </div>
            <CardDescription>
              Configured for Paper 2 subject: <strong>{user?.paper2Subject}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {config.plannedCapabilities.map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 text-sm dark:border-slate-800"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span className="text-slate-700 dark:text-slate-300">{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>
              {config.sampleUnits ? 'Paper 1 Unit Preview (Demo)' : 'Quick Workspace Links'}
            </CardTitle>
            <CardDescription>
              {config.sampleUnits
                ? 'Sample unit-level progress calculated from weighted topic activities'
                : 'Navigate across active Phase 1 views'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {config.sampleUnits ? (
              config.sampleUnits.map((unit) => (
                <div key={unit.name} className="space-y-1.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>{unit.name}</span>
                    <Badge
                      variant={
                        unit.status === 'Completed'
                          ? 'emerald'
                          : unit.status === 'Needs Revision'
                            ? 'amber'
                            : 'blue'
                      }
                    >
                      {unit.status}
                    </Badge>
                  </div>
                  <Progress value={unit.progress} className="h-1.5" />
                </div>
              ))
            ) : (
              <div className="flex flex-col gap-2">
                <Button variant="outline" asChild className="justify-start">
                  <Link to="/student">Return to Student Overview</Link>
                </Button>
                <Button variant="outline" asChild className="justify-start">
                  <Link to="/exam-info">Inspect 2027 Official Exam Info</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
