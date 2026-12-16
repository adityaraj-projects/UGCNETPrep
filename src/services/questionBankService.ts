import type { BankImportPreviewRow, PyqImportPreviewRow } from '../lib/pyqImport';
import { requireSupabase } from '../lib/supabase/client';
import type {
  ContentStatusDb,
  Database,
  Json,
  QuestionDifficultyDb,
  QuestionSourceTypeDb,
  QuestionTypeDb,
  VerificationStatusDb,
} from '../lib/supabase/types';
import {
  SAFE_OPTION_PUBLIC_COLS,
  SAFE_QUESTION_PUBLIC_COLS,
  type QuestionAnswerKeyRow,
  type QuestionOptionRow,
  type QuestionRow,
} from './pyqService';

export type QuestionBankRow = Database['public']['Tables']['question_banks']['Row'];
export type QuestionBankInsert = Database['public']['Tables']['question_banks']['Insert'];
export type QuestionImportJobRow = Database['public']['Tables']['question_import_jobs']['Row'];
export type QuestionImportErrorRow = Database['public']['Tables']['question_import_errors']['Row'];

export interface AdminBankQuestionRecord {
  question: QuestionRow;
  options: QuestionOptionRow[];
  answerKey: QuestionAnswerKeyRow | null;
}

export async function listQuestionBanks(): Promise<QuestionBankRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_banks')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createQuestionBank(payload: QuestionBankInsert): Promise<QuestionBankRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_banks')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listAdminBankQuestions(options?: {
  limit?: number;
  offset?: number;
}): Promise<AdminBankQuestionRecord[]> {
  const client = requireSupabase();
  const limit = options?.limit ?? 200;
  const offset = options?.offset ?? 0;

  const { data: questions, error: qErr } = await client
    .from('questions')
    .select(SAFE_QUESTION_PUBLIC_COLS)
    .order('updated_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (qErr) throw new Error(qErr.message);

  const qList = (questions ?? []).map((q) => ({ ...q, explanation: null }));
  const qIds = qList.map((q) => q.id);
  if (qIds.length === 0) return [];

  const [optRes, keyRes] = await Promise.all([
    client
      .from('question_options')
      .select(SAFE_OPTION_PUBLIC_COLS)
      .in('question_id', qIds)
      .order('sort_order', { ascending: true }),
    client.from('question_answer_keys').select('*').in('question_id', qIds),
  ]);

  if (optRes.error) throw new Error(optRes.error.message);
  if (keyRes.error) throw new Error(keyRes.error.message);

  const keyMap = new Map((keyRes.data ?? []).map((k) => [k.question_id, k]));
  const optMap = new Map<string, QuestionOptionRow[]>();
  for (const opt of optRes.data ?? []) {
    const keyRow = keyMap.get(opt.question_id);
    const pairs = (keyRow?.structured_answer as Record<string, unknown> | undefined)?.pairs as
      | Record<string, string>
      | undefined;
    const list = optMap.get(opt.question_id) ?? [];
    list.push({
      ...opt,
      match_pair_key: pairs?.[opt.option_label] ?? null,
      is_correct: false,
    });
    optMap.set(opt.question_id, list);
  }

  return qList.map((question) => ({
    question,
    options: optMap.get(question.id) ?? [],
    answerKey: keyMap.get(question.id) ?? null,
  }));
}

export interface SaveBankQuestionPayload {
  question_bank_id?: string | null;
  exam_cycle_id?: string | null;
  paper_id: string;
  subject_id?: string | null;
  unit_id?: string | null;
  topic_id?: string | null;
  subtopic_id?: string | null;
  source_type: QuestionSourceTypeDb;
  question_type: QuestionTypeDb;
  stem: string;
  secondary_stem?: string | null;
  difficulty_level: QuestionDifficultyDb;
  marks: number;
  negative_marks: number;
  evaluation_mode: 'all_or_nothing' | 'partial_credit';
  numerical_tolerance: number;
  language: string;
  source_reference?: string | null;
  verification_status: VerificationStatusDb;
  status: ContentStatusDb;
  options: { option_label: string; option_text: string; match_pair_key?: string | null }[];
  correct_option_labels: string[];
  structured_answer?: Json;
  explanation?: string | null;
  verified_answer_key?: string | null;
  duplicated_from_id?: string | null;
  created_by?: string | null;
}

export async function createBankQuestion(
  payload: SaveBankQuestionPayload,
): Promise<AdminBankQuestionRecord> {
  const client = requireSupabase();

  // Safety guard: never allow AI draft to auto-publish or masquerade as official_pyq
  const safeStatus: ContentStatusDb =
    payload.source_type === 'ai_generated_draft' && payload.status === 'published'
      ? 'review'
      : payload.status;

  const { data: qData, error: qErr } = await client
    .from('questions')
    .insert({
      question_bank_id: payload.question_bank_id ?? null,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      source_type: payload.source_type,
      question_type: payload.question_type,
      stem: payload.stem,
      secondary_stem: payload.secondary_stem ?? null,
      difficulty_level: payload.difficulty_level,
      marks: payload.marks,
      negative_marks: payload.negative_marks,
      evaluation_mode: payload.evaluation_mode,
      numerical_tolerance: payload.numerical_tolerance,
      duplicated_from_id: payload.duplicated_from_id ?? null,
      language: payload.language,
      explanation: null, // Protected inside question_answer_keys
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: safeStatus,
      created_by: payload.created_by ?? null,
    })
    .select(SAFE_QUESTION_PUBLIC_COLS)
    .single();
  if (qErr) throw new Error(qErr.message);

  let insertedOptions: QuestionOptionRow[] = [];
  if (payload.options.length > 0) {
    const { data: optData, error: optErr } = await client
      .from('question_options')
      .insert(
        payload.options.map((opt, idx) => ({
          question_id: qData.id,
          option_label: opt.option_label,
          option_text: opt.option_text,
          match_pair_key: opt.match_pair_key ?? null,
          is_correct: false,
          sort_order: idx + 1,
        })),
      )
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
    answerKey: keyData,
  };
}

export async function updateBankQuestion(
  questionId: string,
  payload: Omit<SaveBankQuestionPayload, 'created_by'>,
): Promise<void> {
  const client = requireSupabase();

  // ISSUE-14: Never allow editing an ai_generated_draft directly into 'published' without review/verification
  const safeStatus: ContentStatusDb =
    payload.source_type === 'ai_generated_draft' &&
    payload.status === 'published' &&
    payload.verification_status !== 'verified_official' &&
    payload.verification_status !== 'educational_guidance'
      ? 'review'
      : payload.status;

  const { error: qErr } = await client
    .from('questions')
    .update({
      question_bank_id: payload.question_bank_id ?? null,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      source_type: payload.source_type,
      question_type: payload.question_type,
      stem: payload.stem,
      secondary_stem: payload.secondary_stem ?? null,
      difficulty_level: payload.difficulty_level,
      marks: payload.marks,
      negative_marks: payload.negative_marks,
      evaluation_mode: payload.evaluation_mode,
      numerical_tolerance: payload.numerical_tolerance,
      language: payload.language,
      explanation: null,
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: safeStatus,
    })
    .eq('id', questionId);
  if (qErr) throw new Error(qErr.message);

  const { error: delErr } = await client
    .from('question_options')
    .delete()
    .eq('question_id', questionId);
  if (delErr) throw new Error(delErr.message);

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

export async function duplicateBankQuestion(
  record: AdminBankQuestionRecord,
  actorId: string | null,
): Promise<AdminBankQuestionRecord> {
  return createBankQuestion({
    question_bank_id: record.question.question_bank_id,
    exam_cycle_id: record.question.exam_cycle_id,
    paper_id: record.question.paper_id,
    subject_id: record.question.subject_id,
    unit_id: record.question.unit_id,
    topic_id: record.question.topic_id,
    subtopic_id: record.question.subtopic_id,
    source_type:
      record.question.source_type === 'official_pyq'
        ? 'curated_learning'
        : record.question.source_type,
    question_type: record.question.question_type,
    stem: `${record.question.stem} (Copy)`,
    secondary_stem: record.question.secondary_stem,
    difficulty_level: record.question.difficulty_level,
    marks: record.question.marks,
    negative_marks: record.question.negative_marks,
    evaluation_mode: record.question.evaluation_mode,
    numerical_tolerance: record.question.numerical_tolerance,
    duplicated_from_id: record.question.id,
    language: record.question.language,
    source_reference: record.question.source_reference,
    verification_status: record.question.verification_status,
    status: 'draft',
    options: record.options.map((o) => ({
      option_label: o.option_label,
      option_text: o.option_text,
      match_pair_key: o.match_pair_key,
    })),
    correct_option_labels: record.answerKey?.correct_option_labels ?? [],
    structured_answer: record.answerKey?.structured_answer ?? {},
    explanation: record.answerKey?.explanation ?? null,
    verified_answer_key: record.answerKey?.verified_answer_key ?? null,
    created_by: actorId,
  });
}

export async function updateQuestionStatus(
  questionId: string,
  status: ContentStatusDb,
  recordContext?: { sourceType: QuestionSourceTypeDb; verificationStatus: VerificationStatusDb },
): Promise<void> {
  if (
    status === 'published' &&
    recordContext?.sourceType === 'ai_generated_draft' &&
    recordContext.verificationStatus !== 'verified_official' &&
    recordContext.verificationStatus !== 'educational_guidance'
  ) {
    throw new Error(
      'AI-generated drafts must be reviewed and verified before they can be published.',
    );
  }
  const client = requireSupabase();
  const { error } = await client.from('questions').update({ status }).eq('id', questionId);
  if (error) throw new Error(error.message);
}

export async function deleteBankQuestion(questionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('questions').delete().eq('id', questionId);
  if (error) throw new Error(error.message);
}

export async function bulkImportBankQuestionsWithAudit(params: {
  actorId: string | null;
  format: 'csv' | 'json';
  paperId: string;
  sourceType: QuestionSourceTypeDb;
  previewRows: (BankImportPreviewRow | PyqImportPreviewRow)[];
}): Promise<{ jobId: string; importedCount: number; invalidCount: number; duplicateCount: number }> {
  const client = requireSupabase();
  const validRows = params.previewRows.filter((r) => r.status === 'valid' && r.parsed);
  const invalidRows = params.previewRows.filter((r) => r.status === 'invalid');
  const duplicateRows = params.previewRows.filter((r) => r.status === 'duplicate');
  const errorEntries = [...invalidRows, ...duplicateRows];

  // ISSUE-15: Execute atomic transactional import + audit logging via PostgreSQL RPC
  const { data, error } = await client.rpc('bulk_import_bank_questions', {
    p_target_paper_id: params.paperId,
    p_format: params.format,
    p_source_type: params.sourceType,
    p_total_rows: params.previewRows.length,
    p_valid_rows: validRows.map((r) => r.parsed!) as unknown as Json,
    p_duplicate_count: duplicateRows.length,
    p_invalid_count: invalidRows.length,
    p_error_rows: errorEntries.map((errRow) => ({
      row_number: errRow.rowNumber,
      row_summary: errRow.rawSummary,
      error_reason: errRow.errors.join(' | '),
    })) as unknown as Json,
  });

  if (error) throw new Error(error.message);
  const result = data as {
    job_id: string;
    imported_count: number;
    invalid_count: number;
    duplicate_count: number;
  };

  return {
    jobId: result.job_id,
    importedCount: result.imported_count,
    invalidCount: result.invalid_count,
    duplicateCount: result.duplicate_count,
  };
}

export async function listQuestionImportErrors(jobId: string): Promise<QuestionImportErrorRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_import_errors')
    .select('*')
    .eq('job_id', jobId)
    .order('row_number', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listQuestionImportJobs(): Promise<QuestionImportJobRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_import_jobs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(15);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function computeAdminQuestionBankAnalytics(
  records: AdminBankQuestionRecord[],
  papers: { id: string; title: string }[],
  subjects: { id: string; name: string }[],
  topics: { id: string; title: string }[],
) {
  const total = records.length;
  const published = records.filter((r) => r.question.status === 'published').length;
  const draft = records.filter((r) => r.question.status === 'draft').length;
  const verified = records.filter((r) => r.question.verification_status === 'verified_official').length;
  const awaitingVerification = total - verified;

  const countBy = (items: string[]) => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item, (map.get(item) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
  };

  const paperMap = new Map(papers.map((p) => [p.id, p.title]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const topicIdsCovered = new Set(records.map((r) => r.question.topic_id).filter(Boolean));

  return {
    total,
    published,
    draft,
    verified,
    awaitingVerification,
    byPaper: countBy(records.map((r) => paperMap.get(r.question.paper_id) ?? 'Unassigned Paper')),
    bySubject: countBy(
      records.map((r) =>
        r.question.subject_id ? (subjectMap.get(r.question.subject_id) ?? 'Subject') : 'General / Paper 1',
      ),
    ),
    byDifficulty: countBy(records.map((r) => r.question.difficulty_level)),
    byFormat: countBy(records.map((r) => r.question.question_type)),
    topicsCoveredCount: topicIdsCovered.size,
    totalTopicsCount: topics.length,
  };
}
