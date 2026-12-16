import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bell, Check, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';
import { DEMO_STUDENT_NOTIFICATIONS } from '../../data/demo/studentDemoData';
import {
  listStudentNotificationsWithReadState,
  markNotificationRead,
} from '../../services/notificationService';
import type { VerificationStatus } from '../../types/domain';

export function StudentNotificationsPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');

  const query = useQuery({
    queryKey: ['student', 'notifications', user?.id],
    queryFn: () => listStudentNotificationsWithReadState(user!.id),
    enabled: isLiveSupabase,
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) => markNotificationRead(user!.id, notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'notifications', user?.id] });
    },
  });

  const liveItems = query.data ?? [];
  const visibleLive = filterMode === 'unread' ? liveItems.filter((i) => !i.isRead) : liveItems;
  const unreadCount = isLiveSupabase
    ? liveItems.filter((i) => !i.isRead).length
    : DEMO_STUDENT_NOTIFICATIONS.filter((n) => n.unread).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Updates & Official Alerts"
        title={`Notifications (${unreadCount} unread)`}
        description="Official NTA 2027 trackers, syllabus updates, and study reminders delivered from the Admin Notification system."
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
        <DemoDataNotice label="Showing Phase 1 demo notifications because you are in Demo Mode or Supabase is not configured. In live mode, read status persists per student in user_notifications." />
      )}

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={filterMode === 'all' ? 'default' : 'outline'}
          onClick={() => setFilterMode('all')}
        >
          All
        </Button>
        <Button
          size="sm"
          variant={filterMode === 'unread' ? 'default' : 'outline'}
          onClick={() => setFilterMode('unread')}
        >
          Unread ({unreadCount})
        </Button>
      </div>

      {isLiveSupabase ? (
        query.isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            Unable to load notifications:{' '}
            {query.error instanceof Error ? query.error.message : 'Unknown error'}
          </div>
        ) : visibleLive.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-500">
              {filterMode === 'unread'
                ? 'You are completely caught up — zero unread notifications.'
                : 'No notifications published yet.'}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {visibleLive.map(({ notification, isRead }) => (
              <Card
                key={notification.id}
                className={!isRead ? 'border-indigo-300 dark:border-indigo-800' : undefined}
              >
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <VerificationBadge status={notification.verification_status as VerificationStatus} />
                      <Badge variant="blue">{notification.category.replace('_', ' ')}</Badge>
                      {!isRead && <Badge variant="indigo">Unread</Badge>}
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(notification.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <CardTitle className="mt-1 flex items-center gap-2 text-base">
                    <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    {notification.title}
                  </CardTitle>
                  <CardDescription>{notification.message}</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between pt-0">
                  <span className="text-xs text-slate-400">
                    {notification.source_label ? `Source: ${notification.source_label}` : ''}
                  </span>
                  {isRead ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Read
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(notification.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Mark as Read
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {DEMO_STUDENT_NOTIFICATIONS.map((note) => (
            <Card key={note.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <VerificationBadge status={note.verificationStatus} />
                  <span className="text-xs text-slate-400">{note.timestampLabel}</span>
                </div>
                <CardTitle className="text-base">{note.title}</CardTitle>
                <CardDescription>{note.message}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
