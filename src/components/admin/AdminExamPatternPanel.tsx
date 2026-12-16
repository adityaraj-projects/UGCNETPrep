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
import { examPatternSchema, type ExamPatternFormValues } from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import {
  createExamPattern,
  deleteExamPattern,
  listExamPatterns,
  updateExamPattern,
  type ExamCycleRow,
  type ExamPatternRow,
} from '../../services/examService';
import { listExamSubjects } from '../../services/syllabusService';
import type { VerificationStatus } from '../../types/domain';
import { PaginationBar } from './AdminCrudFeedback';

const PAGE_SIZE = 8;

interface AdminExamPatternPanelProps {
  isLiveSupabase: boolean;
  cycles: ExamCycleRow[];
  searchTerm: string;
  statusFilter: string;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminExamPatternPanel({
  isLiveSupabase,
  cycles,
  searchTerm,
  statusFilter,
  onSuccess,
  onError,
}: AdminExamPatternPanelProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExamPatternRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamPatternRow | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'exam_patterns'],
    queryFn: listExamPatterns,
    enabled: isLiveSupabase,
  });

  const subjectsQuery = useQuery({
    queryKey: ['admin', 'exam_subjects'],
    queryFn: listExamSubjects,
    enabled: isLiveSupabase,
  });

  const form = useForm({
    resolver: zodResolver(examPatternSchema),
    defaultValues: {
      exam_cycle_id: '',
      subject_id: '',
      official_source_id: '',
      paper_number: 0,
      title: '',
      exam_mode: 'Computer Based Test (CBT)',
      duration_minutes: '' as unknown as number | '',
      question_count: '' as unknown as number | '',
      max_marks: '' as unknown as number | '',
      positive_mark: '' as unknown as number | '',
      negative_marking_enabled: false,
      negative_mark_value: 0,
      marking_scheme_summary: '',
      official_source_url: 'https://ugcnet.nta.ac.in/',
      source_organization: 'National Testing Agency (NTA)',
      publication_date: '',
      last_verified_date: '2026-12-16',
      verification_status: 'pending_official_notification' as const,
      content_status: 'draft' as const,
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (v: ExamPatternFormValues) => {
      const base = {
        exam_cycle_id: v.exam_cycle_id,
        subject_id: v.subject_id || null,
        official_source_id: v.official_source_id || null,
        paper_number: v.paper_number,
        title: v.title,
        exam_mode: v.exam_mode,
        duration_minutes: typeof v.duration_minutes === 'number' ? v.duration_minutes : null,
        question_count: typeof v.question_count === 'number' ? v.question_count : null,
        max_marks: typeof v.max_marks === 'number' ? v.max_marks : null,
        positive_mark: typeof v.positive_mark === 'number' ? v.positive_mark : null,
        negative_marking_enabled: v.negative_marking_enabled,
        negative_mark_value: v.negative_mark_value,
        marking_scheme_summary: v.marking_scheme_summary,
        official_source_url: v.official_source_url,
        source_organization: v.source_organization,
        publication_date: v.publication_date || null,
        last_verified_date: v.last_verified_date,
        verification_status: v.verification_status,
        content_status: v.content_status,
      };
      return editing
        ? updateExamPattern(editing.id, base)
        : createExamPattern({ ...base, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'exam_patterns'] });
      queryClient.invalidateQueries({ queryKey: ['public-exam-portal'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editing ? 'updated' : 'created',
          entityType: 'exam_patterns',
          entityId: saved.id,
          summary: saved.title,
        }).catch(() => {});
      }
      setDialogOpen(false);
      setEditing(null);
      onSuccess(`Examination pattern "${saved.title}" saved.`);
    },
    onError: (err: Error) => onError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExamPattern,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'exam_patterns'] });
      queryClient.invalidateQueries({ queryKey: ['public-exam-portal'] });
      onSuccess('Examination pattern deleted.');
    },
    onError: (err: Error) => onError(err.message),
  });

  const openModal = (row?: ExamPatternRow) => {
    setEditing(row ?? null);
    form.reset({
      exam_cycle_id: row?.exam_cycle_id ?? cycles[0]?.id ?? '',
      subject_id: row?.subject_id ?? '',
      official_source_id: row?.official_source_id ?? '',
      paper_number: row?.paper_number ?? 0,
      title: row?.title ?? '',
      exam_mode: row?.exam_mode ?? 'Computer Based Test (CBT)',
      duration_minutes: row?.duration_minutes ?? '',
      question_count: row?.question_count ?? '',
      max_marks: row?.max_marks ?? '',
      positive_mark: row?.positive_mark ?? '',
      negative_marking_enabled: row?.negative_marking_enabled ?? false,
      negative_mark_value: row?.negative_mark_value ?? 0,
      marking_scheme_summary: row?.marking_scheme_summary ?? '',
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
      (row.title.toLowerCase().includes(q) || row.marking_scheme_summary.toLowerCase().includes(q)),
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Examination Pattern Management</CardTitle>
          <CardDescription>
            Cycle- and subject-configurable durations, question counts, and marking schemes.
          </CardDescription>
        </div>
        <Button size="sm" disabled={!isLiveSupabase} onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          Add Exam Pattern
        </Button>
      </CardHeader>
      <CardContent>
        {!isLiveSupabase ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Sign in with a live Supabase Admin account to manage examination patterns.
          </p>
        ) : query.isLoading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading exam patterns...</p>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No exam patterns found.</p>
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
                      <Badge variant="indigo">
                        {row.paper_number === 0 ? 'Combined' : `Paper ${row.paper_number}`}
                      </Badge>
                      <Badge variant={row.content_status === 'published' ? 'emerald' : 'neutral'}>
                        {row.content_status}
                      </Badge>
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{row.title}</p>
                    <p className="text-xs text-slate-500">{row.marking_scheme_summary}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      Mode: {row.exam_mode} · Questions: {row.question_count ?? 'Pending'} · Max Marks:{' '}
                      {row.max_marks ?? 'Pending'} · Duration:{' '}
                      {row.duration_minutes ? `${row.duration_minutes}m` : 'Pending'}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openModal(row)} aria-label="Edit pattern">
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(row)}
                      aria-label="Delete pattern"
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
            <DialogTitle>{editing ? 'Edit Exam Pattern' : 'Add Exam Pattern'}</DialogTitle>
            <DialogDescription>
              Leave question counts or duration blank if awaiting the official 2027 NTA bulletin.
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
                <label className="mb-1 block text-xs font-medium">Paper Scope</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('paper_number')}
                >
                  <option value={0}>Combined (Paper 1 + Paper 2)</option>
                  <option value={1}>Paper 1</option>
                  <option value={2}>Paper 2</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Subject (Optional)</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('subject_id')}
                >
                  <option value="">All / General</option>
                  {(subjectsQuery.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Exam Mode</label>
                <Input {...form.register('exam_mode')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...form.register('title')} />
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium">Minutes</label>
                <Input type="number" placeholder="Pending" {...form.register('duration_minutes')} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Questions</label>
                <Input type="number" placeholder="Pending" {...form.register('question_count')} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Max Marks</label>
                <Input type="number" placeholder="Pending" {...form.register('max_marks')} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">+ Mark</label>
                <Input type="number" step="0.5" placeholder="Pending" {...form.register('positive_mark')} />
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <label className="flex items-center gap-2">
                <input type="checkbox" {...form.register('negative_marking_enabled')} />
                Negative Marking Enabled
              </label>
              <div className="flex items-center gap-1.5">
                <span>Deduction:</span>
                <Input type="number" step="0.25" className="h-8 w-20" {...form.register('negative_mark_value')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Marking Scheme Summary</label>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...form.register('marking_scheme_summary')}
              />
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
                <label className="mb-1 block text-xs font-medium">Status</label>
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
              <Button type="submit" disabled={saveMutation.isPending}>Save Pattern</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Examination Pattern"
        description={`Permanently delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </Card>
  );
}
