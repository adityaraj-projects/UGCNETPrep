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
  question: Omit<QuestionRow, 'explanation'>;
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
  'id, question_bank_id, exam_cycle_id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, difficulty_level, marks, negative_marks, evaluation_mode, numerical_tolerance, duplicated_from_id, language, source_reference, verification_status, status, created_by, created_at, updated_at';
export const SAFE_OPTION_PUBLIC_COLS =
  'id, question_id, option_label, option_text, sort_order, created_at, updated_at';
export const SAFE_PYQ_PUBLIC_COLS =
  'id, question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, created_at, updated_at';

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
    question: question as Omit<QuestionRow, 'explanation'>,
    options: optionsByQuestion.get(question.id) ?? [],
    pyq: pyqByQuestionId.get(question.id)!,
  }));
}

export async function listAdminPyqs(): Promise<AdminPyqRecord[]> {
  const client = requireSupabase();
  const [qRes, pyqRes, optRes, keyRes] = await Promise.all([
    client
      .from('questions')
      .select(SAFE_QUESTION_PUBLIC_COLS)
      .order('updated_at', { ascending: false }),
    client
      .from('previous_year_questions')
      .select(SAFE_PYQ_PUBLIC_COLS)
      .order('exam_year', { ascending: false }),
    client
      .from('question_options')
      .select(SAFE_OPTION_PUBLIC_COLS)
      .order('sort_order', { ascending: true }),
    client.from('question_answer_keys').select('*'),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (pyqRes.error) throw new Error(pyqRes.error.message);
  if (optRes.error) throw new Error(optRes.error.message);
  if (keyRes.error) throw new Error(keyRes.error.message);

  const pyqMap = new Map(
    (pyqRes.data ?? []).map((p) => [p.question_id, { ...p, verified_answer_key: null }]),
  );
  const keyMap = new Map((keyRes.data ?? []).map((k) => [k.question_id, k]));
  const optMap = new Map<string, QuestionOptionRow[]>();
  for (const opt of optRes.data ?? []) {
    const keyRow = keyMap.get(opt.question_id);
    const pairs = (keyRow?.structured_answer as Record<string, unknown> | undefined)?.pairs as
      | Record<string, string>
      | undefined;
    const arr = optMap.get(opt.question_id) ?? [];
    arr.push({
      ...opt,
      match_pair_key: pairs?.[opt.option_label] ?? null,
      is_correct: false,
    });
    optMap.set(opt.question_id, arr);
  }

  return (qRes.data ?? [])
    .filter((q) => pyqMap.has(q.id))
    .map((question) => ({
      question: { ...question, explanation: null },
      options: optMap.get(question.id) ?? [],
      pyq: pyqMap.get(question.id)!,
      answerKey: keyMap.get(question.id) ?? null,
    }));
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

export async function createPyqRecord(payload: SavePyqPayload): Promise<AdminPyqRecord> {
  const client = requireSupabase();

  // Keep explanation NULL on questions table so students cannot read it prior to submission
  const { data: qData, error: qErr } = await client
    .from('questions')
    .insert({
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      question_type: payload.question_type,
      stem: payload.stem,
      secondary_stem: payload.secondary_stem ?? null,
      difficulty_level: payload.difficulty_level,
      marks: payload.marks,
      negative_marks: payload.negative_marks,
      language: payload.language,
      explanation: null,
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: payload.status,
      created_by: payload.created_by ?? null,
    })
    .select(SAFE_QUESTION_PUBLIC_COLS)
    .single();
  if (qErr) throw new Error(qErr.message);

  const optionInserts = payload.options.map((opt, idx) => ({
    question_id: qData.id,
    option_label: opt.option_label,
    option_text: opt.option_text,
    match_pair_key: opt.match_pair_key ?? null,
    is_correct: false, // Stored authoritatively in protected question_answer_keys
    sort_order: idx + 1,
  }));

  let insertedOptions: QuestionOptionRow[] = [];
  if (optionInserts.length > 0) {
    const { data: optData, error: optErr } = await client
      .from('question_options')
      .insert(optionInserts)
      .select(SAFE_OPTION_PUBLIC_COLS);
    if (optErr) throw new Error(optErr.message);
    insertedOptions = (optData ?? []).map((o) => ({
      ...o,
      match_pair_key:
        (payload.structured_answer as Record<string, Record<string, string>> | undefined)?.pairs?.[
          o.option_label
        ] ?? null,
      is_correct: false,
    }));
  }

  const { data: pyqData, error: pyqErr } = await client
    .from('previous_year_questions')
    .insert({
      question_id: qData.id,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      exam_year: payload.exam_year,
      shift_label: payload.shift_label ?? null,
      question_paper_code: payload.question_paper_code ?? null,
      official_question_number: payload.official_question_number ?? null,
      verified_answer_key: null, // Kept inside protected question_answer_keys
    })
    .select(SAFE_PYQ_PUBLIC_COLS)
    .single();
  if (pyqErr) throw new Error(pyqErr.message);

  const { data: keyData, error: keyErr } = await client
    .from('question_answer_keys')
    .insert({
      question_id: qData.id,
      correct_option_labels: payload.correct_option_labels,
      structured_answer: payload.structured_answer ?? {},
      explanation: payload.explanation ?? null,
      verified_answer_key: payload.verified_answer_key ?? null,
    })
    .select('*')
    .single();
  if (keyErr) throw new Error(keyErr.message);

  return {
    question: { ...qData, explanation: null },
    options: insertedOptions,
    pyq: { ...pyqData, verified_answer_key: null },
    answerKey: keyData,
  };
}

export async function updatePyqRecord(
  questionId: string,
  payload: Omit<SavePyqPayload, 'created_by'>,
): Promise<void> {
  const client = requireSupabase();

  const { error: qErr } = await client
    .from('questions')
    .update({
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      question_type: payload.question_type,
      stem: payload.stem,
      secondary_stem: payload.secondary_stem ?? null,
      difficulty_level: payload.difficulty_level,
      marks: payload.marks,
      negative_marks: payload.negative_marks,
      language: payload.language,
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: payload.status,
    })
    .eq('id', questionId);
  if (qErr) throw new Error(qErr.message);

  const { error: pyqErr } = await client
    .from('previous_year_questions')
    .update({
      exam_cycle_id: payload.exam_cycle_id ?? null,
      exam_year: payload.exam_year,
      shift_label: payload.shift_label ?? null,
      question_paper_code: payload.question_paper_code ?? null,
      official_question_number: payload.official_question_number ?? null,
    })
    .eq('question_id', questionId);
  if (pyqErr) throw new Error(pyqErr.message);

  const { error: delOptErr } = await client
    .from('question_options')
    .delete()
    .eq('question_id', questionId);
  if (delOptErr) throw new Error(delOptErr.message);

  if (payload.options.length > 0) {
    const { error: optErr } = await client.from('question_options').insert(
      payload.options.map((opt, idx) => ({
        question_id: questionId,
        option_label: opt.option_label,
        option_text: opt.option_text,
        match_pair_key: opt.match_pair_key ?? null,
        is_correct: false,
        sort_order: idx + 1,
      })),
    );
    if (optErr) throw new Error(optErr.message);
  }

  const { error: keyErr } = await client.from('question_answer_keys').upsert(
    {
      question_id: questionId,
      correct_option_labels: payload.correct_option_labels,
      structured_answer: payload.structured_answer ?? {},
      explanation: payload.explanation ?? null,
      verified_answer_key: payload.verified_answer_key ?? null,
    },
    { onConflict: 'question_id' },
  );
  if (keyErr) throw new Error(keyErr.message);
}

export async function deletePyqRecord(questionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('questions').delete().eq('id', questionId);
  if (error) throw new Error(error.message);
}

export async function bulkCommitPyqImport(params: {
  paperId: string;
  subjectId?: string | null;
  unitId?: string | null;
  topicId?: string | null;
  items: PyqBulkItem[];
  createdBy: string | null;
}): Promise<{ importedCount: number; failedCount: number; errors: string[] }> {
  let importedCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (let idx = 0; idx < params.items.length; idx += 1) {
    const item = params.items[idx];
    try {
      await createPyqRecord({
        paper_id: params.paperId,
        subject_id: params.subjectId ?? null,
        unit_id: params.unitId ?? null,
        topic_id: params.topicId ?? null,
        exam_year: item.exam_year,
        shift_label: item.shift_label ?? null,
        question_paper_code: item.question_paper_code ?? null,
        official_question_number: item.official_question_number ?? null,
        question_type: item.question_type,
        stem: item.stem,
        secondary_stem: item.secondary_stem ?? null,
        difficulty_level: item.difficulty_level,
        marks: item.marks,
        negative_marks: item.negative_marks,
        language: item.language,
        source_reference: item.source_reference ?? null,
        verification_status: item.verification_status,
        status: 'draft',
        options: item.options,
        correct_option_labels: item.correct_option_labels,
        structured_answer: (item.structured_answer as Json) ?? {},
        explanation: item.explanation ?? null,
        created_by: params.createdBy,
      });
      importedCount += 1;
    } catch (err) {
      failedCount += 1;
      errors.push(
        `Row ${idx + 1} (${item.stem.slice(0, 32)}...): ${err instanceof Error ? err.message : 'Insert failed'}`,
      );
    }
  }

  return { importedCount, failedCount, errors };
}
