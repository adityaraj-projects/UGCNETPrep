import { FlaskConical } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DemoDataNoticeProps {
  label?: string;
  className?: string;
}

export function DemoDataNotice({
  label = 'Phase 1 Demo Workspace — Sample preparation metrics shown for interactive preview. Production Supabase persistence arrives in Phase 2.',
  className,
}: DemoDataNoticeProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-200',
        className,
      )}
    >
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
      <p className="leading-relaxed">{label}</p>
    </div>
  );
}
