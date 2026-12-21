import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { DEMO_STUDENT_NOTIFICATIONS } from '../data/demo/studentDemoData';
import { authIdentityStore, useAuthIdentitySnapshot } from '../lib/authIdentityStore';
import { resolveAuthSessionMode } from '../lib/studentDashboard';
import { listStudentNotificationsWithReadState } from '../services/notificationService';
import type { NotificationItem } from '../types/domain';

export function useStudentNotifications() {
  const { user, authLoading, isSupabaseReady, isAuthUnavailable, isBarrierLocked } = useAuth();
  const authSnapshot = useAuthIdentitySnapshot();
  const renderEpoch = authSnapshot.mutationEpoch;
  const sessionMode = resolveAuthSessionMode({
    authLoading,
    isSupabaseConfigured: isSupabaseReady,
    isSupabaseReachable: !isAuthUnavailable,
    user,
  });

  const liveQuery = useQuery({
    queryKey: ['student', 'notifications', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(user?.id ?? '', renderEpoch, () =>
        listStudentNotificationsWithReadState(user!.id, signal),
      ),
    enabled: sessionMode === 'live' && !isBarrierLocked && Boolean(user?.id),
  });

  if (sessionMode === 'demo' && !isBarrierLocked) {
    const unreadCount = DEMO_STUDENT_NOTIFICATIONS.filter((n) => n.unread).length;
    return {
      sessionMode,
      notifications: DEMO_STUDENT_NOTIFICATIONS,
      unreadCount,
      isLoading: false,
      isError: false,
      error: null,
      refetch: liveQuery.refetch,
    };
  }

  if (sessionMode === 'live' && !isBarrierLocked) {
    const rawItems = liveQuery.data ?? [];
    const allowedCategories = new Set<NotificationItem['category']>([
      'official_nta',
      'study_reminder',
      'mock_announcement',
      'new_material',
      'revision_alert',
    ]);
    const notifications: NotificationItem[] = rawItems.map((entry) => ({
      id: entry.notification.id,
      title: entry.notification.title,
      message: entry.notification.message,
      category: allowedCategories.has(entry.notification.category as NotificationItem['category'])
        ? (entry.notification.category as NotificationItem['category'])
        : 'official_nta',
      timestampLabel: entry.notification.created_at.slice(0, 10),
      unread: !entry.isRead,
      verificationStatus: entry.notification.verification_status,
      sourceLabel: entry.notification.source_label ?? 'NETPrep Editorial',
    }));
    const unreadCount = rawItems.filter((entry) => !entry.isRead).length;

    return {
      sessionMode,
      notifications,
      unreadCount,
      isLoading: liveQuery.isLoading,
      isError: liveQuery.isError,
      error: liveQuery.error,
      refetch: liveQuery.refetch,
    };
  }

  return {
    sessionMode,
    notifications: [] as NotificationItem[],
    unreadCount: 0,
    isLoading: authLoading || isBarrierLocked,
    isError: sessionMode === 'unavailable',
    error:
      sessionMode === 'unavailable'
        ? new Error('Supabase authentication or backend configuration is unavailable.')
        : null,
    refetch: liveQuery.refetch,
  };
}
