import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  Globe,
  Layers,
  ListPlus,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  CrudAlertBanner,
  PaginationBar,
  PersistenceModeBanner,
} from '../../components/admin/AdminCrudFeedback';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../contexts/AuthContext';
import type { AnswerReleasePolicyDb, MockScheduleModeDb, MockTestModeDb } from '../../lib/supabase/types';
import { mockTestSchema, type MockTestFormValues } from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import { listExamCycles, listExamPatterns } from '../../services/examService';
import {
  adminSaveMockBundleRpc,
  cloneMockTestRpc,
  deleteMockTest,
  listAdminMockTests,
  updateMockTestMetadataStatus,
  type AdminMockTestBundle,
  type SaveMockStructureSectionInput,
} from '../../services/mockTestService';
import { listAdminBankQuestions } from '../../services/questionBankService';
import {
  listExamSubjects,
  listPapers,
  listSyllabusTopics,
  listSyllabusUnits,
} from '../../services/syllabusService';

const PAGE_SIZE = 8;

const MOCK_MODES: { value: MockTestModeDb; label: string }[] = [
  { value: 'full_length', label: 'Combined Paper I + Paper II' },
  { value: 'paper_1', label: 'Paper I Full-Length' },
  { value: 'paper_2', label: 'Paper II Subject Full-Length' },
  { value: 'unit_test', label: 'Sectional / Unit Mock' },
  { value: 'topic_test', label: 'Topic-Based Mock' },
  { value: 'pyq_mock', label: 'Previous Year Mock' },
  { value: 'custom', label: 'Custom Curated Mock' },
];

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function AdminMockBuilderPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMockTestBundle | null>(null);
  const [builderTarget, setBuilderTarget] = useState<AdminMockTestBundle | null>(null);
  const [previewBundle, setPreviewBundle] = useState<AdminMockTestBundle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMockTestBundle | null>(null);

  // Section & Question assignment builder state
  const [sectionDrafts, setSectionDrafts] = useState<SaveMockStructureSectionInput[]>([]);
  const [activeSecIdx, setActiveSecIdx] = useState(0);
  const [qPickerSearch, setQPickerSearch] = useState('');
  const [qPickerPaper, setQPickerPaper] = useState('all');
  const [qPickerUnit, setQPickerUnit] = useState('all');
  const [qPickerSource, setQPickerSource] = useState('all');

  const mocksQuery = useQuery({
    queryKey: ['admin', 'mock_tests'],
    queryFn: listAdminMockTests,
    enabled: isLiveSupabase,
  });
  const cyclesQuery = useQuery({
    queryKey: ['admin', 'exam_cycles'],
    queryFn: listExamCycles,
    enabled: isLiveSupabase,
  });
  const patternsQuery = useQuery({
    queryKey: ['admin', 'exam_patterns'],
    queryFn: listExamPatterns,
    enabled: isLiveSupabase,
  });
  const subjectsQuery = useQuery({
    queryKey: ['admin', 'exam_subjects'],
    queryFn: listExamSubjects,
    enabled: isLiveSupabase,
  });
  const papersQuery = useQuery({
    queryKey: ['admin', 'papers'],
    queryFn: listPapers,
    enabled: isLiveSupabase,
  });
  const unitsQuery = useQuery({
    queryKey: ['admin', 'syllabus_units'],
    queryFn: () => listSyllabusUnits(),
    enabled: isLiveSupabase,
  });
  const topicsQuery = useQuery({
    queryKey: ['admin', 'syllabus_topics'],
    queryFn: () => listSyllabusTopics(),
    enabled: isLiveSupabase,
  });
  const bankQuery = useQuery({
    queryKey: ['admin', 'question_bank_questions'],
    queryFn: () => listAdminBankQuestions({ limit: 200 }),
    enabled: isLiveSupabase,
  });

  const form = useForm({
    resolver: zodResolver(mockTestSchema),
    defaultValues: {
      exam_cycle_id: '',
      exam_pattern_id: '',
      paper_id: '',
      subject_id: '',
      unit_id: '',
      topic_id: '',
      title: '',
      description: '',
      instructions: '',
      test_mode: 'full_length' as MockTestModeDb,
      duration_minutes: 180,
      total_marks: 300,
      positive_mark: 2,
      negative_mark: 0,
      negative_marking_enabled: false,
      allow_section_switching: true,
      shuffle_questions: false,
      use_question_level_marking: false,
      schedule_mode: 'practice' as MockScheduleModeDb,
      available_from: '',
      available_until: '',
      answer_release_policy: 'on_submit' as AnswerReleasePolicyDb,
      answers_released_at: '',
      max_attempts: '',
      status: 'draft' as const,
    },
  });

  const watchedScheduleMode = useWatch({ control: form.control, name: 'schedule_mode' });
  const watchedNegEnabled = useWatch({ control: form.control, name: 'negative_marking_enabled' });
  const watchedReleasePolicy = useWatch({ control: form.control, name: 'answer_release_policy' });

  const applyPatternDefaults = (patternId: string) => {
    form.setValue('exam_pattern_id', patternId);
    const pat = (patternsQuery.data ?? []).find((p) => p.id === patternId);
    if (!pat) return;
    if (pat.duration_minutes) form.setValue('duration_minutes', pat.duration_minutes);
    if (pat.max_marks) form.setValue('total_marks', Number(pat.max_marks));
    if (pat.positive_mark) form.setValue('positive_mark', Number(pat.positive_mark));
    form.setValue('negative_marking_enabled', pat.negative_marking_enabled);
    form.setValue('negative_mark', Number(pat.negative_mark_value ?? 0));
    if (pat.subject_id) form.setValue('subject_id', pat.subject_id);
  };

  const openModal = (bundle?: AdminMockTestBundle) => {
    setEditing(bundle ?? null);
    const m = bundle?.mockTest;
    form.reset({
      exam_cycle_id: m?.exam_cycle_id ?? cyclesQuery.data?.[0]?.id ?? '',
      exam_pattern_id: m?.exam_pattern_id ?? '',
      paper_id: m?.paper_id ?? '',
      subject_id: m?.subject_id ?? '',
      unit_id: m?.unit_id ?? '',
      topic_id: m?.topic_id ?? '',
      title: m?.title ?? '',
      description: m?.description ?? '',
      instructions: m?.instructions ?? '',
      test_mode: m?.test_mode ?? 'full_length',
      duration_minutes: m?.duration_minutes ?? 180,
      total_marks: Number(m?.total_marks ?? 300),
      positive_mark: Number(m?.positive_mark ?? 2),
      negative_mark: Number(m?.negative_mark ?? 0),
      negative_marking_enabled: m?.negative_marking_enabled ?? false,
      allow_section_switching: m?.allow_section_switching ?? true,
      shuffle_questions: m?.shuffle_questions ?? false,
      use_question_level_marking: m?.use_question_level_marking ?? false,
      schedule_mode: m?.schedule_mode ?? 'practice',
      available_from: toDatetimeLocal(m?.available_from ?? null),
      available_until: toDatetimeLocal(m?.available_until ?? null),
      answer_release_policy: m?.answer_release_policy ?? 'on_submit',
      answers_released_at: toDatetimeLocal(m?.answers_released_at ?? null),
      max_attempts: m?.max_attempts !== null && m?.max_attempts !== undefined ? String(m.max_attempts) : '',
      status: m?.status ?? 'draft',
    });
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (v: MockTestFormValues) => {
      setErrorMsg(null);
      const maxAtt =
        typeof v.max_attempts === 'number'
          ? v.max_attempts
          : typeof v.max_attempts === 'string' && v.max_attempts.trim() !== ''
            ? Number(v.max_attempts)
            : null;
      const payload = {
        exam_cycle_id: v.exam_cycle_id,
        exam_pattern_id: v.exam_pattern_id || null,
        paper_id: v.paper_id || null,
        subject_id: v.subject_id || null,
        unit_id: v.unit_id || null,
        topic_id: v.topic_id || null,
        title: v.title,
        description: v.description || null,
        instructions: v.instructions || null,
        test_mode: v.test_mode,
        duration_minutes: v.duration_minutes,
        total_marks: v.total_marks,
        positive_mark: v.positive_mark,
        negative_mark: v.negative_marking_enabled ? v.negative_mark : 0,
        negative_marking_enabled: v.negative_marking_enabled,
        allow_section_switching: v.allow_section_switching,
        shuffle_questions: v.shuffle_questions,
        use_question_level_marking: v.use_question_level_marking,
        schedule_mode: v.schedule_mode,
        available_from:
          v.schedule_mode === 'scheduled' && v.available_from
            ? new Date(v.available_from).toISOString()
            : null,
        available_until:
          v.schedule_mode === 'scheduled' && v.available_until
            ? new Date(v.available_until).toISOString()
            : null,
        answer_release_policy: v.answer_release_policy,
        answers_released_at: v.answers_released_at ? new Date(v.answers_released_at).toISOString() : null,
        max_attempts: maxAtt,
        status: v.status,
      };

      if (editing) {
        const existingSections: SaveMockStructureSectionInput[] =
          editing.sections.length > 0
            ? editing.sections.map((sec) => ({
                id: sec.id,
                paper_id: sec.paper_id,
                paper_number: sec.paper_number,
                title: sec.title,
                instructions: sec.instructions,
                sort_order: sec.sort_order,
                positive_mark: sec.positive_mark,
                negative_mark: sec.negative_mark,
                questionIds: editing.questionLinks
                  .filter((l) => l.section_id === sec.id)
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((l) => l.question_id),
              }))
            : [];
        const updated = await adminSaveMockBundleRpc({
          mockId: editing.mockTest.id,
          mockMeta: payload,
          sections: existingSections,
        });
        return updated.id;
      }
      const created = await adminSaveMockBundleRpc({
        mockId: null,
        mockMeta: payload,
        sections: [],
      });
      return created.id;
    },
    onSuccess: async (mockId) => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'mock_tests'] });
      if (user && !user.isDemo) {
        await logAdminActivity({
          actorId: user.id,
          actorRole: user.role,
          action: editing ? 'updated' : 'created',
          entityType: 'mock_tests',
          entityId: mockId,
          summary: form.getValues('title'),
        });
      }
      setDialogOpen(false);
      setSuccessMsg(editing ? 'Mock test configuration saved.' : 'Mock test draft created.');
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed to save mock test.'),
  });

  const openSectionBuilder = (bundle: AdminMockTestBundle) => {
    setBuilderTarget(bundle);
    setActiveSecIdx(0);
    if (bundle.sections.length > 0) {
      setSectionDrafts(
        bundle.sections.map((sec) => ({
          id: sec.id,
          paper_id: sec.paper_id,
          paper_number: sec.paper_number,
          title: sec.title,
          instructions: sec.instructions,
          sort_order: sec.sort_order,
          positive_mark: sec.positive_mark,
          negative_mark: sec.negative_mark,
          questionIds: bundle.questionLinks
            .filter((l) => l.section_id === sec.id)
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((l) => l.question_id),
        })),
      );
    } else {
      setSectionDrafts([
        {
          title: 'Section 1 — Paper I (General Aptitude)',
          paper_number: 1,
          sort_order: 1,
          questionIds: bundle.questionLinks.map((l) => l.question_id),
        },
      ]);
    }
  };

  const saveBuilderMutation = useMutation({
    mutationFn: async () => {
      if (!builderTarget) return;
      const m = builderTarget.mockTest;
      await adminSaveMockBundleRpc({
        mockId: m.id,
        mockMeta: {
          exam_cycle_id: m.exam_cycle_id,
          exam_pattern_id: m.exam_pattern_id,
          paper_id: m.paper_id,
          subject_id: m.subject_id,
          unit_id: m.unit_id,
          topic_id: m.topic_id,
          title: m.title,
          description: m.description,
          instructions: m.instructions,
          test_mode: m.test_mode,
          duration_minutes: m.duration_minutes,
          total_marks: Number(m.total_marks),
          positive_mark: Number(m.positive_mark),
          negative_mark: Number(m.negative_mark),
          negative_marking_enabled: m.negative_marking_enabled,
          allow_section_switching: m.allow_section_switching,
          shuffle_questions: m.shuffle_questions,
          use_question_level_marking: m.use_question_level_marking,
          schedule_mode: m.schedule_mode,
          available_from: m.available_from,
          available_until: m.available_until,
          answer_release_policy: m.answer_release_policy,
          answers_released_at: m.answers_released_at,
          max_attempts: m.max_attempts,
          status: m.status,
        },
        sections: sectionDrafts.map((s, idx) => ({ ...s, sort_order: idx + 1 })),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'mock_tests'] });
      setBuilderTarget(null);
      setSuccessMsg('Mock sections and questions updated.');
    },
    onError: (err) =>
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to update mock questions (attempts may already exist — clone instead).',
      ),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      bundle,
      status,
      releaseNow,
    }: {
      bundle: AdminMockTestBundle;
      status?: 'draft' | 'published' | 'archived';
      releaseNow?: boolean;
    }) => {
      if (status === 'published' && bundle.questionLinks.length === 0) {
        throw new Error('Assign at least one published question before publishing a mock test.');
      }
      return updateMockTestMetadataStatus(bundle.mockTest.id, {
        ...(status ? { status } : {}),
        ...(releaseNow ? { answers_released_at: new Date().toISOString() } : {}),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'mock_tests'] });
      setSuccessMsg('Mock test metadata updated.');
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Status update failed.'),
  });

  const cloneMutation = useMutation({
    mutationFn: (bundle: AdminMockTestBundle) => cloneMockTestRpc(bundle.mockTest.id),
    onSuccess: async (cloned) => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'mock_tests'] });
      setSuccessMsg(`Cloned "${cloned.title}" as an editable draft.`);
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed to clone mock test.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (bundle: AdminMockTestBundle) => deleteMockTest(bundle.mockTest.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'mock_tests'] });
      setDeleteTarget(null);
      setSuccessMsg('Mock test deleted.');
    },
    onError: (err) =>
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Cannot delete mock test once attempts exist. Archive it instead.',
      ),
  });

  const filteredMocks = (mocksQuery.data ?? []).filter((b) => {
    const matchesSearch = b.mockTest.title.toLowerCase().includes(searchTerm.trim().toLowerCase());
    const matchesMode = modeFilter === 'all' || b.mockTest.test_mode === modeFilter;
    const matchesStatus = statusFilter === 'all' || b.mockTest.status === statusFilter;
    return matchesSearch && matchesMode && matchesStatus;
  });

  const paged = filteredMocks.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const publishedBankQuestions = (bankQuery.data ?? []).filter((r) => {
    if (r.question.status !== 'published') return false;
    if (qPickerPaper !== 'all' && r.question.paper_id !== qPickerPaper) return false;
    if (qPickerUnit !== 'all' && r.question.unit_id !== qPickerUnit) return false;
    if (qPickerSource !== 'all' && r.question.source_type !== qPickerSource) return false;
    if (
      qPickerSearch.trim() &&
      !r.question.stem.toLowerCase().includes(qPickerSearch.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const assignedAcrossAllSections = new Set(sectionDrafts.flatMap((s) => s.questionIds));
  const currentSec = sectionDrafts[activeSecIdx];

  const toggleQuestionInSection = (questionId: string) => {
    if (!currentSec) return;
    setSectionDrafts((prev) =>
      prev.map((sec, idx) => {
        if (idx !== activeSecIdx) {
          return { ...sec, questionIds: sec.questionIds.filter((id) => id !== questionId) };
        }
        const exists = sec.questionIds.includes(questionId);
        return {
          ...sec,
          questionIds: exists
            ? sec.questionIds.filter((id) => id !== questionId)
            : [...sec.questionIds, questionId],
        };
      }),
    );
  };

  const autoPickQuestionsForSection = (count: number) => {
    if (!currentSec) return;
    const candidates = publishedBankQuestions
      .filter((r) => !assignedAcrossAllSections.has(r.question.id))
      .slice(0, count)
      .map((r) => r.question.id);
    if (candidates.length === 0) return;
    setSectionDrafts((prev) =>
      prev.map((sec, idx) =>
        idx === activeSecIdx ? { ...sec, questionIds: [...sec.questionIds, ...candidates] } : sec,
      ),
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 6 Admin Module · NTA CBT Authoring"
        title="Mock Examination Builder & Scheduling"
        description="Configure full-length Paper I + II mocks, sectional/topic tests, official exam pattern rules, availability windows, and answer-release policies."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!isLiveSupabase} onClick={() => openModal()}>
              <Plus className="mr-1.5 h-4 w-4" />
              Create Mock Test
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back to Overview
              </Link>
            </Button>
          </div>
        }
      />

      <PersistenceModeBanner isLiveSupabase={isLiveSupabase} />
      <CrudAlertBanner
        successMessage={successMsg}
        errorMessage={errorMsg}
        onDismiss={() => {
          setSuccessMsg(null);
          setErrorMsg(null);
        }}
      />

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search mock exams..."
            className="min-h-[40px] pl-8 text-xs sm:h-9 sm:min-h-[36px]"
          />
        </div>
        <select
          aria-label="Filter test mode"
          value={modeFilter}
          onChange={(e) => {
            setModeFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:h-9 sm:min-h-[36px] dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All Modes</option>
          {MOCK_MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter mock status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:h-9 sm:min-h-[36px] dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Mock Catalog List */}
      <Card>
        <CardContent className="pt-6">
          {!isLiveSupabase ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Sign in with a live Supabase Admin account to build, schedule, and publish NTA-style mock examinations.
            </p>
          ) : paged.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No mock examinations configured yet.</p>
          ) : (
            <>
              <div className="space-y-3">
                {paged.map((bundle) => {
                  const m = bundle.mockTest;
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-4 sm:flex-row sm:items-center dark:border-slate-800"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="indigo">{m.test_mode.replace('_', ' ')}</Badge>
                          <Badge variant={m.schedule_mode === 'scheduled' ? 'amber' : 'blue'}>
                            {m.schedule_mode === 'scheduled' ? 'Scheduled Window' : 'Practice Mock'}
                          </Badge>
                          <Badge variant={m.status === 'published' ? 'emerald' : 'neutral'}>
                            {m.status}
                          </Badge>
                          <Badge variant="neutral">{m.answer_release_policy.replace('_', ' ')}</Badge>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {bundle.questionLinks.length} Qs · {bundle.sections.length} section(s) ·{' '}
                          {m.duration_minutes} mins · {m.total_marks} marks (+{m.positive_mark} /{' '}
                          {m.negative_marking_enabled ? `-${m.negative_mark}` : 'no negative'})
                        </p>
                      </div>

                      <div className="flex flex-wrap shrink-0 gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openSectionBuilder(bundle)}
                          title="Configure sections & assign questions"
                        >
                          <ListPlus className="mr-1 h-3.5 w-3.5" />
                          Questions ({bundle.questionLinks.length})
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setPreviewBundle(bundle)}
                          aria-label="Preview mock"
                          title="Preview"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => cloneMutation.mutate(bundle)}
                          aria-label="Clone mock"
                          title="Clone as Draft"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        {m.answer_release_policy === 'manual_release' && !m.answers_released_at && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => statusMutation.mutate({ bundle, releaseNow: true })}
                          >
                            <Send className="mr-1 h-3.5 w-3.5" />
                            Release Keys
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            statusMutation.mutate({
                              bundle,
                              status: m.status === 'published' ? 'draft' : 'published',
                            })
                          }
                          aria-label="Toggle publish mock"
                        >
                          {m.status === 'published' ? (
                            <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Globe className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => statusMutation.mutate({ bundle, status: 'archived' })}
                          aria-label="Archive mock"
                          title="Archive"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openModal(bundle)}
                          aria-label="Edit mock"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setDeleteTarget(bundle)}
                          aria-label="Delete mock"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <PaginationBar
                page={page}
                totalItems={filteredMocks.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* CREATE / EDIT MOCK TEST DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Mock Examination' : 'Create Mock Examination'}</DialogTitle>
            <DialogDescription>
              Link verified official Exam Patterns for duration &amp; marking, or configure custom rules.
              Published mocks with existing student attempts are immutably locked against scoring edits.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Exam Cycle *</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('exam_cycle_id')}
                >
                  {(cyclesQuery.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Official Exam Pattern Template</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  value={useWatch({ control: form.control, name: 'exam_pattern_id' }) ?? ''}
                  onChange={(e) => applyPatternDefaults(e.target.value)}
                >
                  <option value="">Custom / Manual Rules</option>
                  {(patternsQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.verification_status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium">Mock Test Title *</label>
              <Input {...form.register('title')} placeholder="e.g. UGC NET Paper I + Commerce Full Mock #1" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium">Test Mode</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('test_mode')}
                >
                  {MOCK_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Paper 2 Subject Scope</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('subject_id')}
                >
                  <option value="">All / General Paper I</option>
                  {(subjectsQuery.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Paper {s.paper_number})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Status</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('status')}
                >
                  <option value="draft">Draft</option>
                  <option value="review">In Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-medium">Duration (mins)</label>
                <Input type="number" {...form.register('duration_minutes')} />
              </div>
              <div>
                <label className="mb-1 block font-medium">Total Marks</label>
                <Input type="number" step="0.5" {...form.register('total_marks')} />
              </div>
              <div>
                <label className="mb-1 block font-medium">Positive Mark</label>
                <Input type="number" step="0.25" {...form.register('positive_mark')} />
              </div>
              <div>
                <label className="mb-1 block font-medium">Negative Mark</label>
                <Input
                  type="number"
                  step="0.25"
                  disabled={!watchedNegEnabled}
                  {...form.register('negative_mark')}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-4 dark:border-slate-800">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" {...form.register('negative_marking_enabled')} />
                <span>Negative Marking</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" {...form.register('allow_section_switching')} />
                <span>Section Switching</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" {...form.register('use_question_level_marking')} />
                <span>Question-Level Marks</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" {...form.register('shuffle_questions')} />
                <span>Shuffle Order</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium">Schedule Mode</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('schedule_mode')}
                >
                  <option value="practice">Unscheduled (Anytime)</option>
                  <option value="scheduled">Scheduled Window (UTC Cutoff)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Answer Release Policy</label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('answer_release_policy')}
                >
                  <option value="on_submit">On Submission</option>
                  <option value="after_window">After Scheduled Window Closes</option>
                  <option value="manual_release">Manual Admin Release</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Max Attempts (Optional)</label>
                <Input type="number" min={1} placeholder="Unlimited" {...form.register('max_attempts')} />
              </div>
            </div>

            {watchedScheduleMode === 'scheduled' && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3 sm:grid-cols-2 dark:border-amber-900/50 dark:bg-amber-950/20">
                <div>
                  <label className="mb-1 flex items-center gap-1 font-medium">
                    <CalendarClock className="h-3.5 w-3.5" /> Available From *
                  </label>
                  <Input type="datetime-local" {...form.register('available_from')} />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 font-medium">
                    <CalendarClock className="h-3.5 w-3.5" /> Available Until (Hard Cutoff) *
                  </label>
                  <Input type="datetime-local" {...form.register('available_until')} />
                </div>
              </div>
            )}

            {watchedReleasePolicy === 'manual_release' && (
              <div>
                <label className="mb-1 block font-medium">Manual Answer Release Timestamp (Optional)</label>
                <Input type="datetime-local" {...form.register('answers_released_at')} />
              </div>
            )}

            <div>
              <label className="mb-1 block font-medium">Candidate Examination Instructions</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
                placeholder="Instructions displayed on the pre-examination gate before starting..."
                {...form.register('instructions')}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Saving...' : 'Save Mock Configuration'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* SECTION & QUESTION ASSIGNMENT BUILDER */}
      <Dialog open={Boolean(builderTarget)} onOpenChange={(o) => !o && setBuilderTarget(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" />
              Sections &amp; Questions: {builderTarget?.mockTest.title}
            </DialogTitle>
            <DialogDescription>
              Configure Paper I / Paper II or custom sections and assign published Question Bank items.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
            {/* Left: Sections list */}
            <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Sections ({sectionDrafts.length})</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSectionDrafts((prev) => [
                      ...prev,
                      {
                        title: `Section ${prev.length + 1} — Paper II`,
                        paper_number: 2,
                        sort_order: prev.length + 1,
                        questionIds: [],
                      },
                    ]);
                    setActiveSecIdx(sectionDrafts.length);
                  }}
                >
                  + Section
                </Button>
              </div>
              {sectionDrafts.map((sec, idx) => (
                <div
                  key={`${sec.title}-${idx}`}
                  onClick={() => setActiveSecIdx(idx)}
                  className={`cursor-pointer rounded-md border p-2 text-xs ${
                    idx === activeSecIdx
                      ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <input
                    value={sec.title}
                    onChange={(e) =>
                      setSectionDrafts((prev) =>
                        prev.map((s, sIdx) => (sIdx === idx ? { ...s, title: e.target.value } : s)),
                      )
                    }
                    className="w-full bg-transparent font-semibold focus:outline-none"
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{sec.questionIds.length} Qs assigned</span>
                    {sectionDrafts.length > 1 && (
                      <button
                        type="button"
                        className="text-rose-600 hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSectionDrafts((prev) => prev.filter((_, sIdx) => sIdx !== idx));
                          setActiveSecIdx(0);
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Right: Question Bank picker for active section */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={qPickerSearch}
                  onChange={(e) => setQPickerSearch(e.target.value)}
                  placeholder="Filter bank questions..."
                  className="h-8 w-44 text-xs"
                />
                <select
                  value={qPickerPaper}
                  onChange={(e) => setQPickerPaper(e.target.value)}
                  className="h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="all">All Papers</option>
                  {(papersQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <select
                  value={qPickerUnit}
                  onChange={(e) => setQPickerUnit(e.target.value)}
                  className="h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="all">All Units</option>
                  {(unitsQuery.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unit_number}
                    </option>
                  ))}
                </select>
                <select
                  value={qPickerSource}
                  onChange={(e) => setQPickerSource(e.target.value)}
                  className="h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="all">All Sources</option>
                  <option value="official_pyq">Official PYQ</option>
                  <option value="verified_practice">Verified Practice</option>
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => autoPickQuestionsForSection(10)}
                >
                  + Auto-Pick 10
                </Button>
              </div>

              <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                {publishedBankQuestions.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">
                    No published Question Bank questions match these filters.
                  </p>
                ) : (
                  publishedBankQuestions.slice(0, 80).map((row) => {
                    const checked = currentSec?.questionIds.includes(row.question.id) ?? false;
                    return (
                      <label
                        key={row.question.id}
                        className="flex cursor-pointer items-start gap-2 rounded-lg p-2 text-xs transition-colors hover:bg-indigo-50/60 dark:hover:bg-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuestionInSection(row.question.id)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{row.question.stem}</p>
                          <p className="text-[11px] text-slate-500">
                            {row.question.question_type} · {row.question.difficulty_level} ·{' '}
                            {topicsQuery.data?.find((t) => t.id === row.question.topic_id)?.title ??
                              'General Topic'}
                          </p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => setBuilderTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saveBuilderMutation.isPending}
              onClick={() => saveBuilderMutation.mutate()}
            >
              {saveBuilderMutation.isPending ? 'Saving...' : 'Save Sections & Questions'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* PREVIEW MODAL */}
      <Dialog open={Boolean(previewBundle)} onOpenChange={(o) => !o && setPreviewBundle(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Mock Pre-Publication Preview</DialogTitle>
            <DialogDescription>
              {previewBundle?.mockTest.title} · {previewBundle?.mockTest.duration_minutes} mins ·{' '}
              {previewBundle?.mockTest.total_marks} marks
            </DialogDescription>
          </DialogHeader>
          {previewBundle && (
            <div className="space-y-3 text-xs">
              {previewBundle.mockTest.instructions && (
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                  <p className="font-semibold">Instructions</p>
                  <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">
                    {previewBundle.mockTest.instructions}
                  </p>
                </div>
              )}
              {previewBundle.sections.map((sec) => (
                <div key={sec.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="font-semibold">{sec.title}</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    {previewBundle.questionLinks
                      .filter((l) => l.section_id === sec.id)
                      .map((l) => (
                        <li key={l.id}>
                          {previewBundle.questionsById.get(l.question_id)?.stem ?? l.question_id}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Mock Test"
        description={`Delete "${deleteTarget?.mockTest.title ?? ''}" permanently? (Blocked automatically if student attempts exist.)`}
        confirmLabel="Delete"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
      />
    </div>
  );
}
