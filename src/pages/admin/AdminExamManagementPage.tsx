import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Edit2, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AdminEligibilityPanel } from '../../components/admin/AdminEligibilityPanel';
import { AdminExamPatternPanel } from '../../components/admin/AdminExamPatternPanel';
import { AdminPlatformNotificationsPanel } from '../../components/admin/AdminPlatformNotificationsPanel';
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
import type { AppRoleDb } from '../../lib/supabase/types';
import {
  examCycleSchema,
  examInformationSchema,
  examNotificationSchema,
  officialSourceSchema,
  type ExamCycleFormValues,
  type ExamInformationFormValues,
  type ExamNotificationFormValues,
  type OfficialSourceFormValues,
} from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import {
  createExamCycle,
  createExamInformation,
  createExamNotification,
  createOfficialSource,
  deleteExamCycle,
  deleteExamInformation,
  deleteExamNotification,
  deleteOfficialSource,
  listExamCycles,
  listExamInformation,
  listExamNotifications,
  listOfficialSources,
  updateExamCycle,
  updateExamInformation,
  updateExamNotification,
  updateOfficialSource,
  type ExamCycleRow,
  type ExamInformationRow,
  type ExamNotificationRow,
  type OfficialSourceRow,
} from '../../services/examService';
import type { VerificationStatus } from '../../types/domain';

const PAGE_SIZE = 8;

type DeleteTarget =
  | { kind: 'cycle'; id: string; label: string }
  | { kind: 'info'; id: string; label: string }
  | { kind: 'notification'; id: string; label: string }
  | { kind: 'source'; id: string; label: string };

export function AdminExamManagementPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<
    'cycles' | 'info' | 'eligibility' | 'patterns' | 'notifications' | 'platform_notifications' | 'sources'
  >('cycles');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // Dialog states
  const [cycleDialogOpen, setCycleDialogOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<ExamCycleRow | null>(null);
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [editingInfo, setEditingInfo] = useState<ExamInformationRow | null>(null);
  const [notifDialogOpen, setNotifDialogOpen] = useState(false);
  const [editingNotif, setEditingNotif] = useState<ExamNotificationRow | null>(null);
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<OfficialSourceRow | null>(null);

  const cyclesQuery = useQuery({
    queryKey: ['admin', 'exam_cycles'],
    queryFn: listExamCycles,
    enabled: isLiveSupabase,
  });

  const infoQuery = useQuery({
    queryKey: ['admin', 'exam_information'],
    queryFn: listExamInformation,
    enabled: isLiveSupabase,
  });

  const notifQuery = useQuery({
    queryKey: ['admin', 'exam_notifications'],
    queryFn: listExamNotifications,
    enabled: isLiveSupabase,
  });

  const sourcesQuery = useQuery({
    queryKey: ['admin', 'official_sources'],
    queryFn: listOfficialSources,
    enabled: isLiveSupabase,
  });

  const recordAudit = async (action: string, entityType: string, entityId: string | null, summary: string) => {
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

  // --- Forms ---
  const cycleForm = useForm({
    resolver: zodResolver(examCycleSchema),
    defaultValues: {
      code: '',
      name: '',
      exam_year: 2027,
      status: 'draft' as const,
      verification_status: 'pending_official_notification' as const,
      is_dates_confirmed: false,
      application_start: '',
      application_end: '',
      exam_start_date: '',
      exam_end_date: '',
      official_source_id: '',
    },
  });

  const infoForm = useForm({
    resolver: zodResolver(examInformationSchema),
    defaultValues: {
      exam_cycle_id: '',
      official_source_id: '',
      category: 'overview' as const,
      title: '',
      description: '',
      official_source_url: 'https://ugcnet.nta.ac.in/',
      source_organization: 'National Testing Agency (NTA)',
      publication_date: '',
      last_verified_date: '2026-12-16',
      relevant_exam_date: '',
      verification_status: 'pending_official_notification' as const,
      content_status: 'draft' as const,
    },
  });

  const notifForm = useForm({
    resolver: zodResolver(examNotificationSchema),
    defaultValues: {
      exam_cycle_id: '',
      official_source_id: '',
      title: '',
      summary: '',
      category: 'official_nta' as const,
      official_url: 'https://ugcnet.nta.ac.in/',
      publication_date: '',
      last_verified_date: '2026-12-16',
      verification_status: 'pending_official_notification' as const,
      content_status: 'draft' as const,
    },
  });

  const sourceForm = useForm({
    resolver: zodResolver(officialSourceSchema),
    defaultValues: {
      organization: 'National Testing Agency (NTA)',
      title: '',
      url: 'https://ugcnet.nta.ac.in/',
      document_type: 'Information Bulletin',
      notes: '',
    },
  });

  // --- Mutations ---
  const saveCycleMutation = useMutation({
    mutationFn: async (values: ExamCycleFormValues) => {
      const basePayload = {
        code: values.code,
        name: values.name,
        exam_year: values.exam_year,
        status: values.status,
        verification_status: values.verification_status,
        is_dates_confirmed: values.is_dates_confirmed,
        application_start: values.application_start || null,
        application_end: values.application_end || null,
        exam_start_date: values.exam_start_date || null,
        exam_end_date: values.exam_end_date || null,
        official_source_id: values.official_source_id || null,
      };
      return editingCycle
        ? updateExamCycle(editingCycle.id, basePayload)
        : createExamCycle({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'exam_cycles'] });
      recordAudit(editingCycle ? 'updated' : 'created', 'exam_cycles', saved.id, saved.name);
      setCycleDialogOpen(false);
      setEditingCycle(null);
      setErrorMsg(null);
      setSuccessMsg(`Exam cycle "${saved.name}" saved to PostgreSQL.`);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const saveInfoMutation = useMutation({
    mutationFn: async (values: ExamInformationFormValues) => {
      const basePayload = {
        exam_cycle_id: values.exam_cycle_id,
        official_source_id: values.official_source_id || null,
        category: values.category,
        title: values.title,
        description: values.description,
        official_source_url: values.official_source_url,
        source_organization: values.source_organization,
        publication_date: values.publication_date || null,
        last_verified_date: values.last_verified_date,
        relevant_exam_date: values.relevant_exam_date || null,
        verification_status: values.verification_status,
        content_status: values.content_status,
      };
      return editingInfo
        ? updateExamInformation(editingInfo.id, basePayload)
        : createExamInformation({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'exam_information'] });
      queryClient.invalidateQueries({ queryKey: ['public-exam-information'] });
      recordAudit(editingInfo ? 'updated' : 'created', 'exam_information', saved.id, saved.title);
      setInfoDialogOpen(false);
      setEditingInfo(null);
      setErrorMsg(null);
      setSuccessMsg(`Examination information "${saved.title}" saved.`);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const saveNotifMutation = useMutation({
    mutationFn: async (values: ExamNotificationFormValues) => {
      const basePayload = {
        exam_cycle_id: values.exam_cycle_id,
        official_source_id: values.official_source_id || null,
        title: values.title,
        summary: values.summary,
        category: values.category,
        official_url: values.official_url || null,
        publication_date: values.publication_date || null,
        last_verified_date: values.last_verified_date,
        verification_status: values.verification_status,
        content_status: values.content_status,
      };
      return editingNotif
        ? updateExamNotification(editingNotif.id, basePayload)
        : createExamNotification({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'exam_notifications'] });
      recordAudit(editingNotif ? 'updated' : 'created', 'exam_notifications', saved.id, saved.title);
      setNotifDialogOpen(false);
      setEditingNotif(null);
      setErrorMsg(null);
      setSuccessMsg(`Exam notification "${saved.title}" saved.`);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const saveSourceMutation = useMutation({
    mutationFn: async (values: OfficialSourceFormValues) => {
      const basePayload = {
        organization: values.organization,
        title: values.title,
        url: values.url,
        document_type: values.document_type,
        notes: values.notes || null,
      };
      return editingSource
        ? updateOfficialSource(editingSource.id, basePayload)
        : createOfficialSource({ ...basePayload, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'official_sources'] });
      recordAudit(editingSource ? 'updated' : 'created', 'official_sources', saved.id, saved.title);
      setSourceDialogOpen(false);
      setEditingSource(null);
      setErrorMsg(null);
      setSuccessMsg(`Official source "${saved.title}" saved.`);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      if (target.kind === 'cycle') await deleteExamCycle(target.id);
      if (target.kind === 'info') await deleteExamInformation(target.id);
      if (target.kind === 'notification') await deleteExamNotification(target.id);
      if (target.kind === 'source') await deleteOfficialSource(target.id);
      return target;
    },
    onSuccess: (target) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['public-exam-information'] });
      recordAudit('deleted', target.kind, target.id, target.label);
      setErrorMsg(null);
      setSuccessMsg(`Deleted "${target.label}".`);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  // --- Helpers for opening modals ---
  const openCycleModal = (row?: ExamCycleRow) => {
    setEditingCycle(row ?? null);
    cycleForm.reset({
      code: row?.code ?? '',
      name: row?.name ?? '',
      exam_year: row?.exam_year ?? 2027,
      status: row?.status ?? 'draft',
      verification_status: row?.verification_status ?? 'pending_official_notification',
      is_dates_confirmed: row?.is_dates_confirmed ?? false,
      application_start: row?.application_start ?? '',
      application_end: row?.application_end ?? '',
      exam_start_date: row?.exam_start_date ?? '',
      exam_end_date: row?.exam_end_date ?? '',
      official_source_id: row?.official_source_id ?? '',
    });
    setCycleDialogOpen(true);
  };

  const openInfoModal = (row?: ExamInformationRow) => {
    setEditingInfo(row ?? null);
    infoForm.reset({
      exam_cycle_id: row?.exam_cycle_id ?? cyclesQuery.data?.[0]?.id ?? '',
      official_source_id: row?.official_source_id ?? '',
      category: (row?.category as ExamInformationFormValues['category']) ?? 'overview',
      title: row?.title ?? '',
      description: row?.description ?? '',
      official_source_url: row?.official_source_url ?? 'https://ugcnet.nta.ac.in/',
      source_organization: row?.source_organization ?? 'National Testing Agency (NTA)',
      publication_date: row?.publication_date ?? '',
      last_verified_date: row?.last_verified_date ?? '2026-12-16',
      relevant_exam_date: row?.relevant_exam_date ?? '',
      verification_status: row?.verification_status ?? 'pending_official_notification',
      content_status: row?.content_status ?? 'draft',
    });
    setInfoDialogOpen(true);
  };

  const openNotifModal = (row?: ExamNotificationRow) => {
    setEditingNotif(row ?? null);
    notifForm.reset({
      exam_cycle_id: row?.exam_cycle_id ?? cyclesQuery.data?.[0]?.id ?? '',
      official_source_id: row?.official_source_id ?? '',
      title: row?.title ?? '',
      summary: row?.summary ?? '',
      category: (row?.category as ExamNotificationFormValues['category']) ?? 'official_nta',
      official_url: row?.official_url ?? 'https://ugcnet.nta.ac.in/',
      publication_date: row?.publication_date ?? '',
      last_verified_date: row?.last_verified_date ?? '2026-12-16',
      verification_status: row?.verification_status ?? 'pending_official_notification',
      content_status: row?.content_status ?? 'draft',
    });
    setNotifDialogOpen(true);
  };

  const openSourceModal = (row?: OfficialSourceRow) => {
    setEditingSource(row ?? null);
    sourceForm.reset({
      organization: row?.organization ?? 'National Testing Agency (NTA)',
      title: row?.title ?? '',
      url: row?.url ?? 'https://ugcnet.nta.ac.in/',
      document_type: row?.document_type ?? 'Information Bulletin',
      notes: row?.notes ?? '',
    });
    setSourceDialogOpen(true);
  };

  const q = searchTerm.trim().toLowerCase();
  const filteredCycles = (cyclesQuery.data ?? []).filter(
    (c) =>
      (statusFilter === 'all' || c.status === statusFilter) &&
      (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)),
  );
  const filteredInfo = (infoQuery.data ?? []).filter(
    (i) =>
      (statusFilter === 'all' || i.content_status === statusFilter) &&
      (i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)),
  );
  const filteredNotifs = (notifQuery.data ?? []).filter(
    (n) =>
      (statusFilter === 'all' || n.content_status === statusFilter) &&
      (n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q)),
  );
  const filteredSources = (sourcesQuery.data ?? []).filter(
    (s) => s.title.toLowerCase().includes(q) || s.organization.toLowerCase().includes(q),
  );

  const slicePage = <T,>(items: T[]) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 2 Admin CRUD · Examination Governance"
        title="Exam Cycles, Official Information, Notifications & Sources"
        description="Manage UGC NET & JRF 2027 cycles, source-attributed exam rules, and official NTA notices without fabricating unconfirmed dates."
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
            <TabsTrigger value="cycles">Exam Cycles ({cyclesQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="info">Exam Info ({infoQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="eligibility">Eligibility</TabsTrigger>
            <TabsTrigger value="patterns">Exam Patterns</TabsTrigger>
            <TabsTrigger value="notifications">
              NTA Notices ({notifQuery.data?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="platform_notifications">Student Alerts</TabsTrigger>
            <TabsTrigger value="sources">Sources ({sourcesQuery.data?.length ?? 0})</TabsTrigger>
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
                placeholder="Search records..."
                className="h-9 pl-8 text-xs"
              />
            </div>

            {activeTab !== 'sources' && (
              <select
                aria-label="Filter by status"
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
            )}

            {(activeTab === 'cycles' ||
              activeTab === 'info' ||
              activeTab === 'notifications' ||
              activeTab === 'sources') && (
              <Button
                size="sm"
                disabled={!isLiveSupabase}
                onClick={() => {
                  if (activeTab === 'cycles') openCycleModal();
                  if (activeTab === 'info') openInfoModal();
                  if (activeTab === 'notifications') openNotifModal();
                  if (activeTab === 'sources') openSourceModal();
                }}
              >
                <Plus className="h-4 w-4" />
                Add Record
              </Button>
            )}
          </div>
        </div>

        {/* 1. EXAM CYCLES */}
        <TabsContent value="cycles">
          <Card>
            <CardHeader>
              <CardTitle>Examination Cycles</CardTitle>
              <CardDescription>
                Active and upcoming UGC NET / JRF cycles with explicit date-confirmation flags.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Connect Supabase &amp; sign in as an Admin to query and manage live exam cycles.
                </p>
              ) : cyclesQuery.isLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading exam cycles...</p>
              ) : filteredCycles.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No exam cycles found.</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                          <th className="pb-2.5">Code &amp; Cycle</th>
                          <th className="pb-2.5">Year</th>
                          <th className="pb-2.5">Verification</th>
                          <th className="pb-2.5">Status</th>
                          <th className="pb-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {slicePage(filteredCycles).map((row) => (
                          <tr key={row.id}>
                            <td className="py-3">
                              <p className="font-semibold">{row.name}</p>
                              <p className="font-mono text-xs text-slate-500">{row.code}</p>
                            </td>
                            <td className="py-3 font-mono text-xs">{row.exam_year}</td>
                            <td className="py-3">
                              <VerificationBadge status={row.verification_status as VerificationStatus} />
                            </td>
                            <td className="py-3">
                              <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>
                                {row.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex gap-1">
                                <Button size="icon" variant="ghost" onClick={() => openCycleModal(row)} aria-label="Edit cycle">
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => setDeleteTarget({ kind: 'cycle', id: row.id, label: row.name })}
                                  aria-label="Delete cycle"
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filteredCycles.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. EXAM INFORMATION */}
        <TabsContent value="info">
          <Card>
            <CardHeader>
              <CardTitle>Official Examination Information</CardTitle>
              <CardDescription>
                Every entry enforces an official source URL, last verified date, and verification status.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Connect Supabase &amp; sign in as an Admin to manage official exam information.
                </p>
              ) : infoQuery.isLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading examination records...</p>
              ) : filteredInfo.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No examination records found.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {slicePage(filteredInfo).map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <VerificationBadge status={row.verification_status as VerificationStatus} />
                            <Badge variant="neutral">{row.category}</Badge>
                            <Badge variant={row.content_status === 'published' ? 'emerald' : 'amber'}>
                              {row.content_status}
                            </Badge>
                          </div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{row.title}</p>
                          <p className="text-xs text-slate-500 line-clamp-2">{row.description}</p>
                          <p className="text-[11px] text-slate-400">
                            Verified: {row.last_verified_date} · {row.source_organization}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openInfoModal(row)} aria-label="Edit info">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTarget({ kind: 'info', id: row.id, label: row.title })}
                            aria-label="Delete info"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filteredInfo.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2B. ELIGIBILITY CRITERIA */}
        <TabsContent value="eligibility">
          <AdminEligibilityPanel
            isLiveSupabase={isLiveSupabase}
            cycles={cyclesQuery.data ?? []}
            searchTerm={searchTerm}
            statusFilter={statusFilter}
            onSuccess={(msg) => {
              setErrorMsg(null);
              setSuccessMsg(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        </TabsContent>

        {/* 2C. EXAMINATION PATTERNS */}
        <TabsContent value="patterns">
          <AdminExamPatternPanel
            isLiveSupabase={isLiveSupabase}
            cycles={cyclesQuery.data ?? []}
            searchTerm={searchTerm}
            statusFilter={statusFilter}
            onSuccess={(msg) => {
              setErrorMsg(null);
              setSuccessMsg(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        </TabsContent>

        {/* 3. EXAM NOTIFICATIONS */}
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Official Examination Notifications</CardTitle>
              <CardDescription>
                Publish verified NTA public notices, admit card releases, and answer key windows.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Connect Supabase &amp; sign in as an Admin to manage official notifications.
                </p>
              ) : notifQuery.isLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading notifications...</p>
              ) : filteredNotifs.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No exam notifications yet.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {slicePage(filteredNotifs).map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <VerificationBadge status={row.verification_status as VerificationStatus} />
                            <Badge variant="blue">{row.category}</Badge>
                            <Badge variant={row.content_status === 'published' ? 'emerald' : 'neutral'}>
                              {row.content_status}
                            </Badge>
                          </div>
                          <p className="font-semibold">{row.title}</p>
                          <p className="text-xs text-slate-500">{row.summary}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openNotifModal(row)} aria-label="Edit notification">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTarget({ kind: 'notification', id: row.id, label: row.title })}
                            aria-label="Delete notification"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filteredNotifs.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3B. PLATFORM STUDENT NOTIFICATIONS */}
        <TabsContent value="platform_notifications">
          <AdminPlatformNotificationsPanel
            isLiveSupabase={isLiveSupabase}
            cycles={cyclesQuery.data ?? []}
            searchTerm={searchTerm}
            statusFilter={statusFilter}
            onSuccess={(msg) => {
              setErrorMsg(null);
              setSuccessMsg(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        </TabsContent>

        {/* 4. OFFICIAL SOURCES */}
        <TabsContent value="sources">
          <Card>
            <CardHeader>
              <CardTitle>Official Source Registry</CardTitle>
              <CardDescription>
                Authoritative NTA &amp; UGC URLs referenced across examination policies and notifications.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Connect Supabase &amp; sign in as an Admin to manage official source records.
                </p>
              ) : sourcesQuery.isLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading official sources...</p>
              ) : filteredSources.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No official sources found.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {slicePage(filteredSources).map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="indigo">{row.document_type}</Badge>
                            <span className="text-xs font-medium text-slate-500">{row.organization}</span>
                          </div>
                          <p className="font-semibold">{row.title}</p>
                          <a
                            href={row.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {row.url}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openSourceModal(row)} aria-label="Edit source">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTarget({ kind: 'source', id: row.id, label: row.title })}
                            aria-label="Delete source"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filteredSources.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* MODAL 1: CYCLE */}
      <Dialog open={cycleDialogOpen} onOpenChange={setCycleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCycle ? 'Edit Exam Cycle' : 'Create Exam Cycle'}</DialogTitle>
            <DialogDescription>Keep dates blank until officially announced by NTA.</DialogDescription>
          </DialogHeader>
          <form onSubmit={cycleForm.handleSubmit((v) => saveCycleMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Code</label>
                <Input placeholder="UGC-NET-2027-DEC" {...cycleForm.register('code')} />
                {cycleForm.formState.errors.code && (
                  <p className="mt-1 text-xs text-rose-600">{cycleForm.formState.errors.code.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Year</label>
                <Input type="number" {...cycleForm.register('exam_year')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Cycle Name</label>
              <Input placeholder="UGC NET & JRF December 2027" {...cycleForm.register('name')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Verification Status</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...cycleForm.register('verification_status')}
                >
                  <option value="pending_official_notification">Pending Official Notification</option>
                  <option value="verified_official">Verified Official</option>
                  <option value="under_review">Under Review</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Publish Status</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...cycleForm.register('status')}
                >
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCycleDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveCycleMutation.isPending}>Save Cycle</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: EXAM INFO */}
      <Dialog open={infoDialogOpen} onOpenChange={setInfoDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingInfo ? 'Edit Exam Information' : 'Add Exam Information'}</DialogTitle>
            <DialogDescription>Attach an authoritative NTA/UGC source URL and verification date.</DialogDescription>
          </DialogHeader>
          <form onSubmit={infoForm.handleSubmit((v) => saveInfoMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Cycle</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...infoForm.register('exam_cycle_id')}
                >
                  <option value="">Select cycle...</option>
                  {(cyclesQuery.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Category</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...infoForm.register('category')}
                >
                  <option value="overview">Overview</option>
                  <option value="structure">Structure</option>
                  <option value="eligibility">Eligibility</option>
                  <option value="pattern">Exam Pattern</option>
                  <option value="dates">Dates</option>
                  <option value="cutoff">Cut-offs</option>
                  <option value="application">Application</option>
                  <option value="certificate">Certificate</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...infoForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Description</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...infoForm.register('description')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Official Source URL</label>
                <Input {...infoForm.register('official_source_url')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Source Organization</label>
                <Input {...infoForm.register('source_organization')} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Last Verified</label>
                <Input type="date" {...infoForm.register('last_verified_date')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Verification</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...infoForm.register('verification_status')}
                >
                  <option value="pending_official_notification">Pending Official</option>
                  <option value="verified_official">Verified Official</option>
                  <option value="under_review">Under Review</option>
                  <option value="educational_guidance">Educational Guidance</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Content Status</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...infoForm.register('content_status')}
                >
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setInfoDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveInfoMutation.isPending}>Save Info</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: EXAM NOTIFICATION */}
      <Dialog open={notifDialogOpen} onOpenChange={setNotifDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingNotif ? 'Edit Notification' : 'Create Notification'}</DialogTitle>
            <DialogDescription>Track NTA notices with verification and expiration metadata.</DialogDescription>
          </DialogHeader>
          <form onSubmit={notifForm.handleSubmit((v) => saveNotifMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Cycle</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...notifForm.register('exam_cycle_id')}
                >
                  <option value="">Select cycle...</option>
                  {(cyclesQuery.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Category</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...notifForm.register('category')}
                >
                  <option value="official_nta">Official NTA</option>
                  <option value="exam_update">Exam Update</option>
                  <option value="application">Application</option>
                  <option value="admit_card">Admit Card</option>
                  <option value="answer_key">Answer Key</option>
                  <option value="result">Result</option>
                  <option value="eligibility">Eligibility</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...notifForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Summary</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...notifForm.register('summary')}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Last Verified</label>
                <Input type="date" {...notifForm.register('last_verified_date')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Verification</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...notifForm.register('verification_status')}
                >
                  <option value="pending_official_notification">Pending Official</option>
                  <option value="verified_official">Verified Official</option>
                  <option value="under_review">Under Review</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...notifForm.register('content_status')}
                >
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setNotifDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveNotifMutation.isPending}>Save Notification</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: OFFICIAL SOURCE */}
      <Dialog open={sourceDialogOpen} onOpenChange={setSourceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSource ? 'Edit Official Source' : 'Add Official Source'}</DialogTitle>
            <DialogDescription>Register verified NTA or UGC document portals.</DialogDescription>
          </DialogHeader>
          <form onSubmit={sourceForm.handleSubmit((v) => saveSourceMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Organization</label>
              <Input {...sourceForm.register('organization')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...sourceForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Official URL</label>
              <Input {...sourceForm.register('url')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Document Type</label>
              <Input {...sourceForm.register('document_type')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSourceDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveSourceMutation.isPending}>Save Source</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Confirm Permanent Delete"
        description={`Are you sure you want to delete "${deleteTarget?.label ?? ''}"? Dependent child records may also be affected according to schema constraints.`}
        confirmLabel="Delete Record"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
