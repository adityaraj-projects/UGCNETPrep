export interface PyqAttemptCandidate {
  id: string;
  question_id?: unknown;
  is_correct: boolean;
  attempted_at: string;
}

export type IdentifiedPyqAttempt<T> = T & { question_id: string };

const QUESTION_ID_UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function parseAttemptedAtMicroseconds(value: string): bigint | null {
  const epochMilliseconds = Date.parse(value);
  if (!Number.isFinite(epochMilliseconds)) return null;

  const fraction = value.match(/\.(\d+)(?=(?:Z|[+-]\d{2}:?\d{2})?$)/i)?.[1] ?? '';
  const remainingMicroseconds = Number(fraction.slice(3, 6).padEnd(3, '0') || 0);
  return BigInt(epochMilliseconds) * 1000n + BigInt(remainingMicroseconds);
}

function hasValidQuestionIdentity<T extends PyqAttemptCandidate>(
  attempt: T,
): attempt is T & { question_id: string } {
  return (
    typeof attempt.question_id === 'string' &&
    QUESTION_ID_UUID_PATTERN.test(attempt.question_id) &&
    typeof attempt.id === 'string' &&
    attempt.id.length > 0 &&
    attempt.id.trim() === attempt.id &&
    typeof attempt.attempted_at === 'string'
  );
}

export function dedupeLatestPyqAttempts<T extends PyqAttemptCandidate>(
  attempts: readonly T[],
): Array<IdentifiedPyqAttempt<T>> {
  const validDated = attempts
    .filter(hasValidQuestionIdentity)
    .map((attempt) => {
      const normalizedAttempt = {
        ...attempt,
        question_id: attempt.question_id.toLowerCase(),
      };
      return {
        attempt: normalizedAttempt,
        timestampMicroseconds: parseAttemptedAtMicroseconds(normalizedAttempt.attempted_at),
      };
    })
    .filter(
      (entry): entry is typeof entry & { timestampMicroseconds: bigint } =>
        entry.timestampMicroseconds !== null,
    )
    .sort((a, b) => {
      if (b.timestampMicroseconds !== a.timestampMicroseconds) {
        return b.timestampMicroseconds > a.timestampMicroseconds ? 1 : -1;
      }
      if (b.attempt.id > a.attempt.id) return 1;
      if (b.attempt.id < a.attempt.id) return -1;
      return 0;
    });

  const latestByQuestion = new Map<string, IdentifiedPyqAttempt<T>>();
  for (const entry of validDated) {
    if (!latestByQuestion.has(entry.attempt.question_id)) {
      latestByQuestion.set(entry.attempt.question_id, entry.attempt);
    }
  }
  return Array.from(latestByQuestion.values());
}
