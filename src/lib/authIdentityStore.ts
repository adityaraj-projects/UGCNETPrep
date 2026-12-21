import { useSyncExternalStore } from 'react';

export type AuthIdentitySnapshot = {
  authGeneration: number;
  mutationEpoch: number;
  currentIdentityKey: string;
  settledIdentityKey: string | null;
  barrierCommittedForGen: number;
  authLoading: boolean;
  currentLiveUserId: string | null;
  pendingAuthUserId: string | null;
  bootTokenRefreshedUserId: string | null;
  inFlightBootReconciliation: { userId: string; reconEpoch: number } | null;
};

export class AuthTimeoutError extends Error {
  readonly operationLabel: string;

  constructor(operationLabel: string, timeoutMs: number) {
    super(`Authentication operation "${operationLabel}" timed out after ${timeoutMs}ms.`);
    this.name = 'AuthTimeoutError';
    this.operationLabel = operationLabel;
  }
}

export class AuthAbortError extends Error {
  readonly operationLabel: string;

  constructor(operationLabel: string) {
    super(`Authentication operation "${operationLabel}" was aborted.`);
    this.name = 'AuthAbortError';
    this.operationLabel = operationLabel;
  }
}

export async function withBoundedAuthTimeout<T>(
  operationLabel: string,
  operation: () => Promise<T>,
  timeoutMs = 8000,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw new AuthAbortError(operationLabel);
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const settleResolve = (value: T) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    const settleReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    const onAbort = signal
      ? () => {
          settleReject(new AuthAbortError(operationLabel));
        }
      : undefined;

    if (signal && onAbort) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const timeoutId = setTimeout(() => {
      settleReject(new AuthTimeoutError(operationLabel, timeoutMs));
    }, timeoutMs);

    try {
      const promise = operation();
      Promise.resolve(promise).then(settleResolve, settleReject);
    } catch (syncError) {
      settleReject(syncError);
    }
  });
}

export function liveIdentityKey(userId: string): string {
  return `live:${userId}`;
}

export function isAuthSnapshotBarrierLocked(snapshot: AuthIdentitySnapshot): boolean {
  if (snapshot.authLoading) return true;
  if (snapshot.inFlightBootReconciliation !== null) return true;
  if (snapshot.settledIdentityKey !== snapshot.currentIdentityKey) return true;
  if (snapshot.barrierCommittedForGen !== snapshot.authGeneration) return true;
  return false;
}

export interface AuthIdentityCoordinator {
  getSnapshot: () => AuthIdentitySnapshot;
  subscribe: (listener: () => void) => () => void;
  initialize: (params: { isSupabaseConfigured: boolean; hasDemoSession: boolean }) => void;
  beginAuthTransitionEpoch: (nextIdentityKey: string, nextLiveUserId: string | null) => {
    authGeneration: number;
    mutationEpoch: number;
  };
  commitUnauthenticatedRestore: (params: { hasDemoSession: boolean }) => void;
  recordBootTokenRefreshed: (userId: string) => 'same_user' | 'recorded_boot' | 'switched_user';
  beginBootConflictReconciliation: (userId: string) => {
    authGeneration: number;
    mutationEpoch: number;
    reconEpoch: number;
    userId: string;
  };
  commitAuthenticatedUser: (userId: string, capturedEpoch: number) => boolean;
  failClosedBootOperation: (capturedEpoch?: number) => boolean;
  markTransitionSettled: (generation: number, settledKey: string) => boolean;
  markBarrierUiCommitted: (generation: number) => boolean;
  isAuthBarrierLocked: () => boolean;
  getMutationEpoch: () => number;
  registerBootAbortController: (controller: AbortController) => void;
  abortInFlightBootOperations: () => void;
  assertAuthBarrierUnlocked: (expectedUserId: string, capturedEpoch: number) => void;
  runBarrierGuardedQuery: <T>(
    expectedUserId: string,
    capturedEpoch: number,
    fn: () => Promise<T>,
  ) => Promise<T>;
  canDispatchProtectedMutation: (
    expectedUserId: string | null | undefined,
    capturedEpoch: number,
  ) => boolean;
  resetForTests: () => void;
}

const INITIAL_SNAPSHOT: AuthIdentitySnapshot = {
  authGeneration: 0,
  mutationEpoch: 0,
  currentIdentityKey: 'unknown',
  settledIdentityKey: null,
  barrierCommittedForGen: 0,
  authLoading: true,
  currentLiveUserId: null,
  pendingAuthUserId: null,
  bootTokenRefreshedUserId: null,
  inFlightBootReconciliation: null,
};

export function createAuthIdentityCoordinator(): AuthIdentityCoordinator {
  let state: AuthIdentitySnapshot = { ...INITIAL_SNAPSHOT };
  let activeBootAbortController: AbortController | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const setState = (patch: Partial<AuthIdentitySnapshot>) => {
    state = { ...state, ...patch };
    emit();
  };

  const abortActiveBoot = () => {
    if (activeBootAbortController && !activeBootAbortController.signal.aborted) {
      activeBootAbortController.abort();
    }
    activeBootAbortController = null;
  };

  return {
    getSnapshot: () => state,

    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    initialize: ({ isSupabaseConfigured, hasDemoSession }) => {
      if (!isSupabaseConfigured) {
        const key = hasDemoSession ? 'demo' : 'unknown';
        state = {
          ...INITIAL_SNAPSHOT,
          currentIdentityKey: key,
          settledIdentityKey: key,
          barrierCommittedForGen: 0,
          authLoading: false,
        };
        emit();
        return;
      }

      if (hasDemoSession) {
        state = {
          ...INITIAL_SNAPSHOT,
          currentIdentityKey: 'demo',
          settledIdentityKey: 'demo',
          barrierCommittedForGen: 0,
          authLoading: true,
        };
        emit();
        return;
      }

      state = { ...INITIAL_SNAPSHOT, authLoading: true };
      emit();
    },

    beginAuthTransitionEpoch: (nextIdentityKey, nextLiveUserId) => {
      abortActiveBoot();
      const nextGen = state.authGeneration + 1;
      const nextEpoch = state.mutationEpoch + 1;
      const shouldLoad = nextLiveUserId !== null && state.currentLiveUserId !== nextLiveUserId;
      state = {
        ...state,
        authGeneration: nextGen,
        mutationEpoch: nextEpoch,
        currentIdentityKey: nextIdentityKey,
        settledIdentityKey: null,
        authLoading: nextLiveUserId !== null ? shouldLoad : false,
        currentLiveUserId: nextLiveUserId === state.currentLiveUserId ? state.currentLiveUserId : null,
        pendingAuthUserId: nextLiveUserId,
        bootTokenRefreshedUserId: null,
        inFlightBootReconciliation: null,
      };
      emit();
      return { authGeneration: nextGen, mutationEpoch: nextEpoch };
    },

    commitUnauthenticatedRestore: ({ hasDemoSession }) => {
      if (state.inFlightBootReconciliation !== null) {
        return;
      }
      if (state.pendingAuthUserId !== null || state.currentLiveUserId !== null) {
        return;
      }

      const targetKey = hasDemoSession ? 'demo' : 'unknown';
      const unchanged =
        !state.authLoading &&
        state.currentIdentityKey === targetKey &&
        state.settledIdentityKey === targetKey &&
        state.barrierCommittedForGen === state.authGeneration;

      if (unchanged) {
        return;
      }

      setState({
        currentIdentityKey: targetKey,
        settledIdentityKey: targetKey,
        barrierCommittedForGen: state.authGeneration,
        authLoading: false,
        currentLiveUserId: null,
        pendingAuthUserId: null,
      });
    },

    recordBootTokenRefreshed: (userId: string) => {
      const targetKey = liveIdentityKey(userId);

      // 1. Same settled live user or same already-pending user: lightweight no-op without bumping generation/epoch.
      if (
        (state.pendingAuthUserId === userId && state.currentIdentityKey === targetKey) ||
        (state.currentLiveUserId === userId &&
          state.currentIdentityKey === targetKey &&
          state.pendingAuthUserId === null)
      ) {
        return 'same_user';
      }

      // 2. Different settled, pending, or boot-reconciling user (or outside initial boot wait):
      //    abort in-flight boot operations and establish a new authoritative identity generation/epoch.
      const hasDifferentLiveUser =
        state.currentLiveUserId !== null && state.currentLiveUserId !== userId;
      const hasDifferentPendingUser =
        state.pendingAuthUserId !== null && state.pendingAuthUserId !== userId;
      const hasDifferentReconUser =
        state.inFlightBootReconciliation !== null &&
        state.inFlightBootReconciliation.userId !== userId;
      const hasConflictingPriorBootUser =
        state.bootTokenRefreshedUserId !== null && state.bootTokenRefreshedUserId !== userId;
      const isInitialBootWait =
        state.authLoading &&
        state.currentLiveUserId === null &&
        state.pendingAuthUserId === null &&
        state.inFlightBootReconciliation === null &&
        state.currentIdentityKey !== 'unavailable';

      if (
        hasDifferentLiveUser ||
        hasDifferentPendingUser ||
        hasDifferentReconUser ||
        hasConflictingPriorBootUser ||
        !isInitialBootWait
      ) {
        abortActiveBoot();
        const nextGen = state.authGeneration + 1;
        const nextEpoch = state.mutationEpoch + 1;
        state = {
          ...state,
          authGeneration: nextGen,
          mutationEpoch: nextEpoch,
          currentIdentityKey: targetKey,
          settledIdentityKey: null,
          authLoading: true,
          currentLiveUserId: null,
          pendingAuthUserId: userId,
          bootTokenRefreshedUserId: userId,
          inFlightBootReconciliation: null,
        };
        emit();
        return 'switched_user';
      }

      // 3. Initial boot window before restoreSession sets a pending/settled user: record observed boot user.
      if (state.bootTokenRefreshedUserId !== userId) {
        setState({
          bootTokenRefreshedUserId: userId,
        });
      }
      return 'recorded_boot';
    },

    beginBootConflictReconciliation: (userId: string) => {
      const nextGen = state.authGeneration + 1;
      const nextEpoch = state.mutationEpoch + 1;
      state = {
        ...state,
        authGeneration: nextGen,
        mutationEpoch: nextEpoch,
        currentIdentityKey: liveIdentityKey(userId),
        settledIdentityKey: null,
        authLoading: true,
        currentLiveUserId: null,
        pendingAuthUserId: userId,
        bootTokenRefreshedUserId: userId,
        inFlightBootReconciliation: { userId, reconEpoch: nextEpoch },
      };
      emit();
      return {
        authGeneration: nextGen,
        mutationEpoch: nextEpoch,
        reconEpoch: nextEpoch,
        userId,
      };
    },

    commitAuthenticatedUser: (userId: string, capturedEpoch: number) => {
      if (!userId || capturedEpoch !== state.mutationEpoch) {
        return false;
      }

      if (state.inFlightBootReconciliation !== null) {
        if (
          state.inFlightBootReconciliation.userId !== userId ||
          state.inFlightBootReconciliation.reconEpoch !== capturedEpoch
        ) {
          return false;
        }
      }

      const targetKey = liveIdentityKey(userId);
      if (state.currentIdentityKey !== targetKey) {
        return false;
      }

      // Enforce expected user identity: pending user during transition, or currentLiveUserId for same-user USER_UPDATED.
      if (state.pendingAuthUserId !== null) {
        if (state.pendingAuthUserId !== userId) {
          return false;
        }
      } else if (state.currentLiveUserId !== userId) {
        return false;
      }

      state = {
        ...state,
        currentIdentityKey: targetKey,
        settledIdentityKey:
          state.settledIdentityKey === targetKey ? targetKey : state.settledIdentityKey,
        authLoading: false,
        currentLiveUserId: userId,
        pendingAuthUserId: null,
        bootTokenRefreshedUserId:
          state.bootTokenRefreshedUserId === userId ? userId : null,
        inFlightBootReconciliation: null,
      };
      emit();
      return true;
    },

    failClosedBootOperation: (capturedEpoch?: number) => {
      if (capturedEpoch !== undefined && capturedEpoch !== state.mutationEpoch) {
        return false;
      }

      const nextGen = state.authGeneration + 1;
      const nextEpoch = state.mutationEpoch + 1;
      state = {
        ...state,
        authGeneration: nextGen,
        mutationEpoch: nextEpoch,
        currentIdentityKey: 'unavailable',
        settledIdentityKey: null,
        authLoading: false,
        currentLiveUserId: null,
        pendingAuthUserId: null,
        bootTokenRefreshedUserId: null,
        inFlightBootReconciliation: null,
      };
      emit();
      return true;
    },

    markTransitionSettled: (generation: number, settledKey: string) => {
      if (generation !== state.authGeneration || settledKey !== state.currentIdentityKey) {
        return false;
      }
      if (state.settledIdentityKey === settledKey) {
        return true;
      }
      setState({ settledIdentityKey: settledKey });
      return true;
    },

    markBarrierUiCommitted: (generation: number) => {
      if (generation !== state.authGeneration) {
        return false;
      }
      if (state.barrierCommittedForGen === generation) {
        return true;
      }
      setState({ barrierCommittedForGen: generation });
      return true;
    },

    isAuthBarrierLocked: () => isAuthSnapshotBarrierLocked(state),

    getMutationEpoch: () => state.mutationEpoch,

    registerBootAbortController: (controller: AbortController) => {
      abortActiveBoot();
      activeBootAbortController = controller;
    },

    abortInFlightBootOperations: () => {
      abortActiveBoot();
    },

    assertAuthBarrierUnlocked: (expectedUserId: string, capturedEpoch: number) => {
      if (isAuthSnapshotBarrierLocked(state)) {
        throw new AuthAbortError('Auth transition barrier locked.');
      }
      if (state.mutationEpoch !== capturedEpoch) {
        throw new AuthAbortError('Auth mutation epoch changed.');
      }
      if (!expectedUserId) {
        throw new AuthAbortError('Missing expected authenticated user identity.');
      }
      if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
        throw new AuthAbortError('Protected query blocked in unknown/unavailable identity state.');
      }
      if (state.currentIdentityKey !== 'demo' && state.currentLiveUserId !== expectedUserId) {
        throw new AuthAbortError('Authenticated user identity no longer matches caller.');
      }
    },

    runBarrierGuardedQuery: async <T>(
      expectedUserId: string,
      capturedEpoch: number,
      fn: () => Promise<T>,
    ): Promise<T> => {
      const checkGuard = () => {
        if (isAuthSnapshotBarrierLocked(state)) {
          throw new AuthAbortError('Auth transition barrier locked.');
        }
        if (state.mutationEpoch !== capturedEpoch) {
          throw new AuthAbortError('Auth mutation epoch changed.');
        }
        if (!expectedUserId) {
          throw new AuthAbortError('Missing expected authenticated user identity.');
        }
        if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
          throw new AuthAbortError('Protected query blocked in unknown/unavailable identity state.');
        }
        if (state.currentIdentityKey !== 'demo' && state.currentLiveUserId !== expectedUserId) {
          throw new AuthAbortError('Authenticated user identity no longer matches caller.');
        }
      };

      checkGuard();
      const result = await fn();
      checkGuard();
      return result;
    },

    canDispatchProtectedMutation: (
      expectedUserId: string | null | undefined,
      capturedEpoch: number,
    ) => {
      if (isAuthSnapshotBarrierLocked(state)) return false;
      if (state.mutationEpoch !== capturedEpoch) return false;
      if (!expectedUserId) return false;
      if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
        return false;
      }
      if (state.currentIdentityKey === 'demo') {
        return true;
      }
      return state.currentLiveUserId === expectedUserId;
    },

    resetForTests: () => {
      abortActiveBoot();
      state = { ...INITIAL_SNAPSHOT };
      emit();
    },
  };
}

export const authIdentityStore = createAuthIdentityCoordinator();

export function useAuthIdentitySnapshot(): AuthIdentitySnapshot {
  return useSyncExternalStore(
    authIdentityStore.subscribe,
    authIdentityStore.getSnapshot,
    authIdentityStore.getSnapshot,
  );
}
