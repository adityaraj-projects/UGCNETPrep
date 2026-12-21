import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  authIdentityStore,
  isAuthSnapshotBarrierLocked,
  useAuthIdentitySnapshot,
} from '../../lib/authIdentityStore';

interface AuthQueryCacheBoundaryProps {
  children: ReactNode;
  /**
   * When true (default), children are unmounted/gated while the auth identity barrier is locked.
   * App-level wrapper sets gateChildren=false so public routes stay responsive while ProtectedRoute enforces gating.
   */
  gateChildren?: boolean;
  fallback?: ReactNode;
}

export function AuthQueryCacheBoundary({
  children,
  gateChildren = true,
  fallback = null,
}: AuthQueryCacheBoundaryProps) {
  const queryClient = useQueryClient();
  const snapshot = useAuthIdentitySnapshot();
  const lastCleanedGenRef = useRef<number>(-1);
  const barrierLocked = isAuthSnapshotBarrierLocked(snapshot);

  // Immediately abort any in-flight queries whenever generation advances.
  useEffect(() => {
    if (snapshot.authGeneration === 0) return;
    if (lastCleanedGenRef.current === snapshot.authGeneration) return;
    void queryClient.cancelQueries();
  }, [queryClient, snapshot.authGeneration]);

  // Complete cache clear once authLoading and any boot conflict reconciliation finish for this generation.
  useEffect(() => {
    if (snapshot.authLoading || snapshot.inFlightBootReconciliation !== null) {
      return;
    }
    if (snapshot.settledIdentityKey === snapshot.currentIdentityKey) {
      return;
    }

    let cancelled = false;
    const targetGen = snapshot.authGeneration;
    const targetKey = snapshot.currentIdentityKey;

    async function flushAndSettle() {
      await queryClient.cancelQueries();
      if (cancelled) return;
      const latest = authIdentityStore.getSnapshot();
      if (latest.authGeneration !== targetGen || latest.currentIdentityKey !== targetKey) {
        return;
      }
      queryClient.clear();
      queryClient.getMutationCache().clear();
      lastCleanedGenRef.current = targetGen;
      authIdentityStore.markTransitionSettled(targetGen, targetKey);
    }

    void flushAndSettle();

    return () => {
      cancelled = true;
    };
  }, [
    queryClient,
    snapshot.authGeneration,
    snapshot.authLoading,
    snapshot.currentIdentityKey,
    snapshot.inFlightBootReconciliation,
    snapshot.settledIdentityKey,
  ]);

  // P70-R6-01: Barrier unlocks ONLY after React commits the DOM for the settled generation.
  useLayoutEffect(() => {
    if (snapshot.authLoading || snapshot.inFlightBootReconciliation !== null) {
      return;
    }
    if (snapshot.settledIdentityKey !== snapshot.currentIdentityKey) {
      return;
    }
    if (snapshot.barrierCommittedForGen === snapshot.authGeneration) {
      return;
    }
    authIdentityStore.markBarrierUiCommitted(snapshot.authGeneration);
  }, [
    snapshot.authGeneration,
    snapshot.authLoading,
    snapshot.barrierCommittedForGen,
    snapshot.currentIdentityKey,
    snapshot.inFlightBootReconciliation,
    snapshot.settledIdentityKey,
  ]);

  if (gateChildren && barrierLocked) {
    return (
      <>
        {fallback ?? (
          <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#090D16]">
            <div className="space-y-2 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              <p className="text-xs font-medium text-slate-500">Synchronizing secure workspace...</p>
            </div>
          </div>
        )}
      </>
    );
  }

  return <>{children}</>;
}
