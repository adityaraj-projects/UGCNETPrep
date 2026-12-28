import { requireSupabase } from '../lib/supabase/client';
import type { AppRoleDb, Database, Json } from '../lib/supabase/types';

export type AdminActivityLogRow = Database['public']['Tables']['admin_activity_logs']['Row'];

const ACTION_VOCAB_MAP: Record<string, { action: string; summary: string; actionCode: string }> = {
  created: { action: 'create_record', summary: 'CONTENT_CREATED', actionCode: 'CREATE_RECORD' },
  create: { action: 'create_record', summary: 'CONTENT_CREATED', actionCode: 'CREATE_RECORD' },
  create_record: { action: 'create_record', summary: 'CONTENT_CREATED', actionCode: 'CREATE_RECORD' },
  create_question_bundle: { action: 'create_question_bundle', summary: 'CONTENT_CREATED', actionCode: 'CREATE_RECORD' },
  updated: { action: 'update_record', summary: 'CONTENT_UPDATED', actionCode: 'UPDATE_RECORD' },
  update: { action: 'update_record', summary: 'CONTENT_UPDATED', actionCode: 'UPDATE_RECORD' },
  update_record: { action: 'update_record', summary: 'CONTENT_UPDATED', actionCode: 'UPDATE_RECORD' },
  update_question_bundle: { action: 'update_question_bundle', summary: 'CONTENT_UPDATED', actionCode: 'UPDATE_RECORD' },
  deleted: { action: 'archive_record', summary: 'CONTENT_ARCHIVED', actionCode: 'ARCHIVE_RECORD' },
  archived: { action: 'archive_record', summary: 'CONTENT_ARCHIVED', actionCode: 'ARCHIVE_RECORD' },
  archive_record: { action: 'archive_record', summary: 'CONTENT_ARCHIVED', actionCode: 'ARCHIVE_RECORD' },
  archive_question: { action: 'archive_question', summary: 'CONTENT_ARCHIVED', actionCode: 'ARCHIVE_RECORD' },
  published: { action: 'publish_record', summary: 'CONTENT_STATUS_CHANGED', actionCode: 'PUBLISH_RECORD' },
  publish_record: { action: 'publish_record', summary: 'CONTENT_STATUS_CHANGED', actionCode: 'PUBLISH_RECORD' },
  publish_notification: { action: 'publish_notification', summary: 'NOTIFICATION_PUBLISHED', actionCode: 'PUBLISH_RECORD' },
  set_question_status: { action: 'set_question_status', summary: 'CONTENT_STATUS_CHANGED', actionCode: 'SET_QUESTION_STATUS' },
  clone_mock: { action: 'clone_mock', summary: 'CONTENT_CREATED', actionCode: 'CLONE_MOCK' },
  suspend_user: { action: 'suspend_user', summary: 'PROFILE_SUSPENDED', actionCode: 'SUSPEND_USER' },
  reactivate_user: { action: 'reactivate_user', summary: 'PROFILE_REACTIVATION_REQUESTED', actionCode: 'REACTIVATE_USER' },
  assign_role: { action: 'assign_role', summary: 'ROLE_ASSIGNED', actionCode: 'ASSIGN_ROLE' },
};

const ENTITY_VOCAB_MAP: Record<string, string> = {
  exam_cycles: 'exam_cycle',
  exam_cycle: 'exam_cycle',
  exam_information: 'exam_information',
  exam_notifications: 'exam_notifications',
  eligibility_criteria: 'eligibility_criteria',
  official_sources: 'official_sources',
  exam_subjects: 'exam_subjects',
  exam_subject: 'exam_subjects',
  papers: 'papers',
  paper: 'papers',
  syllabus_units: 'syllabus_units',
  syllabus_unit: 'syllabus_units',
  syllabus_topics: 'syllabus_topics',
  syllabus_topic: 'syllabus_topics',
  syllabus_subtopics: 'syllabus_subtopics',
  syllabus_subtopic: 'syllabus_subtopics',
  exam_patterns: 'exam_patterns',
  study_materials: 'study_materials',
  youtube_resources: 'youtube_resources',
  material_categories: 'material_categories',
  question_banks: 'question_banks',
  questions: 'questions',
  previous_year_questions: 'previous_year_questions',
  question_import_jobs: 'question_import_jobs',
  mock_tests: 'mock_tests',
  notifications: 'notifications',
  profile: 'profile',
  profiles: 'profile',
  user_role: 'user_role',
  user_roles: 'user_role',
};

export async function logAdminActivity(params: {
  actorId: string;
  actorRole: AppRoleDb;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  const client = requireSupabase();
  const mapped = ACTION_VOCAB_MAP[params.action.toLowerCase()] ?? {
    action: 'update_record',
    summary: 'CONTENT_UPDATED',
    actionCode: 'UPDATE_RECORD',
  };
  const safeEntity = ENTITY_VOCAB_MAP[params.entityType.toLowerCase()] ?? params.entityType;
  const { error } = await client.from('admin_activity_logs').insert({
    actor_id: params.actorId,
    actor_role: params.actorRole,
    action: mapped.action,
    entity_type: safeEntity,
    entity_id: params.entityId ?? null,
    summary: mapped.summary,
    metadata: {
      ...(params.metadata ?? {}),
      action_code: mapped.actionCode,
    } as Json,
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function adminSuspendAccountRpc(targetUserId: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_suspend_account', {
    p_target_user_id: targetUserId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function adminRequestAccountReactivationRpc(targetUserId: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_request_account_reactivation', {
    p_target_user_id: targetUserId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function listAdminActivityLogs(limit = 20): Promise<AdminActivityLogRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('admin_activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listAdminOverviewCounts() {
  const client = requireSupabase();
  const [cycles, info, sources, subjects, papers, units, topics] = await Promise.all([
    client.from('exam_cycles').select('id', { count: 'exact', head: true }),
    client.from('exam_information').select('id', { count: 'exact', head: true }),
    client.from('official_sources').select('id', { count: 'exact', head: true }),
    client.from('exam_subjects').select('id', { count: 'exact', head: true }),
    client.from('papers').select('id', { count: 'exact', head: true }),
    client.from('syllabus_units').select('id', { count: 'exact', head: true }),
    client.from('syllabus_topics').select('id', { count: 'exact', head: true }),
  ]);

  return {
    cycles: cycles.count ?? 0,
    examInformation: info.count ?? 0,
    officialSources: sources.count ?? 0,
    subjects: subjects.count ?? 0,
    papers: papers.count ?? 0,
    units: units.count ?? 0,
    topics: topics.count ?? 0,
  };
}

export async function listPhase4AdminContentStats() {
  const client = requireSupabase();
  const [materialsRes, videosRes, pyqsRes, papersRes] = await Promise.all([
    client.from('study_materials').select('id, status, paper_id, title, updated_at').order('updated_at', { ascending: false }),
    client.from('youtube_resources').select('id, status, paper_id, title, updated_at').order('updated_at', { ascending: false }),
    client.from('questions').select('id, status, verification_status, paper_id, stem, updated_at').order('updated_at', { ascending: false }),
    client.from('papers').select('id, title, paper_number'),
  ]);

  if (materialsRes.error) throw new Error(materialsRes.error.message);
  if (videosRes.error) throw new Error(videosRes.error.message);
  if (pyqsRes.error) throw new Error(pyqsRes.error.message);
  if (papersRes.error) throw new Error(papersRes.error.message);

  const materials = materialsRes.data ?? [];
  const videos = videosRes.data ?? [];
  const pyqs = pyqsRes.data ?? [];
  const papers = papersRes.data ?? [];

  const byPaper = papers.map((p) => ({
    paperId: p.id,
    paperTitle: p.title,
    paperNumber: p.paper_number,
    materials: materials.filter((m) => m.paper_id === p.id).length,
    videos: videos.filter((v) => v.paper_id === p.id).length,
    pyqs: pyqs.filter((q) => q.paper_id === p.id).length,
  }));

  const recentContent = [
    ...materials.slice(0, 3).map((m) => ({ id: m.id, kind: 'Material', title: m.title, status: m.status, updatedAt: m.updated_at })),
    ...videos.slice(0, 3).map((v) => ({ id: v.id, kind: 'Video', title: v.title, status: v.status, updatedAt: v.updated_at })),
    ...pyqs.slice(0, 3).map((q) => ({ id: q.id, kind: 'PYQ', title: q.stem.slice(0, 60), status: q.status, updatedAt: q.updated_at })),
  ]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6);

  return {
    totalMaterials: materials.length,
    publishedMaterials: materials.filter((m) => m.status === 'published').length,
    pendingMaterials: materials.filter((m) => m.status !== 'published').length,
    totalVideos: videos.length,
    publishedVideos: videos.filter((v) => v.status === 'published').length,
    totalPyqs: pyqs.length,
    pyqsAwaitingVerification: pyqs.filter((q) => q.verification_status !== 'verified_official').length,
    byPaper,
    recentContent,
  };
}

export async function listUsersWithRoles() {
  const client = requireSupabase();
  const [profilesRes, rolesRes] = await Promise.all([
    client.from('profiles').select('*').order('created_at', { ascending: false }),
    client.from('user_roles').select('*'),
  ]);
  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (rolesRes.error) throw new Error(rolesRes.error.message);

  const rolesByUser = new Map<string, AppRoleDb[]>();
  for (const row of rolesRes.data ?? []) {
    const current = rolesByUser.get(row.user_id) ?? [];
    current.push(row.role);
    rolesByUser.set(row.user_id, current);
  }

  return (profilesRes.data ?? []).map((profile) => ({
    ...profile,
    roles: rolesByUser.get(profile.id) ?? ['student'],
  }));
}

export async function assignUserRoleRpc(targetUserId: string, newRole: AppRoleDb) {
  const client = requireSupabase();
  const { error } = await client.rpc('assign_user_role', {
    target_user_id: targetUserId,
    new_role: newRole,
  });
  if (error) throw new Error(error.message);
}
