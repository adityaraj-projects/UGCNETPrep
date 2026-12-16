import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

const COPYRIGHT_YEAR = 2026;

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B101B]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <BrandLogo to="/" subtitle="UGC NET & JRF 2027 Preparation" />
            <p className="max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              A structured learning, practice, testing, analytics, and revision platform engineered
              for systematic UGC NET &amp; Junior Research Fellowship preparation.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Official exam notifications, eligibility rules, and dates are always sourced from{' '}
              <a
                href="https://ugcnet.nta.ac.in/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                ugcnet.nta.ac.in
                <ExternalLink className="h-3 w-3" />
              </a>
              .
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link to="/features" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Core Features
                </Link>
              </li>
              <li>
                <Link to="/exam-info" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Examination Info Preview
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  About NETPrep
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Workspaces
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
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

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:border-slate-800 dark:text-slate-400">
          <p>© {COPYRIGHT_YEAR} NETPrep Ecosystem. Independent UGC NET &amp; JRF study platform.</p>
          <p>Phase 1 Foundation · Built for 2027 &amp; Multi-Cycle Expansion</p>
        </div>
      </div>
    </footer>
  );
}
