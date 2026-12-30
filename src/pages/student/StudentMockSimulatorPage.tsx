import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { NtaQuestionPalette, type PaletteQuestionEntry } from '../../components/mocks/NtaQuestionPalette';
import {
  PracticeQuestionCard,
  type RelatedLearningContext,
} from '../../components/practice/PracticeQuestionCard';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Progress } from '../../components/ui/progress';
import { useAuth } from '../../contexts/AuthContext';
import type { MockSectionBreakdownItem } from '../../lib/mockAnalytics';
import { computeNtaPaletteCounts } from '../../lib/ntaPalette';
import {
  clearLocalDrafts,
  getUnsyncedLocalDrafts,
  isTransientNetworkError,
  markLocalDraftSynced,
  readLocalDrafts,
  writeLocalDraftEntry,
} from '../../lib/practiceDraftSync';
import type { SubmittedResponsePayload } from '../../lib/questionEvaluation';
import type { Json } from '../../lib/supabase/types';
import { formatPercent } from '../../lib/utils';
import { listStudyMaterials } from '../../services/materialService';
import {
  fetchMockAttemptDetail,
  fetchMockAttemptReviewRpc,
  saveMockAnswerRpc,
  submitMockAttemptRpc,
  type MockAttemptReviewItem,
  type MockQuestionItem,
} from '../../services/mockAttemptService';
import {
  listQuestionBookmarks,
  upsertQuestionBookmark,
  type SafePracticeQuestion,
} from '../../services/practiceSessionService';
import { listStudentPyqs } from '../../services/pyqService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';
import { listYouTubeResources } from '../../services/youtubeLearningService';

function isPayloadAnswered(
  qType: MockQuestionItem['question_type'],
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

function formatClock(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StudentMockSimulatorPage() {
  const { attemptId = '' } = useParams<{ attemptId: string }>();
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const storageKey = `netprep_mock_draft_${attemptId}`;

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
  const [visitedLocal, setVisitedLocal] = useState<Record<string, boolean>>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'offline' | 'error'>('idle');
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitSummaryOpen, setSubmitSummaryOpen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const autosaveTimersRef = useRef<Map<string, number>>(new Map());
  const latestSeqRef = useRef<Map<string, number>>(
    new Map(Object.entries(readLocalDrafts(storageKey)).map(([k, v]) => [k, v.seq ?? 1])),
  );
  const autoSubmittedRef = useRef(false);
  const restoredIndexRef = useRef(false);
  const questionEnteredAtRef = useRef<number | null>(null);

  const attemptQuery = useQuery({
    queryKey: ['student', 'mock_attempt', attemptId],
    queryFn: () => fetchMockAttemptDetail(attemptId),
    enabled: isLiveSupabase && Boolean(attemptId),
  });

  const attempt = attemptQuery.data?.attempt;
  const mockTest = attemptQuery.data?.mockTest;
  const sections = useMemo(() => attemptQuery.data?.sections ?? [], [attemptQuery.data]);
  const questions = useMemo(() => attemptQuery.data?.questions ?? [], [attemptQuery.data]);
  const dbAnswers = useMemo(() => attemptQuery.data?.answers ?? [], [attemptQuery.data]);

  const isSubmitted =
    attempt?.status === 'submitted' || attempt?.status === 'auto_submitted';

  const reviewQuery = useQuery({
    queryKey: ['student', 'mock_attempt_review', attemptId, attempt?.status],
    queryFn: () => fetchMockAttemptReviewRpc(attemptId),
    enabled: isLiveSupabase && Boolean(attemptId) && Boolean(isSubmitted),
    retry: false,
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
    for (const u of syllabusQuery.data?.units ?? []) units.set(u.id, u.title);
    for (const t of syllabusQuery.data?.topics ?? []) topics.set(t.id, t.title);
    return { units, topics };
  }, [syllabusQuery.data]);

  const getEffectiveAnswer = useCallback(
    (questionId: string): SubmittedResponsePayload => {
      if (draftAnswers[questionId] !== undefined) return draftAnswers[questionId];
      const row = dbAnswerMap.get(questionId);
      if (row?.submitted_answer && typeof row.submitted_answer === 'object') {
        return row.submitted_answer as unknown as SubmittedResponsePayload;
      }
      return {};
    },
    [draftAnswers, dbAnswerMap],
  );

  const getEffectiveReviewFlag = useCallback(
    (questionId: string): boolean => {
      if (draftReviewFlags[questionId] !== undefined) return draftReviewFlags[questionId];
      return dbAnswerMap.get(questionId)?.is_marked_for_review ?? false;
    },
    [draftReviewFlags, dbAnswerMap],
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
      question: MockQuestionItem,
      payload: SubmittedResponsePayload,
      isMarkedForReview: boolean,
      targetIdx: number,
      explicitSeq?: number,
    ): Promise<boolean> => {
      if (!isLiveSupabase || !attemptId || isSubmitted) return false;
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
        const res = await saveMockAnswerRpc({
          attemptId,
          questionId: question.id,
          submittedAnswer: payload as unknown as Json,
          isVisited: true,
          isMarkedForReview,
          responseTimeSeconds: spent,
          currentSectionId: question.section_id,
          currentQuestionIndex: targetIdx,
        });
        if (
          res &&
          typeof res === 'object' &&
          !Array.isArray(res) &&
          (res as Record<string, unknown>).expired_attempt_auto_submitted === true
        ) {
          await queryClient.invalidateQueries({ queryKey: ['student', 'mock_attempt', attemptId] });
          await queryClient.invalidateQueries({
            queryKey: ['student', 'mock_attempt_review', attemptId],
          });
          return false;
        }
        if (latestSeqRef.current.get(question.id) === requestSeq) {
          markLocalDraftSynced(storageKey, question.id, requestSeq);
          setSaveStatus('saved');
          setLastSavedLabel(new Date().toLocaleTimeString());
        }
        await queryClient.invalidateQueries({ queryKey: ['student', 'mock_attempt', attemptId] });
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
    [attemptId, isLiveSupabase, isSubmitted, queryClient, recordLocalDraft, storageKey],
  );

  const scheduleAutosave = useCallback(
    (
      question: MockQuestionItem,
      payload: SubmittedResponsePayload,
      isMarkedForReview: boolean,
      qIndex: number,
    ) => {
      const isAnswered = isPayloadAnswered(question.question_type, payload);
      const seq = recordLocalDraft(question.id, payload, isAnswered, isMarkedForReview, false);

      const prevTimer = autosaveTimersRef.current.get(question.id);
      if (prevTimer !== undefined) window.clearTimeout(prevTimer);
      setSaveStatus('saving');

      const timerId = window.setTimeout(() => {
        autosaveTimersRef.current.delete(question.id);
        void flushAnswerToServer(question, payload, isMarkedForReview, qIndex, seq);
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
    for (const timerId of autosaveTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    autosaveTimersRef.current.clear();

    const unsynced = getUnsyncedLocalDrafts(storageKey);
    if (unsynced.length === 0) return { failedTransient: 0, fatalError: null };

    const qById = new Map(questions.map((q, idx) => [q.id, { q, idx }]));
    let failedTransient = 0;
    let fatalError: string | null = null;
    let expiredDetected = false;

    await Promise.all(
      unsynced.map(async ({ questionId, entry }) => {
        const match = qById.get(questionId);
        if (!match) return;
        try {
          const res = await saveMockAnswerRpc({
            attemptId,
            questionId,
            submittedAnswer: entry.answer as unknown as Json,
            isVisited: true,
            isMarkedForReview: entry.isMarkedForReview,
            responseTimeSeconds: 0,
            currentSectionId: match.q.section_id,
            currentQuestionIndex: match.idx,
          });
          if (
            res &&
            typeof res === 'object' &&
            !Array.isArray(res) &&
            (res as Record<string, unknown>).expired_attempt_auto_submitted === true
          ) {
            expiredDetected = true;
            return;
          }
          markLocalDraftSynced(storageKey, questionId, entry.seq);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Sync failed';
          if (isTransientNetworkError(msg)) failedTransient += 1;
          else fatalError = msg;
        }
      }),
    );

    if (expiredDetected) {
      await queryClient.invalidateQueries({ queryKey: ['student', 'mock_attempt', attemptId] });
      await queryClient.invalidateQueries({
        queryKey: ['student', 'mock_attempt_review', attemptId],
      });
      setSaveStatus('error');
      setErrorMsg('Mock test time expired; pending drafts were reconciled against server submission.');
      return {
        failedTransient,
        fatalError: fatalError ?? 'Attempt time expired',
        expired: true,
      };
    }

    if (failedTransient === 0 && !fatalError) {
      setSaveStatus('saved');
      setLastSavedLabel(new Date().toLocaleTimeString());
      await queryClient.invalidateQueries({ queryKey: ['student', 'mock_attempt', attemptId] });
    } else if (failedTransient > 0) {
      setSaveStatus('offline');
    }

    return { failedTransient, fatalError };
  }, [attemptId, queryClient, questions, storageKey]);

  const navigateToQuestion = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= questions.length) return;
      const nextQ = questions[nextIndex];
      const curQ = questions[currentIndex];
      if (!isSubmitted && mockTest && !mockTest.allow_section_switching && curQ && nextQ) {
        const secSortMap = new Map(sections.map((s) => [s.id, s.sort_order]));
        const curSort = curQ.section_id ? (secSortMap.get(curQ.section_id) ?? 1) : 1;
        const nextSort = nextQ.section_id ? (secSortMap.get(nextQ.section_id) ?? 1) : 1;
        if (nextSort < curSort) {
          return;
        }
      }
      setCurrentIndex(nextIndex);
      setVisitedLocal((prev) => ({ ...prev, [nextQ.id]: true }));
      questionEnteredAtRef.current = Date.now();

      // Mark question visited cleanly on server if previously unvisited
      if (!isSubmitted && !dbAnswerMap.get(nextQ.id)?.is_visited && !visitedLocal[nextQ.id]) {
        const ans = getEffectiveAnswer(nextQ.id);
        const marked = getEffectiveReviewFlag(nextQ.id);
        void saveMockAnswerRpc({
          attemptId,
          questionId: nextQ.id,
          submittedAnswer: ans as unknown as Json,
          isVisited: true,
          isMarkedForReview: marked,
          responseTimeSeconds: 0,
          currentSectionId: nextQ.section_id,
          currentQuestionIndex: nextIndex,
        }).catch(() => {
          // Non-fatal if offline; recorded locally via visitedLocal
        });
      }
    },
    [
      attemptId,
      currentIndex,
      dbAnswerMap,
      getEffectiveAnswer,
      getEffectiveReviewFlag,
      isSubmitted,
      mockTest,
      questions,
      sections,
      visitedLocal,
    ],
  );

  useEffect(() => {
    questionEnteredAtRef.current = Date.now();
  }, [currentIndex]);

  useEffect(() => {
    const timersMap = autosaveTimersRef.current;
    return () => {
      for (const timerId of timersMap.values()) window.clearTimeout(timerId);
      timersMap.clear();
    };
  }, []);

  useEffect(() => {
    if (!isLiveSupabase || isSubmitted || questions.length === 0) return;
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
  }, [flushAllPendingDrafts, isLiveSupabase, isSubmitted, questions.length, storageKey]);

  const submitMutation = useMutation({
    mutationFn: async (autoSubmit: boolean) => {
      setErrorMsg(null);
      if (!isSubmitted) {
        const { failedTransient, fatalError } = await flushAllPendingDrafts();
        if (!autoSubmit && failedTransient > 0) {
          throw new Error(
            `${failedTransient} unsynced response(s) remain offline. Reconnect before submitting.`,
          );
        }
        if (fatalError && !fatalError.toLowerCase().includes('expired')) {
          throw new Error(fatalError);
        }
      }
      return submitMockAttemptRpc(attemptId, autoSubmit);
    },
    onSuccess: async () => {
      clearLocalDrafts(storageKey);
      setSubmitSummaryOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['student', 'mock_attempt', attemptId] });
      await queryClient.invalidateQueries({ queryKey: ['student', 'mock_attempt_review', attemptId] });
      await queryClient.invalidateQueries({ queryKey: ['student', 'test_attempts', user?.id] });
      await queryClient.invalidateQueries({ queryKey: ['student', 'test_answers_meta', user?.id] });
    },
    onError: (err) => {
      autoSubmittedRef.current = false;
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit examination.');
    },
  });

  const submitMutateRef = useRef(submitMutation.mutate);
  useEffect(() => {
    submitMutateRef.current = submitMutation.mutate;
  }, [submitMutation.mutate]);

  // Restore last active question index cleanly on page reload / cross-tab resume
  useEffect(() => {
    if (restoredIndexRef.current || !attempt || questions.length === 0) return;
    restoredIndexRef.current = true;
    const savedIdx = attempt.current_question_index ?? 0;
    const clampedIdx = Math.min(Math.max(0, savedIdx), questions.length - 1);
    if (clampedIdx > 0) {
      const tid = window.setTimeout(() => setCurrentIndex(clampedIdx), 0);
      return () => window.clearTimeout(tid);
    }
  }, [attempt, questions.length]);

  // Re-evaluate deadline auto-submission upon reconnect if expiry passed while offline
  const attemptStatus = attempt?.status;
  const attemptExpiresAt = attempt?.expires_at ?? null;
  useEffect(() => {
    if (!isLiveSupabase || attemptStatus !== 'in_progress' || !attemptExpiresAt) return;
    const handleReconnectSubmit = () => {
      if (Date.now() >= new Date(attemptExpiresAt).getTime() && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitMutateRef.current(true);
      }
    };
    window.addEventListener('online', handleReconnectSubmit);
    return () => window.removeEventListener('online', handleReconnectSubmit);
  }, [attemptExpiresAt, attemptStatus, isLiveSupabase]);

  // Server-anchored countdown timer (expires_at) without tearing down on unrelated query refetches
  useEffect(() => {
    if (attemptStatus !== 'in_progress' || !attemptExpiresAt) return;
    const expiryMs = new Date(attemptExpiresAt).getTime();

    const tick = () => {
      const diff = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      setRemainingSeconds(diff);
      if (diff === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitMutateRef.current(true);
      }
    };

    const immediateId = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);

    return () => {
      window.clearTimeout(immediateId);
      window.clearInterval(interval);
    };
  }, [attemptExpiresAt, attemptStatus]);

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
  });

  const activeQuestion = questions[currentIndex];
  const activeSectionId = activeQuestion?.section_id ?? null;
  const activeSectionSort =
    sections.find((s) => s.id === activeSectionId)?.sort_order ?? 1;

  // Build 5-state palette items for ALL questions + filtered active section if multiple sections exist
  const allPaletteItems: PaletteQuestionEntry[] = useMemo(() => {
    const secSortMap = new Map(sections.map((s) => [s.id, s.sort_order]));
    return questions.map((q, idx) => {
      const dbAns = dbAnswerMap.get(q.id);
      const ans = getEffectiveAnswer(q.id);
      const isAnswered = isPayloadAnswered(q.question_type, ans);
      const isVisited =
        Boolean(visitedLocal[q.id]) || Boolean(dbAns?.is_visited) || idx === 0 || isAnswered;
      const isMarkedForReview = getEffectiveReviewFlag(q.id);
      const secSort = q.section_id ? (secSortMap.get(q.section_id) ?? 1) : 1;
      const restrictBackward =
        Boolean(mockTest && !mockTest.allow_section_switching) && secSort < activeSectionSort;

      return {
        questionId: q.id,
        sectionId: q.section_id,
        globalIndex: idx,
        displayNumber: idx + 1,
        isVisited,
        isAnswered,
        isMarkedForReview,
        isCorrect: dbAns?.is_correct ?? null,
        disabled: restrictBackward && !isSubmitted,
      };
    });
  }, [
    activeSectionSort,
    dbAnswerMap,
    getEffectiveAnswer,
    getEffectiveReviewFlag,
    isSubmitted,
    mockTest,
    questions,
    sections,
    visitedLocal,
  ]);

  const sectionSummaryRows = useMemo(() => {
    if (sections.length === 0) {
      return [{ title: 'All Questions', counts: computeNtaPaletteCounts(allPaletteItems) }];
    }
    return sections.map((sec) => {
      const items = allPaletteItems.filter((i) => i.sectionId === sec.id);
      return { title: sec.title, counts: computeNtaPaletteCounts(items) };
    });
  }, [allPaletteItems, sections]);

  const buildRelatedContext = useCallback(
    (q: MockQuestionItem): RelatedLearningContext => ({
      unitTitle: q.unit_id ? (syllabusLookups.units.get(q.unit_id) ?? null) : null,
      topicTitle: q.topic_id ? (syllabusLookups.topics.get(q.topic_id) ?? null) : null,
      materials: (materialsQuery.data ?? [])
        .filter((m) => (q.topic_id ? m.topic_id === q.topic_id : q.unit_id ? m.unit_id === q.unit_id : false))
        .map((m) => ({ id: m.id, title: m.title })),
      videos: (videosQuery.data ?? [])
        .filter((v) => (q.topic_id ? v.topic_id === q.topic_id : q.unit_id ? v.unit_id === q.unit_id : false))
        .map((v) => ({ id: v.id, title: v.title })),
      pyqCount: (pyqsQuery.data ?? []).filter((p) =>
        q.topic_id ? p.question.topic_id === q.topic_id : q.unit_id ? p.question.unit_id === q.unit_id : false,
      ).length,
    }),
    [materialsQuery.data, pyqsQuery.data, syllabusLookups, videosQuery.data],
  );

  const topicBreakdownResult = useMemo(() => {
    if (!isSubmitted) return [];
    const map = new Map<string, { label: string; attempted: number; correct: number }>();
    for (const q of questions) {
      if (!q.topic_id) continue;
      const ans = dbAnswerMap.get(q.id);
      const label = syllabusLookups.topics.get(q.topic_id) ?? 'Topic';
      const cur = map.get(q.topic_id) ?? { label, attempted: 0, correct: 0 };
      if (ans?.is_answered) cur.attempted += 1;
      if (ans?.is_correct) cur.correct += 1;
      map.set(q.topic_id, cur);
    }
    return Array.from(map.values());
  }, [dbAnswerMap, isSubmitted, questions, syllabusLookups.topics]);

  if (!isLiveSupabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Mock Examination Simulator"
          title="Live Mock Attempt"
          description="Mock attempts require an authenticated student profile connected to Supabase."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/student/mocks">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Mock Center
              </Link>
            </Button>
          }
        />
        <DemoDataNotice label="Demo Mode Active — Connect Supabase and sign in to take timed mock examinations with server-authoritative grading." />
      </div>
    );
  }

  if (attemptQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="h-96 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
      </div>
    );
  }

  if (attemptQuery.error || !attempt || !mockTest) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-rose-600">
            <AlertCircle className="h-5 w-5" />
            Mock Attempt Unavailable
          </CardTitle>
          <CardDescription>
            {attemptQuery.error instanceof Error
              ? attemptQuery.error.message
              : 'This attempt does not exist or belongs to another student.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/student/mocks">Return to Mock Center</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const sectionBreakdownRows: MockSectionBreakdownItem[] = Array.isArray(attempt.section_breakdown)
    ? (attempt.section_breakdown as unknown as MockSectionBreakdownItem[])
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${mockTest.test_mode.replace('_', ' ').toUpperCase()} · ATTEMPT #${attempt.attempt_number}`}
        title={mockTest.title}
        description={
          isSubmitted
            ? `Status: ${attempt.status.replace('_', ' ').toUpperCase()} — View scorecard, sectional breakdown, and released answer explanations.`
            : 'Computer-Based Test Simulator · Responses autosave automatically to PostgreSQL.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isSubmitted && remainingSeconds !== null && (
              <Badge
                variant={remainingSeconds < 300 ? 'rose' : 'indigo'}
                className="gap-1.5 px-3 py-1 font-mono text-sm"
              >
                <Clock className="h-3.5 w-3.5" />
                {formatClock(remainingSeconds)}
              </Badge>
            )}
            {!isSubmitted && (
              <Button
                type="button"
                size="sm"
                disabled={submitMutation.isPending}
                onClick={() => setSubmitSummaryOpen(true)}
              >
                <Send className="mr-1.5 h-4 w-4" />
                Submit Exam
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link to="/student/mocks">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Mock Center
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

      {!isSubmitted && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              Answer keys isolated until submission ({mockTest.answer_release_policy.replace('_', ' ')}).
            </span>
          </div>
          <div>
            {saveStatus === 'saving' && <span className="text-indigo-600">Saving response...</span>}
            {saveStatus === 'saved' && (
              <span className="text-emerald-600">Autosaved {lastSavedLabel ?? ''}</span>
            )}
            {saveStatus === 'offline' && (
              <span className="text-amber-600">Offline — saved locally &amp; queued to sync</span>
            )}
            {saveStatus === 'error' && (
              <span className="text-rose-600">Server rejected update (check error banner)</span>
            )}
            {saveStatus === 'idle' && <span>Autosave active</span>}
          </div>
        </div>
      )}

      {/* Section Switcher Bar */}
      {sections.length > 0 && (
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2.5 sm:flex-wrap dark:border-slate-800 dark:bg-slate-900">
          <span className="shrink-0 px-2 text-xs font-semibold text-slate-500">Sections:</span>
          {sections.map((sec) => {
            const firstIdx = questions.findIndex((q) => q.section_id === sec.id);
            const isActive = sec.id === activeSectionId;
            const disabled =
              !isSubmitted && !mockTest.allow_section_switching && sec.sort_order < activeSectionSort;
            return (
              <Button
                key={sec.id}
                type="button"
                size="sm"
                className="shrink-0"
                disabled={disabled || firstIdx === -1}
                variant={isActive ? 'default' : 'outline'}
                onClick={() => firstIdx !== -1 && navigateToQuestion(firstIdx)}
              >
                {sec.title} ({questions.filter((q) => q.section_id === sec.id).length})
              </Button>
            );
          })}
        </div>
      )}

      {/* Post-Submission Results Scorecard */}
      {isSubmitted && (
        <div className="space-y-4">
          <Card className="border-indigo-200 bg-indigo-50/30 dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Mock Examination Result Scorecard
              </CardTitle>
              <CardDescription>
                Evaluated authoritatively on PostgreSQL · Stored separately from Practice &amp; PYQ stats.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Total Marks</p>
                <p className="mt-1 font-mono text-xl font-bold">
                  {attempt.total_score} / {attempt.max_marks}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Percentage</p>
                <p className="mt-1 font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {formatPercent(attempt.percentage_pct)}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Accuracy</p>
                <p className="mt-1 font-mono text-xl font-bold text-emerald-600">
                  {formatPercent(attempt.accuracy_pct)}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Correct</p>
                <p className="mt-1 font-mono text-xl font-bold text-emerald-600">{attempt.correct_count}</p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Incorrect / Unanswered</p>
                <p className="mt-1 font-mono text-xl font-bold text-rose-600">
                  {attempt.incorrect_count} / {attempt.unattempted_count}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-xs text-slate-500">Time Taken</p>
                <p className="mt-1 font-mono text-xl font-bold">{formatClock(attempt.time_spent_seconds)}</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Paper &amp; Section Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {sectionBreakdownRows.length === 0 ? (
                  <p className="text-slate-500">No sectional breakdown recorded.</p>
                ) : (
                  sectionBreakdownRows.map((sec, idx) => {
                    const pct = sec.max_marks > 0 ? Math.max(0, Math.round((sec.marks_obtained / sec.max_marks) * 100)) : 0;
                    return (
                      <div key={`${sec.title}-${idx}`} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-semibold">
                            {sec.paper_number ? `Paper ${sec.paper_number}: ` : ''}
                            {sec.title}
                          </span>
                          <span className="font-mono text-slate-500">
                            {sec.marks_obtained}/{sec.max_marks} ({sec.correct}/{sec.attempted} acc ·{' '}
                            {sec.time_spent_seconds}s)
                          </span>
                        </div>
                        <Progress value={pct} className="h-1.5" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Topic-Wise Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {topicBreakdownResult.length === 0 ? (
                  <p className="text-slate-500">No topic tags mapped in this mock test.</p>
                ) : (
                  topicBreakdownResult.slice(0, 8).map((row) => {
                    const acc = row.attempted > 0 ? Math.round((row.correct / row.attempted) * 100) : 0;
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-medium">{row.label}</span>
                          <span className="font-mono text-slate-500">
                            {row.correct}/{row.attempted} ({acc}%)
                          </span>
                        </div>
                        <Progress value={acc} className="h-1.5" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {reviewQuery.error && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {reviewQuery.error instanceof Error
                  ? reviewQuery.error.message
                  : 'Detailed answer keys are withheld according to the answer release policy.'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main CBT Workspace */}
      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        <div className="space-y-4">
          {activeQuestion && (() => {
            const effectiveValue = getEffectiveAnswer(activeQuestion.id);
            const isMarked = getEffectiveReviewFlag(activeQuestion.id);
            const dbRow = dbAnswerMap.get(activeQuestion.id);
            const reviewItem: MockAttemptReviewItem | null = reviewMap.get(activeQuestion.id) ?? null;
            const bm = bookmarkMap.get(activeQuestion.id);

            const adaptedQuestion: SafePracticeQuestion = {
              ...activeQuestion,
              marks: activeQuestion.effective_marks,
              negative_marks: activeQuestion.effective_negative_marks,
            };

            const evaluationStatus =
              isSubmitted && dbRow?.is_answered
                ? {
                    isCorrect: dbRow.is_correct,
                    marksAwarded: Number(dbRow.marks_awarded ?? 0),
                  }
                : null;

            return (
              <PracticeQuestionCard
                question={adaptedQuestion}
                questionNumber={currentIndex + 1}
                totalQuestions={questions.length}
                value={effectiveValue}
                onChange={(nextPayload) => {
                  setDraftAnswers((prev) => ({ ...prev, [activeQuestion.id]: nextPayload }));
                  scheduleAutosave(activeQuestion, nextPayload, isMarked, currentIndex);
                }}
                isMarkedForReview={isMarked}
                onToggleMarkForReview={() => {
                  const nextFlag = !isMarked;
                  setDraftReviewFlags((prev) => ({ ...prev, [activeQuestion.id]: nextFlag }));
                  void flushAnswerToServer(activeQuestion, effectiveValue, nextFlag, currentIndex);
                }}
                onClearResponse={() => {
                  const empty: SubmittedResponsePayload = {};
                  setDraftAnswers((prev) => ({ ...prev, [activeQuestion.id]: empty }));
                  void flushAnswerToServer(activeQuestion, empty, isMarked, currentIndex);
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
                isLocked={isSubmitted}
                canRevealImmediately={false}
                isRevealed={Boolean(isSubmitted && reviewItem)}
                relatedContext={buildRelatedContext(activeQuestion)}
              />
            );
          })()}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              className="min-h-[42px]"
              disabled={
                currentIndex === 0 ||
                Boolean(allPaletteItems[currentIndex - 1]?.disabled)
              }
              onClick={() => navigateToQuestion(currentIndex - 1)}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Previous
            </Button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Q{currentIndex + 1}/{questions.length}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="lg:hidden"
                onClick={() => setMobilePaletteOpen(true)}
              >
                <LayoutGrid className="mr-1.5 h-3.5 w-3.5" />
                Palette
              </Button>
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-[42px]"
              disabled={currentIndex >= questions.length - 1}
              onClick={() => navigateToQuestion(currentIndex + 1)}
            >
              Next
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="hidden lg:block">
          <NtaQuestionPalette
            items={allPaletteItems}
            activeIndex={currentIndex}
            isSubmitted={isSubmitted}
            onSelectQuestion={navigateToQuestion}
          />
        </div>
      </div>

      {/* MOBILE QUESTION PALETTE DIALOG */}
      <Dialog open={mobilePaletteOpen} onOpenChange={setMobilePaletteOpen}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Question Palette</DialogTitle>
            <DialogDescription>
              Tap any question number to jump cleanly across your paper.
            </DialogDescription>
          </DialogHeader>
          <NtaQuestionPalette
            items={allPaletteItems}
            activeIndex={currentIndex}
            isSubmitted={isSubmitted}
            onSelectQuestion={(idx) => {
              navigateToQuestion(idx);
              setMobilePaletteOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* PRE-SUBMISSION SUMMARY DIALOG */}
      <Dialog open={submitSummaryOpen} onOpenChange={setSubmitSummaryOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Pre-Submission Examination Summary</DialogTitle>
            <DialogDescription>
              Review your section counts carefully. Once submitted, responses are locked and scored on the server.
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500 dark:border-slate-800">
                  <th className="py-2">Section</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2 text-right">Answered</th>
                  <th className="py-2 text-right">Not Ans</th>
                  <th className="py-2 text-right">Marked</th>
                  <th className="py-2 text-right">Not Visited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sectionSummaryRows.map((row) => (
                  <tr key={row.title}>
                    <td className="py-2 font-medium">{row.title}</td>
                    <td className="py-2 text-right font-mono">{row.counts.total}</td>
                    <td className="py-2 text-right font-mono text-emerald-600">
                      {row.counts.answered + row.counts.answeredAndMarked}
                    </td>
                    <td className="py-2 text-right font-mono text-rose-600">{row.counts.notAnswered}</td>
                    <td className="py-2 text-right font-mono text-amber-600">
                      {row.counts.marked + row.counts.answeredAndMarked}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-500">{row.counts.notVisited}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
            <Button variant="outline" className="min-h-[42px] w-full sm:w-auto" onClick={() => setSubmitSummaryOpen(false)}>
              Back to Exam
            </Button>
            <Button
              className="min-h-[42px] w-full sm:w-auto"
              disabled={submitMutation.isPending}
              onClick={() => submitMutation.mutate(false)}
            >
              {submitMutation.isPending ? 'Submitting...' : 'Confirm Final Submission'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
