import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';

const LEARNING_CYCLE = [
  { step: '01', label: 'Learn', detail: 'Structured Paper 1 & Paper 2 unit guides and curated lectures.' },
  { step: '02', label: 'Understand', detail: 'Concept clarity checklists and verified official syllabus mapping.' },
  { step: '03', label: 'Practice', detail: 'Topic-tagged PYQs and 7 UGC NET question formats.' },
  { step: '04', label: 'Test', detail: 'Configurable NTA-style mock examinations with timing.' },
  { step: '05', label: 'Analyze', detail: 'Separate syllabus coverage vs. mock readiness diagnostics.' },
  { step: '06', label: 'Revise', detail: 'Spaced repetition queues for weak and bookmarked concepts.' },
  { step: '07', label: 'Improve', detail: 'Measurable accuracy gains before your 2027 attempt.' },
];

const CORE_QUESTIONS = [
  {
    question: 'What should I study today?',
    module: 'Daily Study Planner',
    insight: 'Prioritizes pending Paper 1 & Paper 2 targets based on study streak and due revisions.',
  },
  {
    question: 'How much of Paper 1 & Paper 2 is completed?',
    module: 'Hierarchical Syllabus',
    insight: 'Tracks weighted completion across Units, Topics, and Subtopics with zero guesswork.',
  },
  {
    question: 'Which topics am I weak in?',
    module: 'Weak-Topic Radar',
    insight: 'Flags low-accuracy concepts separately across PYQs, 7-format practice, and mock exams.',
  },
  {
    question: 'Which concepts require spaced revision?',
    module: 'Revision Scheduler',
    insight: 'Queues high-yield topics for structured recall intervals and post-revision accuracy tracking.',
  },
  {
    question: 'How many PYQs have I solved accurately?',
    module: 'PYQ & Practice Engine',
    insight: 'Logs year-tagged Previous Year Questions alongside all 7 UGC NET MCQ question formats.',
  },
  {
    question: 'How am I progressing toward 2027 readiness?',
    module: 'NTA Mock Simulator',
    insight: 'Combines timed full-length mock trends with Paper-wise accuracy and time-management splits.',
  },
];

export function LandingPage() {
  const { signInDemo } = useAuth();
  const navigate = useNavigate();
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const activeQuestion = CORE_QUESTIONS[activeQuestionIdx];

  const handleLaunchDemo = (role: 'student' | 'super_admin') => {
    signInDemo(role);
    navigate(role === 'super_admin' ? '/admin' : '/student');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-hero-grid relative border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#0B101B]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:gap-10 sm:px-6 sm:py-16 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="indigo" className="inline-flex items-center gap-1.5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              UGC NET &amp; JRF 2027 Preparation Ecosystem
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl dark:text-slate-100">
              One disciplined workspace for your entire UGC NET &amp; JRF journey.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              NETPrep unifies hierarchical syllabus tracking, official NTA policy verification,
              year-tagged PYQs, configurable mock tests, personalized study planning, and spaced
              revision — built to replace scattered PDFs and guesswork.
            </p>

            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
                <Button
                  size="lg"
                  className="min-h-[44px] w-full shadow-sm sm:w-auto"
                  onClick={() => handleLaunchDemo('student')}
                >
                  Explore Student Workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="min-h-[44px] w-full bg-white/90 sm:w-auto dark:bg-slate-900/80"
                  onClick={() => handleLaunchDemo('super_admin')}
                >
                  Preview Admin Console
                </Button>
                <Button
                  size="lg"
                  variant="subtle"
                  asChild
                  className="min-h-[44px] w-full border border-indigo-200/80 bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100/90 sm:w-auto dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                >
                  <Link to="/exam-info">
                    <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    2027 Exam Info Preview
                  </Link>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-slate-200/70 pt-4 text-xs font-medium text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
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

          <div className="lg:col-span-5">
            <Card className="overflow-hidden border-slate-200/90 bg-white/95 shadow-md dark:border-slate-800 dark:bg-slate-900/90">
              <CardHeader className="border-b border-slate-100 bg-slate-50/80 pb-4 dark:border-slate-800/80 dark:bg-slate-900/60">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">Questions NETPrep Answers Daily</CardTitle>
                  <Badge variant="neutral" className="shrink-0 font-mono text-[10px]">
                    Interactive
                  </Badge>
                </div>
                <CardDescription>
                  Every learning action feeds measurable preparation intelligence. Tap a question to
                  inspect its engine.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 p-4 sm:p-5">
                {CORE_QUESTIONS.map((item, idx) => {
                  const isActive = idx === activeQuestionIdx;
                  return (
                    <button
                      key={item.question}
                      type="button"
                      onClick={() => setActiveQuestionIdx(idx)}
                      aria-pressed={isActive}
                      className={cn(
                        'flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150',
                        isActive
                          ? 'border-indigo-300 bg-indigo-50/80 text-indigo-950 shadow-2xs dark:border-indigo-700/80 dark:bg-indigo-950/60 dark:text-indigo-100'
                          : 'border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800/60',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <CheckCircle2
                          className={cn(
                            'h-4 w-4 shrink-0 transition-colors',
                            isActive
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-slate-400 dark:text-slate-500',
                          )}
                        />
                        <span className="leading-snug">{item.question}</span>
                      </span>
                      <ChevronRight
                        className={cn(
                          'h-4 w-4 shrink-0 transition-transform duration-150',
                          isActive
                            ? 'translate-x-0.5 text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-300 dark:text-slate-600',
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}

                <div className="mt-3 rounded-xl border border-indigo-200/70 bg-slate-900 p-3.5 text-white dark:border-indigo-800/60 dark:bg-[#0B101B]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeQuestion.question}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                          {activeQuestion.module}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          0{activeQuestionIdx + 1} / 0{CORE_QUESTIONS.length}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-200">
                        {activeQuestion.insight}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Learning Cycle */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            The NETPrep Methodology
          </p>
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-100">
            Closed-Loop Preparation Cycle
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Move systematically from first exposure to long-term exam retention across Paper 1 and
            Paper 2.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {LEARNING_CYCLE.map((item) => (
            <Card
              key={item.step}
              className="flex flex-col justify-between hover:border-indigo-300/80 hover:shadow-sm dark:hover:border-indigo-700/70"
            >
              <CardHeader className="pb-2">
                <span className="inline-flex w-fit rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {item.step}
                </span>
                <CardTitle className="pt-1 text-base">{item.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {item.detail}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Core Modules Grid */}
      <section className="border-t border-slate-200/80 bg-white py-12 sm:py-16 dark:border-slate-800 dark:bg-[#0B101B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:mb-10 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Built for Depth
              </p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-100">
                Architected for 2027 &amp; Multi-Cycle Scale
              </h2>
            </div>
            <Button variant="outline" asChild className="min-h-[44px] w-full sm:w-auto">
              <Link to="/features">Explore All Capabilities</Link>
            </Button>
          </div>

          <div className="grid gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Layers,
                title: 'Hierarchical Syllabus Engine',
                desc: 'Examination → Subject → Paper → Unit → Topic → Subtopic with configurable Paper 2 subjects and transparent completion formulas.',
              },
              {
                icon: FileCheck2,
                title: 'Verified Exam Information Center',
                desc: 'Tracks NTA source URLs, publication dates, verification status, and cycle applicability without fabricating unconfirmed dates.',
              },
              {
                icon: BookOpen,
                title: 'PYQs & 7-Format MCQ Practice',
                desc: 'Supports Single/Multiple Correct, Assertion-Reason, Match the Following, Statements, Comprehension, and Data Interpretation.',
              },
              {
                icon: ClipboardCheck,
                title: 'Configurable Mock Simulator',
                desc: 'Timed Paper 1, Paper 2, and full-length examinations with question palettes, mark-for-review, and configurable scoring rules.',
              },
              {
                icon: CalendarCheck,
                title: 'Personalized Study Planner',
                desc: 'Daily and weekly targets, study streaks, missed-task rescheduling suggestions, and admin-recommended preparation roadmaps.',
              },
              {
                icon: RotateCcw,
                title: 'Spaced Revision & Analytics',
                desc: 'Tracks post-revision accuracy improvement and separates syllabus completion from true examination readiness.',
              },
            ].map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="group hover:border-indigo-200 hover:shadow-md dark:hover:border-indigo-800/80"
                >
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/70 dark:text-indigo-400 dark:ring-indigo-900/70 dark:group-hover:bg-indigo-600 dark:group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-base">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {feature.desc}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dual Environment CTA */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
          <Card className="border-slate-200 border-t-2 border-t-blue-500 hover:shadow-md dark:border-slate-800 dark:border-t-blue-500">
            <CardHeader>
              <Badge variant="blue" className="w-fit">
                Student Panel
              </Badge>
              <CardTitle className="mt-2 text-xl">Personal Preparation Cockpit</CardTitle>
              <CardDescription>
                Daily targets, Paper 1 &amp; Paper 2 completion cards, weak topics, recent test
                scores, and revision reminders.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button className="min-h-[44px] w-full sm:w-auto" onClick={() => handleLaunchDemo('student')}>
                Launch Student Demo
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" asChild className="min-h-[44px] w-full sm:w-auto">
                <Link to="/register">Register New Profile</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-slate-200 border-t-2 border-t-indigo-600 hover:shadow-md dark:border-slate-800 dark:border-t-indigo-500">
            <CardHeader>
              <Badge variant="indigo" className="w-fit">
                Admin Panel
              </Badge>
              <CardTitle className="mt-2 text-xl">Content &amp; Policy Command Center</CardTitle>
              <CardDescription>
                Manage official bulletins, syllabus hierarchy, PYQs, mock patterns, and user roles —
                with one-click switching to your personal Student workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button
                variant="navy"
                className="min-h-[44px] w-full sm:w-auto"
                onClick={() => handleLaunchDemo('super_admin')}
              >
                <ShieldCheck className="h-4 w-4" />
                Launch Admin Demo
              </Button>
              <Button variant="outline" asChild className="min-h-[44px] w-full sm:w-auto">
                <Link to="/about">Read Architecture Vision</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm shadow-2xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-start gap-3 sm:items-center">
            <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 sm:mt-0 dark:text-indigo-400" />
            <span className="text-slate-700 dark:text-slate-300">
              Looking for official UGC NET / JRF 2027 criteria and source verification status?
            </span>
          </div>
          <Link
            to="/exam-info"
            className="inline-flex min-h-[36px] shrink-0 items-center font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Inspect Exam Info →
          </Link>
        </div>
      </section>
    </div>
  );
}
