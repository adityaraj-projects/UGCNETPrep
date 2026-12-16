import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Database } from 'lucide-react';
import { Button } from '../ui/button';

export function PersistenceModeBanner({
  isLiveSupabase,
}: {
  isLiveSupabase: boolean;
}) {
  if (isLiveSupabase) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200"
      >
        <Database className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          <strong>Live PostgreSQL Persistence Active:</strong> All changes save directly to Supabase
          and are protected by Row Level Security.
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>
        <strong>Read-Only Demo Session:</strong> Configure <code>VITE_SUPABASE_URL</code> and{' '}
        <code>VITE_SUPABASE_ANON_KEY</code> and sign in with a real Admin / Super Admin account to
        persist changes to PostgreSQL. Demo mode never fakes database writes.
      </span>
    </div>
  );
}

export function CrudAlertBanner({
  successMessage,
  errorMessage,
  onDismiss,
}: {
  successMessage: string | null;
  errorMessage: string | null;
  onDismiss: () => void;
}) {
  if (!successMessage && !errorMessage) return null;

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <span>{errorMessage}</span>
        <button type="button" onClick={onDismiss} className="font-semibold underline cursor-pointer">
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
    >
      <span className="inline-flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        {successMessage}
      </span>
      <button type="button" onClick={onDismiss} className="font-semibold underline cursor-pointer">
        Dismiss
      </button>
    </div>
  );
}

export function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  return (
    <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <span>
        Page {page} of {totalPages} ({totalItems} records)
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
