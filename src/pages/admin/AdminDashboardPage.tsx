import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

const ContentPipelineChart = lazy(() =>
  import('../../components/charts/ContentPipelineChart').then((m) => ({
    default: m.ContentPipelineChart,
  })),
);
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../contexts/AuthContext';
import {
  listAdminActivityLogs,
  listAdminOverviewCounts,
  listPhase4AdminContentStats,
} from '../../services/adminService';
import { fetchAdminDashboardData } from '../../services/dashboardService';
import { listAdminMockTests } from '../../services/mockTestService';
import {
  computeAdminQuestionBankAnalytics,
  listAdminBankQuestions,
  listQuestionImportJobs,
} from '../../services/questionBankService';
import { fetchStudentSyllabusTree, listExamSubjects } from '../../services/syllabusService';

export function AdminDashboardPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const [pipelineSearch, setPipelineSearch] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [archivedModuleNotice, setArchivedModuleNotice] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: fetchAdminDashboardData,
  });

  const liveCountsQuery = useQuery({
    queryKey: ['admin', 'overview_counts'],
    queryFn: listAdminOverviewCounts,
    enabled: isLiveSupabase,
  });

  const liveLogsQuery = useQuery({
    queryKey: ['admin', 'activity_logs'],
    queryFn: () => listAdminActivityLogs(6),
    enabled: isLiveSupabase,
  });

  const livePhase4Query = useQuery({
    queryKey: ['admin', 'phase4_content_stats'],
    queryFn: listPhase4AdminContentStats,
    enabled: isLiveSupabase,
  });

  const liveBankQuestionsQuery = useQuery({
    queryKey: ['admin', 'question_bank'],
    queryFn: () => listAdminBankQuestions(),
    enabled: isLiveSupabase,
  });

  const liveSyllabusQuery = useQuery({
    queryKey: ['admin', 'syllabus'],
    queryFn: () => fetchStudentSyllabusTree(),
    enabled: isLiveSupabase,
  });

  const liveSubjectsQuery = useQuery({
    queryKey: ['admin', 'exam_subjects'],
    queryFn: listExamSubjects,
    enabled: isLiveSupabase,
  });

  const liveImportJobsQuery = useQuery({
    queryKey: ['admin', 'question_import_jobs'],
    queryFn: listQuestionImportJobs,
    enabled: isLiveSupabase,
  });

  const liveMocksQuery = useQuery({
    queryKey: ['admin', 'mock_tests'],
    queryFn: listAdminMockTests,
    enabled: isLiveSupabase,
  });

  const liveQuestionBankStats =
    isLiveSupabase && liveBankQuestionsQuery.data && liveSyllabusQuery.data
      ? computeAdminQuestionBankAnalytics(
          liveBankQuestionsQuery.data,
          liveSyllabusQuery.data.papers,
          liveSubjectsQuery.data ?? [],
          liveSyllabusQuery.data.topics,
        )
      : null;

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

  const statsCards =
    isLiveSupabase && liveCountsQuery.data
      ? [
          {
            id: 'live-cycles',
            label: 'Exam Cycles & Info',
            value: `${liveCountsQuery.data.cycles} / ${liveCountsQuery.data.examInformation}`,
            changeLabel: `${liveCountsQuery.data.officialSources} official sources linked`,
            trend: 'up' as const,
            moduleRoute: '/admin/exam-info',
          },
          {
            id: 'live-subjects',
            label: 'Subjects & Papers',
            value: `${liveCountsQuery.data.subjects} / ${liveCountsQuery.data.papers}`,
            changeLabel: 'Live PostgreSQL syllabus records',
            trend: 'neutral' as const,
            moduleRoute: '/admin/syllabus',
          },
          {
            id: 'live-units',
            label: 'Units & Topics',
            value: `${liveCountsQuery.data.units} / ${liveCountsQuery.data.topics}`,
            changeLabel: 'Draft → Publish controlled',
            trend: 'up' as const,
            moduleRoute: '/admin/syllabus',
          },
          {
            id: 'live-verification',
            label: 'Official 2027 Tracker',
            value: 'Active',
            changeLabel: 'Manage official bulletins & sources',
            trend: 'attention' as const,
            moduleRoute: '/admin/exam-info',
          },
        ]
      : data.stats;

  const recentActivityItems =
    isLiveSupabase && liveLogsQuery.data
      ? liveLogsQuery.data.map((log) => ({
          id: log.id,
          actor: log.actor_role.replace('_', ' '),
          action: `${log.action} ${log.entity_type}:`,
          target: log.summary,
          timestamp: new Date(log.created_at).toLocaleString(),
          status: 'verified' as const,
        }))
      : data.recentActivity;

  const filteredPipeline = data.pipeline.filter((row) =>
    row.moduleName.toLowerCase().includes(pipelineSearch.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration Command Center"
        title="NETPrep Operations Overview"
        description={`Signed in as ${user?.fullName ?? 'Super Admin'} · Manage official NTA 2027 sources, syllabus hierarchy, content pipelines, and assessment banks.`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link to="/student">Open Student Prep View</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/admin/exam-info">
                <FileCheck2 className="h-4 w-4" />
                Verify 2027 Bulletin
              </Link>
            </Button>
          </>
        }
      />

      <DemoDataNotice
        label={
          isLiveSupabase
            ? 'Live Supabase Admin Mode — Overview statistics, content distribution, and audit logs reflect real PostgreSQL tables.'
            : 'Phase 1–4 Demo Admin Preview — Sign in with a configured Supabase Admin account to view live PostgreSQL metrics and persist CRUD edits.'
        }
      />

      {archivedModuleNotice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span>{archivedModuleNotice}</span>
          <button
            type="button"
            onClick={() => setArchivedModuleNotice(null)}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLiveSupabase && livePhase4Query.data && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Content Distribution by Paper (Live PostgreSQL)</CardTitle>
              <CardDescription>
                Materials: {livePhase4Query.data.publishedMaterials} published /{' '}
                {livePhase4Query.data.pendingMaterials} pending · Videos:{' '}
                {livePhase4Query.data.publishedVideos}/{livePhase4Query.data.totalVideos} · PYQs:{' '}
                {livePhase4Query.data.totalPyqs} ({livePhase4Query.data.pyqsAwaitingVerification}{' '}
                awaiting verification)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {livePhase4Query.data.byPaper.map((row) => (
                <div
                  key={row.paperId}
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800"
                >
                  <span className="font-semibold">{row.paperTitle}</span>
                  <div className="flex gap-3 font-mono text-slate-600 dark:text-slate-300">
                    <span>{row.materials} Mat</span>
                    <span>{row.videos} Vid</span>
                    <span>{row.pyqs} PYQs</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Recently Uploaded Content</CardTitle>
              <CardDescription>Latest materials, lectures &amp; PYQs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {livePhase4Query.data.recentContent.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 p-2.5 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <Badge variant="blue" className="mr-1.5">{item.kind}</Badge>
                    <span className="font-medium truncate">{item.title}</span>
                  </div>
                  <Badge variant={item.status === 'published' ? 'emerald' : 'neutral'}>
                    {item.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {isLiveSupabase && liveQuestionBankStats && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Question Bank Coverage (Live PostgreSQL)</CardTitle>
                  <CardDescription>
                    Total: {liveQuestionBankStats.total} · Published: {liveQuestionBankStats.published} · Draft:{' '}
                    {liveQuestionBankStats.draft} · Verified: {liveQuestionBankStats.verified} · Awaiting:{' '}
                    {liveQuestionBankStats.awaitingVerification}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/admin/question-bank">Manage Question Bank</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">By Difficulty</p>
                {liveQuestionBankStats.byDifficulty.map((d) => (
                  <div key={d.label} className="flex justify-between py-0.5 capitalize">
                    <span className="text-slate-600 dark:text-slate-300">{d.label}</span>
                    <span className="font-mono font-semibold">{d.count}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">
                  Syllabus Topic Coverage ({liveQuestionBankStats.topicsCoveredCount}/
                  {liveQuestionBankStats.totalTopicsCount} topics)
                </p>
                {liveQuestionBankStats.byFormat.slice(0, 4).map((f) => (
                  <div key={f.label} className="flex justify-between py-0.5 capitalize">
                    <span className="text-slate-600 dark:text-slate-300">{f.label}</span>
                    <span className="font-mono font-semibold">{f.count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Recent Bulk Import Jobs</CardTitle>
              <CardDescription>Validated CSV/JSON question imports</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(liveImportJobsQuery.data ?? []).slice(0, 4).map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800"
                >
                  <span className="truncate font-medium">
                    {job.format.toUpperCase()} · {job.imported_count}/{job.total_rows} imported
                  </span>
                  <Badge variant={job.invalid_rows > 0 ? 'amber' : 'emerald'}>
                    {job.invalid_rows} err / {job.duplicate_rows} dup
                  </Badge>
                </div>
              ))}
              {(liveImportJobsQuery.data ?? []).length === 0 && (
                <p className="text-slate-500">No bulk import batches executed yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {isLiveSupabase && liveMocksQuery.data && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>NTA Mock Examination Catalog (Live PostgreSQL)</CardTitle>
                <CardDescription>
                  Total: {liveMocksQuery.data.length} · Published:{' '}
                  {liveMocksQuery.data.filter((m) => m.mockTest.status === 'published').length} · Draft:{' '}
                  {liveMocksQuery.data.filter((m) => m.mockTest.status === 'draft').length} · Scheduled:{' '}
                  {liveMocksQuery.data.filter((m) => m.mockTest.schedule_mode === 'scheduled').length}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/admin/mocks">Open Mock Builder</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {liveMocksQuery.data.slice(0, 3).map(({ mockTest, sections, questionLinks }) => (
              <div
                key={mockTest.id}
                className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-900 dark:text-white">
                    {mockTest.title}
                  </span>
                  <Badge variant={mockTest.status === 'published' ? 'emerald' : 'neutral'}>
                    {mockTest.status}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  {sections.length} sections · {questionLinks.length} Qs · {mockTest.duration_minutes} min ·{' '}
                  {mockTest.total_marks} marks
                </p>
              </div>
            ))}
            {liveMocksQuery.data.length === 0 && (
              <p className="text-xs text-slate-500">
                No mock tests configured yet. Use Mock Builder to assemble Paper I / II mocks from the question bank.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Statistics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statsCards.map((stat) => (
          <Link key={stat.id} to={stat.moduleRoute} className="group block">
            <Card className="h-full overflow-hidden transition-all group-hover:-translate-y-0.5 group-hover:border-indigo-300 group-hover:shadow-md dark:group-hover:border-indigo-800">
              <div aria-hidden="true" className="h-1 w-full bg-indigo-600/85 dark:bg-indigo-500" />
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {stat.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                </CardDescription>
                <CardTitle className="font-mono text-2xl tabular-nums">{stat.value}</CardTitle>
              </CardHeader>
              <CardContent>
                <Badge
                  variant={
                    stat.trend === 'up'
                      ? 'emerald'
                      : stat.trend === 'attention'
                        ? 'amber'
                        : 'neutral'
                  }
                >
                  {stat.changeLabel}
                </Badge>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Content Pipeline Overview & Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Content Workflow Overview</CardTitle>
                <CardDescription>
                  Draft → Review → Published → Archived status across curriculum modules
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={pipelineSearch}
                  onChange={(e) => setPipelineSearch(e.target.value)}
                  placeholder="Filter modules..."
                  aria-label="Filter content modules"
                  className="h-9 pl-8 text-xs"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                    <th className="pb-2.5 font-semibold">Module</th>
                    <th className="pb-2.5 text-right font-semibold">Draft</th>
                    <th className="pb-2.5 text-right font-semibold">Review</th>
                    <th className="pb-2.5 text-right font-semibold">Published</th>
                    <th className="pb-2.5 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredPipeline.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-indigo-50/40 dark:hover:bg-slate-900/40">
                      <td className="py-3 font-medium text-slate-900 dark:text-slate-100">
                        {row.moduleName}
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-slate-500">
                        {row.draft}
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-amber-600 dark:text-amber-400">
                        {row.review}
                      </td>
                      <td className="py-3 text-right font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {row.published}
                      </td>
                      <td className="py-3 text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={row.route}>Manage</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {filteredPipeline.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                        No content modules match &ldquo;{pipelineSearch}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Publication Distribution</CardTitle>
            <CardDescription>Visual balance of published vs. pending review items</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense
              fallback={
                <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
              }
            >
              <ContentPipelineChart data={data.pipelineChart} />
            </Suspense>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions + Recent Activity + Verification Guardrail */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Quick Actions
            </CardTitle>
            <CardDescription>Jump directly to high-priority administrative workflows</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.quickActions.map((action) => (
              <Link
                key={action.id}
                to={action.route}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {action.label}
                  </p>
                  <p className="text-xs text-slate-500">{action.description}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            ))}

            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full text-rose-600 hover:text-rose-700 dark:text-rose-400"
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Test Destructive Confirmation Guard
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Recent Activity
                </CardTitle>
                <CardDescription>Latest content, verification, and configuration updates</CardDescription>
              </div>
              <Badge variant="neutral">Audit Trail Preview</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivityItems.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">
                No audit entries recorded yet. Create or update a record in Exam Info or Syllabus to
                generate an entry.
              </p>
            ) : (
              recentActivityItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200/80 p-3 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div className="space-y-0.5 text-sm">
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.actor}
                    </span>{' '}
                    {item.action}{' '}
                    <span className="font-medium text-indigo-700 dark:text-indigo-300">
                      {item.target}
                    </span>
                  </p>
                  <p className="text-xs text-slate-400">{item.timestamp}</p>
                </div>
                <Badge
                  variant={
                    item.status === 'published' || item.status === 'verified'
                      ? 'emerald'
                      : item.status === 'pending_review'
                        ? 'amber'
                        : 'blue'
                  }
                >
                  {item.status.replace('_', ' ')}
                </Badge>
              </div>
            ))
            )}

            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200/80 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="font-semibold">Official 2027 Verification Status</span>
                  <VerificationBadge status="pending_official_2027_bulletin" />
                </div>
                <p>
                  Do not publish 2027 dates, cut-offs, or JRF age relaxations without attaching an
                  official NTA document URL and verification date.
                </p>
              </div>
              <CheckCircle2 className="hidden h-4 w-4 shrink-0 text-amber-600 sm:block" />
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Destructive Action Guard"
        description="Every destructive Admin operation (delete or archive) requires explicit confirmation before execution. In Phase 1 demo mode, confirming records a non-destructive UI simulation notice."
        confirmLabel="Simulate Archive Action"
        onConfirm={() =>
          setArchivedModuleNotice(
            'Destructive action confirmation verified cleanly (Phase 1 non-destructive simulation).',
          )
        }
      />
    </div>
  );
}
