import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { MockAnalyticsPanel } from '../../components/mocks/MockAnalyticsPanel';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import { listExamPatterns } from '../../services/examService';
import {
  listStudentMockAnswersWithMeta,
  listStudentMockAttempts,
  startMockAttemptRpc,
} from '../../services/mockAttemptService';
import { listStudentPublishedMocks, type StudentPublishedMockItem } from '../../services/mockTestService';
import type { VerificationStatus } from '../../types/domain';

export function StudentMocksHubPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [modeFilter, setModeFilter] = useState('all');
  const [selectedMock, setSelectedMock] = useState<StudentPublishedMockItem | null>(null);
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mountNowMs, setMountNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isLiveSupabase) return;
    const id = window.setInterval(() => setMountNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [isLiveSupabase]);

  const mocksQuery = useQuery({
    queryKey: ['student', 'mock_tests', user?.paper2SubjectId ?? 'all'],
    queryFn: () => listStudentPublishedMocks(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });

  const patternsQuery = useQuery({
    queryKey: ['student', 'exam_patterns'],
    queryFn: listExamPatterns,
    enabled: isLiveSupabase,
  });

  const attemptsQuery = useQuery({
    queryKey: ['student', 'test_attempts', user?.id],
    queryFn: () => listStudentMockAttempts(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const answersMetaQuery = useQuery({
    queryKey: ['student', 'test_answers_meta', user?.id],
    queryFn: () => listStudentMockAnswersWithMeta(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const startMutation = useMutation({
    mutationFn: (mockTestId: string) => startMockAttemptRpc(mockTestId),
    onSuccess: async (res) => {
      setSelectedMock(null);
      setDeclarationAccepted(false);
      await queryClient.invalidateQueries({ queryKey: ['student', 'test_attempts', user?.id] });
      navigate(`/student/mocks/${res.attempt.id}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start mock examination.');
    },
  });

  const activeAttempts = (attemptsQuery.data ?? []).filter((a) => a.status === 'in_progress');
  const patternMap = new Map((patternsQuery.data ?? []).map((p) => [p.id, p]));

  const filteredMocks = (mocksQuery.data ?? []).filter(
    (item) => modeFilter === 'all' || item.mockTest.test_mode === modeFilter,
  );

  if (!isLiveSupabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 6 · Examination Simulator"
          title="Mock Examination Center"
          description="Timed Paper I, configurable Paper II, Combined, Sectional, Topic, and Scheduled Mock Examinations with server-authoritative grading."
        />
        <DemoDataNotice
          label="Demo Mode Active — Mock examinations enforce strict server timestamps, PostgreSQL answer-key isolation, and immutable attempt scoring. Connect Supabase and sign in as a student to launch official mocks."
        />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: 'Combined Paper I + II CBT',
              desc: 'Seamless Paper I & Paper II section navigation, 5-state NTA palette, and pre-submit summary.',
            },
            {
              title: 'Scheduled Cutoff Windows',
              desc: 'Server-enforced available_from / available_until cutoffs with automatic timeout submission.',
            },
            {
              title: 'Dedicated Mock Analytics',
              desc: 'Mock-to-mock score comparison, time-per-question analysis, and Paper I vs II diagnostics.',
            },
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
        eyebrow="Phase 6 · Examination Simulator"
        title="Mock Examination Center"
        description="Simulate timed UGC NET / JRF papers under configurable official exam patterns. Mock analytics stay strictly separate from Practice & PYQ logs."
      />

      {errorMsg && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {activeAttempts.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-amber-900 dark:text-amber-200">
              <Clock className="h-4 w-4" />
              In-Progress Mock Examination(s)
            </CardTitle>
            <CardDescription className="text-xs text-amber-800 dark:text-amber-300">
              Your timer continues running on the server. Resume immediately before expiry.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {activeAttempts.map((a) => (
              <div
                key={a.attemptId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-xs ring-1 ring-amber-200 dark:bg-slate-900 dark:ring-amber-900"
              >
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{a.mockTitle}</span>
                  <span className="ml-2 text-slate-500">Attempt #{a.attemptNumber}</span>
                </div>
                <Button asChild size="sm">
                  <Link to={`/student/mocks/${a.attemptId}`}>
                    Resume Examination
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="catalog" className="space-y-5">
        <TabsList>
          <TabsTrigger value="catalog">Available Mock Tests ({filteredMocks.length})</TabsTrigger>
          <TabsTrigger value="analytics">Mock History &amp; Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              aria-label="Filter mock test mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Mock Modes</option>
              <option value="full_length">Combined Paper I + II</option>
              <option value="paper_1">Paper I</option>
              <option value="paper_2">Paper II (Selected Subject)</option>
              <option value="unit_test">Sectional / Unit Mock</option>
              <option value="topic_test">Topic-Based Mock</option>
              <option value="pyq_mock">PYQ Mock</option>
              <option value="custom">Custom Curated Mock</option>
            </select>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Server-authoritative clock &amp; answer isolation
            </div>
          </div>

          {mocksQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
              ))}
            </div>
          ) : filteredMocks.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No published mock examinations match your Paper 2 configuration yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredMocks.map((item) => {
                const m = item.mockTest;
                const linkedPattern = m.exam_pattern_id ? patternMap.get(m.exam_pattern_id) : undefined;
                const isScheduled = m.schedule_mode === 'scheduled';
                const beforeOpen =
                  isScheduled && m.available_from
                    ? mountNowMs < new Date(m.available_from).getTime()
                    : false;
                const afterClose =
                  isScheduled && m.available_until
                    ? mountNowMs >= new Date(m.available_until).getTime()
                    : false;

                return (
                  <Card key={m.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="indigo">{m.test_mode.replace('_', ' ')}</Badge>
                        <Badge variant={isScheduled ? 'amber' : 'blue'}>
                          {isScheduled ? 'Scheduled' : 'Practice Mock'}
                        </Badge>
                        {linkedPattern && (
                          <VerificationBadge
                            status={linkedPattern.verification_status as VerificationStatus}
                          />
                        )}
                      </div>
                      <CardTitle className="mt-1 text-base">{m.title}</CardTitle>
                      {m.description && <CardDescription>{m.description}</CardDescription>}
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 font-mono dark:bg-slate-900/60">
                        <div>
                          <span className="block text-[10px] text-slate-400">Questions</span>
                          <span className="font-semibold">{item.questionCount}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">Duration</span>
                          <span className="font-semibold">{m.duration_minutes} mins</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">Max Marks</span>
                          <span className="font-semibold">{m.total_marks}</span>
                        </div>
                      </div>

                      {isScheduled && (
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
                          <span>
                            Window: {m.available_from ? new Date(m.available_from).toLocaleString() : '—'} to{' '}
                            {m.available_until ? new Date(m.available_until).toLocaleString() : '—'}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-500">
                          {item.sections.length > 0 ? `${item.sections.length} section(s)` : 'Single paper'} ·{' '}
                          {m.negative_marking_enabled ? `Negative -${m.negative_mark}` : 'No negative marking'}
                        </span>
                        <Button
                          size="sm"
                          disabled={beforeOpen || afterClose}
                          onClick={() => {
                            setDeclarationAccepted(false);
                            setSelectedMock(item);
                          }}
                        >
                          <Play className="mr-1.5 h-3.5 w-3.5" />
                          {beforeOpen ? 'Not Open Yet' : afterClose ? 'Window Closed' : 'View Instructions'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="analytics">
          <MockAnalyticsPanel
            attempts={attemptsQuery.data ?? []}
            answers={answersMetaQuery.data ?? []}
          />
        </TabsContent>
      </Tabs>

      {/* PRE-EXAMINATION INSTRUCTIONS MODAL */}
      <Dialog open={Boolean(selectedMock)} onOpenChange={(o) => !o && setSelectedMock(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-indigo-600" />
              General Examination Instructions
            </DialogTitle>
            <DialogDescription>{selectedMock?.mockTest.title}</DialogDescription>
          </DialogHeader>

          {selectedMock && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-3 font-mono dark:border-slate-800">
                <div>Duration: {selectedMock.mockTest.duration_minutes} mins</div>
                <div>Questions: {selectedMock.questionCount}</div>
                <div>Total Marks: {selectedMock.mockTest.total_marks}</div>
              </div>

              <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <p className="font-semibold">Examination Rules &amp; Navigation</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    Marking: +{selectedMock.mockTest.positive_mark} for correct answers;{' '}
                    {selectedMock.mockTest.negative_marking_enabled
                      ? `-${selectedMock.mockTest.negative_mark} penalty for incorrect answers`
                      : 'zero negative marking configured'}
                    .
                  </li>
                  <li>
                    Section Switching:{' '}
                    {selectedMock.mockTest.allow_section_switching
                      ? 'Free navigation across all sections is enabled.'
                      : 'Sequential section progression is enforced (cannot revisit prior sections).'}
                  </li>
                  {selectedMock.mockTest.schedule_mode === 'scheduled' && (
                    <li className="text-amber-700 dark:text-amber-300">
                      Scheduled Cutoff: Your session expires at{' '}
                      <strong>LEAST(start + duration, closing window)</strong> on the server.
                    </li>
                  )}
                  <li>
                    Answer Key Release: Policy is{' '}
                    <strong>{selectedMock.mockTest.answer_release_policy.replace('_', ' ')}</strong>.
                  </li>
                </ul>
                {selectedMock.mockTest.instructions && (
                  <p className="mt-2 whitespace-pre-line border-t border-slate-200 pt-2 dark:border-slate-700">
                    {selectedMock.mockTest.instructions}
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <span>
                  I have read the examination pattern, marking rules, and timing policy, and I am ready to begin.
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setSelectedMock(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={!declarationAccepted || startMutation.isPending}
                  onClick={() => startMutation.mutate(selectedMock.mockTest.id)}
                >
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  {startMutation.isPending ? 'Starting Exam...' : 'Start Examination Now'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
