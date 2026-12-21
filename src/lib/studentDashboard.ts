import {
  MIN_ATTEMPTS_FOR_WEAK_TOPIC,
  WEAK_TOPIC_ACCURACY_THRESHOLD_PCT,
} from './practiceAnalytics';
import { formatPaperDisplayLabel } from './examPaper';
import { dedupeLatestPyqAttempts, type PyqAttemptCandidate } from './pyqAttemptIdentity';
import type { ExamPaperCode } from './examPaper';
import type {
  ContinueLearningItem,
  MockTestResultSummary,
  NotificationItem,
  TopicStatus,
  UserProfile,
  VerificationStatus,
  WeakTopicItem,
} from '../types/domain';

export { dedupeLatestPyqAttempts } from './pyqAttemptIdentity';
export type { PyqAttemptCandidate } from './pyqAttemptIdentity';

export {
  createExamPaperCodeMap,
  formatPaperDisplayLabel,
  resolveExamPaperCode,
  resolveExamPaperNumber,
} from './examPaper';
export type { ExamPaperCode } from './examPaper';

export interface AccuracyTrendPoint {
  session: string;
  paper1: number | null;
  paper2: number | null;
}

export type AuthSessionMode = 'unknown' | 'demo' | 'live' | 'unavailable';

export function resolveAuthSessionMode(params: {
  authLoading: boolean;
  isSupabaseConfigured: boolean;
  isSupabaseReachable?: boolean;
  user: Pick<UserProfile, 'id' | 'isDemo'> | null;
}): AuthSessionMode {
  if (params.authLoading || !params.user) {
    return 'unknown';
  }
  if (params.user.isDemo) {
    return 'demo';
  }
  if (!params.isSupabaseConfigured || params.isSupabaseReachable === false) {
    return 'unavailable';
  }
  return 'live';
}

export function isNotificationActiveForStudent(
  row: {
    content_status?: string | null;
    target_audience?: string | null;
    scheduled_for?: string | null;
    expires_at?: string | null;
  },
  nowMs = Date.now(),
): boolean {
  if (row.content_status !== undefined && row.content_status !== 'published') {
    return false;
  }
  if (row.target_audience !== undefined && row.target_audience !== 'all_students') {
    return false;
  }
  if (row.scheduled_for !== undefined && row.scheduled_for !== null) {
    const scheduledMs = Date.parse(row.scheduled_for);
    if (!Number.isFinite(scheduledMs) || scheduledMs > nowMs) {
      return false;
    }
  }
  if (row.expires_at !== undefined && row.expires_at !== null) {
    const expiresMs = Date.parse(row.expires_at);
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
      return false;
    }
  }
  return true;
}

export function mapNotificationsForStudentDisplay(params: {
  rows: Array<{
    id: string;
    title: string;
    message: string;
    category: NotificationItem['category'];
    verification_status: VerificationStatus;
    source_name?: string | null;
    created_at: string;
    content_status?: string | null;
    target_audience?: string | null;
    scheduled_for?: string | null;
    expires_at?: string | null;
  }>;
  readMap: Map<string, boolean>;
  userId?: string;
  isDemo?: boolean;
  nowMs?: number;
}): { items: NotificationItem[]; unreadCount: number } {
  const nowMs = params.nowMs ?? Date.now();
  const activeRows = params.rows.filter((row) => isNotificationActiveForStudent(row, nowMs));

  const items: NotificationItem[] = activeRows.map((row) => {
    const isRead = params.readMap.get(row.id) ?? false;
    return {
      id: row.id,
      title: row.title,
      message: row.message,
      category: row.category,
      timestampLabel: row.created_at.slice(0, 10),
      unread: !isRead,
      verificationStatus: row.verification_status,
      sourceLabel: row.source_name ?? 'NETPrep Editorial',
    };
  });

  const unreadCount = items.filter((item) => item.unread).length;
  return { items, unreadCount };
}

export function parseValidMockPercentage(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 100) return null;
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
    return Math.round(parsed);
  }
  return null;
}

export function getAuthoritativeMockQuestionCount(params: {
  correctCount: unknown;
  incorrectCount: unknown;
  unattemptedCount: unknown;
  sectionBreakdown?: unknown;
}): number | null {
  const { correctCount, incorrectCount, unattemptedCount, sectionBreakdown } = params;
  if (
    typeof correctCount !== 'number' ||
    typeof incorrectCount !== 'number' ||
    typeof unattemptedCount !== 'number'
  ) {
    return null;
  }
  if (
    !Number.isSafeInteger(correctCount) ||
    !Number.isSafeInteger(incorrectCount) ||
    !Number.isSafeInteger(unattemptedCount) ||
    correctCount < 0 ||
    incorrectCount < 0 ||
    unattemptedCount < 0
  ) {
    return null;
  }

  const total = correctCount + incorrectCount + unattemptedCount;
  if (!Number.isSafeInteger(total)) {
    return null;
  }

  if (Array.isArray(sectionBreakdown) && sectionBreakdown.length > 0) {
    let sectionQuestionSum = 0;
    let sawAuthoritativeSectionTotal = false;

    for (const rawSection of sectionBreakdown) {
      if (!rawSection || typeof rawSection !== 'object') {
        return null;
      }
      const sec = rawSection as Record<string, unknown>;
      const explicitCount = sec.total_questions ?? sec.question_count ?? sec.questionCount;
      if (explicitCount !== undefined) {
        if (
          typeof explicitCount !== 'number' ||
          !Number.isSafeInteger(explicitCount) ||
          explicitCount < 0
        ) {
          return null;
        }
        sectionQuestionSum += explicitCount;
        sawAuthoritativeSectionTotal = true;
      } else if (
        sec.correct !== undefined ||
        sec.incorrect !== undefined ||
        sec.unattempted !== undefined
      ) {
        const sc = sec.correct ?? 0;
        const si = sec.incorrect ?? 0;
        const su = sec.unattempted ?? 0;
        if (
          typeof sc !== 'number' ||
          typeof si !== 'number' ||
          typeof su !== 'number' ||
          !Number.isSafeInteger(sc) ||
          !Number.isSafeInteger(si) ||
          !Number.isSafeInteger(su) ||
          sc < 0 ||
          si < 0 ||
          su < 0
        ) {
          return null;
        }
        sectionQuestionSum += sc + si + su;
        sawAuthoritativeSectionTotal = true;
      }
    }

    if (sawAuthoritativeSectionTotal && sectionQuestionSum !== total) {
      return null;
    }
  }

  return total;
}

export function resolvePracticeEventTimestampIso(params: {
  sessionStatus?: string | null;
  answeredAt?: string | null;
  submittedAt?: string | null;
  expiresAt?: string | null;
}): string | null {
  if (params.answeredAt) {
    const ms = Date.parse(params.answeredAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  if (params.sessionStatus === 'submitted' && params.submittedAt) {
    const ms = Date.parse(params.submittedAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  if (params.sessionStatus === 'expired' && params.expiresAt) {
    const ms = Date.parse(params.expiresAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return null;
}

export interface FinalizedAnswerEvent {
  sourceEventKey: string;
  source: 'pyq' | 'practice' | 'mock';
  questionId: string;
  paperCode: ExamPaperCode | null;
  topicId: string | null;
  topicLabel: string | null;
  unitId: string | null;
  unitLabel: string | null;
  isCorrect: boolean;
  timestampIso: string;
}

export function buildFinalizedAnswerEvents(params: {
  pyqAttempts: Array<PyqAttemptCandidate>;
  practiceAnswers: Array<{
    sessionId: string;
    sessionStatus: string;
    questionId: string;
    paperCode: ExamPaperCode | null;
    topicId: string | null;
    topicLabel: string | null;
    unitId: string | null;
    unitLabel: string | null;
    isCorrect: boolean;
    answeredAt?: string | null;
    submittedAt?: string | null;
    expiresAt?: string | null;
  }>;
  mockAnswers: Array<{
    attemptId: string;
    attemptStatus: string;
    testMode?: string | null;
    questionId: string;
    paperCode: ExamPaperCode | null;
    topicId: string | null;
    topicLabel: string | null;
    unitId: string | null;
    unitLabel: string | null;
    isCorrect: boolean;
    timestampIso?: string | null;
  }>;
  pyqMetaByQuestionId: Map<
    string,
    {
      paperCode: ExamPaperCode | null;
      topicId: string | null;
      topicLabel: string | null;
      unitId: string | null;
      unitLabel: string | null;
    }
  >;
}): FinalizedAnswerEvent[] {
  const seenKeys = new Set<string>();
  const events: FinalizedAnswerEvent[] = [];

  // P70-IR-04: Canonical PYQ key pyq:${questionId} retaining only latest (attempted_at DESC, id DESC) attempt.
  for (const pyq of dedupeLatestPyqAttempts(params.pyqAttempts)) {
    const key = `pyq:${pyq.question_id}`;
    if (seenKeys.has(key)) continue;
    const ms = Date.parse(pyq.attempted_at);
    if (!Number.isFinite(ms)) continue;
    seenKeys.add(key);
    const meta = params.pyqMetaByQuestionId.get(pyq.question_id);
    events.push({
      sourceEventKey: key,
      source: 'pyq',
      questionId: pyq.question_id,
      paperCode: meta?.paperCode ?? null,
      topicId: meta?.topicId ?? null,
      topicLabel: meta?.topicLabel ?? null,
      unitId: meta?.unitId ?? null,
      unitLabel: meta?.unitLabel ?? null,
      isCorrect: Boolean(pyq.is_correct),
      timestampIso: new Date(ms).toISOString(),
    });
  }

  for (const pa of params.practiceAnswers) {
    if (
      pa.sessionStatus !== 'submitted' &&
      pa.sessionStatus !== 'expired' &&
      pa.sessionStatus !== 'completed'
    ) {
      continue;
    }
    const ts = resolvePracticeEventTimestampIso({
      sessionStatus: pa.sessionStatus,
      answeredAt: pa.answeredAt,
      submittedAt: pa.submittedAt,
      expiresAt: pa.expiresAt,
    });
    if (!ts) continue;
    const key = `practice:${pa.sessionId}:${pa.questionId}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    events.push({
      sourceEventKey: key,
      source: 'practice',
      questionId: pa.questionId,
      paperCode: pa.paperCode,
      topicId: pa.topicId,
      topicLabel: pa.topicLabel,
      unitId: pa.unitId,
      unitLabel: pa.unitLabel,
      isCorrect: Boolean(pa.isCorrect),
      timestampIso: ts,
    });
  }

  for (const ma of params.mockAnswers) {
    if (ma.attemptStatus !== 'submitted' && ma.attemptStatus !== 'auto_submitted') {
      continue;
    }
    if (ma.testMode === 'pyq_mock') {
      continue;
    }
    if (!ma.timestampIso) continue;
    const ms = Date.parse(ma.timestampIso);
    if (!Number.isFinite(ms)) continue;
    const key = `mock:${ma.attemptId}:${ma.questionId}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    events.push({
      sourceEventKey: key,
      source: 'mock',
      questionId: ma.questionId,
      paperCode: ma.paperCode,
      topicId: ma.topicId,
      topicLabel: ma.topicLabel,
      unitId: ma.unitId,
      unitLabel: ma.unitLabel,
      isCorrect: Boolean(ma.isCorrect),
      timestampIso: new Date(ms).toISOString(),
    });
  }

  return events;
}

export function buildAccuracyTrajectorySeries(
  events: readonly FinalizedAnswerEvent[],
): AccuracyTrendPoint[] {
  const dated = events
    .map((event) => ({
      event,
      ms: Date.parse(event.timestampIso),
      dateKey: event.timestampIso.slice(0, 10),
    }))
    .filter((entry) => Number.isFinite(entry.ms))
    .sort((a, b) => a.ms - b.ms);

  if (dated.length === 0) {
    return [];
  }

  const uniqueDays = new Set(dated.map((d) => d.dateKey));
  const byBucket = new Map<
    string,
    { label: string; sortKey: string; p1Ok: number; p1Total: number; p2Ok: number; p2Total: number }
  >();

  // Group into daily buckets when <= 14 distinct days, otherwise ISO week buckets (YYYY-Www or week start date)
  const useWeekly = uniqueDays.size > 14;

  for (const item of dated) {
    const dt = new Date(item.ms);
    let bucketKey: string;
    let bucketLabel: string;

    if (!useWeekly) {
      bucketKey = item.dateKey;
      bucketLabel = dt.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    } else {
      const dayOfWeek = dt.getUTCDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + diffToMonday));
      bucketKey = monday.toISOString().slice(0, 10);
      bucketLabel = monday.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    }

    const current = byBucket.get(bucketKey) ?? {
      label: bucketLabel,
      sortKey: bucketKey,
      p1Ok: 0,
      p1Total: 0,
      p2Ok: 0,
      p2Total: 0,
    };

    if (item.event.paperCode === 'paper_1') {
      current.p1Total += 1;
      if (item.event.isCorrect) current.p1Ok += 1;
    } else if (item.event.paperCode === 'paper_2') {
      current.p2Total += 1;
      if (item.event.isCorrect) current.p2Ok += 1;
    }

    byBucket.set(bucketKey, current);
  }

  return Array.from(byBucket.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .filter((b) => b.p1Total > 0 || b.p2Total > 0)
    .map((bucket) => ({
      session: bucket.label,
      paper1: bucket.p1Total > 0 ? Math.round((bucket.p1Ok / bucket.p1Total) * 100) : null,
      paper2: bucket.p2Total > 0 ? Math.round((bucket.p2Ok / bucket.p2Total) * 100) : null,
    }));
}

export function buildUnifiedWeakTopics(params: {
  events: readonly FinalizedAnswerEvent[];
  flaggedTopics?: Array<{
    topicId: string;
    topicName: string;
    unitName: string;
    paperCode: ExamPaperCode | null;
    status: TopicStatus;
    isWeakFlagged: boolean;
  }>;
}): {
  weakTopics: WeakTopicItem[];
  totalClassifiedTopics: number;
  insufficientTopicsCount: number;
} {
  const buckets = new Map<
    string,
    {
      topicName: string;
      unitName: string;
      paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
      correct: number;
      total: number;
    }
  >();

  for (const event of params.events) {
    if (!event.topicId || !event.topicLabel) continue;
    const paper = formatPaperDisplayLabel(event.paperCode);
    const curr = buckets.get(event.topicId) ?? {
      topicName: event.topicLabel,
      unitName: event.unitLabel ?? 'Syllabus Unit',
      paper,
      correct: 0,
      total: 0,
    };
    curr.total += 1;
    if (event.isCorrect) curr.correct += 1;
    buckets.set(event.topicId, curr);
  }

  const flaggedMap = new Map(
    (params.flaggedTopics ?? []).map((t) => [t.topicId, t] as const),
  );

  const weakTopics: WeakTopicItem[] = [];
  let insufficientTopicsCount = 0;

  for (const [topicId, stats] of buckets.entries()) {
    if (stats.total < MIN_ATTEMPTS_FOR_WEAK_TOPIC) {
      insufficientTopicsCount += 1;
      continue;
    }
    const accuracyPct = Math.round((stats.correct / stats.total) * 100);
    const flagged = flaggedMap.get(topicId);
    if (accuracyPct < WEAK_TOPIC_ACCURACY_THRESHOLD_PCT || flagged?.isWeakFlagged) {
      weakTopics.push({
        id: topicId,
        topicName: stats.topicName,
        unitName: stats.unitName,
        paper: stats.paper,
        accuracyPct,
        attemptsCount: stats.total,
        recommendedAction:
          accuracyPct < 45
            ? 'Review core notes and solve 10 targeted PYQs before retrying.'
            : 'Attempt focused topic practice set to raise accuracy above 60%.',
        status: flagged?.status ?? 'needs_revision',
      });
    }
  }

  // Also include explicitly flagged topics from syllabus even before 5 attempts
  for (const flagged of params.flaggedTopics ?? []) {
    if (!flagged.isWeakFlagged) continue;
    if (weakTopics.some((w) => w.id === flagged.topicId)) continue;
    const stats = buckets.get(flagged.topicId);
    const attempts = stats?.total ?? 0;
    const accuracyPct =
      stats && stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    weakTopics.push({
      id: flagged.topicId,
      topicName: flagged.topicName,
      unitName: flagged.unitName,
      paper: formatPaperDisplayLabel(flagged.paperCode),
      accuracyPct,
      attemptsCount: attempts,
      recommendedAction:
        attempts === 0
          ? 'Flagged for revision — complete concept review and initial PYQ drill.'
          : 'Flagged for focused revision in your syllabus tracker.',
      status: flagged.status,
    });
  }

  weakTopics.sort((a, b) => a.accuracyPct - b.accuracyPct || b.attemptsCount - a.attemptsCount);

  return {
    weakTopics,
    totalClassifiedTopics: buckets.size,
    insufficientTopicsCount,
  };
}

export function buildLiveContinueLearning(params: {
  materialProgress: Array<{
    material_id: string;
    progress_pct: number;
    is_completed: boolean;
    last_accessed_at: string;
  }>;
  materialsById: Map<
    string,
    {
      id: string;
      title: string;
      paper_code: ExamPaperCode | null;
      unit_name?: string;
      topic_name?: string;
      status?: string;
    }
  >;
  videoProgress: Array<{
    video_id: string;
    opened_count: number;
    is_completed: boolean;
    last_watched_at: string;
  }>;
  videosById: Map<
    string,
    {
      id: string;
      title: string;
      paper_code: ExamPaperCode | null;
      unit_name?: string;
      topic_name?: string;
      status?: string;
    }
  >;
  recentPyqs?: Array<{
    question_id: string;
    attempted_at: string;
  }>;
  pyqMetaByQuestionId?: Map<
    string,
    {
      title: string;
      paperCode: ExamPaperCode | null;
      unitName: string;
      topicName: string;
    }
  >;
  limit?: number;
}): ContinueLearningItem[] {
  const candidates: Array<{ item: ContinueLearningItem; sortMs: number }> = [];

  for (const mp of params.materialProgress) {
    const mat = params.materialsById.get(mp.material_id);
    if (!mat || (mat.status && mat.status !== 'published')) continue;
    const ms = Date.parse(mp.last_accessed_at);
    if (!Number.isFinite(ms)) continue;
    candidates.push({
      sortMs: ms,
      item: {
        id: `mat-${mp.material_id}`,
        title: mat.title,
        paper: formatPaperDisplayLabel(mat.paper_code),
        unitName: mat.unit_name ?? 'Study Material',
        topicName: mat.topic_name ?? 'Concept Notes',
        resourceType: 'notes',
        progressPct: mp.is_completed ? 100 : Math.max(0, Math.min(100, mp.progress_pct)),
        lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
        route: '/student/resources',
      },
    });
  }

  for (const vp of params.videoProgress) {
    const vid = params.videosById.get(vp.video_id);
    if (!vid || (vid.status && vid.status !== 'published')) continue;
    const ms = Date.parse(vp.last_watched_at);
    if (!Number.isFinite(ms)) continue;
    candidates.push({
      sortMs: ms,
      item: {
        id: `vid-${vp.video_id}`,
        title: vid.title,
        paper: formatPaperDisplayLabel(vid.paper_code),
        unitName: vid.unit_name ?? 'Video Lecture',
        topicName: vid.topic_name ?? 'Lecture Series',
        resourceType: 'video',
        progressPct: vp.is_completed ? 100 : Math.min(90, Math.max(15, vp.opened_count * 25)),
        lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
        route: '/student/resources',
      },
    });
  }

  if (params.recentPyqs && params.pyqMetaByQuestionId && params.recentPyqs.length > 0) {
    const sortedPyqs = [...params.recentPyqs]
      .filter((p) => Number.isFinite(Date.parse(p.attempted_at)))
      .sort((a, b) => Date.parse(b.attempted_at) - Date.parse(a.attempted_at));
    const latestPyq = sortedPyqs[0];
    if (latestPyq) {
      const meta = params.pyqMetaByQuestionId.get(latestPyq.question_id);
      const ms = Date.parse(latestPyq.attempted_at);
      if (meta && Number.isFinite(ms)) {
        candidates.push({
          sortMs: ms,
          item: {
            id: `pyq-${latestPyq.question_id}`,
            title: meta.title,
            paper: formatPaperDisplayLabel(meta.paperCode),
            unitName: meta.unitName,
            topicName: meta.topicName,
            resourceType: 'pyq',
            progressPct: 100,
            lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
            route: '/student/practice',
          },
        });
      }
    }
  }

  candidates.sort((a, b) => b.sortMs - a.sortMs);
  return candidates.slice(0, params.limit ?? 3).map((c) => c.item);
}

export function buildRecentMockSummaries(params: {
  attempts: Array<{
    id: string;
    mock_test_id: string;
    status: string;
    submitted_at: string | null;
    raw_score: number;
    max_score: number;
    percentage_pct: unknown;
    time_spent_seconds: number;
    correct_count?: unknown;
    incorrect_count?: unknown;
    unattempted_count?: unknown;
    section_breakdown?: unknown;
    pattern_snapshot?: Record<string, unknown> | null;
  }>;
  mocksById: Map<
    string,
    {
      id: string;
      title: string;
      test_mode?: string | null;
      status?: 'published' | 'draft' | 'archived' | 'unknown';
      paper_id?: string | null;
    }
  >;
  limit?: number;
}): MockTestResultSummary[] {
  return params.attempts
    .filter(
      (a): a is typeof a & { submitted_at: string } =>
        (a.status === 'submitted' || a.status === 'auto_submitted') &&
        typeof a.submitted_at === 'string' &&
        Number.isFinite(Date.parse(a.submitted_at)),
    )
    .sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at))
    .slice(0, params.limit ?? 3)
    .map((a) => {
      const mock = params.mocksById.get(a.mock_test_id);
      const mockStatus = mock?.status ?? 'unknown';
      const snap =
        a.pattern_snapshot && typeof a.pattern_snapshot === 'object' ? a.pattern_snapshot : null;
      const snapTitle = typeof snap?.title === 'string' && snap.title.trim() ? snap.title.trim() : null;
      const snapMode = typeof snap?.test_mode === 'string' ? snap.test_mode : null;

      // Preserve historical title/mode via pattern_snapshot when unpublished/archived or missing mock metadata.
      const resolvedTitle =
        mock?.status === 'published'
          ? mock.title
          : snapTitle ?? mock?.title ?? 'Historical Mock Attempt';
      const resolvedMode =
        mock?.status === 'published' ? (mock.test_mode ?? snapMode) : (snapMode ?? mock?.test_mode ?? null);

      // P70-IR-03: Authoritative percentage_pct ONLY (never reconstruct, clamp, or default to 0).
      const validPct = parseValidMockPercentage(a.percentage_pct);
      const safeMaxScore = Number.isFinite(a.max_score) && a.max_score > 0 ? a.max_score : 0;

      const attemptedAt = new Date(Date.parse(a.submitted_at)).toISOString().slice(0, 10);

      const qCount = getAuthoritativeMockQuestionCount({
        correctCount: a.correct_count,
        incorrectCount: a.incorrect_count,
        unattemptedCount: a.unattempted_count,
        sectionBreakdown: a.section_breakdown,
      });

      const basePaperLabel =
        resolvedMode === 'full_length'
          ? 'Combined Paper I + II'
          : qCount !== null
            ? `${qCount} Questions`
            : 'Question count unavailable';

      return {
        id: a.id,
        testTitle: resolvedTitle,
        paperLabel:
          mockStatus === 'archived'
            ? `${basePaperLabel} (Archived)`
            : mockStatus === 'draft'
              ? `${basePaperLabel} (Unpublished)`
              : basePaperLabel,
        attemptedAt,
        score: a.raw_score,
        maxScore: safeMaxScore,
        percentagePct: validPct,
        percentileEstimateLabel: 'Individual score only',
        timeTakenMinutes: Math.max(1, Math.round((a.time_spent_seconds ?? 0) / 60)),
        mockStatus,
      };
    });
}
