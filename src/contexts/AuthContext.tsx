import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  authIdentityStore,
  liveIdentityKey,
  useAuthIdentitySnapshot,
  withBoundedAuthTimeout,
} from '../lib/authIdentityStore';
import { isSupabaseConfigured } from '../lib/supabase/client';
import {
  getCurrentSession,
  signInWithEmail,
  signOutSession,
  signUpStudent,
  subscribeToAuthChanges,
} from '../services/authService';
import { fetchAuthenticatedUserProfile, updateOwnProfile } from '../services/profileService';
import type { ActiveWorkspace, UserProfile, UserRole } from '../types/domain';

const AUTH_OPERATION_TIMEOUT_MS = 8000;

interface AuthContextValue {
  user: UserProfile | null;
  activeWorkspace: ActiveWorkspace;
  isAuthenticated: boolean;
  authLoading: boolean;
  isSupabaseReady: boolean;
  isAuthUnavailable: boolean;
  isBarrierLocked: boolean;
  canAccessAdmin: boolean;
  signInDemo: (role: 'student' | 'super_admin') => void;
  signInWithCredentials: (email: string, password: string) => Promise<UserProfile>;
  registerAccount: (payload: {
    fullName: string;
    email: string;
    password: string;
    targetCycle: string;
    paper2Subject: string;
  }) => Promise<{ profile: UserProfile | null; requiresEmailVerification: boolean }>;
  updatePaper2Subject: (subject: string, subjectId?: string | null) => Promise<void>;
  setActiveWorkspace: (workspace: ActiveWorkspace) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEMO_SESSION_STORAGE_KEY = 'netprep-phase1-session';

const DEMO_USERS: Record<'student' | 'super_admin', UserProfile> = {
  student: {
    id: 'demo-student-001',
    fullName: 'Aarav Sharma (Demo Aspirant)',
    email: 'aspirant.demo@netprep.local',
    role: 'student',
    roles: ['student'],
    targetCycle: 'UGC NET / JRF 2027',
    paper2Subject: 'Computer Science & Applications (Configurable)',
    isDemo: true,
  },
  super_admin: {
    id: 'demo-owner-001',
    fullName: 'Platform Owner (Super Admin)',
    email: 'owner.demo@netprep.local',
    role: 'super_admin',
    roles: ['super_admin', 'student'],
    targetCycle: 'UGC NET / JRF 2027',
    paper2Subject: 'Computer Science & Applications (Configurable)',
    isDemo: true,
  },
};

function isAdminRole(role: UserRole | undefined): boolean {
  return role === 'super_admin' || role === 'admin';
}

function readDemoSession(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed.isDemo ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const initial = readDemoSession();
    authIdentityStore.initialize({
      isSupabaseConfigured,
      hasDemoSession: Boolean(initial),
    });
    return initial;
  });
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [isAuthUnavailable, setIsAuthUnavailable] = useState<boolean>(false);
  const [activeWorkspace, setActiveWorkspaceState] = useState<ActiveWorkspace>(() => {
    const initial = readDemoSession();
    return initial && isAdminRole(initial.role) ? 'admin' : 'student';
  });
  const authIdentitySnapshot = useAuthIdentitySnapshot();

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let active = true;
    const controller = new AbortController();

    async function reconcileAndCommitBootUser(userId: string, reconEpoch: number) {
      const reconController = new AbortController();
      authIdentityStore.registerBootAbortController(reconController);
      const combinedSignal = reconController.signal;
      const onUnmountAbort = () => reconController.abort();
      controller.signal.addEventListener('abort', onUnmountAbort, { once: true });

      try {
        const verifiedSession = await withBoundedAuthTimeout(
          'getCurrentSession',
          () => getCurrentSession(),
          AUTH_OPERATION_TIMEOUT_MS,
          combinedSignal,
        );
        if (!active || combinedSignal.aborted) return;
        if (authIdentityStore.getSnapshot().mutationEpoch !== reconEpoch) return;

        if (!verifiedSession?.user || verifiedSession.user.id !== userId) {
          if (authIdentityStore.failClosedBootOperation(reconEpoch)) {
            setUser((current) => (current?.isDemo ? current : null));
            setIsAuthUnavailable(true);
            setAuthLoading(false);
          }
          return;
        }

        const profile = await withBoundedAuthTimeout(
          'fetchAuthenticatedUserProfile',
          () => fetchAuthenticatedUserProfile(userId),
          AUTH_OPERATION_TIMEOUT_MS,
          combinedSignal,
        );
        if (!active || combinedSignal.aborted) return;
        if (authIdentityStore.getSnapshot().mutationEpoch !== reconEpoch) return;

        if (authIdentityStore.commitAuthenticatedUser(userId, reconEpoch)) {
          window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
          setUser(profile);
          setIsAuthUnavailable(false);
          setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
          setAuthLoading(false);
        }
      } catch {
        if (!active || combinedSignal.aborted) return;
        if (authIdentityStore.failClosedBootOperation(reconEpoch)) {
          setUser((current) => (current?.isDemo ? current : null));
          setIsAuthUnavailable(true);
          setAuthLoading(false);
        }
      } finally {
        controller.signal.removeEventListener('abort', onUnmountAbort);
      }
    }

    async function restoreSession() {
      const restoreController = new AbortController();
      authIdentityStore.registerBootAbortController(restoreController);
      const onUnmountAbort = () => restoreController.abort();
      controller.signal.addEventListener('abort', onUnmountAbort, { once: true });
      const combinedSignal = restoreController.signal;
      let activeAbortSignal: AbortSignal = combinedSignal;
      let activeEpoch = authIdentityStore.getSnapshot().mutationEpoch;
      try {
        const session = await withBoundedAuthTimeout(
          'getCurrentSession',
          () => getCurrentSession(),
          AUTH_OPERATION_TIMEOUT_MS,
          combinedSignal,
        );
        if (!active || combinedSignal.aborted) return;

        const snap = authIdentityStore.getSnapshot();
        if (snap.mutationEpoch !== activeEpoch) {
          // Superseded by a newer auth transition while getCurrentSession was in flight.
          return;
        }

        // P70-R8-01: Boot-time TOKEN_REFRESHED arrived before restoreSession resolved.
        if (snap.bootTokenRefreshedUserId !== null) {
          if (!session?.user || session.user.id !== snap.bootTokenRefreshedUserId) {
            const recon = authIdentityStore.beginBootConflictReconciliation(
              snap.bootTokenRefreshedUserId,
            );
            activeEpoch = recon.reconEpoch;
            await reconcileAndCommitBootUser(recon.userId, recon.reconEpoch);
            return;
          }
        }

        if (!session?.user) {
          const initialDemo = readDemoSession();
          authIdentityStore.commitUnauthenticatedRestore({
            hasDemoSession: Boolean(initialDemo),
          });
          setIsAuthUnavailable(false);
          setAuthLoading(false);
          return;
        }

        const uid = session.user.id;
        const { mutationEpoch } = authIdentityStore.beginAuthTransitionEpoch(
          liveIdentityKey(uid),
          uid,
        );
        activeEpoch = mutationEpoch;
        const profileAbort = new AbortController();
        authIdentityStore.registerBootAbortController(profileAbort);
        activeAbortSignal = profileAbort.signal;
        const onProfileUnmountAbort = () => profileAbort.abort();
        controller.signal.addEventListener('abort', onProfileUnmountAbort, { once: true });
        try {
          const profile = await withBoundedAuthTimeout(
            'fetchAuthenticatedUserProfile',
            () => fetchAuthenticatedUserProfile(uid),
            AUTH_OPERATION_TIMEOUT_MS,
            profileAbort.signal,
          );
          if (!active || profileAbort.signal.aborted) return;
          if (authIdentityStore.getSnapshot().mutationEpoch !== activeEpoch) return;

          if (authIdentityStore.commitAuthenticatedUser(uid, activeEpoch)) {
            window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
            setUser(profile);
            setIsAuthUnavailable(false);
            setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
            setAuthLoading(false);
          }
        } finally {
          controller.signal.removeEventListener('abort', onProfileUnmountAbort);
        }
      } catch {
        if (!active || activeAbortSignal.aborted) return;
        const snap = authIdentityStore.getSnapshot();
        if (snap.mutationEpoch === activeEpoch && snap.inFlightBootReconciliation === null) {
          if (authIdentityStore.failClosedBootOperation(activeEpoch)) {
            setUser((current) => (current?.isDemo ? current : null));
            setIsAuthUnavailable(true);
            setAuthLoading(false);
          }
        }
      } finally {
        controller.signal.removeEventListener('abort', onUnmountAbort);
      }
    }

    void restoreSession();

    const unsubscribe = subscribeToAuthChanges((event, session) => {
      if (!active) return;

      if (event === 'SIGNED_OUT' || !session?.user) {
        const snap = authIdentityStore.getSnapshot();
        if (event === 'INITIAL_SESSION' && !session?.user) {
          const initialDemo = readDemoSession();
          authIdentityStore.commitUnauthenticatedRestore({
            hasDemoSession: Boolean(initialDemo),
          });
          setAuthLoading(false);
          return;
        }

        if (snap.currentLiveUserId !== null || snap.pendingAuthUserId !== null || snap.currentIdentityKey !== 'demo') {
          authIdentityStore.beginAuthTransitionEpoch('unknown', null);
          setUser((current) => (current?.isDemo ? current : null));
          setActiveWorkspaceState('student');
          setIsAuthUnavailable(false);
          setAuthLoading(false);
        }
        return;
      }

      let tokenRefreshEpoch: number | null = null;
      if (event === 'TOKEN_REFRESHED') {
        const outcome = authIdentityStore.recordBootTokenRefreshed(session.user.id);
        if (outcome === 'same_user' || outcome === 'recorded_boot') {
          return;
        }
        tokenRefreshEpoch = authIdentityStore.getSnapshot().mutationEpoch;
      }

      const snap = authIdentityStore.getSnapshot();
      const targetUserId = session.user.id;
      const sameSettledLive =
        tokenRefreshEpoch === null &&
        snap.currentLiveUserId === targetUserId &&
        snap.pendingAuthUserId === null &&
        snap.currentIdentityKey === liveIdentityKey(targetUserId) &&
        event === 'SIGNED_IN';

      if (sameSettledLive) {
        return;
      }

      const epochToCapture =
        tokenRefreshEpoch ??
        (event === 'USER_UPDATED' && snap.currentLiveUserId === targetUserId
          ? snap.mutationEpoch
          : authIdentityStore.beginAuthTransitionEpoch(
              liveIdentityKey(targetUserId),
              targetUserId,
            ).mutationEpoch);

      void withBoundedAuthTimeout(
        'fetchAuthenticatedUserProfile',
        () => fetchAuthenticatedUserProfile(targetUserId),
        AUTH_OPERATION_TIMEOUT_MS,
        controller.signal,
      )
        .then((profile) => {
          if (!active || controller.signal.aborted) return;
          if (authIdentityStore.getSnapshot().mutationEpoch !== epochToCapture) return;
          if (authIdentityStore.commitAuthenticatedUser(targetUserId, epochToCapture)) {
            window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
            setUser(profile);
            setIsAuthUnavailable(false);
            setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
            setAuthLoading(false);
          }
        })
        .catch(() => {
          if (!active || controller.signal.aborted) return;
          if (authIdentityStore.failClosedBootOperation(epochToCapture)) {
            setUser((current) => (current?.isDemo ? current : null));
            setIsAuthUnavailable(true);
            setAuthLoading(false);
          }
        });
    });

    return () => {
      active = false;
      controller.abort();
      unsubscribe();
    };
  }, []);

  const persistDemoUser = (nextUser: UserProfile | null) => {
    setUser(nextUser);
    if (typeof window !== 'undefined') {
      if (nextUser?.isDemo) {
        window.localStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(nextUser));
      } else {
        window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
      }
    }
  };

  const signInDemo = (role: 'student' | 'super_admin') => {
    const profile = DEMO_USERS[role];
    authIdentityStore.beginAuthTransitionEpoch('demo', null);
    setIsAuthUnavailable(false);
    setAuthLoading(false);
    persistDemoUser(profile);
    setActiveWorkspaceState(role === 'super_admin' ? 'admin' : 'student');
  };

  const signInWithCredentials = async (email: string, password: string): Promise<UserProfile> => {
    if (isSupabaseConfigured) {
      const { user: authUser } = await signInWithEmail(email, password);
      if (!authUser) {
        throw new Error('Authentication succeeded without a user record.');
      }
      const { mutationEpoch } = authIdentityStore.beginAuthTransitionEpoch(
        liveIdentityKey(authUser.id),
        authUser.id,
      );
      try {
        const profile = await withBoundedAuthTimeout(
          'fetchAuthenticatedUserProfile',
          () => fetchAuthenticatedUserProfile(authUser.id),
          AUTH_OPERATION_TIMEOUT_MS,
        );
        if (authIdentityStore.getSnapshot().mutationEpoch !== mutationEpoch) {
          throw new Error('Authentication state changed while loading your profile.');
        }
        if (!authIdentityStore.commitAuthenticatedUser(authUser.id, mutationEpoch)) {
          throw new Error('Authenticated user changed before their profile could be committed.');
        }
        persistDemoUser(null);
        setUser(profile);
        setIsAuthUnavailable(false);
        setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
        setAuthLoading(false);
        return profile;
      } catch (err) {
        if (authIdentityStore.failClosedBootOperation(mutationEpoch)) {
          setAuthLoading(false);
        }
        throw err;
      }
    }

    // Fallback demo-mode sign-in when Supabase env vars are not configured
    const normalized = email.trim().toLowerCase();
    const assignedRole: UserRole = normalized.includes('admin') ? 'super_admin' : 'student';
    const profile: UserProfile = {
      id: `demo-local-${normalized}`,
      fullName: assignedRole === 'super_admin' ? 'Platform Owner (Demo)' : 'NETPrep Aspirant (Demo)',
      email: normalized,
      role: assignedRole,
      roles: [assignedRole],
      targetCycle: 'UGC NET / JRF 2027',
      paper2Subject: 'Configurable Subject (Set in Settings)',
      isDemo: true,
    };
    authIdentityStore.beginAuthTransitionEpoch('demo', null);
    setIsAuthUnavailable(false);
    setAuthLoading(false);
    persistDemoUser(profile);
    setActiveWorkspaceState(isAdminRole(assignedRole) ? 'admin' : 'student');
    return profile;
  };

  const registerAccount = async (payload: {
    fullName: string;
    email: string;
    password: string;
    targetCycle: string;
    paper2Subject: string;
  }): Promise<{ profile: UserProfile | null; requiresEmailVerification: boolean }> => {
    if (isSupabaseConfigured) {
      const result = await signUpStudent(payload);
      if (result.session && result.user) {
        const { mutationEpoch } = authIdentityStore.beginAuthTransitionEpoch(
          liveIdentityKey(result.user.id),
          result.user.id,
        );
        const profile = await withBoundedAuthTimeout(
          'fetchAuthenticatedUserProfile',
          () => fetchAuthenticatedUserProfile(result.user!.id),
          AUTH_OPERATION_TIMEOUT_MS,
        );
        if (authIdentityStore.getSnapshot().mutationEpoch !== mutationEpoch) {
          return { profile: null, requiresEmailVerification: false };
        }
        if (!authIdentityStore.commitAuthenticatedUser(result.user.id, mutationEpoch)) {
          return { profile: null, requiresEmailVerification: false };
        }
        persistDemoUser(null);
        setUser(profile);
        setIsAuthUnavailable(false);
        setActiveWorkspaceState('student');
        setAuthLoading(false);
        return { profile, requiresEmailVerification: false };
      }
      return { profile: null, requiresEmailVerification: true };
    }

    const profile: UserProfile = {
      id: `demo-reg-${payload.email.trim().toLowerCase()}`,
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      role: 'student',
      roles: ['student'],
      targetCycle: payload.targetCycle,
      paper2Subject: payload.paper2Subject.trim(),
      isDemo: true,
    };
    authIdentityStore.beginAuthTransitionEpoch('demo', null);
    setIsAuthUnavailable(false);
    setAuthLoading(false);
    persistDemoUser(profile);
    setActiveWorkspaceState('student');
    return { profile, requiresEmailVerification: false };
  };

  const updatePaper2Subject = async (subject: string, subjectId?: string | null) => {
    if (!user) return;
    if (isSupabaseConfigured && !user.isDemo) {
      const capturedEpoch = authIdentityStore.getMutationEpoch();
      const targetUserId = user.id;
      if (!authIdentityStore.canDispatchProtectedMutation(targetUserId, capturedEpoch)) {
        return;
      }
      await updateOwnProfile(targetUserId, {
        paper2_subject_name: subject,
        ...(subjectId !== undefined ? { paper2_subject_id: subjectId } : {}),
      });
      if (!authIdentityStore.canDispatchProtectedMutation(targetUserId, capturedEpoch)) {
        return;
      }
      setUser((current) =>
        current && current.id === targetUserId
          ? {
              ...current,
              paper2Subject: subject,
              ...(subjectId !== undefined ? { paper2SubjectId: subjectId } : {}),
            }
          : current,
      );
      return;
    }
    const updated = {
      ...user,
      paper2Subject: subject,
      ...(subjectId !== undefined ? { paper2SubjectId: subjectId } : {}),
    };
    persistDemoUser(updated);
  };

  const setActiveWorkspace = (workspace: ActiveWorkspace) => {
    if (workspace === 'admin' && !isAdminRole(user?.role)) {
      return;
    }
    setActiveWorkspaceState(workspace);
  };

  const signOut = async () => {
    const isLiveUser = Boolean(isSupabaseConfigured && user && !user.isDemo);
    authIdentityStore.beginAuthTransitionEpoch('unknown', null);
    persistDemoUser(null);
    setIsAuthUnavailable(false);
    setActiveWorkspaceState('student');
    setAuthLoading(false);
    if (isLiveUser) {
      await signOutSession();
    }
  };

  const isBarrierLocked = authIdentityStore.isAuthBarrierLocked() && authIdentitySnapshot.authGeneration >= 0;

  return (
    <AuthContext.Provider
      value={{
        user,
        activeWorkspace,
        isAuthenticated: Boolean(user),
        authLoading,
        isSupabaseReady: isSupabaseConfigured,
        isAuthUnavailable,
        isBarrierLocked,
        canAccessAdmin: isAdminRole(user?.role),
        signInDemo,
        signInWithCredentials,
        registerAccount,
        updatePaper2Subject,
        setActiveWorkspace,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
