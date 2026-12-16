import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { VerificationBadge } from '../common/VerificationBadge';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { useAuth } from '../../contexts/AuthContext';
import type { AppRoleDb } from '../../lib/supabase/types';
import {
  eligibilityCriteriaSchema,
  type EligibilityCriteriaFormValues,
} from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import {
  createEligibilityCriteria,
  deleteEligibilityCriteria,
  listEligibilityCriteria,
  updateEligibilityCriteria,
  type EligibilityCriteriaRow,
  type ExamCycleRow,
} from '../../services/examService';
import type { VerificationStatus } from '../../types/domain';
import { PaginationBar } from './AdminCrudFeedback';

const PAGE_SIZE = 8;

interface AdminEligibilityPanelProps {
  isLiveSupabase: boolean;
  cycles: ExamCycleRow[];
  searchTerm: string;
  statusFilter: string;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminEligibilityPanel({
  isLiveSupabase,
  cycles,
  searchTerm,
  statusFilter,
  onSuccess,
  onError,
}: AdminEligibilityPanelProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EligibilityCriteriaRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EligibilityCriteriaRow | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'eligibility_criteria'],
    queryFn: listEligibilityCriteria,
    enabled: isLiveSupabase,
  });

  const form = useForm({
    resolver: zodResolver(eligibilityCriteriaSchema),
    defaultValues: {
      exam_cycle_id: '',
      official_source_id: '',
      criterion_type: 'education' as const,
      title: '',
      description: '',
      applicable_conditions: '',
      min_marks_pct: '' as unknown as number | '',
      jrf_max_age_years: '' as unknown as number | '',
      relaxation_summary: '',
      official_source_url: 'https://ugcnet.nta.ac.in/',
      source_organization: 'National Testing Agency (NTA)',
      publication_date: '',
      last_verified_date: '2026-12-16',
      verification_status: 'pending_official_notification' as const,
      content_status: 'draft' as const,
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (v: EligibilityCriteriaFormValues) => {
      const base = {
        exam_cycle_id: v.exam_cycle_id,
        official_source_id: v.official_source_id || null,
        criterion_type: v.criterion_type,
        title: v.title,
        description: v.description,
        applicable_conditions: v.applicable_conditions || null,
        min_marks_pct: typeof v.min_marks_pct === 'number' ? v.min_marks_pct : null,
        jrf_max_age_years: typeof v.jrf_max_age_years === 'number' ? v.jrf_max_age_years : null,
        relaxation_summary: v.relaxation_summary || null,
        official_source_url: v.official_source_url || null,
        source_organization: v.source_organization,
        publication_date: v.publication_date || null,
        last_verified_date: v.last_verified_date,
        verification_status: v.verification_status,
        content_status: v.content_status,
      };
      return editing
        ? updateEligibilityCriteria(editing.id, base)
        : createEligibilityCriteria({ ...base, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'eligibility_criteria'] });
      queryClient.invalidateQueries({ queryKey: ['public-exam-portal'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editing ? 'updated' : 'created',
          entityType: 'eligibility_criteria',
          entityId: saved.id,
          summary: saved.title,
        }).catch(() => {});
      }
      setDialogOpen(false);
      setEditing(null);
      onSuccess(`Eligibility criterion "${saved.title}" saved.`);
    },
    onError: (err: Error) => onError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteEligibilityCriteria,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'eligibility_criteria'] });
      queryClient.invalidateQueries({ queryKey: ['public-exam-portal'] });
      onSuccess('Eligibility criterion deleted.');
    },
    onError: (err: Error) => onError(err.message),
  });

  const openModal = (row?: EligibilityCriteriaRow) => {
    setEditing(row ?? null);
    form.reset({
      exam_cycle_id: row?.exam_cycle_id ?? cycles[0]?.id ?? '',
      official_source_id: row?.official_source_id ?? '',
      criterion_type: (row?.criterion_type as EligibilityCriteriaFormValues['criterion_type']) ?? 'education',
      title: row?.title ?? '',
      description: row?.description ?? '',
      applicable_conditions: row?.applicable_conditions ?? '',
      min_marks_pct: row?.min_marks_pct ?? '',
      jrf_max_age_years: row?.jrf_max_age_years ?? '',
      relaxation_summary: row?.relaxation_summary ?? '',
      official_source_url: row?.official_source_url ?? 'https://ugcnet.nta.ac.in/',
      source_organization: row?.source_organization ?? 'National Testing Agency (NTA)',
      publication_date: row?.publication_date ?? '',
      last_verified_date: row?.last_verified_date ?? '2026-12-16',
      verification_status: row?.verification_status ?? 'pending_official_notification',
      content_status: row?.content_status ?? 'draft',
    });
    setDialogOpen(true);
  };

  const q = searchTerm.trim().toLowerCase();
  const filtered = (query.data ?? []).filter(
    (row) =>
      (statusFilter === 'all' || row.content_status === statusFilter) &&
      (row.title.toLowerCase().includes(q) ||
        row.description.toLowerCase().includes(q) ||
        row.criterion_type.toLowerCase().includes(q)),
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Eligibility Criteria Management</CardTitle>
          <CardDescription>
            Source-verified educational, JRF age, category relaxation, Assistant Professor &amp; PhD provisions.
          </CardDescription>
        </div>
        <Button size="sm" disabled={!isLiveSupabase} onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          Add Eligibility Rule
        </Button>
      </CardHeader>
      <CardContent>
        {!isLiveSupabase ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Sign in with a live Supabase Admin account to manage eligibility criteria.
          </p>
        ) : query.isLoading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading eligibility criteria...</p>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No eligibility rules found.</p>
        ) : (
          <>
            <div className="space-y-3">
              {paged.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <VerificationBadge status={row.verification_status as VerificationStatus} />
                      <Badge variant="blue">{row.criterion_type.replace('_', ' ')}</Badge>
                      <Badge variant={row.content_status === 'published' ? 'emerald' : 'neutral'}>
                        {row.content_status}
                      </Badge>
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{row.title}</p>
                    <p className="text-xs text-slate-500 line-clamp-2">{row.description}</p>
                    <p className="text-[11px] text-slate-400">
                      Verified: {row.last_verified_date} · {row.source_organization}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openModal(row)} aria-label="Edit eligibility">
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(row)}
                      aria-label="Delete eligibility"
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Eligibility Rule' : 'Add Eligibility Rule'}</DialogTitle>
            <DialogDescription>
              Never invent UGC NET 2027 criteria. Keep status as Pending Official Notification until verified from NTA bulletins.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Cycle</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('exam_cycle_id')}
                >
                  <option value="">Select cycle...</option>
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Eligibility Category</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('criterion_type')}
                >
                  <option value="education">Educational Qualification</option>
                  <option value="masters_degree">Master&apos;s Degree Requirement</option>
                  <option value="minimum_percentage">Minimum Percentage</option>
                  <option value="category_relaxation">Category Relaxation</option>
                  <option value="final_year_pursuing">Final Year / Pursuing</option>
                  <option value="jrf_age">JRF Age Limit</option>
                  <option value="age_relaxation">Age Relaxation</option>
                  <option value="reservation">Reservation Provision</option>
                  <option value="assistant_professor">Assistant Professor</option>
                  <option value="phd_admission">PhD Admission Provision</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...form.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Description</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...form.register('description')}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Applicable Conditions</label>
              <Input placeholder="Optional official conditions or exceptions" {...form.register('applicable_conditions')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Min Marks % (if published)</label>
                <Input type="number" step="0.5" placeholder="Optional" {...form.register('min_marks_pct')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">JRF Max Age (if published)</label>
                <Input type="number" placeholder="Optional" {...form.register('jrf_max_age_years')} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Official Source URL</label>
                <Input {...form.register('official_source_url')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Source Organization</label>
                <Input {...form.register('source_organization')} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Last Verified</label>
                <Input type="date" {...form.register('last_verified_date')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Verification</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('verification_status')}
                >
                  <option value="pending_official_notification">Pending Official</option>
                  <option value="verified_official">Verified Official</option>
                  <option value="under_review">Under Review</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Content Status</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('content_status')}
                >
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>Save Eligibility</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Eligibility Criterion"
        description={`Permanently delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </Card>
  );
}
