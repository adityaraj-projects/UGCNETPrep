import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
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

interface AuthContextValue {
  user: UserProfile | null;
  activeWorkspace: ActiveWorkspace;
  isAuthenticated: boolean;
  authLoading: boolean;
  isSupabaseReady: boolean;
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
  const [user, setUser] = useState<UserProfile | null>(() => readDemoSession());
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [activeWorkspace, setActiveWorkspaceState] = useState<ActiveWorkspace>(() => {
    const initial = readDemoSession();
    return initial && isAdminRole(initial.role) ? 'admin' : 'student';
  });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let active = true;

    async function restoreSession() {
      try {
        const session = await getCurrentSession();
        if (session?.user && active) {
          const profile = await fetchAuthenticatedUserProfile(session.user.id);
          if (active) {
            setUser(profile);
            setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
            window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
          }
        }
      } catch {
        // Leave demo session intact only if explicit demo; otherwise unauthenticated
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    restoreSession();

    const unsubscribe = subscribeToAuthChanges((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser((current) => (current?.isDemo ? current : null));
        return;
      }
      fetchAuthenticatedUserProfile(session.user.id)
        .then((profile) => {
          if (!active) return;
          setUser(profile);
          setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
          window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
        })
        .catch(() => {});
    });

    return () => {
      active = false;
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
    persistDemoUser(profile);
    setActiveWorkspaceState(role === 'super_admin' ? 'admin' : 'student');
  };

  const signInWithCredentials = async (email: string, password: string): Promise<UserProfile> => {
    if (isSupabaseConfigured) {
      const { user: authUser } = await signInWithEmail(email, password);
      if (!authUser) {
        throw new Error('Authentication succeeded without a user record.');
      }
      const profile = await fetchAuthenticatedUserProfile(authUser.id);
      persistDemoUser(null);
      setUser(profile);
      setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
      return profile;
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
        const profile = await fetchAuthenticatedUserProfile(result.user.id);
        persistDemoUser(null);
        setUser(profile);
        setActiveWorkspaceState('student');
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
    persistDemoUser(profile);
    setActiveWorkspaceState('student');
    return { profile, requiresEmailVerification: false };
  };

  const updatePaper2Subject = async (subject: string, subjectId?: string | null) => {
    if (!user) return;
    if (isSupabaseConfigured && !user.isDemo) {
      await updateOwnProfile(user.id, {
        paper2_subject_name: subject,
        ...(subjectId !== undefined ? { paper2_subject_id: subjectId } : {}),
      });
      setUser({
        ...user,
        paper2Subject: subject,
        ...(subjectId !== undefined ? { paper2SubjectId: subjectId } : {}),
      });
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
    if (isSupabaseConfigured && user && !user.isDemo) {
      await signOutSession();
    }
    persistDemoUser(null);
    setActiveWorkspaceState('student');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeWorkspace,
        isAuthenticated: Boolean(user),
        authLoading,
        isSupabaseReady: isSupabaseConfigured,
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
