import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  Edit2,
  EyeOff,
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
import type { AppRoleDb } from '../../lib/supabase/types';
import {
  examSubjectSchema,
  syllabusImportSchema,
  syllabusPaperSchema,
  syllabusSubtopicSchema,
  syllabusTopicSchema,
  syllabusUnitSchema,
  type ExamSubjectFormValues,
  type SyllabusPaperFormValues,
  type SyllabusSubtopicFormValues,
  type SyllabusTopicFormValues,
  type SyllabusUnitFormValues,
} from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import { listExamCycles } from '../../services/examService';
import {
  createExamSubject,
  createPaper,
  createSyllabusSubtopic,
  createSyllabusTopic,
  createSyllabusUnit,
  deleteExamSubject,
  deletePaper,
  deleteSyllabusSubtopic,
  deleteSyllabusTopic,
  deleteSyllabusUnit,
  exportPaperSyllabusJson,
  importPaperSyllabusJson,
  listExamSubjects,
  listPapers,
  listSyllabusSubtopics,
  listSyllabusTopics,
  listSyllabusUnits,
  swapSyllabusOrder,
  updateExamSubject,
  updatePaper,
  updateSyllabusSubtopic,
  updateSyllabusTopic,
  updateSyllabusUnit,
  type ExamSubjectRow,
  type PaperRow,
  type PaperUpdate,
  type SyllabusSubtopicRow,
  type SyllabusTopicRow,
  type SyllabusUnitRow,
} from '../../services/syllabusService';

const PAGE_SIZE = 8;

type DeleteTarget =
  | { kind: 'subject'; id: string; label: string }
  | { kind: 'paper'; id: string; label: string }
  | { kind: 'unit'; id: string; label: string }
  | { kind: 'topic'; id: string; label: string }
  | { kind: 'subtopic'; id: string; label: string };

export function AdminSyllabusManagementPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'subjects' | 'papers' | 'units' | 'topics' | 'subtopics'>(
    'subjects',
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // Dialog states
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<ExamSubjectRow | null>(null);
  const [paperDialogOpen, setPaperDialogOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<PaperRow | null>(null);
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<SyllabusUnitRow | null>(null);
  const [topicDialogOpen, setTopicDialogOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<SyllabusTopicRow | null>(null);
  const [subtopicDialogOpen, setSubtopicDialogOpen] = useState(false);
  const [editingSubtopic, setEditingSubtopic] = useState<SyllabusSubtopicRow | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importPaperId, setImportPaperId] = useState('');
  const [importJsonText, setImportJsonText] = useState('');

  // Queries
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

  const recordAudit = async (action: string, entityType: string, entityId: string, summary: string) => {
    if (!user || user.isDemo) return;
    try {
      await logAdminActivity({
        actorId: user.id,
        actorRole: user.role as AppRoleDb,
        action,
        entityType,
        entityId,
        summary,
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'activity_logs'] });
    } catch {
      // Non-blocking audit log error
    }
  };

  // Forms
  const subjectForm = useForm({
    resolver: zodResolver(examSubjectSchema),
    defaultValues: {
      subject_code: '',
      name: '',
      paper_number: 2,
      is_default_paper1: false,
      is_configurable: true,
      description: '',
      status: 'draft' as const,
    },
  });

  const paperForm = useForm({
    resolver: zodResolver(syllabusPaperSchema),
    defaultValues: {
      exam_cycle_id: '',
      subject_id: '',
      paper_number: 1,
      code: '',
      title: '',
      description: '',
      status: 'draft' as const,
    },
  });

  const unitForm = useForm({
    resolver: zodResolver(syllabusUnitSchema),
    defaultValues: {
      paper_id: '',
      unit_number: 1,
      title: '',
      description: '',
      learning_objectives: '',
      estimated_hours: 10,
      difficulty_level: 'moderate' as const,
      sort_order: 1,
      status: 'draft' as const,
    },
  });

  const topicForm = useForm({
    resolver: zodResolver(syllabusTopicSchema),
    defaultValues: {
      unit_id: '',
      topic_code: '',
      title: '',
      description: '',
      learning_objectives: '',
      estimated_minutes: 60,
      difficulty_level: 'moderate' as const,
      sort_order: 1,
      status: 'draft' as const,
    },
  });

  const subtopicForm = useForm({
    resolver: zodResolver(syllabusSubtopicSchema),
    defaultValues: {
      topic_id: '',
      title: '',
      description: '',
      study_notes_summary: '',
      estimated_minutes: 25,
      sort_order: 1,
      status: 'draft' as const,
    },
  });

  // Mutations
  const saveSubjectMutation = useMutation({
    mutationFn: async (v: ExamSubjectFormValues) => {
      const basePayload = {
        subject_code: v.subject_code,
        name: v.name,
        paper_number: v.paper_number,
        is_default_paper1: v.is_default_paper1,
        is_configurable: v.is_configurable,
        description: v.description || null,
        status: v.status,
      };
      return editingSubject
        ? updateExamSubject(editingSubject.id, basePayload)
        : createExamSubject({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'exam_subjects'] });
      recordAudit(editingSubject ? 'updated' : 'created', 'exam_subjects', saved.id, saved.name);
      setSubjectDialogOpen(false);
      setEditingSubject(null);
      setErrorMsg(null);
      setSuccessMsg(`Subject "${saved.name}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const savePaperMutation = useMutation({
    mutationFn: async (v: SyllabusPaperFormValues) => {
      const baseFields = {
        exam_cycle_id: v.exam_cycle_id,
        subject_id: v.subject_id,
        code: v.code,
        title: v.title,
        description: v.description || null,
        status: v.status,
      };
      if (editingPaper) {
        const payload: PaperUpdate = { ...baseFields };
        if (v.paper_number !== 'unresolved') {
          payload.paper_number = v.paper_number;
        }
        return updatePaper(editingPaper.id, payload);
      }

      if (v.paper_number === 'unresolved') {
        throw new Error('Select Paper 1 or Paper 2 for a new paper.');
      }

      return createPaper({
        ...baseFields,
        paper_number: v.paper_number,
        created_by: user?.id ?? null,
      });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'papers'] });
      recordAudit(editingPaper ? 'updated' : 'created', 'papers', saved.id, saved.title);
      setPaperDialogOpen(false);
      setEditingPaper(null);
      setErrorMsg(null);
      setSuccessMsg(`Syllabus paper "${saved.title}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const saveUnitMutation = useMutation({
    mutationFn: async (v: SyllabusUnitFormValues) => {
      const basePayload = {
        paper_id: v.paper_id,
        unit_number: v.unit_number,
        title: v.title,
        description: v.description || null,
        learning_objectives: v.learning_objectives || null,
        estimated_hours: v.estimated_hours,
        difficulty_level: v.difficulty_level,
        sort_order: v.sort_order,
        status: v.status,
      };
      return editingUnit
        ? updateSyllabusUnit(editingUnit.id, basePayload)
        : createSyllabusUnit({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'syllabus_units'] });
      recordAudit(editingUnit ? 'updated' : 'created', 'syllabus_units', saved.id, saved.title);
      setUnitDialogOpen(false);
      setEditingUnit(null);
      setErrorMsg(null);
      setSuccessMsg(`Unit "${saved.title}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const saveTopicMutation = useMutation({
    mutationFn: async (v: SyllabusTopicFormValues) => {
      const basePayload = {
        unit_id: v.unit_id,
        topic_code: v.topic_code || null,
        title: v.title,
        description: v.description || null,
        learning_objectives: v.learning_objectives || null,
        estimated_minutes: v.estimated_minutes,
        difficulty_level: v.difficulty_level,
        sort_order: v.sort_order,
        status: v.status,
      };
      return editingTopic
        ? updateSyllabusTopic(editingTopic.id, basePayload)
        : createSyllabusTopic({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'syllabus_topics'] });
      recordAudit(editingTopic ? 'updated' : 'created', 'syllabus_topics', saved.id, saved.title);
      setTopicDialogOpen(false);
      setEditingTopic(null);
      setErrorMsg(null);
      setSuccessMsg(`Topic "${saved.title}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const saveSubtopicMutation = useMutation({
    mutationFn: async (v: SyllabusSubtopicFormValues) => {
      const basePayload = {
        topic_id: v.topic_id,
        title: v.title,
        description: v.description || null,
        study_notes_summary: v.study_notes_summary || null,
        estimated_minutes: v.estimated_minutes,
        sort_order: v.sort_order,
        status: v.status,
      };
      return editingSubtopic
        ? updateSyllabusSubtopic(editingSubtopic.id, basePayload)
        : createSyllabusSubtopic({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'syllabus_subtopics'] });
      recordAudit(editingSubtopic ? 'updated' : 'created', 'syllabus_subtopics', saved.id, saved.title);
      setSubtopicDialogOpen(false);
      setEditingSubtopic(null);
      setErrorMsg(null);
      setSuccessMsg(`Subtopic "${saved.title}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      if (target.kind === 'subject') await deleteExamSubject(target.id);
      if (target.kind === 'paper') await deletePaper(target.id);
      if (target.kind === 'unit') await deleteSyllabusUnit(target.id);
      if (target.kind === 'topic') await deleteSyllabusTopic(target.id);
      if (target.kind === 'subtopic') await deleteSyllabusSubtopic(target.id);
      return target;
    },
    onSuccess: (target) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      recordAudit('deleted', target.kind, target.id, target.label);
      setErrorMsg(null);
      setSuccessMsg(`Deleted "${target.label}".`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({
      table,
      first,
      second,
    }: {
      table: 'syllabus_units' | 'syllabus_topics' | 'syllabus_subtopics';
      first: { id: string; sort_order: number };
      second: { id: string; sort_order: number };
    }) => swapSyllabusOrder(table, first, second),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setSuccessMsg('Syllabus order updated.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const togglePublishMutation = useMutation({
    mutationFn: async ({
      kind,
      id,
      nextStatus,
    }: {
      kind: 'unit' | 'topic' | 'subtopic';
      id: string;
      nextStatus: 'published' | 'draft';
    }) => {
      if (kind === 'unit') return updateSyllabusUnit(id, { status: nextStatus });
      if (kind === 'topic') return updateSyllabusTopic(id, { status: nextStatus });
      return updateSyllabusSubtopic(id, { status: nextStatus });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'syllabus'] });
      setSuccessMsg('Publication status updated.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const targetPaper = importPaperId || papersQuery.data?.[0]?.id;
      if (!targetPaper) throw new Error('Select a target paper before importing.');
      const parsedRaw = JSON.parse(importJsonText);
      const validated = syllabusImportSchema.parse(parsedRaw);
      return importPaperSyllabusJson(targetPaper, validated, user?.id ?? null);
    },
    onSuccess: (summary) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setImportDialogOpen(false);
      setImportJsonText('');
      setErrorMsg(null);
      setSuccessMsg(
        `Imported ${summary.unitsCreated} units, ${summary.topicsCreated} topics, ${summary.subtopicsCreated} subtopics (${summary.skippedDuplicates} duplicates skipped).`,
      );
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const handleExportPaper = async (paper: PaperRow) => {
    try {
      const exported = await exportPaperSyllabusJson(paper.id);
      const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${paper.code.toLowerCase()}-syllabus.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setSuccessMsg(`Exported syllabus JSON for ${paper.code}.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to export syllabus.');
    }
  };

  // Modal openers
  const openSubjectModal = (row?: ExamSubjectRow) => {
    setEditingSubject(row ?? null);
    subjectForm.reset({
      subject_code: row?.subject_code ?? '',
      name: row?.name ?? '',
      paper_number: row?.paper_number === 1 ? 1 : 2,
      is_default_paper1: row?.is_default_paper1 ?? false,
      is_configurable: row?.is_configurable ?? true,
      description: row?.description ?? '',
      status: row?.status ?? 'draft',
    });
    setSubjectDialogOpen(true);
  };

  const openPaperModal = (row?: PaperRow) => {
    setEditingPaper(row ?? null);
    paperForm.reset({
      exam_cycle_id: row?.exam_cycle_id ?? cyclesQuery.data?.[0]?.id ?? '',
      subject_id: row?.subject_id ?? subjectsQuery.data?.[0]?.id ?? '',
      paper_number: row
        ? row.paper_number === 1 || row.paper_number === 2
          ? row.paper_number
          : 'unresolved'
        : 1,
      code: row?.code ?? '',
      title: row?.title ?? '',
      description: row?.description ?? '',
      status: row?.status ?? 'draft',
    });
    setPaperDialogOpen(true);
  };

  const openUnitModal = (row?: SyllabusUnitRow) => {
    setEditingUnit(row ?? null);
    unitForm.reset({
      paper_id: row?.paper_id ?? papersQuery.data?.[0]?.id ?? '',
      unit_number: row?.unit_number ?? (unitsQuery.data?.length ?? 0) + 1,
      title: row?.title ?? '',
      description: row?.description ?? '',
      learning_objectives: row?.learning_objectives ?? '',
      estimated_hours: row?.estimated_hours ?? 10,
      difficulty_level: row?.difficulty_level ?? 'moderate',
      sort_order: row?.sort_order ?? 1,
      status: row?.status ?? 'draft',
    });
    setUnitDialogOpen(true);
  };

  const openTopicModal = (row?: SyllabusTopicRow) => {
    setEditingTopic(row ?? null);
    topicForm.reset({
      unit_id: row?.unit_id ?? unitsQuery.data?.[0]?.id ?? '',
      topic_code: row?.topic_code ?? '',
      title: row?.title ?? '',
      description: row?.description ?? '',
      learning_objectives: row?.learning_objectives ?? '',
      estimated_minutes: row?.estimated_minutes ?? 60,
      difficulty_level: row?.difficulty_level ?? 'moderate',
      sort_order: row?.sort_order ?? 1,
      status: row?.status ?? 'draft',
    });
    setTopicDialogOpen(true);
  };

  const openSubtopicModal = (row?: SyllabusSubtopicRow) => {
    setEditingSubtopic(row ?? null);
    subtopicForm.reset({
      topic_id: row?.topic_id ?? topicsQuery.data?.[0]?.id ?? '',
      title: row?.title ?? '',
      description: row?.description ?? '',
      study_notes_summary: row?.study_notes_summary ?? '',
      estimated_minutes: row?.estimated_minutes ?? 25,
      sort_order: row?.sort_order ?? 1,
      status: row?.status ?? 'draft',
    });
    setSubtopicDialogOpen(true);
  };

  const q = searchTerm.trim().toLowerCase();
  const filterBy = <T extends { status: string; title?: string; name?: string }>(items: T[]) =>
    items.filter(
      (item) =>
        (statusFilter === 'all' || item.status === statusFilter) &&
        ((item.title ?? item.name ?? '').toLowerCase().includes(q)),
    );

  const filteredSubjects = filterBy(subjectsQuery.data ?? []);
  const filteredPapers = filterBy(papersQuery.data ?? []);
  const filteredUnits = filterBy(unitsQuery.data ?? []);
  const filteredTopics = filterBy(topicsQuery.data ?? []);
  const filteredSubtopics = filterBy(subtopicsQuery.data ?? []);

  const slicePage = <T,>(items: T[]) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 2 Admin CRUD · Curriculum Hierarchy"
        title="Subjects, Papers, Units, Topics & Subtopics"
        description="Manage Paper 1 and configurable Paper 2 subjects down to subtopic granularity with Draft → Review → Publish → Archive control."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Link>
          </Button>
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

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as typeof activeTab);
          setPage(1);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full justify-start sm:w-auto sm:flex-wrap">
            <TabsTrigger value="subjects">Subjects ({subjectsQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="papers">Papers ({papersQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="units">Units ({unitsQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="topics">Topics ({topicsQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="subtopics">Subtopics ({subtopicsQuery.data?.length ?? 0})</TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search syllabus..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <select
              aria-label="Filter syllabus status"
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
            <Button
              size="sm"
              variant="outline"
              disabled={!isLiveSupabase}
              onClick={() => {
                setImportPaperId(papersQuery.data?.[0]?.id ?? '');
                setImportDialogOpen(true);
              }}
            >
              <Upload className="h-4 w-4" />
              Import JSON
            </Button>
            <Button
              size="sm"
              disabled={!isLiveSupabase}
              onClick={() => {
                if (activeTab === 'subjects') openSubjectModal();
                if (activeTab === 'papers') openPaperModal();
                if (activeTab === 'units') openUnitModal();
                if (activeTab === 'topics') openTopicModal();
                if (activeTab === 'subtopics') openSubtopicModal();
              }}
            >
              <Plus className="h-4 w-4" />
              Add {activeTab.slice(0, -1)}
            </Button>
          </div>
        </div>

        {/* SUBJECTS */}
        <TabsContent value="subjects">
          <Card>
            <CardHeader>
              <CardTitle>Paper 1 &amp; Configurable Paper 2 Subjects</CardTitle>
              <CardDescription>Supports multiple UGC NET subjects without hardcoding Paper 2.</CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">Sign in to live Supabase Admin to manage subjects.</p>
              ) : filteredSubjects.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No subjects found.</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {slicePage(filteredSubjects).map((row) => (
                      <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant={row.paper_number === 1 ? 'blue' : 'indigo'}>Paper {row.paper_number}</Badge>
                            <span className="font-mono text-xs text-slate-500">{row.subject_code}</span>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>{row.status}</Badge>
                          </div>
                          <p className="mt-1 font-semibold">{row.name}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openSubjectModal(row)} aria-label="Edit subject"><Edit2 className="h-3.5 w-3.5" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteTarget({ kind: 'subject', id: row.id, label: row.name })} aria-label="Delete subject"><Trash2 className="h-3.5 w-3.5 text-rose-500" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar page={page} totalItems={filteredSubjects.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* PAPERS */}
        <TabsContent value="papers">
          <Card>
            <CardHeader>
              <CardTitle>Syllabus Papers</CardTitle>
              <CardDescription>Cycle-linked Paper 1 and Paper 2 instances.</CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">Sign in to live Supabase Admin to manage papers.</p>
              ) : filteredPapers.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No papers found.</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {slicePage(filteredPapers).map((row) => (
                      <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant={row.paper_number === 1 ? 'blue' : 'indigo'}>Paper {row.paper_number}</Badge>
                            <span className="font-mono text-xs text-slate-500">{row.code}</span>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>{row.status}</Badge>
                          </div>
                          <p className="mt-1 font-semibold">{row.title}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => handleExportPaper(row)} title="Export Syllabus JSON" aria-label="Export syllabus"><Download className="h-3.5 w-3.5" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => openPaperModal(row)} aria-label="Edit paper"><Edit2 className="h-3.5 w-3.5" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteTarget({ kind: 'paper', id: row.id, label: row.title })} aria-label="Delete paper"><Trash2 className="h-3.5 w-3.5 text-rose-500" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar page={page} totalItems={filteredPapers.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* UNITS */}
        <TabsContent value="units">
          <Card>
            <CardHeader>
              <CardTitle>Syllabus Units</CardTitle>
              <CardDescription>Structured units beneath each Paper with difficulty &amp; hours.</CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">Sign in to live Supabase Admin to manage units.</p>
              ) : filteredUnits.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No syllabus units found.</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {slicePage(filteredUnits).map((row, index, arr) => (
                      <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant="indigo">Unit {row.unit_number}</Badge>
                            <Badge variant="neutral">{row.difficulty_level}</Badge>
                            <span className="font-mono text-xs text-slate-500">{row.estimated_hours}h</span>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>{row.status}</Badge>
                          </div>
                          <p className="mt-1 font-semibold">{row.title}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={index === 0}
                            onClick={() =>
                              reorderMutation.mutate({
                                table: 'syllabus_units',
                                first: { id: row.id, sort_order: row.sort_order },
                                second: { id: arr[index - 1].id, sort_order: arr[index - 1].sort_order },
                              })
                            }
                            aria-label="Move unit up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={index === arr.length - 1}
                            onClick={() =>
                              reorderMutation.mutate({
                                table: 'syllabus_units',
                                first: { id: row.id, sort_order: row.sort_order },
                                second: { id: arr[index + 1].id, sort_order: arr[index + 1].sort_order },
                              })
                            }
                            aria-label="Move unit down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title={row.status === 'published' ? 'Unpublish unit' : 'Publish unit'}
                            onClick={() =>
                              togglePublishMutation.mutate({
                                kind: 'unit',
                                id: row.id,
                                nextStatus: row.status === 'published' ? 'draft' : 'published',
                              })
                            }
                            aria-label="Toggle unit publish"
                          >
                            {row.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openUnitModal(row)} aria-label="Edit unit"><Edit2 className="h-3.5 w-3.5" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteTarget({ kind: 'unit', id: row.id, label: row.title })} aria-label="Delete unit"><Trash2 className="h-3.5 w-3.5 text-rose-500" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar page={page} totalItems={filteredUnits.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TOPICS */}
        <TabsContent value="topics">
          <Card>
            <CardHeader>
              <CardTitle>Syllabus Topics</CardTitle>
              <CardDescription>Trackable learning topics linked to syllabus units.</CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">Sign in to live Supabase Admin to manage topics.</p>
              ) : filteredTopics.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No syllabus topics found.</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {slicePage(filteredTopics).map((row, index, arr) => (
                      <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                        <div>
                          <div className="flex items-center gap-2">
                            {row.topic_code && <span className="font-mono text-xs text-slate-500">{row.topic_code}</span>}
                            <Badge variant="neutral">{row.difficulty_level}</Badge>
                            <span className="font-mono text-xs text-slate-500">{row.estimated_minutes}m</span>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>{row.status}</Badge>
                          </div>
                          <p className="mt-1 font-semibold">{row.title}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={index === 0}
                            onClick={() =>
                              reorderMutation.mutate({
                                table: 'syllabus_topics',
                                first: { id: row.id, sort_order: row.sort_order },
                                second: { id: arr[index - 1].id, sort_order: arr[index - 1].sort_order },
                              })
                            }
                            aria-label="Move topic up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={index === arr.length - 1}
                            onClick={() =>
                              reorderMutation.mutate({
                                table: 'syllabus_topics',
                                first: { id: row.id, sort_order: row.sort_order },
                                second: { id: arr[index + 1].id, sort_order: arr[index + 1].sort_order },
                              })
                            }
                            aria-label="Move topic down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title={row.status === 'published' ? 'Unpublish topic' : 'Publish topic'}
                            onClick={() =>
                              togglePublishMutation.mutate({
                                kind: 'topic',
                                id: row.id,
                                nextStatus: row.status === 'published' ? 'draft' : 'published',
                              })
                            }
                            aria-label="Toggle topic publish"
                          >
                            {row.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openTopicModal(row)} aria-label="Edit topic"><Edit2 className="h-3.5 w-3.5" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteTarget({ kind: 'topic', id: row.id, label: row.title })} aria-label="Delete topic"><Trash2 className="h-3.5 w-3.5 text-rose-500" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar page={page} totalItems={filteredTopics.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SUBTOPICS */}
        <TabsContent value="subtopics">
          <Card>
            <CardHeader>
              <CardTitle>Syllabus Subtopics</CardTitle>
              <CardDescription>Granular micro-concepts beneath each topic.</CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">Sign in to live Supabase Admin to manage subtopics.</p>
              ) : filteredSubtopics.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No syllabus subtopics found.</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {slicePage(filteredSubtopics).map((row, index, arr) => (
                      <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-slate-500">{row.estimated_minutes}m</span>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>{row.status}</Badge>
                          </div>
                          <p className="mt-1 font-semibold">{row.title}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={index === 0}
                            onClick={() =>
                              reorderMutation.mutate({
                                table: 'syllabus_subtopics',
                                first: { id: row.id, sort_order: row.sort_order },
                                second: { id: arr[index - 1].id, sort_order: arr[index - 1].sort_order },
                              })
                            }
                            aria-label="Move subtopic up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={index === arr.length - 1}
                            onClick={() =>
                              reorderMutation.mutate({
                                table: 'syllabus_subtopics',
                                first: { id: row.id, sort_order: row.sort_order },
                                second: { id: arr[index + 1].id, sort_order: arr[index + 1].sort_order },
                              })
                            }
                            aria-label="Move subtopic down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title={row.status === 'published' ? 'Unpublish subtopic' : 'Publish subtopic'}
                            onClick={() =>
                              togglePublishMutation.mutate({
                                kind: 'subtopic',
                                id: row.id,
                                nextStatus: row.status === 'published' ? 'draft' : 'published',
                              })
                            }
                            aria-label="Toggle subtopic publish"
                          >
                            {row.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openSubtopicModal(row)} aria-label="Edit subtopic"><Edit2 className="h-3.5 w-3.5" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteTarget({ kind: 'subtopic', id: row.id, label: row.title })} aria-label="Delete subtopic"><Trash2 className="h-3.5 w-3.5 text-rose-500" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar page={page} totalItems={filteredSubtopics.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* SUBJECT MODAL */}
      <Dialog open={subjectDialogOpen} onOpenChange={setSubjectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSubject ? 'Edit Subject' : 'Add Subject'}</DialogTitle>
            <DialogDescription>Configure Paper 1 or a Paper 2 subject.</DialogDescription>
          </DialogHeader>
          <form onSubmit={subjectForm.handleSubmit((v) => saveSubjectMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Subject Code</label>
                <Input placeholder="CS-87" {...subjectForm.register('subject_code')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Paper</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900" {...subjectForm.register('paper_number')}>
                  <option value={1}>Paper 1</option>
                  <option value={2}>Paper 2</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Subject Name</label>
              <Input {...subjectForm.register('name')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900" {...subjectForm.register('status')}>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSubjectDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveSubjectMutation.isPending}>Save Subject</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* PAPER MODAL */}
      <Dialog open={paperDialogOpen} onOpenChange={setPaperDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPaper ? 'Edit Paper' : 'Add Syllabus Paper'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={paperForm.handleSubmit((v) => savePaperMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Cycle</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...paperForm.register('exam_cycle_id')}>
                  {(cyclesQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Subject</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...paperForm.register('subject_id')}>
                  {(subjectsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Code</label>
                <Input placeholder="PAPER-2-COM-2027" {...paperForm.register('code')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Paper Number</label>
                <select aria-label="Paper Number" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...paperForm.register('paper_number')}>
                  {editingPaper && editingPaper.paper_number !== 1 && editingPaper.paper_number !== 2 && (
                    <option value="unresolved">Unresolved (preserve existing mapping)</option>
                  )}
                  <option value={1}>Paper 1</option>
                  <option value={2}>Paper 2</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...paperForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...paperForm.register('status')}>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPaperDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={savePaperMutation.isPending}>Save Paper</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* UNIT MODAL */}
      <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUnit ? 'Edit Unit' : 'Add Syllabus Unit'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={unitForm.handleSubmit((v) => saveUnitMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Paper</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...unitForm.register('paper_id')}>
                {(papersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Unit #</label>
                <Input type="number" {...unitForm.register('unit_number')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Hours</label>
                <Input type="number" step="0.5" {...unitForm.register('estimated_hours')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Difficulty</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...unitForm.register('difficulty_level')}>
                  <option value="foundational">Foundational</option>
                  <option value="moderate">Moderate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...unitForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...unitForm.register('status')}>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setUnitDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveUnitMutation.isPending}>Save Unit</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* TOPIC MODAL */}
      <Dialog open={topicDialogOpen} onOpenChange={setTopicDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTopic ? 'Edit Topic' : 'Add Syllabus Topic'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={topicForm.handleSubmit((v) => saveTopicMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Unit</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...topicForm.register('unit_id')}>
                {(unitsQuery.data ?? []).map((u) => <option key={u.id} value={u.id}>Unit {u.unit_number}: {u.title}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Code</label>
                <Input placeholder="U1-T1" {...topicForm.register('topic_code')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Minutes</label>
                <Input type="number" {...topicForm.register('estimated_minutes')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...topicForm.register('status')}>
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Topic Title</label>
              <Input {...topicForm.register('title')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setTopicDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveTopicMutation.isPending}>Save Topic</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* SUBTOPIC MODAL */}
      <Dialog open={subtopicDialogOpen} onOpenChange={setSubtopicDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSubtopic ? 'Edit Subtopic' : 'Add Syllabus Subtopic'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={subtopicForm.handleSubmit((v) => saveSubtopicMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Parent Topic</label>
              <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...subtopicForm.register('topic_id')}>
                {(topicsQuery.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Minutes</label>
                <Input type="number" {...subtopicForm.register('estimated_minutes')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...subtopicForm.register('status')}>
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Subtopic Title</label>
              <Input {...subtopicForm.register('title')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSubtopicDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveSubtopicMutation.isPending}>Save Subtopic</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Syllabus JSON (Duplicate-Safe)</DialogTitle>
            <DialogDescription>
              Paste structured units/topics/subtopics JSON. Existing unit numbers or matching titles are skipped automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Target Paper</label>
              <select
                value={importPaperId}
                onChange={(e) => setImportPaperId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {(papersQuery.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">JSON Payload</label>
              <textarea
                rows={6}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='{"units":[{"unit_number":1,"title":"Teaching Aptitude","topics":[{"title":"Concept & Objectives"}]}]}'
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setImportDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => importMutation.mutate()} disabled={importMutation.isPending}>
                Import Syllabus
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Confirm Permanent Delete"
        description={`Delete "${deleteTarget?.label ?? ''}" permanently from PostgreSQL?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
