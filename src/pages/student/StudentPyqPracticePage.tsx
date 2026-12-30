import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Flag,
  Search,
  Send,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Progress } from '../../components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import { createExamPaperCodeMap } from '../../lib/examPaper';
import type { Json } from '../../lib/supabase/types';
import { computePyqAnalytics } from '../../services/pyqAnalyticsService';
import {
  fetchPyqSolution,
  listStudentPyqAttempts,
  listStudentPyqBookmarks,
  removePyqBookmark,
  submitPyqAttempt,
  upsertPyqBookmark,
  type PyqSubmissionResult,
} from '../../services/pyqAttemptService';
import { listStudentPyqs, type StudentPyqRecord } from '../../services/pyqService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';
import type { VerificationStatus } from '../../types/domain';

export function StudentPyqPracticePage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'practice' | 'analytics'>('practice');
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [paperFilter, setPaperFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  // Per-question answer draft & revealed solution state
  const [selectedLabels, setSelectedLabels] = useState<Record<string, string[]>>({});
  const [sequenceInput, setSequenceInput] = useState<Record<string, string>>({});
  const [numericalInput, setNumericalInput] = useState<Record<string, string>>({});
  const [matchPairsInput, setMatchPairsInput] = useState<Record<string, Record<string, string>>>({});
  const [solutions, setSolutions] = useState<
    Record<string, Partial<PyqSubmissionResult>>
  >({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const treeQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });

  const pyqsQuery = useQuery({
    queryKey: ['student', 'pyqs'],
    queryFn: listStudentPyqs,
    enabled: isLiveSupabase,
  });

  const attemptsQuery = useQuery({
    queryKey: ['student', 'pyq_attempts', user?.id],
    queryFn: () => listStudentPyqAttempts(user!.id),
    enabled: isLiveSupabase,
  });

  const bookmarksQuery = useQuery({
    queryKey: ['student', 'pyq_bookmarks', user?.id],
    queryFn: () => listStudentPyqBookmarks(user!.id),
    enabled: isLiveSupabase,
  });

  const submitMutation = useMutation({
    mutationFn: async (record: StudentPyqRecord) => {
      const qId = record.question.id;
      const qType = record.question.question_type;

      let payload: Json;
      if (qType === 'numerical') {
        const raw = (numericalInput[qId] ?? '').trim();
        if (raw.length === 0 || !Number.isFinite(Number(raw))) {
          throw new Error('Please enter a valid numerical answer before submitting.');
        }
        payload = { value: Number(raw) };
      } else if (qType === 'sequence_ordering') {
        const seq = (sequenceInput[qId] ?? '')
          .split(/[,\s]+/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);
        payload = { sequence: seq };
      } else if (qType === 'match_following') {
        payload = { pairs: matchPairsInput[qId] ?? {} };
      } else {
        payload = { selected_labels: selectedLabels[qId] ?? [] };
      }

      return { qId, result: await submitPyqAttempt({ questionId: qId, submittedAnswer: payload }) };
    },
    onSuccess: ({ qId, result }) => {
      setSolutions((prev) => ({ ...prev, [qId]: result }));
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['student', 'pyq_attempts', user?.id] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const revealAttemptedMutation = useMutation({
    mutationFn: async (qId: string) => ({ qId, sol: await fetchPyqSolution(qId) }),
    onSuccess: ({ qId, sol }) => {
      if (sol) {
        setSolutions((prev) => ({ ...prev, [qId]: sol }));
      }
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const bookmarkMutation = useMutation({
    mutationFn: async (params: {
      questionId: string;
      exists: boolean;
      isDifficultFlagged?: boolean;
      remove?: boolean;
    }) => {
      if (params.remove) {
        await removePyqBookmark(user!.id, params.questionId);
        return;
      }
      await upsertPyqBookmark({
        userId: user!.id,
        questionId: params.questionId,
        isDifficultFlagged: params.isDifficultFlagged,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'pyq_bookmarks', user?.id] });
    },
  });

  const papers = treeQuery.data?.papers ?? [];
  const units = treeQuery.data?.units ?? [];
  const topics = treeQuery.data?.topics ?? [];
  const allowedPaperIds = new Set(papers.map((p) => p.id));

  const bookmarkMap = new Map((bookmarksQuery.data ?? []).map((b) => [b.question_id, b]));
  const attemptedQuestionIds = new Set((attemptsQuery.data ?? []).map((a) => a.question_id));

  const visiblePyqs = (pyqsQuery.data ?? []).filter((r) => {
    // Scope Paper 2 PYQs to student's selected Paper 2 subject when papers list is loaded
    if (allowedPaperIds.size > 0 && !allowedPaperIds.has(r.question.paper_id)) return false;
    if (yearFilter !== 'all' && String(r.pyq.exam_year) !== yearFilter) return false;
    if (shiftFilter !== 'all' && (r.pyq.shift_label ?? '') !== shiftFilter) return false;
    if (paperFilter !== 'all' && r.question.paper_id !== paperFilter) return false;
    if (unitFilter !== 'all' && r.question.unit_id !== unitFilter) return false;
    if (topicFilter !== 'all' && r.question.topic_id !== topicFilter) return false;
    if (bookmarkedOnly && !bookmarkMap.has(r.question.id)) return false;
    if (searchTerm.trim() && !r.question.stem.toLowerCase().includes(searchTerm.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const years = Array.from(new Set((pyqsQuery.data ?? []).map((r) => r.pyq.exam_year))).sort(
    (a, b) => b - a,
  );
  const shifts = Array.from(
    new Set((pyqsQuery.data ?? []).map((r) => r.pyq.shift_label).filter(Boolean) as string[]),
  );

  const analytics = computePyqAnalytics({
    pyqs: visiblePyqs,
    attempts: attemptsQuery.data ?? [],
    paperCodes: createExamPaperCodeMap(papers),
    unitTitles: new Map(units.map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`])),
    topicTitles: new Map(topics.map((t) => [t.id, t.title])),
  });

  const toggleOption = (qId: string, label: string, isMultiple: boolean) => {
    setSelectedLabels((prev) => {
      const curr = prev[qId] ?? [];
      if (!isMultiple) return { ...prev, [qId]: [label] };
      return {
        ...prev,
        [qId]: curr.includes(label) ? curr.filter((l) => l !== label) : [...curr, label],
      };
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 4 · Previous Year Question Repository"
        title="PYQ Practice & Performance Analytics"
        description="Practice official year- and shift-tagged PYQs. Answer keys stay protected server-side until you submit your response."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/student">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      {!isLiveSupabase && (
        <DemoDataNotice label="Demo Mode Active — Live PYQ questions, server-graded answer keys (submit_pyq_attempt RPC), and PYQ performance analytics require a configured Supabase project and authenticated Student account." />
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="practice">Solve PYQs ({visiblePyqs.length})</TabsTrigger>
          <TabsTrigger value="analytics">PYQ Analytics ({analytics.accuracyPct}% Acc)</TabsTrigger>
        </TabsList>

        <TabsContent value="practice" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search question text..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <select
              aria-label="Filter PYQ year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Years</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
            <select
              aria-label="Filter PYQ shift"
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Shifts</option>
              {shifts.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Filter PYQ paper"
              value={paperFilter}
              onChange={(e) => setPaperFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">Paper 1 &amp; Selected Paper 2</option>
              {papers.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            <select
              aria-label="Filter PYQ unit"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Units</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>Unit {u.unit_number}</option>
              ))}
            </select>
            <select
              aria-label="Filter PYQ topic"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Topics</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
            <Button
              size="sm"
              variant={bookmarkedOnly ? 'default' : 'outline'}
              onClick={() => setBookmarkedOnly((p) => !p)}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              Bookmarked
            </Button>
          </div>

          {!isLiveSupabase ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                Sign in with a live Supabase Student account to solve published PYQs and inspect verified explanations after submission.
              </CardContent>
            </Card>
          ) : pyqsQuery.isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
              ))}
            </div>
          ) : visiblePyqs.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No published PYQs match your selected filters yet.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {visiblePyqs.map((record) => {
                const qId = record.question.id;
                const qType = record.question.question_type;
                const solution = solutions[qId];
                const bookmark = bookmarkMap.get(qId);
                const hasAttemptedBefore = attemptedQuestionIds.has(qId);

                return (
                  <Card key={qId}>
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="indigo">{record.pyq.exam_year}</Badge>
                          {record.pyq.shift_label && (
                            <Badge variant="neutral">{record.pyq.shift_label}</Badge>
                          )}
                          <Badge variant="blue">{qType.replace('_', ' ')}</Badge>
                          <VerificationBadge
                            status={record.question.verification_status as VerificationStatus}
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant={bookmark?.is_difficult_flagged ? 'destructive' : 'ghost'}
                            onClick={() =>
                              bookmarkMutation.mutate({
                                questionId: qId,
                                exists: Boolean(bookmark),
                                isDifficultFlagged: !bookmark?.is_difficult_flagged,
                              })
                            }
                          >
                            <Flag className="h-3.5 w-3.5" />
                            {bookmark?.is_difficult_flagged ? 'Difficult' : 'Flag'}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              bookmarkMutation.mutate({
                                questionId: qId,
                                exists: Boolean(bookmark),
                                isDifficultFlagged: bookmark?.is_difficult_flagged,
                                remove: Boolean(bookmark),
                              })
                            }
                            aria-label="Bookmark PYQ"
                          >
                            {bookmark ? (
                              <BookmarkCheck className="h-4 w-4 text-indigo-600" />
                            ) : (
                              <Bookmark className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                      <CardTitle className="mt-2 text-base leading-relaxed">
                        {record.question.stem}
                      </CardTitle>
                      {record.question.secondary_stem && (
                        <CardDescription className="text-sm">
                          {record.question.secondary_stem}
                        </CardDescription>
                      )}
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {qType === 'numerical' ? (
                        <Input
                          type="number"
                          step="any"
                          placeholder="Enter numerical answer"
                          value={numericalInput[qId] ?? ''}
                          onChange={(e) =>
                            setNumericalInput((prev) => ({ ...prev, [qId]: e.target.value }))
                          }
                          className="max-w-xs"
                        />
                      ) : qType === 'sequence_ordering' ? (
                        <div className="space-y-2">
                          <div className="space-y-1 text-sm">
                            {record.options.map((opt) => (
                              <div key={opt.id}>
                                <span className="font-mono font-semibold">{opt.option_label}.</span>{' '}
                                {opt.option_text}
                              </div>
                            ))}
                          </div>
                          <Input
                            placeholder="Enter sequence order (e.g. C,A,D,B)"
                            value={sequenceInput[qId] ?? ''}
                            onChange={(e) =>
                              setSequenceInput((prev) => ({ ...prev, [qId]: e.target.value }))
                            }
                            className="max-w-xs"
                          />
                        </div>
                      ) : qType === 'match_following' ? (
                        <div className="space-y-2">
                          {record.options.map((opt) => {
                            const rightLabels = record.question.match_right_labels ?? [];
                            return (
                              <div key={opt.id} className="flex flex-wrap items-center gap-3 text-sm">
                                <span className="min-w-[140px]">
                                  <strong>{opt.option_label}.</strong> {opt.option_text}
                                </span>
                                {rightLabels.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1">
                                    {rightLabels.map((rl) => (
                                      <Button
                                        key={rl}
                                        type="button"
                                        size="sm"
                                        variant={
                                          (matchPairsInput[qId]?.[opt.option_label] ?? '').trim().toLowerCase() ===
                                          rl.trim().toLowerCase()
                                            ? 'default'
                                            : 'outline'
                                        }
                                        onClick={() =>
                                          setMatchPairsInput((prev) => ({
                                            ...prev,
                                            [qId]: {
                                              ...(prev[qId] ?? {}),
                                              [opt.option_label]: rl,
                                            },
                                          }))
                                        }
                                        className="h-7 px-2 font-mono text-xs"
                                      >
                                        {rl}
                                      </Button>
                                    ))}
                                  </div>
                                )}
                                <Input
                                  placeholder="Match key (e.g. I)"
                                  value={matchPairsInput[qId]?.[opt.option_label] ?? ''}
                                  onChange={(e) =>
                                    setMatchPairsInput((prev) => ({
                                      ...prev,
                                      [qId]: {
                                        ...(prev[qId] ?? {}),
                                        [opt.option_label]: e.target.value,
                                      },
                                    }))
                                  }
                                  className="h-8 w-32 text-xs"
                                />
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {record.options.map((opt) => {
                            const selected = (selectedLabels[qId] ?? []).includes(opt.option_label);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  toggleOption(
                                    qId,
                                    opt.option_label,
                                    qType === 'multiple_correct',
                                  )
                                }
                                className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-100'
                                    : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/45 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 dark:hover:bg-slate-900/50'
                                }`}
                              >
                                <span className="font-mono text-xs font-semibold">
                                  {opt.option_label}
                                </span>
                                <span>{opt.option_text}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          disabled={
                            submitMutation.isPending ||
                            (qType === 'numerical' &&
                              ((numericalInput[qId] ?? '').trim().length === 0 ||
                                !Number.isFinite(Number((numericalInput[qId] ?? '').trim()))))
                          }
                          onClick={() => submitMutation.mutate(record)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit Answer
                        </Button>
                        {hasAttemptedBefore && !solution && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => revealAttemptedMutation.mutate(qId)}
                          >
                            View Previous Solution
                          </Button>
                        )}
                      </div>

                      {solution && (
                        <div
                          className={`rounded-lg border p-3.5 text-xs ${
                            solution.is_correct === false
                              ? 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
                              : 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 font-semibold">
                            <CheckCircle2 className="h-4 w-4" />
                            {solution.is_correct === true
                              ? `Correct (+${solution.marks_awarded} marks)`
                              : solution.is_correct === false
                                ? `Incorrect (${solution.marks_awarded} marks)`
                                : 'Solution Unlocked'}
                          </div>
                          {solution.correct_option_labels &&
                            solution.correct_option_labels.length > 0 && (
                              <p className="mt-1 font-mono">
                                Answer Key: {solution.correct_option_labels.join(', ')}
                              </p>
                            )}
                          {solution.explanation && (
                            <p className="mt-1.5 leading-relaxed">{solution.explanation}</p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="analytics" className="space-y-5">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
            <strong>Strict Metric Separation:</strong> PYQ Practice Analytics below are calculated exclusively from <code>pyq_attempts</code> and are never mixed with full Mock Examination scores.
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Questions Attempted</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {analytics.attemptedQuestions} / {analytics.totalAvailable}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500">{analytics.unattemptedQuestions} unattempted</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>PYQ Accuracy</CardDescription>
                <CardTitle className="font-mono text-2xl">{analytics.accuracyPct}%</CardTitle>
              </CardHeader>
              <CardContent>
                <Progress value={analytics.accuracyPct} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Correct vs. Incorrect</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {analytics.correctCount} / {analytics.incorrectCount}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500">{analytics.totalSubmissions} total submissions</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Weak PYQ Topics (&lt; 60%)</CardDescription>
                <CardTitle className="font-mono text-2xl text-rose-600 dark:text-rose-400">
                  {analytics.weakTopics.length}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500">Topics needing targeted PYQ drills</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Paper &amp; Unit PYQ Accuracy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {analytics.byPaper.length === 0 && analytics.byUnit.length === 0 ? (
                  <p className="text-xs text-slate-500">Solve PYQs to populate paper &amp; unit accuracy.</p>
                ) : (
                  [...analytics.byPaper, ...analytics.byUnit].map((bucket) => (
                    <div key={bucket.key} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>{bucket.label}</span>
                        <span className="font-mono">
                          {bucket.accuracyPct}% ({bucket.correct}/{bucket.attempted})
                        </span>
                      </div>
                      <Progress value={bucket.accuracyPct} className="h-1.5" />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="h-4 w-4 text-rose-500" />
                  Weak PYQ Topics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {analytics.weakTopics.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No weak PYQ topics detected yet.
                  </p>
                ) : (
                  analytics.weakTopics.map((topic) => (
                    <div
                      key={topic.key}
                      className="flex items-center justify-between rounded-lg border border-rose-200/70 p-2.5 text-xs dark:border-rose-900/60"
                    >
                      <span className="font-medium">{topic.label}</span>
                      <Badge variant="rose" className="font-mono">
                        {topic.accuracyPct}% ({topic.correct}/{topic.attempted})
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
