import { requireSupabase } from '../lib/supabase/client';
import type { Database, TopicMasteryStatusDb } from '../lib/supabase/types';

export type StudentTopicProgressRow = Database['public']['Tables']['student_topic_progress']['Row'];
export type StudentSubtopicProgressRow =
  Database['public']['Tables']['student_subtopic_progress']['Row'];

export async function listStudentTopicProgress(
  userId: string,
): Promise<StudentTopicProgressRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('student_topic_progress')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertStudentTopicProgress(params: {
  userId: string;
  topicId: string;
  status: TopicMasteryStatusDb;
  personalNotes?: string;
  confidenceLevel?: number;
  isWeakFlagged?: boolean;
  existing?: StudentTopicProgressRow;
}): Promise<StudentTopicProgressRow> {
  const client = requireSupabase();
  const nowIso = new Date().toISOString();
  const isCompleted = params.status === 'completed' || params.status === 'mastered';
  const completionPct =
    params.status === 'completed' || params.status === 'mastered'
      ? 100
      : params.status === 'in_progress' || params.status === 'needs_revision'
        ? 50
        : 0;

  const { data, error } = await client
    .from('student_topic_progress')
    .upsert(
      {
        user_id: params.userId,
        topic_id: params.topicId,
        status: params.status,
        completion_pct: completionPct,
        personal_notes: params.personalNotes ?? params.existing?.personal_notes ?? null,
        confidence_level: params.confidenceLevel ?? params.existing?.confidence_level ?? 3,
        is_weak_flagged: params.isWeakFlagged ?? params.existing?.is_weak_flagged ?? false,
        completed_at: isCompleted
          ? (params.existing?.completed_at ?? nowIso)
          : null,
        last_revised_at:
          params.status === 'needs_revision' || params.existing?.status === 'needs_revision'
            ? nowIso
            : (params.existing?.last_revised_at ?? null),
        last_studied_at: nowIso,
      },
      { onConflict: 'user_id,topic_id' },
    )
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function listStudentSubtopicProgress(
  userId: string,
): Promise<StudentSubtopicProgressRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('student_subtopic_progress')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertStudentSubtopicProgress(params: {
  userId: string;
  subtopicId: string;
  status: TopicMasteryStatusDb;
  personalNotes?: string;
  confidenceLevel?: number;
  isWeakFlagged?: boolean;
  existing?: StudentSubtopicProgressRow;
}): Promise<StudentSubtopicProgressRow> {
  const client = requireSupabase();
  const nowIso = new Date().toISOString();
  const isCompleted = params.status === 'completed' || params.status === 'mastered';

  const { data, error } = await client
    .from('student_subtopic_progress')
    .upsert(
      {
        user_id: params.userId,
        subtopic_id: params.subtopicId,
        status: params.status,
        personal_notes: params.personalNotes ?? params.existing?.personal_notes ?? null,
        confidence_level: params.confidenceLevel ?? params.existing?.confidence_level ?? 3,
        is_weak_flagged: params.isWeakFlagged ?? params.existing?.is_weak_flagged ?? false,
        completed_at: isCompleted
          ? (params.existing?.completed_at ?? nowIso)
          : null,
        last_revised_at:
          params.status === 'needs_revision' || params.existing?.status === 'needs_revision'
            ? nowIso
            : (params.existing?.last_revised_at ?? null),
      },
      { onConflict: 'user_id,subtopic_id' },
    )
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data;
}
