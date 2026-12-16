import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Download,
  Edit2,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import { parseAndValidatePyqBulk, type PyqImportPreviewRow } from '../../lib/pyqImport';
import type { AppRoleDb, Json } from '../../lib/supabase/types';
import { pyqFormSchema, type PyqFormValues } from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import { listExamCycles } from '../../services/examService';
import {
  bulkCommitPyqImport,
  createPyqRecord,
  deletePyqRecord,
  listAdminPyqs,
  updatePyqRecord,
  type AdminPyqRecord,
} from '../../services/pyqService';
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

export function AdminPyqManagementPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'repository' | 'bulk_import'>('repository');
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminPyqRecord | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPyqRecord | null>(null);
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
  const [importRawText, setImportRawText] = useState('');
  const [importPaperId, setImportPaperId] = useState('');
  const [previewRows, setPreviewRows] = useState<PyqImportPreviewRow[]>([]);
  const [confirmImportOpen, setConfirmImportOpen] = useState(false);

  const pyqsQuery = useQuery({
    queryKey: ['admin', 'pyqs'],
    queryFn: listAdminPyqs,
    enabled: isLiveSupabase,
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
    resolver: zodResolver(pyqFormSchema),
    defaultValues: {
      paper_id: '',
      subject_id: '',
      unit_id: '',
      topic_id: '',
      subtopic_id: '',
      exam_cycle_id: '',
      exam_year: 2024,
      shift_label: '',
      question_paper_code: '',
      question_type: 'single_correct' as const,
      stem: '',
      secondary_stem: '',
      difficulty_level: 'moderate' as const,
      marks: 2,
      negative_marks: 0,
      language: 'English',
      source_reference: '',
      explanation: '',
      verified_answer_key: '',
      verification_status: 'pending_official_notification' as const,
      status: 'draft' as const,
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (v: PyqFormValues) => {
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
          ? { value: Number(numericalValueInput || 0), tolerance: 0 }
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
        paper_id: v.paper_id,
        subject_id: v.subject_id || null,
        unit_id: v.unit_id || null,
        topic_id: v.topic_id || null,
        subtopic_id: v.subtopic_id || null,
        exam_cycle_id: v.exam_cycle_id || null,
        exam_year: v.exam_year,
        shift_label: v.shift_label || null,
        question_paper_code: v.question_paper_code || null,
        question_type: v.question_type,
        stem: v.stem,
        secondary_stem: v.secondary_stem || null,
        difficulty_level: v.difficulty_level,
        marks: v.marks,
        negative_marks: v.negative_marks,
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
        await updatePyqRecord(editing.question.id, payload);
        return editing.question.id;
      }
      const created = await createPyqRecord({ ...payload, created_by: user?.id ?? null });
      return created.question.id;
    },
    onSuccess: (questionId) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pyqs'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editing ? 'updated' : 'created',
          entityType: 'previous_year_questions',
          entityId: questionId,
          summary: form.getValues('stem').slice(0, 80),
        }).catch(() => {});
      }
      setDialogOpen(false);
      setEditing(null);
      setErrorMsg(null);
      setSuccessMsg('PYQ saved with protected answer key.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const togglePublishMutation = useMutation({
    mutationFn: async (record: AdminPyqRecord) => {
      await updatePyqRecord(record.question.id, {
        paper_id: record.question.paper_id,
        subject_id: record.question.subject_id,
        unit_id: record.question.unit_id,
        topic_id: record.question.topic_id,
        subtopic_id: record.question.subtopic_id,
        exam_cycle_id: record.pyq.exam_cycle_id,
        exam_year: record.pyq.exam_year,
        shift_label: record.pyq.shift_label,
        question_paper_code: record.pyq.question_paper_code,
        question_type: record.question.question_type,
        stem: record.question.stem,
        secondary_stem: record.question.secondary_stem,
        difficulty_level:
          record.question.difficulty_level === 'easy' || record.question.difficulty_level === 'moderate'
            ? record.question.difficulty_level
            : 'hard',
        marks: record.question.marks,
        negative_marks: record.question.negative_marks,
        language: record.question.language,
        source_reference: record.question.source_reference,
        verification_status: record.question.verification_status,
        status: record.question.status === 'published' ? 'draft' : 'published',
        options: record.options.map((o) => ({
          option_label: o.option_label,
          option_text: o.option_text,
          match_pair_key: o.match_pair_key,
        })),
        correct_option_labels: record.answerKey?.correct_option_labels ?? [],
        structured_answer: record.answerKey?.structured_answer ?? {},
        explanation: record.answerKey?.explanation ?? null,
        verified_answer_key: record.answerKey?.verified_answer_key ?? null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pyqs'] });
      setSuccessMsg('PYQ publication status toggled.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (record: AdminPyqRecord) => deletePyqRecord(record.question.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pyqs'] });
      setSuccessMsg('PYQ deleted.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const commitImportMutation = useMutation({
    mutationFn: async () => {
      const targetPaper = importPaperId || papersQuery.data?.[0]?.id;
      if (!targetPaper) throw new Error('Select a target Paper before committing import.');
      const validItems = previewRows
        .filter((r) => r.status === 'valid' && r.parsed)
        .map((r) => r.parsed!);
      if (validItems.length === 0) {
        throw new Error('No valid non-duplicate records available to import.');
      }
      return bulkCommitPyqImport({
        paperId: targetPaper,
        items: validItems,
        createdBy: user?.id ?? null,
      });
    },
    onSuccess: (summary) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pyqs'] });
      setConfirmImportOpen(false);
      setPreviewRows([]);
      setImportRawText('');
      setErrorMsg(summary.errors.length > 0 ? summary.errors.join(' | ') : null);
      setSuccessMsg(
        `Bulk import completed: ${summary.importedCount} imported as Draft, ${summary.failedCount} failed.`,
      );
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const openModal = (record?: AdminPyqRecord) => {
    setEditing(record ?? null);
    form.reset({
      paper_id: record?.question.paper_id ?? papersQuery.data?.[0]?.id ?? '',
      subject_id: record?.question.subject_id ?? '',
      unit_id: record?.question.unit_id ?? '',
      topic_id: record?.question.topic_id ?? '',
      subtopic_id: record?.question.subtopic_id ?? '',
      exam_cycle_id: record?.pyq.exam_cycle_id ?? '',
      exam_year: record?.pyq.exam_year ?? 2024,
      shift_label: record?.pyq.shift_label ?? '',
      question_paper_code: record?.pyq.question_paper_code ?? '',
      question_type: record?.question.question_type ?? 'single_correct',
      stem: record?.question.stem ?? '',
      secondary_stem: record?.question.secondary_stem ?? '',
      difficulty_level:
        record?.question.difficulty_level === 'easy' || record?.question.difficulty_level === 'hard'
          ? record.question.difficulty_level
          : record?.question.difficulty_level === 'difficult' || record?.question.difficulty_level === 'advanced_jrf'
            ? 'hard'
            : 'moderate',
      marks: record?.question.marks ?? 2,
      negative_marks: record?.question.negative_marks ?? 0,
      language: record?.question.language ?? 'English',
      source_reference: record?.question.source_reference ?? '',
      explanation: record?.answerKey?.explanation ?? '',
      verified_answer_key: record?.answerKey?.verified_answer_key ?? '',
      verification_status: record?.question.verification_status ?? 'pending_official_notification',
      status: record?.question.status ?? 'draft',
    });

    if (record && record.options.length > 0) {
      setOptionDrafts(
        record.options.map((o) => ({
          option_label: o.option_label,
          option_text: o.option_text,
          match_pair_key: o.match_pair_key ?? '',
        })),
      );
    } else {
      setOptionDrafts([
        { option_label: 'A', option_text: '', match_pair_key: '' },
        { option_label: 'B', option_text: '', match_pair_key: '' },
        { option_label: 'C', option_text: '', match_pair_key: '' },
        { option_label: 'D', option_text: '', match_pair_key: '' },
      ]);
    }

    setCorrectLabelsInput((record?.answerKey?.correct_option_labels ?? ['A']).join(','));
    const numVal = (record?.answerKey?.structured_answer as Record<string, unknown> | null)?.value;
    setNumericalValueInput(numVal !== undefined ? String(numVal) : '');
    setDialogOpen(true);
  };

  const handleRunPreview = () => {
    const existingKeys = new Set(
      (pyqsQuery.data ?? []).map(
        (r) => `${r.pyq.exam_year}::${r.question.stem.trim().toLowerCase()}`,
      ),
    );
    const { rows, parseError } = parseAndValidatePyqBulk(
      importRawText,
      importFormat,
      existingKeys,
    );
    if (parseError) {
      setErrorMsg(parseError);
      setPreviewRows([]);
      return;
    }
    setErrorMsg(null);
    setPreviewRows(rows);
  };

  const handleExportPyqs = () => {
    const data = pyqsQuery.data ?? [];
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'netprep-pyq-repository.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const years = Array.from(new Set((pyqsQuery.data ?? []).map((r) => r.pyq.exam_year))).sort(
    (a, b) => b - a,
  );

  const q = searchTerm.trim().toLowerCase();
  const filtered = (pyqsQuery.data ?? []).filter(
    (r) =>
      (statusFilter === 'all' || r.question.status === statusFilter) &&
      (yearFilter === 'all' || String(r.pyq.exam_year) === yearFilter) &&
      (r.question.stem.toLowerCase().includes(q) ||
        (r.pyq.shift_label ?? '').toLowerCase().includes(q)),
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const validPreviewCount = previewRows.filter((r) => r.status === 'valid').length;
  const invalidPreviewCount = previewRows.filter((r) => r.status === 'invalid').length;
  const dupPreviewCount = previewRows.filter((r) => r.status === 'duplicate').length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 4 Admin CRUD · PYQ Repository"
        title="Previous Year Question Management & Bulk Import"
        description="Manage 7 UGC NET question formats with protected answer keys, official source verification, and CSV/JSON bulk import validation."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportPyqs} disabled={!isLiveSupabase}>
              <Download className="h-4 w-4" />
              Export JSON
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
          <TabsTrigger value="repository">PYQ Bank ({pyqsQuery.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="bulk_import">Bulk Import (CSV / JSON)</TabsTrigger>
        </TabsList>

        <TabsContent value="repository" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search PYQ stem or shift..."
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <select
                aria-label="Filter by exam year"
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All years</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>{y}</option>
                ))}
              </select>
              <select
                aria-label="Filter PYQ status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <Button size="sm" disabled={!isLiveSupabase} onClick={() => openModal()}>
              <Plus className="h-4 w-4" />
              Add PYQ
            </Button>
          </div>

          <Card>
            <CardContent className="pt-6">
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Sign in with a live Supabase Admin account to manage PYQs and answer keys.
                </p>
              ) : filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No PYQs found.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {paged.map((row) => (
                      <div
                        key={row.question.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="indigo">{row.pyq.exam_year}</Badge>
                            {row.pyq.shift_label && <Badge variant="neutral">{row.pyq.shift_label}</Badge>}
                            <Badge variant="blue">{row.question.question_type.replace('_', ' ')}</Badge>
                            <VerificationBadge status={row.question.verification_status as VerificationStatus} />
                            <Badge variant={row.question.status === 'published' ? 'emerald' : 'neutral'}>
                              {row.question.status}
                            </Badge>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {row.question.stem}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.options.length} options · Key stored in protected{' '}
                            <code>question_answer_keys</code>
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => togglePublishMutation.mutate(row)}
                            aria-label="Toggle PYQ publish"
                          >
                            {row.question.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openModal(row)} aria-label="Edit PYQ">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTarget(row)}
                            aria-label="Delete PYQ"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filtered.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk_import">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                Validated CSV / JSON Bulk Import
              </CardTitle>
              <CardDescription>
                Preview, detect duplicates, inspect validation errors, and confirm before importing. Invalid rows are never silently skipped.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Format</label>
                  <select
                    value={importFormat}
                    onChange={(e) => setImportFormat(e.target.value as 'json' | 'csv')}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="json">JSON Array</option>
                    <option value="csv">CSV (stem,question_type,exam_year,option_a..d,correct_option_labels)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Target Paper</label>
                  <select
                    value={importPaperId}
                    onChange={(e) => setImportPaperId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">Select target paper...</option>
                    {(papersQuery.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <Button variant="outline" onClick={handleRunPreview} className="w-full">
                    <Upload className="h-4 w-4" />
                    Validate &amp; Preview
                  </Button>
                </div>
              </div>

              <textarea
                rows={7}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder={
                  importFormat === 'json'
                    ? '[{"stem":"...","question_type":"single_correct","exam_year":2024,"options":[{"option_label":"A","option_text":"..."},{"option_label":"B","option_text":"..."}],"correct_option_labels":["A"]}]'
                    : 'stem,question_type,exam_year,shift_label,option_a,option_b,option_c,option_d,correct_option_labels,explanation'
                }
                className="w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />

              {previewRows.length > 0 && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-2 text-xs">
                      <Badge variant="emerald">Valid: {validPreviewCount}</Badge>
                      <Badge variant="amber">Duplicates: {dupPreviewCount}</Badge>
                      <Badge variant="rose">Invalid: {invalidPreviewCount}</Badge>
                    </div>
                    <Button
                      size="sm"
                      disabled={!isLiveSupabase || validPreviewCount === 0}
                      onClick={() => setConfirmImportOpen(true)}
                    >
                      Commit {validPreviewCount} Valid Record(s)
                    </Button>
                  </div>

                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {previewRows.map((row) => (
                      <div
                        key={row.rowNumber}
                        className="flex flex-col justify-between gap-1 rounded-lg border border-slate-200/80 p-2.5 text-xs dark:border-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">
                            #{row.rowNumber}: {row.rawSummary}
                          </span>
                          <Badge
                            variant={
                              row.status === 'valid'
                                ? 'emerald'
                                : row.status === 'duplicate'
                                  ? 'amber'
                                  : 'rose'
                            }
                          >
                            {row.status}
                          </Badge>
                        </div>
                        {row.errors.length > 0 && (
                          <p className="text-rose-600 dark:text-rose-400">
                            {row.errors.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* PYQ CREATE/EDIT MODAL */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit PYQ' : 'Create PYQ'}</DialogTitle>
            <DialogDescription>
              Authoritative answer keys and explanations are stored in protected <code>question_answer_keys</code>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Paper</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('paper_id')}>
                  {(papersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Subject</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('subject_id')}>
                  <option value="">General</option>
                  {(subjectsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Cycle</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('exam_cycle_id')}>
                  <option value="">None</option>
                  {(cyclesQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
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
              <div>
                <label className="mb-1 block text-xs font-medium">Subtopic</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('subtopic_id')}>
                  <option value="">None</option>
                  {(subtopicsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Year</label>
                <Input type="number" {...form.register('exam_year')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Shift</label>
                <Input placeholder="Shift 1" {...form.register('shift_label')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Question Type</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('question_type')}>
                  <option value="single_correct">Single Correct</option>
                  <option value="multiple_correct">Multiple Correct</option>
                  <option value="assertion_reason">Assertion &amp; Reason</option>
                  <option value="match_following">Match the Following</option>
                  <option value="statement_based">Statement-Based</option>
                  <option value="sequence_ordering">Sequence / Ordering</option>
                  <option value="numerical">Numerical</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Language</label>
                <Input {...form.register('language')} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Question Stem</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...form.register('stem')}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Multilingual / Hindi Translation (Optional)</label>
              <Input placeholder="Optional secondary language question text" {...form.register('secondary_stem')} />
            </div>

            {form.watch('question_type') !== 'numerical' ? (
              <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Flexible Options</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setOptionDrafts((prev) => [
                        ...prev,
                        {
                          option_label: String.fromCharCode(65 + prev.length),
                          option_text: '',
                          match_pair_key: '',
                        },
                      ])
                    }
                  >
                    + Option
                  </Button>
                </div>
                {optionDrafts.map((opt, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <Input
                      className="col-span-2 h-8 text-xs"
                      value={opt.option_label}
                      onChange={(e) =>
                        setOptionDrafts((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, option_label: e.target.value } : o)),
                        )
                      }
                      placeholder="Label"
                    />
                    <Input
                      className="col-span-7 h-8 text-xs"
                      value={opt.option_text}
                      onChange={(e) =>
                        setOptionDrafts((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, option_text: e.target.value } : o)),
                        )
                      }
                      placeholder="Option text"
                    />
                    <Input
                      className="col-span-3 h-8 text-xs"
                      value={opt.match_pair_key}
                      onChange={(e) =>
                        setOptionDrafts((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, match_pair_key: e.target.value } : o)),
                        )
                      }
                      placeholder="Match key"
                    />
                  </div>
                ))}
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Correct Option Label(s) / Sequence (comma-separated, e.g. A or A,C)
                  </label>
                  <Input
                    value={correctLabelsInput}
                    onChange={(e) => setCorrectLabelsInput(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium">Expected Numerical Value</label>
                <Input
                  type="number"
                  step="any"
                  value={numericalValueInput}
                  onChange={(e) => setNumericalValueInput(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium">Explanation (Protected until Submission)</label>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...form.register('explanation')}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Source Reference</label>
                <Input placeholder="NTA Official Key" {...form.register('source_reference')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Verification</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...form.register('verification_status')}>
                  <option value="verified_official">Verified Official</option>
                  <option value="pending_official_notification">Pending Official</option>
                  <option value="under_review">Under Review</option>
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

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>Save PYQ</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete PYQ Record"
        description={`Permanently delete "${deleteTarget?.question.stem.slice(0, 60) ?? ''}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />

      <ConfirmDialog
        open={confirmImportOpen}
        onOpenChange={setConfirmImportOpen}
        title="Confirm Bulk PYQ Import"
        description={`Import ${validPreviewCount} validated PYQs as Drafts? (${invalidPreviewCount} invalid and ${dupPreviewCount} duplicate rows will NOT be imported.)`}
        confirmLabel="Confirm Import"
        onConfirm={() => commitImportMutation.mutate()}
      />
    </div>
  );
}
