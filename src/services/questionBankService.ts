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
  deriveMatchRightLabels,
  type AdminQuestionRpcItem,
  type QuestionAnswerKeyRow,
  type QuestionOptionRow,
  type QuestionRow,
} from './pyqService';

function generateIdempotencyUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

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
  const { data, error } = await client.rpc('admin_create_question_bank', {
    p_paper_id: payload.paper_id,
    p_unit_id: payload.unit_id ?? null,
    p_title: payload.title,
    p_description: payload.description ?? null,
    p_status: payload.status ?? 'draft',
    p_idempotency_key: generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function listAdminBankQuestions(options?: {
  limit?: number;
  offset?: number;
  sourceType?: QuestionSourceTypeDb;
  paperId?: string;
  status?: ContentStatusDb;
}): Promise<AdminBankQuestionRecord[]> {
  const client = requireSupabase();
  const requestedLimit = Math.max(1, options?.limit ?? 200);
  const startOffset = Math.max(0, options?.offset ?? 0);
  const rpcItems: AdminQuestionRpcItem[] = [];

  // Enforce PROP-LIM-01 (max 200 per RPC call) while allowing callers to paginate cleanly
  let fetched = 0;
  while (fetched < requestedLimit) {
    const batchLimit = Math.min(200, requestedLimit - fetched);
    const { data, error } = await client.rpc('admin_list_questions_with_keys', {
      p_source_type: options?.sourceType ?? null,
      p_paper_id: options?.paperId ?? null,
      p_status: options?.status ?? null,
      p_question_ids: null,
      p_limit: batchLimit,
      p_offset: startOffset + fetched,
    });
    if (error) throw new Error(error.message);
    const batch = Array.isArray(data) ? (data as unknown as AdminQuestionRpcItem[]) : [];
    rpcItems.push(...batch);
    fetched += batch.length;
    if (batch.length < batchLimit) break;
  }

  return rpcItems.map((item) => {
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
    const optionsList: QuestionOptionRow[] = (item.options ?? []).map((opt) => ({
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
    return { question, options: optionsList, answerKey };
  });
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

function buildBankBundleArgs(
  questionId: string | null,
  payload: Omit<SaveBankQuestionPayload, 'created_by'>,
  safeStatus: ContentStatusDb,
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
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: safeStatus,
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
    p_pyq: null,
    p_idempotency_key: generateIdempotencyUuid(),
  };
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

  const { data, error } = await client.rpc(
    'admin_save_question_bundle',
    buildBankBundleArgs(null, payload, safeStatus),
  );
  if (error) throw new Error(error.message);

  const res = data as { question_id: string; status: ContentStatusDb };
  const questionId = res.question_id;
  const nowIso = new Date().toISOString();

  return {
    question: {
      id: questionId,
      question_bank_id: payload.question_bank_id ?? null,
      exam_cycle_id: payload.exam_cycle_id ?? null,
      paper_id: payload.paper_id,
      subject_id: payload.subject_id ?? null,
      unit_id: payload.unit_id ?? null,
      topic_id: payload.topic_id ?? null,
      subtopic_id: payload.subtopic_id ?? null,
      question_type: payload.question_type,
      source_type: payload.source_type,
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
      evaluation_mode: payload.evaluation_mode,
      numerical_tolerance: payload.numerical_tolerance,
      explanation: null,
      duplicated_from_id: payload.duplicated_from_id ?? null,
      language: payload.language,
      source_reference: payload.source_reference ?? null,
      verification_status: payload.verification_status,
      status: res.status ?? safeStatus,
      created_by: payload.created_by ?? null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    options: payload.options.map((opt, idx) => ({
      id: `${questionId}-opt-${idx + 1}`,
      question_id: questionId,
      option_label: opt.option_label,
      option_text: opt.option_text,
      match_pair_key:
        (payload.structured_answer as Record<string, Record<string, string>> | undefined)?.pairs?.[
          opt.option_label
        ] ?? opt.match_pair_key ?? null,
      is_correct: false,
      sort_order: idx + 1,
      created_at: nowIso,
      updated_at: nowIso,
    })),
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

  const { error } = await client.rpc(
    'admin_save_question_bundle',
    buildBankBundleArgs(questionId, payload, safeStatus),
  );
  if (error) throw new Error(error.message);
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
  const { error } = await client.rpc('admin_set_question_status', {
    p_question_id: questionId,
    p_status: status,
    p_verification_status: recordContext?.verificationStatus ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function deleteBankQuestion(questionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_archive_question', {
    p_question_id: questionId,
  });
  if (error) throw new Error(error.message);
}

export async function bulkImportBankQuestionsWithAudit(params: {
  actorId: string | null;
  format: 'csv' | 'json';
  paperId: string;
  sourceType: QuestionSourceTypeDb;
  previewRows: (BankImportPreviewRow | PyqImportPreviewRow)[];
  batchId?: string;
}): Promise<{ jobId: string; importedCount: number; invalidCount: number; duplicateCount: number }> {
  const client = requireSupabase();
  const validRows = params.previewRows.filter((r) => r.status === 'valid' && r.parsed);
  const invalidRows = params.previewRows.filter((r) => r.status === 'invalid');
  const duplicateRows = params.previewRows.filter((r) => r.status === 'duplicate');

  const formattedRows = validRows.map((row) => {
    const p = row.parsed!;
    const rightLabels =
      p.question_type === 'match_following'
        ? deriveMatchRightLabels(p.options, p.structured_answer as Json)
        : undefined;
    const baseStruct =
      p.structured_answer && typeof p.structured_answer === 'object'
        ? { ...(p.structured_answer as Record<string, unknown>) }
        : {};
    if (rightLabels && rightLabels.length > 0 && !Array.isArray(baseStruct.right_labels)) {
      baseStruct.right_labels = rightLabels;
    }
    return {
      source_row_number: row.rowNumber,
      question: {
        paper_id: params.paperId,
        question_type: p.question_type,
        source_type: params.sourceType,
        stem: p.stem,
        secondary_stem: p.secondary_stem ?? null,
        difficulty_level: p.difficulty_level,
        marks: p.marks,
        negative_marks: p.negative_marks,
        evaluation_mode: 'evaluation_mode' in p ? p.evaluation_mode : 'all_or_nothing',
        numerical_tolerance: 'numerical_tolerance' in p ? p.numerical_tolerance : 0,
        language: p.language,
        source_reference: p.source_reference ?? null,
        verification_status: p.verification_status,
        status: 'draft',
        ...(rightLabels && rightLabels.length > 0 ? { match_right_labels: rightLabels } : {}),
      },
      options: p.options.map((o, oIdx) => ({
        option_label: o.option_label,
        option_text: o.option_text,
        sort_order: oIdx + 1,
      })),
      answer_key: {
        correct_option_labels: p.correct_option_labels,
        structured_answer: baseStruct,
        ...(rightLabels && rightLabels.length > 0 ? { right_labels: rightLabels } : {}),
        explanation: p.explanation ?? null,
      },
    };
  });

  const { data, error } = await client.rpc('bulk_import_bank_questions', {
    p_batch_id: params.batchId ?? generateIdempotencyUuid(),
    p_target_paper_id: params.paperId,
    p_format: params.format,
    p_source_type: params.sourceType,
    p_rows: formattedRows as unknown as Json,
    p_duplicate_count: duplicateRows.length,
    p_invalid_count: invalidRows.length,
    p_error_rows: invalidRows.map((errRow) => ({
      row_number: errRow.rowNumber,
      row_summary: errRow.rawSummary,
      error_reason: errRow.errors.join(' | '),
    })) as unknown as Json,
    p_duplicate_rows: duplicateRows.map((dupRow) => ({
      row_number: dupRow.rowNumber,
      row_summary: dupRow.rawSummary,
      error_reason: dupRow.errors.join(' | ') || 'Client precheck skipped duplicate',
    })) as unknown as Json,
    p_allow_mixed_papers: false,
  });

  if (error) throw new Error(error.message);
  const result = data as {
    job_id: string;
    imported_count: number;
    server_failed_count?: number;
    server_duplicate_count?: number;
    client_precheck_invalid_rows?: number;
    client_precheck_duplicate_rows?: number;
  };

  return {
    jobId: result.job_id,
    importedCount: result.imported_count,
    invalidCount: (result.server_failed_count ?? 0) + (result.client_precheck_invalid_rows ?? invalidRows.length),
    duplicateCount:
      (result.server_duplicate_count ?? 0) + (result.client_precheck_duplicate_rows ?? duplicateRows.length),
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
