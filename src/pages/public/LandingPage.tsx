import { ArrowRight, BarChart3, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { SectionReveal } from '../../components/common/SectionReveal';
import { EcosystemShowcases } from '../../components/landing/EcosystemShowcases';
import { FeaturesShowcase } from '../../components/landing/FeaturesShowcase';
import { HeroCommandCenter } from '../../components/landing/HeroCommandCenter';
import { PreparationPathway } from '../../components/landing/PreparationPathway';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';

export function LandingPage() {
  const { signInDemo } = useAuth();
  const navigate = useNavigate();

  const handleLaunchDemo = (role: 'student' | 'super_admin') => {
    signInDemo(role);
    navigate(role === 'super_admin' ? '/admin' : '/student');
  };

  return (
    <div>
      {/* 1. Interactive 3D Hero Command Center */}
      <HeroCommandCenter onLaunchDemo={handleLaunchDemo} />

      {/* 2. Connected 7-Stage Learning Pathway */}
      <PreparationPathway />

      {/* 3. Asymmetric Core Features Bento Grid */}
      <FeaturesShowcase />

      {/* 4. Dual-Paper Architecture, Practice Flow & Mock Simulator Showcase */}
      <EcosystemShowcases />

      {/* 5. Dual Workspace Launchers + Final Call To Action */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <SectionReveal>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden border-slate-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:hover:border-blue-800/80">
              <div aria-hidden="true" className="h-1 w-full bg-blue-500" />
              <CardHeader>
                <Badge variant="blue" className="w-fit">
                  Student Panel
                </Badge>
                <CardTitle className="mt-2 text-xl">Personal Preparation Cockpit</CardTitle>
                <CardDescription>
                  Daily targets, Paper 1 &amp; Paper 2 completion cards, weak topics, recent mock
                  trends, and spaced revision queues.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button
                  className="min-h-[44px] w-full sm:w-auto"
                  onClick={() => handleLaunchDemo('student')}
                >
                  Launch Student Demo
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button variant="outline" asChild className="min-h-[44px] w-full sm:w-auto">
                  <Link to="/register">Register New Profile</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-slate-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:hover:border-indigo-800/80">
              <div aria-hidden="true" className="h-1 w-full bg-indigo-600 dark:bg-indigo-500" />
              <CardHeader>
                <Badge variant="indigo" className="w-fit">
                  Admin Panel
                </Badge>
                <CardTitle className="mt-2 text-xl">Content &amp; Policy Command Center</CardTitle>
                <CardDescription>
                  Manage official NTA bulletins, syllabus hierarchy, PYQs, question bank imports,
                  and mock tests — with one-click switching to Student prep.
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

          {/* Official Criteria Quick Strip */}
          <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 text-sm shadow-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/25 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111827] dark:hover:border-indigo-800">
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

          {/* Final Call to Action Banner */}
          <div className="bg-command-navy mt-8 overflow-hidden rounded-3xl border border-indigo-500/30 p-7 text-white shadow-xl sm:p-10">
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-2.5">
                <Badge variant="cyan" className="border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
                  <Sparkles className="h-3 w-3" />
                  Ready for 2027 Preparation
                </Badge>
                <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Replace scattered PDFs with measurable academic discipline.
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  Create your aspirant profile or launch the interactive workspace to explore syllabus
                  tracking, PYQs, 7-format practice, and NTA-style mocks.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Button
                  size="lg"
                  className="min-h-[46px] w-full bg-indigo-500 text-white hover:bg-indigo-400 sm:w-auto"
                  asChild
                >
                  <Link to="/register">
                    Start Preparing Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="min-h-[46px] w-full border-slate-700 bg-slate-900/70 text-slate-100 hover:bg-slate-800 hover:text-white sm:w-auto"
                  asChild
                >
                  <Link to="/exam-info">Official Exam Portal</Link>
                </Button>
              </div>
            </div>
          </div>
        </SectionReveal>
      </section>
    </div>
  );
}
