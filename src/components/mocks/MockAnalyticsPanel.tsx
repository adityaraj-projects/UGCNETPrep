import { ArrowRight, Clock, LineChart as LineChartIcon, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeMockAnalytics,
  MIN_MOCK_ATTEMPTS_FOR_WEAK_TOPIC,
  type MockAnswerMetricRow,
  type MockAttemptSummaryRow,
} from '../../lib/mockAnalytics';
import { formatPercent } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Progress } from '../ui/progress';

interface MockAnalyticsPanelProps {
  attempts: MockAttemptSummaryRow[];
  answers: MockAnswerMetricRow[];
}

export function MockAnalyticsPanel({ attempts, answers }: MockAnalyticsPanelProps) {
  const analytics = computeMockAnalytics({ attempts, answers });
  const finalizedAttempts = attempts.filter(
    (a) => a.status === 'submitted' || a.status === 'auto_submitted',
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Submitted Mock Attempts</CardDescription>
            <CardTitle className="font-mono text-2xl">{analytics.completedAttemptsCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Strictly separated from Practice &amp; PYQ metrics
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Score / Best Score</CardDescription>
            <CardTitle className="font-mono text-2xl text-indigo-600 dark:text-indigo-400">
              {analytics.averagePercentagePct !== null && analytics.bestPercentagePct !== null
                ? `${formatPercent(analytics.averagePercentagePct)} / ${formatPercent(analytics.bestPercentagePct)}`
                : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Mean accuracy: {formatPercent(analytics.averageAccuracyPct)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Mock-to-Mock Score Delta</CardDescription>
            <CardTitle className="flex items-center gap-1.5 font-mono text-2xl">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              {analytics.scoreDeltaPct !== null
                ? `${analytics.scoreDeltaPct >= 0 ? '+' : ''}${analytics.scoreDeltaPct}%`
                : 'Need 2+ mocks'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Latest two available percentages
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Time Management (Avg / Q)</CardDescription>
            <CardTitle className="flex items-center gap-1.5 font-mono text-2xl">
              <Clock className="h-4 w-4 text-slate-500" />
              {analytics.averageTimePerQuestionSec}s
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Correct: {analytics.avgCorrectResponseTimeSec}s · Incorrect:{' '}
            {analytics.avgIncorrectResponseTimeSec}s
          </CardContent>
        </Card>
      </div>

      {/* Score Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <LineChartIcon className="h-4 w-4 text-indigo-600" />
            Mock Score &amp; Accuracy Trajectory
          </CardTitle>
          <CardDescription>Derived solely from finalized mock examinations.</CardDescription>
        </CardHeader>
        <CardContent>
          {analytics.scoreTrend.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Complete at least one mock examination to inspect mock score progression.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.scoreTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="percentagePct" name="Score %" stroke="#4f46e5" strokeWidth={2.25} />
                  <Line type="monotone" dataKey="accuracyPct" name="Accuracy %" stroke="#10b981" strokeWidth={2.25} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Paper Performance & Weak Mock Topics */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Paper I vs Paper II Performance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.paperPerformance.length === 0 ? (
              <p className="text-xs text-slate-500">No finalized mock answers recorded yet.</p>
            ) : (
              analytics.paperPerformance.map((p) => (
                <div key={p.paperLabel} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium">{p.paperLabel}</span>
                    <span className="font-mono text-slate-500">
                      {p.correct}/{p.attempted} ({p.accuracyPct}%)
                    </span>
                  </div>
                  <Progress value={p.accuracyPct} className="h-1.5" />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Weak Topics in Mock Exams</CardTitle>
            <CardDescription className="text-xs">
              Requires &ge; {MIN_MOCK_ATTEMPTS_FOR_WEAK_TOPIC} attempted questions &amp; &lt; 60% accuracy.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {analytics.weakMockTopics.length === 0 ? (
              <p className="text-slate-500">
                No weak mock topics flagged yet ({analytics.topicBreakdown.length} topic(s) evaluated).
              </p>
            ) : (
              analytics.weakMockTopics.map((wt) => (
                <div
                  key={wt.key}
                  className="flex items-center justify-between rounded-lg border border-rose-200/80 bg-rose-50/40 p-2.5 dark:border-rose-900/50 dark:bg-rose-950/20"
                >
                  <span className="font-medium">{wt.label}</span>
                  <Badge variant="rose">
                    {wt.correct}/{wt.attempted} ({wt.accuracyPct}%)
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Attempt History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mock Examination History</CardTitle>
        </CardHeader>
        <CardContent>
          {finalizedAttempts.length === 0 ? (
            <p className="text-sm text-slate-500">No submitted mock attempts yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {finalizedAttempts.map((a) => (
                <div
                  key={a.attemptId}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{a.mockTitle}</span>
                      <Badge variant={a.status === 'auto_submitted' ? 'amber' : 'emerald'}>
                        {a.status.replace('_', ' ')}
                      </Badge>
                      <Badge variant="neutral">Attempt #{a.attemptNumber}</Badge>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">
                      Score {a.totalScore}/{a.maxMarks} (
                      {a.percentagePct !== null ? `${a.percentagePct}%` : '—'}) · Accuracy{' '}
                      {a.accuracyPct}% · {Math.round(a.timeSpentSeconds / 60)} mins spent
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/student/mocks/${a.attemptId}`}>
                      View Scorecard
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
