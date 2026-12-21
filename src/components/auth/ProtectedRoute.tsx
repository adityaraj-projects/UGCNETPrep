import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  isAuthSnapshotBarrierLocked,
  useAuthIdentitySnapshot,
} from '../../lib/authIdentityStore';
import type { UserRole } from '../../types/domain';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, authLoading, user } = useAuth();
  const authSnapshot = useAuthIdentitySnapshot();
  const barrierLocked = isAuthSnapshotBarrierLocked(authSnapshot);
  const location = useLocation();

  if (authLoading || barrierLocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#090D16]">
        <div className="space-y-2 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <p className="text-xs font-medium text-slate-500">Restoring secure session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/student" replace />;
  }

  return <>{children}</>;
}
