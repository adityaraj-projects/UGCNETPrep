import { requireSupabase } from '../lib/supabase/client';
import type { AppRoleDb, Database } from '../lib/supabase/types';

export type AdminActivityLogRow = Database['public']['Tables']['admin_activity_logs']['Row'];

export async function logAdminActivity(params: {
  actorId: string;
  actorRole: AppRoleDb;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
}) {
  const client = requireSupabase();
  const { error } = await client.from('admin_activity_logs').insert({
    actor_id: params.actorId,
    actor_role: params.actorRole,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    summary: params.summary,
  });
  if (error) {
    throw new Error(error.message);
  }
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
