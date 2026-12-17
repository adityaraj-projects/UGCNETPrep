import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { AnimatedProgressRing } from '../common/AnimatedProgressRing';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { TiltCard } from '../ui/TiltCard';

const CORE_QUESTIONS = [
  {
    question: 'What should I study today?',
    module: 'Study Planner',
    insight: 'Prioritizes pending Paper 1 & Paper 2 targets from your due revision schedule.',
  },
  {
    question: 'How much of Paper 1 & Paper 2 is completed?',
    module: 'Syllabus Engine',
    insight: 'Computes transparent topic completion across both papers without manual guesswork.',
  },
  {
    question: 'Which topics am I weak in?',
    module: 'Weak-Topic Radar',
    insight: 'Flags low-accuracy units separately across PYQs, MCQ practice, and mock tests.',
  },
  {
    question: 'Which concepts require spaced revision?',
    module: 'Revision Queue',
    insight: 'Surfaces overdue concepts and tracks accuracy improvement after every review.',
  },
  {
    question: 'How many PYQs have I solved accurately?',
    module: 'PYQ Repository',
    insight: 'Logs year-tagged Official PYQs alongside all 7 UGC NET MCQ question formats.',
  },
  {
    question: 'How am I progressing toward 2027 readiness?',
    module: 'Mock Readiness',
    insight: 'Separates syllabus coverage from timed examination readiness for honest tracking.',
  },
];

const WEEKLY_ACTIVITY_BARS = [42, 68, 54, 82, 76, 90, 64];

interface HeroCommandCenterProps {
  onLaunchDemo: (role: 'student' | 'super_admin') => void;
}

export function HeroCommandCenter({ onLaunchDemo }: HeroCommandCenterProps) {
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const activeQuestion = CORE_QUESTIONS[activeQuestionIdx];

  return (
    <section className="bg-hero-grid relative overflow-hidden border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#090D16]">
      {/* Subtle geometric 3D orbital rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 hidden h-96 w-96 rounded-full border border-indigo-200/40 lg:block dark:border-indigo-800/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 hidden h-72 w-72 rounded-full border border-cyan-200/40 lg:block dark:border-cyan-800/25"
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
        {/* Left Hero Column */}
        <div className="space-y-6 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo" className="inline-flex items-center gap-1.5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              NETPrep Academic Command Center · 2027
            </Badge>
            <Badge variant="cyan" className="hidden sm:inline-flex">
              Phases 1–6 Live
            </Badge>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.9rem] lg:leading-[1.1] dark:text-white">
            Prepare Smarter. Practice Deeper.{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-cyan-400">
              Achieve Your UGC NET &amp; JRF Goals.
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            One disciplined workspace for your entire UGC NET &amp; JRF journey — unifying
            hierarchical syllabus tracking, verified NTA policy records, year-tagged PYQs,
            configurable mock tests, personalized study planning, and spaced revision.
          </p>

          {/* Primary Action Hierarchy */}
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <Button
                size="lg"
                className="min-h-[46px] w-full shadow-md shadow-indigo-500/20 sm:w-auto"
                onClick={() => onLaunchDemo('student')}
              >
                Explore Student Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="min-h-[46px] w-full bg-white/90 sm:w-auto dark:bg-slate-900/80"
              >
                <Link to="/features">Preview Features</Link>
              </Button>
              <Button
                size="lg"
                variant="subtle"
                asChild
                className="min-h-[46px] w-full border border-indigo-200/80 sm:w-auto dark:border-indigo-800/70"
              >
                <Link to="/exam-info">
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                  2027 Exam Info Preview
                </Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Inspecting curriculum governance?</span>
              <button
                type="button"
                onClick={() => onLaunchDemo('super_admin')}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-indigo-600 transition-colors hover:bg-indigo-50/90 hover:text-indigo-700 hover:underline dark:text-indigo-400 dark:hover:bg-indigo-950/60"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Preview Admin Console →
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-slate-200/80 pt-5 text-xs font-medium text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Configurable Paper 2 Subject
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Zero Fabricated NTA Dates
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Transparent Progress Formulas
            </span>
          </div>
        </div>

        {/* Right Hero Column: 3D Interactive Academic Command Center */}
        <div className="relative lg:col-span-6">
          {/* Subtle floating status pill above command center */}
          <div className="animate-float-slow pointer-events-none absolute -top-4 right-4 z-20 hidden items-center gap-2 rounded-full border border-emerald-200/90 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-lg backdrop-blur-xs sm:inline-flex dark:border-emerald-800/70 dark:bg-slate-900/95 dark:text-slate-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            NTA Source Guard Active · Illustrative Preview
          </div>

          <TiltCard maxTilt={4}>
            <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 p-4 shadow-2xl shadow-indigo-950/10 backdrop-blur-xs sm:p-6 dark:border-slate-800 dark:bg-[#0D1320]/95 dark:shadow-black/40">
              {/* Top Command Center Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                    <Layers className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Academic Command Center
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Illustrative workspace telemetry
                    </p>
                  </div>
                </div>
                <Badge variant="cyan" className="font-mono text-[10px]">
                  Preview Telemetry
                </Badge>
              </div>

              {/* Metrics Snapshot Grid (3D Ring + Dual Paper + Weekly Focus) */}
              <div className="mt-4 grid gap-3 sm:grid-cols-12">
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 sm:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
                  <AnimatedProgressRing
                    value={64}
                    size={84}
                    strokeWidth={8}
                    accent="indigo"
                    label="Illustrative Readiness"
                    sublabel="Index"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <div className="flex justify-between text-[11px] font-medium">
                        <span className="text-slate-600 dark:text-slate-300">Paper 1</span>
                        <span className="font-mono text-indigo-600 dark:text-indigo-400">72%</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full w-[72%] rounded-full bg-indigo-600 dark:bg-indigo-500" />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-medium">
                        <span className="text-slate-600 dark:text-slate-300">Paper 2 (Config)</span>
                        <span className="font-mono text-cyan-600 dark:text-cyan-400">58%</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full w-[58%] rounded-full bg-cyan-500" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 sm:col-span-6 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Weekly Study Rhythm
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                      <CalendarClock className="h-3 w-3" />
                      7d cadence
                    </span>
                  </div>
                  <div className="mt-2 flex h-12 items-end gap-1.5" aria-hidden="true">
                    {WEEKLY_ACTIVITY_BARS.map((height, idx) => (
                      <div
                        key={idx}
                        className="flex-1 rounded-t-md bg-gradient-to-t from-indigo-600 to-cyan-500 opacity-85 transition-opacity hover:opacity-100"
                        style={{ height: `${height}%` }}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Study planner + revision check-ins
                  </p>
                </div>
              </div>

              {/* Interactive Question-to-Module Inspector */}
              <div className="mt-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Questions NETPrep Answers Daily (Interactive)
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {CORE_QUESTIONS.map((item, idx) => {
                    const isActive = idx === activeQuestionIdx;
                    return (
                      <button
                        key={item.question}
                        type="button"
                        onClick={() => setActiveQuestionIdx(idx)}
                        aria-pressed={isActive}
                        className={cn(
                          'flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all duration-150',
                          isActive
                            ? 'border-indigo-400 bg-indigo-50/90 text-indigo-950 shadow-2xs dark:border-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-100'
                            : 'border-slate-200/90 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/55 hover:text-indigo-950 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30',
                        )}
                      >
                        <span className="line-clamp-2 leading-snug">{item.question}</span>
                        <ChevronRight
                          className={cn(
                            'h-3.5 w-3.5 shrink-0 transition-transform',
                            isActive
                              ? 'translate-x-0.5 text-indigo-600 dark:text-indigo-400'
                              : 'text-slate-400',
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Study Guidance Spotlight Card */}
              <div className="mt-3.5 rounded-2xl border border-indigo-200/60 bg-slate-900 p-3.5 text-white dark:border-indigo-800/70 dark:bg-[#070B13]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeQuestion.question}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="flex items-start gap-3"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30">
                      <Bot className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                          {activeQuestion.module}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          0{activeQuestionIdx + 1} / 0{CORE_QUESTIONS.length}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-200">
                        {activeQuestion.insight}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </TiltCard>
        </div>
      </div>
    </section>
  );
}
