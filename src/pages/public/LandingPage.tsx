import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Layers,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';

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
  'What should I study today?',
  'How much of Paper 1 & Paper 2 is completed?',
  'Which topics am I weak in?',
  'Which concepts require spaced revision?',
  'How many PYQs have I solved accurately?',
  'How am I progressing toward 2027 readiness?',
];

export function LandingPage() {
  const { signInDemo } = useAuth();
  const navigate = useNavigate();

  const handleLaunchDemo = (role: 'student' | 'super_admin') => {
    signInDemo(role);
    navigate(role === 'super_admin' ? '/admin' : '/student');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#0B101B]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="indigo">UGC NET &amp; JRF 2027 Preparation Ecosystem</Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-100">
              One disciplined workspace for your entire UGC NET &amp; JRF journey.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              NETPrep unifies hierarchical syllabus tracking, official NTA policy verification,
              year-tagged PYQs, configurable mock tests, personalized study planning, and spaced
              revision — built to replace scattered PDFs and guesswork.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => handleLaunchDemo('student')}>
                Explore Student Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => handleLaunchDemo('super_admin')}>
                Preview Admin Console
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <Link to="/exam-info">2027 Exam Info Preview</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Configurable Paper 2 Subject
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Zero Fabricated NTA Dates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Transparent Progress Formulas
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60">
              <CardHeader>
                <CardTitle className="text-base">Questions NETPrep Answers Daily</CardTitle>
                <CardDescription>
                  Every learning action feeds measurable preparation intelligence.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {CORE_QUESTIONS.map((question) => (
                  <div
                    key={question}
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span>{question}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Learning Cycle */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            The NETPrep Methodology
          </p>
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-100">
            Closed-Loop Preparation Cycle
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Move systematically from first exposure to long-term exam retention across Paper 1 and
            Paper 2.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-7">
          {LEARNING_CYCLE.map((item) => (
            <Card key={item.step} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {item.step}
                </span>
                <CardTitle className="text-base">{item.label}</CardTitle>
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
      <section className="border-t border-slate-200/80 bg-white py-14 dark:border-slate-800 dark:bg-[#0B101B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Built for Depth
              </p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-100">
                Architected for 2027 &amp; Multi-Cycle Scale
              </h2>
            </div>
            <Button variant="outline" asChild>
              <Link to="/features">Explore All Capabilities</Link>
            </Button>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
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
                <Card key={feature.title}>
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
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
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-slate-200 dark:border-slate-800">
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
            <CardContent className="flex flex-wrap gap-3">
              <Button onClick={() => handleLaunchDemo('student')}>
                Launch Student Demo
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" asChild>
                <Link to="/register">Register New Profile</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-slate-200 dark:border-slate-800">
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
            <CardContent className="flex flex-wrap gap-3">
              <Button variant="navy" onClick={() => handleLaunchDemo('super_admin')}>
                <ShieldCheck className="h-4 w-4" />
                Launch Admin Demo
              </Button>
              <Button variant="outline" asChild>
                <Link to="/about">Read Architecture Vision</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-3">
            <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <span className="text-slate-700 dark:text-slate-300">
              Looking for official UGC NET / JRF 2027 criteria and source verification status?
            </span>
          </div>
          <Link
            to="/exam-info"
            className="shrink-0 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Inspect Exam Info →
          </Link>
        </div>
      </section>
    </div>
  );
}
