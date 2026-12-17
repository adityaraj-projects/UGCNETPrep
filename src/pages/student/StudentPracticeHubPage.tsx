import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookMarked,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Play,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Progress } from '../../components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import {
  computePracticeAnalytics,
  MIN_ATTEMPTS_FOR_WEAK_TOPIC,
  WEAK_TOPIC_ACCURACY_THRESHOLD_PCT,
} from '../../lib/practiceAnalytics';
import type { PracticeModeDb, QuestionTypeDb } from '../../lib/supabase/types';
import { formatPercent } from '../../lib/utils';
import {
  createPracticeSession,
  fetchStudentPracticePreferences,
  listQuestionBookmarks,
  listStudentPracticeAnswersWithMeta,
  listStudentPracticeSessions,
  upsertStudentPracticePreferences,
  type PracticeSessionConfigInput,
} from '../../services/practiceSessionService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';

const ALL_FORMATS: { value: QuestionTypeDb; label: string }[] = [
  { value: 'single_correct', label: 'Single Correct' },
  { value: 'multiple_correct', label: 'Multiple Correct' },
  { value: 'match_following', label: 'Match the Following' },
  { value: 'assertion_reason', label: 'Assertion & Reason' },
  { value: 'statement_based', label: 'Statement-Based' },
  { value: 'sequence_ordering', label: 'Sequence / Ordering' },
  { value: 'numerical', label: 'Numerical' },
];

export function StudentPracticeHubPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedMode, setSelectedMode] = useState<PracticeModeDb>('topic');
  const [paperId, setPaperId] = useState<string>('');
  const [unitId, setUnitId] = useState<string>('');
  const [topicId, setTopicId] = useState<string>('');
  const [subtopicId, setSubtopicId] = useState<string>('');
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [selectedFormats, setSelectedFormats] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<string>('all');
  const [sourceType, setSourceType] = useState<string>('all');
  const [questionCount, setQuestionCount] = useState<number>(15);
  const [isTimed, setIsTimed] = useState<boolean>(false);
  const [timeMinutes, setTimeMinutes] = useState<number>(20);
  const [revealPolicy, setRevealPolicy] = useState<'immediate' | 'on_submit'>('immediate');
  const [revisionFilters, setRevisionFilters] = useState<{
    incorrect: boolean;
    bookmarked: boolean;
    difficult: boolean;
    revisionList: boolean;
  }>({
    incorrect: true,
    bookmarked: true,
    difficult: true,
    revisionList: true,
  });
  const [dailyTargetInput, setDailyTargetInput] = useState<number | null>(null);
  const [todayKey] = useState(() => new Date().toISOString().slice(0, 10));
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

  const prefsQuery = useQuery({
    queryKey: ['student', 'practice_preferences', user?.id],
    queryFn: () => fetchStudentPracticePreferences(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const papers = useMemo(() => syllabusQuery.data?.papers ?? [], [syllabusQuery.data]);
  const units = useMemo(() => syllabusQuery.data?.units ?? [], [syllabusQuery.data]);
  const topics = useMemo(() => syllabusQuery.data?.topics ?? [], [syllabusQuery.data]);
  const subtopics = useMemo(() => syllabusQuery.data?.subtopics ?? [], [syllabusQuery.data]);

  const effectivePaperId = paperId || papers[0]?.id || '';
  const filteredUnits = useMemo(
    () => (effectivePaperId ? units.filter((u) => u.paper_id === effectivePaperId) : units),
    [effectivePaperId, units],
  );
  const effectiveUnitId = unitId && filteredUnits.some((u) => u.id === unitId) ? unitId : (filteredUnits[0]?.id ?? '');
  const filteredTopics = useMemo(
    () => (effectiveUnitId ? topics.filter((t) => t.unit_id === effectiveUnitId) : topics),
    [effectiveUnitId, topics],
  );
  const effectiveTopicId =
    topicId && filteredTopics.some((t) => t.id === topicId) ? topicId : (filteredTopics[0]?.id ?? '');
  const filteredSubtopics = useMemo(
    () => (effectiveTopicId ? subtopics.filter((st) => st.topic_id === effectiveTopicId) : []),
    [effectiveTopicId, subtopics],
  );

  const analytics = useMemo(() => {
    return computePracticeAnalytics({
      totalSessions: (sessionsQuery.data ?? []).filter((s) => s.status === 'submitted').length,
      answers: answersMetaQuery.data ?? [],
      allPublishedTopics: topics.map((t) => ({ id: t.id, title: t.title })),
    });
  }, [answersMetaQuery.data, sessionsQuery.data, topics]);

  const todayAttempted = useMemo(() => {
    return analytics.dailyActivity.find((d) => d.date === todayKey)?.attempted ?? 0;
  }, [analytics.dailyActivity, todayKey]);

  const dailyTarget = dailyTargetInput ?? prefsQuery.data?.daily_question_target ?? 20;

  // Revision candidates pool (de-duplicated)
  const revisionCandidateIds = useMemo(() => {
    const idSet = new Set<string>();
    if (revisionFilters.incorrect) {
      for (const ans of answersMetaQuery.data ?? []) {
        if (!ans.isCorrect) idSet.add(ans.questionId);
      }
    }
    for (const bm of bookmarksQuery.data ?? []) {
      if (
        (revisionFilters.bookmarked && bm.is_bookmarked) ||
        (revisionFilters.difficult && bm.is_difficult_flagged) ||
        (revisionFilters.revisionList && bm.in_revision_list)
      ) {
        idSet.add(bm.question_id);
      }
    }
    return Array.from(idSet);
  }, [answersMetaQuery.data, bookmarksQuery.data, revisionFilters]);

  const createSessionMutation = useMutation({
    mutationFn: async (overrideMode?: PracticeModeDb) => {
      setErrorMsg(null);
      const mode = overrideMode ?? selectedMode;
      const paperTitle = papers.find((p) => p.id === effectivePaperId)?.title ?? 'Paper';
      const unitTitle = units.find((u) => u.id === effectiveUnitId)?.title ?? 'Unit';
      const topicTitle = topics.find((t) => t.id === effectiveTopicId)?.title ?? 'Topic';

      const base: PracticeSessionConfigInput = {
        userId: user!.id,
        mode,
        title: `${mode.replace('_', ' ').toUpperCase()} Practice`,
        questionCount,
        isTimed,
        timeLimitSeconds: isTimed ? timeMinutes * 60 : null,
        revealPolicy,
      };

      if (mode === 'topic') {
        base.title = `Topic Practice: ${topicTitle}`;
        base.paperId = effectivePaperId || null;
        base.unitIds = effectiveUnitId ? [effectiveUnitId] : [];
        base.topicIds = effectiveTopicId ? [effectiveTopicId] : [];
        base.subtopicId = subtopicId || null;
      } else if (mode === 'unit') {
        base.title = `Unit Practice: ${unitTitle}`;
        base.paperId = effectivePaperId || null;
        base.unitIds = effectiveUnitId ? [effectiveUnitId] : [];
      } else if (mode === 'paper') {
        base.title = `Paper Practice: ${paperTitle}`;
        base.paperId = effectivePaperId || null;
      } else if (mode === 'mixed') {
        base.title = `Mixed Unit Practice (${selectedUnitIds.length || filteredUnits.length} units)`;
        base.paperId = effectivePaperId || null;
        base.unitIds = selectedUnitIds;
      } else if (mode === 'daily') {
        const remainingToday = Math.max(5, dailyTarget - todayAttempted);
        base.title = `Daily Target Set (${new Date().toLocaleDateString()})`;
        base.questionCount = Math.min(50, remainingToday);
        base.difficulty = prefsQuery.data?.preferred_difficulty ?? 'all';
        base.revealPolicy = prefsQuery.data?.preferred_reveal_policy ?? 'immediate';
      } else if (mode === 'weak_topic') {
        if (analytics.weakTopics.length === 0) {
          throw new Error(
            `No weak topics flagged yet. Topics need at least ${MIN_ATTEMPTS_FOR_WEAK_TOPIC} attempts below ${WEAK_TOPIC_ACCURACY_THRESHOLD_PCT}% accuracy.`,
          );
        }
        base.title = `Weak Topic Recovery (${analytics.weakTopics.length} topics)`;
        base.topicIds = analytics.weakTopics.map((w) => w.key);
      } else if (mode === 'revision') {
        base.title = 'Revision & Error Recovery Set';
        base.revisionCandidateIds = revisionCandidateIds;
      } else if (mode === 'custom') {
        base.title = `Custom Practice (${questionCount} Qs)`;
        base.paperId = paperId || null;
        base.unitIds = selectedUnitIds;
        base.difficulty = difficulty;
        base.sourceType = sourceType;
        base.formats = selectedFormats;
      }

      return createPracticeSession(base);
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_sessions', user?.id] });
      navigate(`/student/mcq/${created.id}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start practice session.');
    },
  });

  const saveDailyPrefMutation = useMutation({
    mutationFn: () =>
      upsertStudentPracticePreferences(user!.id, {
        daily_question_target: Math.max(5, Math.min(200, dailyTarget)),
        preferred_reveal_policy: revealPolicy,
        preferred_difficulty: difficulty as 'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf',
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_preferences', user?.id] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed to save preferences.'),
  });

  const activeSessions = useMemo(
    () => (sessionsQuery.data ?? []).filter((s) => s.status === 'active' || s.status === 'paused'),
    [sessionsQuery.data],
  );
  const completedSessions = useMemo(
    () => (sessionsQuery.data ?? []).filter((s) => s.status === 'submitted' || s.status === 'expired'),
    [sessionsQuery.data],
  );

  const toggleMultiUnit = (id: string) => {
    setSelectedUnitIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleFormat = (val: string) => {
    setSelectedFormats((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]));
  };

  if (!isLiveSupabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 5 · Question Bank Engine"
          title="MCQ Practice Engine"
          description="Eight targeted practice modes (Topic, Unit, Paper, Mixed, Daily, Custom, Weak Topic, Revision) backed by server-side grading."
        />
        <DemoDataNotice
          label="Live Supabase Required for Persistent Practice Sessions — In Demo Mode, you can explore the Practice Hub structure, PYQ practice, and design layout. Connect Supabase and sign in as a student to launch timed/untimed MCQ practice sessions with server-protected answer keys."
        />
        <div className="grid gap-4 md:grid-cols-4">
          {[
            { title: 'Topic & Unit Practice', desc: 'Drill any Paper 1 or Paper 2 syllabus unit & subtopic.' },
            { title: 'Daily & Custom Targets', desc: 'Configurable daily targets, formats, and difficulty.' },
            { title: 'Weak Topic Recovery', desc: 'Rule-based identification (>= 5 attempts, < 60% accuracy).' },
            { title: 'Revision & Error Drill', desc: 'Re-attempt incorrect, bookmarked, and flagged questions.' },
          ].map((card) => (
            <Card key={card.title}>
              <CardHeader>
                <CardTitle className="text-base">{card.title}</CardTitle>
                <CardDescription>{card.desc}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 5 · Question Bank Engine"
        title="MCQ Practice Engine"
        description="Structured practice across all 7 UGC NET question formats with persistent autosave, server-side evaluation, and weak-topic focus."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/student/analytics">
                <BarChart3 className="mr-1.5 h-4 w-4" />
                Practice Analytics
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/student/practice">PYQ Archive</Link>
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Daily Progress & Quick Resume Strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Flame className="h-4 w-4 text-amber-500" />
              Daily Practice Target
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {todayAttempted} / {dailyTarget}
              </span>
              <span className="text-xs text-slate-500">questions today</span>
            </div>
            <Progress value={Math.min(100, Math.round((todayAttempted / Math.max(1, dailyTarget)) * 100))} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Target className="h-4 w-4 text-indigo-600" />
              Cumulative Practice Accuracy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {analytics.totalAttempted > 0 ? formatPercent(analytics.accuracyPct) : '—'}
              </span>
              <span className="text-xs text-slate-500">{analytics.totalAttempted} solved</span>
            </div>
            <p className="text-xs text-slate-500">
              {analytics.weakTopics.length} weak topic(s) • {revisionCandidateIds.length} revision items
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <RefreshCw className="h-4 w-4 text-emerald-600" />
              Active / Paused Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeSessions.length === 0 ? (
              <p className="text-xs text-slate-500">No unfinished practice sessions. Configure a new set below.</p>
            ) : (
              <div className="space-y-2">
                {activeSessions.slice(0, 2).map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">{s.title}</span>
                    <Button asChild size="sm" variant="outline" className="h-7 shrink-0 px-2 text-xs">
                      <Link to={`/student/mcq/${s.id}`}>Resume</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Mode Launcher Tabs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-indigo-600" />
            Configure Practice Session
          </CardTitle>
          <CardDescription>
            Choose one of 8 practice modes. Paper 2 automatically reflects your active Paper 2 subject configuration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            value={selectedMode}
            onValueChange={(val) => setSelectedMode(val as PracticeModeDb)}
          >
            <TabsList className="mb-6 flex h-auto w-full justify-start gap-1.5 sm:w-auto sm:flex-wrap">
              <TabsTrigger value="topic">Topic-Wise</TabsTrigger>
              <TabsTrigger value="unit">Unit-Wise</TabsTrigger>
              <TabsTrigger value="paper">Paper-Wise</TabsTrigger>
              <TabsTrigger value="mixed">Mixed Units</TabsTrigger>
              <TabsTrigger value="daily">Daily Target</TabsTrigger>
              <TabsTrigger value="custom">Custom</TabsTrigger>
              <TabsTrigger value="weak_topic">Weak Topics</TabsTrigger>
              <TabsTrigger value="revision">Revision</TabsTrigger>
            </TabsList>

            {/* Common Syllabus Selectors for topic / unit / paper / mixed / custom */}
            <TabsContent value="topic" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Paper</label>
                  <select
                    value={effectivePaperId}
                    onChange={(e) => {
                      setPaperId(e.target.value);
                      setUnitId('');
                      setTopicId('');
                      setSubtopicId('');
                    }}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {papers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Unit</label>
                  <select
                    value={effectiveUnitId}
                    onChange={(e) => {
                      setUnitId(e.target.value);
                      setTopicId('');
                      setSubtopicId('');
                    }}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {filteredUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Topic</label>
                  <select
                    value={effectiveTopicId}
                    onChange={(e) => {
                      setTopicId(e.target.value);
                      setSubtopicId('');
                    }}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {filteredTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Subtopic (Optional)
                  </label>
                  <select
                    value={subtopicId}
                    onChange={(e) => setSubtopicId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">All Subtopics</option>
                    {filteredSubtopics.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="unit" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Paper</label>
                  <select
                    value={effectivePaperId}
                    onChange={(e) => {
                      setPaperId(e.target.value);
                      setUnitId('');
                    }}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {papers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Unit</label>
                  <select
                    value={effectiveUnitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {filteredUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="paper" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {papers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPaperId(p.id)}
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                      effectivePaperId === p.id
                        ? 'border-indigo-600 bg-indigo-50/80 dark:border-indigo-400 dark:bg-indigo-950/30'
                        : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/45 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{p.title}</p>
                    <p className="mt-1 text-xs text-slate-500">Code: {p.code}</p>
                  </button>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="mixed" className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Select Units for Mixed Practice ({selectedUnitIds.length} selected; leave empty for all)
                </label>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {units.map((u) => {
                    const checked = selectedUnitIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMultiUnit(u.id)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <span className="truncate">{u.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="daily" className="space-y-4">
              <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900/50">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Daily Question Target
                  </label>
                  <Input
                    type="number"
                    min={5}
                    max={200}
                    value={dailyTarget}
                    onChange={(e) => setDailyTargetInput(Number(e.target.value) || 20)}
                    className="max-w-xs bg-white dark:bg-slate-900"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => saveDailyPrefMutation.mutate()}
                  disabled={saveDailyPrefMutation.isPending}
                >
                  Save Daily Preference
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="custom" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Paper</label>
                  <select
                    value={paperId}
                    onChange={(e) => setPaperId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">All Papers</option>
                    {papers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Levels</option>
                    <option value="easy">Easy</option>
                    <option value="moderate">Moderate</option>
                    <option value="difficult">Difficult</option>
                    <option value="advanced_jrf">Advanced / JRF</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Source Type</label>
                  <select
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Published Sources</option>
                    <option value="official_pyq">Official PYQ</option>
                    <option value="verified_practice">Verified Practice</option>
                    <option value="admin_created">Admin Created</option>
                    <option value="curated_learning">Curated Learning</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Question Formats (optional filter)
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_FORMATS.map((fmt) => {
                    const active = selectedFormats.includes(fmt.value);
                    return (
                      <Button
                        key={fmt.value}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => toggleFormat(fmt.value)}
                      >
                        {fmt.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="weak_topic" className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4" />
                  Transparent Weak-Topic Formula
                </p>
                <p className="mt-1">
                  Topics are only flagged as <strong>Weak</strong> once you attempt at least{' '}
                  <strong>{MIN_ATTEMPTS_FOR_WEAK_TOPIC}</strong> questions in that topic and score below{' '}
                  <strong>{WEAK_TOPIC_ACCURACY_THRESHOLD_PCT}%</strong>. Topics with fewer attempts are grouped as{' '}
                  <em>Insufficient Data</em> so a single mistake never distorts your focus.
                </p>
              </div>
              {analytics.weakTopics.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No weak topics identified yet ({analytics.insufficientDataTopics.length} topics currently have fewer than {MIN_ATTEMPTS_FOR_WEAK_TOPIC} attempts).
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {analytics.weakTopics.map((wt) => (
                    <div
                      key={wt.key}
                      className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/40 p-3 dark:border-rose-900/50 dark:bg-rose-950/20"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{wt.label}</p>
                        <p className="text-xs text-slate-500">
                          {wt.correct}/{wt.attempted} correct
                        </p>
                      </div>
                      <Badge variant="rose">{wt.accuracyPct}%</Badge>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="revision" className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { key: 'incorrect', label: 'Previously Incorrect' },
                  { key: 'bookmarked', label: 'Bookmarked Questions' },
                  { key: 'difficult', label: 'Flagged Difficult' },
                  { key: 'revisionList', label: 'Revision List Items' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={revisionFilters[item.key as keyof typeof revisionFilters]}
                      onChange={() =>
                        setRevisionFilters((prev) => ({
                          ...prev,
                          [item.key]: !prev[item.key as keyof typeof revisionFilters],
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Unique eligible revision questions found: <strong>{revisionCandidateIds.length}</strong> (duplicates automatically removed).
              </p>
            </TabsContent>

            {/* Shared Execution Controls */}
            <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Question Count (5–100)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Math.max(1, Math.min(100, Number(e.target.value) || 10)))}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Answer Reveal Policy
                </label>
                <select
                  value={revealPolicy}
                  onChange={(e) => setRevealPolicy(e.target.value as 'immediate' | 'on_submit')}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="immediate">Immediate Check (Per Question)</option>
                  <option value="on_submit">Reveal on Session Submit</option>
                </select>
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isTimed}
                    onChange={(e) => setIsTimed(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Enable Server-Enforced Timer
                </label>
                {isTimed && (
                  <Input
                    type="number"
                    min={5}
                    max={180}
                    value={timeMinutes}
                    onChange={(e) => setTimeMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 20)))}
                    placeholder="Minutes"
                  />
                )}
              </div>

              <div className="flex items-end">
                <Button
                  type="button"
                  className="w-full"
                  disabled={createSessionMutation.isPending}
                  onClick={() => createSessionMutation.mutate(undefined)}
                >
                  <Play className="mr-1.5 h-4 w-4" />
                  {createSessionMutation.isPending ? 'Creating Session...' : 'Start Practice Session'}
                </Button>
              </div>
            </div>
          </Tabs>
        </CardContent>
      </Card>

      {/* Rule-Based Recommendations Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            Rule-Based Practice Recommendations
          </CardTitle>
          <CardDescription>
            Transparent heuristics computed directly from your historical answers (non-AI, deterministic).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {analytics.recommendations.length === 0 ? (
            <p className="text-sm text-slate-500">
              Complete a few practice sets to unlock personalized rule-based study suggestions.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {analytics.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                    <Badge variant="neutral">{rec.ruleLabel}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{rec.reason}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Completed Sessions History */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-slate-500" />
                Recent Practice Sessions
              </CardTitle>
              <CardDescription>Resume paused sets or inspect full question-by-question explanations.</CardDescription>
            </div>
            <Badge variant="neutral">{completedSessions.length} submitted</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {(sessionsQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">No practice sessions started yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(sessionsQuery.data ?? []).slice(0, 10).map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{s.title}</span>
                      <Badge variant={s.status === 'submitted' ? 'emerald' : 'amber'}>{s.status}</Badge>
                      <Badge variant="neutral">{s.practice_mode}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {s.attempted_count}/{s.total_questions} attempted • Score {s.marks_obtained}/{s.max_marks} •
                      Accuracy {formatPercent(s.accuracy_pct)}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/student/mcq/${s.id}`}>
                      {s.status === 'submitted' || s.status === 'expired' ? 'Review Result' : 'Continue'}
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Footer Navigation */}
      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Server-verified scoring
        </span>
        <span className="inline-flex items-center gap-1">
          <BookMarked className="h-3.5 w-3.5 text-indigo-600" /> Bookmarks & revision synced
        </span>
        <span className="inline-flex items-center gap-1">
          <Layers className="h-3.5 w-3.5 text-slate-600" /> Kept separate from Mock Exam scores
        </span>
        <span className="inline-flex items-center gap-1">
          <Settings2 className="h-3.5 w-3.5 text-slate-600" /> Subject-configurable Paper 2
        </span>
      </div>
    </div>
  );
}
