import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flag,
  Search,
  StickyNote,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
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
import { Input } from '../../components/ui/input';
import { Progress } from '../../components/ui/progress';
import { useAuth } from '../../contexts/AuthContext';
import { resolveExamPaperNumber } from '../../lib/examPaper';
import {
  calculateSyllabusAnalytics,
  calculateUnitCompletionPct,
  type TopicProgressSnapshot,
} from '../../lib/progress';
import type { TopicMasteryStatusDb } from '../../lib/supabase/types';
import {
  listStudentSubtopicProgress,
  listStudentTopicProgress,
  upsertStudentSubtopicProgress,
  upsertStudentTopicProgress,
  type StudentSubtopicProgressRow,
  type StudentTopicProgressRow,
} from '../../services/studentProgressService';
import {
  fetchStudentSyllabusTree,
  listPublishedPaper2Subjects,
  type PaperRow,
  type SyllabusSubtopicRow,
  type SyllabusTopicRow,
  type SyllabusUnitRow,
} from '../../services/syllabusService';

const DEMO_SYLLABUS_TREE = {
  papers: [
    {
      id: 'demo-p1',
      exam_cycle_id: 'demo-cycle',
      subject_id: 'demo-s1',
      paper_number: 1,
      code: 'PAPER-1-2027',
      title: 'Paper 1 — Teaching & Research Aptitude',
      description: 'General Paper across 10 standardized UGC NET units',
      total_questions: null,
      total_marks: null,
      duration_minutes: null,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'demo-p2',
      exam_cycle_id: 'demo-cycle',
      subject_id: 'demo-s2',
      paper_number: 2,
      code: 'PAPER-2-2027',
      title: 'Paper 2 — Configurable Subject Syllabus',
      description: 'Subject-specific units configured per student',
      total_questions: null,
      total_marks: null,
      duration_minutes: null,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
  ] satisfies PaperRow[],
  units: [
    {
      id: 'demo-u1',
      paper_id: 'demo-p1',
      unit_number: 1,
      title: 'Unit 1 · Teaching Aptitude',
      description: 'Concept, objectives, learner characteristics & evaluation',
      learning_objectives: null,
      estimated_hours: 12,
      difficulty_level: 'foundational' as const,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'demo-u2',
      paper_id: 'demo-p1',
      unit_number: 2,
      title: 'Unit 2 · Research Aptitude',
      description: 'Research methods, sampling, ethics & thesis formatting',
      learning_objectives: null,
      estimated_hours: 14,
      difficulty_level: 'moderate' as const,
      sort_order: 2,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'demo-u3',
      paper_id: 'demo-p2',
      unit_number: 1,
      title: 'Unit 1 · Core Subject Foundations',
      description: 'Configured Paper 2 foundational unit',
      learning_objectives: null,
      estimated_hours: 18,
      difficulty_level: 'moderate' as const,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
  ] satisfies SyllabusUnitRow[],
  topics: [
    {
      id: 'demo-t1',
      unit_id: 'demo-u1',
      topic_code: 'P1-U1-T1',
      title: 'Levels of Teaching (Memory, Understanding, Reflective)',
      description: 'Core pedagogical hierarchy and classroom application',
      learning_objectives: null,
      estimated_minutes: 60,
      difficulty_level: 'foundational' as const,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'demo-t2',
      unit_id: 'demo-u2',
      topic_code: 'P1-U2-T1',
      title: 'Research Ethics & Publication Integrity',
      description: 'Plagiarism levels, authorship norms, and committee rules',
      learning_objectives: null,
      estimated_minutes: 75,
      difficulty_level: 'moderate' as const,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'demo-t3',
      unit_id: 'demo-u3',
      topic_code: 'P2-U1-T1',
      title: 'Paper 2 Core Theoretical Framework',
      description: 'Subject-specific core principles',
      learning_objectives: null,
      estimated_minutes: 90,
      difficulty_level: 'advanced' as const,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
  ] satisfies SyllabusTopicRow[],
  subtopics: [
    {
      id: 'demo-st1',
      topic_id: 'demo-t1',
      title: 'Herbartian Memory Level vs. Hunt Reflective Level',
      description: null,
      study_notes_summary: null,
      estimated_minutes: 25,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'demo-st2',
      topic_id: 'demo-t2',
      title: 'UGC Plagiarism Threshold Levels (0–3)',
      description: null,
      study_notes_summary: null,
      estimated_minutes: 30,
      sort_order: 1,
      status: 'published' as const,
      created_by: null,
      created_at: '',
      updated_at: '',
    },
  ] satisfies SyllabusSubtopicRow[],
};

const STATUS_BADGE_MAP: Record<
  TopicMasteryStatusDb,
  { label: string; variant: 'neutral' | 'blue' | 'emerald' | 'amber' | 'indigo' }
> = {
  not_started: { label: 'Not Started', variant: 'neutral' },
  in_progress: { label: 'In Progress', variant: 'blue' },
  completed: { label: 'Completed', variant: 'emerald' },
  needs_revision: { label: 'Needs Revision', variant: 'amber' },
  mastered: { label: 'Mastered', variant: 'indigo' },
};

export function StudentSyllabusPage() {
  const { user, isSupabaseReady, updatePaper2Subject } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TopicMasteryStatusDb | 'weak'>('all');
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [demoSubjectDraft, setDemoSubjectDraft] = useState(user?.paper2Subject ?? '');
  const [demoTopicOverrides, setDemoTopicOverrides] = useState<
    Record<string, Partial<StudentTopicProgressRow>>
  >({
    'demo-t1': {
      status: 'completed',
      confidence_level: 4,
      is_weak_flagged: false,
      completed_at: '2026-12-14T10:00:00Z',
    },
    'demo-t2': {
      status: 'needs_revision',
      confidence_level: 2,
      is_weak_flagged: true,
      last_revised_at: '2026-12-15T09:00:00Z',
    },
  });
  const [demoSubtopicOverrides, setDemoSubtopicOverrides] = useState<
    Record<string, Partial<StudentSubtopicProgressRow>>
  >({});

  // Notes modal state
  const [notesModalTarget, setNotesModalTarget] = useState<{
    kind: 'topic' | 'subtopic';
    id: string;
    title: string;
    notes: string;
    status: TopicMasteryStatusDb;
    confidence: number;
    isWeak: boolean;
  } | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const subjectsQuery = useQuery({
    queryKey: ['student', 'paper2-subjects'],
    queryFn: listPublishedPaper2Subjects,
    enabled: isLiveSupabase,
  });

  const treeQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });

  const topicProgressQuery = useQuery({
    queryKey: ['student', 'topic-progress', user?.id],
    queryFn: () => listStudentTopicProgress(user!.id),
    enabled: isLiveSupabase,
  });

  const subtopicProgressQuery = useQuery({
    queryKey: ['student', 'subtopic-progress', user?.id],
    queryFn: () => listStudentSubtopicProgress(user!.id),
    enabled: isLiveSupabase,
  });

  const topicMutation = useMutation({
    mutationFn: async (params: {
      topicId: string;
      status: TopicMasteryStatusDb;
      personalNotes?: string;
      confidenceLevel?: number;
      isWeakFlagged?: boolean;
      existing?: StudentTopicProgressRow;
    }) => {
      if (!isLiveSupabase || !user) {
        setDemoTopicOverrides((prev) => ({
          ...prev,
          [params.topicId]: {
            ...prev[params.topicId],
            status: params.status,
            personal_notes: params.personalNotes ?? prev[params.topicId]?.personal_notes ?? null,
            confidence_level:
              params.confidenceLevel ?? prev[params.topicId]?.confidence_level ?? 3,
            is_weak_flagged:
              params.isWeakFlagged ?? prev[params.topicId]?.is_weak_flagged ?? false,
            completed_at:
              params.status === 'completed' || params.status === 'mastered'
                ? new Date().toISOString()
                : null,
            last_revised_at:
              params.status === 'needs_revision'
                ? new Date().toISOString()
                : prev[params.topicId]?.last_revised_at ?? null,
          },
        }));
        return null;
      }
      return upsertStudentTopicProgress({
        userId: user.id,
        topicId: params.topicId,
        status: params.status,
        personalNotes: params.personalNotes,
        confidenceLevel: params.confidenceLevel,
        isWeakFlagged: params.isWeakFlagged,
        existing: params.existing,
      });
    },
    onSuccess: () => {
      if (isLiveSupabase) {
        queryClient.invalidateQueries({ queryKey: ['student', 'topic-progress', user?.id] });
      }
      setFeedbackMsg('Topic progress saved.');
    },
  });

  const subtopicMutation = useMutation({
    mutationFn: async (params: {
      subtopicId: string;
      status: TopicMasteryStatusDb;
      personalNotes?: string;
      confidenceLevel?: number;
      isWeakFlagged?: boolean;
      existing?: StudentSubtopicProgressRow;
    }) => {
      if (!isLiveSupabase || !user) {
        setDemoSubtopicOverrides((prev) => ({
          ...prev,
          [params.subtopicId]: {
            ...prev[params.subtopicId],
            status: params.status,
            personal_notes: params.personalNotes ?? prev[params.subtopicId]?.personal_notes ?? null,
            confidence_level:
              params.confidenceLevel ?? prev[params.subtopicId]?.confidence_level ?? 3,
            is_weak_flagged:
              params.isWeakFlagged ?? prev[params.subtopicId]?.is_weak_flagged ?? false,
          },
        }));
        return null;
      }
      return upsertStudentSubtopicProgress({
        userId: user.id,
        subtopicId: params.subtopicId,
        status: params.status,
        personalNotes: params.personalNotes,
        confidenceLevel: params.confidenceLevel,
        isWeakFlagged: params.isWeakFlagged,
        existing: params.existing,
      });
    },
    onSuccess: () => {
      if (isLiveSupabase) {
        queryClient.invalidateQueries({ queryKey: ['student', 'subtopic-progress', user?.id] });
      }
      setFeedbackMsg('Subtopic progress saved.');
    },
  });

  const activeTree = isLiveSupabase
    ? (treeQuery.data ?? { papers: [], units: [], topics: [], subtopics: [] })
    : DEMO_SYLLABUS_TREE;

  const topicProgressMap = useMemo(() => {
    const map = new Map<string, Partial<StudentTopicProgressRow>>();
    if (isLiveSupabase) {
      for (const row of topicProgressQuery.data ?? []) {
        map.set(row.topic_id, row);
      }
    } else {
      for (const [id, row] of Object.entries(demoTopicOverrides)) {
        map.set(id, row);
      }
    }
    return map;
  }, [isLiveSupabase, topicProgressQuery.data, demoTopicOverrides]);

  const subtopicProgressMap = useMemo(() => {
    const map = new Map<string, Partial<StudentSubtopicProgressRow>>();
    if (isLiveSupabase) {
      for (const row of subtopicProgressQuery.data ?? []) {
        map.set(row.subtopic_id, row);
      }
    } else {
      for (const [id, row] of Object.entries(demoSubtopicOverrides)) {
        map.set(id, row);
      }
    }
    return map;
  }, [isLiveSupabase, subtopicProgressQuery.data, demoSubtopicOverrides]);

  const paperById = new Map(activeTree.papers.map((p) => [p.id, p]));
  const unitById = new Map(activeTree.units.map((u) => [u.id, u]));

  const analyticsSnapshots: TopicProgressSnapshot[] = activeTree.topics.map((topic) => {
    const unit = unitById.get(topic.unit_id);
    const paper = unit ? paperById.get(unit.paper_id) : undefined;
    const progress = topicProgressMap.get(topic.id);
    return {
      topicId: topic.id,
      unitId: topic.unit_id,
      paperNumber: resolveExamPaperNumber(paper?.paper_number),
      title: topic.title,
      status: progress?.status ?? 'not_started',
      isWeakFlagged: Boolean(progress?.is_weak_flagged),
      completedAt: progress?.completed_at ?? null,
      lastRevisedAt: progress?.last_revised_at ?? null,
    };
  });

  const analytics = calculateSyllabusAnalytics(analyticsSnapshots);

  const handleSelectPaper2Subject = async (subjectId: string) => {
    const selected = (subjectsQuery.data ?? []).find((s) => s.id === subjectId);
    if (!selected) return;
    await updatePaper2Subject(selected.name, selected.id);
    queryClient.invalidateQueries({ queryKey: ['student', 'syllabus'] });
    setFeedbackMsg(
      `Selected Paper 2 subject: ${selected.name}. Existing topic progress has been preserved.`,
    );
  };

  const q = searchTerm.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 3 · Syllabus & Persistent Progress"
        title="Hierarchical Syllabus & Topic Tracker"
        description={`Active Paper 2 Subject: ${user?.paper2Subject ?? 'Configurable Subject'}. Track Paper 1 and Paper 2 down to subtopics with personal notes and revision flags.`}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/student">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      {!isLiveSupabase && (
        <DemoDataNotice label="Demo Syllabus Mode — Interactive controls below update local preview state only. Sign in with a real Supabase Student account to persist topic progress across sessions." />
      )}

      {feedbackMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {feedbackMsg}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Paper 2 Subject Selector (Non-destructive) */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Paper 2 Subject Configuration
            </p>
            <p className="text-xs text-slate-500">
              Switch your Paper 2 subject anytime. All prior topic and subtopic progress remains safely stored.
            </p>
          </div>
          {isLiveSupabase ? (
            <select
              aria-label="Select Paper 2 subject"
              value={user?.paper2SubjectId ?? ''}
              onChange={(e) => handleSelectPaper2Subject(e.target.value)}
              className="h-10 min-w-[240px] rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All / Select Paper 2 Subject...</option>
              {(subjectsQuery.data ?? []).map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.name} ({subj.subject_code})
                </option>
              ))}
            </select>
          ) : (
            <div className="flex gap-2">
              <Input
                value={demoSubjectDraft}
                onChange={(e) => setDemoSubjectDraft(e.target.value)}
                placeholder="Enter Paper 2 subject"
                className="h-9 w-56 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => updatePaper2Subject(demoSubjectDraft.trim() || 'Configurable Subject')}
              >
                Apply
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Progress Analytics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overall Syllabus Completion</CardDescription>
            <CardTitle className="font-mono text-2xl">{analytics.overallSyllabusPct}%</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Progress value={analytics.overallSyllabusPct} />
            <p className="text-[11px] text-slate-500">
              Paper 1: {analytics.paper1CompletionPct}% · Paper 2: {analytics.paper2CompletionPct}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Syllabus Scope</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {activeTree.units.length} Units · {analytics.totalTopics} Topics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">
              {activeTree.subtopics.length} subtopics structured
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed vs. Pending</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {analytics.completedTopics} / {analytics.pendingTopics}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">
              {analytics.inProgressTopics} currently in progress
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Revision &amp; Weak Topics</CardDescription>
            <CardTitle className="font-mono text-2xl text-amber-600 dark:text-amber-400">
              {analytics.needsRevisionTopics} Rev · {analytics.weakTopicsCount} Weak
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-slate-500">
              Syllabus coverage ≠ Mock exam readiness
            </p>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        <strong>Transparent Progress Formula:</strong> {analytics.formulaDescription}
      </p>

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter units, topics, or subtopics..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'not_started', label: 'Not Started' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'completed', label: 'Completed' },
            { id: 'needs_revision', label: 'Needs Revision' },
            { id: 'weak', label: 'Weak Flagged' },
          ].map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={statusFilter === item.id ? 'default' : 'outline'}
              onClick={() => setStatusFilter(item.id as typeof statusFilter)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Expandable Syllabus Tree */}
      {isLiveSupabase && treeQuery.isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      ) : activeTree.papers.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-500">
            No published syllabus papers found yet. Admins can publish Paper 1 and Paper 2 units in{' '}
            <Link to="/admin/syllabus" className="font-semibold text-indigo-600 underline">
              Syllabus Management
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {activeTree.papers.map((paper) => {
            const paperUnits = activeTree.units.filter((u) => u.paper_id === paper.id);
            return (
              <Card key={paper.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={paper.paper_number === 1 ? 'blue' : 'indigo'}>
                        Paper {paper.paper_number}
                      </Badge>
                      <span className="font-mono text-xs text-slate-500">{paper.code}</span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {paper.paper_number === 1
                        ? `${analytics.paper1CompletionPct}% Completed`
                        : `${analytics.paper2CompletionPct}% Completed`}
                    </span>
                  </div>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    {paper.title}
                  </CardTitle>
                  {paper.description && <CardDescription>{paper.description}</CardDescription>}
                </CardHeader>

                <CardContent className="space-y-3">
                  {paperUnits.length === 0 ? (
                    <p className="text-xs text-slate-500">No published units in this paper yet.</p>
                  ) : (
                    paperUnits.map((unit) => {
                      const unitTopics = activeTree.topics.filter((t) => t.unit_id === unit.id);
                      const unitPct = calculateUnitCompletionPct(
                        unitTopics.map((t) => ({
                          status: topicProgressMap.get(t.id)?.status ?? 'not_started',
                        })),
                      );
                      const filteredTopics = unitTopics.filter((topic) => {
                        const prog = topicProgressMap.get(topic.id);
                        const status = prog?.status ?? 'not_started';
                        const isWeak = Boolean(prog?.is_weak_flagged);
                        const matchesStatus =
                          statusFilter === 'all' ||
                          (statusFilter === 'weak' ? isWeak : status === statusFilter);
                        const matchesText =
                          !q ||
                          topic.title.toLowerCase().includes(q) ||
                          unit.title.toLowerCase().includes(q);
                        return matchesStatus && matchesText;
                      });

                      if (q && filteredTopics.length === 0 && !unit.title.toLowerCase().includes(q)) {
                        return null;
                      }

                      const isUnitExpanded = expandedUnits[unit.id] ?? true;

                      return (
                        <div
                          key={unit.id}
                          className="rounded-xl border border-slate-200/90 dark:border-slate-800"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUnits((prev) => ({
                                ...prev,
                                [unit.id]: !isUnitExpanded,
                              }))
                            }
                            className="flex w-full items-center justify-between gap-3 rounded-xl p-3.5 text-left transition-colors hover:bg-indigo-50/45 dark:hover:bg-slate-900/40 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              {isUnitExpanded ? (
                                <ChevronDown className="h-4 w-4 text-slate-400" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400" />
                              )}
                              <div>
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {unit.title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {unitTopics.length} topics · {unit.estimated_hours}h ·{' '}
                                  {unit.difficulty_level}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="hidden w-24 sm:block">
                                <Progress value={unitPct} className="h-1.5" />
                              </div>
                              <span className="font-mono text-xs font-semibold">{unitPct}%</span>
                            </div>
                          </button>

                          {isUnitExpanded && (
                            <div className="space-y-2 border-t border-slate-200/80 p-3 dark:border-slate-800">
                              {filteredTopics.length === 0 ? (
                                <p className="py-2 text-xs text-slate-400">
                                  No topics match the selected filter.
                                </p>
                              ) : (
                                filteredTopics.map((topic) => {
                                  const prog = topicProgressMap.get(topic.id);
                                  const status: TopicMasteryStatusDb =
                                    prog?.status ?? 'not_started';
                                  const isWeak = Boolean(prog?.is_weak_flagged);
                                  const confidence = prog?.confidence_level ?? 3;
                                  const childSubtopics = activeTree.subtopics.filter(
                                    (s) => s.topic_id === topic.id,
                                  );
                                  const isTopicExpanded = expandedTopics[topic.id] ?? false;
                                  const badgeMeta = STATUS_BADGE_MAP[status];

                                  return (
                                    <div
                                      key={topic.id}
                                      className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-900/40"
                                    >
                                      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                                        <div className="space-y-1">
                                          <div className="flex flex-wrap items-center gap-2">
                                            {childSubtopics.length > 0 && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedTopics((prev) => ({
                                                    ...prev,
                                                    [topic.id]: !isTopicExpanded,
                                                  }))
                                                }
                                                aria-label={`Toggle subtopics for ${topic.title}`}
                                                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-indigo-100/80 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-indigo-300"
                                              >
                                                {isTopicExpanded ? (
                                                  <ChevronDown className="h-3.5 w-3.5" />
                                                ) : (
                                                  <ChevronRight className="h-3.5 w-3.5" />
                                                )}
                                              </button>
                                            )}
                                            <Badge variant={badgeMeta.variant}>
                                              {badgeMeta.label}
                                            </Badge>
                                            {isWeak && (
                                              <Badge variant="rose">
                                                <AlertCircle className="h-3 w-3" /> Weak Topic
                                              </Badge>
                                            )}
                                            <span className="font-mono text-[11px] text-slate-400">
                                              {topic.estimated_minutes}m · Conf {confidence}/5
                                            </span>
                                          </div>
                                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                            {topic.title}
                                          </p>
                                          {(prog?.completed_at || prog?.last_revised_at) && (
                                            <p className="text-[11px] text-slate-400">
                                              {prog.completed_at &&
                                                `Completed: ${new Date(prog.completed_at).toLocaleDateString()} `}
                                              {prog.last_revised_at &&
                                                `· Revised: ${new Date(prog.last_revised_at).toLocaleDateString()}`}
                                            </p>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <select
                                            aria-label={`Status for ${topic.title}`}
                                            value={status}
                                            onChange={(e) =>
                                              topicMutation.mutate({
                                                topicId: topic.id,
                                                status: e.target.value as TopicMasteryStatusDb,
                                                existing: prog as StudentTopicProgressRow | undefined,
                                              })
                                            }
                                            className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:h-8 sm:min-h-[32px] dark:border-slate-700 dark:bg-slate-900"
                                          >
                                            <option value="not_started">Not Started</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="completed">Completed</option>
                                            <option value="needs_revision">Needs Revision</option>
                                          </select>

                                          <Button
                                            size="sm"
                                            variant={isWeak ? 'destructive' : 'outline'}
                                            onClick={() =>
                                              topicMutation.mutate({
                                                topicId: topic.id,
                                                status,
                                                isWeakFlagged: !isWeak,
                                                existing: prog as StudentTopicProgressRow | undefined,
                                              })
                                            }
                                            title="Flag as weak topic"
                                          >
                                            <Flag className="h-3 w-3" />
                                            {isWeak ? 'Weak' : 'Flag'}
                                          </Button>

                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                              setNotesModalTarget({
                                                kind: 'topic',
                                                id: topic.id,
                                                title: topic.title,
                                                notes: prog?.personal_notes ?? '',
                                                status,
                                                confidence,
                                                isWeak,
                                              })
                                            }
                                          >
                                            <StickyNote className="h-3 w-3" />
                                            Notes
                                          </Button>
                                        </div>
                                      </div>

                                      {/* Subtopics */}
                                      {isTopicExpanded && childSubtopics.length > 0 && (
                                        <div className="mt-3 space-y-1.5 border-l-2 border-indigo-200 pl-3 dark:border-indigo-900">
                                          {childSubtopics.map((sub) => {
                                            const subProg = subtopicProgressMap.get(sub.id);
                                            const subStatus: TopicMasteryStatusDb =
                                              subProg?.status ?? 'not_started';
                                            return (
                                              <div
                                                key={sub.id}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white p-2 text-xs dark:bg-slate-950/60"
                                              >
                                                <div>
                                                  <span className="font-medium text-slate-800 dark:text-slate-200">
                                                    {sub.title}
                                                  </span>
                                                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                                                    {sub.estimated_minutes}m
                                                  </span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                  <select
                                                    aria-label={`Status for subtopic ${sub.title}`}
                                                    value={subStatus}
                                                    onChange={(e) =>
                                                      subtopicMutation.mutate({
                                                        subtopicId: sub.id,
                                                        status: e.target.value as TopicMasteryStatusDb,
                                                        existing: subProg as
                                                          | StudentSubtopicProgressRow
                                                          | undefined,
                                                      })
                                                    }
                                                    className="h-7 rounded border border-slate-200 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                                  >
                                                    <option value="not_started">Not Started</option>
                                                    <option value="in_progress">In Progress</option>
                                                    <option value="completed">Completed</option>
                                                    <option value="needs_revision">Needs Revision</option>
                                                  </select>
                                                  <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                      setNotesModalTarget({
                                                        kind: 'subtopic',
                                                        id: sub.id,
                                                        title: sub.title,
                                                        notes: subProg?.personal_notes ?? '',
                                                        status: subStatus,
                                                        confidence: subProg?.confidence_level ?? 3,
                                                        isWeak: Boolean(subProg?.is_weak_flagged),
                                                      })
                                                    }
                                                  >
                                                    <StickyNote className="h-3 w-3" />
                                                  </Button>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Recently Completed Topics */}
      {analytics.recentlyCompleted.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recently Completed Topics</CardTitle>
            <CardDescription>Tracked directly from persisted completion timestamps</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analytics.recentlyCompleted.map((item) => (
              <Badge key={item.topicId} variant="emerald">
                <CheckCircle2 className="h-3 w-3" />
                {item.title}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Notes & Confidence Modal */}
      <Dialog
        open={Boolean(notesModalTarget)}
        onOpenChange={(open) => {
          if (!open) setNotesModalTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Learning Notes &amp; Confidence</DialogTitle>
            <DialogDescription>{notesModalTarget?.title}</DialogDescription>
          </DialogHeader>
          {notesModalTarget && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Confidence Level (1–5)</label>
                <select
                  value={notesModalTarget.confidence}
                  onChange={(e) =>
                    setNotesModalTarget({
                      ...notesModalTarget,
                      confidence: Number(e.target.value),
                    })
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value={1}>1 — Very Low</option>
                  <option value={2}>2 — Needs Work</option>
                  <option value={3}>3 — Moderate</option>
                  <option value={4}>4 — Good</option>
                  <option value={5}>5 — High Mastery</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Personal Study Notes</label>
                <textarea
                  rows={4}
                  value={notesModalTarget.notes}
                  onChange={(e) =>
                    setNotesModalTarget({ ...notesModalTarget, notes: e.target.value })
                  }
                  placeholder="Write key formulas, PYQ traps, or revision cues..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setNotesModalTarget(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    if (notesModalTarget.kind === 'topic') {
                      topicMutation.mutate({
                        topicId: notesModalTarget.id,
                        status: notesModalTarget.status,
                        personalNotes: notesModalTarget.notes,
                        confidenceLevel: notesModalTarget.confidence,
                        isWeakFlagged: notesModalTarget.isWeak,
                        existing: topicProgressMap.get(notesModalTarget.id) as
                          | StudentTopicProgressRow
                          | undefined,
                      });
                    } else {
                      subtopicMutation.mutate({
                        subtopicId: notesModalTarget.id,
                        status: notesModalTarget.status,
                        personalNotes: notesModalTarget.notes,
                        confidenceLevel: notesModalTarget.confidence,
                        isWeakFlagged: notesModalTarget.isWeak,
                        existing: subtopicProgressMap.get(notesModalTarget.id) as
                          | StudentSubtopicProgressRow
                          | undefined,
                      });
                    }
                    setNotesModalTarget(null);
                  }}
                >
                  Save Notes &amp; Confidence
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
