import { z } from 'zod';
import type { QuestionDifficultyDb, QuestionSourceTypeDb, QuestionTypeDb } from './supabase/types';

export const pyqBulkItemSchema = z.object({
  stem: z.string().trim().min(5, 'Question stem must be at least 5 characters'),
  secondary_stem: z.string().optional().nullable(),
  question_type: z.enum([
    'single_correct',
    'multiple_correct',
    'assertion_reason',
    'match_following',
    'statement_based',
    'sequence_ordering',
    'numerical',
  ]),
  exam_year: z.coerce.number().int().min(2004).max(2040),
  shift_label: z.string().trim().optional().nullable(),
  question_paper_code: z.string().trim().optional().nullable(),
  official_question_number: z.coerce.number().int().positive().optional().nullable(),
  marks: z.coerce.number().positive().default(2),
  negative_marks: z.coerce.number().min(0).default(0),
  difficulty_level: z.enum(['easy', 'moderate', 'hard']).default('moderate'),
  language: z.string().trim().default('English'),
  options: z
    .array(
      z.object({
        option_label: z.string().trim().min(1),
        option_text: z.string().trim().min(1),
        match_pair_key: z.string().optional().nullable(),
      }),
    )
    .default([]),
  correct_option_labels: z.array(z.string().trim().min(1)).default([]),
  structured_answer: z.record(z.string(), z.unknown()).optional(),
  explanation: z.string().optional().nullable(),
  source_reference: z.string().optional().nullable(),
  verification_status: z
    .enum([
      'verified_official',
      'pending_official_notification',
      'under_review',
      'archived',
      'educational_guidance',
    ])
    .default('pending_official_notification'),
});

export type PyqBulkItem = z.infer<typeof pyqBulkItemSchema>;

export interface PyqImportPreviewRow {
  rowNumber: number;
  rawSummary: string;
  status: 'valid' | 'invalid' | 'duplicate';
  errors: string[];
  parsed?: PyqBulkItem;
}

export const bankBulkItemSchema = z.object({
  stem: z.string().trim().min(5, 'Question stem must be at least 5 characters'),
  secondary_stem: z.string().optional().nullable(),
  question_type: z.enum([
    'single_correct',
    'multiple_correct',
    'assertion_reason',
    'match_following',
    'statement_based',
    'sequence_ordering',
    'numerical',
  ]),
  exam_cycle_id: z.string().uuid().optional().nullable(),
  unit_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  exam_year: z.coerce.number().int().min(2004).max(2040).optional().nullable(),
  marks: z.coerce.number().positive().default(2),
  negative_marks: z.coerce.number().min(0).default(0),
  difficulty_level: z
    .enum(['easy', 'moderate', 'difficult', 'advanced_jrf', 'hard'])
    .default('moderate')
    .transform((d): QuestionDifficultyDb => (d === 'hard' ? 'difficult' : d)),
  evaluation_mode: z.enum(['all_or_nothing', 'partial_credit']).default('all_or_nothing'),
  language: z.string().trim().default('English'),
  options: z
    .array(
      z.object({
        option_label: z.string().trim().min(1),
        option_text: z.string().trim().min(1),
        match_pair_key: z.string().optional().nullable(),
      }),
    )
    .default([]),
  correct_option_labels: z.array(z.string().trim().min(1)).default([]),
  structured_answer: z.record(z.string(), z.unknown()).optional(),
  explanation: z.string().optional().nullable(),
  source_reference: z.string().optional().nullable(),
  verified_answer_key: z.string().optional().nullable(),
  verification_status: z
    .enum([
      'verified_official',
      'pending_official_notification',
      'under_review',
      'archived',
      'educational_guidance',
    ])
    .default('under_review'),
});

export type BankBulkItem = z.infer<typeof bankBulkItemSchema>;

export interface BankImportPreviewRow {
  rowNumber: number;
  rawSummary: string;
  status: 'valid' | 'invalid' | 'duplicate';
  errors: string[];
  parsed?: BankBulkItem;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseRawCandidates(
  rawText: string,
  format: 'json' | 'csv',
): { candidates: Record<string, unknown>[]; parseError: string | null } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { candidates: [], parseError: 'Provide CSV or JSON content to preview.' };
  }

  if (format === 'json') {
    try {
      const parsed = JSON.parse(trimmed);
      if (!Array.isArray(parsed)) {
        return { candidates: [], parseError: 'JSON root must be an array of question objects.' };
      }
      return { candidates: parsed as Record<string, unknown>[], parseError: null };
    } catch (err) {
      return {
        candidates: [],
        parseError: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON',
      };
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { candidates: [], parseError: 'CSV must include a header row and at least one data row.' };
  }
  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const candidates: Record<string, unknown>[] = [];

  for (let idx = 1; idx < lines.length; idx += 1) {
    const cols = splitCsvLine(lines[idx]);
    const rowObj: Record<string, unknown> = {};
    headers.forEach((header, colIdx) => {
      rowObj[header] = cols[colIdx] ?? '';
    });

    const options: { option_label: string; option_text: string }[] = [];
    ['a', 'b', 'c', 'd', 'e'].forEach((letter) => {
      const val = String(rowObj[`option_${letter}`] ?? '').trim();
      if (val) {
        options.push({ option_label: letter.toUpperCase(), option_text: val });
      }
    });

    const rawCorrect = String(rowObj.correct_option_labels ?? rowObj.correct_answer ?? '').trim();
    const correctLabels = rawCorrect
      ? rawCorrect.split(/[;|,]/).map((s) => s.trim().toUpperCase()).filter(Boolean)
      : [];

    const qType = (String(rowObj.question_type || 'single_correct').trim() ||
      'single_correct') as QuestionTypeDb;

    candidates.push({
      stem: rowObj.stem,
      secondary_stem: rowObj.secondary_stem || null,
      question_type: qType,
      exam_year: rowObj.exam_year ? rowObj.exam_year : undefined,
      exam_cycle_id: rowObj.exam_cycle_id || null,
      unit_id: rowObj.unit_id || null,
      topic_id: rowObj.topic_id || null,
      shift_label: rowObj.shift_label || null,
      question_paper_code: rowObj.question_paper_code || null,
      official_question_number: rowObj.official_question_number || null,
      marks: rowObj.marks || 2,
      negative_marks: rowObj.negative_marks || 0,
      difficulty_level: rowObj.difficulty_level || 'moderate',
      evaluation_mode: rowObj.evaluation_mode || 'all_or_nothing',
      language: rowObj.language || 'English',
      options,
      correct_option_labels: correctLabels,
      structured_answer:
        qType === 'numerical' && rowObj.numerical_value !== undefined
          ? { value: Number(rowObj.numerical_value), tolerance: Number(rowObj.tolerance ?? 0) }
          : undefined,
      explanation: rowObj.explanation || null,
      source_reference: rowObj.source_reference || null,
      verified_answer_key: rowObj.verified_answer_key || null,
      verification_status: rowObj.verification_status || undefined,
    });
  }

  return { candidates, parseError: null };
}

function validateFormatSemantics(item: {
  question_type: string;
  options: { option_label: string; option_text: string }[];
  correct_option_labels: string[];
  structured_answer?: Record<string, unknown>;
}): string[] {
  const errors: string[] = [];
  if (item.question_type !== 'numerical' && item.options.length < 2) {
    errors.push('Non-numerical questions require at least 2 options.');
  }
  if (
    (item.question_type === 'single_correct' ||
      item.question_type === 'multiple_correct' ||
      item.question_type === 'assertion_reason' ||
      item.question_type === 'statement_based') &&
    item.correct_option_labels.length === 0
  ) {
    errors.push('Correct option label(s) required.');
  }
  if (item.question_type === 'sequence_ordering') {
    const seq = item.structured_answer?.sequence;
    const hasSeq = Array.isArray(seq) && seq.length > 0;
    if (!hasSeq && item.correct_option_labels.length === 0) {
      errors.push('Sequence ordering questions require structured_answer.sequence or correct_option_labels.');
    }
  }
  if (item.question_type === 'match_following') {
    const pairs = item.structured_answer?.pairs;
    if (!pairs || typeof pairs !== 'object' || Object.keys(pairs).length === 0) {
      errors.push('Match the following questions require non-empty structured_answer.pairs.');
    }
  }
  if (
    item.question_type === 'numerical' &&
    (item.structured_answer?.value === undefined ||
      Number.isNaN(Number(item.structured_answer.value)))
  ) {
    errors.push('Numerical questions require structured_answer.value.');
  }
  return errors;
}

/**
 * Parses CSV or JSON text into validated PYQ preview rows, flagging invalid records and duplicates
 * explicitly so nothing is silently skipped.
 */
export function parseAndValidatePyqBulk(
  rawText: string,
  format: 'json' | 'csv',
  existingStems: Set<string>,
): { rows: PyqImportPreviewRow[]; parseError: string | null } {
  const { candidates, parseError } = parseRawCandidates(rawText, format);
  if (parseError) return { rows: [], parseError };

  const seenInBatch = new Set<string>();
  const rows: PyqImportPreviewRow[] = candidates.map((obj, idx) => {
    const result = pyqBulkItemSchema.safeParse(obj);
    const stemPreview = String(obj.stem ?? '').slice(0, 72) || `Row ${idx + 1}`;
    if (!result.success) {
      return {
        rowNumber: idx + 1,
        rawSummary: stemPreview,
        status: 'invalid',
        errors: result.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`),
      };
    }

    const item = result.data;
    const errors = validateFormatSemantics(item);
    if (errors.length > 0) {
      return { rowNumber: idx + 1, rawSummary: stemPreview, status: 'invalid', errors };
    }

    const dedupKey = `${item.exam_year}::${item.stem.trim().toLowerCase()}`;
    if (existingStems.has(dedupKey) || seenInBatch.has(dedupKey)) {
      return {
        rowNumber: idx + 1,
        rawSummary: stemPreview,
        status: 'duplicate',
        errors: ['Duplicate question stem for the same examination year.'],
        parsed: item,
      };
    }

    seenInBatch.add(dedupKey);
    return { rowNumber: idx + 1, rawSummary: stemPreview, status: 'valid', errors: [], parsed: item };
  });

  return { rows, parseError: null };
}

/**
 * Generalized Question Bank bulk import parser & duplicate detector (ISSUE-13):
 * - Removes hardcoded 2024 year assumptions
 * - Supports optional exam_year / exam_cycle_id and all Question Bank difficulty & evaluation modes
 * - Deduplicates by normalized stem (+ optional exam_cycle_id)
 */
export function parseAndValidateBankBulk(params: {
  rawText: string;
  format: 'json' | 'csv';
  sourceType: QuestionSourceTypeDb;
  defaultExamCycleId?: string | null;
  existingStemKeys: Set<string>;
}): { rows: BankImportPreviewRow[]; parseError: string | null } {
  const { candidates, parseError } = parseRawCandidates(params.rawText, params.format);
  if (parseError) return { rows: [], parseError };

  const seenInBatch = new Set<string>();
  const rows: BankImportPreviewRow[] = candidates.map((obj, idx) => {
    const enrichedObj = {
      ...obj,
      exam_cycle_id: obj.exam_cycle_id ?? params.defaultExamCycleId ?? null,
    };
    const result = bankBulkItemSchema.safeParse(enrichedObj);
    const stemPreview = String(obj.stem ?? '').slice(0, 72) || `Row ${idx + 1}`;

    if (!result.success) {
      return {
        rowNumber: idx + 1,
        rawSummary: stemPreview,
        status: 'invalid',
        errors: result.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`),
      };
    }

    const item = result.data;
    const errors = validateFormatSemantics(item);
    if (
      params.sourceType === 'official_pyq' &&
      !item.exam_year &&
      !item.exam_cycle_id
    ) {
      errors.push('Official PYQ imports require exam_year or exam_cycle_id.');
    }

    if (errors.length > 0) {
      return { rowNumber: idx + 1, rawSummary: stemPreview, status: 'invalid', errors };
    }

    const normStem = item.stem.trim().toLowerCase();
    const cycleOrYearKey = item.exam_cycle_id ?? (item.exam_year ? String(item.exam_year) : 'general');
    const dedupKey = `${cycleOrYearKey}::${normStem}`;

    if (
      params.existingStemKeys.has(normStem) ||
      params.existingStemKeys.has(dedupKey) ||
      seenInBatch.has(normStem)
    ) {
      return {
        rowNumber: idx + 1,
        rawSummary: stemPreview,
        status: 'duplicate',
        errors: ['Duplicate question stem already present in Question Bank or batch.'],
        parsed: item,
      };
    }

    seenInBatch.add(normStem);
    return { rowNumber: idx + 1, rawSummary: stemPreview, status: 'valid', errors: [], parsed: item };
  });

  return { rows, parseError: null };
}
