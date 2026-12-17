import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bookmark,
  CheckCircle2,
  Flag,
  ListChecks,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Progress } from '../../components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import {
  computePracticeAnalytics,
  MIN_ATTEMPTS_FOR_WEAK_TOPIC,
  type MetricBucket,
} from '../../lib/practiceAnalytics';
import { formatPercent } from '../../lib/utils';
import {
  createPracticeSession,
  listQuestionBookmarks,
  listStudentPracticeAnswersWithMeta,
  listStudentPracticeSessions,
  upsertQuestionBookmark,
} from '../../services/practiceSessionService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';

const CLASSIFICATION_BADGES: Record<
  MetricBucket['classification'],
  { label: string; variant: 'rose' | 'amber' | 'emerald' | 'neutral' }
> = {
  weak: { label: 'Weak Topic', variant: 'rose' },
  moderate: { label: 'Moderate', variant: 'amber' },
  strong: { label: 'Strong', variant: 'emerald' },
  insufficient_data: { label: `Insufficient Data (<${MIN_ATTEMPTS_FOR_WEAK_TOPIC})`, variant: 'neutral' },
};

export function StudentPracticeAnalyticsPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syllabusQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });

  const sessionsQuery = useQuery({
    queryKey: ['student', 'practice_sessions', user?.id],
    queryFn: () => listStudentPracticeSessions(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const answersMetaQuery = useQuery({
    queryKey: ['student', 'practice_answers_meta', user?.id],
    queryFn: () => listStudentPracticeAnswersWithMeta(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const bookmarksQuery = useQuery({
    queryKey: ['student', 'question_bookmarks', user?.id],
    queryFn: () => listQuestionBookmarks(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const topics = useMemo(() => syllabusQuery.data?.topics ?? [], [syllabusQuery.data]);

  const analytics = useMemo(() => {
    return computePracticeAnalytics({
      totalSessions: (sessionsQuery.data ?? []).filter((s) => s.status === 'submitted').length,
      answers: answersMetaQuery.data ?? [],
      allPublishedTopics: topics.map((t) => ({ id: t.id, title: t.title })),
    });
  }, [answersMetaQuery.data, sessionsQuery.data, topics]);

  const toggleBookmarkMutation = useMutation({
    mutationFn: (params: {
      questionId: string;
      isBookmarked?: boolean;
      isDifficultFlagged?: boolean;
      inRevisionList?: boolean;
    }) =>
      upsertQuestionBookmark({
        userId: user!.id,
        questionId: params.questionId,
        isBookmarked: params.isBookmarked,
        isDifficultFlagged: params.isDifficultFlagged,
        inRevisionList: params.inRevisionList,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['student', 'question_bookmarks', user?.id] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Unable to update bookmark.'),
  });

  const launchRevisionMutation = useMutation({
    mutationFn: async () => {
      const ids = Array.from(
        new Set([
          ...analytics.repeatedMistakeQuestionIds,
          ...(bookmarksQuery.data ?? [])
            .filter((b) => b.is_bookmarked || b.in_revision_list || b.is_difficult_flagged)
            .map((b) => b.question_id),
        ]),
      );
      if (ids.length === 0) {
        throw new Error('No bookmarked or incorrect questions available for revision yet.');
      }
      return createPracticeSession({
        userId: user!.id,
        mode: 'revision',
        title: `Analytics Revision Set (${ids.length} items)`,
        questionCount: Math.min(25, ids.length),
        isTimed: false,
        revealPolicy: 'immediate',
        revisionCandidateIds: ids,
      });
    },
    onSuccess: (created) => navigate(`/student/mcq/${created.id}`),
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Could not create revision set.'),
  });

  if (!isLiveSupabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 5 · Student Analytics"
          title="Practice Analytics & Revision Insights"
          description="Live accuracy trends, weak-topic classification, and rule-based study recommendations computed strictly from database attempts."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/student/mcq">Go to MCQ Practice Hub</Link>
            </Button>
          }
        />
        <DemoDataNotice
          label="Demo Mode — Real Database Analytics Active on Supabase Sign-In. NETPrep never displays fabricated chart curves for live analytics. Sign in with a Supabase student account and complete practice sets to populate your paper, unit, topic, difficulty, and format trends."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 5 · Student Analytics"
        title="Practice Performance Analytics"
        description="Derived exclusively from your practice question attempts (kept separate from Mock Exam scores and syllabus completion)."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={launchRevisionMutation.isPending}
              onClick={() => launchRevisionMutation.mutate()}
            >
              Start Revision Practice
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/student/mcq">New Practice Set</Link>
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Submitted Practice Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.totalSessions}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics.totalAttempted} questions attempted
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Overall Practice Accuracy</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400">
              {analytics.totalAttempted > 0 ? formatPercent(analytics.accuracyPct) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics.correctCount} correct • {analytics.incorrectCount} incorrect
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Recent Accuracy Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="flex items-center gap-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              {analytics.improvementDeltaPct !== null
                ? `${analytics.improvementDeltaPct >= 0 ? '+' : ''}${analytics.improvementDeltaPct}%`
                : 'Insufficient'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Recent half vs earlier half</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Weak Topics vs Repeated Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
              {analytics.weakTopics.length} / {analytics.repeatedMistakeQuestionIds.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Threshold: &ge;{MIN_ATTEMPTS_FOR_WEAK_TOPIC} attempts &amp; &lt;60%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Practice Activity Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            Daily Practice Volume &amp; Accuracy
          </CardTitle>
          <CardDescription>Computed strictly from your timestamped database answers.</CardDescription>
        </CardHeader>
        <CardContent>
          {analytics.dailyActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No practice activity recorded yet. Complete your first practice session to inspect daily trends.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailyActivity} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="attempted" name="Attempted Questions" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="accuracyPct" name="Accuracy %" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Breakdown Tabs */}
      <Tabs defaultValue="topics" className="space-y-4">
        <TabsList className="flex h-auto w-full justify-start gap-1.5 sm:w-auto sm:flex-wrap">
          <TabsTrigger value="topics">Topics &amp; Units</TabsTrigger>
          <TabsTrigger value="dimensions">Paper, Difficulty &amp; Formats</TabsTrigger>
          <TabsTrigger value="recommendations">Rule-Based Recommendations</TabsTrigger>
          <TabsTrigger value="bookmarks">
            Bookmarks &amp; Revision ({(bookmarksQuery.data ?? []).length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="topics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Unit-Wise Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {analytics.byUnit.length === 0 ? (
                  <p className="text-xs text-slate-500">No unit-level data yet.</p>
                ) : (
                  analytics.byUnit.map((b) => {
                    const badge = CLASSIFICATION_BADGES[b.classification];
                    return (
                      <div key={b.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-slate-800 dark:text-slate-100">{b.label}</span>
                          <div className="flex items-center gap-2">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                            <span className="font-mono text-slate-600 dark:text-slate-300">
                              {b.correct}/{b.attempted} ({b.accuracyPct}%)
                            </span>
                          </div>
                        </div>
                        <Progress value={b.accuracyPct} className="h-1.5" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Topic-Wise Accuracy &amp; Confidence</CardTitle>
                <CardDescription className="text-xs">
                  Topics with fewer than {MIN_ATTEMPTS_FOR_WEAK_TOPIC} attempts are marked Insufficient Data.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {analytics.byTopic.length === 0 ? (
                  <p className="text-xs text-slate-500">No topic-level data yet.</p>
                ) : (
                  analytics.byTopic.map((b) => {
                    const badge = CLASSIFICATION_BADGES[b.classification];
                    return (
                      <div key={b.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-slate-800 dark:text-slate-100">{b.label}</span>
                          <div className="flex items-center gap-2">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                            <span className="font-mono text-slate-600 dark:text-slate-300">
                              {b.correct}/{b.attempted} ({b.accuracyPct}%)
                            </span>
                          </div>
                        </div>
                        <Progress value={b.accuracyPct} className="h-1.5" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="dimensions" className="grid gap-4 md:grid-cols-3">
          {[
            { title: 'Paper-Wise Accuracy', items: analytics.byPaper },
            { title: 'Difficulty Accuracy', items: analytics.byDifficulty },
            { title: 'Question Format Accuracy', items: analytics.byFormat },
          ].map((panel) => (
            <Card key={panel.title}>
              <CardHeader>
                <CardTitle className="text-sm">{panel.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {panel.items.length === 0 ? (
                  <p className="text-xs text-slate-500">No attempts recorded yet.</p>
                ) : (
                  panel.items.map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium capitalize text-slate-800 dark:text-slate-100">
                          {item.label}
                        </span>
                        <span className="font-mono text-slate-500">
                          {item.correct}/{item.attempted} ({item.accuracyPct}%)
                        </span>
                      </div>
                      <Progress value={item.accuracyPct} className="h-1.5" />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="recommendations">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Transparent Rule-Based Recommendations
              </CardTitle>
              <CardDescription>
                Every recommendation displays the exact deterministic rule that triggered it (non-AI).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {analytics.recommendations.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No rules triggered yet — practice at least {MIN_ATTEMPTS_FOR_WEAK_TOPIC} questions across topics to generate diagnostic suggestions.
                </p>
              ) : (
                analytics.recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{rec.reason}</p>
                    </div>
                    <Badge variant="neutral" className="shrink-0">
                      {rec.ruleLabel}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bookmarks">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bookmarked, Difficult &amp; Revision Questions</CardTitle>
              <CardDescription>
                Private to your account (protected by PostgreSQL RLS).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(bookmarksQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">
                  You haven&apos;t bookmarked or flagged any questions yet during practice.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(bookmarksQuery.data ?? []).map((bm) => (
                    <div
                      key={bm.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-slate-500">Question ID: {bm.question_id.slice(0, 8)}…</span>
                          {bm.is_bookmarked && (
                            <Badge variant="indigo" className="gap-1">
                              <Bookmark className="h-3 w-3" /> Bookmarked
                            </Badge>
                          )}
                          {bm.is_difficult_flagged && (
                            <Badge variant="amber" className="gap-1">
                              <Flag className="h-3 w-3" /> Difficult
                            </Badge>
                          )}
                          {bm.in_revision_list && (
                            <Badge variant="blue" className="gap-1">
                              <ListChecks className="h-3 w-3" /> Revision List
                            </Badge>
                          )}
                        </div>
                        {bm.personal_note && (
                          <p className="text-xs text-slate-600 dark:text-slate-300">Note: {bm.personal_note}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toggleBookmarkMutation.mutate({
                              questionId: bm.question_id,
                              isBookmarked: !bm.is_bookmarked,
                            })
                          }
                        >
                          {bm.is_bookmarked ? 'Unbookmark' : 'Bookmark'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toggleBookmarkMutation.mutate({
                              questionId: bm.question_id,
                              inRevisionList: !bm.in_revision_list,
                            })
                          }
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          {bm.in_revision_list ? 'Remove Revision' : 'Add Revision'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
