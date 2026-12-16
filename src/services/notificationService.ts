import { requireSupabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';

export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
export type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];
export type UserNotificationRow = Database['public']['Tables']['user_notifications']['Row'];

export interface StudentNotificationItem {
  notification: NotificationRow;
  isRead: boolean;
  readAt: string | null;
}

export async function listAllNotificationsAdmin(): Promise<NotificationRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createPlatformNotification(
  payload: NotificationInsert,
): Promise<NotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client.from('notifications').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updatePlatformNotification(
  id: string,
  payload: NotificationUpdate,
): Promise<NotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .update(payload)
    .eq('id', id)
    .select('*')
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
): Promise<StudentNotificationItem[]> {
  const client = requireSupabase();
  const [notifRes, stateRes] = await Promise.all([
    client.from('notifications').select('*').order('created_at', { ascending: false }),
    client
      .from('user_notifications')
      .select('*')
      .eq('user_id', userId)
      .eq('is_archived', false),
  ]);

  if (notifRes.error) throw new Error(notifRes.error.message);
  if (stateRes.error) throw new Error(stateRes.error.message);

  const stateMap = new Map((stateRes.data ?? []).map((row) => [row.notification_id, row]));

  return (notifRes.data ?? []).map((notification) => {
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
