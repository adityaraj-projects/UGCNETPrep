import { requireSupabase } from '../lib/supabase/client';
import type { Database, Json } from '../lib/supabase/types';
import { validateMaterialFile } from '../lib/validation';

function generateIdempotencyUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Track pending DB-deleted materials awaiting storage cleanup so retries reuse the original idempotency key
const PENDING_DELETE_STORAGE_PREFIX = 'netprep:pending_material_delete:';
const pendingDeleteIdempotencyKeys = new Map<string, string>();

function getOrCreatePendingDeleteKey(materialId: string): string {
  const existingMem = pendingDeleteIdempotencyKeys.get(materialId);
  if (existingMem) return existingMem;

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const stored = window.sessionStorage.getItem(`${PENDING_DELETE_STORAGE_PREFIX}${materialId}`);
      if (stored) {
        pendingDeleteIdempotencyKeys.set(materialId, stored);
        return stored;
      }
    } catch {
      // Ignore storage quota/access errors
    }
  }

  const fresh = generateIdempotencyUuid();
  pendingDeleteIdempotencyKeys.set(materialId, fresh);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(`${PENDING_DELETE_STORAGE_PREFIX}${materialId}`, fresh);
    } catch {
      // Ignore storage quota/access errors
    }
  }
  return fresh;
}

function clearPendingDeleteKey(materialId: string): void {
  pendingDeleteIdempotencyKeys.delete(materialId);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(`${PENDING_DELETE_STORAGE_PREFIX}${materialId}`);
    } catch {
      // Ignore storage quota/access errors
    }
  }
}

export type MaterialCategoryRow = Database['public']['Tables']['material_categories']['Row'];
export type MaterialCategoryInsert = Database['public']['Tables']['material_categories']['Insert'];
export type StudyMaterialRow = Database['public']['Tables']['study_materials']['Row'];
export type StudyMaterialInsert = Database['public']['Tables']['study_materials']['Insert'];
export type StudyMaterialUpdate = Database['public']['Tables']['study_materials']['Update'];

export const STUDY_MATERIALS_BUCKET = 'study-materials';

export async function listMaterialCategories(): Promise<MaterialCategoryRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('material_categories')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createMaterialCategory(
  payload: MaterialCategoryInsert,
): Promise<MaterialCategoryRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('material_categories')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listStudyMaterials(options?: {
  onlyPublished?: boolean;
}): Promise<StudyMaterialRow[]> {
  const client = requireSupabase();
  let query = client
    .from('study_materials')
    .select('*')
    .order('updated_at', { ascending: false });
  if (options?.onlyPublished) {
    query = query.eq('status', 'published');
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createStudyMaterial(payload: StudyMaterialInsert): Promise<StudyMaterialRow> {
  const client = requireSupabase();
  // created_by is omitted client-side; admin_save_study_material sets auth.uid() server-side
  const { created_by: _ignoredActor, ...rpcPayload } = payload;
  const { data, error } = await client.rpc('admin_save_study_material', {
    p_material_id: null,
    p_payload: rpcPayload as unknown as Json,
    p_idempotency_key: generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStudyMaterial(
  id: string,
  payload: StudyMaterialUpdate,
): Promise<StudyMaterialRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_save_study_material', {
    p_material_id: id,
    p_payload: payload as unknown as Json,
    p_idempotency_key: generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteStudyMaterial(material: StudyMaterialRow): Promise<void> {
  const client = requireSupabase();
  // Reuse the same idempotency key across retries until storage cleanup finishes (B3-F01)
  const idempotencyKey = getOrCreatePendingDeleteKey(material.id);

  // Delete DB row FIRST via hardened RPC so Storage cleanup failure never orphans a broken DB row
  const { data, error } = await client.rpc('admin_delete_study_material', {
    p_material_id: material.id,
    p_idempotency_key: idempotencyKey,
  });
  if (error) throw new Error(error.message);

  const rpcObj = data && typeof data === 'object' && !Array.isArray(data)
    ? (data as { storage_path?: string | null; cleanup_queue_id?: string | null })
    : null;
  const hasStoragePathProp = Boolean(rpcObj && Object.prototype.hasOwnProperty.call(rpcObj, 'storage_path'));
  const deletedStoragePath = hasStoragePathProp ? rpcObj!.storage_path : material.storage_path;
  const cleanupQueueId = rpcObj?.cleanup_queue_id ?? null;

  if (typeof deletedStoragePath === 'string' && deletedStoragePath.trim().length > 0) {
    const { error: storageErr } = await client.storage
      .from(STUDY_MATERIALS_BUCKET)
      .remove([deletedStoragePath]);
    if (storageErr) {
      throw new Error(`Material DB record deleted, but storage cleanup failed: ${storageErr.message}`);
    }
    if (cleanupQueueId) {
      const { error: completeErr } = await client.rpc('admin_complete_material_storage_cleanup', {
        p_cleanup_queue_id: cleanupQueueId,
      });
      if (completeErr) {
        console.warn(
          'Material deleted and storage object removed, but cleanup queue status update failed:',
          completeErr.message,
        );
      }
    }
  }

  clearPendingDeleteKey(material.id);
}

export async function uploadMaterialFileToStorage(
  file: File,
  paperId: string,
): Promise<{ storagePath: string; fileSizeBytes: number; fileType: string }> {
  const validation = validateMaterialFile(file);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid material file');
  }

  const client = requireSupabase();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniqueId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}`;
  const storagePath = `papers/${paperId}/${uniqueId}-${sanitizedName}`;

  const { error } = await client.storage
    .from(STUDY_MATERIALS_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'application/pdf',
    });

  if (error) throw new Error(error.message);

  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'pdf';
  return {
    storagePath,
    fileSizeBytes: file.size,
    fileType: ext,
  };
}

export async function createSignedMaterialUrl(
  materialId: string,
  expiresInSeconds = 300,
): Promise<string> {
  const client = requireSupabase();
  const clampedTtl = Math.min(300, Math.max(30, Math.round(expiresInSeconds)));
  const { data, error } = await client.functions.invoke<{
    signedUrl?: string;
    error?: string;
  }>('issue-material-signed-url', {
    body: {
      materialId,
      expiresIn: clampedTtl,
    },
  });
  if (error) throw new Error(error.message);
  if (!data?.signedUrl) {
    throw new Error(data?.error ?? 'Signed URL generation returned empty link.');
  }
  return data.signedUrl;
}
