import type { PyqBulkItem } from '../lib/pyqImport';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type { Database, Json, QuestionTypeDb } from '../lib/supabase/types';

export type QuestionRow = Database['public']['Tables']['questions']['Row'];
export type QuestionOptionRow = Database['public']['Tables']['question_options']['Row'];
export type PyqMetadataRow = Database['public']['Tables']['previous_year_questions']['Row'];
export type QuestionAnswerKeyRow = Database['public']['Tables']['question_answer_keys']['Row'];

export interface SafeQuestionOption {
  id: string;
  question_id: string;
  option_label: string;
  option_text: string;
  match_pair_key?: string | null;
  sort_order: number;
}

export interface StudentPyqRecord {
  question: Omit<QuestionRow, 'explanation' | 'numerical_tolerance'> & {
    numerical_tolerance?: number;
  };
  options: SafeQuestionOption[];
  pyq: Omit<PyqMetadataRow, 'verified_answer_key'>;
}

export interface AdminPyqRecord {
  question: QuestionRow;
  options: QuestionOptionRow[];
  pyq: PyqMetadataRow;
  answerKey: QuestionAnswerKeyRow | null;
}

export const SAFE_QUESTION_PUBLIC_COLS =
  'id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, match_right_labels, difficulty_level, marks, negative_marks, evaluation_mode, duplicated_from_id, language, source_reference, verification_status, status, created_by, created_at, updated_at';
export const SAFE_OPTION_PUBLIC_COLS =
  'id, question_id, option_label, option_text, sort_order, created_at, updated_at';
export const SAFE_PYQ_PUBLIC_COLS =
  'id, question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, created_at, updated_at';

function generateIdempotencyUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export interface AdminQuestionRpcItem {
  id: string;
  question_bank_id: string | null;
  exam_cycle_id: string | null;
  paper_id: string;
  subject_id: string | null;
  unit_id: string | null;
  topic_id: string | null;
  subtopic_id: string | null;
  question_type: QuestionTypeDb;
  source_type: QuestionRow['source_type'];
  stem: string;
  secondary_stem: string | null;
  passage_text: string | null;
  match_right_labels?: string[] | null;
  difficulty_level: QuestionRow['difficulty_level'];
  marks: number;
  negative_marks: number;
  evaluation_mode: QuestionRow['evaluation_mode'];
  numerical_tolerance: number;
  explanation: string | null;
  duplicated_from_id: string | null;
  language: string;
  source_reference: string | null;
  verification_status: QuestionRow['verification_status'];
  status: QuestionRow['status'];
  created_by: string | null;
  created_at: string;
  updated_at: string;
  options?: Array<{
    id: string;
    option_label: string;
    option_text: string;
    match_pair_key: string | null;
    is_correct: boolean;
    sort_order: number;
  }>;
  answer_key?: {
    correct_option_labels: string[];
    structured_answer: Json;
    explanation: string | null;
    verified_answer_key: string | null;
  } | null;
  pyq?: {
    id: string;
    exam_cycle_id: string | null;
    exam_year: number;
    shift_label: string | null;
    question_paper_code: string | null;
    official_question_number: number | null;
    verified_answer_key: string | null;
  } | null;
}

export function deriveMatchRightLabels(
  options: { option_label: string; match_pair_key?: string | null }[],
  structuredAnswer?: Json,
): string[] | undefined {
  const struct = (structuredAnswer && typeof structuredAnswer === 'object' && !Array.isArray(structuredAnswer)
    ? structuredAnswer
    : {}) as Record<string, unknown>;
  if (Array.isArray(struct.right_labels)) {
    const clean = struct.right_labels.map((x) => String(x).trim()).filter(Boolean);
    if (clean.length > 0) return clean;
  }
  const fromOpts = options.map((o) => (o.match_pair_key ?? '').trim()).filter(Boolean);
  if (fromOpts.length > 0) return fromOpts;
  if (struct.pairs && typeof struct.pairs === 'object' && !Array.isArray(struct.pairs)) {
    const vals = Object.values(struct.pairs as Record<string, unknown>)
      .map((v) => String(v ?? '').trim())
      .filter(Boolean);
    if (vals.length > 0) return vals;
  }
  return undefined;
}

export interface StudentPyqSummaryMeta {
  questionId: string;
  paperId: string;
  unitId: string | null;
  topicId: string | null;
  examYear: number;
}

export const SAFE_PYQ_SUMMARY_QUESTION_COLS = 'id, paper_id, unit_id, topic_id, status';
export const SAFE_PYQ_SUMMARY_META_COLS = 'question_id, exam_year';

export async function listStudentPyqSummaryMeta(
  signal?: AbortSignal,
): Promise<StudentPyqSummaryMeta[]> {
  const client = requireSupabase();

  const pyqRows = await fetchAllPaginatedRows<{ question_id: string; exam_year: number }>(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('previous_year_questions')
        .select(SAFE_PYQ_SUMMARY_META_COLS, { count: 'exact' })
        .order('question_id', { ascending: true })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return { rows: data ?? [], count };
    },
    {
      getRowIdentity: (row) => row.question_id,
      signal,
    },
  );

  if (pyqRows.length === 0) return [];

  const pyqYearByQId = new Map(pyqRows.map((p) => [p.question_id, p.exam_year]));
  const qIds = pyqRows.map((p) => p.question_id);

  const publishedQuestions = await runChunkedInQuery<{
    id: string;
    paper_id: string;
    unit_id: string | null;
    topic_id: string | null;
    status: string;
  }>(
    qIds,
    async (chunk, abortSignal) => {
      let query = client
        .from('questions')
        .select(SAFE_PYQ_SUMMARY_QUESTION_COLS)
        .eq('status', 'published')
        .in('id', chunk);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<{
        id: string;
        paper_id: string;
        unit_id: string | null;
        topic_id: string | null;
        status: string;
      }>;
    },
    { signal },
  );

  return publishedQuestions.map((q) => ({
    questionId: q.id,
    paperId: q.paper_id,
    unitId: q.unit_id,
    topicId: q.topic_id,
    examYear: pyqYearByQId.get(q.id) ?? 0,
  }));
}

export async function listStudentPyqs(): Promise<StudentPyqRecord[]> {
  const client = requireSupabase();
  const [qRes, pyqRes] = await Promise.all([
    client
      .from('questions')
      .select(SAFE_QUESTION_PUBLIC_COLS)
      .eq('status', 'published')
      .order('created_at', { ascending: false }),
    client
      .from('previous_year_questions')
      .select(SAFE_PYQ_PUBLIC_COLS)
      .order('exam_year', { ascending: false }),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (pyqRes.error) throw new Error(pyqRes.error.message);

  const pyqByQuestionId = new Map((pyqRes.data ?? []).map((p) => [p.question_id, p]));
  const pyqQuestions = (qRes.data ?? []).filter((q) => pyqByQuestionId.has(q.id));
  const qIds = pyqQuestions.map((q) => q.id);

  if (qIds.length === 0) return [];

  const { data: optionRows, error: optErr } = await client
    .from('question_options')
    .select('id, question_id, option_label, option_text, sort_order')
    .in('question_id', qIds)
    .order('sort_order', { ascending: true });

  if (optErr) throw new Error(optErr.message);

  const optionsByQuestion = new Map<string, SafeQuestionOption[]>();
  for (const opt of optionRows ?? []) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push({ ...opt, match_pair_key: null });
    optionsByQuestion.set(opt.question_id, list);
  }

  return pyqQuestions.map((question) => ({
    question: question as unknown as StudentPyqRecord['question'],
    options: optionsByQuestion.get(question.id) ?? [],
    pyq: pyqByQuestionId.get(question.id)!,
  }));
}

export async function listAdminPyqs(): Promise<AdminPyqRecord[]> {
  const client = requireSupabase();
  const pageSize = 200;
  const allItems: AdminQuestionRpcItem[] = [];
  for (let offset = 0; offset < 2000; offset += pageSize) {
    const { data, error } = await client.rpc('admin_list_questions_with_keys', {
      p_source_type: 'official_pyq',
      p_limit: pageSize,
      p_offset: offset,
    });
    if (error) throw new Error(error.message);
    const batch = Array.isArray(data) ? (data as unknown as AdminQuestionRpcItem[]) : [];
    allItems.push(...batch);
    if (batch.length < pageSize) break;
  }

  return allItems
    .filter((item) => item.pyq !== null && item.pyq !== undefined)
    .map((item) => {
      const ak = item.answer_key ?? null;
      const pairs = ((ak?.structured_answer as Record<string, unknown> | undefined)?.pairs ?? {}) as Record<
        string,
        string
      >;
      const question: QuestionRow = {
        id: item.id,
        question_bank_id: item.question_bank_id,
        exam_cycle_id: item.exam_cycle_id,
        paper_id: item.paper_id,
        subject_id: item.subject_id,
        unit_id: item.unit_id,
        topic_id: item.topic_id,
        subtopic_id: item.subtopic_id,
        question_type: item.question_type,
        source_type: item.source_type,
        stem: item.stem,
        secondary_stem: item.secondary_stem,
        passage_text: item.passage_text,
        match_right_labels: item.match_right_labels ?? null,
        difficulty_level: item.difficulty_level,
        marks: item.marks,
        negative_marks: item.negative_marks,
        evaluation_mode: item.evaluation_mode,
        numerical_tolerance: item.numerical_tolerance,
        explanation: null,
        duplicated_from_id: item.duplicated_from_id,
        language: item.language,
        source_reference: item.source_reference,
        verification_status: item.verification_status,
        status: item.status,
        created_by: item.created_by,
        created_at: item.created_at,
        updated_at: item.updated_at,
      };
      const options: QuestionOptionRow[] = (item.options ?? []).map((opt) => ({
        id: opt.id,
        question_id: item.id,
        option_label: opt.option_label,
        option_text: opt.option_text,
        match_pair_key: pairs[opt.option_label] ?? opt.match_pair_key ?? null,
        is_correct: false,
        sort_order: opt.sort_order,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }));
      const pyq: PyqMetadataRow = {
        id: item.pyq!.id,
        question_id: item.id,
        exam_cycle_id: item.pyq!.exam_cycle_id,
        exam_year: item.pyq!.exam_year,
        shift_label: item.pyq!.shift_label,
        question_paper_code: item.pyq!.question_paper_code,
        official_question_number: item.pyq!.official_question_number,
        verified_answer_key: null,
        created_at: item.created_at,
        updated_at: item.updated_at,
      };
      const answerKey: QuestionAnswerKeyRow | null = ak
        ? {
            question_id: item.id,
            correct_option_labels: ak.correct_option_labels ?? [],
            structured_answer: ak.structured_answer ?? {},
            explanation: ak.explanation ?? null,
            verified_answer_key: ak.verified_answer_key ?? null,
            created_at: item.created_at,
            updated_at: item.updated_at,
          }
        : null;
      return { question, options, pyq, answerKey };
    });
}

export interface SavePyqPayload {
  paper_id: string;
  subject_id?: string | null;
  unit_id?: string | null;
  topic_id?: string | null;
  subtopic_id?: string | null;
  exam_cycle_id?: string | null;
  exam_year: number;
  shift_label?: string | null;
  question_paper_code?: string | null;
  official_question_number?: number | null;
  question_type: QuestionTypeDb;
  stem: string;
  secondary_stem?: string | null;
  difficulty_level: 'easy' | 'moderate' | 'hard';
  marks: number;
  negative_marks: number;
  language: string;
  source_reference?: string | null;
  verification_status: Database['public']['Enums']['verification_status'];
  status: Database['public']['Enums']['content_status'];
  options: { option_label: string; option_text: string; match_pair_key?: string | null }[];
  correct_option_labels: string[];
  structured_answer?: Json;
  explanation?: string | null;
  verified_answer_key?: string | null;
  created_by?: string | null;
}

function buildPyqBundleArgs(
  questionId: string | null,
  payload: Omit<SavePyqPayload, 'created_by'>,
) {
  const rightLabels =
    payload.question_type === 'match_following'
      ? deriveMatchRightLabels(payload.options, payload.structured_answer)
      : undefined;

  const baseStruct =
    payload.structured_answer && typeof payload.structured_answer === 'object' && !Array.isArray(payload.structured_answer)
      ? { ...(payload.structured_answer as Record<string, unknown>) }
      : {};
  if (rightLabels && rightLabels.length > 0 && !Array.isArray(baseStruct.right_labels)) {
    baseStruct.right_labels = rightLabels;
  }

  return {
    p_question_id: questionId,
    p_question: {
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      source_type: 'official_pyq',
      question_type: payload.question_type,
      stem: payload.stem,
      secondary_stem: payload.secondary_stem ?? null,
      difficulty_level: payload.difficulty_level,
      marks: payload.marks,
      negative_marks: payload.negative_marks,
      numerical_tolerance: 0,
      language: payload.language,
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: payload.status,
      ...(rightLabels && rightLabels.length > 0 ? { match_right_labels: rightLabels } : {}),
    } as Json,
    p_options: payload.options.map((opt, idx) => ({
      option_label: opt.option_label,
      option_text: opt.option_text,
      sort_order: idx + 1,
    })) as Json,
    p_answer_key: {
      correct_option_labels: payload.correct_option_labels,
      structured_answer: baseStruct as Json,
      ...(rightLabels && rightLabels.length > 0 ? { right_labels: rightLabels } : {}),
      explanation: payload.explanation ?? null,
      verified_answer_key: payload.verified_answer_key ?? null,
    } as Json,
    p_pyq: {
      exam_cycle_id: payload.exam_cycle_id ?? null,
      exam_year: payload.exam_year,
      shift_label: payload.shift_label ?? null,
      question_paper_code: payload.question_paper_code ?? null,
      official_question_number: payload.official_question_number ?? null,
    } as Json,
    p_idempotency_key: generateIdempotencyUuid(),
  };
}

export async function createPyqRecord(payload: SavePyqPayload): Promise<AdminPyqRecord> {
  const client = requireSupabase();
  const { data, error } = await client.rpc(
    'admin_save_question_bundle',
    buildPyqBundleArgs(null, payload),
  );
  if (error) throw new Error(error.message);
  const res = data as { question_id: string; status: Database['public']['Enums']['content_status'] };
  const nowIso = new Date().toISOString();
  const questionId = res.question_id;

  return {
    question: {
      id: questionId,
      question_bank_id: null,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      question_type: payload.question_type,
      source_type: 'official_pyq',
      stem: payload.stem,
      secondary_stem: payload.secondary_stem ?? null,
      passage_text: null,
      match_right_labels:
        payload.question_type === 'match_following'
          ? (deriveMatchRightLabels(payload.options, payload.structured_answer) ?? null)
          : null,
      difficulty_level: payload.difficulty_level,
      marks: payload.marks,
      negative_marks: payload.negative_marks,
      evaluation_mode: 'all_or_nothing',
      numerical_tolerance: 0,
      duplicated_from_id: null,
      language: payload.language,
      explanation: null,
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: res.status ?? payload.status,
      created_by: payload.created_by ?? null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    options: payload.options.map((opt, idx) => ({
      id: `${questionId}-opt-${idx + 1}`,
      question_id: questionId,
      option_label: opt.option_label,
      option_text: opt.option_text,
      match_pair_key: opt.match_pair_key ?? null,
      is_correct: false,
      sort_order: idx + 1,
      created_at: nowIso,
      updated_at: nowIso,
    })),
    pyq: {
      id: `${questionId}-pyq`,
      question_id: questionId,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      exam_year: payload.exam_year,
      shift_label: payload.shift_label ?? null,
      question_paper_code: payload.question_paper_code ?? null,
      official_question_number: payload.official_question_number ?? null,
      verified_answer_key: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    answerKey: {
      question_id: questionId,
      correct_option_labels: payload.correct_option_labels,
      structured_answer: payload.structured_answer ?? {},
      explanation: payload.explanation ?? null,
      verified_answer_key: payload.verified_answer_key ?? null,
      created_at: nowIso,
      updated_at: nowIso,
    },
  };
}

export async function updatePyqRecord(
  questionId: string,
  payload: Omit<SavePyqPayload, 'created_by'>,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc(
    'admin_save_question_bundle',
    buildPyqBundleArgs(questionId, payload),
  );
  if (error) throw new Error(error.message);
}

export async function deletePyqRecord(questionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_archive_question', {
    p_question_id: questionId,
  });
  if (error) throw new Error(error.message);
}

export async function bulkCommitPyqImport(params: {
  paperId: string;
  subjectId?: string | null;
  unitId?: string | null;
  topicId?: string | null;
  items: PyqBulkItem[];
  createdBy: string | null;
  format?: 'csv' | 'json';
  duplicateCount?: number;
  invalidCount?: number;
  errorRows?: { row_number: number; row_summary: string; error_reason: string }[];
  duplicateRows?: { row_number: number; row_summary: string; error_reason: string }[];
}): Promise<{ importedCount: number; failedCount: number; errors: string[] }> {
  const client = requireSupabase();
  const rowsPayload = params.items.map((item, idx) => {
    const rightLabels =
      item.question_type === 'match_following'
        ? deriveMatchRightLabels(item.options, item.structured_answer as Json)
        : undefined;
    const baseStruct =
      item.structured_answer && typeof item.structured_answer === 'object'
        ? { ...(item.structured_answer as Record<string, unknown>) }
        : {};
    if (rightLabels && rightLabels.length > 0 && !Array.isArray(baseStruct.right_labels)) {
      baseStruct.right_labels = rightLabels;
    }
    return {
      source_row_number: idx + 1,
      question: {
        paper_id: params.paperId,
        subject_id: params.subjectId ?? null,
        unit_id: params.unitId ?? null,
        topic_id: params.topicId ?? null,
        question_type: item.question_type,
        source_type: 'official_pyq',
        stem: item.stem,
        secondary_stem: item.secondary_stem ?? null,
        difficulty_level: item.difficulty_level,
        marks: item.marks,
        negative_marks: item.negative_marks,
        language: item.language,
        source_reference: item.source_reference ?? null,
        verification_status: item.verification_status,
        status: 'draft',
        ...(rightLabels && rightLabels.length > 0 ? { match_right_labels: rightLabels } : {}),
      },
      options: item.options.map((o, oIdx) => ({
        option_label: o.option_label,
        option_text: o.option_text,
        sort_order: oIdx + 1,
      })),
      answer_key: {
        correct_option_labels: item.correct_option_labels,
        structured_answer: baseStruct,
        ...(rightLabels && rightLabels.length > 0 ? { right_labels: rightLabels } : {}),
        explanation: item.explanation ?? null,
      },
      pyq: {
        exam_year: item.exam_year,
        shift_label: item.shift_label ?? null,
        question_paper_code: item.question_paper_code ?? null,
        official_question_number: item.official_question_number ?? null,
      },
    };
  });

  const { data, error } = await client.rpc('bulk_import_pyq_questions', {
    p_batch_id: generateIdempotencyUuid(),
    p_target_paper_id: params.paperId,
    p_format: params.format ?? 'json',
    p_rows: rowsPayload as unknown as Json,
    p_duplicate_count: params.duplicateCount ?? 0,
    p_invalid_count: params.invalidCount ?? 0,
    p_error_rows: (params.errorRows ?? []) as unknown as Json,
    p_duplicate_rows: (params.duplicateRows ?? []) as unknown as Json,
    p_allow_mixed_papers: false,
  });
  if (error) throw new Error(error.message);

  const res = data as {
    imported_count: number;
    server_failed_count?: number;
    errors?: Array<{ row_number?: number; error_reason?: string }>;
  };

  return {
    importedCount: res.imported_count ?? 0,
    failedCount: res.server_failed_count ?? 0,
    errors: (res.errors ?? []).map((e) => `Row ${e.row_number ?? '?'}: ${e.error_reason ?? 'Error'}`),
  };
}
