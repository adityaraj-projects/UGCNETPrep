import { CheckCircle2, Compass, Database, Lock, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="About NETPrep"
        title="Built as a complete examination preparation ecosystem, not another question dump."
        description="NETPrep is designed initially for UGC NET & JRF 2027 and engineered cleanly to scale across multiple subjects, SET examinations, and multi-student cohorts."
        actions={
          <Button asChild>
            <Link to="/login">Open Workspace</Link>
          </Button>
        }
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <Compass className="mb-1 h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <CardTitle>Core Philosophy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              Preparing for UGC NET &amp; JRF requires coordinating two distinct papers, official
              syllabus depth, multi-shift PYQs, time-pressured DI &amp; reasoning drills, and
              disciplined revision cycles.
            </p>
            <p>
              NETPrep enforces separation between <strong>syllabus completion</strong> (what you
              have studied) and <strong>examination readiness</strong> (verified accuracy and speed
              under test conditions).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Database className="mb-1 h-5 w-5 text-indigo-600 dark:text-indigo-400" />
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            10-Phase Engineering Roadmap
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {[
            { phase: 'Phase 1 (Live)', text: 'Foundation, design system, responsive navigation, public portal, Admin & Student dashboards.' },
            { phase: 'Phase 2', text: 'PostgreSQL migrations, Supabase Auth, RBAC & Row Level Security.' },
            { phase: 'Phase 3', text: 'Official NTA bulletin tracker, eligibility rules & hierarchical syllabus CRUD.' },
            { phase: 'Phase 4', text: 'Study material library, YouTube learning center & validated PYQ import.' },
            { phase: 'Phase 5', text: '7-format MCQ practice engine & configurable mock exam simulator.' },
            { phase: 'Phase 6', text: 'Weighted topic progress, personalized planner & spaced repetition.' },
            { phase: 'Phase 7', text: 'Performance analytics, weak-topic clustering & post-revision gains.' },
            { phase: 'Phase 8', text: 'Installable PWA, IndexedDB offline learning & conflict-safe sync.' },
            { phase: 'Phase 9', text: 'Server-secured modular AI tutor & human-reviewed draft generation.' },
            { phase: 'Phase 10', text: 'Full test coverage, security audit & production deployment.' },
          ].map((item) => (
            <div
              key={item.phase}
              className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="text-sm">
                <Badge variant={item.phase.includes('Live') ? 'emerald' : 'neutral'} className="mb-1">
                  {item.phase}
                </Badge>
                <p className="text-slate-600 dark:text-slate-300">{item.text}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-6 dark:border-indigo-900 dark:bg-indigo-950/40">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900 dark:text-indigo-200">
            <Sparkles className="h-4 w-4" />
            Ready to inspect the Phase 1 workspaces?
          </div>
          <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80">
            Try both the Student Preparation Panel and the Admin Console with separated demo data.
          </p>
        </div>
        <Button asChild>
          <Link to="/login">Go to Sign In</Link>
        </Button>
      </div>
    </div>
  );
}
