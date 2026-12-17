import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Lightbulb,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { SectionReveal } from '../common/SectionReveal';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

const LEARNING_STAGES = [
  {
    step: '01',
    label: 'Learn',
    icon: BookOpen,
    detail: 'Structured Paper 1 & Paper 2 unit guides and curated YouTube lessons.',
    output: 'Concept exposure logged per unit & video lecture progress saved.',
    route: '/student/resources',
    routeLabel: 'Explore Materials Hub',
  },
  {
    step: '02',
    label: 'Understand',
    icon: Lightbulb,
    detail: 'Concept clarity checklists mapped to official hierarchical syllabus trees.',
    output: 'Topics move cleanly from Not Started to In Progress & Completed.',
    route: '/student/syllabus',
    routeLabel: 'Inspect Syllabus Tree',
  },
  {
    step: '03',
    label: 'Practice',
    icon: Target,
    detail: 'Year-tagged PYQs and 7 authentic UGC NET MCQ question formats.',
    output: 'Autosaved practice sessions evaluate every response on submission.',
    route: '/student/mcq',
    routeLabel: 'Open MCQ Engine',
  },
  {
    step: '04',
    label: 'Test',
    icon: ClipboardCheck,
    detail: 'Configurable NTA-style mock examinations with live countdown & palette.',
    output: 'Timed simulation with paper switching, mark-for-review & scorecards.',
    route: '/student/mocks',
    routeLabel: 'View Mock Center',
  },
  {
    step: '05',
    label: 'Analyze',
    icon: BarChart3,
    detail: 'Separate syllabus coverage vs. mock & PYQ accuracy diagnostics.',
    output: 'Pinpoints weak topics without blending coverage with test performance.',
    route: '/student/analytics',
    routeLabel: 'Inspect Analytics',
  },
  {
    step: '06',
    label: 'Revise',
    icon: RotateCcw,
    detail: 'Spaced repetition queues for weak, bookmarked, and missed concepts.',
    output: 'Post-revision accuracy deltas verify genuine retention.',
    route: '/student/revision',
    routeLabel: 'Open Revision Queue',
  },
  {
    step: '07',
    label: 'Improve',
    icon: TrendingUp,
    detail: 'Measurable consistency and mock-to-mock growth toward your 2027 attempt.',
    output: 'Daily planner adjusts next targets around real accuracy gaps.',
    route: '/student/planner',
    routeLabel: 'Open Study Planner',
  },
];

export function PreparationPathway() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = LEARNING_STAGES[selectedIdx];

  return (
    <section
      id="methodology"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
    >
      <SectionReveal>
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              The NETPrep Methodology
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Closed-Loop 7-Stage Learning Pathway
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Select any stage along the pathway to see how NETPrep converts daily study actions
              into verified examination readiness.
            </p>
          </div>
          <Badge variant="indigo" className="w-fit font-mono">
            LEARN → IMPROVE
          </Badge>
        </div>

        {/* Desktop Interactive Connected Pathway */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute left-8 right-8 top-9 hidden h-0.5 bg-slate-200 xl:block dark:bg-slate-800"
          >
            <motion.div
              className="h-full bg-gradient-to-r from-indigo-600 via-violet-500 to-cyan-500"
              animate={{ width: `${((selectedIdx + 1) / LEARNING_STAGES.length) * 100}%` }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {LEARNING_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = idx === selectedIdx;
              const isPassed = idx <= selectedIdx;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-pressed={isSelected}
                  className={cn(
                    'group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200',
                    isSelected
                      ? 'border-indigo-400 bg-white shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-300/60 dark:border-indigo-600 dark:bg-[#111827] dark:ring-indigo-700/50'
                      : 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-md dark:border-slate-800 dark:bg-[#0D1320] dark:hover:border-indigo-800/80 dark:hover:bg-indigo-950/20',
                  )}
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'relative z-10 flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : isPassed
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">
                        {stage.step}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {stage.label}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {stage.detail}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stage Output Spotlight */}
        <div className="mt-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111827]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">Stage {current.step}</Badge>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {current.label} — System Output
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{current.output}</p>
              </div>
              <Button variant="outline" size="sm" asChild className="min-h-[40px] shrink-0">
                <Link to={current.route}>
                  {current.routeLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </motion.div>
          </AnimatePresence>
        </div>
      </SectionReveal>
    </section>
  );
}
