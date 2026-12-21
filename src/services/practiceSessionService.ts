import type { PracticeAnswerMetricRow } from '../lib/practiceAnalytics';
import { createExamPaperCodeMap, formatPaperDisplayLabel, type ExamPaperCode } from '../lib/examPaper';
import { resolvePracticeEventTimestampIso } from '../lib/studentDashboard';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type {
  Database,
  Json,
  PracticeModeDb,
  QuestionDifficultyDb,
  QuestionSourceTypeDb,
  QuestionTypeDb,
} from '../lib/supabase/types';
import type { SafeQuestionOption } from './pyqService';

export type PracticeSessionRow = Database['public']['Tables']['practice_sessions']['Row'];
export type PracticeSessionAnswerRow =
  Database['public']['Tables']['practice_session_answers']['Row'];
export type QuestionBookmarkRow = Database['public']['Tables']['question_bookmarks']['Row'];
export type StudentPracticePrefsRow =
  Database['public']['Tables']['student_practice_preferences']['Row'];

export interface SafePracticeQuestion {
  id: string;
  paper_id: string;
  subject_id: string | null;
  unit_id: string | null;
  topic_id: string | null;
  subtopic_id: string | null;
  question_type: QuestionTypeDb;
  source_type: QuestionSourceTypeDb;
  stem: string;
  secondary_stem: string | null;
  passage_text: string | null;
  difficulty_level: QuestionDifficultyDb;
  marks: number;
  negative_marks: number;
  evaluation_mode: 'all_or_nothing' | 'partial_credit';
  numerical_tolerance: number;
  language: string;
  source_reference: string | null;
  options: SafeQuestionOption[];
}

export interface PracticeReviewItem {
  question_id: string;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

export interface PracticeSessionConfigInput {
  userId: string;
  mode: PracticeModeDb;
  title: string;
  paperId?: string | null;
  unitIds?: string[];
  topicIds?: string[];
  subtopicId?: string | null;
  difficulty?: string;
  sourceType?: string;
  formats?: string[];
  questionCount: number;
  isTimed: boolean;
  timeLimitSeconds?: number | null;
  revealPolicy: 'immediate' | 'on_submit';
  revisionCandidateIds?: string[];
}

const SAFE_QUESTION_COLUMNS =
  'id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, difficulty_level, marks, negative_marks, evaluation_mode, numerical_tolerance, language, source_reference';

export async function createPracticeSession(
  input: PracticeSessionConfigInput,
): Promise<PracticeSessionRow> {
  const client = requireSupabase();

  let query = client
    .from('questions')
    .select(SAFE_QUESTION_COLUMNS)
    .eq('status', 'published');

  if (input.paperId) query = query.eq('paper_id', input.paperId);
  if (input.unitIds && input.unitIds.length > 0) query = query.in('unit_id', input.unitIds);
  if (input.topicIds && input.topicIds.length > 0) query = query.in('topic_id', input.topicIds);
  if (input.subtopicId) query = query.eq('subtopic_id', input.subtopicId);
  if (input.difficulty && input.difficulty !== 'all') {
    query = query.eq('difficulty_level', input.difficulty as QuestionDifficultyDb);
  }
  if (input.sourceType && input.sourceType !== 'all') {
    query = query.eq('source_type', input.sourceType as QuestionSourceTypeDb);
  }
  if (input.formats && input.formats.length > 0) {
    query = query.in('question_type', input.formats as QuestionTypeDb[]);
  }
  if (input.mode === 'revision' && input.revisionCandidateIds) {
    if (input.revisionCandidateIds.length === 0) {
      throw new Error('No revision, incorrect, or bookmarked questions available yet.');
    }
    query = query.in('id', input.revisionCandidateIds);
  }

  const { data: candidates, error: qErr } = await query.limit(input.questionCount * 3);
  if (qErr) throw new Error(qErr.message);

  const uniqueById = new Map((candidates ?? []).map((q) => [q.id, q]));
  const selected = Array.from(uniqueById.values()).slice(0, input.questionCount);

  if (selected.length === 0) {
    throw new Error('No published questions match your selected filters.');
  }

  const maxMarks = selected.reduce((sum, q) => sum + Number(q.marks ?? 2), 0);
  const now = new Date();
  const expiresAt =
    input.isTimed && input.timeLimitSeconds
      ? new Date(now.getTime() + input.timeLimitSeconds * 1000).toISOString()
      : null;

  const { data: session, error: sErr } = await client
    .from('practice_sessions')
    .insert({
      user_id: input.userId,
      practice_mode: input.mode,
      title: input.title,
      config: {
        paperId: input.paperId ?? null,
        unitIds: input.unitIds ?? [],
        topicIds: input.topicIds ?? [],
        difficulty: input.difficulty ?? 'all',
        formats: input.formats ?? [],
      } as Json,
      reveal_policy: input.revealPolicy,
      is_timed: input.isTimed,
      time_limit_seconds: input.isTimed ? (input.timeLimitSeconds ?? null) : null,
      expires_at: expiresAt,
      status: 'active',
      total_questions: selected.length,
      unattempted_count: selected.length,
      max_marks: maxMarks,
    })
    .select('*')
    .single();
  if (sErr) throw new Error(sErr.message);

  const { error: linkErr } = await client.from('practice_session_questions').insert(
    selected.map((q, idx) => ({
      session_id: session.id,
      question_id: q.id,
      sort_order: idx + 1,
    })),
  );
  if (linkErr) throw new Error(linkErr.message);

  return session;
}

export async function fetchPracticeSessionDetail(sessionId: string): Promise<{
  session: PracticeSessionRow;
  questions: SafePracticeQuestion[];
  answers: PracticeSessionAnswerRow[];
  questionReviewFlags: Record<string, boolean>;
}> {
  const client = requireSupabase();

  const [sessionRes, linksRes, answersRes] = await Promise.all([
    client.from('practice_sessions').select('*').eq('id', sessionId).single(),
    client
      .from('practice_session_questions')
      .select('*')
      .eq('session_id', sessionId)
      .order('sort_order', { ascending: true }),
    client.from('practice_session_answers').select('*').eq('session_id', sessionId),
  ]);

  if (sessionRes.error) throw new Error(sessionRes.error.message);
  if (linksRes.error) throw new Error(linksRes.error.message);
  if (answersRes.error) throw new Error(answersRes.error.message);

  const questionReviewFlags: Record<string, boolean> = {};
  for (const link of linksRes.data ?? []) {
    if (link.is_marked_for_review) {
      questionReviewFlags[link.question_id] = true;
    }
  }
  for (const ans of answersRes.data ?? []) {
    questionReviewFlags[ans.question_id] =
      Boolean(ans.is_marked_for_review) || Boolean(questionReviewFlags[ans.question_id]);
  }

  const qIds = (linksRes.data ?? []).map((l) => l.question_id);
  if (qIds.length === 0) {
    return {
      session: sessionRes.data,
      questions: [],
      answers: answersRes.data ?? [],
      questionReviewFlags,
    };
  }

  const [qRes, optRes] = await Promise.all([
    client.from('questions').select(SAFE_QUESTION_COLUMNS).in('id', qIds),
    client
      .from('question_options')
      .select('id, question_id, option_label, option_text, sort_order')
      .in('question_id', qIds)
      .order('sort_order', { ascending: true }),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (optRes.error) throw new Error(optRes.error.message);

  const optMap = new Map<string, SafeQuestionOption[]>();
  for (const opt of optRes.data ?? []) {
    const arr = optMap.get(opt.question_id) ?? [];
    arr.push({ ...opt, match_pair_key: null });
    optMap.set(opt.question_id, arr);
  }

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const orderedQuestions: SafePracticeQuestion[] = (linksRes.data ?? [])
    .map((link) => qMap.get(link.question_id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => ({
      ...(q as Omit<SafePracticeQuestion, 'options'>),
      options: optMap.get(q.id) ?? [],
    }));

  return {
    session: sessionRes.data,
    questions: orderedQuestions,
    answers: answersRes.data ?? [],
    questionReviewFlags,
  };
}

export async function savePracticeAnswerRpc(params: {
  sessionId: string;
  questionId: string;
  submittedAnswer: Json;
  isAnswered: boolean;
  isMarkedForReview: boolean;
  responseTimeSeconds?: number;
}) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('save_practice_answer', {
    p_session_id: params.sessionId,
    p_question_id: params.questionId,
    p_submitted_answer: params.submittedAnswer,
    p_is_answered: params.isAnswered,
    p_is_marked_for_review: params.isMarkedForReview,
    p_response_time_seconds: params.responseTimeSeconds ?? 0,
  });
  if (error) throw new Error(error.message);
  return data;
}

// ISSUE-9: Server-authoritative pause/resume via SECURITY DEFINER RPCs (no client clock manipulation)
export async function pausePracticeSession(sessionId: string): Promise<PracticeSessionRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('pause_practice_session', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function resumePracticeSession(
  sessionOrId: PracticeSessionRow | string,
): Promise<PracticeSessionRow> {
  const client = requireSupabase();
  const sessionId = typeof sessionOrId === 'string' ? sessionOrId : sessionOrId.id;
  const { data, error } = await client.rpc('resume_practice_session', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitPracticeSessionRpc(sessionId: string, elapsedSeconds = 0) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_practice_session', {
    p_session_id: sessionId,
    p_elapsed_seconds: elapsedSeconds,
  });
  if (error) throw new Error(error.message);
  return data as unknown as {
    session_id: string;
    already_submitted: boolean;
    total_questions: number;
    attempted_count: number;
    correct_count: number;
    incorrect_count: number;
    unattempted_count: number;
    marks_obtained: number;
    max_marks: number;
    accuracy_pct: number;
  };
}

export async function fetchPracticeSessionReviewRpc(
  sessionId: string,
): Promise<PracticeReviewItem[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_practice_session_review', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as PracticeReviewItem[];
}

export async function listStudentPracticeSessions(userId: string): Promise<PracticeSessionRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('practice_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listStudentPracticeAnswersWithMeta(
  userId: string,
): Promise<PracticeAnswerMetricRow[]> {
  const client = requireSupabase();

  // ISSUE-12: Explicitly restrict analytics to finalized (submitted or expired) sessions
  const { data: validSessions, error: sessErr } = await client
    .from('practice_sessions')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['submitted', 'expired']);
  if (sessErr) throw new Error(sessErr.message);

  const validSessionIds = (validSessions ?? []).map((s) => s.id);
  if (validSessionIds.length === 0) return [];

  const { data: answers, error: ansErr } = await client
    .from('practice_session_answers')
    .select(SAFE_PRACTICE_ANSWER_METRIC_COLS)
    .eq('user_id', userId)
    .in('session_id', validSessionIds)
    .eq('is_answered', true)
    .not('is_correct', 'is', null);
  if (ansErr) throw new Error(ansErr.message);

  const list = answers ?? [];
  const qIds = Array.from(new Set(list.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [qRes, papersRes, unitsRes, topicsRes] = await Promise.all([
    client
      .from('questions')
      .select('id, paper_id, unit_id, topic_id, difficulty_level, question_type, marks')
      .in('id', qIds),
    client.from('papers').select('id, paper_number'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (papersRes.error) throw new Error(papersRes.error.message);
  if (unitsRes.error) throw new Error(unitsRes.error.message);
  if (topicsRes.error) throw new Error(topicsRes.error.message);
  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const paperCodeMap = createExamPaperCodeMap(papersRes.data ?? []);
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return list
    .map((ans): PracticeAnswerMetricRow | null => {
      const q = qMap.get(ans.question_id);
      const answeredAtMs =
        typeof ans.answered_at === 'string' ? Date.parse(ans.answered_at) : Number.NaN;
      if (!q || !Number.isFinite(answeredAtMs)) return null;
      return {
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperCode: paperCodeMap.get(q.paper_id) ?? null,
        paperLabel: formatPaperDisplayLabel(paperCodeMap.get(q.paper_id)),
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        difficulty: q.difficulty_level,
        questionType: q.question_type,
        isCorrect: Boolean(ans.is_correct),
        marksAwarded: Number(ans.marks_awarded ?? 0),
        maxMarks: Number(q.marks ?? 2),
        answeredAt: new Date(answeredAtMs).toISOString(),
      } satisfies PracticeAnswerMetricRow;
    })
    .filter((row): row is PracticeAnswerMetricRow => Boolean(row));
}

export async function listQuestionBookmarks(userId: string): Promise<QuestionBookmarkRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_bookmarks')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertQuestionBookmark(params: {
  userId: string;
  questionId: string;
  isBookmarked?: boolean;
  isDifficultFlagged?: boolean;
  inRevisionList?: boolean;
  personalNote?: string | null;
}): Promise<QuestionBookmarkRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_bookmarks')
    .upsert(
      {
        user_id: params.userId,
        question_id: params.questionId,
        is_bookmarked: params.isBookmarked ?? true,
        is_difficult_flagged: params.isDifficultFlagged ?? false,
        in_revision_list: params.inRevisionList ?? false,
        personal_note: params.personalNote ?? null,
      },
      { onConflict: 'user_id,question_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchStudentPracticePreferences(
  userId: string,
): Promise<StudentPracticePrefsRow | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('student_practice_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertStudentPracticePreferences(
  userId: string,
  updates: {
    daily_question_target?: number;
    preferred_reveal_policy?: 'immediate' | 'on_submit';
    preferred_difficulty?: 'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf';
  },
): Promise<StudentPracticePrefsRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('student_practice_preferences')
    .upsert({ user_id: userId, ...updates }, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export const SAFE_PRACTICE_SESSION_SUMMARY_COLS =
  'id, status, submitted_at, expires_at, started_at';
export const SAFE_PRACTICE_ANSWER_SUMMARY_COLS =
  'session_id, question_id, is_correct, answered_at';
export const SAFE_PRACTICE_ANSWER_METRIC_COLS =
  'question_id, is_correct, marks_awarded, answered_at';

export interface StudentPracticeSummaryMeta {
  sessionsCount: number;
  activeSessionId: string | null;
  answers: Array<{
    sessionId: string;
    sessionStatus: string;
    questionId: string;
    paperId: string;
    paperCode: ExamPaperCode | null;
    paperLabel: string;
    unitId: string | null;
    unitLabel: string | null;
    topicId: string | null;
    topicLabel: string | null;
    isCorrect: boolean;
    answeredAt: string | null;
    submittedAt: string | null;
    expiresAt: string | null;
  }>;
}

export async function listStudentPracticeSummaryMeta(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentPracticeSummaryMeta> {
  const client = requireSupabase();

  const [finalizedSessions, activeRes] = await Promise.all([
    fetchAllPaginatedRows<{
      id: string;
      status: string;
      submitted_at: string | null;
      expires_at: string | null;
      started_at: string;
    }>(
      async (offset, limit, abortSignal) => {
        let query = client
          .from('practice_sessions')
          .select(SAFE_PRACTICE_SESSION_SUMMARY_COLS, { count: 'exact' })
          .eq('user_id', userId)
          .in('status', ['submitted', 'expired'])
          .order('started_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, count, error } = await query;
        if (error) throw new Error(error.message);
        return {
          rows: (data ?? []) as Array<{
            id: string;
            status: string;
            submitted_at: string | null;
            expires_at: string | null;
            started_at: string;
          }>,
          count,
        };
      },
      { signal },
    ),
    client
      .from('practice_sessions')
      .select('id')
      .eq('user_id', userId)
      .in('status', ['active', 'paused'])
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (activeRes.error) throw new Error(activeRes.error.message);
  const activeSessionId = activeRes.data?.id ?? null;

  if (finalizedSessions.length === 0) {
    return { sessionsCount: 0, activeSessionId, answers: [] };
  }

  const sessionMap = new Map(finalizedSessions.map((s) => [s.id, s]));
  const sessionIds = finalizedSessions.map((s) => s.id);

  const rawAnswers = await runChunkedInQuery<{
    session_id: string;
    question_id: string;
    is_correct: boolean | null;
    answered_at: string | null;
  }>(
    sessionIds,
    async (chunk, abortSignal) => {
      let query = client
        .from('practice_session_answers')
        .select(SAFE_PRACTICE_ANSWER_SUMMARY_COLS)
        .eq('user_id', userId)
        .in('session_id', chunk)
        .eq('is_answered', true)
        .not('is_correct', 'is', null);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<{
        session_id: string;
        question_id: string;
        is_correct: boolean | null;
        answered_at: string | null;
      }>;
    },
    { signal },
  );

  const qIds = Array.from(new Set(rawAnswers.map((a) => a.question_id)));
  if (qIds.length === 0) {
    return { sessionsCount: finalizedSessions.length, activeSessionId, answers: [] };
  }

  const [questions, papersRes, unitsRes, topicsRes] = await Promise.all([
    runChunkedInQuery<{
      id: string;
      paper_id: string;
      unit_id: string | null;
      topic_id: string | null;
    }>(
      qIds,
      async (chunk, abortSignal) => {
        let query = client
          .from('questions')
          .select('id, paper_id, unit_id, topic_id')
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
        }>;
      },
      { signal },
    ),
    client.from('papers').select('id, paper_number'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);

  if (papersRes.error) throw new Error(papersRes.error.message);
  if (unitsRes.error) throw new Error(unitsRes.error.message);
  if (topicsRes.error) throw new Error(topicsRes.error.message);

  const qMap = new Map(questions.map((q) => [q.id, q]));
  const paperCodeMap = createExamPaperCodeMap(papersRes.data ?? []);
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  const answers = rawAnswers
    .map((ans) => {
      const q = qMap.get(ans.question_id);
      const session = sessionMap.get(ans.session_id);
      if (!q || !session) return null;
      // Validate authoritative timestamp strictly per R5-06 (never fallback to updated_at).
      const resolvedTs = resolvePracticeEventTimestampIso({
        sessionStatus: session.status,
        answeredAt: ans.answered_at,
        submittedAt: session.submitted_at,
        expiresAt: session.expires_at,
      });
      if (!resolvedTs) return null;
      return {
        sessionId: ans.session_id,
        sessionStatus: session.status,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperCode: paperCodeMap.get(q.paper_id) ?? null,
        paperLabel: formatPaperDisplayLabel(paperCodeMap.get(q.paper_id)),
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        isCorrect: Boolean(ans.is_correct),
        answeredAt: ans.answered_at,
        submittedAt: session.submitted_at,
        expiresAt: session.expires_at,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  return {
    sessionsCount: finalizedSessions.length,
    activeSessionId,
    answers,
  };
}
