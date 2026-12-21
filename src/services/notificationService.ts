import { isNotificationActiveForStudent } from '../lib/studentDashboard';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type { Database } from '../lib/supabase/types';

export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
export type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];
export type UserNotificationRow = Database['public']['Tables']['user_notifications']['Row'];

export type AdminNotificationRow = Pick<
  NotificationRow,
  | 'id'
  | 'exam_cycle_id'
  | 'title'
  | 'message'
  | 'category'
  | 'verification_status'
  | 'content_status'
  | 'source_label'
  | 'target_audience'
  | 'scheduled_for'
  | 'expires_at'
>;

export type StudentSafeNotificationRow = Pick<
  NotificationRow,
  | 'id'
  | 'title'
  | 'message'
  | 'category'
  | 'verification_status'
  | 'source_label'
  | 'target_audience'
  | 'content_status'
  | 'scheduled_for'
  | 'expires_at'
  | 'created_at'
>;

export type StudentSafeUserNotificationRow = Pick<
  UserNotificationRow,
  'id' | 'notification_id' | 'is_read' | 'read_at' | 'is_archived' | 'created_at'
>;

export const SAFE_NOTIFICATION_ADMIN_COLS =
  'id, exam_cycle_id, title, message, category, verification_status, content_status, source_label, target_audience, scheduled_for, expires_at';
export const SAFE_NOTIFICATION_PUBLIC_COLS =
  'id, title, message, category, verification_status, source_label, target_audience, content_status, scheduled_for, expires_at, created_at';
export const SAFE_USER_NOTIFICATION_COLS =
  'id, notification_id, is_read, read_at, is_archived, created_at';

export interface StudentNotificationItem {
  notification: StudentSafeNotificationRow;
  isRead: boolean;
  readAt: string | null;
}

export async function listAllNotificationsAdmin(): Promise<AdminNotificationRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .select(SAFE_NOTIFICATION_ADMIN_COLS)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminNotificationRow[];
}

export async function createPlatformNotification(
  payload: NotificationInsert,
): Promise<AdminNotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .insert(payload)
    .select(SAFE_NOTIFICATION_ADMIN_COLS)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updatePlatformNotification(
  id: string,
  payload: NotificationUpdate,
): Promise<AdminNotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .update(payload)
    .eq('id', id)
    .select(SAFE_NOTIFICATION_ADMIN_COLS)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deletePlatformNotification(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('notifications').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function listStudentNotificationsWithReadState(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentNotificationItem[]> {
  const client = requireSupabase();
  const nowIso = new Date().toISOString();

  const [notifications, readStates] = await Promise.all([
    fetchAllPaginatedRows<StudentSafeNotificationRow>(
      async (offset, limit, abortSignal) => {
        let query = client
          .from('notifications')
          .select(SAFE_NOTIFICATION_PUBLIC_COLS, { count: 'exact' })
          .eq('content_status', 'published')
          .eq('target_audience', 'all_students')
          .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, count, error } = await query;
        if (error) throw new Error(error.message);
        return { rows: (data ?? []) as StudentSafeNotificationRow[], count };
      },
      { signal },
    ),
    fetchAllPaginatedRows<StudentSafeUserNotificationRow>(
      async (offset, limit, abortSignal) => {
        let query = client
          .from('user_notifications')
          .select(SAFE_USER_NOTIFICATION_COLS, { count: 'exact' })
          .eq('user_id', userId)
          .eq('is_archived', false)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, count, error } = await query;
        if (error) throw new Error(error.message);
        return { rows: (data ?? []) as StudentSafeUserNotificationRow[], count };
      },
      { signal },
    ),
  ]);

  const nowMs = Date.now();
  const stateMap = new Map(readStates.map((row) => [row.notification_id, row]));

  return notifications
    .filter((notification) => isNotificationActiveForStudent(notification, nowMs))
    .map((notification) => {
      const state = stateMap.get(notification.id);
      return {
        notification,
        isRead: Boolean(state?.is_read),
        readAt: state?.read_at ?? null,
      };
    });
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('user_notifications').upsert(
    {
      user_id: userId,
      notification_id: notificationId,
      is_read: true,
      read_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,notification_id' },
  );
  if (error) throw new Error(error.message);
}

export async function markNotificationsRead(
  userId: string,
  notificationIds: string[],
  signal?: AbortSignal,
): Promise<void> {
  if (notificationIds.length === 0) return;
  const client = requireSupabase();
  const readAtIso = new Date().toISOString();

  await runChunkedInQuery(
    notificationIds,
    async (chunk) => {
      const { error } = await client.from('user_notifications').upsert(
        chunk.map((notificationId) => ({
          user_id: userId,
          notification_id: notificationId,
          is_read: true,
          read_at: readAtIso,
        })),
        { onConflict: 'user_id,notification_id' },
      );
      if (error) throw new Error(error.message);
      return chunk;
    },
    { chunkSize: 100, concurrency: 2, signal },
  );
}
