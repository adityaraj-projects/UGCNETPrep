import { requireSupabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';
import { parseYouTubeUrl } from '../lib/youtube';

export type YouTubeResourceRow = Database['public']['Tables']['youtube_resources']['Row'];
export type YouTubeResourceInsert = Database['public']['Tables']['youtube_resources']['Insert'];
export type YouTubeResourceUpdate = Database['public']['Tables']['youtube_resources']['Update'];

export async function listYouTubeResources(options?: {
  onlyPublished?: boolean;
}): Promise<YouTubeResourceRow[]> {
  const client = requireSupabase();
  let query = client
    .from('youtube_resources')
    .select('*')
    .order('lecture_sequence', { ascending: true })
    .order('created_at', { ascending: false });
  if (options?.onlyPublished) {
    query = query.eq('status', 'published');
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createYouTubeResource(
  payload: Omit<YouTubeResourceInsert, 'youtube_video_id' | 'thumbnail_url'>,
): Promise<YouTubeResourceRow> {
  const parsed = parseYouTubeUrl(payload.youtube_url);
  if (!parsed.isValid || !parsed.videoId) {
    throw new Error('Invalid YouTube URL. Provide a valid youtube.com or youtu.be video link.');
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('youtube_resources')
    .insert({
      ...payload,
      youtube_video_id: parsed.videoId,
      playlist_id: payload.playlist_id || parsed.playlistId,
      thumbnail_url: parsed.thumbnailUrl,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateYouTubeResource(
  id: string,
  payload: YouTubeResourceUpdate,
): Promise<YouTubeResourceRow> {
  const nextPayload: YouTubeResourceUpdate = { ...payload };
  if (payload.youtube_url) {
    const parsed = parseYouTubeUrl(payload.youtube_url);
    if (!parsed.isValid || !parsed.videoId) {
      throw new Error('Invalid YouTube URL.');
    }
    nextPayload.youtube_video_id = parsed.videoId;
    nextPayload.thumbnail_url = parsed.thumbnailUrl;
    if (!nextPayload.playlist_id && parsed.playlistId) {
      nextPayload.playlist_id = parsed.playlistId;
    }
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('youtube_resources')
    .update(nextPayload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteYouTubeResource(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('youtube_resources').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
