import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  RotateCcw,
  Target,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { SectionReveal } from '../common/SectionReveal';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { TiltCard } from '../ui/TiltCard';

const PRACTICE_PIPELINE = [
  {
    id: 'bank',
    title: 'Question Bank',
    badge: '7 Formats',
    detail: 'Single/Multiple Correct, Assertion-Reason, Match, Statements, Sequence, Numerical.',
  },
  {
    id: 'session',
    title: 'Practice Session',
    badge: 'Autosaved',
    detail: 'Draft persistence across refreshes with offline queue recovery before submission.',
  },
  {
    id: 'analysis',
    title: 'Performance Analysis',
    badge: 'Server Graded',
    detail: 'Positive/negative/partial credit evaluated server-side via hardened RPCs.',
  },
  {
    id: 'weak',
    title: 'Weak Topics',
    badge: 'Diagnostics',
    detail: 'Topic-level accuracy thresholds surface weak areas separately from syllabus status.',
  },
  {
    id: 'revision',
    title: 'Spaced Revision',
    badge: 'Retention',
    detail: 'Revisit missed questions and verify measurable accuracy gains over time.',
  },
];

const MOCK_PALETTE_PREVIEW = [
  { num: 1, state: 'answered' },
  { num: 2, state: 'answered' },
  { num: 3, state: 'marked_answered' },
  { num: 4, state: 'not_answered' },
  { num: 5, state: 'answered' },
  { num: 6, state: 'marked' },
  { num: 7, state: 'answered' },
  { num: 8, state: 'not_visited' },
  { num: 9, state: 'not_visited' },
  { num: 10, state: 'not_visited' },
] as const;

export function EcosystemShowcases() {
  const [activeFlowIdx, setActiveFlowIdx] = useState(0);
  const [mockSection, setMockSection] = useState<'paper_1' | 'paper_2'>('paper_1');

  return (
    <div className="space-y-16 py-14 sm:space-y-20 sm:py-20">
      {/* Dual-Paper Architecture Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionReveal>
          <div className="mb-8 max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Dual-Paper Precision
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Paper 1 + Configurable Paper 2 Architecture
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Coordinate general Teaching &amp; Research Aptitude alongside your chosen Paper 2
              subject with independent completion and readiness tracking.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:hover:border-blue-800/80">
              <div aria-hidden="true" className="h-1 w-full bg-blue-500" />
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="blue">Paper 1 · General Aptitude</Badge>
                  <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
                <CardTitle className="mt-2 text-lg">Teaching, Research &amp; DI Core</CardTitle>
                <CardDescription>
                  All 10 official Paper 1 units tracked at Topic and Subtopic granularity.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Independent unit mastery &amp; Paper 1 PYQ drills</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Dedicated Paper 1 sectional mocks &amp; comprehension support</span>
                </div>
              </CardContent>
            </Card>

            <Card className="overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-800/80">
              <div aria-hidden="true" className="h-1 w-full bg-indigo-600 dark:bg-indigo-500" />
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">Paper 2 · Subject Configurable</Badge>
                  <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                <CardTitle className="mt-2 text-lg">Profile-Selected Subject Specialization</CardTitle>
                <CardDescription>
                  Select and customize your Paper 2 discipline cleanly without hardcoded subject lock-in.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Combined Paper 1 + Paper 2 planner &amp; weighted completion ratios</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Multi-subject curriculum management from Admin Console</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </SectionReveal>
      </section>

      {/* Intelligent Practice Ecosystem Connected Diagram */}
      <section className="border-y border-slate-200/80 bg-white py-14 sm:py-16 dark:border-slate-800 dark:bg-[#0B101B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionReveal>
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  Intelligent Practice Loop
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                  From Question Bank to Targeted Revision
                </h2>
              </div>
              <Badge variant="cyan" className="w-fit font-mono">
                5-Stage Connected Flow
              </Badge>
            </div>

            <div className="grid gap-3 md:grid-cols-5">
              {PRACTICE_PIPELINE.map((node, idx) => {
                const isActive = idx === activeFlowIdx;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setActiveFlowIdx(idx)}
                    aria-pressed={isActive}
                    className={cn(
                      'flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-150',
                      isActive
                        ? 'border-cyan-500 bg-cyan-50/70 shadow-sm dark:border-cyan-500/70 dark:bg-cyan-950/30'
                        : 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-cyan-300 hover:bg-cyan-50/35 hover:shadow-sm dark:border-slate-800 dark:bg-[#111827] dark:hover:border-cyan-700/70',
                    )}
                  >
                    <div>
                      <Badge variant={isActive ? 'cyan' : 'neutral'} className="mb-2 text-[10px]">
                        {node.badge}
                      </Badge>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {idx + 1}. {node.title}
                      </p>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {node.detail}
                    </p>
                  </button>
                );
              })}
            </div>
          </SectionReveal>
        </div>
      </section>

      {/* Mock Examination Simulator Visual Preview + Analytics Pillars */}
      <section id="mock-preview" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionReveal>
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <Badge variant="indigo">NTA-Style Exam Simulator</Badge>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Exam-Hall Discipline Before Exam Day
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Practice under server-authoritative timers with 5-state question palettes, Paper 1
                and Paper 2 section navigation, answer recovery, and separate analytics dashboards.
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  { icon: Target, label: 'Accuracy Splits' },
                  { icon: ClipboardCheck, label: 'Attempt History' },
                  { icon: BarChart3, label: 'Weak-Topic Radar' },
                  { icon: RotateCcw, label: 'Revision Gains' },
                ].map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <div
                      key={metric.label}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 font-medium text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200 dark:hover:border-indigo-800"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <span>{metric.label}</span>
                    </div>
                  );
                })}
              </div>
              <Button variant="outline" asChild className="min-h-[44px]">
                <Link to="/student/mocks">
                  Open Mock Examination Center
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="lg:col-span-7">
              <TiltCard maxTilt={3}>
                <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xl dark:border-slate-700/80 dark:bg-[#0D1320]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900 px-5 py-3.5 text-white dark:border-slate-800 dark:bg-slate-950">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2 w-2 rounded-full bg-cyan-400" aria-hidden="true" />
                      <span className="font-mono text-xs font-semibold tracking-wide text-cyan-300">
                        Illustrative Mock Interface Preview
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/60 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
                      <Clock className="h-3.5 w-3.5" />
                      02:54:18
                    </div>
                  </div>
                  <CardContent className="grid gap-6 p-5 sm:grid-cols-12 sm:p-6">
                    <div className="space-y-4 sm:col-span-7">
                      <div className="flex flex-wrap gap-2">
                        {(['paper_1', 'paper_2'] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setMockSection(sec)}
                            className={cn(
                              'min-h-[40px] cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-all',
                              mockSection === sec
                                ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400/50'
                                : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/75 hover:text-indigo-700 dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-slate-300 dark:hover:bg-slate-800',
                            )}
                          >
                            {sec === 'paper_1' ? 'Section A · Paper 1' : 'Section B · Paper 2'}
                          </button>
                        ))}
                      </div>
                      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-700/70 dark:bg-[#111827] dark:text-slate-300">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            {mockSection === 'paper_1'
                              ? 'Q03 · Paper 1 · Teaching Aptitude'
                              : 'Q03 · Paper 2 · Configurable Subject'}
                          </p>
                          <span className="rounded bg-slate-200/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            +2 / 0 Marks
                          </span>
                        </div>
                        <p className="text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-100">
                          {mockSection === 'paper_1'
                            ? 'Assertion & Reason preview: Practice multi-statement reasoning items under authentic NTA paper navigation.'
                            : 'Subject specialization preview: Switch freely between Paper 1 aptitude and your configured Paper 2 section.'}
                        </p>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          {['Option (A)', 'Option (B)', 'Option (C)', 'Option (D)'].map(
                            (opt, idx) => (
                              <div
                                key={opt}
                                className={cn(
                                  'rounded-lg border px-2.5 py-1.5 font-mono text-[11px]',
                                  idx === 1
                                    ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:border-indigo-500/70 dark:bg-indigo-950/60 dark:text-indigo-200'
                                    : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400',
                                )}
                              >
                                {opt}
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:col-span-5 dark:border-slate-800 dark:bg-slate-900/60">
                      <div className="space-y-3">
                        <p className="text-xs font-semibold tracking-wide text-slate-800 dark:text-slate-200">
                          5-State Question Palette
                        </p>
                        <div className="grid grid-cols-5 gap-2">
                          {MOCK_PALETTE_PREVIEW.map((q) => (
                            <span
                              key={q.num}
                              className={cn(
                                'flex h-9 items-center justify-center rounded-lg font-mono text-xs font-semibold',
                                q.state === 'answered' && 'bg-emerald-600 text-white',
                                q.state === 'not_answered' && 'bg-rose-500 text-white',
                                q.state === 'marked' && 'bg-violet-600 text-white',
                                q.state === 'marked_answered' &&
                                  'bg-indigo-600 text-white ring-2 ring-emerald-400',
                                q.state === 'not_visited' &&
                                  'border border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                              )}
                            >
                              {q.num}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-2 border-t border-slate-200/80 pt-3 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />
                          Answered
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" />
                          Not Answered
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-violet-600" />
                          Marked Review
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-600" />
                          Not Visited
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TiltCard>
            </div>
          </div>
        </SectionReveal>
      </section>
    </div>
  );
}
