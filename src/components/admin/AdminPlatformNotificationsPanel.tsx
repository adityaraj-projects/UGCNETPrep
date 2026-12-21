import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Edit2, Plus, Trash2 } from 'lucide-react';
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
  platformNotificationSchema,
  type PlatformNotificationFormValues,
} from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import type { ExamCycleRow } from '../../services/examService';
import {
  createPlatformNotification,
  deletePlatformNotification,
  listAllNotificationsAdmin,
  updatePlatformNotification,
  type AdminNotificationRow,
} from '../../services/notificationService';
import type { VerificationStatus } from '../../types/domain';
import { PaginationBar } from './AdminCrudFeedback';

const PAGE_SIZE = 8;

interface AdminPlatformNotificationsPanelProps {
  isLiveSupabase: boolean;
  cycles: ExamCycleRow[];
  searchTerm: string;
  statusFilter: string;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminPlatformNotificationsPanel({
  isLiveSupabase,
  cycles,
  searchTerm,
  statusFilter,
  onSuccess,
  onError,
}: AdminPlatformNotificationsPanelProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminNotificationRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminNotificationRow | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'platform_notifications'],
    queryFn: listAllNotificationsAdmin,
    enabled: isLiveSupabase,
  });

  const form = useForm({
    resolver: zodResolver(platformNotificationSchema),
    defaultValues: {
      exam_cycle_id: '',
      title: '',
      message: '',
      category: 'official_nta' as const,
      verification_status: 'educational_guidance' as const,
      content_status: 'published' as const,
      source_label: '',
      target_audience: 'all_students' as const,
      scheduled_for: '',
      expires_at: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (v: PlatformNotificationFormValues) => {
      const base = {
        exam_cycle_id: v.exam_cycle_id || null,
        title: v.title,
        message: v.message,
        category: v.category,
        verification_status: v.verification_status,
        content_status: v.content_status,
        source_label: v.source_label || null,
        target_audience: v.target_audience,
        scheduled_for: v.scheduled_for ? new Date(v.scheduled_for).toISOString() : null,
        expires_at: v.expires_at ? new Date(v.expires_at).toISOString() : null,
      };
      return editing
        ? updatePlatformNotification(editing.id, base)
        : createPlatformNotification({ ...base, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'platform_notifications'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'notifications'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editing ? 'updated' : 'created',
          entityType: 'notifications',
          entityId: saved.id,
          summary: saved.title,
        }).catch(() => {});
      }
      setDialogOpen(false);
      setEditing(null);
      onSuccess(`Student notification "${saved.title}" saved.`);
    },
    onError: (err: Error) => onError(err.message),
  });

  const archiveMutation = useMutation({
    mutationFn: (row: AdminNotificationRow) =>
      updatePlatformNotification(row.id, {
        content_status: row.content_status === 'archived' ? 'published' : 'archived',
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'platform_notifications'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'notifications'] });
      onSuccess(`Notification "${saved.title}" marked ${saved.content_status}.`);
    },
    onError: (err: Error) => onError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deletePlatformNotification,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'platform_notifications'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'notifications'] });
      onSuccess('Notification deleted.');
    },
    onError: (err: Error) => onError(err.message),
  });

  const openModal = (row?: AdminNotificationRow) => {
    setEditing(row ?? null);
    form.reset({
      exam_cycle_id: row?.exam_cycle_id ?? '',
      title: row?.title ?? '',
      message: row?.message ?? '',
      category: (row?.category as PlatformNotificationFormValues['category']) ?? 'official_nta',
      verification_status: row?.verification_status ?? 'educational_guidance',
      content_status: row?.content_status ?? 'published',
      source_label: row?.source_label ?? '',
      target_audience:
        row?.target_audience === 'admins' ? 'admins' : 'all_students',
      scheduled_for: row?.scheduled_for ? row.scheduled_for.slice(0, 16) : '',
      expires_at: row?.expires_at ? row.expires_at.slice(0, 16) : '',
    });
    setDialogOpen(true);
  };

  const q = searchTerm.trim().toLowerCase();
  const filtered = (query.data ?? []).filter(
    (row) =>
      (statusFilter === 'all' || row.content_status === statusFilter) &&
      (row.title.toLowerCase().includes(q) || row.message.toLowerCase().includes(q)),
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Student &amp; Platform Notifications</CardTitle>
          <CardDescription>
            Create, schedule, publish, and archive notifications delivered directly to Student Panels.
          </CardDescription>
        </div>
        <Button size="sm" disabled={!isLiveSupabase} onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          Broadcast Notification
        </Button>
      </CardHeader>
      <CardContent>
        {!isLiveSupabase ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Sign in with a live Supabase Admin account to publish student notifications.
          </p>
        ) : query.isLoading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading notifications...</p>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No platform notifications yet.</p>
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
                      <Badge variant="blue">{row.category.replace('_', ' ')}</Badge>
                      <Badge variant={row.content_status === 'published' ? 'emerald' : 'neutral'}>
                        {row.content_status}
                      </Badge>
                    </div>
                    <p className="font-semibold">{row.title}</p>
                    <p className="text-xs text-slate-500">{row.message}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => archiveMutation.mutate(row)}
                      title={row.content_status === 'archived' ? 'Republish' : 'Archive'}
                      aria-label="Toggle archive notification"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => openModal(row)} aria-label="Edit student notification">
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(row)}
                      aria-label="Delete student notification"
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
            <DialogTitle>{editing ? 'Edit Notification' : 'Publish Notification'}</DialogTitle>
            <DialogDescription>
              Never mark automated study reminders as Verified Official NTA alerts.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Category</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('category')}
                >
                  <option value="official_nta">Official NTA</option>
                  <option value="exam_update">Exam Update</option>
                  <option value="study_reminder">Study Reminder</option>
                  <option value="mock_announcement">Mock Announcement</option>
                  <option value="new_material">New Material</option>
                  <option value="revision_alert">Revision Alert</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Target Cycle (Optional)</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('exam_cycle_id')}
                >
                  <option value="">All Cycles</option>
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...form.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Message</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...form.register('message')}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Verification</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('verification_status')}
                >
                  <option value="educational_guidance">Educational Guidance</option>
                  <option value="pending_official_notification">Pending Official</option>
                  <option value="verified_official">Verified Official</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('content_status')}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Audience</label>
                <select
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  {...form.register('target_audience')}
                >
                  <option value="all_students">All Students</option>
                  <option value="admins">Admins</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Schedule For (Optional)</label>
                <Input type="datetime-local" {...form.register('scheduled_for')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Expires At (Optional)</label>
                <Input type="datetime-local" {...form.register('expires_at')} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>Save Notification</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Notification"
        description={`Delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </Card>
  );
}
