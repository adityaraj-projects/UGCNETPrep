import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AnimatedProgressRing } from '../../components/common/AnimatedProgressRing';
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
import { useStudentNotifications } from '../../hooks/useStudentNotifications';
import { authIdentityStore, useAuthIdentitySnapshot } from '../../lib/authIdentityStore';
import { computeMockAnalytics } from '../../lib/mockAnalytics';
import { computePracticeAnalytics, type PracticeAnswerMetricRow } from '../../lib/practiceAnalytics';
import { calculateDailyTargetSummary, calculateOverallPreparationSummary, calculateSyllabusAnalytics } from '../../lib/progress';
import {
  buildAccuracyTrajectorySeries,
  buildFinalizedAnswerEvents,
  buildLiveContinueLearning,
  buildRecentMockSummaries,
  buildUnifiedWeakTopics,
  dedupeLatestPyqAttempts,
  formatPaperDisplayLabel,
  resolveAuthSessionMode,
  resolveExamPaperCode,
  resolveExamPaperNumber,
  resolvePracticeEventTimestampIso,
  type ExamPaperCode,
} from '../../lib/studentDashboard';
import { formatMinutesAsHours, formatPercent } from '../../lib/utils';
import { addStudyTargetSchema, type AddStudyTargetValues } from '../../lib/validation';
import { fetchStudentDashboardData } from '../../services/dashboardService';
import { listMaterialReadingProgress } from '../../services/materialProgressService';
import { listStudyMaterials } from '../../services/materialService';
import {
  listStudentMockAnswerMetrics,
  listStudentMockAttemptSummaries,
} from '../../services/mockAttemptService';
import { markNotificationsRead } from '../../services/notificationService';
import { listStudentPracticeSummaryMeta } from '../../services/practiceSessionService';
import { listStudentPyqAttemptSummaries } from '../../services/pyqAttemptService';
import { listStudentPyqSummaryMeta } from '../../services/pyqService';
import { listStudentTopicProgress } from '../../services/studentProgressService';
import { fetchStudentSyllabusTree, listPublishedPaper2Subjects } from '../../services/syllabusService';
import { listVideoLearningProgress } from '../../services/videoProgressService';
import { listYouTubeResources } from '../../services/youtubeLearningService';
import type {
  DailyTargetItem,
  NotificationItem,
  PaperProgressMetrics,
  TopicStatus,
  UpcomingTaskItem,
} from '../../types/domain';

const AccuracyTrendChart = lazy(() =>
  import('../../components/charts/AccuracyTrendChart').then((m) => ({
    default: m.AccuracyTrendChart,
  })),
);

export function StudentDashboardPage() {
  const { user, authLoading, isSupabaseReady, isAuthUnavailable, isBarrierLocked, updatePaper2Subject } =
    useAuth();
  const authSnapshot = useAuthIdentitySnapshot();
  const renderEpoch = authSnapshot.mutationEpoch;
  const renderUserId = user?.id ?? '';
  const queryClient = useQueryClient();

  const sessionMode = resolveAuthSessionMode({
    authLoading,
    isSupabaseConfigured: isSupabaseReady,
    isSupabaseReachable: !isAuthUnavailable,
    user,
  });

  const isLiveSupabase = sessionMode === 'live' && !isBarrierLocked && Boolean(user?.id);
  const isDemoMode = sessionMode === 'demo' && !isBarrierLocked;
  const paper2Subject = user?.paper2Subject || 'Configurable Paper 2 Subject';

  // Demo mode ONLY query — strictly gated off in Live, Unknown, and Unavailable states.
  const demoQuery = useQuery({
    queryKey: ['student-dashboard-demo', user?.id, renderEpoch, paper2Subject],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        fetchStudentDashboardData(paper2Subject),
      ),
    enabled: isDemoMode,
  });

  // Live Supabase queries — strictly gated by explicit live authentication + synchronous barrier/epoch guard.
  const liveSyllabusQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.id, renderEpoch, user?.paper2SubjectId ?? 'all'],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        fetchStudentSyllabusTree(user?.paper2SubjectId),
      ),
    enabled: isLiveSupabase,
  });

  const liveProgressQuery = useQuery({
    queryKey: ['student', 'topic-progress', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentTopicProgress(user!.id),
      ),
    enabled: isLiveSupabase,
  });

  const livePublishedSubjectsQuery = useQuery({
    queryKey: ['student', 'published_paper2_subjects', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listPublishedPaper2Subjects(),
      ),
    enabled: isLiveSupabase,
  });

  const liveMaterialsQuery = useQuery({
    queryKey: ['student', 'study_materials', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudyMaterials({ onlyPublished: true }),
      ),
    enabled: isLiveSupabase,
  });

  const liveReadingQuery = useQuery({
    queryKey: ['student', 'material_reading_progress', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listMaterialReadingProgress(user!.id),
      ),
    enabled: isLiveSupabase,
  });

  const liveVideosQuery = useQuery({
    queryKey: ['student', 'youtube_resources', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listYouTubeResources({ onlyPublished: true }),
      ),
    enabled: isLiveSupabase,
  });

  const liveVideoProgQuery = useQuery({
    queryKey: ['student', 'video_learning_progress', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listVideoLearningProgress(user!.id),
      ),
    enabled: isLiveSupabase,
  });

  const livePyqSummaryQuery = useQuery({
    queryKey: ['student', 'pyq_summary_meta', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentPyqSummaryMeta(signal),
      ),
    enabled: isLiveSupabase,
  });

  const livePyqAttemptsQuery = useQuery({
    queryKey: ['student', 'pyq_attempts', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentPyqAttemptSummaries(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const livePracticeSummaryQuery = useQuery({
    queryKey: ['student', 'practice_summary_meta', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentPracticeSummaryMeta(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const liveMockAttemptsQuery = useQuery({
    queryKey: ['student', 'test_attempts', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentMockAttemptSummaries(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const liveMockAnswersQuery = useQuery({
    queryKey: ['student', 'test_answers_meta', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentMockAnswerMetrics(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const notificationsHook = useStudentNotifications();

  const [targetsOverride, setTargetsOverride] = useState<DailyTargetItem[] | null>(null);
  const [tasksOverride, setTasksOverride] = useState<UpcomingTaskItem[] | null>(null);
  const [notificationsOverride, setNotificationsOverride] = useState<NotificationItem[] | null>(null);
  const [addTargetOpen, setAddTargetOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState(paper2Subject);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(user?.paper2SubjectId ?? '');
  const [subjectSaveError, setSubjectSaveError] = useState<string | null>(null);

  const handleSubjectModalOpenChange = (open: boolean) => {
    if (open) {
      setSubjectDraft(paper2Subject);
      setSelectedSubjectId(user?.paper2SubjectId ?? '');
      setSubjectSaveError(null);
    }
    setSubjectModalOpen(open);
  };

  const markNotificationsMutation = useMutation({
    mutationFn: async (vars: { notificationIds: string[]; userId: string; epoch: number }) => {
      if (!authIdentityStore.canDispatchProtectedMutation(vars.userId, vars.epoch)) {
        return;
      }
      await markNotificationsRead(vars.userId, vars.notificationIds);
    },
    onSuccess: (_data, vars) => {
      if (!authIdentityStore.canDispatchProtectedMutation(vars.userId, vars.epoch)) {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['student', 'notifications', vars.userId] });
    },
  });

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

  // Live Syllabus & Finalized Activity Derivations (strictly zero demo values)
  const liveComputed = useMemo(() => {
    if (!isLiveSupabase) return null;

    const tree = liveSyllabusQuery.data;
    const progressRows = liveProgressQuery.data ?? [];
    const progressMap = new Map(progressRows.map((p) => [p.topic_id, p]));
    const paperById = new Map((tree?.papers ?? []).map((p) => [p.id, p]));
    const unitById = new Map((tree?.units ?? []).map((u) => [u.id, u]));
    const topicById = new Map((tree?.topics ?? []).map((t) => [t.id, t]));

    const resolvedTopics = (tree?.topics ?? [])
      .map((t) => {
        const u = unitById.get(t.unit_id);
        const p = u ? paperById.get(u.paper_id) : undefined;
        const prog = progressMap.get(t.id);
        return {
          topicId: t.id,
          unitId: t.unit_id,
          paperNumber: resolveExamPaperNumber(p?.paper_number),
          title: t.title,
          status: prog?.status ?? ('not_started' as const),
          isWeakFlagged: Boolean(prog?.is_weak_flagged),
          completedAt: prog?.completed_at ?? null,
          lastRevisedAt: prog?.last_revised_at ?? null,
        };
      });

    const syllabusAnalytics = tree ? calculateSyllabusAnalytics(resolvedTopics) : null;

    const pyqSummary = livePyqSummaryQuery.data ?? [];
    const pyqAttempts = livePyqAttemptsQuery.data ?? [];
    const canonicalPyqAttempts = dedupeLatestPyqAttempts(pyqAttempts);

    const pyqMetaByQId = new Map<
      string,
      {
        title: string;
        paperCode: ExamPaperCode | null;
        paperId: string;
        unitId: string | null;
        unitName: string;
        unitLabel: string | null;
        topicId: string | null;
        topicName: string;
        topicLabel: string | null;
      }
    >();

    let p1PyqTotal = 0;
    let p2PyqTotal = 0;
    const p1PyqSolvedSet = new Set<string>();
    const p2PyqSolvedSet = new Set<string>();
    const overallSolvedPyqSet = new Set<string>();

    for (const meta of pyqSummary) {
      const paperCode = resolveExamPaperCode(paperById.get(meta.paperId)?.paper_number);
      if (paperCode === 'paper_1') p1PyqTotal += 1;
      else if (paperCode === 'paper_2') p2PyqTotal += 1;

      const u = meta.unitId ? unitById.get(meta.unitId) : undefined;
      const t = meta.topicId ? topicById.get(meta.topicId) : undefined;
      pyqMetaByQId.set(meta.questionId, {
        title: meta.examYear ? `PYQ ${meta.examYear} · ${t?.title ?? 'Practice Question'}` : t?.title ?? 'Previous Year Question',
        paperCode,
        paperId: meta.paperId,
        unitId: meta.unitId,
        unitName: u ? `Unit ${u.unit_number}: ${u.title}` : 'PYQ Bank',
        unitLabel: u ? `Unit ${u.unit_number}: ${u.title}` : null,
        topicId: meta.topicId,
        topicName: t?.title ?? 'Previous Year Question',
        topicLabel: t?.title ?? null,
      });
    }

    for (const att of canonicalPyqAttempts) {
      const meta = pyqMetaByQId.get(att.question_id);
      if (!meta) continue;
      overallSolvedPyqSet.add(att.question_id);
      if (meta.paperCode === 'paper_1') p1PyqSolvedSet.add(att.question_id);
      else if (meta.paperCode === 'paper_2') p2PyqSolvedSet.add(att.question_id);
    }

    const practiceSummary = livePracticeSummaryQuery.data;
    const practiceAnswers = (practiceSummary?.answers ?? []).map((ans) => {
      const paperCode = resolveExamPaperCode(paperById.get(ans.paperId)?.paper_number);
      return {
        ...ans,
        paperCode,
        paperLabel: formatPaperDisplayLabel(paperCode),
      };
    });

    const mockAnswers = (liveMockAnswersQuery.data ?? []).map((ans) => {
      const paperCode = resolveExamPaperCode(paperById.get(ans.paperId)?.paper_number);
      return {
        attemptId: ans.attemptId,
        attemptStatus: ans.attemptStatus,
        testMode: ans.testMode,
        questionId: ans.questionId,
        paperCode,
        topicId: ans.topicId,
        topicLabel: ans.topicLabel,
        unitId: ans.unitId,
        unitLabel: ans.unitLabel,
        isCorrect: ans.isCorrect,
        timestampIso: ans.timestampIso,
      };
    });

    const finalizedEvents = buildFinalizedAnswerEvents({
      pyqAttempts: canonicalPyqAttempts,
      practiceAnswers,
      mockAnswers,
      pyqMetaByQuestionId: pyqMetaByQId,
    });

    const p1Events = finalizedEvents.filter((e) => e.paperCode === 'paper_1');
    const p2Events = finalizedEvents.filter((e) => e.paperCode === 'paper_2');
    const p1AccuracyPct =
      p1Events.length > 0
        ? Math.round((p1Events.filter((e) => e.isCorrect).length / p1Events.length) * 100)
        : 0;
    const p2AccuracyPct =
      p2Events.length > 0
        ? Math.round((p2Events.filter((e) => e.isCorrect).length / p2Events.length) * 100)
        : 0;

    const p1Units = (tree?.units ?? []).filter((u) => resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_1');
    const p2Units = (tree?.units ?? []).filter((u) => resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_2');

    const p1Topics = (tree?.topics ?? []).filter((t) => {
      const u = unitById.get(t.unit_id);
      return u ? resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_1' : false;
    });
    const p2Topics = (tree?.topics ?? []).filter((t) => {
      const u = unitById.get(t.unit_id);
      return u ? resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_2' : false;
    });

    const summarizePaperTopicProgress = (
      topicsList: typeof p1Topics,
      completionPct: number,
    ) => {
      let completedTopics = 0;
      let masteredTopics = 0;
      let needsRevisionTopics = 0;
      for (const topic of topicsList) {
        const status = progressMap.get(topic.id)?.status;
        if (status === 'completed' || status === 'mastered') completedTopics += 1;
        if (status === 'mastered') masteredTopics += 1;
        if (status === 'needs_revision') needsRevisionTopics += 1;
      }
      return {
        totalTopics: topicsList.length,
        completedTopics,
        masteredTopics,
        needsRevisionTopics,
        completionPct,
      };
    };

    const p1Summary = summarizePaperTopicProgress(
      p1Topics,
      syllabusAnalytics?.paper1CompletionPct ?? 0,
    );
    const p2Summary = summarizePaperTopicProgress(
      p2Topics,
      syllabusAnalytics?.paper2CompletionPct ?? 0,
    );

    const paper1Metrics: PaperProgressMetrics = {
      paperCode: 'paper_1',
      title: 'Paper 1 — Teaching & Research Aptitude',
      subtitle: 'Common Compulsory General Paper',
      totalUnits: p1Units.length,
      completedUnits: 0,
      totalTopics: p1Summary?.totalTopics ?? 0,
      completedTopics: p1Summary?.completedTopics ?? 0,
      masteredTopics: p1Summary?.masteredTopics ?? 0,
      needsRevisionTopics: p1Summary?.needsRevisionTopics ?? 0,
      syllabusCompletionPct: p1Summary?.completionPct ?? 0,
      examReadinessPct: 0, // Phase 7.4 Readiness Engine
      pyqsSolved: p1PyqSolvedSet.size,
      pyqsTotal: p1PyqTotal,
      averageAccuracyPct: p1AccuracyPct,
    };

    const paper2Metrics: PaperProgressMetrics = {
      paperCode: 'paper_2',
      title: `Paper 2 — ${paper2Subject}`,
      subtitle: user?.paper2SubjectId
        ? 'Selected UGC NET Paper 2 Subject'
        : 'Select a published Paper 2 subject to track coverage',
      totalUnits: p2Units.length,
      completedUnits: 0,
      totalTopics: p2Summary?.totalTopics ?? 0,
      completedTopics: p2Summary?.completedTopics ?? 0,
      masteredTopics: p2Summary?.masteredTopics ?? 0,
      needsRevisionTopics: p2Summary?.needsRevisionTopics ?? 0,
      syllabusCompletionPct: p2Summary?.completionPct ?? 0,
      examReadinessPct: 0, // Phase 7.4 Readiness Engine
      pyqsSolved: p2PyqSolvedSet.size,
      pyqsTotal: p2PyqTotal,
      averageAccuracyPct: p2AccuracyPct,
    };

    const flaggedTopics = progressRows
      .filter((pr) => pr.is_weak_flagged || pr.status === 'needs_revision')
      .map((pr) => {
        const topic = topicById.get(pr.topic_id);
        const unit = topic ? unitById.get(topic.unit_id) : undefined;
        const paper = unit ? paperById.get(unit.paper_id) : undefined;
        return {
          topicId: pr.topic_id,
          topicName: topic?.title ?? 'Syllabus Topic',
          unitName: unit ? `Unit ${unit.unit_number}: ${unit.title}` : 'Syllabus Unit',
          paperCode: resolveExamPaperCode(paper?.paper_number),
          status: pr.status as TopicStatus,
          isWeakFlagged: Boolean(pr.is_weak_flagged),
        };
      });

    const unifiedWeak = buildUnifiedWeakTopics({
      events: finalizedEvents,
      flaggedTopics,
    });

    const accuracyTrend = buildAccuracyTrajectorySeries(finalizedEvents);

    const materialsById = new Map(
      (liveMaterialsQuery.data ?? []).map((m) => [
        m.id,
        {
          id: m.id,
          title: m.title,
          paper_code: resolveExamPaperCode(paperById.get(m.paper_id)?.paper_number),
          unit_name: m.unit_id && unitById.get(m.unit_id)
            ? `Unit ${unitById.get(m.unit_id)!.unit_number}: ${unitById.get(m.unit_id)!.title}`
            : undefined,
          topic_name: m.topic_id ? topicById.get(m.topic_id)?.title : undefined,
          status: m.status,
        },
      ]),
    );

    const videosById = new Map(
      (liveVideosQuery.data ?? []).map((v) => [
        v.id,
        {
          id: v.id,
          title: v.title,
          paper_code: resolveExamPaperCode(paperById.get(v.paper_id)?.paper_number),
          unit_name: v.unit_id && unitById.get(v.unit_id)
            ? `Unit ${unitById.get(v.unit_id)!.unit_number}: ${unitById.get(v.unit_id)!.title}`
            : undefined,
          topic_name: v.topic_id ? topicById.get(v.topic_id)?.title : undefined,
          status: v.status,
        },
      ]),
    );

    const continueLearning = buildLiveContinueLearning({
      materialProgress: liveReadingQuery.data ?? [],
      materialsById,
      videoProgress: liveVideoProgQuery.data ?? [],
      videosById,
      recentPyqs: canonicalPyqAttempts,
      pyqMetaByQuestionId: pyqMetaByQId,
      limit: 3,
    });

    const mockAttempts = liveMockAttemptsQuery.data ?? [];
    const recentTests = buildRecentMockSummaries({
      attempts: mockAttempts.map((a) => ({
        id: a.attemptId,
        mock_test_id: a.mockTestId,
        status: a.status,
        submitted_at: a.submittedAt,
        raw_score: a.totalScore,
        max_score: a.maxMarks,
        percentage_pct: a.validatedPercentagePct,
        time_spent_seconds: a.timeSpentSeconds,
        correct_count: a.correctCount,
        incorrect_count: a.incorrectCount,
        unattempted_count: a.unattemptedCount,
        section_breakdown: a.sectionBreakdown,
        pattern_snapshot: a.patternSnapshot,
      })),
      mocksById: new Map(
        mockAttempts.map((a) => [
          a.mockTestId,
          {
            id: a.mockTestId,
            title: a.mockTitle,
            test_mode: a.resolvedTestMode === 'unknown' ? null : a.resolvedTestMode,
            status: a.mockStatus,
          },
        ]),
      ),
      limit: 3,
    });

    const practiceMetricRows: PracticeAnswerMetricRow[] = practiceAnswers
      .map((pa): PracticeAnswerMetricRow | null => {
        const answeredAt = resolvePracticeEventTimestampIso({
          sessionStatus: pa.sessionStatus,
          answeredAt: pa.answeredAt,
          submittedAt: pa.submittedAt,
          expiresAt: pa.expiresAt,
        });
        if (!answeredAt) return null;
        return {
          questionId: pa.questionId,
          paperId: pa.paperId,
          paperCode: pa.paperCode,
          paperLabel: pa.paperLabel,
          unitId: pa.unitId,
          unitLabel: pa.unitLabel,
          topicId: pa.topicId,
          topicLabel: pa.topicLabel,
          difficulty: 'moderate',
          questionType: 'single_correct',
          isCorrect: pa.isCorrect,
          marksAwarded: pa.isCorrect ? 2 : 0,
          maxMarks: 2,
          answeredAt,
        };
      })
      .filter((row): row is PracticeAnswerMetricRow => Boolean(row));

    const practiceStats = computePracticeAnalytics({
      totalSessions: practiceSummary?.sessionsCount ?? 0,
      answers: practiceMetricRows,
      allPublishedTopics: (tree?.topics ?? []).map((t) => ({ id: t.id, title: t.title })),
    });

    const mockStats = computeMockAnalytics({
      attempts: mockAttempts,
      answers: liveMockAnswersQuery.data ?? [],
    });

    return {
      paper1: paper1Metrics,
      paper2: paper2Metrics,
      overallSyllabusPct: syllabusAnalytics?.overallSyllabusPct ?? 0,
      totalPyqsSolved: overallSolvedPyqSet.size,
      totalPyqsAvailable: pyqMetaByQId.size,
      accuracyTrend,
      continueLearning,
      recentTests,
      weakTopics: unifiedWeak.weakTopics,
      p1AttemptedCount: p1Events.length,
      p2AttemptedCount: p2Events.length,
      practiceStats,
      activePracticeSessionId: practiceSummary?.activeSessionId ?? null,
      mockStats,
      activeMockAttemptId: mockAttempts.find((a) => a.status === 'in_progress')?.attemptId ?? null,
      pyqAttemptedCount: overallSolvedPyqSet.size,
      pyqAccuracyPct:
        canonicalPyqAttempts.length > 0
          ? Math.round(
              (canonicalPyqAttempts.filter((a) => a.is_correct).length / canonicalPyqAttempts.length) *
                100,
            )
          : 0,
    };
  }, [
    isLiveSupabase,
    liveMaterialsQuery.data,
    liveMockAnswersQuery.data,
    liveMockAttemptsQuery.data,
    livePracticeSummaryQuery.data,
    liveProgressQuery.data,
    livePyqAttemptsQuery.data,
    livePyqSummaryQuery.data,
    liveReadingQuery.data,
    liveSyllabusQuery.data,
    liveVideoProgQuery.data,
    liveVideosQuery.data,
    paper2Subject,
    user?.paper2SubjectId,
  ]);

  // 1. Unknown auth / barrier locked loading skeleton (never fires demo or live queries)
  if (sessionMode === 'unknown' || isBarrierLocked) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading student workspace">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      </div>
    );
  }

  // 2. Authenticated non-demo user with unavailable backend MUST fail closed (never show Demo numbers)
  if (sessionMode === 'unavailable') {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
          title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
          description="Live workspace connection required to display your authenticated preparation metrics."
        />
        <Card className="border-rose-300 bg-rose-50/70 dark:border-rose-900/70 dark:bg-rose-950/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
              <AlertCircle className="h-5 w-5" />
              Live Backend Unavailable
            </CardTitle>
            <CardDescription className="text-rose-700 dark:text-rose-300">
              Your authenticated session could not reach Supabase. Demo metrics are disabled so real progress is never confused with sample data.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              Retry Connection
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 3. Primary loading state for active mode
  const isPrimaryLoading = isDemoMode
    ? demoQuery.isLoading || !demoQuery.data
    : liveSyllabusQuery.isLoading || liveProgressQuery.isLoading;

  if (isPrimaryLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading dashboard metrics">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      </div>
    );
  }

  const hasLiveQueryError =
    isLiveSupabase &&
    (liveSyllabusQuery.isError ||
      liveProgressQuery.isError ||
      livePyqSummaryQuery.isError ||
      livePyqAttemptsQuery.isError ||
      livePracticeSummaryQuery.isError ||
      liveMockAttemptsQuery.isError ||
      liveMockAnswersQuery.isError ||
      notificationsHook.isError);

  const refetchFailedQueries = () => {
    void liveSyllabusQuery.refetch();
    void liveProgressQuery.refetch();
    void livePyqSummaryQuery.refetch();
    void livePyqAttemptsQuery.refetch();
    void livePracticeSummaryQuery.refetch();
    void liveMockAttemptsQuery.refetch();
    void liveMockAnswersQuery.refetch();
    void notificationsHook.refetch();
  };

  // Resolve display models cleanly by strict mode
  const demoData = isDemoMode ? demoQuery.data! : null;
  const activePaper1 = isLiveSupabase ? liveComputed!.paper1 : demoData!.paper1;
  const activePaper2 = isLiveSupabase ? liveComputed!.paper2 : demoData!.paper2;
  const overall = calculateOverallPreparationSummary(activePaper1, activePaper2);

  const displayedSyllabusPct = isLiveSupabase
    ? liveComputed!.overallSyllabusPct
    : overall.overallSyllabusPct;
  const displayedReadinessPct = isDemoMode ? overall.overallReadinessPct : null;
  const displayedPyqsSolved = isLiveSupabase ? liveComputed!.totalPyqsSolved : overall.totalPyqsSolved;
  const displayedPyqsTotal = isLiveSupabase ? liveComputed!.totalPyqsAvailable : overall.totalPyqs;
  const displayedContinueLearning = isLiveSupabase
    ? liveComputed!.continueLearning
    : demoData!.continueLearning;
  const displayedAccuracyTrend = isLiveSupabase
    ? liveComputed!.accuracyTrend
    : demoData!.accuracyTrend.map((pt) => ({
        session: pt.session,
        paper1: pt.paper1,
        paper2: pt.paper2,
      }));
  const displayedRecentTests = isLiveSupabase ? liveComputed!.recentTests : demoData!.recentTests;
  const displayedWeakTopics = isLiveSupabase ? liveComputed!.weakTopics : demoData!.weakTopics;

  const dailyTargets = isDemoMode ? (targetsOverride ?? demoData!.dailyTargets) : [];
  const upcomingTasks = isDemoMode ? (tasksOverride ?? demoData!.upcomingTasks) : [];
  const targetSummary = calculateDailyTargetSummary(dailyTargets);

  const allNotifications = isLiveSupabase
    ? notificationsHook.notifications
    : (notificationsOverride ?? demoData!.notifications);
  const unreadNotifications = isLiveSupabase
    ? notificationsHook.unreadCount
    : allNotifications.filter((n) => n.unread).length;
  const visibleNotifications = allNotifications.slice(0, 3);

  const publishedSubjects = livePublishedSubjectsQuery.data ?? [];

  const toggleTarget = (id: string) => {
    if (!isDemoMode) return;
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
    if (!isDemoMode) return;
    setTasksOverride(
      upcomingTasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  };

  const handleMarkAllNotificationsRead = () => {
    if (!authIdentityStore.canDispatchProtectedMutation(user?.id, renderEpoch)) {
      return;
    }
    if (isLiveSupabase) {
      const unreadIds = allNotifications.filter((n) => n.unread).map((n) => n.id);
      if (unreadIds.length > 0 && user?.id) {
        markNotificationsMutation.mutate({
          notificationIds: unreadIds,
          userId: user.id,
          epoch: renderEpoch,
        });
      }
      return;
    }
    setNotificationsOverride(allNotifications.map((n) => ({ ...n, unread: false })));
  };

  const onAddTarget = (values: AddStudyTargetValues) => {
    if (!isDemoMode) return;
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

  const handleSaveSubject = async () => {
    setSubjectSaveError(null);
    const capturedEpoch = renderEpoch;
    const capturedUserId = user?.id ?? null;
    if (!authIdentityStore.canDispatchProtectedMutation(capturedUserId, capturedEpoch)) {
      return;
    }
    if (isLiveSupabase) {
      const selected = publishedSubjects.find((s) => s.id === selectedSubjectId);
      if (!selected) {
        setSubjectSaveError('Please choose a published Paper 2 subject from the catalog.');
        return;
      }
      await updatePaper2Subject(selected.name, selected.id);
      if (!authIdentityStore.canDispatchProtectedMutation(capturedUserId, capturedEpoch)) {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['student', 'syllabus', capturedUserId] });
      setSubjectModalOpen(false);
      return;
    }

    if (subjectDraft.trim().length >= 2) {
      await updatePaper2Subject(subjectDraft.trim());
      setSubjectModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
        title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
        description="Track syllabus completion, PYQ mastery, MCQ practice, mock exams, and official 2027 notifications."
        actions={
          <>
            <Dialog open={subjectModalOpen} onOpenChange={handleSubjectModalOpenChange}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  Configure Paper 2
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Configure Paper 2 Subject</DialogTitle>
                  <DialogDescription>
                    {isLiveSupabase
                      ? 'Choose your Paper 2 subject from the published UGC NET catalog to filter Paper 2 units and track mastery.'
                      : 'Paper 2 is never hardcoded. Update your subject below to tailor your demo syllabus cards.'}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  {isLiveSupabase ? (
                    publishedSubjects.length > 0 ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="paper2-subject-select"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Published Paper 2 Subject
                        </label>
                        <select
                          id="paper2-subject-select"
                          value={selectedSubjectId}
                          onChange={(e) => setSelectedSubjectId(e.target.value)}
                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="">Select a Paper 2 subject...</option>
                          {publishedSubjects.map((subj) => (
                            <option key={subj.id} value={subj.id}>
                              {subj.subject_code ? `${subj.subject_code} · ` : ''}
                              {subj.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                        No published Paper 2 subjects are available in the catalog yet. Ask an Admin to publish your subject in Syllabus Management.
                      </p>
                    )
                  ) : (
                    <Input
                      value={subjectDraft}
                      onChange={(e) => setSubjectDraft(e.target.value)}
                      placeholder="e.g. Commerce, Political Science, Computer Science"
                    />
                  )}
                  {subjectSaveError && (
                    <p className="text-xs font-medium text-rose-600">{subjectSaveError}</p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setSubjectModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSaveSubject}
                      disabled={isLiveSupabase && publishedSubjects.length === 0}
                    >
                      Save Subject
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {isDemoMode && (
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
            )}
          </>
        }
      />

      <DemoDataNotice
        label={
          isLiveSupabase
            ? 'Live Supabase Workspace Active — Syllabus completion, PYQs, MCQ practice, mock exams, and notifications reflect your real PostgreSQL records. Study Planner (Phase 7.2) and Explainable Exam Readiness (Phase 7.4) show readiness-safe placeholders until released.'
            : undefined
        }
      />

      {hasLiveQueryError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <span>
            Some live dashboard telemetry sections could not be loaded right now. Showing verified loaded metrics only.
          </span>
          <Button variant="outline" size="sm" onClick={refetchFailedQueries}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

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
            {displayedReadinessPct !== null ? (
              <AnimatedProgressRing
                value={displayedReadinessPct}
                size={88}
                strokeWidth={8}
                accent="cyan"
                label="Exam readiness"
                sublabel="Readiness"
              />
            ) : (
              <div className="flex h-[88px] w-[132px] flex-col items-center justify-center rounded-2xl border border-dashed border-cyan-300/80 bg-cyan-50/40 px-2.5 text-center dark:border-cyan-800/60 dark:bg-cyan-950/20">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                  Phase 7.4
                </span>
                <span className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Readiness Engine Pending
                </span>
              </div>
            )}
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
              {displayedReadinessPct !== null ? formatPercent(displayedReadinessPct) : 'Pending (7.4)'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {displayedReadinessPct !== null ? (
              <Progress
                value={displayedReadinessPct}
                indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
                label="Exam readiness score"
              />
            ) : (
              <Badge variant="neutral">Awaiting Phase 7.4 Calibration</Badge>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {displayedReadinessPct !== null
                ? 'Measured separately from syllabus coverage'
                : 'Explainable readiness requires submitted mocks & multi-pillar calibration (Phase 7.4).'}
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
              {displayedPyqsSolved}{' '}
              <span className="text-sm font-normal text-slate-400">/ {displayedPyqsTotal}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress
              value={displayedPyqsTotal > 0 ? (displayedPyqsSolved / displayedPyqsTotal) * 100 : 0}
              indicatorClassName="bg-blue-600 dark:bg-blue-500"
              label="PYQs solved"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activePaper1.pyqsSolved} Paper 1 · {activePaper2.pyqsSolved} Paper 2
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
              {isDemoMode ? `${demoData!.targetExamMilestoneDays} days` : 'Target Not Set'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {isDemoMode ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                <Flame className="h-3.5 w-3.5" />
                12-day study streak active
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
                Personal target &amp; streaks arrive in Phases 7.1–7.2
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personal target (awaiting official NTA 2027 dates)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Paper 1 and Paper 2 Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        {[activePaper1, activePaper2].map((paper) => (
          <Card key={paper.paperCode} className="overflow-hidden hover:shadow-md">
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

      {/* Live Workspace Cards */}
      {isLiveSupabase && liveComputed && (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Study Materials</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/resources">Library</Link>
                  </Button>
                </div>
                <CardDescription>Continue reading &amp; recommended notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {(() => {
                  const materials = liveMaterialsQuery.data ?? [];
                  const reading = liveReadingQuery.data ?? [];
                  const matMap = new Map(materials.map((m) => [m.id, m]));
                  const activeReading = reading.filter((r) => matMap.has(r.material_id));
                  if (activeReading.length === 0) {
                    return (
                      <p className="text-slate-500">
                        {materials.length} published materials ready in Library.
                      </p>
                    );
                  }
                  return activeReading.slice(0, 2).map((r) => (
                    <div key={r.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                      <p className="font-semibold">{matMap.get(r.material_id)!.title}</p>
                      <p className="text-slate-500">Page {r.last_opened_page} · {r.progress_pct}% read</p>
                    </div>
                  ));
                })()}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">YouTube Lectures</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/resources">Watch</Link>
                  </Button>
                </div>
                <CardDescription>
                  {(liveVideoProgQuery.data ?? []).filter((v) => v.is_completed).length} completed ·{' '}
                  {(liveVideoProgQuery.data ?? []).length} watched
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {(() => {
                  const videos = liveVideosQuery.data ?? [];
                  const videoProg = liveVideoProgQuery.data ?? [];
                  const videoMap = new Map(videos.map((v) => [v.id, v]));
                  const activeVideos = videoProg.filter((vp) => videoMap.has(vp.video_id));
                  if (activeVideos.length === 0) {
                    return <p className="text-slate-500">{videos.length} curated lectures available.</p>;
                  }
                  return activeVideos.slice(0, 2).map((vp) => (
                    <div key={vp.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                      <p className="font-semibold">{videoMap.get(vp.video_id)!.title}</p>
                      <p className="text-slate-500">
                        {vp.is_completed ? 'Completed' : `Opened ${vp.opened_count}x`}
                      </p>
                    </div>
                  ));
                })()}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">PYQ Practice</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/practice">Practice</Link>
                  </Button>
                </div>
                <CardDescription>
                  {liveComputed.pyqAttemptedCount}/{liveComputed.totalPyqsAvailable} solved ·{' '}
                  {liveComputed.pyqAccuracyPct}% accuracy
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {liveComputed.weakTopics.length > 0 ? (
                  liveComputed.weakTopics.slice(0, 2).map((wt) => (
                    <div
                      key={wt.id}
                      className="flex items-center justify-between rounded-lg border border-rose-200/70 p-2 dark:border-rose-900/60"
                    >
                      <span className="truncate font-medium">{wt.topicName}</span>
                      <Badge variant="rose">{wt.accuracyPct}%</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">
                    Solve PYQs to track topic-level strengths and weak areas.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">MCQ Practice Engine &amp; Recommendations</CardTitle>
                  <CardDescription>
                    {liveComputed.practiceStats.totalSessions} sets completed ·{' '}
                    {liveComputed.practiceStats.totalAttempted} questions solved ·{' '}
                    {liveComputed.practiceStats.accuracyPct}% practice accuracy (separate from Mock Exams)
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {liveComputed.activePracticeSessionId && (
                    <Button variant="default" size="sm" asChild>
                      <Link to={`/student/mcq/${liveComputed.activePracticeSessionId}`}>
                        Resume Active Set
                      </Link>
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
              {liveComputed.practiceStats.recommendations.slice(0, 2).map((rec) => (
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
              {liveComputed.practiceStats.recommendations.length === 0 && (
                <p className="text-xs text-slate-500">
                  Complete practice sessions across topics to unlock rule-based study suggestions.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">NTA Mock Examinations &amp; Readiness</CardTitle>
                  <CardDescription>
                    {liveComputed.mockStats.completedAttemptsCount} mock tests submitted · Avg score:{' '}
                    {liveComputed.mockStats.averagePercentagePct !== null
                      ? `${liveComputed.mockStats.averagePercentagePct}%`
                      : '—'}{' '}
                    · Best:{' '}
                    {liveComputed.mockStats.bestPercentagePct !== null
                      ? `${liveComputed.mockStats.bestPercentagePct}%`
                      : '—'}{' '}
                    (kept separate from Topic Practice &amp; PYQs)
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {liveComputed.activeMockAttemptId && (
                    <Button variant="default" size="sm" asChild>
                      <Link to={`/student/mocks/${liveComputed.activeMockAttemptId}`}>
                        Resume Active Mock
                      </Link>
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
                  {liveComputed.mockStats.scoreTrend.length > 0 &&
                  liveComputed.mockStats.scoreTrend[liveComputed.mockStats.scoreTrend.length - 1]
                    .percentagePct !== null
                    ? `${liveComputed.mockStats.scoreTrend[liveComputed.mockStats.scoreTrend.length - 1].percentagePct}%`
                    : '—'}
                </p>
                {liveComputed.mockStats.scoreDeltaPct !== null && (
                  <p className="text-[11px] text-slate-500">
                    {liveComputed.mockStats.scoreDeltaPct >= 0 ? '+' : ''}
                    {liveComputed.mockStats.scoreDeltaPct}% vs previous attempt
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Avg Mock Response Speed</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {liveComputed.mockStats.completedAttemptsCount > 0
                    ? `${liveComputed.mockStats.averageTimePerQuestionSec}s / Q`
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Weak Mock Topics</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {liveComputed.mockStats.weakMockTopics.length > 0
                    ? liveComputed.mockStats.weakMockTopics
                        .slice(0, 2)
                        .map((w) => w.label)
                        .join(', ')
                    : 'Insufficient mock attempts yet'}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Daily Targets + Continue Learning */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Today&apos;s Study Targets</CardTitle>
                <CardDescription>
                  {isDemoMode
                    ? `${targetSummary.completedCount} of ${targetSummary.totalCount} blocks completed · ${formatMinutesAsHours(targetSummary.completedMinutes)} / ${formatMinutesAsHours(targetSummary.estimatedMinutes)}`
                    : 'Persistent daily study block scheduling launches in Phase 7.2.'}
                </CardDescription>
              </div>
              <Badge variant="indigo" className="font-mono">
                {isDemoMode ? `${targetSummary.completionPct}% Done` : 'Phase 7.2'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isDemoMode ? (
              dailyTargets.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/45 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
                >
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleTarget(item.id)}
                    aria-label={`Mark ${item.title} completed`}
                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600"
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
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Persistent Study Planner Not Yet Connected (Phase 7.2)
                </p>
                <p className="mt-1 leading-relaxed">
                  Rather than showing temporary local tasks that disappear on refresh, saved study targets and time tracking are scheduled for Phase 7.2. You can explore the Syllabus Tracker or launch MCQ/PYQ drills directly meanwhile.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/student/syllabus">Update Topic Progress</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/planner">Preview Study Planner</Link>
                  </Button>
                </div>
              </div>
            )}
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
            {displayedContinueLearning.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <p className="font-medium text-slate-700 dark:text-slate-300">No recent learning activity yet</p>
                <p className="mt-1">
                  Open a study guide, watch a lecture, or solve a PYQ to resume directly from your dashboard.
                </p>
              </div>
            ) : (
              displayedContinueLearning.map((item) => (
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
              ))
            )}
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
                <CardDescription>Paper 1 vs Paper 2 score accuracy across recent activity</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/student/analytics">Full Analytics</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {displayedAccuracyTrend.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Submit PYQs, finalized MCQ practice sets, or mock tests to chart your Paper 1 vs Paper 2 accuracy trajectory.
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                }
              >
                <AccuracyTrendChart data={displayedAccuracyTrend} />
              </Suspense>
            )}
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
            {displayedRecentTests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No submitted mock attempts yet. Attempt a timed mock from the Mock Simulator to build your score history.
              </div>
            ) : (
              displayedRecentTests.map((test) => (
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
                    {test.percentagePct !== null ? (
                      <Badge variant="emerald">{test.percentagePct}%</Badge>
                    ) : (
                      <Badge variant="neutral" aria-label="Percentage unavailable">
                        —
                      </Badge>
                    )}
                  </div>
                </div>
              ))
            )}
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
            {displayedWeakTopics.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No weak topics flagged yet. Topics with accuracy below 60% across at least 5 solved questions—or flagged manually in Syllabus Tracker—appear here.
              </div>
            ) : (
              displayedWeakTopics.slice(0, 3).map((topic) => (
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
              ))
            )}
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
            {isDemoMode ? (
              upcomingTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                    aria-label={`Mark ${task.title} done`}
                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600"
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
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Scheduled tasks and spaced-revision due dates launch in Phases 7.2–7.3.
              </div>
            )}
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAllNotificationsRead}
                  disabled={markNotificationsMutation.isPending}
                >
                  Mark read
                </Button>
              )}
            </div>
            <CardDescription>Official trackers and study reminders</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleNotifications.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No published notifications yet. Official NTA alerts and study announcements will appear here.
              </div>
            ) : (
              visibleNotifications.map((note) => (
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
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
