import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo to="/" subtitle="UGC NET & JRF 2027" />
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 sm:px-3 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to </span>Home
          </Link>
          <ThemeToggle />
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-14">
        <div className="hidden space-y-6 lg:col-span-5 lg:block">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Structured Preparation Workspace
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Systematic preparation for UGC NET &amp; JRF 2027.
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Track Paper 1 and your configurable Paper 2 syllabus, practice year-tagged PYQs,
            schedule spaced revision, and inspect transparent readiness metrics — all in one
            distraction-free environment.
          </p>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-xs dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
            <p className="font-semibold text-slate-900 dark:text-slate-200">
              Phase 1 Authentication Preview
            </p>
            <p className="mt-1 leading-relaxed">
              Use instant demo sign-in buttons on the form to inspect both the Student Preparation
              Panel and the Super Admin Console, or register a local demo aspirant profile.
            </p>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
