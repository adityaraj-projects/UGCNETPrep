import { requireSupabase } from '../lib/supabase/client';
import type { UserProfile, UserRole } from '../types/domain';

const ROLE_PRIORITY: UserRole[] = [
  'super_admin',
  'admin',
  'manager',
  'content_editor',
  'student',
];

export function resolvePrimaryRole(roles: UserRole[]): UserRole {
  for (const candidate of ROLE_PRIORITY) {
    if (roles.includes(candidate)) {
      return candidate;
    }
  }
  return 'student';
}

export async function fetchAuthenticatedUserProfile(userId: string): Promise<UserProfile> {
  const client = requireSupabase();

  const [profileRes, rolesRes] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).single(),
    client.from('user_roles').select('role').eq('user_id', userId),
  ]);

  if (profileRes.error) {
    throw new Error(profileRes.error.message);
  }
  if (rolesRes.error) {
    throw new Error(rolesRes.error.message);
  }

  const assignedRoles = (rolesRes.data ?? []).map((r) => r.role as UserRole);
  const primaryRole = resolvePrimaryRole(assignedRoles);

  return {
    id: profileRes.data.id,
    fullName: profileRes.data.full_name,
    email: profileRes.data.email,
    role: primaryRole,
    roles: assignedRoles.length > 0 ? assignedRoles : ['student'],
    targetCycle: profileRes.data.target_cycle,
    paper2SubjectId: profileRes.data.paper2_subject_id,
    paper2Subject: profileRes.data.paper2_subject_name,
    isDemo: false,
  };
}

export async function updateOwnProfile(
  userId: string,
  updates: {
    full_name?: string;
    target_cycle?: string;
    paper2_subject_id?: string | null;
    paper2_subject_name?: string;
  },
) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}
