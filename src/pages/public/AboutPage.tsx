import { ArrowRight, CheckCircle2, Compass, Database, Lock, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { SectionReveal } from '../../components/common/SectionReveal';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

export function AboutPage() {
  return (
    <div className="bg-hero-grid min-h-full">
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="About NETPrep"
          title="Built as a complete examination preparation ecosystem, not another question dump."
          description="NETPrep is designed initially for UGC NET & JRF 2027 and engineered cleanly to scale across multiple subjects, SET examinations, and multi-student cohorts."
          actions={
            <Button asChild className="min-h-[42px]">
              <Link to="/login">
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />

        <SectionReveal>
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-800">
              <div aria-hidden="true" className="h-1 w-full bg-indigo-600 dark:bg-indigo-500" />
              <CardHeader>
                <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                  <Compass className="h-5 w-5" />
                </span>
                <CardTitle>Core Philosophy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  Preparing for UGC NET &amp; JRF requires coordinating two distinct papers, official
                  syllabus depth, multi-shift PYQs, time-pressured DI &amp; reasoning drills, and
                  disciplined revision cycles.
                </p>
                <p>
                  NETPrep enforces separation between <strong>syllabus completion</strong> (what
                  you have studied) and <strong>examination readiness</strong> (verified accuracy
                  and speed under test conditions).
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md dark:hover:border-cyan-800">
              <div aria-hidden="true" className="h-1 w-full bg-cyan-500" />
              <CardHeader>
                <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400">
                  <Database className="h-5 w-5" />
                </span>
                <CardTitle>Source &amp; Data Integrity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  Every official examination rule, eligibility threshold, date, and cut-off record
                  carries explicit source attribution, verification status, and cycle metadata.
                </p>
                <p>
                  Where official NTA 2027 Information Bulletins are pending release, NETPrep displays
                  explicit verification placeholders rather than fabricating dates or rules.
                </p>
              </CardContent>
            </Card>
          </div>
        </SectionReveal>

        <SectionReveal>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                10-Phase Engineering Roadmap
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  phase: 'Phase 1 (Implemented)',
                  live: true,
                  text: 'Foundation, design system, responsive navigation, public portal, Admin & Student dashboards.',
                },
                {
                  phase: 'Phase 2 (Implemented)',
                  live: true,
                  text: 'PostgreSQL migrations, Supabase Auth, RBAC & Row Level Security.',
                },
                {
                  phase: 'Phase 3 (Implemented)',
                  live: true,
                  text: 'Official NTA bulletin tracker, eligibility rules & hierarchical syllabus CRUD.',
                },
                {
                  phase: 'Phase 4 (Implemented)',
                  live: true,
                  text: 'Study material library, YouTube learning center & validated PYQ import.',
                },
                {
                  phase: 'Phase 5 (Implemented)',
                  live: true,
                  text: '7-format MCQ practice engine, autosave queue & answer-key security hardening.',
                },
                {
                  phase: 'Phase 6 (Implemented)',
                  live: true,
                  text: 'NTA-style mock exam simulator, server-authoritative timers & attempt immutability.',
                },
                {
                  phase: 'Phase 7 (Planned)',
                  live: false,
                  text: 'Advanced cross-module cohort analytics, weak-topic clustering & post-revision gains.',
                },
                {
                  phase: 'Phase 8 (Planned)',
                  live: false,
                  text: 'Expanded IndexedDB offline sync & multi-device background synchronization.',
                },
                {
                  phase: 'Phase 9 (Planned)',
                  live: false,
                  text: 'Server-secured modular AI tutor & human-reviewed draft generation.',
                },
                {
                  phase: 'Phase 10 (Planned)',
                  live: false,
                  text: 'Multi-cycle expansion, SET examinations & cohort operations.',
                },
              ].map((item) => (
                <div
                  key={item.phase}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition-colors hover:border-indigo-300/80 hover:bg-indigo-50/35 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-indigo-800"
                >
                  <CheckCircle2
                    className={
                      item.live
                        ? 'mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400'
                        : 'mt-0.5 h-4 w-4 shrink-0 text-slate-400'
                    }
                  />
                  <div className="text-sm">
                    <Badge variant={item.live ? 'emerald' : 'neutral'} className="mb-1.5">
                      {item.phase}
                    </Badge>
                    <p className="text-slate-600 dark:text-slate-300">{item.text}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </SectionReveal>

        <div className="bg-command-navy flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/30 p-6 text-white shadow-lg">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <Sparkles className="h-4 w-4" />
              Ready to explore the Student &amp; Admin workspaces?
            </div>
            <p className="text-xs text-slate-300">
              Try both the Student Preparation Panel and the Admin Console with separated demo data or
              your live Supabase credentials.
            </p>
          </div>
          <Button asChild className="bg-indigo-500 text-white hover:bg-indigo-400">
            <Link to="/login">Go to Sign In</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
