import { requireSupabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';

export type MaterialReadingProgressRow =
  Database['public']['Tables']['material_reading_progress']['Row'];
export type MaterialBookmarkRow = Database['public']['Tables']['material_bookmarks']['Row'];

export async function listMaterialReadingProgress(
  userId: string,
): Promise<MaterialReadingProgressRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('material_reading_progress')
    .select('*')
    .eq('user_id', userId)
    .order('last_accessed_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertMaterialReadingProgress(params: {
  userId: string;
  materialId: string;
  lastOpenedPage: number;
  totalPages: number | null;
  isCompleted?: boolean;
}): Promise<MaterialReadingProgressRow> {
  const client = requireSupabase();
  const safePage = Math.max(1, params.lastOpenedPage);
  const computedPct =
    params.isCompleted
      ? 100
      : params.totalPages && params.totalPages > 0
        ? Math.min(100, Math.round((safePage / params.totalPages) * 100))
        : 25;

  const { data, error } = await client
    .from('material_reading_progress')
    .upsert(
      {
        user_id: params.userId,
        material_id: params.materialId,
        last_opened_page: safePage,
        total_pages: params.totalPages,
        progress_pct: computedPct,
        is_completed: Boolean(params.isCompleted || computedPct >= 100),
        last_accessed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,material_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listMaterialBookmarks(userId: string): Promise<MaterialBookmarkRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('material_bookmarks')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function toggleMaterialBookmark(params: {
  userId: string;
  materialId: string;
  currentlyBookmarked: boolean;
}): Promise<void> {
  const client = requireSupabase();
  if (params.currentlyBookmarked) {
    const { error } = await client
      .from('material_bookmarks')
      .delete()
      .eq('user_id', params.userId)
      .eq('material_id', params.materialId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await client.from('material_bookmarks').insert({
      user_id: params.userId,
      material_id: params.materialId,
    });
    if (error) throw new Error(error.message);
  }
}
