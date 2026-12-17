import { computeNtaPaletteCounts, deriveNtaQuestionState, type NtaQuestionState, type NtaQuestionStatusInput } from '../../lib/ntaPalette';
import { cn } from '../../lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';

export interface PaletteQuestionEntry extends NtaQuestionStatusInput {
  questionId: string;
  sectionId: string | null;
  globalIndex: number;
  displayNumber: number;
  isCorrect?: boolean | null;
  disabled?: boolean;
}

interface NtaQuestionPaletteProps {
  items: PaletteQuestionEntry[];
  activeIndex: number;
  isSubmitted: boolean;
  onSelectQuestion: (globalIndex: number) => void;
}

const STATE_CLASSES: Record<NtaQuestionState, string> = {
  not_visited:
    'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  not_answered:
    'border-rose-500 bg-rose-500 text-white hover:bg-rose-600',
  answered:
    'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700',
  marked:
    'border-amber-500 bg-amber-500 text-white hover:bg-amber-600',
  answered_and_marked:
    'border-indigo-600 bg-indigo-600 text-white ring-2 ring-amber-400 hover:bg-indigo-700',
};

export function NtaQuestionPalette({
  items,
  activeIndex,
  isSubmitted,
  onSelectQuestion,
}: NtaQuestionPaletteProps) {
  const counts = computeNtaPaletteCounts(items);

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Question Palette</CardTitle>
        <CardDescription className="text-xs">
          {counts.answered + counts.answeredAndMarked} of {counts.total} answered
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-5 gap-2.5 sm:gap-2">
          {items.map((item) => {
            const state = deriveNtaQuestionState(item);
            let cls = STATE_CLASSES[state];
            if (isSubmitted) {
              if (item.isAnswered) {
                cls = item.isCorrect
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-rose-600 bg-rose-600 text-white';
              } else {
                cls =
                  'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400';
              }
            }

            return (
              <button
                key={item.questionId}
                type="button"
                disabled={item.disabled}
                onClick={() => onSelectQuestion(item.globalIndex)}
                aria-label={`Question ${item.displayNumber} (${state.replace(/_/g, ' ')})`}
                className={cn(
                  'relative flex h-10 min-w-[40px] cursor-pointer items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:min-w-0 sm:rounded-md',
                  cls,
                  item.globalIndex === activeIndex &&
                    'ring-2 ring-navy-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900',
                )}
              >
                {item.displayNumber}
                {!isSubmitted && state === 'answered_and_marked' && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* 5-State Legend */}
        <div className="space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
          {!isSubmitted ? (
            <>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800" />
                  Not Visited
                </span>
                <span className="font-mono font-semibold">{counts.notVisited}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-rose-500" />
                  Not Answered
                </span>
                <span className="font-mono font-semibold">{counts.notAnswered}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-emerald-600" />
                  Answered
                </span>
                <span className="font-mono font-semibold">{counts.answered}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-amber-500" />
                  Marked for Review
                </span>
                <span className="font-mono font-semibold">{counts.marked}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-indigo-600 ring-1 ring-amber-400" />
                  Answered &amp; Marked
                </span>
                <span className="font-mono font-semibold">{counts.answeredAndMarked}</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-600" /> Correct
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-rose-600" /> Incorrect
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-slate-200 dark:bg-slate-700" /> Unattempted
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
