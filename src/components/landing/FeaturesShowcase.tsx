import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  FileCheck2,
  Layers,
  Library,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionReveal } from '../common/SectionReveal';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { TiltCard } from '../ui/TiltCard';

export function FeaturesShowcase() {
  return (
    <section className="border-t border-slate-200/80 bg-white py-14 sm:py-20 dark:border-slate-800 dark:bg-[#0B101B]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionReveal>
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Built for Depth
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Architected for 2027 &amp; Multi-Cycle Scale
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Specialized academic modules organized across Curriculum Intelligence, Practice &amp;
                Testing, and Role-Protected Governance.
              </p>
            </div>
            <Button variant="outline" asChild className="min-h-[44px] w-full sm:w-auto">
              <Link to="/features">
                Explore All Capabilities
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {/* Asymmetric Bento Grid */}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {/* Flagship Showcase Card 1 (Spans 2 columns on lg) */}
            <TiltCard maxTilt={3} className="lg:col-span-2">
              <Card className="group h-full overflow-hidden border-indigo-200/90 bg-gradient-to-br from-white via-white to-indigo-50/50 hover:shadow-lg dark:border-indigo-900/70 dark:from-[#111827] dark:via-[#111827] dark:to-indigo-950/30">
                <CardHeader>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                      <Layers className="h-5 w-5" />
                    </div>
                    <Badge variant="indigo">Curriculum Core</Badge>
                  </div>
                  <CardTitle className="text-xl">Hierarchical Syllabus Engine</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Examination → Subject → Paper → Unit → Topic → Subtopic with configurable Paper
                    2 subjects, weighted progress formulas, and explicit topic mastery states.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {['Not Started → Mastered', 'Configurable Paper 2', 'Official Cycle Tree'].map(
                      (tag) => (
                        <div
                          key={tag}
                          className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300"
                        >
                          {tag}
                        </div>
                      ),
                    )}
                  </div>
                </CardContent>
              </Card>
            </TiltCard>

            {/* Card 2 */}
            <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:hover:border-amber-800/70">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 transition-colors group-hover:bg-amber-500 group-hover:text-white dark:bg-amber-950/60 dark:text-amber-400 dark:ring-amber-900/70 dark:group-hover:bg-amber-600 dark:group-hover:text-white">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <Badge variant="amber">NTA Guarded</Badge>
                </div>
                <CardTitle className="text-base">Verified Exam Information Center</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Tracks NTA source URLs, publication dates, verification status, and cycle
                  applicability without fabricating unconfirmed dates.
                </p>
              </CardContent>
            </Card>

            {/* Card 3 */}
            <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-800/70">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/60 dark:text-indigo-400 dark:ring-indigo-900/70 dark:group-hover:bg-indigo-600 dark:group-hover:text-white">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <Badge variant="violet">7 Formats</Badge>
                </div>
                <CardTitle className="text-base">PYQs &amp; 7-Format MCQ Practice</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Supports Single/Multiple Correct, Assertion-Reason, Match the Following,
                  Statements, Sequence Ordering, and Numerical questions with server-side grading.
                </p>
              </CardContent>
            </Card>

            {/* Flagship Showcase Card 4 (Spans 2 columns on lg) */}
            <TiltCard maxTilt={3} className="lg:col-span-2">
              <Card className="group h-full overflow-hidden border-cyan-200/90 bg-gradient-to-br from-white via-white to-cyan-50/40 hover:shadow-lg dark:border-cyan-900/70 dark:from-[#111827] dark:via-[#111827] dark:to-cyan-950/20">
                <CardHeader>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-cyan-300 shadow-sm dark:bg-cyan-600 dark:text-white">
                      <ClipboardCheck className="h-5 w-5" />
                    </div>
                    <Badge variant="cyan">Server-Authoritative Timer</Badge>
                  </div>
                  <CardTitle className="text-xl">Configurable NTA-Style Mock Simulator</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Timed Paper 1, Paper 2, and full-length examinations with 5-state question
                    palettes, section switching controls, answer-key protection, and historical
                    scorecards.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {['5-State Question Palette', 'Auto-Submit on Expiry', 'Paper & Topic Splits'].map(
                      (tag) => (
                        <div
                          key={tag}
                          className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300"
                        >
                          {tag}
                        </div>
                      ),
                    )}
                  </div>
                </CardContent>
              </Card>
            </TiltCard>

            {/* Card 5 */}
            <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:hover:border-indigo-800/70">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/70 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-400 dark:ring-blue-900/70 dark:group-hover:bg-blue-600 dark:group-hover:text-white">
                    <Library className="h-5 w-5" />
                  </div>
                  <Badge variant="blue">Phase 4</Badge>
                </div>
                <CardTitle className="text-base">Study Materials &amp; YouTube Center</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Private-bucket signed-URL PDFs, reading progress bookmarks, and curated official
                  YouTube lecture tracking linked to syllabus topics.
                </p>
              </CardContent>
            </Card>

            {/* Card 6 */}
            <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:hover:border-emerald-800/70">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 transition-colors group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-900/70 dark:group-hover:bg-emerald-600 dark:group-hover:text-white">
                    <CalendarCheck className="h-5 w-5" />
                  </div>
                  <Badge variant="emerald">Planning</Badge>
                </div>
                <CardTitle className="text-base">Personalized Study Planner</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Daily and weekly targets, study cadence tracking, and structured topic scheduling
                  tailored to your chosen Paper 2 subject.
                </p>
              </CardContent>
            </Card>

            {/* Card 7 */}
            <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md dark:hover:border-violet-800/70">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-200/70 transition-colors group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-950/60 dark:text-violet-400 dark:ring-violet-900/70 dark:group-hover:bg-violet-600 dark:group-hover:text-white">
                    <RotateCcw className="h-5 w-5" />
                  </div>
                  <Badge variant="violet">Analytics</Badge>
                </div>
                <CardTitle className="text-base">Spaced Revision &amp; Admin Governance</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Tracks post-revision accuracy improvement while Admin consoles verify content,
                  roles, and audit history with strict RLS isolation.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              All student analytics strictly separate syllabus completion from PYQ, practice, and mock
              examination metrics.
            </span>
          </div>
        </SectionReveal>
      </div>
    </section>
  );
}
