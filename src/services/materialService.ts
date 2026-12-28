import { requireSupabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';
import { validateMaterialFile } from '../lib/validation';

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
  const { data, error } = await client
    .from('study_materials')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStudyMaterial(
  id: string,
  payload: StudyMaterialUpdate,
): Promise<StudyMaterialRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('study_materials')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteStudyMaterial(material: StudyMaterialRow): Promise<void> {
  const client = requireSupabase();
  if (material.storage_path) {
    const { error: storageErr } = await client.storage
      .from(STUDY_MATERIALS_BUCKET)
      .remove([material.storage_path]);
    if (storageErr) {
      throw new Error(`Storage cleanup failed: ${storageErr.message}`);
    }
  }
  const { error } = await client.from('study_materials').delete().eq('id', material.id);
  if (error) throw new Error(error.message);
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
