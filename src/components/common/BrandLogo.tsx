import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface BrandLogoProps {
  to?: string;
  compact?: boolean;
  className?: string;
  subtitle?: string;
}

export function BrandLogo({ to = '/', compact = false, className, subtitle }: BrandLogoProps) {
  return (
    <Link
      to={to}
      className={cn('group inline-flex items-center gap-2.5 focus:outline-none', className)}
    >
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm ring-1 ring-slate-900/10 transition-transform duration-200 group-hover:scale-[1.03] dark:bg-indigo-600 dark:ring-indigo-400/30">
        <GraduationCap className="h-5 w-5" aria-hidden="true" />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-indigo-500 dark:border-slate-950 dark:bg-emerald-400"
        />
      </div>
      {!compact && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              NETPrep
            </span>
            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-950/90 dark:text-indigo-300 dark:ring-indigo-800/70">
              2027
            </span>
          </div>
          {subtitle && (
            <span className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
