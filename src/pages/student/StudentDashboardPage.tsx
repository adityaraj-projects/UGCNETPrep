import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Target,
  TrendingUp,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AnimatedProgressRing } from '../../components/common/AnimatedProgressRing';

const AccuracyTrendChart = lazy(() =>
  import('../../components/charts/AccuracyTrendChart').then((m) => ({
    default: m.AccuracyTrendChart,
  })),
);
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Progress } from '../../components/ui/progress';
import { useAuth } from '../../contexts/AuthContext';
import { computePracticeAnalytics } from '../../lib/practiceAnalytics';
import { computeMockAnalytics } from '../../lib/mockAnalytics';
import {
  calculateDailyTargetSummary,
  calculateOverallPreparationSummary,
  calculateSyllabusAnalytics,
} from '../../lib/progress';
import { formatMinutesAsHours, formatPercent } from '../../lib/utils';
import { addStudyTargetSchema, type AddStudyTargetValues } from '../../lib/validation';
import { fetchStudentDashboardData } from '../../services/dashboardService';
import {
  listStudentMockAnswersWithMeta,
  listStudentMockAttempts,
} from '../../services/mockAttemptService';
import { listMaterialReadingProgress } from '../../services/materialProgressService';
import { listStudyMaterials } from '../../services/materialService';
import { listStudentNotificationsWithReadState } from '../../services/notificationService';
import {
  listStudentPracticeAnswersWithMeta,
  listStudentPracticeSessions,
} from '../../services/practiceSessionService';
import { computePyqAnalytics } from '../../services/pyqAnalyticsService';
import { listStudentPyqAttempts } from '../../services/pyqAttemptService';
import { listStudentPyqs } from '../../services/pyqService';
import { listStudentTopicProgress } from '../../services/studentProgressService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';
import { listVideoLearningProgress } from '../../services/videoProgressService';
import { listYouTubeResources } from '../../services/youtubeLearningService';
import type { DailyTargetItem, NotificationItem, UpcomingTaskItem, VerificationStatus } from '../../types/domain';

export function StudentDashboardPage() {
  const { user, isSupabaseReady, updatePaper2Subject } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const paper2Subject = user?.paper2Subject || 'Configurable Paper 2 Subject';

  const { data, isLoading } = useQuery({
    queryKey: ['student-dashboard', paper2Subject],
    queryFn: () => fetchStudentDashboardData(paper2Subject),
  });

  const liveSyllabusQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });

  const liveProgressQuery = useQuery({
    queryKey: ['student', 'topic-progress', user?.id],
    queryFn: () => listStudentTopicProgress(user!.id),
    enabled: isLiveSupabase,
  });

  const liveNotificationsQuery = useQuery({
    queryKey: ['student', 'notifications', user?.id],
    queryFn: () => listStudentNotificationsWithReadState(user!.id),
    enabled: isLiveSupabase,
  });

  const liveMaterialsQuery = useQuery({
    queryKey: ['student', 'study_materials'],
    queryFn: () => listStudyMaterials({ onlyPublished: true }),
    enabled: isLiveSupabase,
  });

  const liveReadingQuery = useQuery({
    queryKey: ['student', 'material_reading_progress', user?.id],
    queryFn: () => listMaterialReadingProgress(user!.id),
    enabled: isLiveSupabase,
  });

  const liveVideosQuery = useQuery({
    queryKey: ['student', 'youtube_resources'],
    queryFn: () => listYouTubeResources({ onlyPublished: true }),
    enabled: isLiveSupabase,
  });

  const liveVideoProgQuery = useQuery({
    queryKey: ['student', 'video_learning_progress', user?.id],
    queryFn: () => listVideoLearningProgress(user!.id),
    enabled: isLiveSupabase,
  });

  const livePyqsQuery = useQuery({
    queryKey: ['student', 'pyqs'],
    queryFn: listStudentPyqs,
    enabled: isLiveSupabase,
  });

  const livePyqAttemptsQuery = useQuery({
    queryKey: ['student', 'pyq_attempts', user?.id],
    queryFn: () => listStudentPyqAttempts(user!.id),
    enabled: isLiveSupabase,
  });

  const livePracticeSessionsQuery = useQuery({
    queryKey: ['student', 'practice_sessions', user?.id],
    queryFn: () => listStudentPracticeSessions(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const livePracticeAnswersQuery = useQuery({
    queryKey: ['student', 'practice_answers_meta', user?.id],
    queryFn: () => listStudentPracticeAnswersWithMeta(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const liveMockAttemptsQuery = useQuery({
    queryKey: ['student', 'test_attempts', user?.id],
    queryFn: () => listStudentMockAttempts(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const liveMockAnswersQuery = useQuery({
    queryKey: ['student', 'test_answers_meta', user?.id],
    queryFn: () => listStudentMockAnswersWithMeta(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const [targetsOverride, setTargetsOverride] = useState<DailyTargetItem[] | null>(null);
  const [tasksOverride, setTasksOverride] = useState<UpcomingTaskItem[] | null>(null);
  const [notificationsOverride, setNotificationsOverride] = useState<NotificationItem[] | null>(null);
  const [addTargetOpen, setAddTargetOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState(paper2Subject);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addStudyTargetSchema),
    defaultValues: {
      title: '',
      paper: 'Paper 1' as const,
      unit: '',
      estimatedMinutes: 45,
      activityType: 'reading' as const,
    },
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      </div>
    );
  }

  const dailyTargets = targetsOverride ?? data.dailyTargets;
  const upcomingTasks = tasksOverride ?? data.upcomingTasks;

  const liveNotifications: NotificationItem[] =
    isLiveSupabase && liveNotificationsQuery.data
      ? liveNotificationsQuery.data.slice(0, 3).map(({ notification, isRead }) => ({
          id: notification.id,
          title: notification.title,
          message: notification.message,
          category: 'official_nta',
          timestampLabel: new Date(notification.created_at).toLocaleDateString(),
          unread: !isRead,
          verificationStatus: notification.verification_status as VerificationStatus,
        }))
      : [];

  const notifications = isLiveSupabase
    ? liveNotifications
    : (notificationsOverride ?? data.notifications);

  const liveSyllabusMetrics = (() => {
    if (!isLiveSupabase || !liveSyllabusQuery.data) return null;
    const tree = liveSyllabusQuery.data;
    const progressMap = new Map((liveProgressQuery.data ?? []).map((p) => [p.topic_id, p]));
    const paperMap = new Map(tree.papers.map((p) => [p.id, p]));
    const unitMap = new Map(tree.units.map((u) => [u.id, u]));
    return calculateSyllabusAnalytics(
      tree.topics.map((t) => {
        const u = unitMap.get(t.unit_id);
        const p = u ? paperMap.get(u.paper_id) : undefined;
        const prog = progressMap.get(t.id);
        return {
          topicId: t.id,
          unitId: t.unit_id,
          paperNumber: p?.paper_number === 2 ? 2 : 1,
          title: t.title,
          status: prog?.status ?? 'not_started',
          isWeakFlagged: Boolean(prog?.is_weak_flagged),
          completedAt: prog?.completed_at ?? null,
          lastRevisedAt: prog?.last_revised_at ?? null,
        };
      }),
    );
  })();

  const overall = calculateOverallPreparationSummary(data.paper1, data.paper2);
  const displayedSyllabusPct = liveSyllabusMetrics
    ? liveSyllabusMetrics.overallSyllabusPct
    : overall.overallSyllabusPct;
  const targetSummary = calculateDailyTargetSummary(dailyTargets);
  const unreadNotifications = notifications.filter((n) => n.unread).length;

  const toggleTarget = (id: string) => {
    setTargetsOverride(
      dailyTargets.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              completedMinutes: !item.completed ? item.estimatedMinutes : 0,
            }
          : item,
      ),
    );
  };

  const toggleTask = (id: string) => {
    setTasksOverride(
      upcomingTasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  };

  const markAllRead = () => {
    setNotificationsOverride(notifications.map((n) => ({ ...n, unread: false })));
  };

  const onAddTarget = (values: AddStudyTargetValues) => {
    const newItem: DailyTargetItem = {
      id: `dt-${dailyTargets.length + 1}-${values.title.slice(0, 6)}`,
      title: values.title,
      paper: values.paper,
      unit: values.unit,
      estimatedMinutes: values.estimatedMinutes,
      completedMinutes: 0,
      completed: false,
      activityType: values.activityType,
    };
    setTargetsOverride([newItem, ...dailyTargets]);
    reset();
    setAddTargetOpen(false);
  };

  const handleSaveSubject = () => {
    if (subjectDraft.trim().length >= 2) {
      updatePaper2Subject(subjectDraft.trim());
      setSubjectModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
        title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
        description="Track daily study targets, Paper 1 & Paper 2 progress, weak topics, and mock exam readiness."
        actions={
          <>
            <Dialog open={subjectModalOpen} onOpenChange={setSubjectModalOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  Configure Paper 2
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Configure Paper 2 Subject</DialogTitle>
                  <DialogDescription>
                    Paper 2 is never hardcoded. Update your subject below to tailor your syllabus
                    and analytics cards.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <Input
                    value={subjectDraft}
                    onChange={(e) => setSubjectDraft(e.target.value)}
                    placeholder="e.g. Commerce, Political Science, Computer Science"
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setSubjectModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSaveSubject}>Save Subject</Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={addTargetOpen} onOpenChange={setAddTargetOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Add Daily Target
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Study Target for Today</DialogTitle>
                  <DialogDescription>
                    Create a measurable study block linked to Paper 1 or Paper 2.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit(onAddTarget)} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Target Title</label>
                    <Input placeholder="e.g. Solve 20 Teaching Aptitude PYQs" {...register('title')} />
                    {errors.title && (
                      <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Paper</label>
                      <select
                        className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        {...register('paper')}
                      >
                        <option value="Paper 1">Paper 1</option>
                        <option value="Paper 2">Paper 2</option>
                        <option value="Mixed">Mixed</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Minutes</label>
                      <Input type="number" {...register('estimatedMinutes')} />
                      {errors.estimatedMinutes && (
                        <p className="mt-1 text-xs text-rose-600">
                          {errors.estimatedMinutes.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Unit / Topic</label>
                      <Input placeholder="Unit 1 · Teaching" {...register('unit')} />
                      {errors.unit && (
                        <p className="mt-1 text-xs text-rose-600">{errors.unit.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Activity</label>
                      <select
                        className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        {...register('activityType')}
                      >
                        <option value="reading">Reading</option>
                        <option value="video">Video Lecture</option>
                        <option value="pyq">PYQ Drill</option>
                        <option value="mock">Mock Test</option>
                        <option value="revision">Revision</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setAddTargetOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit">Add Target</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <DemoDataNotice
        label={
          isLiveSupabase
            ? 'Live Supabase Session Active — Syllabus completion and notifications reflect your PostgreSQL records. Study planner, mock simulator, and PYQ modules remain previewed until Phases 4–6.'
            : undefined
        }
      />

      {/* Student Preparation Command Banner */}
      <Card className="overflow-hidden border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 dark:border-indigo-900/60 dark:from-[#111827] dark:via-[#111827] dark:to-indigo-950/25">
        <CardContent className="flex flex-col justify-between gap-6 p-5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-5">
            <AnimatedProgressRing
              value={displayedSyllabusPct}
              size={88}
              strokeWidth={8}
              accent="indigo"
              label="Syllabus completion"
              sublabel="Syllabus"
            />
            <AnimatedProgressRing
              value={overall.overallReadinessPct}
              size={88}
              strokeWidth={8}
              accent="cyan"
              label="Exam readiness"
              sublabel="Readiness"
            />
            <div className="min-w-0 space-y-1">
              <Badge variant="indigo">Daily Academic Command</Badge>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                Continue Learning &amp; Next Actions
              </p>
              <p className="max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Syllabus coverage and timed exam readiness are measured independently for accurate
                self-assessment.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button variant="outline" size="sm" asChild className="min-h-[38px]">
              <Link to="/student/syllabus">Syllabus Tracker</Link>
            </Button>
            <Button variant="outline" size="sm" asChild className="min-h-[38px]">
              <Link to="/student/mcq">MCQ Practice</Link>
            </Button>
            <Button variant="outline" size="sm" asChild className="min-h-[38px]">
              <Link to="/student/practice">PYQ Archive</Link>
            </Button>
            <Button size="sm" asChild className="min-h-[38px]">
              <Link to="/student/mocks">
                Mock Exams <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="hover:border-indigo-200 hover:shadow-sm dark:hover:border-indigo-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">Syllabus Completion</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                <BookOpen className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {formatPercent(displayedSyllabusPct)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={displayedSyllabusPct} label="Overall syllabus completion" />
            <p className="text-xs text-slate-500 dark:text-slate-400">{overall.formulaLabel}</p>
          </CardContent>
        </Card>

        <Card className="hover:border-emerald-200 hover:shadow-sm dark:hover:border-emerald-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">Mock Exam Readiness</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {formatPercent(overall.overallReadinessPct)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress
              value={overall.overallReadinessPct}
              indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
              label="Exam readiness score"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Measured separately from syllabus coverage
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-blue-200 hover:shadow-sm dark:hover:border-blue-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">PYQs Solved</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                <Target className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {overall.totalPyqsSolved}{' '}
              <span className="text-sm font-normal text-slate-400">/ {overall.totalPyqs}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress
              value={(overall.totalPyqsSolved / overall.totalPyqs) * 100}
              indicatorClassName="bg-blue-600 dark:bg-blue-500"
              label="PYQs solved"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {data.paper1.pyqsSolved} Paper 1 · {data.paper2.pyqsSolved} Paper 2
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-amber-200 hover:shadow-sm dark:hover:border-amber-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">2027 Prep Milestone</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                <CalendarClock className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {data.targetExamMilestoneDays} days
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              12-day study streak active
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personal target (awaiting official NTA 2027 dates)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Paper 1 and Paper 2 Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        {[data.paper1, data.paper2].map((paper) => (
          <Card
            key={paper.paperCode}
            className="overflow-hidden hover:shadow-md"
          >
            <div
              aria-hidden="true"
              className={
                paper.paperCode === 'paper_1'
                  ? 'h-1 w-full bg-blue-500'
                  : 'h-1 w-full bg-indigo-600 dark:bg-indigo-500'
              }
            />
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Badge variant={paper.paperCode === 'paper_1' ? 'blue' : 'indigo'} className="mb-2">
                    {paper.paperCode === 'paper_1' ? 'Paper 1 · General' : 'Paper 2 · Subject'}
                  </Badge>
                  <CardTitle>{paper.title}</CardTitle>
                  <CardDescription>{paper.subtitle}</CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild className="shrink-0">
                  <Link to="/student/syllabus">
                    Units <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 p-3 text-center sm:gap-3 dark:border-slate-800/80 dark:bg-slate-900/70">
                <div>
                  <p className="font-mono text-base font-bold tabular-nums sm:text-lg">
                    {paper.completedTopics}/{paper.totalTopics}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Topics Done</p>
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-emerald-600 tabular-nums sm:text-lg dark:text-emerald-400">
                    {paper.masteredTopics}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Mastered</p>
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-amber-600 tabular-nums sm:text-lg dark:text-amber-400">
                    {paper.needsRevisionTopics}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Need Revision</p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-medium">
                    <span>Syllabus Coverage</span>
                    <span className="font-mono tabular-nums">{paper.syllabusCompletionPct}%</span>
                  </div>
                  <Progress value={paper.syllabusCompletionPct} />
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-medium">
                    <span>Accuracy in Practice &amp; PYQs</span>
                    <span className="font-mono tabular-nums">{paper.averageAccuracyPct}%</span>
                  </div>
                  <Progress
                    value={paper.averageAccuracyPct}
                    indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {isLiveSupabase && (() => {
        const materials = liveMaterialsQuery.data ?? [];
        const reading = liveReadingQuery.data ?? [];
        const videos = liveVideosQuery.data ?? [];
        const videoProg = liveVideoProgQuery.data ?? [];
        const tree = liveSyllabusQuery.data;
        const pyqStats = computePyqAnalytics({
          pyqs: livePyqsQuery.data ?? [],
          attempts: livePyqAttemptsQuery.data ?? [],
          topicTitles: new Map((tree?.topics ?? []).map((t) => [t.id, t.title])),
        });

        const readingMatMap = new Map(materials.map((m) => [m.id, m]));
        const videoMap = new Map(videos.map((v) => [v.id, v]));
        const completedLecturesCount = videoProg.filter((v) => v.is_completed).length;

        return (
          <div className="grid gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Study Materials (Live)</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/resources">Library</Link>
                  </Button>
                </div>
                <CardDescription>Continue reading &amp; recommended notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {reading.slice(0, 2).map((r) => (
                  <div key={r.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                    <p className="font-semibold">{readingMatMap.get(r.material_id)?.title ?? 'Study Material'}</p>
                    <p className="text-slate-500">Page {r.last_opened_page} · {r.progress_pct}% read</p>
                  </div>
                ))}
                {reading.length === 0 && (
                  <p className="text-slate-500">
                    {materials.length} published materials ready in Library.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">YouTube Lectures (Live)</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/resources">Watch</Link>
                  </Button>
                </div>
                <CardDescription>{completedLecturesCount} completed · {videoProg.length} watched</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {videoProg.slice(0, 2).map((vp) => (
                  <div key={vp.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                    <p className="font-semibold">{videoMap.get(vp.video_id)?.title ?? 'Lecture'}</p>
                    <p className="text-slate-500">
                      {vp.is_completed ? 'Completed' : `Opened ${vp.opened_count}x`}
                    </p>
                  </div>
                ))}
                {videoProg.length === 0 && (
                  <p className="text-slate-500">{videos.length} curated lectures available.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">PYQ Practice (Live)</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/practice">Practice</Link>
                  </Button>
                </div>
                <CardDescription>
                  {pyqStats.attemptedQuestions}/{pyqStats.totalAvailable} solved · {pyqStats.accuracyPct}% accuracy
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {pyqStats.weakTopics.length > 0 ? (
                  pyqStats.weakTopics.slice(0, 2).map((wt) => (
                    <div key={wt.key} className="flex items-center justify-between rounded-lg border border-rose-200/70 p-2 dark:border-rose-900/60">
                      <span className="font-medium truncate">{wt.label}</span>
                      <Badge variant="rose">{wt.accuracyPct}%</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">
                    Solve PYQs to track weak PYQ topics separately from mock tests.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {isLiveSupabase && (() => {
        const practiceStats = computePracticeAnalytics({
          totalSessions: (livePracticeSessionsQuery.data ?? []).filter((s) => s.status === 'submitted').length,
          answers: livePracticeAnswersQuery.data ?? [],
          allPublishedTopics: (liveSyllabusQuery.data?.topics ?? []).map((t) => ({ id: t.id, title: t.title })),
        });
        const pendingSession = (livePracticeSessionsQuery.data ?? []).find(
          (s) => s.status === 'active' || s.status === 'paused',
        );

        return (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">MCQ Practice Engine &amp; Recommendations (Live)</CardTitle>
                  <CardDescription>
                    {practiceStats.totalSessions} sets completed · {practiceStats.totalAttempted} questions solved ·{' '}
                    {practiceStats.accuracyPct}% practice accuracy (separate from Mock Exams)
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {pendingSession && (
                    <Button variant="default" size="sm" asChild>
                      <Link to={`/student/mcq/${pendingSession.id}`}>Resume Active Set</Link>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/student/mcq">Launch Practice</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/analytics">Analytics</Link>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {practiceStats.recommendations.slice(0, 2).map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                    <Badge variant="neutral">{rec.ruleLabel}</Badge>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{rec.reason}</p>
                </div>
              ))}
              {practiceStats.recommendations.length === 0 && (
                <p className="text-xs text-slate-500">
                  Complete practice sessions across topics to unlock rule-based study suggestions.
                </p>
              )}
            </CardContent>
          </Card>
        );
      })()}

      {isLiveSupabase && (() => {
        const mockAttempts = liveMockAttemptsQuery.data ?? [];
        const activeMock = mockAttempts.find((a) => a.status === 'in_progress');
        const mockStats = computeMockAnalytics({
          attempts: mockAttempts,
          answers: liveMockAnswersQuery.data ?? [],
        });

        return (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">NTA Mock Examinations &amp; Readiness (Live)</CardTitle>
                  <CardDescription>
                    {mockStats.completedAttemptsCount} mock tests submitted · Avg score:{' '}
                    {mockStats.averagePercentagePct}% · Best: {mockStats.bestPercentagePct}% (kept separate
                    from Topic Practice &amp; PYQs)
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {activeMock && (
                    <Button variant="default" size="sm" asChild>
                      <Link to={`/student/mocks/${activeMock.attemptId}`}>Resume Active Mock</Link>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/student/mocks">Open Mock Simulator</Link>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Latest Mock Percentage</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {mockStats.scoreTrend.length > 0
                    ? `${mockStats.scoreTrend[mockStats.scoreTrend.length - 1].percentagePct}%`
                    : '—'}
                </p>
                {mockStats.scoreDeltaPct !== null && (
                  <p className="text-[11px] text-slate-500">
                    {mockStats.scoreDeltaPct >= 0 ? '+' : ''}
                    {mockStats.scoreDeltaPct}% vs previous attempt
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Avg Mock Response Speed</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {mockStats.completedAttemptsCount > 0 ? `${mockStats.averageTimePerQuestionSec}s / Q` : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Weak Mock Topics</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {mockStats.weakMockTopics.length > 0
                    ? mockStats.weakMockTopics
                        .slice(0, 2)
                        .map((w) => w.label)
                        .join(', ')
                    : 'Insufficient mock attempts yet'}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Daily Targets + Continue Learning */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Today&apos;s Study Targets</CardTitle>
                <CardDescription>
                  {targetSummary.completedCount} of {targetSummary.totalCount} blocks completed ·{' '}
                  {formatMinutesAsHours(targetSummary.completedMinutes)} /{' '}
                  {formatMinutesAsHours(targetSummary.estimatedMinutes)}
                </CardDescription>
              </div>
              <Badge variant="indigo" className="font-mono">
                {targetSummary.completionPct}% Done
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {dailyTargets.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/45 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
              >
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => toggleTarget(item.id)}
                  aria-label={`Mark ${item.title} completed`}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-medium ${
                      item.completed
                        ? 'text-slate-400 line-through'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge variant={item.paper === 'Paper 1' ? 'blue' : 'indigo'}>
                      {item.paper}
                    </Badge>
                    <span>{item.unit}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {item.estimatedMinutes}m
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Continue Learning</CardTitle>
                <CardDescription>Resume where you paused</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/resources">Library</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.continueLearning.map((item) => (
              <Link
                key={item.id}
                to={item.route}
                className="block rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-indigo-600 dark:text-indigo-400">
                    {item.paper} · {item.resourceType.toUpperCase()}
                  </span>
                  <span>{item.lastAccessedLabel}</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </p>
                <p className="text-xs text-slate-500">{item.unitName}</p>
                <div className="mt-2 flex items-center gap-2">
                  <Progress value={item.progressPct} className="h-1.5" />
                  <span className="font-mono text-[11px] text-slate-500">{item.progressPct}%</span>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Accuracy Trend + Recent Test Results */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Accuracy Trajectory</CardTitle>
                <CardDescription>Paper 1 vs Paper 2 score accuracy across recent weeks</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/student/analytics">Full Analytics</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Suspense
              fallback={
                <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
              }
            >
              <AccuracyTrendChart data={data.accuracyTrend} />
            </Suspense>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Mock Results</CardTitle>
                <CardDescription>Timed evaluation history</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/mocks">All Mocks</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentTests.map((test) => (
              <div
                key={test.id}
                className="flex items-center justify-between rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {test.testTitle}
                  </p>
                  <p className="text-xs text-slate-500">
                    {test.paperLabel} · {test.attemptedAt} · {test.timeTakenMinutes}m
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                    {test.score}/{test.maxScore}
                  </p>
                  <Badge variant="emerald">{test.accuracyPct}%</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Weak Topics, Upcoming Tasks & Notifications */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertCircle className="h-4 w-4 text-rose-500" />
                Weak Topics
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/revision">Revise</Link>
              </Button>
            </div>
            <CardDescription>Topics needing immediate reinforcement</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.weakTopics.map((topic) => (
              <div
                key={topic.id}
                className="rounded-lg border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-900/60 dark:bg-rose-950/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="rose" className="font-mono">
                    {topic.accuracyPct}% Acc
                  </Badge>
                  <span className="text-[11px] text-slate-500">{topic.attemptsCount} Qs</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {topic.topicName}
                </p>
                <p className="text-xs text-slate-500">{topic.unitName}</p>
                <p className="mt-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                  Next: {topic.recommendedAction}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Upcoming Tasks
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/planner">Planner</Link>
              </Button>
            </div>
            <CardDescription>Scheduled milestones and revision blocks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => toggleTask(task.id)}
                  aria-label={`Mark ${task.title} done`}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-medium ${
                      task.completed ? 'text-slate-400 line-through' : ''
                    }`}
                  >
                    {task.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{task.dueLabel}</span>
                    <Badge
                      variant={
                        task.priority === 'high'
                          ? 'rose'
                          : task.priority === 'medium'
                            ? 'amber'
                            : 'neutral'
                      }
                    >
                      {task.priority}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Notifications ({unreadNotifications})
              </CardTitle>
              {unreadNotifications > 0 && (
                <Button variant="ghost" size="sm" onClick={markAllRead}>
                  Mark read
                </Button>
              )}
            </div>
            <CardDescription>Official trackers and study reminders</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {notifications.map((note) => (
              <div
                key={note.id}
                className={`rounded-lg border p-3 ${
                  note.unread
                    ? 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/70 dark:bg-indigo-950/20'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                  <VerificationBadge status={note.verificationStatus} />
                  <span className="text-[11px] text-slate-400">{note.timestampLabel}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {note.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {note.message}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
