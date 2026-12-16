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
      className={cn('inline-flex items-center gap-2.5 focus:outline-none', className)}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs dark:bg-indigo-600">
        <GraduationCap className="h-5 w-5" aria-hidden="true" />
      </div>
      {!compact && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              NETPrep
            </span>
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              2027
            </span>
          </div>
          {subtitle && (
            <span className="text-[11px] leading-none text-slate-500 dark:text-slate-400">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
