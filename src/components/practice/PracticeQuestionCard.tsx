import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  Flag,
  Languages,
  Layers,
  ListChecks,
  RotateCcw,
  StickyNote,
  Video,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { SubmittedResponsePayload } from '../../lib/questionEvaluation';
import { cn } from '../../lib/utils';
import type { PracticeReviewItem, SafePracticeQuestion } from '../../services/practiceSessionService';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader } from '../ui/card';
import { Input } from '../ui/input';

export interface RelatedLearningContext {
  topicTitle?: string | null;
  unitTitle?: string | null;
  materials: { id: string; title: string }[];
  videos: { id: string; title: string }[];
  pyqCount: number;
}

interface PracticeQuestionCardProps {
  question: SafePracticeQuestion;
  questionNumber: number;
  totalQuestions: number;
  value: SubmittedResponsePayload;
  onChange: (next: SubmittedResponsePayload) => void;
  isMarkedForReview: boolean;
  onToggleMarkForReview: () => void;
  onClearResponse: () => void;
  isBookmarked: boolean;
  isDifficultFlagged: boolean;
  inRevisionList: boolean;
  personalNote: string;
  onToggleBookmark: () => void;
  onToggleDifficult: () => void;
  onToggleRevision: () => void;
  onSavePersonalNote: (note: string) => Promise<unknown> | void;
  reviewItem?: PracticeReviewItem | null;
  evaluationStatus?: {
    isCorrect: boolean | null;
    marksAwarded: number;
  } | null;
  isLocked?: boolean;
  canRevealImmediately?: boolean;
  isRevealed?: boolean;
  onCheckAnswer?: () => void;
  relatedContext?: RelatedLearningContext;
}

const FORMAT_LABELS: Record<string, string> = {
  single_correct: 'Single Correct',
  multiple_correct: 'Multiple Correct',
  match_following: 'Match the Following',
  assertion_reason: 'Assertion & Reason',
  statement_based: 'Statement-Based',
  sequence_ordering: 'Sequence / Ordering',
  numerical: 'Numerical Answer',
};

const SOURCE_LABELS: Record<string, string> = {
  official_pyq: 'Official PYQ',
  verified_practice: 'Verified Practice',
  admin_created: 'Admin Created',
  curated_learning: 'Curated Learning',
  ai_generated_draft: 'AI Reviewed Draft',
};

const DIFFICULTY_STYLES: Record<string, 'neutral' | 'blue' | 'amber' | 'rose'> = {
  easy: 'neutral',
  moderate: 'blue',
  difficult: 'amber',
  advanced_jrf: 'rose',
};

export function PracticeQuestionCard({
  question,
  questionNumber,
  totalQuestions,
  value,
  onChange,
  isMarkedForReview,
  onToggleMarkForReview,
  onClearResponse,
  isBookmarked,
  isDifficultFlagged,
  inRevisionList,
  personalNote,
  onToggleBookmark,
  onToggleDifficult,
  onToggleRevision,
  onSavePersonalNote,
  reviewItem,
  evaluationStatus,
  isLocked = false,
  canRevealImmediately = false,
  isRevealed = false,
  onCheckAnswer,
  relatedContext,
}: PracticeQuestionCardProps) {
  const [showSecondaryStem, setShowSecondaryStem] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteDraftsByQuestion, setNoteDraftsByQuestion] = useState<Record<string, string>>({});
  const [savingNoteQuestionId, setSavingNoteQuestionId] = useState<string | null>(null);
  const [noteErrorByQuestion, setNoteErrorByQuestion] = useState<Record<string, string>>({});

  const hasUnsavedNoteDraft = Object.prototype.hasOwnProperty.call(
    noteDraftsByQuestion,
    question.id,
  );
  const noteDraft = hasUnsavedNoteDraft ? noteDraftsByQuestion[question.id] : personalNote;
  const noteError = noteErrorByQuestion[question.id] ?? null;
  const isSavingNote = savingNoteQuestionId === question.id;

  const selectedLabels = value.selected_labels ?? [];
  const matchPairs = value.pairs ?? {};
  const sequenceOrder =
    value.sequence && value.sequence.length > 0
      ? value.sequence
      : question.options.map((o) => o.option_label);

  const toggleSingleOption = (label: string) => {
    if (isLocked) return;
    onChange({ selected_labels: [label] });
  };

  const toggleMultiOption = (label: string) => {
    if (isLocked) return;
    const exists = selectedLabels.includes(label);
    const next = exists
      ? selectedLabels.filter((l) => l !== label)
      : [...selectedLabels, label];
    onChange({ selected_labels: next });
  };

  const updateMatchPair = (leftKey: string, rightVal: string) => {
    if (isLocked) return;
    onChange({
      pairs: {
        ...matchPairs,
        [leftKey]: rightVal,
      },
    });
  };

  const moveSequenceItem = (index: number, direction: -1 | 1) => {
    if (isLocked) return;
    const target = index + direction;
    if (target < 0 || target >= sequenceOrder.length) return;
    const next = [...sequenceOrder];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    onChange({ sequence: next });
  };

  // List I & independent List II target labels for match_following (match_pair_key is never leaked prior to submission)
  const leftMatchItems = question.options.filter((o) => Boolean(o.option_label));
  const defaultRightChoices =
    question.match_right_labels && question.match_right_labels.length > 0
      ? question.match_right_labels
      : ['i', 'ii', 'iii', 'iv', 'v'].slice(0, Math.max(2, leftMatchItems.length));

  return (
    <Card className="border-slate-200 dark:border-slate-800">
      <CardHeader className="border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-navy-900 px-2.5 py-1 font-mono text-xs font-semibold text-white dark:bg-indigo-600">
              Q {questionNumber} / {totalQuestions}
            </span>
            <Badge variant="neutral">{FORMAT_LABELS[question.question_type] ?? question.question_type}</Badge>
            <Badge variant={DIFFICULTY_STYLES[question.difficulty_level] ?? 'blue'}>
              {question.difficulty_level.replace('_', ' ').toUpperCase()}
            </Badge>
            <Badge variant="indigo">
              {SOURCE_LABELS[question.source_type] ?? question.source_type}
            </Badge>
            {question.question_type === 'multiple_correct' && (
              <Badge variant="neutral" className="text-xs">
                {question.evaluation_mode === 'partial_credit' ? 'Partial Credit' : 'All-or-Nothing'}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              +{question.marks} Marks
            </span>
            {question.negative_marks > 0 && (
              <span className="rounded bg-rose-50 px-2 py-0.5 font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                -{question.negative_marks} Negative
              </span>
            )}
            {question.secondary_stem && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setShowSecondaryStem((prev) => !prev)}
              >
                <Languages className="h-3.5 w-3.5" />
                {showSecondaryStem ? 'Hide Bilingual' : 'Bilingual'}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {question.passage_text && (
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-4 text-sm leading-relaxed text-slate-700 dark:border-indigo-900/50 dark:bg-indigo-950/20 dark:text-slate-200">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
              Comprehension / Data Passage
            </p>
            <p className="whitespace-pre-line">{question.passage_text}</p>
          </div>
        )}

        <div className="space-y-2">
          <p className="whitespace-pre-line text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {question.stem}
          </p>
          {showSecondaryStem && question.secondary_stem && (
            <p className="whitespace-pre-line rounded-md border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              {question.secondary_stem}
            </p>
          )}
          {question.source_reference && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reference: {question.source_reference}
            </p>
          )}
        </div>

        {/* Format-Specific Response Controls */}
        {(question.question_type === 'single_correct' ||
          question.question_type === 'assertion_reason' ||
          question.question_type === 'statement_based') && (
          <div className="space-y-2.5" role="radiogroup" aria-label={`Options for question ${questionNumber}`}>
            {question.options.map((opt) => {
              const isSelected = selectedLabels.includes(opt.option_label);
              const isExpected = reviewItem?.correct_option_labels.includes(opt.option_label);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isLocked}
                  onClick={() => toggleSingleOption(opt.option_label)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg border p-3.5 text-left text-sm transition-colors',
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 text-slate-900 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-slate-100'
                      : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30',
                    isRevealed && isExpected && 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/30',
                    isRevealed && isSelected && !isExpected && 'border-rose-500 bg-rose-50/70 dark:border-rose-500 dark:bg-rose-950/30',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                    )}
                  >
                    {opt.option_label}
                  </span>
                  <span className="flex-1 leading-relaxed">{opt.option_text}</span>
                </button>
              );
            })}
          </div>
        )}

        {question.question_type === 'multiple_correct' && (
          <div className="space-y-2.5" role="group" aria-label={`Multiple select options for question ${questionNumber}`}>
            <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
              Select all applicable options
            </p>
            {question.options.map((opt) => {
              const isSelected = selectedLabels.includes(opt.option_label);
              const isExpected = reviewItem?.correct_option_labels.includes(opt.option_label);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  disabled={isLocked}
                  onClick={() => toggleMultiOption(opt.option_label)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg border p-3.5 text-left text-sm transition-colors',
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 text-slate-900 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-slate-100'
                      : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30',
                    isRevealed && isExpected && 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/30',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold',
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                    )}
                  >
                    {opt.option_label}
                  </span>
                  <span className="flex-1 leading-relaxed">{opt.option_text}</span>
                </button>
              );
            })}
          </div>
        )}

        {question.question_type === 'match_following' && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Match List I with List II
            </p>
            <div className="space-y-2.5">
              {leftMatchItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-md border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="text-sm text-slate-800 dark:text-slate-100">
                    <span className="mr-2 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {item.option_label}.
                    </span>
                    {item.option_text}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {defaultRightChoices.map((choice) => (
                      <Button
                        key={choice}
                        type="button"
                        size="sm"
                        disabled={isLocked}
                        variant={
                          (matchPairs[item.option_label] ?? '').trim().toLowerCase() ===
                          choice.trim().toLowerCase()
                            ? 'default'
                            : 'outline'
                        }
                        onClick={() => updateMatchPair(item.option_label, choice)}
                        className="h-8 px-2.5 font-mono text-xs"
                      >
                        {choice}
                      </Button>
                    ))}
                    <Input
                      aria-label={`Match for ${item.option_label}`}
                      disabled={isLocked}
                      placeholder="or custom key"
                      value={matchPairs[item.option_label] ?? ''}
                      onChange={(e) => updateMatchPair(item.option_label, e.target.value)}
                      className="h-8 w-24 bg-white font-mono text-xs dark:bg-slate-800"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {question.question_type === 'sequence_ordering' && (
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Arrange in Correct Chronological / Logical Sequence (Top to Bottom)
            </p>
            {sequenceOrder.map((label, idx) => {
              const opt = question.options.find((o) => o.option_label === label);
              return (
                <div
                  key={label}
                  className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {idx + 1}
                    </span>
                    <span className="font-mono font-semibold text-slate-500">[{label}]</span>
                    <span className="text-slate-800 dark:text-slate-100">{opt?.option_text ?? label}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isLocked || idx === 0}
                      aria-label={`Move ${label} up`}
                      onClick={() => moveSequenceItem(idx, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isLocked || idx === sequenceOrder.length - 1}
                      aria-label={`Move ${label} down`}
                      onClick={() => moveSequenceItem(idx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {question.question_type === 'numerical' && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <label
              htmlFor={`num-input-${question.id}`}
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
            >
              Enter Numerical Value
            </label>
            <Input
              id={`num-input-${question.id}`}
              type="number"
              step="any"
              disabled={isLocked}
              value={value.value ?? ''}
              onChange={(e) => onChange({ value: e.target.value })}
              placeholder="Type your numerical answer..."
              className="max-w-xs bg-white font-mono dark:bg-slate-900"
            />
          </div>
        )}

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && (
              <>
                <Button type="button" variant="outline" size="sm" onClick={onClearResponse}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Clear
                </Button>
                <Button
                  type="button"
                  variant={isMarkedForReview ? 'default' : 'outline'}
                  size="sm"
                  onClick={onToggleMarkForReview}
                >
                  <Flag className="mr-1.5 h-3.5 w-3.5" />
                  {isMarkedForReview ? 'Marked for Review' : 'Mark for Review'}
                </Button>
              </>
            )}
            {canRevealImmediately && !isRevealed && onCheckAnswer && (
              <Button type="button" size="sm" onClick={onCheckAnswer}>
                Check Answer & Explanation
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant={isBookmarked ? 'default' : 'ghost'}
              size="sm"
              onClick={onToggleBookmark}
              title="Bookmark question"
            >
              {isBookmarked ? (
                <BookmarkCheck className="mr-1 h-4 w-4" />
              ) : (
                <Bookmark className="mr-1 h-4 w-4" />
              )}
              Save
            </Button>
            <Button
              type="button"
              variant={isDifficultFlagged ? 'destructive' : 'ghost'}
              size="sm"
              onClick={onToggleDifficult}
              title="Flag as difficult"
            >
              <Flag className="mr-1 h-3.5 w-3.5" />
              Difficult
            </Button>
            <Button
              type="button"
              variant={inRevisionList ? 'subtle' : 'ghost'}
              size="sm"
              onClick={onToggleRevision}
              title="Add to revision list"
            >
              <ListChecks className="mr-1 h-3.5 w-3.5" />
              Revision
            </Button>
            <Button
              type="button"
              variant={personalNote ? 'subtle' : 'ghost'}
              size="sm"
              onClick={() => setShowNoteEditor((prev) => !prev)}
            >
              <StickyNote className="mr-1 h-3.5 w-3.5" />
              Note
            </Button>
          </div>
        </div>

        {/* Personal Note Drawer */}
        {showNoteEditor && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200">
                Personal Revision Note (Private)
              </label>
              {hasUnsavedNoteDraft && noteDraft !== personalNote && (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Unsaved draft
                </span>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => {
                  const nextText = e.target.value;
                  setNoteDraftsByQuestion((prev) => ({ ...prev, [question.id]: nextText }));
                }}
                placeholder="Write a mnemonic, key formula, or mistake takeaway..."
                className="w-full rounded-md border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-slate-100"
              />
              <Button
                type="button"
                size="sm"
                className="shrink-0 self-end"
                disabled={isSavingNote}
                onClick={async () => {
                  const targetQuestionId = question.id;
                  const textToSave = noteDraft;
                  setSavingNoteQuestionId(targetQuestionId);
                  setNoteErrorByQuestion((prev) => {
                    const next = { ...prev };
                    delete next[targetQuestionId];
                    return next;
                  });
                  try {
                    await onSavePersonalNote(textToSave);
                    setNoteDraftsByQuestion((prev) => {
                      if (
                        Object.prototype.hasOwnProperty.call(prev, targetQuestionId) &&
                        prev[targetQuestionId] !== textToSave
                      ) {
                        return prev;
                      }
                      const next = { ...prev };
                      delete next[targetQuestionId];
                      return next;
                    });
                  } catch (err) {
                    const msg =
                      err instanceof Error ? err.message : 'Failed to save personal note.';
                    setNoteErrorByQuestion((prev) => ({ ...prev, [targetQuestionId]: msg }));
                  } finally {
                    setSavingNoteQuestionId((cur) => (cur === targetQuestionId ? null : cur));
                  }
                }}
              >
                {isSavingNote ? 'Saving...' : 'Save Note'}
              </Button>
            </div>
            {noteError && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {noteError}
              </p>
            )}
          </div>
        )}

        {/* Protected Answer & Explanation Reveal Panel */}
        {isRevealed && reviewItem && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {evaluationStatus?.isCorrect === true && (
                  <Badge variant="emerald" className="gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Correct ({evaluationStatus.marksAwarded >= 0 ? `+${evaluationStatus.marksAwarded}` : evaluationStatus.marksAwarded} marks)
                  </Badge>
                )}
                {evaluationStatus?.isCorrect === false && (
                  <Badge variant="rose" className="gap-1">
                    <XCircle className="h-3.5 w-3.5" />
                    Incorrect ({evaluationStatus.marksAwarded} marks)
                  </Badge>
                )}
                {reviewItem.verified_answer_key && (
                  <Badge variant="neutral">Answer Key: {reviewItem.verified_answer_key}</Badge>
                )}
              </div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Authoritative Answer:{' '}
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  {reviewItem.correct_option_labels.length > 0
                    ? reviewItem.correct_option_labels.join(', ')
                    : JSON.stringify(reviewItem.structured_answer)}
                </span>
              </div>
            </div>

            {reviewItem.explanation ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Explanation
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {reviewItem.explanation}
                </p>
              </div>
            ) : (
              <p className="text-xs italic text-slate-500 dark:text-slate-400">
                Detailed explanation is pending editorial verification for this question.
              </p>
            )}

            {relatedContext && (
              <div className="grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 dark:border-slate-700">
                <div className="space-y-1 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                    <Layers className="h-3.5 w-3.5 text-indigo-500" />
                    Related Syllabus Topic
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    {relatedContext.unitTitle ? `${relatedContext.unitTitle} → ` : ''}
                    {relatedContext.topicTitle ?? 'Mapped Syllabus Topic'}
                  </p>
                  <Link
                    to="/student/syllabus"
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Review in Syllabus <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>

                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Connected Learning Resources
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {relatedContext.materials.slice(0, 2).map((m) => (
                      <Link
                        key={m.id}
                        to="/student/resources"
                        className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:ring-indigo-300 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800"
                      >
                        <BookOpen className="h-3 w-3 text-indigo-500" />
                        {m.title}
                      </Link>
                    ))}
                    {relatedContext.videos.slice(0, 2).map((v) => (
                      <Link
                        key={v.id}
                        to="/student/resources"
                        className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:ring-indigo-300 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800"
                      >
                        <Video className="h-3 w-3 text-rose-500" />
                        {v.title}
                      </Link>
                    ))}
                    {relatedContext.pyqCount > 0 && (
                      <Link
                        to="/student/practice"
                        className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:ring-indigo-300 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800"
                      >
                        {relatedContext.pyqCount} Related PYQs
                      </Link>
                    )}
                    {relatedContext.materials.length === 0 &&
                      relatedContext.videos.length === 0 &&
                      relatedContext.pyqCount === 0 && (
                        <span className="text-slate-500">No linked resources uploaded for this topic yet.</span>
                      )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
