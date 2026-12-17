import { ExternalLink, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

const COPYRIGHT_YEAR = 2026;

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#090D16]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <BrandLogo to="/" subtitle="UGC NET & JRF 2027 Ecosystem" />
            <p className="max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              An academic command center for structured Paper 1 &amp; Paper 2 mastery, official
              verification, 7-format practice, NTA-style mocks, and spaced revision.
            </p>
            <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Official updates sourced via</span>
              <a
                href="https://ugcnet.nta.ac.in/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                ugcnet.nta.ac.in
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link to="/features" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Core Features
                </Link>
              </li>
              <li>
                <Link to="/exam-info" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Examination Info Center
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  About NETPrep
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Preparation Modules
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link
                  to="/student/syllabus"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  Syllabus &amp; Progress
                </Link>
              </li>
              <li>
                <Link
                  to="/student/practice"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  PYQ Repository
                </Link>
              </li>
              <li>
                <Link
                  to="/student/mcq"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  7-Format MCQ Practice
                </Link>
              </li>
              <li>
                <Link
                  to="/student/mocks"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  Mock Exam Simulator
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Access
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link to="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Aspirant Registration
                </Link>
              </li>
              <li>
                <Link
                  to="/forgot-password"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  Reset Password
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:border-slate-800 dark:text-slate-400">
          <p>© {COPYRIGHT_YEAR} NETPrep Ecosystem. Independent UGC NET &amp; JRF study platform.</p>
          <p>Phases 1–6 Live Architecture · Built for 2027 &amp; Multi-Cycle Scale</p>
        </div>
      </div>
    </footer>
  );
}
