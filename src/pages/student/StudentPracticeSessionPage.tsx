import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import {
  PracticeQuestionCard,
  type RelatedLearningContext,
} from '../../components/practice/PracticeQuestionCard';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Progress } from '../../components/ui/progress';
import { useAuth } from '../../contexts/AuthContext';
import {
  clearLocalDrafts,
  getUnsyncedLocalDrafts,
  isTransientNetworkError,
  markLocalDraftSynced,
  readLocalDrafts,
  writeLocalDraftEntry,
} from '../../lib/practiceDraftSync';
import { createExamPaperCodeMap, formatPaperDisplayLabel } from '../../lib/examPaper';
import { type SubmittedResponsePayload } from '../../lib/questionEvaluation';
import type { Json } from '../../lib/supabase/types';
import { cn, formatPercent } from '../../lib/utils';
import { listStudyMaterials } from '../../services/materialService';
import {
  commitPracticeAnswerRpc,
  fetchPracticeSessionDetail,
  fetchPracticeSessionReviewRpc,
  listQuestionBookmarks,
  pausePracticeSession,
  resumePracticeSession,
  savePracticeAnswerRpc,
  submitPracticeSessionRpc,
  upsertQuestionBookmark,
  type PracticeReviewItem,
  type SafePracticeQuestion,
} from '../../services/practiceSessionService';
import { listStudentPyqs } from '../../services/pyqService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';
import { listYouTubeResources } from '../../services/youtubeLearningService';

function isPayloadAnswered(
  qType: SafePracticeQuestion['question_type'],
  payload: SubmittedResponsePayload,
): boolean {
  if (qType === 'numerical') {
    return payload.value !== undefined && payload.value !== null && String(payload.value).trim() !== '';
  }
  if (qType === 'match_following') {
    return Boolean(payload.pairs && Object.values(payload.pairs).some((v) => v.trim() !== ''));
  }
  if (qType === 'sequence_ordering') {
    return Boolean(payload.sequence && payload.sequence.length > 0);
  }
  return Boolean(payload.selected_labels && payload.selected_labels.length > 0);
}

export function StudentPracticeSessionPage() {
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const storageKey = `netprep_practice_draft_${sessionId}`;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, SubmittedResponsePayload>>(() =>
    Object.fromEntries(
      Object.entries(readLocalDrafts(storageKey)).map(([k, v]) => [k, v.answer]),
    ),
  );
  const [draftReviewFlags, setDraftReviewFlags] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      Object.entries(readLocalDrafts(storageKey)).map(([k, v]) => [k, v.isMarkedForReview]),
    ),
  );
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'offline' | 'error'>('idle');
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [elapsedSecondsLocal, setElapsedSecondsLocal] = useState<number>(0);
  const [committedEvalMap, setCommittedEvalMap] = useState<
    Record<string, { isCorrect: boolean | null; marksAwarded: number }>
  >({});

  // Per-question debounce timers & monotonic edit sequence numbers (ISSUE-8)
  const autosaveTimersRef = useRef<Map<string, number>>(new Map());
  const latestSeqRef = useRef<Map<string, number>>(
    new Map(Object.entries(readLocalDrafts(storageKey)).map(([k, v]) => [k, v.seq ?? 1])),
  );
  const autoSubmittedRef = useRef(false);
  const questionEnteredAtRef = useRef<number | null>(null);

  const sessionQuery = useQuery({
    queryKey: ['student', 'practice_session', sessionId],
    queryFn: () => fetchPracticeSessionDetail(sessionId),
    enabled: isLiveSupabase && Boolean(sessionId),
  });

  const session = sessionQuery.data?.session;
  const questions = useMemo(() => sessionQuery.data?.questions ?? [], [sessionQuery.data]);
  const dbAnswers = useMemo(() => sessionQuery.data?.answers ?? [], [sessionQuery.data]);

  const isSubmitted = session?.status === 'submitted' || session?.status === 'expired';
  const isPaused = session?.status === 'paused';

  const reviewQuery = useQuery({
    queryKey: ['student', 'practice_session_review', sessionId, dbAnswers.length, session?.status],
    queryFn: () => fetchPracticeSessionReviewRpc(sessionId),
    enabled: isLiveSupabase && Boolean(sessionId) && Boolean(session),
  });

  const bookmarksQuery = useQuery({
    queryKey: ['student', 'question_bookmarks', user?.id],
    queryFn: () => listQuestionBookmarks(user!.id),
    enabled: isLiveSupabase && Boolean(user?.id),
  });

  const syllabusQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });

  const materialsQuery = useQuery({
    queryKey: ['student', 'study_materials'],
    queryFn: () => listStudyMaterials({ onlyPublished: true }),
    enabled: isLiveSupabase,
  });

  const videosQuery = useQuery({
    queryKey: ['student', 'youtube_resources'],
    queryFn: () => listYouTubeResources({ onlyPublished: true }),
    enabled: isLiveSupabase,
  });

  const pyqsQuery = useQuery({
    queryKey: ['student', 'pyqs'],
    queryFn: listStudentPyqs,
    enabled: isLiveSupabase,
  });

  const dbAnswerMap = useMemo(
    () => new Map(dbAnswers.map((a) => [a.question_id, a])),
    [dbAnswers],
  );

  const reviewMap = useMemo(
    () => new Map((reviewQuery.data ?? []).map((r) => [r.question_id, r])),
    [reviewQuery.data],
  );

  const bookmarkMap = useMemo(
    () => new Map((bookmarksQuery.data ?? []).map((b) => [b.question_id, b])),
    [bookmarksQuery.data],
  );

  const syllabusLookups = useMemo(() => {
    const units = new Map<string, string>();
    const topics = new Map<string, string>();
    for (const u of syllabusQuery.data?.units ?? []) {
      units.set(u.id, u.title);
    }
    for (const t of syllabusQuery.data?.topics ?? []) {
      topics.set(t.id, t.title);
    }
    return {
      paperCodes: createExamPaperCodeMap(syllabusQuery.data?.papers ?? []),
      units,
      topics,
    };
  }, [syllabusQuery.data]);

  const getEffectiveAnswer = useCallback(
    (questionId: string): SubmittedResponsePayload => {
      if (draftAnswers[questionId] !== undefined) return draftAnswers[questionId];
      const dbRow = dbAnswerMap.get(questionId);
      if (dbRow?.submitted_answer && typeof dbRow.submitted_answer === 'object') {
        return dbRow.submitted_answer as unknown as SubmittedResponsePayload;
      }
      return {};
    },
    [draftAnswers, dbAnswerMap],
  );

  const getEffectiveReviewFlag = useCallback(
    (questionId: string): boolean => {
      if (draftReviewFlags[questionId] !== undefined) return draftReviewFlags[questionId];
      const dbAnswerFlag = dbAnswerMap.get(questionId)?.is_marked_for_review;
      if (dbAnswerFlag !== undefined) return dbAnswerFlag;
      return sessionQuery.data?.questionReviewFlags[questionId] ?? false;
    },
    [draftReviewFlags, dbAnswerMap, sessionQuery.data],
  );

  const recordLocalDraft = useCallback(
    (
      questionId: string,
      answer: SubmittedResponsePayload,
      isAnswered: boolean,
      isMarkedForReview: boolean,
      synced = false,
    ): number => {
      const nextSeq = (latestSeqRef.current.get(questionId) ?? 0) + 1;
      latestSeqRef.current.set(questionId, nextSeq);
      writeLocalDraftEntry(storageKey, questionId, {
        answer,
        isAnswered,
        isMarkedForReview,
        seq: nextSeq,
        updatedAt: Date.now(),
        synced,
      });
      return nextSeq;
    },
    [storageKey],
  );

  const flushAnswerToServer = useCallback(
    async (
      question: SafePracticeQuestion,
      payload: SubmittedResponsePayload,
      isMarkedForReview: boolean,
      explicitSeq?: number,
    ): Promise<boolean> => {
      if (!isLiveSupabase || !sessionId || isSubmitted || isPaused) return false;
      const isAnswered = isPayloadAnswered(question.question_type, payload);
      const requestSeq =
        explicitSeq ?? recordLocalDraft(question.id, payload, isAnswered, isMarkedForReview, false);

      const now = Date.now();
      const spent =
        questionEnteredAtRef.current !== null
          ? Math.max(0, Math.round((now - questionEnteredAtRef.current) / 1000))
          : 0;
      questionEnteredAtRef.current = now;

      setSaveStatus('saving');
      try {
        const res = await savePracticeAnswerRpc({
          sessionId,
          questionId: question.id,
          submittedAnswer: payload as unknown as Json,
          isMarkedForReview,
          responseTimeSeconds: spent,
        });
        if (
          res &&
          typeof res === 'object' &&
          !Array.isArray(res) &&
          (res as Record<string, unknown>).expired === true
        ) {
          await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
          return false;
        }

        // Stale-response guard: only mark synced & update UI if no newer edit superseded this request
        const currentSeq = latestSeqRef.current.get(question.id);
        if (currentSeq === requestSeq) {
          markLocalDraftSynced(storageKey, question.id, requestSeq);
          setSaveStatus('saved');
          setLastSavedLabel(new Date().toLocaleTimeString());
        }
        await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Autosave failed';
        if (isTransientNetworkError(message)) {
          setSaveStatus('offline');
        } else {
          setSaveStatus('error');
          setErrorMsg(message);
        }
        return false;
      }
    },
    [isLiveSupabase, isPaused, isSubmitted, queryClient, recordLocalDraft, sessionId, storageKey],
  );

  const scheduleAutosave = useCallback(
    (
      question: SafePracticeQuestion,
      payload: SubmittedResponsePayload,
      isMarkedForReview: boolean,
    ) => {
      const isAnswered = isPayloadAnswered(question.question_type, payload);
      const seq = recordLocalDraft(question.id, payload, isAnswered, isMarkedForReview, false);

      const existingTimer = autosaveTimersRef.current.get(question.id);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      setSaveStatus('saving');
      const timerId = window.setTimeout(() => {
        autosaveTimersRef.current.delete(question.id);
        void flushAnswerToServer(question, payload, isMarkedForReview, seq);
      }, 450);
      autosaveTimersRef.current.set(question.id, timerId);
    },
    [flushAnswerToServer, recordLocalDraft],
  );

  const flushAllPendingDrafts = useCallback(async (): Promise<{
    failedTransient: number;
    fatalError: string | null;
    expired?: boolean;
  }> => {
    // Cancel all queued debounce timers before immediate flush
    for (const timerId of autosaveTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    autosaveTimersRef.current.clear();

    const unsynced = getUnsyncedLocalDrafts(storageKey);
    if (unsynced.length === 0) return { failedTransient: 0, fatalError: null };

    const qById = new Map(questions.map((q) => [q.id, q]));
    let failedTransient = 0;
    let fatalError: string | null = null;
    let expiredDetected = false;

    await Promise.all(
      unsynced.map(async ({ questionId, entry }) => {
        const q = qById.get(questionId);
        if (!q) return;
        try {
          const res = await savePracticeAnswerRpc({
            sessionId,
            questionId,
            submittedAnswer: entry.answer as unknown as Json,
            isMarkedForReview: entry.isMarkedForReview,
            responseTimeSeconds: 0,
          });
          if (
            res &&
            typeof res === 'object' &&
            !Array.isArray(res) &&
            (res as Record<string, unknown>).expired === true
          ) {
            expiredDetected = true;
            return;
          }
          markLocalDraftSynced(storageKey, questionId, entry.seq);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Sync failed';
          if (isTransientNetworkError(msg)) {
            failedTransient += 1;
          } else {
            fatalError = msg;
          }
        }
      }),
    );

    if (expiredDetected) {
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
      setSaveStatus('error');
      setErrorMsg('Practice session expired before pending drafts could be synced.');
      return {
        failedTransient,
        fatalError: fatalError ?? 'Practice session expired',
        expired: true,
      };
    }

    if (failedTransient === 0 && !fatalError) {
      setSaveStatus('saved');
      setLastSavedLabel(new Date().toLocaleTimeString());
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
    } else if (failedTransient > 0) {
      setSaveStatus('offline');
    }

    return { failedTransient, fatalError };
  }, [queryClient, questions, sessionId, storageKey]);

  useEffect(() => {
    questionEnteredAtRef.current = Date.now();
  }, [currentIndex]);

  useEffect(() => {
    const timersMap = autosaveTimersRef.current;
    return () => {
      for (const timerId of timersMap.values()) {
        window.clearTimeout(timerId);
      }
      timersMap.clear();
    };
  }, []);

  // Reconnection & mount recovery: sync any unsynced localStorage drafts once active session loads or browser reconnects
  useEffect(() => {
    if (!isLiveSupabase || isSubmitted || isPaused || questions.length === 0) return;

    const handleOnline = () => {
      void flushAllPendingDrafts();
    };
    window.addEventListener('online', handleOnline);

    let mountTimerId: number | null = null;
    if (getUnsyncedLocalDrafts(storageKey).length > 0 && navigator.onLine !== false) {
      mountTimerId = window.setTimeout(() => {
        void flushAllPendingDrafts();
      }, 0);
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      if (mountTimerId !== null) window.clearTimeout(mountTimerId);
    };
  }, [flushAllPendingDrafts, isLiveSupabase, isPaused, isSubmitted, questions.length, storageKey]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      if (!isSubmitted && !isPaused) {
        const { failedTransient, fatalError } = await flushAllPendingDrafts();
        if (fatalError && !fatalError.toLowerCase().includes('expired')) {
          throw new Error(fatalError);
        }
        if (failedTransient > 0) {
          throw new Error(
            `${failedTransient} response(s) are still saved locally offline. Reconnect before submitting so no answers are lost.`,
          );
        }
      }
      const totalElapsed = Math.max(session?.elapsed_seconds ?? 0, elapsedSecondsLocal);
      return submitPracticeSessionRpc(sessionId, totalElapsed);
    },
    onSuccess: async () => {
      // Only remove localStorage draft cache AFTER server confirms submission
      clearLocalDrafts(storageKey);
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session_review', sessionId] });
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_sessions'] });
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_answers_meta'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit practice session.');
    },
  });

  // Keep stable submit callback ref to eliminate timer interval churn (ISSUE-10)
  const submitMutateRef = useRef(submitMutation.mutate);
  useEffect(() => {
    submitMutateRef.current = submitMutation.mutate;
  }, [submitMutation.mutate]);

  // Server-authoritative countdown + elapsed counter
  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const baseElapsed = session.elapsed_seconds ?? 0;
    const tickStart = Date.now();

    const interval = window.setInterval(() => {
      const deltaSec = Math.floor((Date.now() - tickStart) / 1000);
      setElapsedSecondsLocal(baseElapsed + deltaSec);

      if (session.is_timed && session.expires_at) {
        const diff = Math.max(
          0,
          Math.floor((new Date(session.expires_at).getTime() - Date.now()) / 1000),
        );
        setRemainingSeconds(diff);
        if (diff === 0 && !autoSubmittedRef.current) {
          autoSubmittedRef.current = true;
          submitMutateRef.current();
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [session]);

  const pauseMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      const { failedTransient, fatalError, expired } = await flushAllPendingDrafts();
      if (expired) {
        throw new Error(
          'Practice session expired while syncing answers; unsynced drafts remain saved locally.',
        );
      }
      if (fatalError) {
        throw new Error(fatalError);
      }
      if (failedTransient > 0) {
        throw new Error(
          `${failedTransient} response(s) remain unsynced in local recovery storage. Reconnect before pausing.`,
        );
      }
      return pausePracticeSession(sessionId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed to pause session.'),
  });

  const resumeMutation = useMutation({
    mutationFn: () => resumePracticeSession(sessionId),
    onSuccess: async () => {
      autoSubmittedRef.current = false;
      await queryClient.invalidateQueries({ queryKey: ['student', 'practice_session', sessionId] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed to resume session.'),
  });

  const bookmarkMutation = useMutation({
    mutationFn: async (params: {
      questionId: string;
      isBookmarked?: boolean;
      isDifficultFlagged?: boolean;
      inRevisionList?: boolean;
      personalNote?: string | null;
    }) => {
      const current = bookmarkMap.get(params.questionId);
      return upsertQuestionBookmark({
        userId: user!.id,
        questionId: params.questionId,
        isBookmarked: params.isBookmarked ?? current?.is_bookmarked ?? false,
        isDifficultFlagged: params.isDifficultFlagged ?? current?.is_difficult_flagged ?? false,
        inRevisionList: params.inRevisionList ?? current?.in_revision_list ?? false,
        personalNote: params.personalNote !== undefined ? params.personalNote : (current?.personal_note ?? null),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['student', 'question_bookmarks', user?.id] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed to update bookmark.'),
  });

  const buildRelatedContext = useCallback(
    (q: SafePracticeQuestion): RelatedLearningContext => {
      const unitTitle = q.unit_id ? syllabusLookups.units.get(q.unit_id) ?? null : null;
      const topicTitle = q.topic_id ? syllabusLookups.topics.get(q.topic_id) ?? null : null;
      const materials = (materialsQuery.data ?? [])
        .filter((m) => (q.topic_id ? m.topic_id === q.topic_id : q.unit_id ? m.unit_id === q.unit_id : false))
        .map((m) => ({ id: m.id, title: m.title }));
      const videos = (videosQuery.data ?? [])
        .filter((v) => (q.topic_id ? v.topic_id === q.topic_id : q.unit_id ? v.unit_id === q.unit_id : false))
        .map((v) => ({ id: v.id, title: v.title }));
      const pyqCount = (pyqsQuery.data ?? []).filter((p) =>
        q.topic_id ? p.question.topic_id === q.topic_id : q.unit_id ? p.question.unit_id === q.unit_id : false,
      ).length;
      return { unitTitle, topicTitle, materials, videos, pyqCount };
    },
    [materialsQuery.data, pyqsQuery.data, syllabusLookups, videosQuery.data],
  );

  // Result Breakdowns computed from submitted session questions & server answers
  const resultBreakdowns = useMemo(() => {
    if (!isSubmitted || questions.length === 0) return null;

    const bucketAdd = (
      map: Map<string, { label: string; total: number; attempted: number; correct: number }>,
      key: string,
      label: string,
      isAttempted: boolean,
      isCorrect: boolean,
    ) => {
      const cur = map.get(key) ?? { label, total: 0, attempted: 0, correct: 0 };
      cur.total += 1;
      if (isAttempted) cur.attempted += 1;
      if (isCorrect) cur.correct += 1;
      map.set(key, cur);
    };

    const byPaper = new Map<string, { label: string; total: number; attempted: number; correct: number }>();
    const byUnit = new Map<string, { label: string; total: number; attempted: number; correct: number }>();
    const byTopic = new Map<string, { label: string; total: number; attempted: number; correct: number }>();
    const byDifficulty = new Map<string, { label: string; total: number; attempted: number; correct: number }>();
    const byFormat = new Map<string, { label: string; total: number; attempted: number; correct: number }>();

    for (const q of questions) {
      const ans = dbAnswerMap.get(q.id);
      const isAttempted = Boolean(ans?.is_answered);
      const isCorrect = Boolean(ans?.is_correct);

      const paperCode = syllabusLookups.paperCodes.get(q.paper_id);
      if (paperCode) {
        bucketAdd(
          byPaper,
          paperCode,
          formatPaperDisplayLabel(paperCode),
          isAttempted,
          isCorrect,
        );
      }
      if (q.unit_id) {
        bucketAdd(
          byUnit,
          q.unit_id,
          syllabusLookups.units.get(q.unit_id) ?? 'Unit',
          isAttempted,
          isCorrect,
        );
      }
      if (q.topic_id) {
        bucketAdd(
          byTopic,
          q.topic_id,
          syllabusLookups.topics.get(q.topic_id) ?? 'Topic',
          isAttempted,
          isCorrect,
        );
      }
      bucketAdd(byDifficulty, q.difficulty_level, q.difficulty_level.replace('_', ' '), isAttempted, isCorrect);
      bucketAdd(byFormat, q.question_type, q.question_type.replace('_', ' '), isAttempted, isCorrect);
    }

    return {
      byPaper: Array.from(byPaper.values()),
      byUnit: Array.from(byUnit.values()),
      byTopic: Array.from(byTopic.values()),
      byDifficulty: Array.from(byDifficulty.values()),
      byFormat: Array.from(byFormat.values()),
    };
  }, [dbAnswerMap, isSubmitted, questions, syllabusLookups]);

  if (!isLiveSupabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="MCQ Practice Engine"
          title="Live Practice Session"
          description="Practice sessions require an authenticated student profile connected to Supabase."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/student/mcq">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back to Practice Hub
              </Link>
            </Button>
          }
        />
        <DemoDataNotice
          label="Demo Mode Active — Practice sessions persist responses via secure PostgreSQL RPCs and protect answer keys inside Supabase. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and sign in as a student to launch live sessions."
        />
      </div>
    );
  }

  if (sessionQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="h-96 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
      </div>
    );
  }

  if (sessionQuery.error || !session) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-rose-600">
            <AlertCircle className="h-5 w-5" />
            Practice Session Not Found
          </CardTitle>
          <CardDescription>
            {sessionQuery.error instanceof Error
              ? sessionQuery.error.message
              : 'This session does not exist or belongs to another student.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/student/mcq">Return to Practice Hub</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const activeQuestion = questions[currentIndex];
  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${session.practice_mode.replace('_', ' ').toUpperCase()} PRACTICE`}
        title={session.title}
        description={
          isSubmitted
            ? 'Session submitted. Review authoritative answer keys, explanations, and topic breakdown.'
            : 'Distraction-free practice mode with debounced autosave and local recovery.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {session.is_timed && remainingSeconds !== null && !isSubmitted && (
              <Badge
                variant={remainingSeconds < 120 ? 'rose' : 'neutral'}
                className="gap-1.5 px-3 py-1 font-mono text-sm"
              >
                <Clock className="h-3.5 w-3.5" />
                {formatClock(remainingSeconds)}
              </Badge>
            )}
            {!isSubmitted && !isPaused && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pauseMutation.isPending}
                onClick={() => pauseMutation.mutate()}
              >
                <Pause className="mr-1.5 h-4 w-4" />
                Pause
              </Button>
            )}
            {isPaused && (
              <Button
                type="button"
                size="sm"
                disabled={resumeMutation.isPending}
                onClick={() => resumeMutation.mutate()}
              >
                <Play className="mr-1.5 h-4 w-4" />
                Resume Session
              </Button>
            )}
            {!isSubmitted && (
              <Button
                type="button"
                size="sm"
                disabled={submitMutation.isPending}
                onClick={() => setConfirmSubmitOpen(true)}
              >
                <Send className="mr-1.5 h-4 w-4" />
                Submit Session
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link to="/student/mcq">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Practice Hub
              </Link>
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Autosave & Status Banner */}
      {!isSubmitted && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              Answer keys are protected on the server (
              {session.reveal_policy === 'immediate' ? 'Immediate Check Enabled' : 'Revealed on Submit'}).
            </span>
          </div>
          <div>
            {saveStatus === 'saving' && <span className="text-indigo-600">Saving response...</span>}
            {saveStatus === 'saved' && (
              <span className="text-emerald-600">Autosaved {lastSavedLabel ?? ''}</span>
            )}
            {saveStatus === 'offline' && (
              <span className="text-amber-600">Offline — saved locally and queued to sync</span>
            )}
            {saveStatus === 'error' && (
              <span className="text-rose-600">Sync rejected by server (check error alert)</span>
            )}
            {saveStatus === 'idle' && <span>Autosave ready</span>}
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {isPaused && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20">
          <CardContent className="flex flex-col items-center justify-between gap-4 py-6 sm:flex-row">
            <div>
              <h3 className="text-base font-semibold text-amber-900 dark:text-amber-200">
                Session Paused
              </h3>
              <p className="text-sm text-amber-800 dark:text-amber-300">
                Your progress is safely stored. Click Resume Session when you are ready to continue.
              </p>
            </div>
            <Button type="button" onClick={() => resumeMutation.mutate()} disabled={resumeMutation.isPending}>
              <Play className="mr-1.5 h-4 w-4" />
              Resume
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Submitted Results Summary + Breakdown */}
      {isSubmitted && (
        <div className="space-y-4">
          <Card className="border-indigo-200 bg-indigo-50/30 dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Practice Result Summary
              </CardTitle>
              <CardDescription>
                Practice scores remain strictly separate from Mock Test & Official NTA records.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Marks Obtained</p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {session.marks_obtained} / {session.max_marks}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Accuracy</p>
                <p className="mt-1 font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {formatPercent(session.accuracy_pct)}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Attempted</p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {session.attempted_count} / {session.total_questions}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Correct</p>
                <p className="mt-1 font-mono text-xl font-bold text-emerald-600">{session.correct_count}</p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Incorrect / Skipped</p>
                <p className="mt-1 font-mono text-xl font-bold text-rose-600">
                  {session.incorrect_count} / {session.unattempted_count}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Time Spent</p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {formatClock(session.elapsed_seconds)}
                </p>
              </div>
            </CardContent>
          </Card>

          {resultBreakdowns && (
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Paper, Difficulty & Format Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {[...resultBreakdowns.byPaper, ...resultBreakdowns.byDifficulty, ...resultBreakdowns.byFormat].map(
                    (row, idx) => {
                      const pct = row.attempted > 0 ? Math.round((row.correct / row.attempted) * 100) : 0;
                      return (
                        <div key={`${row.label}-${idx}`} className="space-y-1">
                          <div className="flex justify-between">
                            <span className="font-medium capitalize text-slate-700 dark:text-slate-200">
                              {row.label}
                            </span>
                            <span className="font-mono text-slate-500">
                              {row.correct}/{row.attempted} ({pct}%)
                            </span>
                          </div>
                          <Progress value={pct} className="h-1.5" />
                        </div>
                      );
                    },
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Unit & Topic Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {resultBreakdowns.byUnit.length === 0 && resultBreakdowns.byTopic.length === 0 ? (
                    <p className="text-slate-500">No unit/topic links recorded on this session&apos;s questions.</p>
                  ) : (
                    [...resultBreakdowns.byUnit, ...resultBreakdowns.byTopic].slice(0, 8).map((row, idx) => {
                      const pct = row.attempted > 0 ? Math.round((row.correct / row.attempted) * 100) : 0;
                      return (
                        <div key={`${row.label}-${idx}`} className="space-y-1">
                          <div className="flex justify-between">
                            <span className="font-medium text-slate-700 dark:text-slate-200">{row.label}</span>
                            <span className="font-mono text-slate-500">
                              {row.correct}/{row.attempted} ({pct}%)
                            </span>
                          </div>
                          <Progress value={pct} className="h-1.5" />
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Main Workspace: Active Question + Palette */}
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          {activeQuestion && (() => {
            const effectiveValue = getEffectiveAnswer(activeQuestion.id);
            const isMarked = getEffectiveReviewFlag(activeQuestion.id);
            const dbRow = dbAnswerMap.get(activeQuestion.id);
            const reviewItem: PracticeReviewItem | null = reviewMap.get(activeQuestion.id) ?? null;
            const bm = bookmarkMap.get(activeQuestion.id);

            let evaluationStatus: { isCorrect: boolean | null; marksAwarded: number } | null = null;
            if ((isSubmitted || reviewItem) && dbRow?.is_answered) {
              const serverEval = committedEvalMap[activeQuestion.id];
              evaluationStatus = serverEval ?? {
                isCorrect: dbRow.is_correct,
                marksAwarded: dbRow.marks_awarded,
              };
            } else if (committedEvalMap[activeQuestion.id]) {
              evaluationStatus = committedEvalMap[activeQuestion.id];
            }

            const isRevealed = Boolean(reviewItem && (isSubmitted || session.reveal_policy === 'immediate'));

            return (
              <PracticeQuestionCard
                question={activeQuestion}
                questionNumber={currentIndex + 1}
                totalQuestions={questions.length}
                value={effectiveValue}
                onChange={(nextPayload) => {
                  setDraftAnswers((prev) => ({ ...prev, [activeQuestion.id]: nextPayload }));
                  scheduleAutosave(activeQuestion, nextPayload, isMarked);
                }}
                isMarkedForReview={isMarked}
                onToggleMarkForReview={() => {
                  const nextFlag = !isMarked;
                  setDraftReviewFlags((prev) => ({ ...prev, [activeQuestion.id]: nextFlag }));
                  void flushAnswerToServer(activeQuestion, effectiveValue, nextFlag);
                }}
                onClearResponse={() => {
                  const emptyPayload: SubmittedResponsePayload = {};
                  setDraftAnswers((prev) => ({ ...prev, [activeQuestion.id]: emptyPayload }));
                  void flushAnswerToServer(activeQuestion, emptyPayload, isMarked);
                }}
                isBookmarked={bm?.is_bookmarked ?? false}
                isDifficultFlagged={bm?.is_difficult_flagged ?? false}
                inRevisionList={bm?.in_revision_list ?? false}
                personalNote={bm?.personal_note ?? ''}
                onToggleBookmark={() =>
                  bookmarkMutation.mutate({
                    questionId: activeQuestion.id,
                    isBookmarked: !(bm?.is_bookmarked ?? false),
                  })
                }
                onToggleDifficult={() =>
                  bookmarkMutation.mutate({
                    questionId: activeQuestion.id,
                    isDifficultFlagged: !(bm?.is_difficult_flagged ?? false),
                  })
                }
                onToggleRevision={() =>
                  bookmarkMutation.mutate({
                    questionId: activeQuestion.id,
                    inRevisionList: !(bm?.in_revision_list ?? false),
                  })
                }
                onSavePersonalNote={async (note) => {
                  await bookmarkMutation.mutateAsync({
                    questionId: activeQuestion.id,
                    personalNote: note,
                  });
                }}
                reviewItem={reviewItem}
                evaluationStatus={evaluationStatus}
                isLocked={isSubmitted || isPaused}
                canRevealImmediately={!isSubmitted && session.reveal_policy === 'immediate'}
                isRevealed={isRevealed}
                onCheckAnswer={() => {
                  const spent =
                    questionEnteredAtRef.current !== null
                      ? Math.max(0, Math.round((Date.now() - questionEnteredAtRef.current) / 1000))
                      : 0;
                  questionEnteredAtRef.current = Date.now();
                  void commitPracticeAnswerRpc({
                    sessionId,
                    questionId: activeQuestion.id,
                    submittedAnswer: effectiveValue as unknown as Json,
                    responseTimeSeconds: spent,
                  })
                    .then(async (commitRes) => {
                      setCommittedEvalMap((prev) => ({
                        ...prev,
                        [activeQuestion.id]: {
                          isCorrect: commitRes.is_correct,
                          marksAwarded: commitRes.marks_awarded,
                        },
                      }));
                      await queryClient.invalidateQueries({
                        queryKey: ['student', 'practice_session', sessionId],
                      });
                      await queryClient.invalidateQueries({
                        queryKey: ['student', 'practice_session_review', sessionId],
                      });
                    })
                    .catch((err) => {
                      setErrorMsg(
                        err instanceof Error ? err.message : 'Unable to check answer on server.',
                      );
                    });
                }}
                relatedContext={buildRelatedContext(activeQuestion)}
              />
            );
          })()}

          {/* Prev / Next Navigation */}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((idx) => Math.max(0, idx - 1))}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Previous
            </Button>
            <span className="text-xs font-medium text-slate-500">
              Question {currentIndex + 1} of {questions.length}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex >= questions.length - 1}
              onClick={() => setCurrentIndex((idx) => Math.min(questions.length - 1, idx + 1))}
            >
              Next
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Question Palette */}
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Question Palette</CardTitle>
            <CardDescription className="text-xs">Jump to any question</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const payload = getEffectiveAnswer(q.id);
                const answered = isPayloadAnswered(q.question_type, payload);
                const marked = getEffectiveReviewFlag(q.id);
                const dbRow = dbAnswerMap.get(q.id);

                let paletteClass =
                  'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
                if (isSubmitted && dbRow?.is_answered) {
                  paletteClass = dbRow.is_correct
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-rose-500 bg-rose-500 text-white';
                } else if (marked && answered) {
                  paletteClass = 'border-amber-500 bg-amber-500 text-white';
                } else if (marked) {
                  paletteClass = 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200';
                } else if (answered) {
                  paletteClass = 'border-indigo-600 bg-indigo-600 text-white';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={cn(
                      'flex h-9 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-all',
                      paletteClass,
                      idx === currentIndex && 'ring-2 ring-navy-900 ring-offset-2 dark:ring-indigo-400',
                    )}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              {!isSubmitted ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-indigo-600" /> Answered
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-amber-400" /> Marked for Review
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded border border-slate-300 bg-white dark:bg-slate-900" /> Unattempted
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-emerald-500" /> Correct
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-rose-500" /> Incorrect
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        title="Submit Practice Session?"
        description="Your responses will be evaluated authoritatively on the server and full answer keys with explanations will unlock."
        confirmLabel={submitMutation.isPending ? 'Submitting...' : 'Submit Now'}
        onConfirm={() => {
          setConfirmSubmitOpen(false);
          submitMutation.mutate();
        }}
      />
    </div>
  );
}
