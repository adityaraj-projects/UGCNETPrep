import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';

export function AuthLayout() {
  return (
    <div className="bg-hero-grid min-h-screen bg-slate-50 dark:bg-[#090D16]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo to="/" subtitle="UGC NET & JRF 2027" />
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 sm:px-3 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to </span>Home
          </Link>
          <ThemeToggle />
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-12">
        <div className="hidden lg:col-span-5 lg:block">
          <div className="bg-command-navy space-y-6 rounded-3xl border border-indigo-500/25 p-7 text-white shadow-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Structured Preparation Workspace
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Systematic preparation for UGC NET &amp; JRF 2027.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Track Paper 1 and your configurable Paper 2 syllabus, practice year-tagged PYQs,
              attempt NTA-style mock examinations, and inspect honest readiness metrics.
            </p>
            <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs text-slate-300">
              {[
                'Role-isolated Student & Admin workspaces',
                'Instant Demo Workspace preview available',
                'Row-Level Security protected backend sync',
              ].map((point) => (
                <div key={point} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
