import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Plus,
  Search,
  Trash2,
  Upload,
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
import { VerificationBadge } from '../../components/common/VerificationBadge';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import { parseAndValidateBankBulk, type BankImportPreviewRow } from '../../lib/pyqImport';
import type { AppRoleDb, Json, QuestionSourceTypeDb } from '../../lib/supabase/types';
import {
  adminQuestionSchema,
  questionBankSchema,
  type AdminQuestionFormValues,
  type QuestionBankFormValues,
} from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import { listExamCycles } from '../../services/examService';
import {
  bulkImportBankQuestionsWithAudit,
  computeAdminQuestionBankAnalytics,
  createBankQuestion,
  createQuestionBank,
  deleteBankQuestion,
  duplicateBankQuestion,
  listAdminBankQuestions,
  listQuestionBanks,
  listQuestionImportErrors,
  listQuestionImportJobs,
  updateBankQuestion,
  updateQuestionStatus,
  type AdminBankQuestionRecord,
  type QuestionImportJobRow,
} from '../../services/questionBankService';
import {
  listExamSubjects,
  listPapers,
  listSyllabusSubtopics,
  listSyllabusTopics,
  listSyllabusUnits,
} from '../../services/syllabusService';
import type { VerificationStatus } from '../../types/domain';

const PAGE_SIZE = 8;

interface OptionDraft {
  option_label: string;
  option_text: string;
  match_pair_key: string;
}

export function AdminQuestionBankPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'questions' | 'import' | 'analytics'>('questions');
  const [searchTerm, setSearchTerm] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminBankQuestionRecord | null>(null);
  const [previewRecord, setPreviewRecord] = useState<AdminBankQuestionRecord | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBankQuestionRecord | null>(null);
  const [bankDialogOpen, setBankDialogOpen] = useState(false);

  const [optionDrafts, setOptionDrafts] = useState<OptionDraft[]>([
    { option_label: 'A', option_text: '', match_pair_key: '' },
    { option_label: 'B', option_text: '', match_pair_key: '' },
    { option_label: 'C', option_text: '', match_pair_key: '' },
    { option_label: 'D', option_text: '', match_pair_key: '' },
  ]);
  const [correctLabelsInput, setCorrectLabelsInput] = useState('A');
  const [numericalValueInput, setNumericalValueInput] = useState('');

  // Bulk import state
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importPaperId, setImportPaperId] = useState('');
  const [importCycleId, setImportCycleId] = useState('');
  const [importSourceType, setImportSourceType] =
    useState<QuestionSourceTypeDb>('verified_practice');
  const [importRawText, setImportRawText] = useState('');
  const [previewRows, setPreviewRows] = useState<BankImportPreviewRow[]>([]);
  const [confirmImportOpen, setConfirmImportOpen] = useState(false);
  const [inspectJob, setInspectJob] = useState<QuestionImportJobRow | null>(null);

  const questionsQuery = useQuery({
    queryKey: ['admin', 'question_bank_questions'],
    queryFn: () => listAdminBankQuestions({ limit: 300 }),
    enabled: isLiveSupabase,
  });
  const banksQuery = useQuery({
    queryKey: ['admin', 'question_banks'],
    queryFn: listQuestionBanks,
    enabled: isLiveSupabase,
  });
  const importJobsQuery = useQuery({
    queryKey: ['admin', 'question_import_jobs'],
    queryFn: listQuestionImportJobs,
    enabled: isLiveSupabase,
  });
  const importJobErrorsQuery = useQuery({
    queryKey: ['admin', 'question_import_errors', inspectJob?.id],
    queryFn: () => listQuestionImportErrors(inspectJob!.id),
    enabled: isLiveSupabase && Boolean(inspectJob?.id),
  });
  const cyclesQuery = useQuery({
    queryKey: ['admin', 'exam_cycles'],
    queryFn: listExamCycles,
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
  const subtopicsQuery = useQuery({
    queryKey: ['admin', 'syllabus_subtopics'],
    queryFn: () => listSyllabusSubtopics(),
    enabled: isLiveSupabase,
  });

  const form = useForm({
    resolver: zodResolver(adminQuestionSchema),
    defaultValues: {
      question_bank_id: '',
      exam_cycle_id: '',
      paper_id: '',
      subject_id: '',
      unit_id: '',
      topic_id: '',
      subtopic_id: '',
      source_type: 'admin_created' as const,
      question_type: 'single_correct' as const,
      stem: '',
      secondary_stem: '',
      difficulty_level: 'moderate' as const,
      marks: 2,
      negative_marks: 0,
      evaluation_mode: 'all_or_nothing' as const,
      numerical_tolerance: 0,
      language: 'English',
      source_reference: '',
      explanation: '',
      verified_answer_key: '',
      verification_status: 'under_review' as const,
      status: 'draft' as const,
    },
  });

  const watchedQuestionType = useWatch({ control: form.control, name: 'question_type' });

  const bankForm = useForm({
    resolver: zodResolver(questionBankSchema),
    defaultValues: {
      paper_id: '',
      unit_id: '',
      title: '',
      description: '',
      status: 'draft' as const,
    },
  });

  const saveQuestionMutation = useMutation({
    mutationFn: async (v: AdminQuestionFormValues) => {
      const cleanOptions =
        v.question_type === 'numerical'
          ? []
          : optionDrafts
              .filter((o) => o.option_label.trim() && o.option_text.trim())
              .map((o) => ({
                option_label: o.option_label.trim(),
                option_text: o.option_text.trim(),
                match_pair_key: o.match_pair_key.trim() || null,
              }));

      const correctLabels = correctLabelsInput
        .split(/[,\s;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      const structuredAnswer: Json =
        v.question_type === 'numerical'
          ? { value: Number(numericalValueInput || 0), tolerance: v.numerical_tolerance }
          : v.question_type === 'sequence_ordering'
            ? { sequence: correctLabels }
            : v.question_type === 'match_following'
              ? {
                  pairs: cleanOptions.reduce<Record<string, string>>((acc, o) => {
                    if (o.match_pair_key) acc[o.option_label] = o.match_pair_key;
                    return acc;
                  }, {}),
                }
              : {};

      const payload = {
        question_bank_id: v.question_bank_id || null,
        exam_cycle_id: v.exam_cycle_id || null,
        paper_id: v.paper_id,
        subject_id: v.subject_id || null,
        unit_id: v.unit_id || null,
        topic_id: v.topic_id || null,
        subtopic_id: v.subtopic_id || null,
        source_type: v.source_type,
        question_type: v.question_type,
        stem: v.stem,
        secondary_stem: v.secondary_stem || null,
        difficulty_level: v.difficulty_level,
        marks: v.marks,
        negative_marks: v.negative_marks,
        evaluation_mode: v.evaluation_mode,
        numerical_tolerance: v.numerical_tolerance,
        language: v.language,
        source_reference: v.source_reference || null,
        verification_status: v.verification_status,
        status: v.status,
        options: cleanOptions,
        correct_option_labels: correctLabels,
        structured_answer: structuredAnswer,
        explanation: v.explanation || null,
        verified_answer_key: v.verified_answer_key || null,
      };

      if (editing) {
        await updateBankQuestion(editing.question.id, payload);
        return editing.question.id;
      }
      const created = await createBankQuestion({ ...payload, created_by: user?.id ?? null });
      return created.question.id;
    },
    onSuccess: (questionId) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_bank_questions'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editing ? 'updated' : 'created',
          entityType: 'questions',
          entityId: questionId,
          summary: form.getValues('stem').slice(0, 80),
        }).catch(() => {});
      }
      setDialogOpen(false);
      setEditing(null);
      setErrorMsg(null);
      setSuccessMsg('Question saved with protected answer key.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const saveBankMutation = useMutation({
    mutationFn: (v: QuestionBankFormValues) =>
      createQuestionBank({
        paper_id: v.paper_id,
        unit_id: v.unit_id || null,
        title: v.title,
        description: v.description || null,
        status: v.status,
        created_by: user?.id ?? null,
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_banks'] });
      setBankDialogOpen(false);
      bankForm.reset();
      setSuccessMsg(`Question bank "${saved.title}" created.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const duplicateMutation = useMutation({
    mutationFn: (record: AdminBankQuestionRecord) =>
      duplicateBankQuestion(record, user?.id ?? null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_bank_questions'] });
      setSuccessMsg('Question duplicated as Draft.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      record,
      status,
    }: {
      record: AdminBankQuestionRecord;
      status: 'published' | 'draft' | 'archived';
    }) =>
      updateQuestionStatus(record.question.id, status, {
        sourceType: record.question.source_type,
        verificationStatus: record.question.verification_status,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_bank_questions'] });
      setSuccessMsg('Question status updated.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (record: AdminBankQuestionRecord) => deleteBankQuestion(record.question.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_bank_questions'] });
      setSuccessMsg('Question deleted.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const commitImportMutation = useMutation({
    mutationFn: async () => {
      const targetPaper = importPaperId || papersQuery.data?.[0]?.id;
      if (!targetPaper) throw new Error('Select a target Paper first.');
      return bulkImportBankQuestionsWithAudit({
        actorId: user?.id ?? null,
        format: importFormat,
        paperId: targetPaper,
        sourceType: importSourceType,
        previewRows,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_bank_questions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'question_import_jobs'] });
      setConfirmImportOpen(false);
      setPreviewRows([]);
      setImportRawText('');
      setSuccessMsg(
        `Bulk import logged (Job ${res.jobId.slice(0, 8)}): ${res.importedCount} imported, ${res.duplicateCount} duplicates, ${res.invalidCount} invalid.`,
      );
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const openModal = (record?: AdminBankQuestionRecord) => {
    setEditing(record ?? null);
    const diff = record?.question.difficulty_level;
    const safeDiff =
      diff === 'hard'
        ? 'difficult'
        : diff === 'easy' || diff === 'moderate' || diff === 'difficult' || diff === 'advanced_jrf'
          ? diff
          : 'moderate';

    form.reset({
      question_bank_id: record?.question.question_bank_id ?? '',
      exam_cycle_id: record?.question.exam_cycle_id ?? '',
      paper_id: record?.question.paper_id ?? papersQuery.data?.[0]?.id ?? '',
      subject_id: record?.question.subject_id ?? '',
      unit_id: record?.question.unit_id ?? '',
      topic_id: record?.question.topic_id ?? '',
      subtopic_id: record?.question.subtopic_id ?? '',
      source_type: record?.question.source_type ?? 'admin_created',
      question_type: record?.question.question_type ?? 'single_correct',
      stem: record?.question.stem ?? '',
      secondary_stem: record?.question.secondary_stem ?? '',
      difficulty_level: safeDiff,
      marks: record?.question.marks ?? 2,
      negative_marks: record?.question.negative_marks ?? 0,
      evaluation_mode: record?.question.evaluation_mode ?? 'all_or_nothing',
      numerical_tolerance: record?.question.numerical_tolerance ?? 0,
      language: record?.question.language ?? 'English',
      source_reference: record?.question.source_reference ?? '',
      explanation: record?.answerKey?.explanation ?? '',
      verified_answer_key: record?.answerKey?.verified_answer_key ?? '',
      verification_status: record?.question.verification_status ?? 'under_review',
      status: record?.question.status ?? 'draft',
    });

    setOptionDrafts(
      record && record.options.length > 0
        ? record.options.map((o) => ({
            option_label: o.option_label,
            option_text: o.option_text,
            match_pair_key: o.match_pair_key ?? '',
          }))
        : [
            { option_label: 'A', option_text: '', match_pair_key: '' },
            { option_label: 'B', option_text: '', match_pair_key: '' },
            { option_label: 'C', option_text: '', match_pair_key: '' },
            { option_label: 'D', option_text: '', match_pair_key: '' },
          ],
    );

    setCorrectLabelsInput((record?.answerKey?.correct_option_labels ?? ['A']).join(','));
    const numVal = (record?.answerKey?.structured_answer as Record<string, unknown> | null)?.value;
    setNumericalValueInput(numVal !== undefined ? String(numVal) : '');
    setDialogOpen(true);
  };

  const handleRunPreview = () => {
    const existingKeys = new Set<string>();
    for (const r of questionsQuery.data ?? []) {
      const normStem = r.question.stem.trim().toLowerCase();
      existingKeys.add(normStem);
      if (r.question.exam_cycle_id) {
        existingKeys.add(`${r.question.exam_cycle_id}::${normStem}`);
      }
    }
    const { rows, parseError } = parseAndValidateBankBulk({
      rawText: importRawText,
      format: importFormat,
      sourceType: importSourceType,
      defaultExamCycleId: importCycleId || null,
      existingStemKeys: existingKeys,
    });
    if (parseError) {
      setErrorMsg(parseError);
      setPreviewRows([]);
      return;
    }
    setErrorMsg(null);
    setPreviewRows(rows);
  };

  const handleCsvFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setImportRawText(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  const q = searchTerm.trim().toLowerCase();
  const filtered = (questionsQuery.data ?? []).filter(
    (r) =>
      (sourceFilter === 'all' || r.question.source_type === sourceFilter) &&
      (difficultyFilter === 'all' || r.question.difficulty_level === difficultyFilter) &&
      (statusFilter === 'all' || r.question.status === statusFilter) &&
      r.question.stem.toLowerCase().includes(q),
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const bankAnalytics = computeAdminQuestionBankAnalytics(
    questionsQuery.data ?? [],
    papersQuery.data ?? [],
    subjectsQuery.data ?? [],
    topicsQuery.data ?? [],
  );

  const validPreviewCount = previewRows.filter((r) => r.status === 'valid').length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 5 Admin CRUD · Intelligent Question Bank"
        title="Question Bank Management & Analytics"
        description="Manage practice MCQs, source classifications, multi-format answer keys, bulk CSV/JSON imports, and syllabus coverage."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={!isLiveSupabase} onClick={() => setBankDialogOpen(true)}>
              + Question Bank
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin">
                <ArrowLeft className="h-4 w-4" />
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

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="questions">Questions ({questionsQuery.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="import">Bulk Import &amp; Audit</TabsTrigger>
          <TabsTrigger value="analytics">Question Bank Analytics</TabsTrigger>
        </TabsList>

        {/* TAB 1: QUESTION BANK CRUD */}
        <TabsContent value="questions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search question stem..."
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <select
                aria-label="Filter source type"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Source Types</option>
                <option value="official_pyq">Official PYQ</option>
                <option value="verified_practice">Verified Practice</option>
                <option value="admin_created">Admin Created</option>
                <option value="curated_learning">Curated Learning</option>
                <option value="ai_generated_draft">AI Draft (Review)</option>
              </select>
              <select
                aria-label="Filter difficulty"
                value={difficultyFilter}
                onChange={(e) => {
                  setDifficultyFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="difficult">Difficult</option>
                <option value="advanced_jrf">Advanced / JRF</option>
              </select>
              <select
                aria-label="Filter status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <Button size="sm" disabled={!isLiveSupabase} onClick={() => openModal()}>
              <Plus className="h-4 w-4" />
              Create Question
            </Button>
          </div>

          <Card>
            <CardContent className="pt-6">
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Sign in with a live Supabase Admin account to manage the centralized Question Bank.
                </p>
              ) : filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No questions found.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {paged.map((row) => (
                      <div
                        key={row.question.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="indigo">{row.question.source_type.replace('_', ' ')}</Badge>
                            <Badge variant="blue">{row.question.question_type.replace('_', ' ')}</Badge>
                            <Badge variant="neutral">{row.question.difficulty_level.replace('_', ' ')}</Badge>
                            <VerificationBadge status={row.question.verification_status as VerificationStatus} />
                            <Badge variant={row.question.status === 'published' ? 'emerald' : 'neutral'}>
                              {row.question.status}
                            </Badge>
                          </div>
                          <p className="text-sm font-semibold">{row.question.stem}</p>
                          <p className="font-mono text-[11px] text-slate-400">
                            +{row.question.marks} / -{row.question.negative_marks} · {row.question.evaluation_mode}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button size="icon" variant="ghost" onClick={() => setPreviewRecord(row)} title="Preview" aria-label="Preview question">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => duplicateMutation.mutate(row)} title="Duplicate" aria-label="Duplicate question">
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              statusMutation.mutate({
                                record: row,
                                status: row.question.status === 'published' ? 'draft' : 'published',
                              })
                            }
                            aria-label="Toggle publish question"
                          >
                            {row.question.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => statusMutation.mutate({ record: row, status: 'archived' })}
                            title="Archive"
                            aria-label="Archive question"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openModal(row)} aria-label="Edit question">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(row)} aria-label="Delete question">
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar page={page} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: BULK IMPORT & AUDIT LOGS */}
        <TabsContent value="import" className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                Bulk Question Import (With Audit History)
              </CardTitle>
              <CardDescription>
                Upload or paste CSV/JSON, inspect valid/duplicate/invalid rows, and commit with persistent import logs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">Format</label>
                  <select
                    value={importFormat}
                    onChange={(e) => setImportFormat(e.target.value as 'json' | 'csv')}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="json">JSON</option>
                    <option value="csv">CSV</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Target Paper</label>
                  <select
                    value={importPaperId}
                    onChange={(e) => setImportPaperId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">Select paper...</option>
                    {(papersQuery.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Exam Cycle (Optional)</label>
                  <select
                    value={importCycleId}
                    onChange={(e) => setImportCycleId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">General / All Cycles</option>
                    {(cyclesQuery.data ?? []).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Source Classification</label>
                  <select
                    value={importSourceType}
                    onChange={(e) => setImportSourceType(e.target.value as QuestionSourceTypeDb)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="verified_practice">Verified Practice</option>
                    <option value="admin_created">Admin Created</option>
                    <option value="curated_learning">Curated Learning</option>
                    <option value="official_pyq">Official PYQ</option>
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                    <Upload className="h-3.5 w-3.5" />
                    File
                    <input
                      type="file"
                      accept=".csv,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleCsvFileUpload(file);
                      }}
                    />
                  </label>
                  <Button variant="outline" onClick={handleRunPreview}>
                    Preview
                  </Button>
                </div>
              </div>

              <textarea
                rows={6}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder="Paste JSON array or CSV rows..."
                className="w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />

              {previewRows.length > 0 && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-2">
                      <Badge variant="emerald">Valid: {validPreviewCount}</Badge>
                      <Badge variant="amber">
                        Duplicates: {previewRows.filter((r) => r.status === 'duplicate').length}
                      </Badge>
                      <Badge variant="rose">
                        Invalid: {previewRows.filter((r) => r.status === 'invalid').length}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      disabled={!isLiveSupabase || validPreviewCount === 0}
                      onClick={() => setConfirmImportOpen(true)}
                    >
                      Commit {validPreviewCount} Valid Question(s)
                    </Button>
                  </div>
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {previewRows.map((r) => (
                      <div key={r.rowNumber} className="rounded-lg border border-slate-200/80 p-2 text-xs dark:border-slate-800">
                        <div className="flex justify-between">
                          <span className="font-medium">#{r.rowNumber}: {r.rawSummary}</span>
                          <Badge variant={r.status === 'valid' ? 'emerald' : r.status === 'duplicate' ? 'amber' : 'rose'}>
                            {r.status}
                          </Badge>
                        </div>
                        {r.errors.length > 0 && (
                          <p className="mt-1 text-rose-600">{r.errors.join(' · ')}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Import Audit Jobs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(importJobsQuery.data ?? []).length === 0 ? (
                <p className="text-slate-500">No bulk import jobs logged yet.</p>
              ) : (
                importJobsQuery.data!.map((job) => (
                  <div key={job.id} className="flex flex-wrap items-center justify-between rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                    <div>
                      <span className="font-mono font-semibold uppercase">{job.format}</span> ·{' '}
                      {job.imported_count}/{job.total_rows} imported ({job.invalid_rows} invalid,{' '}
                      {job.duplicate_rows} duplicate)
                    </div>
                    <div className="flex items-center gap-2">
                      {job.invalid_rows + job.duplicate_rows > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setInspectJob(job)}
                        >
                          View Error Rows
                        </Button>
                      )}
                      <Badge variant={job.status === 'completed' ? 'emerald' : 'amber'}>
                        {job.status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: ADMIN ANALYTICS */}
        <TabsContent value="analytics" className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Questions</CardDescription>
                <CardTitle className="font-mono text-2xl">{bankAnalytics.total}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                {bankAnalytics.published} published · {bankAnalytics.draft} draft
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Verification Status</CardDescription>
                <CardTitle className="font-mono text-2xl">{bankAnalytics.verified}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                {bankAnalytics.awaitingVerification} awaiting verification
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Syllabus Topic Coverage</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {bankAnalytics.topicsCoveredCount} / {bankAnalytics.totalTopicsCount}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Progress
                  value={
                    bankAnalytics.totalTopicsCount > 0
                      ? (bankAnalytics.topicsCoveredCount / bankAnalytics.totalTopicsCount) * 100
                      : 0
                  }
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Question Banks</CardDescription>
                <CardTitle className="font-mono text-2xl">{banksQuery.data?.length ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Organized question collections
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4 text-indigo-600" />
                  By Paper &amp; Subject
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {[...bankAnalytics.byPaper, ...bankAnalytics.bySubject].map((b) => (
                  <div key={b.label} className="flex justify-between rounded border border-slate-200/70 p-2 dark:border-slate-800">
                    <span>{b.label}</span>
                    <span className="font-mono font-semibold">{b.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">By Difficulty &amp; Format</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {[...bankAnalytics.byDifficulty, ...bankAnalytics.byFormat].map((b) => (
                  <div key={b.label} className="flex justify-between rounded border border-slate-200/70 p-2 dark:border-slate-800">
                    <span className="capitalize">{b.label.replace('_', ' ')}</span>
                    <span className="font-mono font-semibold">{b.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* QUESTION CREATE/EDIT MODAL */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Question' : 'Create Question'}</DialogTitle>
            <DialogDescription>
              Authoritative answer keys and explanations are protected inside <code>question_answer_keys</code>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveQuestionMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Source Type</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('source_type')}>
                  <option value="admin_created">Admin Created</option>
                  <option value="verified_practice">Verified Practice</option>
                  <option value="curated_learning">Curated Learning</option>
                  <option value="official_pyq">Official PYQ</option>
                  <option value="ai_generated_draft">AI Draft (Unpublished)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Question Type</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('question_type')}>
                  <option value="single_correct">Single Correct</option>
                  <option value="multiple_correct">Multiple Correct</option>
                  <option value="assertion_reason">Assertion &amp; Reason</option>
                  <option value="match_following">Match Following</option>
                  <option value="statement_based">Statement-Based</option>
                  <option value="sequence_ordering">Sequence / Ordering</option>
                  <option value="numerical">Numerical</option>
                  <option value="comprehension">Comprehension</option>
                  <option value="data_interpretation">Data Interpretation</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Difficulty</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('difficulty_level')}>
                  <option value="easy">Easy</option>
                  <option value="moderate">Moderate</option>
                  <option value="difficult">Difficult</option>
                  <option value="advanced_jrf">Advanced / JRF Level</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Paper</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('paper_id')}>
                  {(papersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Unit</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('unit_id')}>
                  <option value="">None</option>
                  {(unitsQuery.data ?? []).map((u) => <option key={u.id} value={u.id}>Unit {u.unit_number}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Topic</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('topic_id')}>
                  <option value="">None</option>
                  {(topicsQuery.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Subtopic</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('subtopic_id')}>
                  <option value="">None</option>
                  {(subtopicsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Cycle</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('exam_cycle_id')}>
                  <option value="">Any Cycle</option>
                  {(cyclesQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Question Bank</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('question_bank_id')}>
                  <option value="">None</option>
                  {(banksQuery.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Question Stem</label>
              <textarea rows={3} className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900" {...form.register('stem')} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Multilingual Secondary Text (Optional)</label>
              <Input {...form.register('secondary_stem')} />
            </div>

            {watchedQuestionType !== 'numerical' ? (
              <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Options</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setOptionDrafts((prev) => [
                        ...prev,
                        { option_label: String.fromCharCode(65 + prev.length), option_text: '', match_pair_key: '' },
                      ])
                    }
                  >
                    + Option
                  </Button>
                </div>
                {optionDrafts.map((opt, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <Input className="col-span-2 h-8 text-xs" value={opt.option_label} onChange={(e) => setOptionDrafts((prev) => prev.map((o, i) => (i === idx ? { ...o, option_label: e.target.value } : o)))} />
                    <Input className="col-span-7 h-8 text-xs" value={opt.option_text} placeholder="Option text" onChange={(e) => setOptionDrafts((prev) => prev.map((o, i) => (i === idx ? { ...o, option_text: e.target.value } : o)))} />
                    <Input className="col-span-3 h-8 text-xs" value={opt.match_pair_key} placeholder="Match key" onChange={(e) => setOptionDrafts((prev) => prev.map((o, i) => (i === idx ? { ...o, match_pair_key: e.target.value } : o)))} />
                  </div>
                ))}
                <div>
                  <label className="mb-1 block text-xs font-medium">Correct Label(s) / Sequence</label>
                  <Input value={correctLabelsInput} onChange={(e) => setCorrectLabelsInput(e.target.value)} />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Expected Numerical Value</label>
                  <Input type="number" step="any" value={numericalValueInput} onChange={(e) => setNumericalValueInput(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Tolerance (+/-)</label>
                  <Input type="number" step="any" {...form.register('numerical_tolerance')} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Marks</label>
                <Input type="number" step="0.5" {...form.register('marks')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Negative Marks</label>
                <Input type="number" step="0.25" {...form.register('negative_marks')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Multi-Select Rule</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('evaluation_mode')}>
                  <option value="all_or_nothing">All or Nothing</option>
                  <option value="partial_credit">Partial Credit</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('status')}>
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Detailed Explanation (Protected)</label>
              <textarea rows={2} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-900" {...form.register('explanation')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveQuestionMutation.isPending}>Save Question</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* QUESTION BANK MODAL */}
      <Dialog open={bankDialogOpen} onOpenChange={setBankDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Question Bank</DialogTitle>
          </DialogHeader>
          <form onSubmit={bankForm.handleSubmit((v) => saveBankMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Paper</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...bankForm.register('paper_id')}>
                {(papersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Bank Title</label>
              <Input {...bankForm.register('title')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setBankDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveBankMutation.isPending}>Create Bank</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* PREVIEW MODAL */}
      <Dialog open={Boolean(previewRecord)} onOpenChange={(o) => !o && setPreviewRecord(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Question Pre-Publication Preview</DialogTitle>
            <DialogDescription>
              {previewRecord?.question.source_type} · {previewRecord?.question.difficulty_level}
            </DialogDescription>
          </DialogHeader>
          {previewRecord && (
            <div className="space-y-3 text-sm">
              <p className="font-semibold">{previewRecord.question.stem}</p>
              <div className="space-y-1">
                {previewRecord.options.map((o) => (
                  <div key={o.id} className="rounded border border-slate-200 p-2 text-xs dark:border-slate-800">
                    <strong>{o.option_label}.</strong> {o.option_text}
                  </div>
                ))}
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Answer Key: {(previewRecord.answerKey?.correct_option_labels ?? []).join(', ') || 'Structured/Numerical'}
              </p>
              {previewRecord.answerKey?.explanation && (
                <p className="text-xs text-slate-500">{previewRecord.answerKey.explanation}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Question"
        description={`Delete "${deleteTarget?.question.stem.slice(0, 60) ?? ''}" permanently?`}
        confirmLabel="Delete"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
      />

      <ConfirmDialog
        open={confirmImportOpen}
        onOpenChange={setConfirmImportOpen}
        title="Confirm Question Bank Bulk Import"
        description={`Commit ${validPreviewCount} validated question(s) as Draft and log invalid/duplicate audit entries?`}
        confirmLabel="Commit Import"
        onConfirm={() => commitImportMutation.mutate()}
      />

      {/* IMPORT AUDIT ERROR ROWS DIALOG */}
      <Dialog open={Boolean(inspectJob)} onOpenChange={(o) => !o && setInspectJob(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Import Audit Error Rows</DialogTitle>
            <DialogDescription>
              Job {inspectJob?.id.slice(0, 8)} · {inspectJob?.format.toUpperCase()} ·{' '}
              {inspectJob?.invalid_rows} invalid / {inspectJob?.duplicate_rows} duplicate
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
            {importJobErrorsQuery.isLoading ? (
              <p className="text-slate-500">Loading error log rows...</p>
            ) : (importJobErrorsQuery.data ?? []).length === 0 ? (
              <p className="text-slate-500">No error rows recorded for this job.</p>
            ) : (
              importJobErrorsQuery.data!.map((errRow) => (
                <div key={errRow.id} className="rounded-lg border border-rose-200/80 bg-rose-50/40 p-2.5 dark:border-rose-900/50 dark:bg-rose-950/20">
                  <p className="font-semibold">Row #{errRow.row_number}: {errRow.row_summary}</p>
                  <p className="mt-0.5 text-rose-700 dark:text-rose-300">{errRow.error_reason}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
