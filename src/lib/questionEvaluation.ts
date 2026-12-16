import type { QuestionTypeDb } from './supabase/types';

export interface QuestionEvaluationConfig {
  questionType: QuestionTypeDb;
  marks: number;
  negativeMarks: number;
  evaluationMode: 'all_or_nothing' | 'partial_credit';
  numericalTolerance: number;
  correctOptionLabels: string[];
  structuredAnswer: Record<string, unknown>;
}

export interface SubmittedResponsePayload {
  selected_labels?: string[];
  pairs?: Record<string, string>;
  sequence?: string[];
  value?: number | string | null;
}

export interface QuestionEvaluationResult {
  isCorrect: boolean;
  isPartial: boolean;
  marksAwarded: number;
  reason: string;
}

const MAX_NUMERIC_MAGNITUDE = 1e15;
const NUMERIC_INPUT_REGEX = /^-?([0-9]+(\.[0-9]+)?|\.[0-9]+)$/;
const TOLERANCE_SCALE = 1_000_000;

function normalizeLabelArray(labels: string[] | undefined): string[] {
  return Array.from(
    new Set((labels ?? []).map((l) => l.trim().toUpperCase()).filter(Boolean)),
  ).sort();
}

function roundMarks(value: number): number {
  const rounded = Number(value.toFixed(2));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function penaltyMarks(negativeMarks: number): number {
  return negativeMarks > 0 ? roundMarks(-negativeMarks) : 0;
}

function parseStrictNumeric(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text || !NUMERIC_INPUT_REGEX.test(text)) return null;
  const num = Number(text);
  if (!Number.isFinite(num) || Math.abs(num) > MAX_NUMERIC_MAGNITUDE) return null;
  return num;
}

/**
 * Deterministic evaluation matching PostgreSQL submit_practice_session() RPC rules (migration 0014)
 * across all 7 question formats:
 * - Case-insensitive & whitespace-trimmed label/pair/sequence normalization
 * - Guards against missing/empty answer keys
 * - Safe numeric parsing without NaN/Infinity/overflow
 * - Decimal-safe tolerance boundary checks matching PostgreSQL NUMERIC
 */
export function evaluateQuestionResponse(
  config: QuestionEvaluationConfig,
  submitted: SubmittedResponsePayload,
): QuestionEvaluationResult {
  const {
    questionType,
    marks,
    negativeMarks,
    evaluationMode,
    numericalTolerance,
    correctOptionLabels,
    structuredAnswer,
  } = config;

  const safeNegative = penaltyMarks(negativeMarks ?? 0);

  if (questionType === 'numerical') {
    const subNum = parseStrictNumeric(submitted.value);
    const expNum = parseStrictNumeric(structuredAnswer.value);
    const structTol = parseStrictNumeric(structuredAnswer.tolerance);
    const tol = Math.max(numericalTolerance ?? 0, structTol ?? 0);

    if (expNum === null) {
      return {
        isCorrect: false,
        isPartial: false,
        marksAwarded: safeNegative,
        reason: 'Authoritative numerical answer key is not configured.',
      };
    }

    if (subNum === null) {
      return {
        isCorrect: false,
        isPartial: false,
        marksAwarded: safeNegative,
        reason: 'Missing or invalid numeric response.',
      };
    }

    // Scale to avoid IEEE-754 boundary inaccuracies like |1.3 - 1.1| = 0.20000000000000018
    const scaledDiff = Math.round(Math.abs(subNum - expNum) * TOLERANCE_SCALE);
    const scaledTol = Math.round(Math.max(0, tol) * TOLERANCE_SCALE);
    const isCorrect = scaledDiff <= scaledTol;

    return {
      isCorrect,
      isPartial: false,
      marksAwarded: isCorrect ? roundMarks(marks) : safeNegative,
      reason: isCorrect
        ? `Within numerical tolerance (±${tol}) of ${expNum}.`
        : `Expected ${expNum} (±${tol}), received ${subNum}.`,
    };
  }

  if (questionType === 'match_following') {
    const rawExpectedPairs =
      structuredAnswer.pairs && typeof structuredAnswer.pairs === 'object'
        ? (structuredAnswer.pairs as Record<string, unknown>)
        : {};
    const rawSubmittedPairs =
      submitted.pairs && typeof submitted.pairs === 'object'
        ? (submitted.pairs as Record<string, unknown>)
        : {};

    const normalizedExpected = new Map<string, string>();
    for (const [k, v] of Object.entries(rawExpectedPairs)) {
      normalizedExpected.set(k.trim().toUpperCase(), String(v ?? '').trim().toUpperCase());
    }

    const normalizedSubmitted = new Map<string, string>();
    for (const [k, v] of Object.entries(rawSubmittedPairs)) {
      normalizedSubmitted.set(k.trim().toUpperCase(), String(v ?? '').trim().toUpperCase());
    }

    const isCorrect =
      normalizedExpected.size > 0 &&
      normalizedExpected.size === normalizedSubmitted.size &&
      Array.from(normalizedExpected.entries()).every(
        ([k, v]) => normalizedSubmitted.get(k) === v,
      );

    return {
      isCorrect,
      isPartial: false,
      marksAwarded: isCorrect ? roundMarks(marks) : safeNegative,
      reason: isCorrect ? 'All match pairs correct.' : 'One or more match pairs do not match.',
    };
  }

  if (questionType === 'sequence_ordering') {
    const rawExpectedSeq = Array.isArray(structuredAnswer.sequence) && structuredAnswer.sequence.length > 0
      ? structuredAnswer.sequence
      : correctOptionLabels;

    const expectedSeq = rawExpectedSeq
      .map((s) => String(s ?? '').trim().toUpperCase())
      .filter(Boolean);
    const submittedSeq = (submitted.sequence ?? [])
      .map((s) => String(s ?? '').trim().toUpperCase())
      .filter(Boolean);

    const isCorrect =
      expectedSeq.length > 0 &&
      expectedSeq.length === submittedSeq.length &&
      expectedSeq.every((val, idx) => val === submittedSeq[idx]);

    return {
      isCorrect,
      isPartial: false,
      marksAwarded: isCorrect ? roundMarks(marks) : safeNegative,
      reason: isCorrect
        ? 'Exact sequence order matched.'
        : expectedSeq.length === 0
          ? 'Authoritative sequence answer key is not configured.'
          : `Expected sequence ${expectedSeq.join(' → ')}.`,
    };
  }

  const expected = normalizeLabelArray(correctOptionLabels);
  const picked = normalizeLabelArray(submitted.selected_labels);

  if (expected.length === 0) {
    return {
      isCorrect: false,
      isPartial: false,
      marksAwarded: safeNegative,
      reason: 'Authoritative answer key is not configured.',
    };
  }

  if (questionType === 'multiple_correct' && evaluationMode === 'partial_credit') {
    const expectedSet = new Set(expected);
    const wrongPicked = picked.filter((p) => !expectedSet.has(p));
    const correctPicked = picked.filter((p) => expectedSet.has(p));

    if (wrongPicked.length > 0) {
      return {
        isCorrect: false,
        isPartial: false,
        marksAwarded: safeNegative,
        reason: `Incorrect option(s) selected: ${wrongPicked.join(', ')}.`,
      };
    }

    if (correctPicked.length === expected.length) {
      return {
        isCorrect: true,
        isPartial: false,
        marksAwarded: roundMarks(marks),
        reason: 'All correct options selected.',
      };
    }

    if (correctPicked.length > 0) {
      const partialMarks = roundMarks((marks * correctPicked.length) / expected.length);
      return {
        isCorrect: false,
        isPartial: true,
        marksAwarded: partialMarks,
        reason: `Partial credit: ${correctPicked.length} of ${expected.length} correct options selected without errors.`,
      };
    }

    return {
      isCorrect: false,
      isPartial: false,
      marksAwarded: 0,
      reason: 'No options selected.',
    };
  }

  const isCorrect =
    expected.length === picked.length && expected.every((val, idx) => val === picked[idx]);

  return {
    isCorrect,
    isPartial: false,
    marksAwarded: isCorrect ? roundMarks(marks) : safeNegative,
    reason: isCorrect
      ? 'Selected option(s) match the authoritative answer key.'
      : `Expected ${expected.join(', ')}.`,
  };
}
