import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CrudAlertBanner,
  PersistenceModeBanner,
} from '../../components/admin/AdminCrudFeedback';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';
import type { AppRoleDb } from '../../lib/supabase/types';
import { assignUserRoleRpc, listUsersWithRoles } from '../../services/adminService';

export function AdminUsersPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const isSuperAdmin = user?.role === 'super_admin';
  const queryClient = useQueryClient();

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin', 'users_with_roles'],
    queryFn: listUsersWithRoles,
    enabled: isLiveSupabase,
  });

  const assignMutation = useMutation({
    mutationFn: ({ targetUserId, role }: { targetUserId: string; role: AppRoleDb }) =>
      assignUserRoleRpc(targetUserId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users_with_roles'] });
      setErrorMsg(null);
      setSuccessMsg('Role assignment persisted via assign_user_role() RPC.');
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="RBAC Governance"
        title="Users & Role Assignments"
        description="Role assignments are enforced server-side via PostgreSQL RLS and the super_admin-only assign_user_role() RPC."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Link>
          </Button>
        }
      />

      <PersistenceModeBanner isLiveSupabase={isLiveSupabase} />
      <CrudAlertBanner
        successMessage={successMsg}
        errorMessage={errorMsg}
        onDismiss={() => {
          setSuccessMsg(null);
          setErrorMsg(null);
        }}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Registered Profiles
          </CardTitle>
          <CardDescription>
            New signups receive strictly the <code>student</code> role. Only a Super Admin can grant
            elevated roles.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isLiveSupabase ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Sign in with a live Supabase Admin / Super Admin account to manage user roles.
            </p>
          ) : usersQuery.isLoading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading users...</p>
          ) : (usersQuery.data ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No registered profiles found.</p>
          ) : (
            <div className="space-y-3">
              {(usersQuery.data ?? []).map((profile) => (
                <div
                  key={profile.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {profile.full_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {profile.email} · {profile.paper2_subject_name}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {profile.roles.map((role) => (
                        <Badge key={role} variant={role === 'super_admin' ? 'indigo' : 'neutral'}>
                          {role}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Assign role for ${profile.email}`}
                        defaultValue={profile.roles[0] ?? 'student'}
                        onChange={(e) =>
                          assignMutation.mutate({
                            targetUserId: profile.id,
                            role: e.target.value as AppRoleDb,
                          })
                        }
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="student">student</option>
                        <option value="content_editor">content_editor (future)</option>
                        <option value="manager">manager (future)</option>
                        <option value="admin">admin</option>
                        <option value="super_admin">super_admin</option>
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
