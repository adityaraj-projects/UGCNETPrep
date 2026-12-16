import { requireSupabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';

export type VideoLearningProgressRow =
  Database['public']['Tables']['video_learning_progress']['Row'];

export async function listVideoLearningProgress(
  userId: string,
): Promise<VideoLearningProgressRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('video_learning_progress')
    .select('*')
    .eq('user_id', userId)
    .order('last_watched_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function recordVideoOpened(params: {
  userId: string;
  videoId: string;
  existing?: VideoLearningProgressRow;
}): Promise<VideoLearningProgressRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('video_learning_progress')
    .upsert(
      {
        user_id: params.userId,
        video_id: params.videoId,
        opened_count: (params.existing?.opened_count ?? 0) + 1,
        last_watched_at: new Date().toISOString(),
        is_completed: params.existing?.is_completed ?? false,
        completed_at: params.existing?.completed_at ?? null,
      },
      { onConflict: 'user_id,video_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function toggleVideoCompleted(params: {
  userId: string;
  videoId: string;
  isCompleted: boolean;
  existing?: VideoLearningProgressRow;
}): Promise<VideoLearningProgressRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('video_learning_progress')
    .upsert(
      {
        user_id: params.userId,
        video_id: params.videoId,
        opened_count: Math.max(1, params.existing?.opened_count ?? 1),
        last_watched_at: new Date().toISOString(),
        is_completed: params.isCompleted,
        completed_at: params.isCompleted ? new Date().toISOString() : null,
      },
      { onConflict: 'user_id,video_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}
