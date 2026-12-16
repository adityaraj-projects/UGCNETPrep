export type NtaQuestionState =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'answered_and_marked';

export interface NtaQuestionStatusInput {
  isVisited: boolean;
  isAnswered: boolean;
  isMarkedForReview: boolean;
}

export interface NtaPaletteCounts {
  total: number;
  notVisited: number;
  notAnswered: number;
  answered: number;
  marked: number;
  answeredAndMarked: number;
}

/**
 * Derives NTA-style 5-state question palette status:
 * 1. not_visited (gray)
 * 2. not_answered (visited, no saved response, not marked)
 * 3. answered (answered, not marked)
 * 4. marked (marked for review, unanswered)
 * 5. answered_and_marked (answered AND marked for review)
 */
export function deriveNtaQuestionState(input: NtaQuestionStatusInput): NtaQuestionState {
  if (!input.isVisited && !input.isAnswered && !input.isMarkedForReview) {
    return 'not_visited';
  }
  if (input.isAnswered && input.isMarkedForReview) {
    return 'answered_and_marked';
  }
  if (input.isMarkedForReview) {
    return 'marked';
  }
  if (input.isAnswered) {
    return 'answered';
  }
  return 'not_answered';
}

export function computeNtaPaletteCounts(items: NtaQuestionStatusInput[]): NtaPaletteCounts {
  const counts: NtaPaletteCounts = {
    total: items.length,
    notVisited: 0,
    notAnswered: 0,
    answered: 0,
    marked: 0,
    answeredAndMarked: 0,
  };

  for (const item of items) {
    const state = deriveNtaQuestionState(item);
    if (state === 'not_visited') counts.notVisited += 1;
    else if (state === 'not_answered') counts.notAnswered += 1;
    else if (state === 'answered') counts.answered += 1;
    else if (state === 'marked') counts.marked += 1;
    else counts.answeredAndMarked += 1;
  }

  return counts;
}
