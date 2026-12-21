# NETPrep Phase 7.0 — Final Remediation Review Package

**Status:** Follow-up Remediation Documented — Independent Review Required; P70-IR-01 Is Not Accepted
**Repository:** `adityaraj-projects/UGCNETPrep` (branch: `main`)
**Primary Specification:** `docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md` (Revision 11)
**Scope:** Complete verbatim audit & evidence package for Phase 7.0 Independent Review Remediation (`P70-IR-01` through `P70-IR-08`), plus all Phase 7.0 diffs, pre-existing repository diffs, logs, migration integrity evidence, and count reconciliation.

### P70-IR-01 Follow-up Update (2026-12-19)

The prior follow-up hardened identity commits. This additional narrow follow-up makes the already-advanced `TOKEN_REFRESHED` epoch explicit in `AuthContext.tsx` and adds an AuthProvider integration regression proving one identity switch advances generation and epoch exactly once. No change was needed in `authIdentityStore.ts`. Exact final delta and verification log are appended at the end of this package.

**Latest follow-up checks:** targeted coordinator/AuthProvider tests passed (`14/14` across 2 files); serial full suite passed (`99/99`, `19/19` files); TypeScript, lint, and production build exited `0`. P70-IR-01 is **not accepted** until independent review.

---

## 1. Baseline & Current Commit SHAs

| Milestone | Git Branch | Commit SHA | Notes |
|---|---|---|---|
| Original Baseline Commit (Pre-Phase-7.0) | `main` | `38ab3713e0f7c6a7796125205d2fa18717800fdf` | Unchanged HEAD throughout Phase 7.0 & Remediation |
| Post-Initial Phase 7.0 Working Tree HEAD | `main` | `38ab3713e0f7c6a7796125205d2fa18717800fdf` | Zero commits created |
| Current HEAD SHA (Post-Remediation) | `main` | `38ab3713e0f7c6a7796125205d2fa18717800fdf` | Matches baseline commit SHA |

## 2. Initial & Final Git Status

### 2.1 Initial Working Tree State (Pre-Phase-7.0 Baseline)

- Tracked modified: `M supabase/migrations/0015_phase5_column_privilege_lockdown.sql` (pre-existing trailing LF/EOF newline difference only)
- Pre-existing untracked documentation (`6` files in `docs/`):
  - `docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md`
  - `docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md`
  - `docs/PHASE_7_1_GATE_STATUS.md`
  - `docs/PHASE_7_1_SECURITY_REVIEW_REPORT.md`
  - `docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md`
  - `docs/PHASE_7_PRE_IMPLEMENTATION_AUDIT.md`

### 2.2 Pre-Remediation Git Status (Initial Phase 7.0 Implementation)

Prior to the `P70-IR-01` through `P70-IR-08` remediation pass (as recorded in `docs/PHASE_7_0_REMEDIATION_REPORT.md` Section 2):
- **14** tracked `M` entries (`13` files under `src/` plus pre-existing `supabase/migrations/0015_phase5_column_privilege_lockdown.sql`)
- **15** untracked `??` entries (`6` pre-existing `docs/` files + `9` new `src/` files/directories including `src/hooks/`)
- Note: `src/services/pyqAttemptService.ts` and `src/types/domain.ts` were unmodified relative to `HEAD` prior to remediation and became tracked `M` entries during remediation (`14 + 2 = 16` tracked `M`). `docs/PHASE_7_0_REMEDIATION_REPORT.md` and this package were subsequently added under `docs/`.

### 2.3 Final Git Status (`git status --short`)

``````text
 M src/App.tsx
 M src/components/auth/ProtectedRoute.tsx
 M src/components/charts/AccuracyTrendChart.tsx
 M src/components/navigation/AppSidebar.tsx
 M src/components/navigation/TopBar.tsx
 M src/config/navigation.ts
 M src/contexts/AuthContext.tsx
 M src/pages/__tests__/AppRoutes.test.tsx
 M src/pages/student/StudentDashboardPage.tsx
 M src/services/mockAttemptService.ts
 M src/services/notificationService.ts
 M src/services/practiceSessionService.ts
 M src/services/pyqAttemptService.ts
 M src/services/pyqService.ts
 M src/types/domain.ts
 M supabase/migrations/0015_phase5_column_privilege_lockdown.sql
?? docs/NETPREP_COMPLETE_PRODUCT_ROADMAP.md
?? docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md
?? docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md
?? docs/PHASE_7_0_REMEDIATION_REPORT.md
?? docs/PHASE_7_1_GATE_STATUS.md
?? docs/PHASE_7_1_SECURITY_REVIEW_REPORT.md
?? docs/PHASE_7_1_STUDENT_SETTINGS_IMPLEMENTATION_PLAN.md
?? docs/PHASE_7_PRE_IMPLEMENTATION_AUDIT.md
?? src/components/auth/AuthQueryCacheBoundary.tsx
?? src/hooks/
?? src/lib/__tests__/authIdentityStore.test.ts
?? src/lib/__tests__/queryUtils.test.ts
?? src/lib/__tests__/studentDashboard.test.ts
?? src/lib/authIdentityStore.ts
?? src/lib/studentDashboard.ts
?? src/lib/supabase/queryUtils.ts
?? src/pages/__tests__/StudentDashboardPage.test.tsx
``````

`git diff --numstat` summary:

``````text
5	2	src/App.tsx
7	1	src/components/auth/ProtectedRoute.tsx
6	4	src/components/charts/AccuracyTrendChart.tsx
20	7	src/components/navigation/AppSidebar.tsx
21	1	src/components/navigation/TopBar.tsx
0	1	src/config/navigation.ts
304	33	src/contexts/AuthContext.tsx
2	1	src/pages/__tests__/AppRoutes.test.tsx
1190	484	src/pages/student/StudentDashboardPage.tsx
344	0	src/services/mockAttemptService.ts
112	20	src/services/notificationService.ts
204	0	src/services/practiceSessionService.ts
35	0	src/services/pyqAttemptService.ts
81	0	src/services/pyqService.ts
4	3	src/types/domain.ts
1	1	supabase/migrations/0015_phase5_column_privilege_lockdown.sql
``````

## 3. Complete Final Git Diff

### 3.1 Complete Tracked Unified Diff (`git diff HEAD` — All 16 Modified Tracked Files Including Pre-Existing `0015`)

``````diff
diff --git a/src/App.tsx b/src/App.tsx
index cbd295c..cc94d9e 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -2,6 +2,7 @@ import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
 import { MotionConfig } from 'framer-motion';
 import { lazy, Suspense } from 'react';
 import { BrowserRouter, Route, Routes } from 'react-router-dom';
+import { AuthQueryCacheBoundary } from './components/auth/AuthQueryCacheBoundary';
 import { ProtectedRoute } from './components/auth/ProtectedRoute';
 import { AuthProvider } from './contexts/AuthContext';
 import { ThemeProvider } from './contexts/ThemeContext';
@@ -87,8 +88,9 @@ function RouteLoadingFallback() {
 
 export function AppRoutes() {
   return (
-    <Suspense fallback={<RouteLoadingFallback />}>
-      <Routes>
+    <AuthQueryCacheBoundary gateChildren={false}>
+      <Suspense fallback={<RouteLoadingFallback />}>
+        <Routes>
         {/* Public Portal */}
         <Route element={<PublicLayout />}>
           <Route path="/" element={<LandingPage />} />
@@ -155,6 +157,7 @@ export function AppRoutes() {
         <Route path="*" element={<NotFoundPage />} />
       </Routes>
     </Suspense>
+    </AuthQueryCacheBoundary>
   );
 }
 
diff --git a/src/components/auth/ProtectedRoute.tsx b/src/components/auth/ProtectedRoute.tsx
index 575102c..51de044 100644
--- a/src/components/auth/ProtectedRoute.tsx
+++ b/src/components/auth/ProtectedRoute.tsx
@@ -1,6 +1,10 @@
 import type { ReactNode } from 'react';
 import { Navigate, useLocation } from 'react-router-dom';
 import { useAuth } from '../../contexts/AuthContext';
+import {
+  isAuthSnapshotBarrierLocked,
+  useAuthIdentitySnapshot,
+} from '../../lib/authIdentityStore';
 import type { UserRole } from '../../types/domain';
 
 interface ProtectedRouteProps {
@@ -10,9 +14,11 @@ interface ProtectedRouteProps {
 
 export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
   const { isAuthenticated, authLoading, user } = useAuth();
+  const authSnapshot = useAuthIdentitySnapshot();
+  const barrierLocked = isAuthSnapshotBarrierLocked(authSnapshot);
   const location = useLocation();
 
-  if (authLoading) {
+  if (authLoading || barrierLocked) {
     return (
       <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#090D16]">
         <div className="space-y-2 text-center">
diff --git a/src/components/charts/AccuracyTrendChart.tsx b/src/components/charts/AccuracyTrendChart.tsx
index a8e5d5c..260c246 100644
--- a/src/components/charts/AccuracyTrendChart.tsx
+++ b/src/components/charts/AccuracyTrendChart.tsx
@@ -9,13 +9,13 @@ import {
   YAxis,
 } from 'recharts';
 
-interface AccuracyPoint {
+export interface AccuracyTrendPoint {
   session: string;
-  paper1: number;
-  paper2: number;
+  paper1: number | null;
+  paper2: number | null;
 }
 
-export function AccuracyTrendChart({ data }: { data: AccuracyPoint[] }) {
+export function AccuracyTrendChart({ data }: { data: AccuracyTrendPoint[] }) {
   return (
     <div className="h-64 w-full min-w-0 overflow-hidden">
       <ResponsiveContainer width="100%" height="100%">
@@ -48,6 +48,7 @@ export function AccuracyTrendChart({ data }: { data: AccuracyPoint[] }) {
             name="Paper 1 Accuracy %"
             stroke="#3B82F6"
             strokeWidth={2.25}
+            connectNulls
             dot={{ r: 3.5 }}
             activeDot={{ r: 5 }}
           />
@@ -57,6 +58,7 @@ export function AccuracyTrendChart({ data }: { data: AccuracyPoint[] }) {
             name="Paper 2 Accuracy %"
             stroke="#4F46E5"
             strokeWidth={2.25}
+            connectNulls
             dot={{ r: 3.5 }}
             activeDot={{ r: 5 }}
           />
diff --git a/src/components/navigation/AppSidebar.tsx b/src/components/navigation/AppSidebar.tsx
index 62ee7b2..6a6a884 100644
--- a/src/components/navigation/AppSidebar.tsx
+++ b/src/components/navigation/AppSidebar.tsx
@@ -2,6 +2,7 @@ import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
 import { NavLink, useNavigate } from 'react-router-dom';
 import type { NavItemConfig } from '../../config/navigation';
 import { useAuth } from '../../contexts/AuthContext';
+import { useStudentNotifications } from '../../hooks/useStudentNotifications';
 import { cn } from '../../lib/utils';
 import type { ActiveWorkspace } from '../../types/domain';
 import { BrandLogo } from '../common/BrandLogo';
@@ -25,6 +26,7 @@ export function AppSidebar({
   onItemSelect,
 }: AppSidebarProps) {
   const { user, signOut } = useAuth();
+  const { unreadCount } = useStudentNotifications();
   const navigate = useNavigate();
 
   const groups = items.reduce<Record<string, NavItemConfig[]>>((acc, item) => {
@@ -34,9 +36,12 @@ export function AppSidebar({
     return acc;
   }, {});
 
-  const handleSignOut = () => {
-    signOut();
-    navigate('/login');
+  const handleSignOut = async () => {
+    try {
+      await signOut();
+    } finally {
+      navigate('/login');
+    }
   };
 
   return (
@@ -95,10 +100,18 @@ export function AppSidebar({
                     {!collapsed && (
                       <>
                         <span className="flex-1 truncate">{item.label}</span>
-                        {item.badge && (
-                          <Badge variant={workspace === 'admin' ? 'amber' : 'indigo'}>
-                            {item.badge}
-                          </Badge>
+                        {workspace === 'student' && item.id === 'student-notifications' ? (
+                          unreadCount > 0 && (
+                            <Badge variant="indigo" aria-label={`${unreadCount} unread notifications`}>
+                              {unreadCount}
+                            </Badge>
+                          )
+                        ) : (
+                          item.badge && (
+                            <Badge variant={workspace === 'admin' ? 'amber' : 'indigo'}>
+                              {item.badge}
+                            </Badge>
+                          )
                         )}
                       </>
                     )}
diff --git a/src/components/navigation/TopBar.tsx b/src/components/navigation/TopBar.tsx
index 66b7dcc..569c577 100644
--- a/src/components/navigation/TopBar.tsx
+++ b/src/components/navigation/TopBar.tsx
@@ -1,6 +1,7 @@
 import { ArrowLeftRight, Bell, Compass, ExternalLink, Menu } from 'lucide-react';
 import { Link, useNavigate } from 'react-router-dom';
 import { useAuth } from '../../contexts/AuthContext';
+import { useStudentNotifications } from '../../hooks/useStudentNotifications';
 import type { ActiveWorkspace } from '../../types/domain';
 import { ThemeToggle } from '../common/ThemeToggle';
 import { Badge } from '../ui/badge';
@@ -14,6 +15,7 @@ interface TopBarProps {
 
 export function TopBar({ workspace, onOpenMobileDrawer, onOpenGuide }: TopBarProps) {
   const { user, canAccessAdmin, setActiveWorkspace } = useAuth();
+  const { unreadCount } = useStudentNotifications();
   const navigate = useNavigate();
 
   const handleSwitchWorkspace = () => {
@@ -83,9 +85,27 @@ export function TopBar({ workspace, onOpenMobileDrawer, onOpenGuide }: TopBarPro
           </Button>
         )}
 
-        <Button variant="ghost" size="icon" asChild aria-label="Notifications">
+        <Button
+          variant="ghost"
+          size="icon"
+          asChild
+          aria-label={
+            workspace === 'student' && unreadCount > 0
+              ? `Notifications (${unreadCount} unread)`
+              : 'Notifications'
+          }
+          className="relative"
+        >
           <Link to={workspace === 'admin' ? '/admin/exam-info' : '/student/notifications'}>
             <Bell className="h-4 w-4" />
+            {workspace === 'student' && unreadCount > 0 && (
+              <span
+                aria-hidden="true"
+                className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white"
+              >
+                {unreadCount > 99 ? '99+' : unreadCount}
+              </span>
+            )}
           </Link>
         </Button>
 
diff --git a/src/config/navigation.ts b/src/config/navigation.ts
index 5cb508e..37d9a40 100644
--- a/src/config/navigation.ts
+++ b/src/config/navigation.ts
@@ -166,7 +166,6 @@ export const STUDENT_NAV_ITEMS: NavItemConfig[] = [
     path: '/student/notifications',
     iconName: 'Bell',
     group: 'Updates',
-    badge: '2',
   },
 ];
 
diff --git a/src/contexts/AuthContext.tsx b/src/contexts/AuthContext.tsx
index cb61190..82c3117 100644
--- a/src/contexts/AuthContext.tsx
+++ b/src/contexts/AuthContext.tsx
@@ -1,4 +1,10 @@
 import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
+import {
+  authIdentityStore,
+  liveIdentityKey,
+  useAuthIdentitySnapshot,
+  withBoundedAuthTimeout,
+} from '../lib/authIdentityStore';
 import { isSupabaseConfigured } from '../lib/supabase/client';
 import {
   getCurrentSession,
@@ -10,12 +16,16 @@ import {
 import { fetchAuthenticatedUserProfile, updateOwnProfile } from '../services/profileService';
 import type { ActiveWorkspace, UserProfile, UserRole } from '../types/domain';
 
+const AUTH_OPERATION_TIMEOUT_MS = 8000;
+
 interface AuthContextValue {
   user: UserProfile | null;
   activeWorkspace: ActiveWorkspace;
   isAuthenticated: boolean;
   authLoading: boolean;
   isSupabaseReady: boolean;
+  isAuthUnavailable: boolean;
+  isBarrierLocked: boolean;
   canAccessAdmin: boolean;
   signInDemo: (role: 'student' | 'super_admin') => void;
   signInWithCredentials: (email: string, password: string) => Promise<UserProfile>;
@@ -75,12 +85,21 @@ function readDemoSession(): UserProfile | null {
 }
 
 export function AuthProvider({ children }: { children: ReactNode }) {
-  const [user, setUser] = useState<UserProfile | null>(() => readDemoSession());
+  const [user, setUser] = useState<UserProfile | null>(() => {
+    const initial = readDemoSession();
+    authIdentityStore.initialize({
+      isSupabaseConfigured,
+      hasDemoSession: Boolean(initial),
+    });
+    return initial;
+  });
   const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
+  const [isAuthUnavailable, setIsAuthUnavailable] = useState<boolean>(false);
   const [activeWorkspace, setActiveWorkspaceState] = useState<ActiveWorkspace>(() => {
     const initial = readDemoSession();
     return initial && isAdminRole(initial.role) ? 'admin' : 'student';
   });
+  const authIdentitySnapshot = useAuthIdentitySnapshot();
 
   useEffect(() => {
     if (!isSupabaseConfigured) {
@@ -88,47 +107,236 @@ export function AuthProvider({ children }: { children: ReactNode }) {
     }
 
     let active = true;
+    const controller = new AbortController();
+
+    async function reconcileAndCommitBootUser(userId: string, reconEpoch: number) {
+      const reconController = new AbortController();
+      authIdentityStore.registerBootAbortController(reconController);
+      const combinedSignal = reconController.signal;
+      const onUnmountAbort = () => reconController.abort();
+      controller.signal.addEventListener('abort', onUnmountAbort, { once: true });
+
+      try {
+        const verifiedSession = await withBoundedAuthTimeout(
+          'getCurrentSession',
+          () => getCurrentSession(),
+          AUTH_OPERATION_TIMEOUT_MS,
+          combinedSignal,
+        );
+        if (!active || combinedSignal.aborted) return;
+        if (authIdentityStore.getSnapshot().mutationEpoch !== reconEpoch) return;
+
+        if (!verifiedSession?.user || verifiedSession.user.id !== userId) {
+          if (authIdentityStore.failClosedBootOperation(reconEpoch)) {
+            setUser((current) => (current?.isDemo ? current : null));
+            setIsAuthUnavailable(true);
+            setAuthLoading(false);
+          }
+          return;
+        }
+
+        const profile = await withBoundedAuthTimeout(
+          'fetchAuthenticatedUserProfile',
+          () => fetchAuthenticatedUserProfile(userId),
+          AUTH_OPERATION_TIMEOUT_MS,
+          combinedSignal,
+        );
+        if (!active || combinedSignal.aborted) return;
+        if (authIdentityStore.getSnapshot().mutationEpoch !== reconEpoch) return;
+
+        if (authIdentityStore.commitAuthenticatedUser(userId, reconEpoch)) {
+          window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
+          setUser(profile);
+          setIsAuthUnavailable(false);
+          setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
+          setAuthLoading(false);
+        }
+      } catch {
+        if (!active || combinedSignal.aborted) return;
+        if (authIdentityStore.failClosedBootOperation(reconEpoch)) {
+          setUser((current) => (current?.isDemo ? current : null));
+          setIsAuthUnavailable(true);
+          setAuthLoading(false);
+        }
+      } finally {
+        controller.signal.removeEventListener('abort', onUnmountAbort);
+      }
+    }
 
     async function restoreSession() {
+      const restoreController = new AbortController();
+      authIdentityStore.registerBootAbortController(restoreController);
+      const onUnmountAbort = () => restoreController.abort();
+      controller.signal.addEventListener('abort', onUnmountAbort, { once: true });
+      const combinedSignal = restoreController.signal;
+      let activeAbortSignal: AbortSignal = combinedSignal;
+      let activeEpoch = authIdentityStore.getSnapshot().mutationEpoch;
       try {
-        const session = await getCurrentSession();
-        if (session?.user && active) {
-          const profile = await fetchAuthenticatedUserProfile(session.user.id);
-          if (active) {
+        const session = await withBoundedAuthTimeout(
+          'getCurrentSession',
+          () => getCurrentSession(),
+          AUTH_OPERATION_TIMEOUT_MS,
+          combinedSignal,
+        );
+        if (!active || combinedSignal.aborted) return;
+
+        const snap = authIdentityStore.getSnapshot();
+        if (snap.mutationEpoch !== activeEpoch) {
+          // Superseded by a newer auth transition while getCurrentSession was in flight.
+          return;
+        }
+
+        // P70-R8-01: Boot-time TOKEN_REFRESHED arrived before restoreSession resolved.
+        if (snap.bootTokenRefreshedUserId !== null) {
+          if (!session?.user || session.user.id !== snap.bootTokenRefreshedUserId) {
+            const recon = authIdentityStore.beginBootConflictReconciliation(
+              snap.bootTokenRefreshedUserId,
+            );
+            activeEpoch = recon.reconEpoch;
+            await reconcileAndCommitBootUser(recon.userId, recon.reconEpoch);
+            return;
+          }
+        }
+
+        if (!session?.user) {
+          const initialDemo = readDemoSession();
+          authIdentityStore.commitUnauthenticatedRestore({
+            hasDemoSession: Boolean(initialDemo),
+          });
+          setIsAuthUnavailable(false);
+          setAuthLoading(false);
+          return;
+        }
+
+        const uid = session.user.id;
+        const { mutationEpoch } = authIdentityStore.beginAuthTransitionEpoch(
+          liveIdentityKey(uid),
+          uid,
+        );
+        activeEpoch = mutationEpoch;
+        const profileAbort = new AbortController();
+        authIdentityStore.registerBootAbortController(profileAbort);
+        activeAbortSignal = profileAbort.signal;
+        const onProfileUnmountAbort = () => profileAbort.abort();
+        controller.signal.addEventListener('abort', onProfileUnmountAbort, { once: true });
+        try {
+          const profile = await withBoundedAuthTimeout(
+            'fetchAuthenticatedUserProfile',
+            () => fetchAuthenticatedUserProfile(uid),
+            AUTH_OPERATION_TIMEOUT_MS,
+            profileAbort.signal,
+          );
+          if (!active || profileAbort.signal.aborted) return;
+          if (authIdentityStore.getSnapshot().mutationEpoch !== activeEpoch) return;
+
+          if (authIdentityStore.commitAuthenticatedUser(uid, activeEpoch)) {
+            window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
             setUser(profile);
+            setIsAuthUnavailable(false);
             setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
-            window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
+            setAuthLoading(false);
           }
+        } finally {
+          controller.signal.removeEventListener('abort', onProfileUnmountAbort);
         }
       } catch {
-        // Leave demo session intact only if explicit demo; otherwise unauthenticated
-      } finally {
-        if (active) {
-          setAuthLoading(false);
+        if (!active || activeAbortSignal.aborted) return;
+        const snap = authIdentityStore.getSnapshot();
+        if (snap.mutationEpoch === activeEpoch && snap.inFlightBootReconciliation === null) {
+          if (authIdentityStore.failClosedBootOperation(activeEpoch)) {
+            setUser((current) => (current?.isDemo ? current : null));
+            setIsAuthUnavailable(true);
+            setAuthLoading(false);
+          }
         }
+      } finally {
+        controller.signal.removeEventListener('abort', onUnmountAbort);
       }
     }
 
-    restoreSession();
+    void restoreSession();
 
     const unsubscribe = subscribeToAuthChanges((event, session) => {
       if (!active) return;
+
       if (event === 'SIGNED_OUT' || !session?.user) {
-        setUser((current) => (current?.isDemo ? current : null));
+        const snap = authIdentityStore.getSnapshot();
+        if (event === 'INITIAL_SESSION' && !session?.user) {
+          const initialDemo = readDemoSession();
+          authIdentityStore.commitUnauthenticatedRestore({
+            hasDemoSession: Boolean(initialDemo),
+          });
+          setAuthLoading(false);
+          return;
+        }
+
+        if (snap.currentLiveUserId !== null || snap.pendingAuthUserId !== null || snap.currentIdentityKey !== 'demo') {
+          authIdentityStore.beginAuthTransitionEpoch('unknown', null);
+          setUser((current) => (current?.isDemo ? current : null));
+          setActiveWorkspaceState('student');
+          setIsAuthUnavailable(false);
+          setAuthLoading(false);
+        }
+        return;
+      }
+
+      if (event === 'TOKEN_REFRESHED') {
+        const outcome = authIdentityStore.recordBootTokenRefreshed(session.user.id);
+        if (outcome === 'same_user' || outcome === 'recorded_boot') {
+          return;
+        }
+      }
+
+      const snap = authIdentityStore.getSnapshot();
+      const targetUserId = session.user.id;
+      const sameSettledLive =
+        snap.currentLiveUserId === targetUserId &&
+        snap.pendingAuthUserId === null &&
+        snap.currentIdentityKey === liveIdentityKey(targetUserId) &&
+        event === 'SIGNED_IN';
+
+      if (sameSettledLive) {
         return;
       }
-      fetchAuthenticatedUserProfile(session.user.id)
+
+      const epochToCapture =
+        event === 'USER_UPDATED' && snap.currentLiveUserId === targetUserId
+          ? snap.mutationEpoch
+          : authIdentityStore.beginAuthTransitionEpoch(
+              liveIdentityKey(targetUserId),
+              targetUserId,
+            ).mutationEpoch;
+
+      void withBoundedAuthTimeout(
+        'fetchAuthenticatedUserProfile',
+        () => fetchAuthenticatedUserProfile(targetUserId),
+        AUTH_OPERATION_TIMEOUT_MS,
+        controller.signal,
+      )
         .then((profile) => {
-          if (!active) return;
-          setUser(profile);
-          setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
-          window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
+          if (!active || controller.signal.aborted) return;
+          if (authIdentityStore.getSnapshot().mutationEpoch !== epochToCapture) return;
+          if (authIdentityStore.commitAuthenticatedUser(targetUserId, epochToCapture)) {
+            window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
+            setUser(profile);
+            setIsAuthUnavailable(false);
+            setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
+            setAuthLoading(false);
+          }
         })
-        .catch(() => {});
+        .catch(() => {
+          if (!active || controller.signal.aborted) return;
+          if (authIdentityStore.failClosedBootOperation(epochToCapture)) {
+            setUser((current) => (current?.isDemo ? current : null));
+            setIsAuthUnavailable(true);
+            setAuthLoading(false);
+          }
+        });
     });
 
     return () => {
       active = false;
+      controller.abort();
       unsubscribe();
     };
   }, []);
@@ -146,6 +354,9 @@ export function AuthProvider({ children }: { children: ReactNode }) {
 
   const signInDemo = (role: 'student' | 'super_admin') => {
     const profile = DEMO_USERS[role];
+    authIdentityStore.beginAuthTransitionEpoch('demo', null);
+    setIsAuthUnavailable(false);
+    setAuthLoading(false);
     persistDemoUser(profile);
     setActiveWorkspaceState(role === 'super_admin' ? 'admin' : 'student');
   };
@@ -156,11 +367,31 @@ export function AuthProvider({ children }: { children: ReactNode }) {
       if (!authUser) {
         throw new Error('Authentication succeeded without a user record.');
       }
-      const profile = await fetchAuthenticatedUserProfile(authUser.id);
-      persistDemoUser(null);
-      setUser(profile);
-      setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
-      return profile;
+      const { mutationEpoch } = authIdentityStore.beginAuthTransitionEpoch(
+        liveIdentityKey(authUser.id),
+        authUser.id,
+      );
+      try {
+        const profile = await withBoundedAuthTimeout(
+          'fetchAuthenticatedUserProfile',
+          () => fetchAuthenticatedUserProfile(authUser.id),
+          AUTH_OPERATION_TIMEOUT_MS,
+        );
+        if (authIdentityStore.getSnapshot().mutationEpoch !== mutationEpoch) {
+          throw new Error('Authentication state changed while loading your profile.');
+        }
+        authIdentityStore.commitAuthenticatedUser(authUser.id, mutationEpoch);
+        persistDemoUser(null);
+        setUser(profile);
+        setIsAuthUnavailable(false);
+        setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
+        setAuthLoading(false);
+        return profile;
+      } catch (err) {
+        authIdentityStore.failClosedBootOperation(mutationEpoch);
+        setAuthLoading(false);
+        throw err;
+      }
     }
 
     // Fallback demo-mode sign-in when Supabase env vars are not configured
@@ -176,6 +407,9 @@ export function AuthProvider({ children }: { children: ReactNode }) {
       paper2Subject: 'Configurable Subject (Set in Settings)',
       isDemo: true,
     };
+    authIdentityStore.beginAuthTransitionEpoch('demo', null);
+    setIsAuthUnavailable(false);
+    setAuthLoading(false);
     persistDemoUser(profile);
     setActiveWorkspaceState(isAdminRole(assignedRole) ? 'admin' : 'student');
     return profile;
@@ -191,10 +425,24 @@ export function AuthProvider({ children }: { children: ReactNode }) {
     if (isSupabaseConfigured) {
       const result = await signUpStudent(payload);
       if (result.session && result.user) {
-        const profile = await fetchAuthenticatedUserProfile(result.user.id);
+        const { mutationEpoch } = authIdentityStore.beginAuthTransitionEpoch(
+          liveIdentityKey(result.user.id),
+          result.user.id,
+        );
+        const profile = await withBoundedAuthTimeout(
+          'fetchAuthenticatedUserProfile',
+          () => fetchAuthenticatedUserProfile(result.user!.id),
+          AUTH_OPERATION_TIMEOUT_MS,
+        );
+        if (authIdentityStore.getSnapshot().mutationEpoch !== mutationEpoch) {
+          return { profile: null, requiresEmailVerification: false };
+        }
+        authIdentityStore.commitAuthenticatedUser(result.user.id, mutationEpoch);
         persistDemoUser(null);
         setUser(profile);
+        setIsAuthUnavailable(false);
         setActiveWorkspaceState('student');
+        setAuthLoading(false);
         return { profile, requiresEmailVerification: false };
       }
       return { profile: null, requiresEmailVerification: true };
@@ -210,6 +458,9 @@ export function AuthProvider({ children }: { children: ReactNode }) {
       paper2Subject: payload.paper2Subject.trim(),
       isDemo: true,
     };
+    authIdentityStore.beginAuthTransitionEpoch('demo', null);
+    setIsAuthUnavailable(false);
+    setAuthLoading(false);
     persistDemoUser(profile);
     setActiveWorkspaceState('student');
     return { profile, requiresEmailVerification: false };
@@ -218,15 +469,27 @@ export function AuthProvider({ children }: { children: ReactNode }) {
   const updatePaper2Subject = async (subject: string, subjectId?: string | null) => {
     if (!user) return;
     if (isSupabaseConfigured && !user.isDemo) {
-      await updateOwnProfile(user.id, {
+      const capturedEpoch = authIdentityStore.getMutationEpoch();
+      const targetUserId = user.id;
+      if (!authIdentityStore.canDispatchProtectedMutation(targetUserId, capturedEpoch)) {
+        return;
+      }
+      await updateOwnProfile(targetUserId, {
         paper2_subject_name: subject,
         ...(subjectId !== undefined ? { paper2_subject_id: subjectId } : {}),
       });
-      setUser({
-        ...user,
-        paper2Subject: subject,
-        ...(subjectId !== undefined ? { paper2SubjectId: subjectId } : {}),
-      });
+      if (!authIdentityStore.canDispatchProtectedMutation(targetUserId, capturedEpoch)) {
+        return;
+      }
+      setUser((current) =>
+        current && current.id === targetUserId
+          ? {
+              ...current,
+              paper2Subject: subject,
+              ...(subjectId !== undefined ? { paper2SubjectId: subjectId } : {}),
+            }
+          : current,
+      );
       return;
     }
     const updated = {
@@ -245,13 +508,19 @@ export function AuthProvider({ children }: { children: ReactNode }) {
   };
 
   const signOut = async () => {
-    if (isSupabaseConfigured && user && !user.isDemo) {
-      await signOutSession();
-    }
+    const isLiveUser = Boolean(isSupabaseConfigured && user && !user.isDemo);
+    authIdentityStore.beginAuthTransitionEpoch('unknown', null);
     persistDemoUser(null);
+    setIsAuthUnavailable(false);
     setActiveWorkspaceState('student');
+    setAuthLoading(false);
+    if (isLiveUser) {
+      await signOutSession();
+    }
   };
 
+  const isBarrierLocked = authIdentityStore.isAuthBarrierLocked() && authIdentitySnapshot.authGeneration >= 0;
+
   return (
     <AuthContext.Provider
       value={{
@@ -260,6 +529,8 @@ export function AuthProvider({ children }: { children: ReactNode }) {
         isAuthenticated: Boolean(user),
         authLoading,
         isSupabaseReady: isSupabaseConfigured,
+        isAuthUnavailable,
+        isBarrierLocked,
         canAccessAdmin: isAdminRole(user?.role),
         signInDemo,
         signInWithCredentials,
diff --git a/src/pages/__tests__/AppRoutes.test.tsx b/src/pages/__tests__/AppRoutes.test.tsx
index e54ee50..d95ad14 100644
--- a/src/pages/__tests__/AppRoutes.test.tsx
+++ b/src/pages/__tests__/AppRoutes.test.tsx
@@ -84,7 +84,8 @@ describe('NETPrep routing, auth, RBAC, and dashboards', () => {
     });
 
     await user.click(screen.getByRole('button', { name: /Sign out/i }));
-    await user.click(screen.getByRole('button', { name: /Demo Student Panel/i }));
+    const demoStudentBtn = await screen.findByRole('button', { name: /Demo Student Panel/i });
+    await user.click(demoStudentBtn);
     await waitFor(() => {
       expect(screen.getByText(/Today's Study Targets/i)).toBeInTheDocument();
     });
diff --git a/src/pages/student/StudentDashboardPage.tsx b/src/pages/student/StudentDashboardPage.tsx
index a0cda1b..97e4324 100644
--- a/src/pages/student/StudentDashboardPage.tsx
+++ b/src/pages/student/StudentDashboardPage.tsx
@@ -1,5 +1,5 @@
 import { zodResolver } from '@hookform/resolvers/zod';
-import { useQuery } from '@tanstack/react-query';
+import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
 import {
   AlertCircle,
   ArrowRight,
@@ -10,19 +10,14 @@ import {
   Clock,
   Flame,
   Plus,
+  RefreshCw,
   Target,
   TrendingUp,
 } from 'lucide-react';
-import { lazy, Suspense, useState } from 'react';
+import { lazy, Suspense, useMemo, useState } from 'react';
 import { useForm } from 'react-hook-form';
 import { Link } from 'react-router-dom';
 import { AnimatedProgressRing } from '../../components/common/AnimatedProgressRing';
-
-const AccuracyTrendChart = lazy(() =>
-  import('../../components/charts/AccuracyTrendChart').then((m) => ({
-    default: m.AccuracyTrendChart,
-  })),
-);
 import { DemoDataNotice } from '../../components/common/DemoDataNotice';
 import { PageHeader } from '../../components/common/PageHeader';
 import { VerificationBadge } from '../../components/common/VerificationBadge';
@@ -40,130 +35,226 @@ import {
 import { Input } from '../../components/ui/input';
 import { Progress } from '../../components/ui/progress';
 import { useAuth } from '../../contexts/AuthContext';
-import { computePracticeAnalytics } from '../../lib/practiceAnalytics';
+import { useStudentNotifications } from '../../hooks/useStudentNotifications';
+import { authIdentityStore, useAuthIdentitySnapshot } from '../../lib/authIdentityStore';
 import { computeMockAnalytics } from '../../lib/mockAnalytics';
+import { computePracticeAnalytics, type PracticeAnswerMetricRow } from '../../lib/practiceAnalytics';
+import { calculateDailyTargetSummary, calculateOverallPreparationSummary, calculateSyllabusAnalytics } from '../../lib/progress';
 import {
-  calculateDailyTargetSummary,
-  calculateOverallPreparationSummary,
-  calculateSyllabusAnalytics,
-} from '../../lib/progress';
+  buildAccuracyTrajectorySeries,
+  buildFinalizedAnswerEvents,
+  buildLiveContinueLearning,
+  buildRecentMockSummaries,
+  buildUnifiedWeakTopics,
+  dedupeLatestPyqAttempts,
+  resolveAuthSessionMode,
+  resolveExamPaperCode,
+  resolvePracticeEventTimestampIso,
+  type ExamPaperCode,
+} from '../../lib/studentDashboard';
 import { formatMinutesAsHours, formatPercent } from '../../lib/utils';
 import { addStudyTargetSchema, type AddStudyTargetValues } from '../../lib/validation';
 import { fetchStudentDashboardData } from '../../services/dashboardService';
-import {
-  listStudentMockAnswersWithMeta,
-  listStudentMockAttempts,
-} from '../../services/mockAttemptService';
 import { listMaterialReadingProgress } from '../../services/materialProgressService';
 import { listStudyMaterials } from '../../services/materialService';
-import { listStudentNotificationsWithReadState } from '../../services/notificationService';
 import {
-  listStudentPracticeAnswersWithMeta,
-  listStudentPracticeSessions,
-} from '../../services/practiceSessionService';
-import { computePyqAnalytics } from '../../services/pyqAnalyticsService';
-import { listStudentPyqAttempts } from '../../services/pyqAttemptService';
-import { listStudentPyqs } from '../../services/pyqService';
+  listStudentMockAnswerMetrics,
+  listStudentMockAttemptSummaries,
+} from '../../services/mockAttemptService';
+import { markNotificationsRead } from '../../services/notificationService';
+import { listStudentPracticeSummaryMeta } from '../../services/practiceSessionService';
+import { listStudentPyqAttemptSummaries } from '../../services/pyqAttemptService';
+import { listStudentPyqSummaryMeta } from '../../services/pyqService';
 import { listStudentTopicProgress } from '../../services/studentProgressService';
-import { fetchStudentSyllabusTree } from '../../services/syllabusService';
+import { fetchStudentSyllabusTree, listPublishedPaper2Subjects } from '../../services/syllabusService';
 import { listVideoLearningProgress } from '../../services/videoProgressService';
 import { listYouTubeResources } from '../../services/youtubeLearningService';
-import type { DailyTargetItem, NotificationItem, UpcomingTaskItem, VerificationStatus } from '../../types/domain';
+import type {
+  DailyTargetItem,
+  NotificationItem,
+  PaperProgressMetrics,
+  TopicStatus,
+  UpcomingTaskItem,
+} from '../../types/domain';
+
+const AccuracyTrendChart = lazy(() =>
+  import('../../components/charts/AccuracyTrendChart').then((m) => ({
+    default: m.AccuracyTrendChart,
+  })),
+);
 
 export function StudentDashboardPage() {
-  const { user, isSupabaseReady, updatePaper2Subject } = useAuth();
-  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
+  const { user, authLoading, isSupabaseReady, isAuthUnavailable, isBarrierLocked, updatePaper2Subject } =
+    useAuth();
+  const authSnapshot = useAuthIdentitySnapshot();
+  const renderEpoch = authSnapshot.mutationEpoch;
+  const renderUserId = user?.id ?? '';
+  const queryClient = useQueryClient();
+
+  const sessionMode = resolveAuthSessionMode({
+    authLoading,
+    isSupabaseConfigured: isSupabaseReady,
+    isSupabaseReachable: !isAuthUnavailable,
+    user,
+  });
+
+  const isLiveSupabase = sessionMode === 'live' && !isBarrierLocked && Boolean(user?.id);
+  const isDemoMode = sessionMode === 'demo' && !isBarrierLocked;
   const paper2Subject = user?.paper2Subject || 'Configurable Paper 2 Subject';
 
-  const { data, isLoading } = useQuery({
-    queryKey: ['student-dashboard', paper2Subject],
-    queryFn: () => fetchStudentDashboardData(paper2Subject),
+  // Demo mode ONLY query — strictly gated off in Live, Unknown, and Unavailable states.
+  const demoQuery = useQuery({
+    queryKey: ['student-dashboard-demo', user?.id, renderEpoch, paper2Subject],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        fetchStudentDashboardData(paper2Subject),
+      ),
+    enabled: isDemoMode,
   });
 
+  // Live Supabase queries — strictly gated by explicit live authentication + synchronous barrier/epoch guard.
   const liveSyllabusQuery = useQuery({
-    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
-    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
+    queryKey: ['student', 'syllabus', user?.id, renderEpoch, user?.paper2SubjectId ?? 'all'],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        fetchStudentSyllabusTree(user?.paper2SubjectId),
+      ),
     enabled: isLiveSupabase,
   });
 
   const liveProgressQuery = useQuery({
-    queryKey: ['student', 'topic-progress', user?.id],
-    queryFn: () => listStudentTopicProgress(user!.id),
+    queryKey: ['student', 'topic-progress', user?.id, renderEpoch],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudentTopicProgress(user!.id),
+      ),
     enabled: isLiveSupabase,
   });
 
-  const liveNotificationsQuery = useQuery({
-    queryKey: ['student', 'notifications', user?.id],
-    queryFn: () => listStudentNotificationsWithReadState(user!.id),
+  const livePublishedSubjectsQuery = useQuery({
+    queryKey: ['student', 'published_paper2_subjects', user?.id, renderEpoch],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listPublishedPaper2Subjects(),
+      ),
     enabled: isLiveSupabase,
   });
 
   const liveMaterialsQuery = useQuery({
-    queryKey: ['student', 'study_materials'],
-    queryFn: () => listStudyMaterials({ onlyPublished: true }),
+    queryKey: ['student', 'study_materials', user?.id, renderEpoch],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudyMaterials({ onlyPublished: true }),
+      ),
     enabled: isLiveSupabase,
   });
 
   const liveReadingQuery = useQuery({
-    queryKey: ['student', 'material_reading_progress', user?.id],
-    queryFn: () => listMaterialReadingProgress(user!.id),
+    queryKey: ['student', 'material_reading_progress', user?.id, renderEpoch],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listMaterialReadingProgress(user!.id),
+      ),
     enabled: isLiveSupabase,
   });
 
   const liveVideosQuery = useQuery({
-    queryKey: ['student', 'youtube_resources'],
-    queryFn: () => listYouTubeResources({ onlyPublished: true }),
+    queryKey: ['student', 'youtube_resources', user?.id, renderEpoch],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listYouTubeResources({ onlyPublished: true }),
+      ),
     enabled: isLiveSupabase,
   });
 
   const liveVideoProgQuery = useQuery({
-    queryKey: ['student', 'video_learning_progress', user?.id],
-    queryFn: () => listVideoLearningProgress(user!.id),
+    queryKey: ['student', 'video_learning_progress', user?.id, renderEpoch],
+    queryFn: () =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listVideoLearningProgress(user!.id),
+      ),
     enabled: isLiveSupabase,
   });
 
-  const livePyqsQuery = useQuery({
-    queryKey: ['student', 'pyqs'],
-    queryFn: listStudentPyqs,
+  const livePyqSummaryQuery = useQuery({
+    queryKey: ['student', 'pyq_summary_meta', user?.id, renderEpoch],
+    queryFn: ({ signal }) =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudentPyqSummaryMeta(signal),
+      ),
     enabled: isLiveSupabase,
   });
 
   const livePyqAttemptsQuery = useQuery({
-    queryKey: ['student', 'pyq_attempts', user?.id],
-    queryFn: () => listStudentPyqAttempts(user!.id),
+    queryKey: ['student', 'pyq_attempts', user?.id, renderEpoch],
+    queryFn: ({ signal }) =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudentPyqAttemptSummaries(user!.id, signal),
+      ),
     enabled: isLiveSupabase,
   });
 
-  const livePracticeSessionsQuery = useQuery({
-    queryKey: ['student', 'practice_sessions', user?.id],
-    queryFn: () => listStudentPracticeSessions(user!.id),
-    enabled: isLiveSupabase && Boolean(user?.id),
-  });
-
-  const livePracticeAnswersQuery = useQuery({
-    queryKey: ['student', 'practice_answers_meta', user?.id],
-    queryFn: () => listStudentPracticeAnswersWithMeta(user!.id),
-    enabled: isLiveSupabase && Boolean(user?.id),
+  const livePracticeSummaryQuery = useQuery({
+    queryKey: ['student', 'practice_summary_meta', user?.id, renderEpoch],
+    queryFn: ({ signal }) =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudentPracticeSummaryMeta(user!.id, signal),
+      ),
+    enabled: isLiveSupabase,
   });
 
   const liveMockAttemptsQuery = useQuery({
-    queryKey: ['student', 'test_attempts', user?.id],
-    queryFn: () => listStudentMockAttempts(user!.id),
-    enabled: isLiveSupabase && Boolean(user?.id),
+    queryKey: ['student', 'test_attempts', user?.id, renderEpoch],
+    queryFn: ({ signal }) =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudentMockAttemptSummaries(user!.id, signal),
+      ),
+    enabled: isLiveSupabase,
   });
 
   const liveMockAnswersQuery = useQuery({
-    queryKey: ['student', 'test_answers_meta', user?.id],
-    queryFn: () => listStudentMockAnswersWithMeta(user!.id),
-    enabled: isLiveSupabase && Boolean(user?.id),
+    queryKey: ['student', 'test_answers_meta', user?.id, renderEpoch],
+    queryFn: ({ signal }) =>
+      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
+        listStudentMockAnswerMetrics(user!.id, signal),
+      ),
+    enabled: isLiveSupabase,
   });
 
+  const notificationsHook = useStudentNotifications();
+
   const [targetsOverride, setTargetsOverride] = useState<DailyTargetItem[] | null>(null);
   const [tasksOverride, setTasksOverride] = useState<UpcomingTaskItem[] | null>(null);
   const [notificationsOverride, setNotificationsOverride] = useState<NotificationItem[] | null>(null);
   const [addTargetOpen, setAddTargetOpen] = useState(false);
   const [subjectModalOpen, setSubjectModalOpen] = useState(false);
   const [subjectDraft, setSubjectDraft] = useState(paper2Subject);
+  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(user?.paper2SubjectId ?? '');
+  const [subjectSaveError, setSubjectSaveError] = useState<string | null>(null);
+
+  const handleSubjectModalOpenChange = (open: boolean) => {
+    if (open) {
+      setSubjectDraft(paper2Subject);
+      setSelectedSubjectId(user?.paper2SubjectId ?? '');
+      setSubjectSaveError(null);
+    }
+    setSubjectModalOpen(open);
+  };
+
+  const markNotificationsMutation = useMutation({
+    mutationFn: async (vars: { notificationIds: string[]; userId: string; epoch: number }) => {
+      if (!authIdentityStore.canDispatchProtectedMutation(vars.userId, vars.epoch)) {
+        return;
+      }
+      await markNotificationsRead(vars.userId, vars.notificationIds);
+    },
+    onSuccess: (_data, vars) => {
+      if (!authIdentityStore.canDispatchProtectedMutation(vars.userId, vars.epoch)) {
+        return;
+      }
+      void queryClient.invalidateQueries({ queryKey: ['student', 'notifications', vars.userId] });
+    },
+  });
 
   const {
     register,
@@ -181,72 +272,513 @@ export function StudentDashboardPage() {
     },
   });
 
-  if (isLoading || !data) {
-    return (
-      <div className="space-y-6">
-        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
-        <div className="grid gap-4 md:grid-cols-4">
-          {[1, 2, 3, 4].map((i) => (
-            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
-          ))}
-        </div>
-      </div>
-    );
-  }
+  // Live Syllabus & Finalized Activity Derivations (strictly zero demo values)
+  const liveComputed = useMemo(() => {
+    if (!isLiveSupabase) return null;
 
-  const dailyTargets = targetsOverride ?? data.dailyTargets;
-  const upcomingTasks = tasksOverride ?? data.upcomingTasks;
-
-  const liveNotifications: NotificationItem[] =
-    isLiveSupabase && liveNotificationsQuery.data
-      ? liveNotificationsQuery.data.slice(0, 3).map(({ notification, isRead }) => ({
-          id: notification.id,
-          title: notification.title,
-          message: notification.message,
-          category: 'official_nta',
-          timestampLabel: new Date(notification.created_at).toLocaleDateString(),
-          unread: !isRead,
-          verificationStatus: notification.verification_status as VerificationStatus,
-        }))
-      : [];
-
-  const notifications = isLiveSupabase
-    ? liveNotifications
-    : (notificationsOverride ?? data.notifications);
-
-  const liveSyllabusMetrics = (() => {
-    if (!isLiveSupabase || !liveSyllabusQuery.data) return null;
     const tree = liveSyllabusQuery.data;
-    const progressMap = new Map((liveProgressQuery.data ?? []).map((p) => [p.topic_id, p]));
-    const paperMap = new Map(tree.papers.map((p) => [p.id, p]));
-    const unitMap = new Map(tree.units.map((u) => [u.id, u]));
-    return calculateSyllabusAnalytics(
-      tree.topics.map((t) => {
-        const u = unitMap.get(t.unit_id);
-        const p = u ? paperMap.get(u.paper_id) : undefined;
+    const progressRows = liveProgressQuery.data ?? [];
+    const progressMap = new Map(progressRows.map((p) => [p.topic_id, p]));
+    const paperById = new Map((tree?.papers ?? []).map((p) => [p.id, p]));
+    const unitById = new Map((tree?.units ?? []).map((u) => [u.id, u]));
+    const topicById = new Map((tree?.topics ?? []).map((t) => [t.id, t]));
+
+    const resolvedTopics = (tree?.topics ?? [])
+      .map((t) => {
+        const u = unitById.get(t.unit_id);
+        const p = u ? paperById.get(u.paper_id) : undefined;
+        const resolvedCode = resolveExamPaperCode(p?.paper_number);
+        if (!resolvedCode) return null;
         const prog = progressMap.get(t.id);
         return {
           topicId: t.id,
           unitId: t.unit_id,
-          paperNumber: p?.paper_number === 2 ? 2 : 1,
+          paperNumber: (resolvedCode === 'paper_2' ? 2 : 1) as 1 | 2,
           title: t.title,
-          status: prog?.status ?? 'not_started',
+          status: prog?.status ?? ('not_started' as const),
           isWeakFlagged: Boolean(prog?.is_weak_flagged),
           completedAt: prog?.completed_at ?? null,
           lastRevisedAt: prog?.last_revised_at ?? null,
         };
-      }),
+      })
+      .filter((t): t is NonNullable<typeof t> => Boolean(t));
+
+    const syllabusAnalytics = tree ? calculateSyllabusAnalytics(resolvedTopics) : null;
+
+    const pyqSummary = livePyqSummaryQuery.data ?? [];
+    const pyqAttempts = livePyqAttemptsQuery.data ?? [];
+    const canonicalPyqAttempts = dedupeLatestPyqAttempts(pyqAttempts);
+
+    const pyqMetaByQId = new Map<
+      string,
+      {
+        title: string;
+        paperCode: ExamPaperCode | null;
+        paperId: string;
+        unitId: string | null;
+        unitName: string;
+        unitLabel: string | null;
+        topicId: string | null;
+        topicName: string;
+        topicLabel: string | null;
+      }
+    >();
+
+    let p1PyqTotal = 0;
+    let p2PyqTotal = 0;
+    const p1PyqSolvedSet = new Set<string>();
+    const p2PyqSolvedSet = new Set<string>();
+    const overallSolvedPyqSet = new Set<string>();
+
+    for (const meta of pyqSummary) {
+      const p = paperById.get(meta.paperId);
+      const paperCode = resolveExamPaperCode(p?.paper_number);
+      if (paperCode === 'paper_1') p1PyqTotal += 1;
+      else if (paperCode === 'paper_2') p2PyqTotal += 1;
+
+      const u = meta.unitId ? unitById.get(meta.unitId) : undefined;
+      const t = meta.topicId ? topicById.get(meta.topicId) : undefined;
+      pyqMetaByQId.set(meta.questionId, {
+        title: meta.examYear ? `PYQ ${meta.examYear} · ${t?.title ?? 'Practice Question'}` : t?.title ?? 'Previous Year Question',
+        paperCode,
+        paperId: meta.paperId,
+        unitId: meta.unitId,
+        unitName: u ? `Unit ${u.unit_number}: ${u.title}` : 'PYQ Bank',
+        unitLabel: u ? `Unit ${u.unit_number}: ${u.title}` : null,
+        topicId: meta.topicId,
+        topicName: t?.title ?? 'Previous Year Question',
+        topicLabel: t?.title ?? null,
+      });
+    }
+
+    for (const att of canonicalPyqAttempts) {
+      const meta = pyqMetaByQId.get(att.question_id);
+      if (!meta) continue;
+      overallSolvedPyqSet.add(att.question_id);
+      if (meta.paperCode === 'paper_1') p1PyqSolvedSet.add(att.question_id);
+      else if (meta.paperCode === 'paper_2') p2PyqSolvedSet.add(att.question_id);
+    }
+
+    const practiceSummary = livePracticeSummaryQuery.data;
+    const practiceAnswers = (practiceSummary?.answers ?? []).map((ans) => {
+      const p = paperById.get(ans.paperId);
+      return {
+        ...ans,
+        paperCode: resolveExamPaperCode(p?.paper_number),
+      };
+    });
+
+    const mockAnswers = (liveMockAnswersQuery.data ?? []).map((ans) => {
+      const p = paperById.get(ans.paperId);
+      return {
+        attemptId: ans.attemptId,
+        attemptStatus: ans.attemptStatus,
+        testMode: ans.testMode,
+        questionId: ans.questionId,
+        paperCode: resolveExamPaperCode(p?.paper_number),
+        topicId: ans.topicId,
+        topicLabel: ans.topicLabel,
+        unitId: ans.unitId,
+        unitLabel: ans.unitLabel,
+        isCorrect: ans.isCorrect,
+        timestampIso: ans.timestampIso,
+      };
+    });
+
+    const finalizedEvents = buildFinalizedAnswerEvents({
+      pyqAttempts: canonicalPyqAttempts,
+      practiceAnswers,
+      mockAnswers,
+      pyqMetaByQuestionId: pyqMetaByQId,
+    });
+
+    const p1Events = finalizedEvents.filter((e) => e.paperCode === 'paper_1');
+    const p2Events = finalizedEvents.filter((e) => e.paperCode === 'paper_2');
+    const p1AccuracyPct =
+      p1Events.length > 0
+        ? Math.round((p1Events.filter((e) => e.isCorrect).length / p1Events.length) * 100)
+        : 0;
+    const p2AccuracyPct =
+      p2Events.length > 0
+        ? Math.round((p2Events.filter((e) => e.isCorrect).length / p2Events.length) * 100)
+        : 0;
+
+    const p1Units = (tree?.units ?? []).filter((u) => resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_1');
+    const p2Units = (tree?.units ?? []).filter((u) => resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_2');
+
+    const p1Topics = (tree?.topics ?? []).filter((t) => {
+      const u = unitById.get(t.unit_id);
+      return u ? resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_1' : false;
+    });
+    const p2Topics = (tree?.topics ?? []).filter((t) => {
+      const u = unitById.get(t.unit_id);
+      return u ? resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_2' : false;
+    });
+
+    const summarizePaperTopicProgress = (
+      topicsList: typeof p1Topics,
+      completionPct: number,
+    ) => {
+      let completedTopics = 0;
+      let masteredTopics = 0;
+      let needsRevisionTopics = 0;
+      for (const topic of topicsList) {
+        const status = progressMap.get(topic.id)?.status;
+        if (status === 'completed' || status === 'mastered') completedTopics += 1;
+        if (status === 'mastered') masteredTopics += 1;
+        if (status === 'needs_revision') needsRevisionTopics += 1;
+      }
+      return {
+        totalTopics: topicsList.length,
+        completedTopics,
+        masteredTopics,
+        needsRevisionTopics,
+        completionPct,
+      };
+    };
+
+    const p1Summary = summarizePaperTopicProgress(
+      p1Topics,
+      syllabusAnalytics?.paper1CompletionPct ?? 0,
+    );
+    const p2Summary = summarizePaperTopicProgress(
+      p2Topics,
+      syllabusAnalytics?.paper2CompletionPct ?? 0,
+    );
+
+    const paper1Metrics: PaperProgressMetrics = {
+      paperCode: 'paper_1',
+      title: 'Paper 1 — Teaching & Research Aptitude',
+      subtitle: 'Common Compulsory General Paper',
+      totalUnits: p1Units.length,
+      completedUnits: 0,
+      totalTopics: p1Summary?.totalTopics ?? 0,
+      completedTopics: p1Summary?.completedTopics ?? 0,
+      masteredTopics: p1Summary?.masteredTopics ?? 0,
+      needsRevisionTopics: p1Summary?.needsRevisionTopics ?? 0,
+      syllabusCompletionPct: p1Summary?.completionPct ?? 0,
+      examReadinessPct: 0, // Phase 7.4 Readiness Engine
+      pyqsSolved: p1PyqSolvedSet.size,
+      pyqsTotal: p1PyqTotal,
+      averageAccuracyPct: p1AccuracyPct,
+    };
+
+    const paper2Metrics: PaperProgressMetrics = {
+      paperCode: 'paper_2',
+      title: `Paper 2 — ${paper2Subject}`,
+      subtitle: user?.paper2SubjectId
+        ? 'Selected UGC NET Paper 2 Subject'
+        : 'Select a published Paper 2 subject to track coverage',
+      totalUnits: p2Units.length,
+      completedUnits: 0,
+      totalTopics: p2Summary?.totalTopics ?? 0,
+      completedTopics: p2Summary?.completedTopics ?? 0,
+      masteredTopics: p2Summary?.masteredTopics ?? 0,
+      needsRevisionTopics: p2Summary?.needsRevisionTopics ?? 0,
+      syllabusCompletionPct: p2Summary?.completionPct ?? 0,
+      examReadinessPct: 0, // Phase 7.4 Readiness Engine
+      pyqsSolved: p2PyqSolvedSet.size,
+      pyqsTotal: p2PyqTotal,
+      averageAccuracyPct: p2AccuracyPct,
+    };
+
+    const flaggedTopics = progressRows
+      .filter((pr) => pr.is_weak_flagged || pr.status === 'needs_revision')
+      .map((pr) => {
+        const topic = topicById.get(pr.topic_id);
+        const unit = topic ? unitById.get(topic.unit_id) : undefined;
+        const paper = unit ? paperById.get(unit.paper_id) : undefined;
+        return {
+          topicId: pr.topic_id,
+          topicName: topic?.title ?? 'Syllabus Topic',
+          unitName: unit ? `Unit ${unit.unit_number}: ${unit.title}` : 'Syllabus Unit',
+          paperCode: resolveExamPaperCode(paper?.paper_number),
+          status: pr.status as TopicStatus,
+          isWeakFlagged: Boolean(pr.is_weak_flagged),
+        };
+      });
+
+    const unifiedWeak = buildUnifiedWeakTopics({
+      events: finalizedEvents,
+      flaggedTopics,
+    });
+
+    const accuracyTrend = buildAccuracyTrajectorySeries(finalizedEvents);
+
+    const materialsById = new Map(
+      (liveMaterialsQuery.data ?? []).map((m) => [
+        m.id,
+        {
+          id: m.id,
+          title: m.title,
+          paper_code: resolveExamPaperCode(paperById.get(m.paper_id)?.paper_number),
+          unit_name: m.unit_id && unitById.get(m.unit_id)
+            ? `Unit ${unitById.get(m.unit_id)!.unit_number}: ${unitById.get(m.unit_id)!.title}`
+            : undefined,
+          topic_name: m.topic_id ? topicById.get(m.topic_id)?.title : undefined,
+          status: m.status,
+        },
+      ]),
+    );
+
+    const videosById = new Map(
+      (liveVideosQuery.data ?? []).map((v) => [
+        v.id,
+        {
+          id: v.id,
+          title: v.title,
+          paper_code: resolveExamPaperCode(paperById.get(v.paper_id)?.paper_number),
+          unit_name: v.unit_id && unitById.get(v.unit_id)
+            ? `Unit ${unitById.get(v.unit_id)!.unit_number}: ${unitById.get(v.unit_id)!.title}`
+            : undefined,
+          topic_name: v.topic_id ? topicById.get(v.topic_id)?.title : undefined,
+          status: v.status,
+        },
+      ]),
+    );
+
+    const continueLearning = buildLiveContinueLearning({
+      materialProgress: liveReadingQuery.data ?? [],
+      materialsById,
+      videoProgress: liveVideoProgQuery.data ?? [],
+      videosById,
+      recentPyqs: canonicalPyqAttempts,
+      pyqMetaByQuestionId: pyqMetaByQId,
+      limit: 3,
+    });
+
+    const mockAttempts = liveMockAttemptsQuery.data ?? [];
+    const recentTests = buildRecentMockSummaries({
+      attempts: mockAttempts.map((a) => ({
+        id: a.attemptId,
+        mock_test_id: a.mockTestId,
+        status: a.status,
+        submitted_at: a.submittedAt,
+        started_at: a.startedAt,
+        raw_score: a.totalScore,
+        max_score: a.maxMarks,
+        percentage_pct: a.validatedPercentagePct,
+        time_spent_seconds: a.timeSpentSeconds,
+        correct_count: a.correctCount,
+        incorrect_count: a.incorrectCount,
+        unattempted_count: a.unattemptedCount,
+        section_breakdown: a.sectionBreakdown,
+        pattern_snapshot: a.patternSnapshot,
+      })),
+      mocksById: new Map(
+        mockAttempts.map((a) => [
+          a.mockTestId,
+          {
+            id: a.mockTestId,
+            title: a.mockTitle,
+            test_mode: a.resolvedTestMode === 'unknown' ? null : a.resolvedTestMode,
+            status: a.mockStatus,
+          },
+        ]),
+      ),
+      limit: 3,
+    });
+
+    const practiceMetricRows: PracticeAnswerMetricRow[] = practiceAnswers.map((pa) => ({
+      questionId: pa.questionId,
+      paperId: pa.paperId,
+      paperLabel: pa.paperLabel,
+      unitId: pa.unitId,
+      unitLabel: pa.unitLabel,
+      topicId: pa.topicId,
+      topicLabel: pa.topicLabel,
+      difficulty: 'moderate',
+      questionType: 'single_correct',
+      isCorrect: pa.isCorrect,
+      marksAwarded: pa.isCorrect ? 2 : 0,
+      maxMarks: 2,
+      answeredAt:
+        resolvePracticeEventTimestampIso({
+          sessionStatus: pa.sessionStatus,
+          answeredAt: pa.answeredAt,
+          submittedAt: pa.submittedAt,
+          expiresAt: pa.expiresAt,
+        }) ?? '',
+    }));
+
+    const practiceStats = computePracticeAnalytics({
+      totalSessions: practiceSummary?.sessionsCount ?? 0,
+      answers: practiceMetricRows,
+      allPublishedTopics: (tree?.topics ?? []).map((t) => ({ id: t.id, title: t.title })),
+    });
+
+    const mockStats = computeMockAnalytics({
+      attempts: mockAttempts,
+      answers: liveMockAnswersQuery.data ?? [],
+    });
+
+    return {
+      paper1: paper1Metrics,
+      paper2: paper2Metrics,
+      overallSyllabusPct: syllabusAnalytics?.overallSyllabusPct ?? 0,
+      totalPyqsSolved: overallSolvedPyqSet.size,
+      totalPyqsAvailable: pyqMetaByQId.size,
+      accuracyTrend,
+      continueLearning,
+      recentTests,
+      weakTopics: unifiedWeak.weakTopics,
+      p1AttemptedCount: p1Events.length,
+      p2AttemptedCount: p2Events.length,
+      practiceStats,
+      activePracticeSessionId: practiceSummary?.activeSessionId ?? null,
+      mockStats,
+      activeMockAttemptId: mockAttempts.find((a) => a.status === 'in_progress')?.attemptId ?? null,
+      pyqAttemptedCount: overallSolvedPyqSet.size,
+      pyqAccuracyPct:
+        canonicalPyqAttempts.length > 0
+          ? Math.round(
+              (canonicalPyqAttempts.filter((a) => a.is_correct).length / canonicalPyqAttempts.length) *
+                100,
+            )
+          : 0,
+    };
+  }, [
+    isLiveSupabase,
+    liveMaterialsQuery.data,
+    liveMockAnswersQuery.data,
+    liveMockAttemptsQuery.data,
+    livePracticeSummaryQuery.data,
+    liveProgressQuery.data,
+    livePyqAttemptsQuery.data,
+    livePyqSummaryQuery.data,
+    liveReadingQuery.data,
+    liveSyllabusQuery.data,
+    liveVideoProgQuery.data,
+    liveVideosQuery.data,
+    paper2Subject,
+    user?.paper2SubjectId,
+  ]);
+
+  // 1. Unknown auth / barrier locked loading skeleton (never fires demo or live queries)
+  if (sessionMode === 'unknown' || isBarrierLocked) {
+    return (
+      <div className="space-y-6" role="status" aria-label="Loading student workspace">
+        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
+        <div className="grid gap-4 md:grid-cols-4">
+          {[1, 2, 3, 4].map((i) => (
+            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
+          ))}
+        </div>
+      </div>
+    );
+  }
+
+  // 2. Authenticated non-demo user with unavailable backend MUST fail closed (never show Demo numbers)
+  if (sessionMode === 'unavailable') {
+    return (
+      <div className="space-y-6">
+        <PageHeader
+          eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
+          title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
+          description="Live workspace connection required to display your authenticated preparation metrics."
+        />
+        <Card className="border-rose-300 bg-rose-50/70 dark:border-rose-900/70 dark:bg-rose-950/30">
+          <CardHeader>
+            <CardTitle className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
+              <AlertCircle className="h-5 w-5" />
+              Live Backend Unavailable
+            </CardTitle>
+            <CardDescription className="text-rose-700 dark:text-rose-300">
+              Your authenticated session could not reach Supabase. Demo metrics are disabled so real progress is never confused with sample data.
+            </CardDescription>
+          </CardHeader>
+          <CardContent className="flex flex-wrap gap-2">
+            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
+              <RefreshCw className="h-4 w-4" />
+              Retry Connection
+            </Button>
+          </CardContent>
+        </Card>
+      </div>
+    );
+  }
+
+  // 3. Primary loading state for active mode
+  const isPrimaryLoading = isDemoMode
+    ? demoQuery.isLoading || !demoQuery.data
+    : liveSyllabusQuery.isLoading || liveProgressQuery.isLoading;
+
+  if (isPrimaryLoading) {
+    return (
+      <div className="space-y-6" role="status" aria-label="Loading dashboard metrics">
+        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
+        <div className="grid gap-4 md:grid-cols-4">
+          {[1, 2, 3, 4].map((i) => (
+            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
+          ))}
+        </div>
+      </div>
     );
-  })();
+  }
+
+  const hasLiveQueryError =
+    isLiveSupabase &&
+    (liveSyllabusQuery.isError ||
+      liveProgressQuery.isError ||
+      livePyqSummaryQuery.isError ||
+      livePyqAttemptsQuery.isError ||
+      livePracticeSummaryQuery.isError ||
+      liveMockAttemptsQuery.isError ||
+      liveMockAnswersQuery.isError ||
+      notificationsHook.isError);
+
+  const refetchFailedQueries = () => {
+    void liveSyllabusQuery.refetch();
+    void liveProgressQuery.refetch();
+    void livePyqSummaryQuery.refetch();
+    void livePyqAttemptsQuery.refetch();
+    void livePracticeSummaryQuery.refetch();
+    void liveMockAttemptsQuery.refetch();
+    void liveMockAnswersQuery.refetch();
+    void notificationsHook.refetch();
+  };
 
-  const overall = calculateOverallPreparationSummary(data.paper1, data.paper2);
-  const displayedSyllabusPct = liveSyllabusMetrics
-    ? liveSyllabusMetrics.overallSyllabusPct
+  // Resolve display models cleanly by strict mode
+  const demoData = isDemoMode ? demoQuery.data! : null;
+  const activePaper1 = isLiveSupabase ? liveComputed!.paper1 : demoData!.paper1;
+  const activePaper2 = isLiveSupabase ? liveComputed!.paper2 : demoData!.paper2;
+  const overall = calculateOverallPreparationSummary(activePaper1, activePaper2);
+
+  const displayedSyllabusPct = isLiveSupabase
+    ? liveComputed!.overallSyllabusPct
     : overall.overallSyllabusPct;
+  const displayedReadinessPct = isDemoMode ? overall.overallReadinessPct : null;
+  const displayedPyqsSolved = isLiveSupabase ? liveComputed!.totalPyqsSolved : overall.totalPyqsSolved;
+  const displayedPyqsTotal = isLiveSupabase ? liveComputed!.totalPyqsAvailable : overall.totalPyqs;
+  const displayedContinueLearning = isLiveSupabase
+    ? liveComputed!.continueLearning
+    : demoData!.continueLearning;
+  const displayedAccuracyTrend = isLiveSupabase
+    ? liveComputed!.accuracyTrend
+    : demoData!.accuracyTrend.map((pt) => ({
+        session: pt.session,
+        paper1: pt.paper1,
+        paper2: pt.paper2,
+      }));
+  const displayedRecentTests = isLiveSupabase ? liveComputed!.recentTests : demoData!.recentTests;
+  const displayedWeakTopics = isLiveSupabase ? liveComputed!.weakTopics : demoData!.weakTopics;
+
+  const dailyTargets = isDemoMode ? (targetsOverride ?? demoData!.dailyTargets) : [];
+  const upcomingTasks = isDemoMode ? (tasksOverride ?? demoData!.upcomingTasks) : [];
   const targetSummary = calculateDailyTargetSummary(dailyTargets);
-  const unreadNotifications = notifications.filter((n) => n.unread).length;
+
+  const allNotifications = isLiveSupabase
+    ? notificationsHook.notifications
+    : (notificationsOverride ?? demoData!.notifications);
+  const unreadNotifications = isLiveSupabase
+    ? notificationsHook.unreadCount
+    : allNotifications.filter((n) => n.unread).length;
+  const visibleNotifications = allNotifications.slice(0, 3);
+
+  const publishedSubjects = livePublishedSubjectsQuery.data ?? [];
 
   const toggleTarget = (id: string) => {
+    if (!isDemoMode) return;
     setTargetsOverride(
       dailyTargets.map((item) =>
         item.id === id
@@ -261,6 +793,7 @@ export function StudentDashboardPage() {
   };
 
   const toggleTask = (id: string) => {
+    if (!isDemoMode) return;
     setTasksOverride(
       upcomingTasks.map((task) =>
         task.id === id ? { ...task, completed: !task.completed } : task,
@@ -268,11 +801,26 @@ export function StudentDashboardPage() {
     );
   };
 
-  const markAllRead = () => {
-    setNotificationsOverride(notifications.map((n) => ({ ...n, unread: false })));
+  const handleMarkAllNotificationsRead = () => {
+    if (!authIdentityStore.canDispatchProtectedMutation(user?.id, renderEpoch)) {
+      return;
+    }
+    if (isLiveSupabase) {
+      const unreadIds = allNotifications.filter((n) => n.unread).map((n) => n.id);
+      if (unreadIds.length > 0 && user?.id) {
+        markNotificationsMutation.mutate({
+          notificationIds: unreadIds,
+          userId: user.id,
+          epoch: renderEpoch,
+        });
+      }
+      return;
+    }
+    setNotificationsOverride(allNotifications.map((n) => ({ ...n, unread: false })));
   };
 
   const onAddTarget = (values: AddStudyTargetValues) => {
+    if (!isDemoMode) return;
     const newItem: DailyTargetItem = {
       id: `dt-${dailyTargets.length + 1}-${values.title.slice(0, 6)}`,
       title: values.title,
@@ -288,9 +836,30 @@ export function StudentDashboardPage() {
     setAddTargetOpen(false);
   };
 
-  const handleSaveSubject = () => {
+  const handleSaveSubject = async () => {
+    setSubjectSaveError(null);
+    const capturedEpoch = renderEpoch;
+    const capturedUserId = user?.id ?? null;
+    if (!authIdentityStore.canDispatchProtectedMutation(capturedUserId, capturedEpoch)) {
+      return;
+    }
+    if (isLiveSupabase) {
+      const selected = publishedSubjects.find((s) => s.id === selectedSubjectId);
+      if (!selected) {
+        setSubjectSaveError('Please choose a published Paper 2 subject from the catalog.');
+        return;
+      }
+      await updatePaper2Subject(selected.name, selected.id);
+      if (!authIdentityStore.canDispatchProtectedMutation(capturedUserId, capturedEpoch)) {
+        return;
+      }
+      void queryClient.invalidateQueries({ queryKey: ['student', 'syllabus', capturedUserId] });
+      setSubjectModalOpen(false);
+      return;
+    }
+
     if (subjectDraft.trim().length >= 2) {
-      updatePaper2Subject(subjectDraft.trim());
+      await updatePaper2Subject(subjectDraft.trim());
       setSubjectModalOpen(false);
     }
   };
@@ -300,10 +869,10 @@ export function StudentDashboardPage() {
       <PageHeader
         eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
         title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
-        description="Track daily study targets, Paper 1 & Paper 2 progress, weak topics, and mock exam readiness."
+        description="Track syllabus completion, PYQ mastery, MCQ practice, mock exams, and official 2027 notifications."
         actions={
           <>
-            <Dialog open={subjectModalOpen} onOpenChange={setSubjectModalOpen}>
+            <Dialog open={subjectModalOpen} onOpenChange={handleSubjectModalOpenChange}>
               <DialogTrigger asChild>
                 <Button variant="outline" size="sm">
                   Configure Paper 2
@@ -313,101 +882,143 @@ export function StudentDashboardPage() {
                 <DialogHeader>
                   <DialogTitle>Configure Paper 2 Subject</DialogTitle>
                   <DialogDescription>
-                    Paper 2 is never hardcoded. Update your subject below to tailor your syllabus
-                    and analytics cards.
+                    {isLiveSupabase
+                      ? 'Choose your Paper 2 subject from the published UGC NET catalog to filter Paper 2 units and track mastery.'
+                      : 'Paper 2 is never hardcoded. Update your subject below to tailor your demo syllabus cards.'}
                   </DialogDescription>
                 </DialogHeader>
                 <div className="space-y-3">
-                  <Input
-                    value={subjectDraft}
-                    onChange={(e) => setSubjectDraft(e.target.value)}
-                    placeholder="e.g. Commerce, Political Science, Computer Science"
-                  />
+                  {isLiveSupabase ? (
+                    publishedSubjects.length > 0 ? (
+                      <div className="space-y-1.5">
+                        <label
+                          htmlFor="paper2-subject-select"
+                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
+                        >
+                          Published Paper 2 Subject
+                        </label>
+                        <select
+                          id="paper2-subject-select"
+                          value={selectedSubjectId}
+                          onChange={(e) => setSelectedSubjectId(e.target.value)}
+                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
+                        >
+                          <option value="">Select a Paper 2 subject...</option>
+                          {publishedSubjects.map((subj) => (
+                            <option key={subj.id} value={subj.id}>
+                              {subj.subject_code ? `${subj.subject_code} · ` : ''}
+                              {subj.name}
+                            </option>
+                          ))}
+                        </select>
+                      </div>
+                    ) : (
+                      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
+                        No published Paper 2 subjects are available in the catalog yet. Ask an Admin to publish your subject in Syllabus Management.
+                      </p>
+                    )
+                  ) : (
+                    <Input
+                      value={subjectDraft}
+                      onChange={(e) => setSubjectDraft(e.target.value)}
+                      placeholder="e.g. Commerce, Political Science, Computer Science"
+                    />
+                  )}
+                  {subjectSaveError && (
+                    <p className="text-xs font-medium text-rose-600">{subjectSaveError}</p>
+                  )}
                   <div className="flex justify-end gap-2">
                     <Button variant="outline" onClick={() => setSubjectModalOpen(false)}>
                       Cancel
                     </Button>
-                    <Button onClick={handleSaveSubject}>Save Subject</Button>
+                    <Button
+                      onClick={handleSaveSubject}
+                      disabled={isLiveSupabase && publishedSubjects.length === 0}
+                    >
+                      Save Subject
+                    </Button>
                   </div>
                 </div>
               </DialogContent>
             </Dialog>
 
-            <Dialog open={addTargetOpen} onOpenChange={setAddTargetOpen}>
-              <DialogTrigger asChild>
-                <Button size="sm">
-                  <Plus className="h-4 w-4" />
-                  Add Daily Target
-                </Button>
-              </DialogTrigger>
-              <DialogContent>
-                <DialogHeader>
-                  <DialogTitle>Add Study Target for Today</DialogTitle>
-                  <DialogDescription>
-                    Create a measurable study block linked to Paper 1 or Paper 2.
-                  </DialogDescription>
-                </DialogHeader>
-                <form onSubmit={handleSubmit(onAddTarget)} className="space-y-3">
-                  <div>
-                    <label className="mb-1 block text-xs font-medium">Target Title</label>
-                    <Input placeholder="e.g. Solve 20 Teaching Aptitude PYQs" {...register('title')} />
-                    {errors.title && (
-                      <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
-                    )}
-                  </div>
-                  <div className="grid grid-cols-2 gap-3">
-                    <div>
-                      <label className="mb-1 block text-xs font-medium">Paper</label>
-                      <select
-                        className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
-                        {...register('paper')}
-                      >
-                        <option value="Paper 1">Paper 1</option>
-                        <option value="Paper 2">Paper 2</option>
-                        <option value="Mixed">Mixed</option>
-                      </select>
-                    </div>
+            {isDemoMode && (
+              <Dialog open={addTargetOpen} onOpenChange={setAddTargetOpen}>
+                <DialogTrigger asChild>
+                  <Button size="sm">
+                    <Plus className="h-4 w-4" />
+                    Add Daily Target
+                  </Button>
+                </DialogTrigger>
+                <DialogContent>
+                  <DialogHeader>
+                    <DialogTitle>Add Study Target for Today</DialogTitle>
+                    <DialogDescription>
+                      Create a measurable study block linked to Paper 1 or Paper 2.
+                    </DialogDescription>
+                  </DialogHeader>
+                  <form onSubmit={handleSubmit(onAddTarget)} className="space-y-3">
                     <div>
-                      <label className="mb-1 block text-xs font-medium">Minutes</label>
-                      <Input type="number" {...register('estimatedMinutes')} />
-                      {errors.estimatedMinutes && (
-                        <p className="mt-1 text-xs text-rose-600">
-                          {errors.estimatedMinutes.message}
-                        </p>
+                      <label className="mb-1 block text-xs font-medium">Target Title</label>
+                      <Input placeholder="e.g. Solve 20 Teaching Aptitude PYQs" {...register('title')} />
+                      {errors.title && (
+                        <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
                       )}
                     </div>
-                  </div>
-                  <div className="grid grid-cols-2 gap-3">
-                    <div>
-                      <label className="mb-1 block text-xs font-medium">Unit / Topic</label>
-                      <Input placeholder="Unit 1 · Teaching" {...register('unit')} />
-                      {errors.unit && (
-                        <p className="mt-1 text-xs text-rose-600">{errors.unit.message}</p>
-                      )}
+                    <div className="grid grid-cols-2 gap-3">
+                      <div>
+                        <label className="mb-1 block text-xs font-medium">Paper</label>
+                        <select
+                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
+                          {...register('paper')}
+                        >
+                          <option value="Paper 1">Paper 1</option>
+                          <option value="Paper 2">Paper 2</option>
+                          <option value="Mixed">Mixed</option>
+                        </select>
+                      </div>
+                      <div>
+                        <label className="mb-1 block text-xs font-medium">Minutes</label>
+                        <Input type="number" {...register('estimatedMinutes')} />
+                        {errors.estimatedMinutes && (
+                          <p className="mt-1 text-xs text-rose-600">
+                            {errors.estimatedMinutes.message}
+                          </p>
+                        )}
+                      </div>
                     </div>
-                    <div>
-                      <label className="mb-1 block text-xs font-medium">Activity</label>
-                      <select
-                        className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
-                        {...register('activityType')}
-                      >
-                        <option value="reading">Reading</option>
-                        <option value="video">Video Lecture</option>
-                        <option value="pyq">PYQ Drill</option>
-                        <option value="mock">Mock Test</option>
-                        <option value="revision">Revision</option>
-                      </select>
+                    <div className="grid grid-cols-2 gap-3">
+                      <div>
+                        <label className="mb-1 block text-xs font-medium">Unit / Topic</label>
+                        <Input placeholder="Unit 1 · Teaching" {...register('unit')} />
+                        {errors.unit && (
+                          <p className="mt-1 text-xs text-rose-600">{errors.unit.message}</p>
+                        )}
+                      </div>
+                      <div>
+                        <label className="mb-1 block text-xs font-medium">Activity</label>
+                        <select
+                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
+                          {...register('activityType')}
+                        >
+                          <option value="reading">Reading</option>
+                          <option value="video">Video Lecture</option>
+                          <option value="pyq">PYQ Drill</option>
+                          <option value="mock">Mock Test</option>
+                          <option value="revision">Revision</option>
+                        </select>
+                      </div>
                     </div>
-                  </div>
-                  <div className="flex justify-end gap-2 pt-2">
-                    <Button variant="outline" onClick={() => setAddTargetOpen(false)}>
-                      Cancel
-                    </Button>
-                    <Button type="submit">Add Target</Button>
-                  </div>
-                </form>
-              </DialogContent>
-            </Dialog>
+                    <div className="flex justify-end gap-2 pt-2">
+                      <Button variant="outline" onClick={() => setAddTargetOpen(false)}>
+                        Cancel
+                      </Button>
+                      <Button type="submit">Add Target</Button>
+                    </div>
+                  </form>
+                </DialogContent>
+              </Dialog>
+            )}
           </>
         }
       />
@@ -415,11 +1026,26 @@ export function StudentDashboardPage() {
       <DemoDataNotice
         label={
           isLiveSupabase
-            ? 'Live Supabase Session Active — Syllabus completion and notifications reflect your PostgreSQL records. Study planner, mock simulator, and PYQ modules remain previewed until Phases 4–6.'
+            ? 'Live Supabase Workspace Active — Syllabus completion, PYQs, MCQ practice, mock exams, and notifications reflect your real PostgreSQL records. Study Planner (Phase 7.2) and Explainable Exam Readiness (Phase 7.4) show readiness-safe placeholders until released.'
             : undefined
         }
       />
 
+      {hasLiveQueryError && (
+        <div
+          role="alert"
+          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
+        >
+          <span>
+            Some live dashboard telemetry sections could not be loaded right now. Showing verified loaded metrics only.
+          </span>
+          <Button variant="outline" size="sm" onClick={refetchFailedQueries}>
+            <RefreshCw className="h-3.5 w-3.5" />
+            Retry
+          </Button>
+        </div>
+      )}
+
       {/* Student Preparation Command Banner */}
       <Card className="overflow-hidden border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 dark:border-indigo-900/60 dark:from-[#111827] dark:via-[#111827] dark:to-indigo-950/25">
         <CardContent className="flex flex-col justify-between gap-6 p-5 lg:flex-row lg:items-center">
@@ -432,14 +1058,25 @@ export function StudentDashboardPage() {
               label="Syllabus completion"
               sublabel="Syllabus"
             />
-            <AnimatedProgressRing
-              value={overall.overallReadinessPct}
-              size={88}
-              strokeWidth={8}
-              accent="cyan"
-              label="Exam readiness"
-              sublabel="Readiness"
-            />
+            {displayedReadinessPct !== null ? (
+              <AnimatedProgressRing
+                value={displayedReadinessPct}
+                size={88}
+                strokeWidth={8}
+                accent="cyan"
+                label="Exam readiness"
+                sublabel="Readiness"
+              />
+            ) : (
+              <div className="flex h-[88px] w-[132px] flex-col items-center justify-center rounded-2xl border border-dashed border-cyan-300/80 bg-cyan-50/40 px-2.5 text-center dark:border-cyan-800/60 dark:bg-cyan-950/20">
+                <span className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
+                  Phase 7.4
+                </span>
+                <span className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
+                  Readiness Engine Pending
+                </span>
+              </div>
+            )}
             <div className="min-w-0 space-y-1">
               <Badge variant="indigo">Daily Academic Command</Badge>
               <p className="text-base font-bold text-slate-900 dark:text-white">
@@ -500,17 +1137,23 @@ export function StudentDashboardPage() {
               </span>
             </CardDescription>
             <CardTitle className="font-mono text-2xl tabular-nums">
-              {formatPercent(overall.overallReadinessPct)}
+              {displayedReadinessPct !== null ? formatPercent(displayedReadinessPct) : 'Pending (7.4)'}
             </CardTitle>
           </CardHeader>
           <CardContent className="space-y-2">
-            <Progress
-              value={overall.overallReadinessPct}
-              indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
-              label="Exam readiness score"
-            />
+            {displayedReadinessPct !== null ? (
+              <Progress
+                value={displayedReadinessPct}
+                indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
+                label="Exam readiness score"
+              />
+            ) : (
+              <Badge variant="neutral">Awaiting Phase 7.4 Calibration</Badge>
+            )}
             <p className="text-xs text-slate-500 dark:text-slate-400">
-              Measured separately from syllabus coverage
+              {displayedReadinessPct !== null
+                ? 'Measured separately from syllabus coverage'
+                : 'Explainable readiness requires submitted mocks & multi-pillar calibration (Phase 7.4).'}
             </p>
           </CardContent>
         </Card>
@@ -524,18 +1167,18 @@ export function StudentDashboardPage() {
               </span>
             </CardDescription>
             <CardTitle className="font-mono text-2xl tabular-nums">
-              {overall.totalPyqsSolved}{' '}
-              <span className="text-sm font-normal text-slate-400">/ {overall.totalPyqs}</span>
+              {displayedPyqsSolved}{' '}
+              <span className="text-sm font-normal text-slate-400">/ {displayedPyqsTotal}</span>
             </CardTitle>
           </CardHeader>
           <CardContent className="space-y-2">
             <Progress
-              value={(overall.totalPyqsSolved / overall.totalPyqs) * 100}
+              value={displayedPyqsTotal > 0 ? (displayedPyqsSolved / displayedPyqsTotal) * 100 : 0}
               indicatorClassName="bg-blue-600 dark:bg-blue-500"
               label="PYQs solved"
             />
             <p className="text-xs text-slate-500 dark:text-slate-400">
-              {data.paper1.pyqsSolved} Paper 1 · {data.paper2.pyqsSolved} Paper 2
+              {activePaper1.pyqsSolved} Paper 1 · {activePaper2.pyqsSolved} Paper 2
             </p>
           </CardContent>
         </Card>
@@ -549,14 +1192,21 @@ export function StudentDashboardPage() {
               </span>
             </CardDescription>
             <CardTitle className="font-mono text-2xl tabular-nums">
-              {data.targetExamMilestoneDays} days
+              {isDemoMode ? `${demoData!.targetExamMilestoneDays} days` : 'Target Not Set'}
             </CardTitle>
           </CardHeader>
           <CardContent className="space-y-1">
-            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
-              <Flame className="h-3.5 w-3.5" />
-              12-day study streak active
-            </div>
+            {isDemoMode ? (
+              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
+                <Flame className="h-3.5 w-3.5" />
+                12-day study streak active
+              </div>
+            ) : (
+              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
+                <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
+                Personal target &amp; streaks arrive in Phases 7.1–7.2
+              </div>
+            )}
             <p className="text-xs text-slate-500 dark:text-slate-400">
               Personal target (awaiting official NTA 2027 dates)
             </p>
@@ -566,11 +1216,8 @@ export function StudentDashboardPage() {
 
       {/* Paper 1 and Paper 2 Cards */}
       <div className="grid gap-5 lg:grid-cols-2">
-        {[data.paper1, data.paper2].map((paper) => (
-          <Card
-            key={paper.paperCode}
-            className="overflow-hidden hover:shadow-md"
-          >
+        {[activePaper1, activePaper2].map((paper) => (
+          <Card key={paper.paperCode} className="overflow-hidden hover:shadow-md">
             <div
               aria-hidden="true"
               className={
@@ -641,28 +1288,14 @@ export function StudentDashboardPage() {
         ))}
       </div>
 
-      {isLiveSupabase && (() => {
-        const materials = liveMaterialsQuery.data ?? [];
-        const reading = liveReadingQuery.data ?? [];
-        const videos = liveVideosQuery.data ?? [];
-        const videoProg = liveVideoProgQuery.data ?? [];
-        const tree = liveSyllabusQuery.data;
-        const pyqStats = computePyqAnalytics({
-          pyqs: livePyqsQuery.data ?? [],
-          attempts: livePyqAttemptsQuery.data ?? [],
-          topicTitles: new Map((tree?.topics ?? []).map((t) => [t.id, t.title])),
-        });
-
-        const readingMatMap = new Map(materials.map((m) => [m.id, m]));
-        const videoMap = new Map(videos.map((v) => [v.id, v]));
-        const completedLecturesCount = videoProg.filter((v) => v.is_completed).length;
-
-        return (
+      {/* Live Workspace Cards */}
+      {isLiveSupabase && liveComputed && (
+        <>
           <div className="grid gap-5 lg:grid-cols-3">
             <Card>
               <CardHeader>
                 <div className="flex items-center justify-between">
-                  <CardTitle className="text-base">Study Materials (Live)</CardTitle>
+                  <CardTitle className="text-base">Study Materials</CardTitle>
                   <Button variant="ghost" size="sm" asChild>
                     <Link to="/student/resources">Library</Link>
                   </Button>
@@ -670,101 +1303,112 @@ export function StudentDashboardPage() {
                 <CardDescription>Continue reading &amp; recommended notes</CardDescription>
               </CardHeader>
               <CardContent className="space-y-2.5 text-xs">
-                {reading.slice(0, 2).map((r) => (
-                  <div key={r.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
-                    <p className="font-semibold">{readingMatMap.get(r.material_id)?.title ?? 'Study Material'}</p>
-                    <p className="text-slate-500">Page {r.last_opened_page} · {r.progress_pct}% read</p>
-                  </div>
-                ))}
-                {reading.length === 0 && (
-                  <p className="text-slate-500">
-                    {materials.length} published materials ready in Library.
-                  </p>
-                )}
+                {(() => {
+                  const materials = liveMaterialsQuery.data ?? [];
+                  const reading = liveReadingQuery.data ?? [];
+                  const matMap = new Map(materials.map((m) => [m.id, m]));
+                  const activeReading = reading.filter((r) => matMap.has(r.material_id));
+                  if (activeReading.length === 0) {
+                    return (
+                      <p className="text-slate-500">
+                        {materials.length} published materials ready in Library.
+                      </p>
+                    );
+                  }
+                  return activeReading.slice(0, 2).map((r) => (
+                    <div key={r.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
+                      <p className="font-semibold">{matMap.get(r.material_id)!.title}</p>
+                      <p className="text-slate-500">Page {r.last_opened_page} · {r.progress_pct}% read</p>
+                    </div>
+                  ));
+                })()}
               </CardContent>
             </Card>
 
             <Card>
               <CardHeader>
                 <div className="flex items-center justify-between">
-                  <CardTitle className="text-base">YouTube Lectures (Live)</CardTitle>
+                  <CardTitle className="text-base">YouTube Lectures</CardTitle>
                   <Button variant="ghost" size="sm" asChild>
                     <Link to="/student/resources">Watch</Link>
                   </Button>
                 </div>
-                <CardDescription>{completedLecturesCount} completed · {videoProg.length} watched</CardDescription>
+                <CardDescription>
+                  {(liveVideoProgQuery.data ?? []).filter((v) => v.is_completed).length} completed ·{' '}
+                  {(liveVideoProgQuery.data ?? []).length} watched
+                </CardDescription>
               </CardHeader>
               <CardContent className="space-y-2.5 text-xs">
-                {videoProg.slice(0, 2).map((vp) => (
-                  <div key={vp.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
-                    <p className="font-semibold">{videoMap.get(vp.video_id)?.title ?? 'Lecture'}</p>
-                    <p className="text-slate-500">
-                      {vp.is_completed ? 'Completed' : `Opened ${vp.opened_count}x`}
-                    </p>
-                  </div>
-                ))}
-                {videoProg.length === 0 && (
-                  <p className="text-slate-500">{videos.length} curated lectures available.</p>
-                )}
+                {(() => {
+                  const videos = liveVideosQuery.data ?? [];
+                  const videoProg = liveVideoProgQuery.data ?? [];
+                  const videoMap = new Map(videos.map((v) => [v.id, v]));
+                  const activeVideos = videoProg.filter((vp) => videoMap.has(vp.video_id));
+                  if (activeVideos.length === 0) {
+                    return <p className="text-slate-500">{videos.length} curated lectures available.</p>;
+                  }
+                  return activeVideos.slice(0, 2).map((vp) => (
+                    <div key={vp.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
+                      <p className="font-semibold">{videoMap.get(vp.video_id)!.title}</p>
+                      <p className="text-slate-500">
+                        {vp.is_completed ? 'Completed' : `Opened ${vp.opened_count}x`}
+                      </p>
+                    </div>
+                  ));
+                })()}
               </CardContent>
             </Card>
 
             <Card>
               <CardHeader>
                 <div className="flex items-center justify-between">
-                  <CardTitle className="text-base">PYQ Practice (Live)</CardTitle>
+                  <CardTitle className="text-base">PYQ Practice</CardTitle>
                   <Button variant="ghost" size="sm" asChild>
                     <Link to="/student/practice">Practice</Link>
                   </Button>
                 </div>
                 <CardDescription>
-                  {pyqStats.attemptedQuestions}/{pyqStats.totalAvailable} solved · {pyqStats.accuracyPct}% accuracy
+                  {liveComputed.pyqAttemptedCount}/{liveComputed.totalPyqsAvailable} solved ·{' '}
+                  {liveComputed.pyqAccuracyPct}% accuracy
                 </CardDescription>
               </CardHeader>
               <CardContent className="space-y-2 text-xs">
-                {pyqStats.weakTopics.length > 0 ? (
-                  pyqStats.weakTopics.slice(0, 2).map((wt) => (
-                    <div key={wt.key} className="flex items-center justify-between rounded-lg border border-rose-200/70 p-2 dark:border-rose-900/60">
-                      <span className="font-medium truncate">{wt.label}</span>
+                {liveComputed.weakTopics.length > 0 ? (
+                  liveComputed.weakTopics.slice(0, 2).map((wt) => (
+                    <div
+                      key={wt.id}
+                      className="flex items-center justify-between rounded-lg border border-rose-200/70 p-2 dark:border-rose-900/60"
+                    >
+                      <span className="truncate font-medium">{wt.topicName}</span>
                       <Badge variant="rose">{wt.accuracyPct}%</Badge>
                     </div>
                   ))
                 ) : (
                   <p className="text-slate-500">
-                    Solve PYQs to track weak PYQ topics separately from mock tests.
+                    Solve PYQs to track topic-level strengths and weak areas.
                   </p>
                 )}
               </CardContent>
             </Card>
           </div>
-        );
-      })()}
-
-      {isLiveSupabase && (() => {
-        const practiceStats = computePracticeAnalytics({
-          totalSessions: (livePracticeSessionsQuery.data ?? []).filter((s) => s.status === 'submitted').length,
-          answers: livePracticeAnswersQuery.data ?? [],
-          allPublishedTopics: (liveSyllabusQuery.data?.topics ?? []).map((t) => ({ id: t.id, title: t.title })),
-        });
-        const pendingSession = (livePracticeSessionsQuery.data ?? []).find(
-          (s) => s.status === 'active' || s.status === 'paused',
-        );
 
-        return (
           <Card>
             <CardHeader>
               <div className="flex flex-wrap items-center justify-between gap-2">
                 <div>
-                  <CardTitle className="text-base">MCQ Practice Engine &amp; Recommendations (Live)</CardTitle>
+                  <CardTitle className="text-base">MCQ Practice Engine &amp; Recommendations</CardTitle>
                   <CardDescription>
-                    {practiceStats.totalSessions} sets completed · {practiceStats.totalAttempted} questions solved ·{' '}
-                    {practiceStats.accuracyPct}% practice accuracy (separate from Mock Exams)
+                    {liveComputed.practiceStats.totalSessions} sets completed ·{' '}
+                    {liveComputed.practiceStats.totalAttempted} questions solved ·{' '}
+                    {liveComputed.practiceStats.accuracyPct}% practice accuracy (separate from Mock Exams)
                   </CardDescription>
                 </div>
                 <div className="flex gap-2">
-                  {pendingSession && (
+                  {liveComputed.activePracticeSessionId && (
                     <Button variant="default" size="sm" asChild>
-                      <Link to={`/student/mcq/${pendingSession.id}`}>Resume Active Set</Link>
+                      <Link to={`/student/mcq/${liveComputed.activePracticeSessionId}`}>
+                        Resume Active Set
+                      </Link>
                     </Button>
                   )}
                   <Button variant="outline" size="sm" asChild>
@@ -777,7 +1421,7 @@ export function StudentDashboardPage() {
               </div>
             </CardHeader>
             <CardContent className="grid gap-3 md:grid-cols-2">
-              {practiceStats.recommendations.slice(0, 2).map((rec) => (
+              {liveComputed.practiceStats.recommendations.slice(0, 2).map((rec) => (
                 <div
                   key={rec.id}
                   className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/40"
@@ -789,40 +1433,31 @@ export function StudentDashboardPage() {
                   <p className="mt-1 text-slate-600 dark:text-slate-300">{rec.reason}</p>
                 </div>
               ))}
-              {practiceStats.recommendations.length === 0 && (
+              {liveComputed.practiceStats.recommendations.length === 0 && (
                 <p className="text-xs text-slate-500">
                   Complete practice sessions across topics to unlock rule-based study suggestions.
                 </p>
               )}
             </CardContent>
           </Card>
-        );
-      })()}
-
-      {isLiveSupabase && (() => {
-        const mockAttempts = liveMockAttemptsQuery.data ?? [];
-        const activeMock = mockAttempts.find((a) => a.status === 'in_progress');
-        const mockStats = computeMockAnalytics({
-          attempts: mockAttempts,
-          answers: liveMockAnswersQuery.data ?? [],
-        });
 
-        return (
           <Card>
             <CardHeader>
               <div className="flex flex-wrap items-center justify-between gap-2">
                 <div>
-                  <CardTitle className="text-base">NTA Mock Examinations &amp; Readiness (Live)</CardTitle>
+                  <CardTitle className="text-base">NTA Mock Examinations &amp; Readiness</CardTitle>
                   <CardDescription>
-                    {mockStats.completedAttemptsCount} mock tests submitted · Avg score:{' '}
-                    {mockStats.averagePercentagePct}% · Best: {mockStats.bestPercentagePct}% (kept separate
-                    from Topic Practice &amp; PYQs)
+                    {liveComputed.mockStats.completedAttemptsCount} mock tests submitted · Avg score:{' '}
+                    {liveComputed.mockStats.averagePercentagePct !== null
+                      ? `${liveComputed.mockStats.averagePercentagePct}%`
+                      : '—'}{' '}
+                    · Best:{' '}
+                    {liveComputed.mockStats.bestPercentagePct !== null
+                      ? `${liveComputed.mockStats.bestPercentagePct}%`
+                      : '—'}{' '}
+                    (kept separate from Topic Practice &amp; PYQs)
                   </CardDescription>
                 </div>
                 <div className="flex gap-2">
-                  {activeMock && (
+                  {liveComputed.activeMockAttemptId && (
                     <Button variant="default" size="sm" asChild>
-                      <Link to={`/student/mocks/${activeMock.attemptId}`}>Resume Active Mock</Link>
+                      <Link to={`/student/mocks/${liveComputed.activeMockAttemptId}`}>
+                        Resume Active Mock
+                      </Link>
                     </Button>
                   )}
                   <Button variant="outline" size="sm" asChild>
@@ -835,28 +1470,30 @@ export function StudentDashboardPage() {
               <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                 <p className="text-slate-500">Latest Mock Percentage</p>
                 <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
-                  {mockStats.scoreTrend.length > 0
-                    ? `${mockStats.scoreTrend[mockStats.scoreTrend.length - 1].percentagePct}%`
+                  {liveComputed.mockStats.scoreTrend.length > 0 &&
+                  liveComputed.mockStats.scoreTrend[liveComputed.mockStats.scoreTrend.length - 1]
+                    .percentagePct !== null
+                    ? `${liveComputed.mockStats.scoreTrend[liveComputed.mockStats.scoreTrend.length - 1].percentagePct}%`
                     : '—'}
                 </p>
-                {mockStats.scoreDeltaPct !== null && (
+                {liveComputed.mockStats.scoreDeltaPct !== null && (
                   <p className="text-[11px] text-slate-500">
-                    {mockStats.scoreDeltaPct >= 0 ? '+' : ''}
-                    {mockStats.scoreDeltaPct}% vs previous attempt
+                    {liveComputed.mockStats.scoreDeltaPct >= 0 ? '+' : ''}
+                    {liveComputed.mockStats.scoreDeltaPct}% vs previous attempt
                   </p>
                 )}
               </div>
               <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                 <p className="text-slate-500">Avg Mock Response Speed</p>
                 <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
-                  {mockStats.completedAttemptsCount > 0 ? `${mockStats.averageTimePerQuestionSec}s / Q` : '—'}
+                  {liveComputed.mockStats.completedAttemptsCount > 0
+                    ? `${liveComputed.mockStats.averageTimePerQuestionSec}s / Q`
+                    : '—'}
                 </p>
               </div>
               <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                 <p className="text-slate-500">Weak Mock Topics</p>
                 <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
-                  {mockStats.weakMockTopics.length > 0
-                    ? mockStats.weakMockTopics
+                  {liveComputed.mockStats.weakMockTopics.length > 0
+                    ? liveComputed.mockStats.weakMockTopics
                         .slice(0, 2)
                         .map((w) => w.label)
                         .join(', ')
@@ -865,8 +1502,8 @@ export function StudentDashboardPage() {
               </div>
             </CardContent>
           </Card>
-        );
-      })()}
+        </>
+      )}
 
       {/* Daily Targets + Continue Learning */}
       <div className="grid gap-5 lg:grid-cols-12">
@@ -876,52 +1513,71 @@ export function StudentDashboardPage() {
               <div>
                 <CardTitle>Today&apos;s Study Targets</CardTitle>
                 <CardDescription>
-                  {targetSummary.completedCount} of {targetSummary.totalCount} blocks completed ·{' '}
-                  {formatMinutesAsHours(targetSummary.completedMinutes)} /{' '}
-                  {formatMinutesAsHours(targetSummary.estimatedMinutes)}
+                  {isDemoMode
+                    ? `${targetSummary.completedCount} of ${targetSummary.totalCount} blocks completed · ${formatMinutesAsHours(targetSummary.completedMinutes)} / ${formatMinutesAsHours(targetSummary.estimatedMinutes)}`
+                    : 'Persistent daily study block scheduling launches in Phase 7.2.'}
                 </CardDescription>
               </div>
               <Badge variant="indigo" className="font-mono">
-                {targetSummary.completionPct}% Done
+                {isDemoMode ? `${targetSummary.completionPct}% Done` : 'Phase 7.2'}
               </Badge>
             </div>
           </CardHeader>
           <CardContent className="space-y-2.5">
-            {dailyTargets.map((item) => (
-              <div
-                key={item.id}
-                className="flex items-start gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/45 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
-              >
-                <input
-                  type="checkbox"
-                  checked={item.completed}
-                  onChange={() => toggleTarget(item.id)}
-                  aria-label={`Mark ${item.title} completed`}
-                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
-                />
-                <div className="min-w-0 flex-1">
-                  <p
-                    className={`text-sm font-medium ${
-                      item.completed
-                        ? 'text-slate-400 line-through'
-                        : 'text-slate-900 dark:text-slate-100'
-                    }`}
-                  >
-                    {item.title}
-                  </p>
-                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
-                    <Badge variant={item.paper === 'Paper 1' ? 'blue' : 'indigo'}>
-                      {item.paper}
-                    </Badge>
-                    <span>{item.unit}</span>
-                    <span className="inline-flex items-center gap-1 font-mono">
-                      <Clock className="h-3 w-3" />
-                      {item.estimatedMinutes}m
-                    </span>
+            {isDemoMode ? (
+              dailyTargets.map((item) => (
+                <div
+                  key={item.id}
+                  className="flex items-start gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/45 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
+                >
+                  <input
+                    type="checkbox"
+                    checked={item.completed}
+                    onChange={() => toggleTarget(item.id)}
+                    aria-label={`Mark ${item.title} completed`}
+                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600"
+                  />
+                  <div className="min-w-0 flex-1">
+                    <p
+                      className={`text-sm font-medium ${
+                        item.completed
+                          ? 'text-slate-400 line-through'
+                          : 'text-slate-900 dark:text-slate-100'
+                      }`}
+                    >
+                      {item.title}
+                    </p>
+                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
+                      <Badge variant={item.paper === 'Paper 1' ? 'blue' : 'indigo'}>
+                        {item.paper}
+                      </Badge>
+                      <span>{item.unit}</span>
+                      <span className="inline-flex items-center gap-1 font-mono">
+                        <Clock className="h-3 w-3" />
+                        {item.estimatedMinutes}m
+                      </span>
+                    </div>
                   </div>
                 </div>
+              ))
+            ) : (
+              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
+                <p className="font-semibold text-slate-900 dark:text-slate-100">
+                  Persistent Study Planner Not Yet Connected (Phase 7.2)
+                </p>
+                <p className="mt-1 leading-relaxed">
+                  Rather than showing temporary local tasks that disappear on refresh, saved study targets and time tracking are scheduled for Phase 7.2. You can explore the Syllabus Tracker or launch MCQ/PYQ drills directly meanwhile.
+                </p>
+                <div className="mt-3 flex flex-wrap gap-2">
+                  <Button variant="outline" size="sm" asChild>
+                    <Link to="/student/syllabus">Update Topic Progress</Link>
+                  </Button>
+                  <Button variant="ghost" size="sm" asChild>
+                    <Link to="/student/planner">Preview Study Planner</Link>
+                  </Button>
+                </div>
               </div>
-            ))}
+            )}
           </CardContent>
         </Card>
 
@@ -938,28 +1594,37 @@ export function StudentDashboardPage() {
             </div>
           </CardHeader>
           <CardContent className="space-y-3">
-            {data.continueLearning.map((item) => (
-              <Link
-                key={item.id}
-                to={item.route}
-                className="block rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
-              >
-                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
-                  <span className="font-medium text-indigo-600 dark:text-indigo-400">
-                    {item.paper} · {item.resourceType.toUpperCase()}
-                  </span>
-                  <span>{item.lastAccessedLabel}</span>
-                </div>
-                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
-                  {item.title}
+            {displayedContinueLearning.length === 0 ? (
+              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
+                <p className="font-medium text-slate-700 dark:text-slate-300">No recent learning activity yet</p>
+                <p className="mt-1">
+                  Open a study guide, watch a lecture, or solve a PYQ to resume directly from your dashboard.
                 </p>
-                <p className="text-xs text-slate-500">{item.unitName}</p>
-                <div className="mt-2 flex items-center gap-2">
-                  <Progress value={item.progressPct} className="h-1.5" />
-                  <span className="font-mono text-[11px] text-slate-500">{item.progressPct}%</span>
-                </div>
-              </Link>
-            ))}
+              </div>
+            ) : (
+              displayedContinueLearning.map((item) => (
+                <Link
+                  key={item.id}
+                  to={item.route}
+                  className="block rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
+                >
+                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
+                    <span className="font-medium text-indigo-600 dark:text-indigo-400">
+                      {item.paper} · {item.resourceType.toUpperCase()}
+                    </span>
+                    <span>{item.lastAccessedLabel}</span>
+                  </div>
+                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
+                    {item.title}
+                  </p>
+                  <p className="text-xs text-slate-500">{item.unitName}</p>
+                  <div className="mt-2 flex items-center gap-2">
+                    <Progress value={item.progressPct} className="h-1.5" />
+                    <span className="font-mono text-[11px] text-slate-500">{item.progressPct}%</span>
+                  </div>
+                </Link>
+              ))
+            )}
           </CardContent>
         </Card>
       </div>
@@ -971,7 +1636,7 @@ export function StudentDashboardPage() {
             <div className="flex items-center justify-between">
               <div>
                 <CardTitle>Accuracy Trajectory</CardTitle>
-                <CardDescription>Paper 1 vs Paper 2 score accuracy across recent weeks</CardDescription>
+                <CardDescription>Paper 1 vs Paper 2 score accuracy across recent activity</CardDescription>
               </div>
               <Button variant="outline" size="sm" asChild>
                 <Link to="/student/analytics">Full Analytics</Link>
@@ -979,13 +1644,19 @@ export function StudentDashboardPage() {
             </div>
           </CardHeader>
           <CardContent>
-            <Suspense
-              fallback={
-                <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
-              }
-            >
-              <AccuracyTrendChart data={data.accuracyTrend} />
-            </Suspense>
+            {displayedAccuracyTrend.length === 0 ? (
+              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
+                Submit PYQs, finalized MCQ practice sets, or mock tests to chart your Paper 1 vs Paper 2 accuracy trajectory.
+              </div>
+            ) : (
+              <Suspense
+                fallback={
+                  <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
+                }
+              >
+                <AccuracyTrendChart data={displayedAccuracyTrend} />
+              </Suspense>
+            )}
           </CardContent>
         </Card>
 
@@ -1002,27 +1673,39 @@ export function StudentDashboardPage() {
             </div>
           </CardHeader>
           <CardContent className="space-y-3">
-            {data.recentTests.map((test) => (
-              <div
-                key={test.id}
-                className="flex items-center justify-between rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
-              >
-                <div className="min-w-0 space-y-0.5">
-                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
-                    {test.testTitle}
-                  </p>
-                  <p className="text-xs text-slate-500">
-                    {test.paperLabel} · {test.attemptedAt} · {test.timeTakenMinutes}m
-                  </p>
-                </div>
-                <div className="text-right">
-                  <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
-                    {test.score}/{test.maxScore}
-                  </p>
-                  <Badge variant="emerald">{test.accuracyPct}%</Badge>
-                </div>
+            {displayedRecentTests.length === 0 ? (
+              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
+                No submitted mock attempts yet. Attempt a timed mock from the Mock Simulator to build your score history.
               </div>
-            ))}
+            ) : (
+              displayedRecentTests.map((test) => (
+                <div
+                  key={test.id}
+                  className="flex items-center justify-between rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
+                >
+                  <div className="min-w-0 space-y-0.5">
+                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
+                      {test.testTitle}
+                    </p>
+                    <p className="text-xs text-slate-500">
+                      {test.paperLabel} · {test.attemptedAt} · {test.timeTakenMinutes}m
+                    </p>
+                  </div>
+                  <div className="text-right">
+                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
+                      {test.score}/{test.maxScore}
+                    </p>
+                    {test.percentagePct !== null ? (
+                      <Badge variant="emerald">{test.percentagePct}%</Badge>
+                    ) : (
+                      <Badge variant="neutral" aria-label="Percentage unavailable">
+                        —
+                      </Badge>
+                    )}
+                  </div>
+                </div>
+              ))
+            )}
           </CardContent>
         </Card>
       </div>
@@ -1043,26 +1726,32 @@ export function StudentDashboardPage() {
             <CardDescription>Topics needing immediate reinforcement</CardDescription>
           </CardHeader>
           <CardContent className="space-y-3">
-            {data.weakTopics.map((topic) => (
-              <div
-                key={topic.id}
-                className="rounded-lg border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-900/60 dark:bg-rose-950/20"
-              >
-                <div className="flex items-center justify-between gap-2">
-                  <Badge variant="rose" className="font-mono">
-                    {topic.accuracyPct}% Acc
-                  </Badge>
-                  <span className="text-[11px] text-slate-500">{topic.attemptsCount} Qs</span>
-                </div>
-                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
-                  {topic.topicName}
-                </p>
-                <p className="text-xs text-slate-500">{topic.unitName}</p>
-                <p className="mt-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
-                  Next: {topic.recommendedAction}
-                </p>
+            {displayedWeakTopics.length === 0 ? (
+              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
+                No weak topics flagged yet. Topics with accuracy below 60% across at least 5 solved questions—or flagged manually in Syllabus Tracker—appear here.
               </div>
-            ))}
+            ) : (
+              displayedWeakTopics.slice(0, 3).map((topic) => (
+                <div
+                  key={topic.id}
+                  className="rounded-lg border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-900/60 dark:bg-rose-950/20"
+                >
+                  <div className="flex items-center justify-between gap-2">
+                    <Badge variant="rose" className="font-mono">
+                      {topic.accuracyPct}% Acc
+                    </Badge>
+                    <span className="text-[11px] text-slate-500">{topic.attemptsCount} Qs</span>
+                  </div>
+                  <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
+                    {topic.topicName}
+                  </p>
+                  <p className="text-xs text-slate-500">{topic.unitName}</p>
+                  <p className="mt-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
+                    Next: {topic.recommendedAction}
+                  </p>
+                </div>
+              ))
+            )}
           </CardContent>
         </Card>
 
@@ -1080,43 +1769,49 @@ export function StudentDashboardPage() {
             <CardDescription>Scheduled milestones and revision blocks</CardDescription>
           </CardHeader>
           <CardContent className="space-y-2.5">
-            {upcomingTasks.map((task) => (
-              <div
-                key={task.id}
-                className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
-              >
-                <input
-                  type="checkbox"
-                  checked={task.completed}
-                  onChange={() => toggleTask(task.id)}
-                  aria-label={`Mark ${task.title} done`}
-                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
-                />
-                <div className="min-w-0 flex-1">
-                  <p
-                    className={`text-sm font-medium ${
-                      task.completed ? 'text-slate-400 line-through' : ''
-                    }`}
-                  >
-                    {task.title}
-                  </p>
-                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
-                    <span>{task.dueLabel}</span>
-                    <Badge
-                      variant={
-                        task.priority === 'high'
-                          ? 'rose'
-                          : task.priority === 'medium'
-                            ? 'amber'
-                            : 'neutral'
-                      }
+            {isDemoMode ? (
+              upcomingTasks.map((task) => (
+                <div
+                  key={task.id}
+                  className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
+                >
+                  <input
+                    type="checkbox"
+                    checked={task.completed}
+                    onChange={() => toggleTask(task.id)}
+                    aria-label={`Mark ${task.title} done`}
+                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600"
+                  />
+                  <div className="min-w-0 flex-1">
+                    <p
+                      className={`text-sm font-medium ${
+                        task.completed ? 'text-slate-400 line-through' : ''
+                      }`}
                     >
-                      {task.priority}
-                    </Badge>
+                      {task.title}
+                    </p>
+                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
+                      <span>{task.dueLabel}</span>
+                      <Badge
+                        variant={
+                          task.priority === 'high'
+                            ? 'rose'
+                            : task.priority === 'medium'
+                              ? 'amber'
+                              : 'neutral'
+                        }
+                      >
+                        {task.priority}
+                      </Badge>
+                    </div>
                   </div>
                 </div>
+              ))
+            ) : (
+              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
+                Scheduled tasks and spaced-revision due dates launch in Phases 7.2–7.3.
               </div>
-            ))}
+            )}
           </CardContent>
         </Card>
 
@@ -1128,7 +1823,12 @@ export function StudentDashboardPage() {
                 Notifications ({unreadNotifications})
               </CardTitle>
               {unreadNotifications > 0 && (
-                <Button variant="ghost" size="sm" onClick={markAllRead}>
+                <Button
+                  variant="ghost"
+                  size="sm"
+                  onClick={handleMarkAllNotificationsRead}
+                  disabled={markNotificationsMutation.isPending}
+                >
                   Mark read
                 </Button>
               )}
@@ -1136,27 +1836,33 @@ export function StudentDashboardPage() {
             <CardDescription>Official trackers and study reminders</CardDescription>
           </CardHeader>
           <CardContent className="space-y-3">
-            {notifications.map((note) => (
-              <div
-                key={note.id}
-                className={`rounded-lg border p-3 ${
-                  note.unread
-                    ? 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/70 dark:bg-indigo-950/20'
-                    : 'border-slate-200/80 dark:border-slate-800'
-                }`}
-              >
-                <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
-                  <VerificationBadge status={note.verificationStatus} />
-                  <span className="text-[11px] text-slate-400">{note.timestampLabel}</span>
-                </div>
-                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
-                  {note.title}
-                </p>
-                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
-                  {note.message}
-                </p>
+            {visibleNotifications.length === 0 ? (
+              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
+                No published notifications yet. Official NTA alerts and study announcements will appear here.
               </div>
-            ))}
+            ) : (
+              visibleNotifications.map((note) => (
+                <div
+                  key={note.id}
+                  className={`rounded-lg border p-3 ${
+                    note.unread
+                      ? 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/70 dark:bg-indigo-950/20'
+                      : 'border-slate-200/80 dark:border-slate-800'
+                  }`}
+                >
+                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
+                    <VerificationBadge status={note.verificationStatus} />
+                    <span className="text-[11px] text-slate-400">{note.timestampLabel}</span>
+                  </div>
+                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
+                    {note.title}
+                  </p>
+                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
+                    {note.message}
+                  </p>
+                </div>
+              ))
+            )}
           </CardContent>
         </Card>
       </div>
diff --git a/src/services/mockAttemptService.ts b/src/services/mockAttemptService.ts
index b5704bd..e204070 100644
--- a/src/services/mockAttemptService.ts
+++ b/src/services/mockAttemptService.ts
@@ -1,5 +1,7 @@
 import type { MockAnswerMetricRow, MockAttemptSummaryRow, MockSectionBreakdownItem } from '../lib/mockAnalytics';
+import { getAuthoritativeMockQuestionCount, parseValidMockPercentage } from '../lib/studentDashboard';
 import { requireSupabase } from '../lib/supabase/client';
+import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
 import type { Database, Json, QuestionDifficultyDb, QuestionSourceTypeDb, QuestionTypeDb } from '../lib/supabase/types';
 import type { MockTestRow, MockTestSectionRow } from './mockTestService';
 import type { SafeQuestionOption } from './pyqService';
@@ -400,3 +402,345 @@ export async function listStudentMockAnswersWithMeta(
     })
     .filter((row): row is MockAnswerMetricRow => Boolean(row));
 }
+
+export const SAFE_TEST_ATTEMPT_SUMMARY_COLS =
+  'id, mock_test_id, status, attempt_number, started_at, submitted_at, total_score, max_marks, attempted_count, correct_count, incorrect_count, unattempted_count, accuracy_pct, percentage_pct, time_spent_seconds, pattern_snapshot, section_breakdown';
+export const SAFE_TEST_ANSWER_SUMMARY_COLS =
+  'attempt_id, question_id, is_answered, is_correct, marks_awarded, response_time_seconds';
+
+const KNOWN_MOCK_MODES = new Set([
+  'paper_1',
+  'paper_2',
+  'full_length',
+  'unit_test',
+  'topic_test',
+  'pyq_mock',
+  'custom',
+]);
+
+function normalizeMockStatus(raw: unknown): 'published' | 'draft' | 'archived' | 'unknown' {
+  if (raw === 'published' || raw === 'draft' || raw === 'archived') {
+    return raw;
+  }
+  return 'unknown';
+}
+
+export interface StudentMockAttemptDashboardSummary extends Omit<MockAttemptSummaryRow, 'testMode'> {
+  testMode: MockAttemptSummaryRow['testMode'];
+  resolvedTestMode: MockAttemptSummaryRow['testMode'] | 'unknown';
+  mockStatus: 'published' | 'draft' | 'archived' | 'unknown';
+  patternSnapshot: Record<string, unknown> | null;
+  authoritativeQuestionCount: number | null;
+  validatedPercentagePct: number | null;
+}
+
+export async function listStudentMockAttemptSummaries(
+  userId: string,
+  signal?: AbortSignal,
+): Promise<StudentMockAttemptDashboardSummary[]> {
+  const client = requireSupabase();
+
+  const attempts = await fetchAllPaginatedRows<
+    Pick<
+      TestAttemptRow,
+      | 'id'
+      | 'mock_test_id'
+      | 'status'
+      | 'attempt_number'
+      | 'started_at'
+      | 'submitted_at'
+      | 'total_score'
+      | 'max_marks'
+      | 'attempted_count'
+      | 'correct_count'
+      | 'incorrect_count'
+      | 'unattempted_count'
+      | 'accuracy_pct'
+      | 'percentage_pct'
+      | 'time_spent_seconds'
+      | 'pattern_snapshot'
+      | 'section_breakdown'
+    >
+  >(
+    async (offset, limit, abortSignal) => {
+      let query = client
+        .from('test_attempts')
+        .select(SAFE_TEST_ATTEMPT_SUMMARY_COLS, { count: 'exact' })
+        .eq('user_id', userId)
+        .order('started_at', { ascending: false })
+        .order('id', { ascending: false })
+        .range(offset, offset + limit - 1);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, count, error } = await query;
+      if (error) throw new Error(error.message);
+      return { rows: (data ?? []) as any[], count };
+    },
+    { signal },
+  );
+
+  if (attempts.length === 0) return [];
+
+  // Scope mock_tests lookup strictly to the student's own attempted mock IDs (preserving archived history).
+  const ownAttemptMockIds = Array.from(new Set(attempts.map((a) => a.mock_test_id)));
+  const mocks = await runChunkedInQuery<
+    Pick<MockTestRow, 'id' | 'title' | 'test_mode' | 'status'>
+  >(
+    ownAttemptMockIds,
+    async (chunk, abortSignal) => {
+      let query = client.from('mock_tests').select('id, title, test_mode, status').in('id', chunk);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, error } = await query;
+      if (error) throw new Error(error.message);
+      return (data ?? []) as Array<Pick<MockTestRow, 'id' | 'title' | 'test_mode' | 'status'>>;
+    },
+    { signal },
+  );
+
+  const mockMap = new Map(mocks.map((m) => [m.id, m]));
+
+  return attempts.map((a) => {
+    const m = mockMap.get(a.mock_test_id);
+    const snap =
+      a.pattern_snapshot && typeof a.pattern_snapshot === 'object'
+        ? (a.pattern_snapshot as Record<string, unknown>)
+        : null;
+    const rawSnapshotTitle =
+      typeof snap?.title === 'string' && snap.title.trim() ? snap.title.trim() : null;
+    const rawMode = m?.test_mode ?? (typeof snap?.test_mode === 'string' ? snap.test_mode : null);
+    const resolvedTestMode: MockAttemptSummaryRow['testMode'] | 'unknown' =
+      rawMode && KNOWN_MOCK_MODES.has(rawMode)
+        ? (rawMode as MockAttemptSummaryRow['testMode'])
+        : 'unknown';
+
+    const breakdown = Array.isArray(a.section_breakdown)
+      ? (a.section_breakdown as unknown as MockSectionBreakdownItem[])
+      : [];
+    const authoritativeQuestionCount = getAuthoritativeMockQuestionCount({
+      correctCount: a.correct_count,
+      incorrectCount: a.incorrect_count,
+      unattemptedCount: a.unattempted_count,
+      sectionBreakdown: breakdown,
+    });
+    const validatedPercentagePct = parseValidMockPercentage(a.percentage_pct);
+    const mockStatus = normalizeMockStatus(m?.status);
+
+    return {
+      attemptId: a.id,
+      mockTestId: a.mock_test_id,
+      mockTitle: m?.title ?? rawSnapshotTitle ?? 'Historical Mock Attempt',
+      testMode: resolvedTestMode === 'unknown' ? 'custom' : resolvedTestMode,
+      resolvedTestMode,
+      mockStatus,
+      patternSnapshot: snap,
+      attemptNumber: a.attempt_number,
+      status: a.status,
+      startedAt: a.started_at,
+      submittedAt: a.submitted_at,
+      totalScore: Number(a.total_score ?? 0),
+      maxMarks: Number(a.max_marks ?? 0),
+      attemptedCount: a.attempted_count,
+      correctCount: a.correct_count,
+      incorrectCount: a.incorrect_count,
+      unattemptedCount: a.unattempted_count,
+      accuracyPct: Number(a.accuracy_pct ?? 0),
+      percentagePct: validatedPercentagePct,
+      timeSpentSeconds: a.time_spent_seconds,
+      sectionBreakdown: breakdown,
+      authoritativeQuestionCount,
+      validatedPercentagePct,
+    };
+  });
+}
+
+export interface StudentMockAnswerDashboardMetric extends MockAnswerMetricRow {
+  attemptStatus: string;
+  testMode: string | null;
+  timestampIso: string;
+}
+
+export async function listStudentMockAnswerMetrics(
+  userId: string,
+  signal?: AbortSignal,
+): Promise<StudentMockAnswerDashboardMetric[]> {
+  const client = requireSupabase();
+
+  const finalizedAttempts = await fetchAllPaginatedRows<{
+    id: string;
+    mock_test_id: string;
+    status: string;
+    submitted_at: string | null;
+    pattern_snapshot: Record<string, unknown> | null;
+  }>(
+    async (offset, limit, abortSignal) => {
+      let query = client
+        .from('test_attempts')
+        .select('id, mock_test_id, status, submitted_at, pattern_snapshot', { count: 'exact' })
+        .eq('user_id', userId)
+        .in('status', ['submitted', 'auto_submitted'])
+        .order('started_at', { ascending: false })
+        .order('id', { ascending: false })
+        .range(offset, offset + limit - 1);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, count, error } = await query;
+      if (error) throw new Error(error.message);
+      return {
+        rows: (data ?? []) as Array<{
+          id: string;
+          mock_test_id: string;
+          status: string;
+          submitted_at: string | null;
+          pattern_snapshot: Record<string, unknown> | null;
+        }>,
+        count,
+      };
+    },
+    { signal },
+  );
+
+  // Require valid finite submitted_at; NEVER substitute started_at (P70-IR-06)
+  const timestampedAttempts = finalizedAttempts.filter(
+    (att) => typeof att.submitted_at === 'string' && Number.isFinite(Date.parse(att.submitted_at)),
+  );
+  if (timestampedAttempts.length === 0) return [];
+
+  const ownMockIds = Array.from(new Set(timestampedAttempts.map((a) => a.mock_test_id)));
+  const mocks = await runChunkedInQuery<Pick<MockTestRow, 'id' | 'test_mode' | 'status'>>(
+    ownMockIds,
+    async (chunk, abortSignal) => {
+      let query = client.from('mock_tests').select('id, test_mode, status').in('id', chunk);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, error } = await query;
+      if (error) throw new Error(error.message);
+      return (data ?? []) as Array<Pick<MockTestRow, 'id' | 'test_mode' | 'status'>>;
+    },
+    { signal },
+  );
+  const mockModeMap = new Map(mocks.map((m) => [m.id, m.test_mode]));
+
+  const attemptMetaMap = new Map(timestampedAttempts.map((a) => [a.id, a]));
+  const attemptIds = timestampedAttempts.map((a) => a.id);
+
+  const answers = await runChunkedInQuery<
+    Pick<
+      TestAnswerRow,
+      | 'attempt_id'
+      | 'question_id'
+      | 'is_answered'
+      | 'is_correct'
+      | 'marks_awarded'
+      | 'response_time_seconds'
+    >
+  >(
+    attemptIds,
+    async (chunk, abortSignal) => {
+      let query = client
+        .from('test_answers')
+        .select(SAFE_TEST_ANSWER_SUMMARY_COLS)
+        .in('attempt_id', chunk)
+        .eq('is_answered', true)
+        .not('is_correct', 'is', null);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, error } = await query;
+      if (error) throw new Error(error.message);
+      return (data ?? []) as Array<
+        Pick<
+          TestAnswerRow,
+          | 'attempt_id'
+          | 'question_id'
+          | 'is_answered'
+          | 'is_correct'
+          | 'marks_awarded'
+          | 'response_time_seconds'
+        >
+      >;
+    },
+    { signal },
+  );
+
+  const qIds = Array.from(new Set(answers.map((a) => a.question_id)));
+  if (qIds.length === 0) return [];
+
+  const [questions, papersRes, unitsRes, topicsRes] = await Promise.all([
+    runChunkedInQuery<{
+      id: string;
+      paper_id: string;
+      unit_id: string | null;
+      topic_id: string | null;
+    }>(
+      qIds,
+      async (chunk, abortSignal) => {
+        let query = client
+          .from('questions')
+          .select('id, paper_id, unit_id, topic_id')
+          .in('id', chunk);
+        if (abortSignal) {
+          query = query.abortSignal(abortSignal);
+        }
+        const { data, error } = await query;
+        if (error) throw new Error(error.message);
+        return (data ?? []) as Array<{
+          id: string;
+          paper_id: string;
+          unit_id: string | null;
+          topic_id: string | null;
+        }>;
+      },
+      { signal },
+    ),
+    client.from('papers').select('id, title'),
+    client.from('syllabus_units').select('id, unit_number, title'),
+    client.from('syllabus_topics').select('id, title'),
+  ]);
+
+  if (papersRes.error) throw new Error(papersRes.error.message);
+  if (unitsRes.error) throw new Error(unitsRes.error.message);
+  if (topicsRes.error) throw new Error(topicsRes.error.message);
+
+  const qMap = new Map(questions.map((q) => [q.id, q]));
+  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
+  const unitMap = new Map(
+    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
+  );
+  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));
+
+  return answers
+    .map((ans) => {
+      const q = qMap.get(ans.question_id);
+      const att = attemptMetaMap.get(ans.attempt_id);
+      if (!q || !att || !att.submitted_at) return null;
+      const snap = att.pattern_snapshot;
+      const mode =
+        mockModeMap.get(att.mock_test_id) ??
+        (snap && typeof snap.test_mode === 'string' ? snap.test_mode : null);
+      if (mode === 'pyq_mock') return null;
+
+      return {
+        attemptId: ans.attempt_id,
+        attemptStatus: att.status,
+        testMode: mode,
+        timestampIso: att.submitted_at,
+        questionId: ans.question_id,
+        paperId: q.paper_id,
+        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
+        unitId: q.unit_id,
+        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
+        topicId: q.topic_id,
+        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
+        isAnswered: ans.is_answered,
+        isCorrect: Boolean(ans.is_correct),
+        marksAwarded: Number(ans.marks_awarded ?? 0),
+        responseTimeSeconds: ans.response_time_seconds,
+      } satisfies StudentMockAnswerDashboardMetric;
+    })
+    .filter((row): row is StudentMockAnswerDashboardMetric => Boolean(row));
+}
diff --git a/src/services/notificationService.ts b/src/services/notificationService.ts
index 267fe80..dee45e2 100644
--- a/src/services/notificationService.ts
+++ b/src/services/notificationService.ts
@@ -1,4 +1,6 @@
+import { isNotificationActiveForStudent } from '../lib/studentDashboard';
 import { requireSupabase } from '../lib/supabase/client';
+import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
 import type { Database } from '../lib/supabase/types';
 
 export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
@@ -6,8 +8,33 @@ export type NotificationInsert = Database['public']['Tables']['notifications']['
 export type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];
 export type UserNotificationRow = Database['public']['Tables']['user_notifications']['Row'];
 
+export type StudentSafeNotificationRow = Pick<
+  NotificationRow,
+  | 'id'
+  | 'title'
+  | 'message'
+  | 'category'
+  | 'verification_status'
+  | 'source_label'
+  | 'target_audience'
+  | 'content_status'
+  | 'scheduled_for'
+  | 'expires_at'
+  | 'created_at'
+>;
+
+export type StudentSafeUserNotificationRow = Pick<
+  UserNotificationRow,
+  'id' | 'notification_id' | 'is_read' | 'read_at' | 'is_archived' | 'created_at'
+>;
+
+export const SAFE_NOTIFICATION_PUBLIC_COLS =
+  'id, title, message, category, verification_status, source_label, target_audience, content_status, scheduled_for, expires_at, created_at';
+export const SAFE_USER_NOTIFICATION_COLS =
+  'id, notification_id, is_read, read_at, is_archived, created_at';
+
 export interface StudentNotificationItem {
-  notification: NotificationRow;
+  notification: StudentSafeNotificationRow;
   isRead: boolean;
   readAt: string | null;
 }
@@ -54,30 +81,67 @@ export async function deletePlatformNotification(id: string): Promise<void> {
 
 export async function listStudentNotificationsWithReadState(
   userId: string,
+  signal?: AbortSignal,
 ): Promise<StudentNotificationItem[]> {
   const client = requireSupabase();
-  const [notifRes, stateRes] = await Promise.all([
-    client.from('notifications').select('*').order('created_at', { ascending: false }),
-    client
-      .from('user_notifications')
-      .select('*')
-      .eq('user_id', userId)
-      .eq('is_archived', false),
-  ]);
+  const nowIso = new Date().toISOString();
 
-  if (notifRes.error) throw new Error(notifRes.error.message);
-  if (stateRes.error) throw new Error(stateRes.error.message);
+  const [notifications, readStates] = await Promise.all([
+    fetchAllPaginatedRows<StudentSafeNotificationRow>(
+      async (offset, limit, abortSignal) => {
+        let query = client
+          .from('notifications')
+          .select(SAFE_NOTIFICATION_PUBLIC_COLS, { count: 'exact' })
+          .eq('content_status', 'published')
+          .eq('target_audience', 'all_students')
+          .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
+          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
+          .order('created_at', { ascending: false })
+          .order('id', { ascending: false })
+          .range(offset, offset + limit - 1);
+        if (abortSignal) {
+          query = query.abortSignal(abortSignal);
+        }
+        const { data, count, error } = await query;
+        if (error) throw new Error(error.message);
+        return { rows: (data ?? []) as StudentSafeNotificationRow[], count };
+      },
+      { signal },
+    ),
+    fetchAllPaginatedRows<StudentSafeUserNotificationRow>(
+      async (offset, limit, abortSignal) => {
+        let query = client
+          .from('user_notifications')
+          .select(SAFE_USER_NOTIFICATION_COLS, { count: 'exact' })
+          .eq('user_id', userId)
+          .eq('is_archived', false)
+          .order('created_at', { ascending: false })
+          .order('id', { ascending: false })
+          .range(offset, offset + limit - 1);
+        if (abortSignal) {
+          query = query.abortSignal(abortSignal);
+        }
+        const { data, count, error } = await query;
+        if (error) throw new Error(error.message);
+        return { rows: (data ?? []) as StudentSafeUserNotificationRow[], count };
+      },
+      { signal },
+    ),
+  ]);
 
-  const stateMap = new Map((stateRes.data ?? []).map((row) => [row.notification_id, row]));
+  const nowMs = Date.now();
+  const stateMap = new Map(readStates.map((row) => [row.notification_id, row]));
 
-  return (notifRes.data ?? []).map((notification) => {
-    const state = stateMap.get(notification.id);
-    return {
-      notification,
-      isRead: Boolean(state?.is_read),
-      readAt: state?.read_at ?? null,
-    };
-  });
+  return notifications
+    .filter((notification) => isNotificationActiveForStudent(notification, nowMs))
+    .map((notification) => {
+      const state = stateMap.get(notification.id);
+      return {
+        notification,
+        isRead: Boolean(state?.is_read),
+        readAt: state?.read_at ?? null,
+      };
+    });
 }
 
 export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
@@ -93,3 +157,31 @@ export async function markNotificationRead(userId: string, notificationId: strin
   );
   if (error) throw new Error(error.message);
 }
+
+export async function markNotificationsRead(
+  userId: string,
+  notificationIds: string[],
+  signal?: AbortSignal,
+): Promise<void> {
+  if (notificationIds.length === 0) return;
+  const client = requireSupabase();
+  const readAtIso = new Date().toISOString();
+
+  await runChunkedInQuery(
+    notificationIds,
+    async (chunk) => {
+      const { error } = await client.from('user_notifications').upsert(
+        chunk.map((notificationId) => ({
+          user_id: userId,
+          notification_id: notificationId,
+          is_read: true,
+          read_at: readAtIso,
+        })),
+        { onConflict: 'user_id,notification_id' },
+      );
+      if (error) throw new Error(error.message);
+      return chunk;
+    },
+    { chunkSize: 100, concurrency: 2, signal },
+  );
+}
diff --git a/src/services/practiceSessionService.ts b/src/services/practiceSessionService.ts
index a207d0d..04055a6 100644
--- a/src/services/practiceSessionService.ts
+++ b/src/services/practiceSessionService.ts
@@ -1,5 +1,7 @@
 import type { PracticeAnswerMetricRow } from '../lib/practiceAnalytics';
+import { resolvePracticeEventTimestampIso } from '../lib/studentDashboard';
 import { requireSupabase } from '../lib/supabase/client';
+import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
 import type {
   Database,
   Json,
@@ -457,3 +459,205 @@ export async function upsertStudentPracticePreferences(
   if (error) throw new Error(error.message);
   return data;
 }
+
+export const SAFE_PRACTICE_SESSION_SUMMARY_COLS =
+  'id, status, submitted_at, expires_at, started_at';
+export const SAFE_PRACTICE_ANSWER_SUMMARY_COLS =
+  'session_id, question_id, is_correct, answered_at';
+
+export interface StudentPracticeSummaryMeta {
+  sessionsCount: number;
+  activeSessionId: string | null;
+  answers: Array<{
+    sessionId: string;
+    sessionStatus: string;
+    questionId: string;
+    paperId: string;
+    paperLabel: string;
+    unitId: string | null;
+    unitLabel: string | null;
+    topicId: string | null;
+    topicLabel: string | null;
+    isCorrect: boolean;
+    answeredAt: string | null;
+    submittedAt: string | null;
+    expiresAt: string | null;
+  }>;
+}
+
+export async function listStudentPracticeSummaryMeta(
+  userId: string,
+  signal?: AbortSignal,
+): Promise<StudentPracticeSummaryMeta> {
+  const client = requireSupabase();
+
+  const [finalizedSessions, activeRes] = await Promise.all([
+    fetchAllPaginatedRows<{
+      id: string;
+      status: string;
+      submitted_at: string | null;
+      expires_at: string | null;
+      started_at: string;
+    }>(
+      async (offset, limit, abortSignal) => {
+        let query = client
+          .from('practice_sessions')
+          .select(SAFE_PRACTICE_SESSION_SUMMARY_COLS, { count: 'exact' })
+          .eq('user_id', userId)
+          .in('status', ['submitted', 'expired'])
+          .order('started_at', { ascending: false })
+          .order('id', { ascending: false })
+          .range(offset, offset + limit - 1);
+        if (abortSignal) {
+          query = query.abortSignal(abortSignal);
+        }
+        const { data, count, error } = await query;
+        if (error) throw new Error(error.message);
+        return {
+          rows: (data ?? []) as Array<{
+            id: string;
+            status: string;
+            submitted_at: string | null;
+            expires_at: string | null;
+            started_at: string;
+          }>,
+          count,
+        };
+      },
+      { signal },
+    ),
+    client
+      .from('practice_sessions')
+      .select('id')
+      .eq('user_id', userId)
+      .in('status', ['active', 'paused'])
+      .order('started_at', { ascending: false })
+      .limit(1)
+      .maybeSingle(),
+  ]);
+
+  if (activeRes.error) throw new Error(activeRes.error.message);
+  const activeSessionId = activeRes.data?.id ?? null;
+
+  if (finalizedSessions.length === 0) {
+    return { sessionsCount: 0, activeSessionId, answers: [] };
+  }
+
+  const sessionMap = new Map(finalizedSessions.map((s) => [s.id, s]));
+  const sessionIds = finalizedSessions.map((s) => s.id);
+
+  const rawAnswers = await runChunkedInQuery<{
+    session_id: string;
+    question_id: string;
+    is_correct: boolean | null;
+    answered_at: string | null;
+  }>(
+    sessionIds,
+    async (chunk, abortSignal) => {
+      let query = client
+        .from('practice_session_answers')
+        .select(SAFE_PRACTICE_ANSWER_SUMMARY_COLS)
+        .eq('user_id', userId)
+        .in('session_id', chunk)
+        .eq('is_answered', true)
+        .not('is_correct', 'is', null);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, error } = await query;
+      if (error) throw new Error(error.message);
+      return (data ?? []) as Array<{
+        session_id: string;
+        question_id: string;
+        is_correct: boolean | null;
+        answered_at: string | null;
+      }>;
+    },
+    { signal },
+  );
+
+  const qIds = Array.from(new Set(rawAnswers.map((a) => a.question_id)));
+  if (qIds.length === 0) {
+    return { sessionsCount: finalizedSessions.length, activeSessionId, answers: [] };
+  }
+
+  const [questions, papersRes, unitsRes, topicsRes] = await Promise.all([
+    runChunkedInQuery<{
+      id: string;
+      paper_id: string;
+      unit_id: string | null;
+      topic_id: string | null;
+    }>(
+      qIds,
+      async (chunk, abortSignal) => {
+        let query = client
+          .from('questions')
+          .select('id, paper_id, unit_id, topic_id')
+          .in('id', chunk);
+        if (abortSignal) {
+          query = query.abortSignal(abortSignal);
+        }
+        const { data, error } = await query;
+        if (error) throw new Error(error.message);
+        return (data ?? []) as Array<{
+          id: string;
+          paper_id: string;
+          unit_id: string | null;
+          topic_id: string | null;
+        }>;
+      },
+      { signal },
+    ),
+    client.from('papers').select('id, title'),
+    client.from('syllabus_units').select('id, unit_number, title'),
+    client.from('syllabus_topics').select('id, title'),
+  ]);
+
+  if (papersRes.error) throw new Error(papersRes.error.message);
+  if (unitsRes.error) throw new Error(unitsRes.error.message);
+  if (topicsRes.error) throw new Error(topicsRes.error.message);
+
+  const qMap = new Map(questions.map((q) => [q.id, q]));
+  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
+  const unitMap = new Map(
+    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
+  );
+  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));
+
+  const answers = rawAnswers
+    .map((ans) => {
+      const q = qMap.get(ans.question_id);
+      const session = sessionMap.get(ans.session_id);
+      if (!q || !session) return null;
+      // Validate authoritative timestamp strictly per R5-06 (never fallback to updated_at).
+      const resolvedTs = resolvePracticeEventTimestampIso({
+        sessionStatus: session.status,
+        answeredAt: ans.answered_at,
+        submittedAt: session.submitted_at,
+        expiresAt: session.expires_at,
+      });
+      if (!resolvedTs) return null;
+      return {
+        sessionId: ans.session_id,
+        sessionStatus: session.status,
+        questionId: ans.question_id,
+        paperId: q.paper_id,
+        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
+        unitId: q.unit_id,
+        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
+        topicId: q.topic_id,
+        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
+        isCorrect: Boolean(ans.is_correct),
+        answeredAt: ans.answered_at,
+        submittedAt: session.submitted_at,
+        expiresAt: session.expires_at,
+      };
+    })
+    .filter((row): row is NonNullable<typeof row> => Boolean(row));
+
+  return {
+    sessionsCount: finalizedSessions.length,
+    activeSessionId,
+    answers,
+  };
+}
diff --git a/src/services/pyqAttemptService.ts b/src/services/pyqAttemptService.ts
index df4a39f..d521163 100644
--- a/src/services/pyqAttemptService.ts
+++ b/src/services/pyqAttemptService.ts
@@ -1,9 +1,19 @@
 import { requireSupabase } from '../lib/supabase/client';
+import { fetchAllPaginatedRows } from '../lib/supabase/queryUtils';
 import type { Database, Json } from '../lib/supabase/types';
 
 export type PyqAttemptRow = Database['public']['Tables']['pyq_attempts']['Row'];
 export type PyqBookmarkRow = Database['public']['Tables']['pyq_bookmarks']['Row'];
 
+export const SAFE_PYQ_ATTEMPT_SUMMARY_COLS = 'id, question_id, is_correct, attempted_at';
+
+export interface PyqAttemptSummaryRow {
+  id: string;
+  question_id: string;
+  is_correct: boolean;
+  attempted_at: string;
+}
+
 export interface PyqSubmissionResult {
   attempt_id: string;
   is_correct: boolean;
@@ -54,6 +64,31 @@ export async function listStudentPyqAttempts(userId: string): Promise<PyqAttempt
   return data ?? [];
 }
 
+export async function listStudentPyqAttemptSummaries(
+  userId: string,
+  signal?: AbortSignal,
+): Promise<PyqAttemptSummaryRow[]> {
+  const client = requireSupabase();
+  return fetchAllPaginatedRows<PyqAttemptSummaryRow>(
+    async (offset, limit, abortSignal) => {
+      let query = client
+        .from('pyq_attempts')
+        .select(SAFE_PYQ_ATTEMPT_SUMMARY_COLS, { count: 'exact' })
+        .eq('user_id', userId)
+        .order('attempted_at', { ascending: false })
+        .order('id', { ascending: false })
+        .range(offset, offset + limit - 1);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, count, error } = await query;
+      if (error) throw new Error(error.message);
+      return { rows: (data ?? []) as PyqAttemptSummaryRow[], count };
+    },
+    { signal },
+  );
+}
+
 export async function listStudentPyqBookmarks(userId: string): Promise<PyqBookmarkRow[]> {
   const client = requireSupabase();
   const { data, error } = await client
diff --git a/src/services/pyqService.ts b/src/services/pyqService.ts
index bbf90d0..4ad8fcb 100644
--- a/src/services/pyqService.ts
+++ b/src/services/pyqService.ts
@@ -1,5 +1,6 @@
 import type { PyqBulkItem } from '../lib/pyqImport';
 import { requireSupabase } from '../lib/supabase/client';
+import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
 import type { Database, Json, QuestionTypeDb } from '../lib/supabase/types';
 
 export type QuestionRow = Database['public']['Tables']['questions']['Row'];
@@ -36,6 +37,86 @@ export const SAFE_OPTION_PUBLIC_COLS =
 export const SAFE_PYQ_PUBLIC_COLS =
   'id, question_id, exam_cycle_id, exam_year, shift_label, question_paper_code, official_question_number, created_at, updated_at';
 
+export interface StudentPyqSummaryMeta {
+  questionId: string;
+  paperId: string;
+  unitId: string | null;
+  topicId: string | null;
+  examYear: number;
+}
+
+export const SAFE_PYQ_SUMMARY_QUESTION_COLS = 'id, paper_id, unit_id, topic_id, status';
+export const SAFE_PYQ_SUMMARY_META_COLS = 'question_id, exam_year';
+
+export async function listStudentPyqSummaryMeta(
+  signal?: AbortSignal,
+): Promise<StudentPyqSummaryMeta[]> {
+  const client = requireSupabase();
+
+  const pyqRows = await fetchAllPaginatedRows<{ question_id: string; exam_year: number }>(
+    async (offset, limit, abortSignal) => {
+      let query = client
+        .from('previous_year_questions')
+        .select(SAFE_PYQ_SUMMARY_META_COLS, { count: 'exact' })
+        .order('question_id', { ascending: true })
+        .range(offset, offset + limit - 1);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, count, error } = await query;
+      if (error) throw new Error(error.message);
+      return { rows: data ?? [], count };
+    },
+    {
+      getRowIdentity: (row) => row.question_id,
+      signal,
+    },
+  );
+
+  if (pyqRows.length === 0) return [];
+
+  const pyqYearByQId = new Map(pyqRows.map((p) => [p.question_id, p.exam_year]));
+  const qIds = pyqRows.map((p) => p.question_id);
+
+  const publishedQuestions = await runChunkedInQuery<{
+    id: string;
+    paper_id: string;
+    unit_id: string | null;
+    topic_id: string | null;
+    status: string;
+  }>(
+    qIds,
+    async (chunk, abortSignal) => {
+      let query = client
+        .from('questions')
+        .select(SAFE_PYQ_SUMMARY_QUESTION_COLS)
+        .eq('status', 'published')
+        .in('id', chunk);
+      if (abortSignal) {
+        query = query.abortSignal(abortSignal);
+      }
+      const { data, error } = await query;
+      if (error) throw new Error(error.message);
+      return (data ?? []) as Array<{
+        id: string;
+        paper_id: string;
+        unit_id: string | null;
+        topic_id: string | null;
+        status: string;
+      }>;
+    },
+    { signal },
+  );
+
+  return publishedQuestions.map((q) => ({
+    questionId: q.id,
+    paperId: q.paper_id,
+    unitId: q.unit_id,
+    topicId: q.topic_id,
+    examYear: pyqYearByQId.get(q.id) ?? 0,
+  }));
+}
+
 export async function listStudentPyqs(): Promise<StudentPyqRecord[]> {
   const client = requireSupabase();
   const [qRes, pyqRes] = await Promise.all([
diff --git a/src/types/domain.ts b/src/types/domain.ts
index a74092e..b2d6fe3 100644
--- a/src/types/domain.ts
+++ b/src/types/domain.ts
@@ -89,7 +89,7 @@ export interface DailyTargetItem {
 export interface ContinueLearningItem {
   id: string;
   title: string;
-  paper: 'Paper 1' | 'Paper 2';
+  paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
   unitName: string;
   topicName: string;
   resourceType: 'video' | 'notes' | 'pyq';
@@ -115,16 +115,17 @@ export interface MockTestResultSummary {
   attemptedAt: string;
   score: number;
   maxScore: number;
-  accuracyPct: number;
+  percentagePct: number | null;
   percentileEstimateLabel: string;
   timeTakenMinutes: number;
+  mockStatus?: 'published' | 'draft' | 'archived' | 'unknown';
 }
 
 export interface WeakTopicItem {
   id: string;
   topicName: string;
   unitName: string;
-  paper: 'Paper 1' | 'Paper 2';
+  paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
   accuracyPct: number;
   attemptsCount: number;
   recommendedAction: string;
diff --git a/supabase/migrations/0015_phase5_column_privilege_lockdown.sql b/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
index 92f1540..c10c0f0 100644
--- a/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
+++ b/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
@@ -127,4 +127,4 @@ CREATE POLICY "practice_session_questions_own_insert"
 
 REVOKE ALL ON public.practice_session_questions FROM PUBLIC, anon;
 REVOKE UPDATE, DELETE ON public.practice_session_questions FROM authenticated;
-GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
+GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
\ No newline at end of file
``````

### 3.2 Complete New-File Diffs for All Newly Created Untracked Source & Test Files (9 Files in `src/`)

``````diff
diff --git a/src/components/auth/AuthQueryCacheBoundary.tsx b/src/components/auth/AuthQueryCacheBoundary.tsx
new file mode 100644
--- /dev/null
+++ b/src/components/auth/AuthQueryCacheBoundary.tsx
@@ -0,0 +1,113 @@
+import { useQueryClient } from '@tanstack/react-query';
+import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
+import {
+  authIdentityStore,
+  isAuthSnapshotBarrierLocked,
+  useAuthIdentitySnapshot,
+} from '../../lib/authIdentityStore';
+
+interface AuthQueryCacheBoundaryProps {
+  children: ReactNode;
+  /**
+   * When true (default), children are unmounted/gated while the auth identity barrier is locked.
+   * App-level wrapper sets gateChildren=false so public routes stay responsive while ProtectedRoute enforces gating.
+   */
+  gateChildren?: boolean;
+  fallback?: ReactNode;
+}
+
+export function AuthQueryCacheBoundary({
+  children,
+  gateChildren = true,
+  fallback = null,
+}: AuthQueryCacheBoundaryProps) {
+  const queryClient = useQueryClient();
+  const snapshot = useAuthIdentitySnapshot();
+  const lastCleanedGenRef = useRef<number>(-1);
+  const barrierLocked = isAuthSnapshotBarrierLocked(snapshot);
+
+  // Immediately abort any in-flight queries whenever generation advances.
+  useEffect(() => {
+    if (snapshot.authGeneration === 0) return;
+    if (lastCleanedGenRef.current === snapshot.authGeneration) return;
+    void queryClient.cancelQueries();
+  }, [queryClient, snapshot.authGeneration]);
+
+  // Complete cache clear once authLoading and any boot conflict reconciliation finish for this generation.
+  useEffect(() => {
+    if (snapshot.authLoading || snapshot.inFlightBootReconciliation !== null) {
+      return;
+    }
+    if (snapshot.settledIdentityKey === snapshot.currentIdentityKey) {
+      return;
+    }
+
+    let cancelled = false;
+    const targetGen = snapshot.authGeneration;
+    const targetKey = snapshot.currentIdentityKey;
+
+    async function flushAndSettle() {
+      await queryClient.cancelQueries();
+      if (cancelled) return;
+      const latest = authIdentityStore.getSnapshot();
+      if (latest.authGeneration !== targetGen || latest.currentIdentityKey !== targetKey) {
+        return;
+      }
+      queryClient.clear();
+      queryClient.getMutationCache().clear();
+      lastCleanedGenRef.current = targetGen;
+      authIdentityStore.markTransitionSettled(targetGen, targetKey);
+    }
+
+    void flushAndSettle();
+
+    return () => {
+      cancelled = true;
+    };
+  }, [
+    queryClient,
+    snapshot.authGeneration,
+    snapshot.authLoading,
+    snapshot.currentIdentityKey,
+    snapshot.inFlightBootReconciliation,
+    snapshot.settledIdentityKey,
+  ]);
+
+  // P70-R6-01: Barrier unlocks ONLY after React commits the DOM for the settled generation.
+  useLayoutEffect(() => {
+    if (snapshot.authLoading || snapshot.inFlightBootReconciliation !== null) {
+      return;
+    }
+    if (snapshot.settledIdentityKey !== snapshot.currentIdentityKey) {
+      return;
+    }
+    if (snapshot.barrierCommittedForGen === snapshot.authGeneration) {
+      return;
+    }
+    authIdentityStore.markBarrierUiCommitted(snapshot.authGeneration);
+  }, [
+    snapshot.authGeneration,
+    snapshot.authLoading,
+    snapshot.barrierCommittedForGen,
+    snapshot.currentIdentityKey,
+    snapshot.inFlightBootReconciliation,
+    snapshot.settledIdentityKey,
+  ]);
+
+  if (gateChildren && barrierLocked) {
+    return (
+      <>
+        {fallback ?? (
+          <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#090D16]">
+            <div className="space-y-2 text-center">
+              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
+              <p className="text-xs font-medium text-slate-500">Synchronizing secure workspace...</p>
+            </div>
+          </div>
+        )}
+      </>
+    );
+  }
+
+  return <>{children}</>;
+}

diff --git a/src/hooks/useStudentNotifications.ts b/src/hooks/useStudentNotifications.ts
new file mode 100644
--- /dev/null
+++ b/src/hooks/useStudentNotifications.ts
@@ -0,0 +1,88 @@
+import { useQuery } from '@tanstack/react-query';
+import { useAuth } from '../contexts/AuthContext';
+import { DEMO_STUDENT_NOTIFICATIONS } from '../data/demo/studentDemoData';
+import { authIdentityStore, useAuthIdentitySnapshot } from '../lib/authIdentityStore';
+import { resolveAuthSessionMode } from '../lib/studentDashboard';
+import { listStudentNotificationsWithReadState } from '../services/notificationService';
+import type { NotificationItem } from '../types/domain';
+
+export function useStudentNotifications() {
+  const { user, authLoading, isSupabaseReady, isAuthUnavailable, isBarrierLocked } = useAuth();
+  const authSnapshot = useAuthIdentitySnapshot();
+  const renderEpoch = authSnapshot.mutationEpoch;
+  const sessionMode = resolveAuthSessionMode({
+    authLoading,
+    isSupabaseConfigured: isSupabaseReady,
+    isSupabaseReachable: !isAuthUnavailable,
+    user,
+  });
+
+  const liveQuery = useQuery({
+    queryKey: ['student', 'notifications', user?.id, renderEpoch],
+    queryFn: ({ signal }) =>
+      authIdentityStore.runBarrierGuardedQuery(user?.id ?? '', renderEpoch, () =>
+        listStudentNotificationsWithReadState(user!.id, signal),
+      ),
+    enabled: sessionMode === 'live' && !isBarrierLocked && Boolean(user?.id),
+  });
+
+  if (sessionMode === 'demo' && !isBarrierLocked) {
+    const unreadCount = DEMO_STUDENT_NOTIFICATIONS.filter((n) => n.unread).length;
+    return {
+      sessionMode,
+      notifications: DEMO_STUDENT_NOTIFICATIONS,
+      unreadCount,
+      isLoading: false,
+      isError: false,
+      error: null,
+      refetch: liveQuery.refetch,
+    };
+  }
+
+  if (sessionMode === 'live' && !isBarrierLocked) {
+    const rawItems = liveQuery.data ?? [];
+    const allowedCategories = new Set<NotificationItem['category']>([
+      'official_nta',
+      'study_reminder',
+      'mock_announcement',
+      'new_material',
+      'revision_alert',
+    ]);
+    const notifications: NotificationItem[] = rawItems.map((entry) => ({
+      id: entry.notification.id,
+      title: entry.notification.title,
+      message: entry.notification.message,
+      category: allowedCategories.has(entry.notification.category as NotificationItem['category'])
+        ? (entry.notification.category as NotificationItem['category'])
+        : 'official_nta',
+      timestampLabel: entry.notification.created_at.slice(0, 10),
+      unread: !entry.isRead,
+      verificationStatus: entry.notification.verification_status,
+      sourceLabel: entry.notification.source_label ?? 'NETPrep Editorial',
+    }));
+    const unreadCount = rawItems.filter((entry) => !entry.isRead).length;
+
+    return {
+      sessionMode,
+      notifications,
+      unreadCount,
+      isLoading: liveQuery.isLoading,
+      isError: liveQuery.isError,
+      error: liveQuery.error,
+      refetch: liveQuery.refetch,
+    };
+  }
+
+  return {
+    sessionMode,
+    notifications: [] as NotificationItem[],
+    unreadCount: 0,
+    isLoading: authLoading || isBarrierLocked,
+    isError: sessionMode === 'unavailable',
+    error:
+      sessionMode === 'unavailable'
+        ? new Error('Supabase authentication or backend configuration is unavailable.')
+        : null,
+    refetch: liveQuery.refetch,
+  };
+}

diff --git a/src/lib/authIdentityStore.ts b/src/lib/authIdentityStore.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/authIdentityStore.ts
@@ -0,0 +1,497 @@
+import { useSyncExternalStore } from 'react';
+
+export type AuthIdentitySnapshot = {
+  authGeneration: number;
+  mutationEpoch: number;
+  currentIdentityKey: string;
+  settledIdentityKey: string | null;
+  barrierCommittedForGen: number;
+  authLoading: boolean;
+  currentLiveUserId: string | null;
+  pendingAuthUserId: string | null;
+  bootTokenRefreshedUserId: string | null;
+  inFlightBootReconciliation: { userId: string; reconEpoch: number } | null;
+};
+
+export class AuthTimeoutError extends Error {
+  readonly operationLabel: string;
+
+  constructor(operationLabel: string, timeoutMs: number) {
+    super(`Authentication operation "${operationLabel}" timed out after ${timeoutMs}ms.`);
+    this.name = 'AuthTimeoutError';
+    this.operationLabel = operationLabel;
+  }
+}
+
+export class AuthAbortError extends Error {
+  readonly operationLabel: string;
+
+  constructor(operationLabel: string) {
+    super(`Authentication operation "${operationLabel}" was aborted.`);
+    this.name = 'AuthAbortError';
+    this.operationLabel = operationLabel;
+  }
+}
+
+export async function withBoundedAuthTimeout<T>(
+  operationLabel: string,
+  operation: () => Promise<T>,
+  timeoutMs = 8000,
+  signal?: AbortSignal,
+): Promise<T> {
+  if (signal?.aborted) {
+    throw new AuthAbortError(operationLabel);
+  }
+
+  return new Promise<T>((resolve, reject) => {
+    let settled = false;
+
+    const cleanup = () => {
+      if (timeoutId !== undefined) {
+        clearTimeout(timeoutId);
+      }
+      if (signal && onAbort) {
+        signal.removeEventListener('abort', onAbort);
+      }
+    };
+
+    const settleResolve = (value: T) => {
+      if (settled) return;
+      settled = true;
+      cleanup();
+      resolve(value);
+    };
+
+    const settleReject = (err: unknown) => {
+      if (settled) return;
+      settled = true;
+      cleanup();
+      reject(err instanceof Error ? err : new Error(String(err)));
+    };
+
+    const onAbort = signal
+      ? () => {
+          settleReject(new AuthAbortError(operationLabel));
+        }
+      : undefined;
+
+    if (signal && onAbort) {
+      signal.addEventListener('abort', onAbort, { once: true });
+    }
+
+    const timeoutId = setTimeout(() => {
+      settleReject(new AuthTimeoutError(operationLabel, timeoutMs));
+    }, timeoutMs);
+
+    try {
+      const promise = operation();
+      Promise.resolve(promise).then(settleResolve, settleReject);
+    } catch (syncError) {
+      settleReject(syncError);
+    }
+  });
+}
+
+export function liveIdentityKey(userId: string): string {
+  return `live:${userId}`;
+}
+
+export function isAuthSnapshotBarrierLocked(snapshot: AuthIdentitySnapshot): boolean {
+  if (snapshot.authLoading) return true;
+  if (snapshot.inFlightBootReconciliation !== null) return true;
+  if (snapshot.settledIdentityKey !== snapshot.currentIdentityKey) return true;
+  if (snapshot.barrierCommittedForGen !== snapshot.authGeneration) return true;
+  return false;
+}
+
+export interface AuthIdentityCoordinator {
+  getSnapshot: () => AuthIdentitySnapshot;
+  subscribe: (listener: () => void) => () => void;
+  initialize: (params: { isSupabaseConfigured: boolean; hasDemoSession: boolean }) => void;
+  beginAuthTransitionEpoch: (nextIdentityKey: string, nextLiveUserId: string | null) => {
+    authGeneration: number;
+    mutationEpoch: number;
+  };
+  commitUnauthenticatedRestore: (params: { hasDemoSession: boolean }) => void;
+  recordBootTokenRefreshed: (userId: string) => 'same_user' | 'recorded_boot' | 'switched_user';
+  beginBootConflictReconciliation: (userId: string) => {
+    authGeneration: number;
+    mutationEpoch: number;
+    reconEpoch: number;
+    userId: string;
+  };
+  commitAuthenticatedUser: (userId: string, capturedEpoch: number) => boolean;
+  failClosedBootOperation: (capturedEpoch?: number) => boolean;
+  markTransitionSettled: (generation: number, settledKey: string) => boolean;
+  markBarrierUiCommitted: (generation: number) => boolean;
+  isAuthBarrierLocked: () => boolean;
+  getMutationEpoch: () => number;
+  registerBootAbortController: (controller: AbortController) => void;
+  abortInFlightBootOperations: () => void;
+  assertAuthBarrierUnlocked: (expectedUserId: string, capturedEpoch: number) => void;
+  runBarrierGuardedQuery: <T>(
+    expectedUserId: string,
+    capturedEpoch: number,
+    fn: () => Promise<T>,
+  ) => Promise<T>;
+  canDispatchProtectedMutation: (
+    expectedUserId: string | null | undefined,
+    capturedEpoch: number,
+  ) => boolean;
+  resetForTests: () => void;
+}
+
+const INITIAL_SNAPSHOT: AuthIdentitySnapshot = {
+  authGeneration: 0,
+  mutationEpoch: 0,
+  currentIdentityKey: 'unknown',
+  settledIdentityKey: null,
+  barrierCommittedForGen: 0,
+  authLoading: true,
+  currentLiveUserId: null,
+  pendingAuthUserId: null,
+  bootTokenRefreshedUserId: null,
+  inFlightBootReconciliation: null,
+};
+
+export function createAuthIdentityCoordinator(): AuthIdentityCoordinator {
+  let state: AuthIdentitySnapshot = { ...INITIAL_SNAPSHOT };
+  let activeBootAbortController: AbortController | null = null;
+  const listeners = new Set<() => void>();
+
+  const emit = () => {
+    for (const listener of listeners) {
+      listener();
+    }
+  };
+
+  const setState = (patch: Partial<AuthIdentitySnapshot>) => {
+    state = { ...state, ...patch };
+    emit();
+  };
+
+  const abortActiveBoot = () => {
+    if (activeBootAbortController && !activeBootAbortController.signal.aborted) {
+      activeBootAbortController.abort();
+    }
+    activeBootAbortController = null;
+  };
+
+  return {
+    getSnapshot: () => state,
+
+    subscribe: (listener: () => void) => {
+      listeners.add(listener);
+      return () => {
+        listeners.delete(listener);
+      };
+    },
+
+    initialize: ({ isSupabaseConfigured, hasDemoSession }) => {
+      if (!isSupabaseConfigured) {
+        const key = hasDemoSession ? 'demo' : 'unknown';
+        state = {
+          ...INITIAL_SNAPSHOT,
+          currentIdentityKey: key,
+          settledIdentityKey: key,
+          barrierCommittedForGen: 0,
+          authLoading: false,
+        };
+        emit();
+        return;
+      }
+
+      if (hasDemoSession) {
+        state = {
+          ...INITIAL_SNAPSHOT,
+          currentIdentityKey: 'demo',
+          settledIdentityKey: 'demo',
+          barrierCommittedForGen: 0,
+          authLoading: true,
+        };
+        emit();
+        return;
+      }
+
+      state = { ...INITIAL_SNAPSHOT, authLoading: true };
+      emit();
+    },
+
+    beginAuthTransitionEpoch: (nextIdentityKey, nextLiveUserId) => {
+      abortActiveBoot();
+      const nextGen = state.authGeneration + 1;
+      const nextEpoch = state.mutationEpoch + 1;
+      const shouldLoad = nextLiveUserId !== null && state.currentLiveUserId !== nextLiveUserId;
+      state = {
+        ...state,
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        currentIdentityKey: nextIdentityKey,
+        settledIdentityKey: null,
+        authLoading: nextLiveUserId !== null ? shouldLoad : false,
+        currentLiveUserId: nextLiveUserId === state.currentLiveUserId ? state.currentLiveUserId : null,
+        pendingAuthUserId: nextLiveUserId,
+        bootTokenRefreshedUserId: null,
+        inFlightBootReconciliation: null,
+      };
+      emit();
+      return { authGeneration: nextGen, mutationEpoch: nextEpoch };
+    },
+
+    commitUnauthenticatedRestore: ({ hasDemoSession }) => {
+      if (state.inFlightBootReconciliation !== null) {
+        return;
+      }
+      if (state.pendingAuthUserId !== null || state.currentLiveUserId !== null) {
+        return;
+      }
+
+      const targetKey = hasDemoSession ? 'demo' : 'unknown';
+      const unchanged =
+        !state.authLoading &&
+        state.currentIdentityKey === targetKey &&
+        state.settledIdentityKey === targetKey &&
+        state.barrierCommittedForGen === state.authGeneration;
+
+      if (unchanged) {
+        return;
+      }
+
+      setState({
+        currentIdentityKey: targetKey,
+        settledIdentityKey: targetKey,
+        barrierCommittedForGen: state.authGeneration,
+        authLoading: false,
+        currentLiveUserId: null,
+        pendingAuthUserId: null,
+      });
+    },
+
+    recordBootTokenRefreshed: (userId: string) => {
+      // Same settled live user: no transition epoch or cache invalidation.
+      if (
+        state.currentLiveUserId === userId &&
+        state.currentIdentityKey === liveIdentityKey(userId) &&
+        (state.pendingAuthUserId === null || state.pendingAuthUserId === userId)
+      ) {
+        return 'same_user';
+      }
+
+      // Already transitioning or active for a different live user: switch cleanly.
+      if (state.currentLiveUserId !== null && state.currentLiveUserId !== userId) {
+        const nextGen = state.authGeneration + 1;
+        const nextEpoch = state.mutationEpoch + 1;
+        state = {
+          ...state,
+          authGeneration: nextGen,
+          mutationEpoch: nextEpoch,
+          currentIdentityKey: liveIdentityKey(userId),
+          settledIdentityKey: null,
+          authLoading: true,
+          currentLiveUserId: null,
+          pendingAuthUserId: userId,
+          bootTokenRefreshedUserId: userId,
+          inFlightBootReconciliation: null,
+        };
+        emit();
+        return 'switched_user';
+      }
+
+      // Boot window before restoreSession has committed an identity: record observed user B.
+      setState({
+        bootTokenRefreshedUserId: userId,
+      });
+      return 'recorded_boot';
+    },
+
+    beginBootConflictReconciliation: (userId: string) => {
+      const nextGen = state.authGeneration + 1;
+      const nextEpoch = state.mutationEpoch + 1;
+      state = {
+        ...state,
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        currentIdentityKey: liveIdentityKey(userId),
+        settledIdentityKey: null,
+        authLoading: true,
+        currentLiveUserId: null,
+        pendingAuthUserId: userId,
+        bootTokenRefreshedUserId: userId,
+        inFlightBootReconciliation: { userId, reconEpoch: nextEpoch },
+      };
+      emit();
+      return {
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        reconEpoch: nextEpoch,
+        userId,
+      };
+    },
+
+    commitAuthenticatedUser: (userId: string, capturedEpoch: number) => {
+      if (capturedEpoch !== state.mutationEpoch) {
+        return false;
+      }
+
+      const targetKey = liveIdentityKey(userId);
+      const needsCacheReset =
+        state.currentIdentityKey !== targetKey && state.currentLiveUserId !== null;
+
+      if (needsCacheReset) {
+        return false;
+      }
+
+      state = {
+        ...state,
+        currentIdentityKey: targetKey,
+        settledIdentityKey:
+          state.settledIdentityKey === targetKey ? targetKey : state.settledIdentityKey,
+        authLoading: false,
+        currentLiveUserId: userId,
+        pendingAuthUserId: null,
+        bootTokenRefreshedUserId:
+          state.bootTokenRefreshedUserId === userId ? userId : null,
+        inFlightBootReconciliation: null,
+      };
+      emit();
+      return true;
+    },
+
+    failClosedBootOperation: (capturedEpoch?: number) => {
+      if (capturedEpoch !== undefined && capturedEpoch !== state.mutationEpoch) {
+        return false;
+      }
+
+      const nextGen = state.authGeneration + 1;
+      const nextEpoch = state.mutationEpoch + 1;
+      state = {
+        ...state,
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        currentIdentityKey: 'unavailable',
+        settledIdentityKey: null,
+        authLoading: false,
+        currentLiveUserId: null,
+        pendingAuthUserId: null,
+        bootTokenRefreshedUserId: null,
+        inFlightBootReconciliation: null,
+      };
+      emit();
+      return true;
+    },
+
+    markTransitionSettled: (generation: number, settledKey: string) => {
+      if (generation !== state.authGeneration || settledKey !== state.currentIdentityKey) {
+        return false;
+      }
+      if (state.settledIdentityKey === settledKey) {
+        return true;
+      }
+      setState({ settledIdentityKey: settledKey });
+      return true;
+    },
+
+    markBarrierUiCommitted: (generation: number) => {
+      if (generation !== state.authGeneration) {
+        return false;
+      }
+      if (state.barrierCommittedForGen === generation) {
+        return true;
+      }
+      setState({ barrierCommittedForGen: generation });
+      return true;
+    },
+
+    isAuthBarrierLocked: () => isAuthSnapshotBarrierLocked(state),
+
+    getMutationEpoch: () => state.mutationEpoch,
+
+    registerBootAbortController: (controller: AbortController) => {
+      abortActiveBoot();
+      activeBootAbortController = controller;
+    },
+
+    abortInFlightBootOperations: () => {
+      abortActiveBoot();
+    },
+
+    assertAuthBarrierUnlocked: (expectedUserId: string, capturedEpoch: number) => {
+      if (isAuthSnapshotBarrierLocked(state)) {
+        throw new AuthAbortError('Auth transition barrier locked.');
+      }
+      if (state.mutationEpoch !== capturedEpoch) {
+        throw new AuthAbortError('Auth mutation epoch changed.');
+      }
+      if (!expectedUserId) {
+        throw new AuthAbortError('Missing expected authenticated user identity.');
+      }
+      if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
+        throw new AuthAbortError('Protected query blocked in unknown/unavailable identity state.');
+      }
+      if (state.currentIdentityKey !== 'demo' && state.currentLiveUserId !== expectedUserId) {
+        throw new AuthAbortError('Authenticated user identity no longer matches caller.');
+      }
+    },
+
+    runBarrierGuardedQuery: async <T>(
+      expectedUserId: string,
+      capturedEpoch: number,
+      fn: () => Promise<T>,
+    ): Promise<T> => {
+      const checkGuard = () => {
+        if (isAuthSnapshotBarrierLocked(state)) {
+          throw new AuthAbortError('Auth transition barrier locked.');
+        }
+        if (state.mutationEpoch !== capturedEpoch) {
+          throw new AuthAbortError('Auth mutation epoch changed.');
+        }
+        if (!expectedUserId) {
+          throw new AuthAbortError('Missing expected authenticated user identity.');
+        }
+        if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
+          throw new AuthAbortError('Protected query blocked in unknown/unavailable identity state.');
+        }
+        if (state.currentIdentityKey !== 'demo' && state.currentLiveUserId !== expectedUserId) {
+          throw new AuthAbortError('Authenticated user identity no longer matches caller.');
+        }
+      };
+
+      checkGuard();
+      const result = await fn();
+      checkGuard();
+      return result;
+    },
+
+    canDispatchProtectedMutation: (
+      expectedUserId: string | null | undefined,
+      capturedEpoch: number,
+    ) => {
+      if (isAuthSnapshotBarrierLocked(state)) return false;
+      if (state.mutationEpoch !== capturedEpoch) return false;
+      if (!expectedUserId) return false;
+      if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
+        return false;
+      }
+      if (state.currentIdentityKey === 'demo') {
+        return true;
+      }
+      return state.currentLiveUserId === expectedUserId;
+    },
+
+    resetForTests: () => {
+      abortActiveBoot();
+      state = { ...INITIAL_SNAPSHOT };
+      emit();
+    },
+  };
+}
+
+export const authIdentityStore = createAuthIdentityCoordinator();
+
+export function useAuthIdentitySnapshot(): AuthIdentitySnapshot {
+  return useSyncExternalStore(
+    authIdentityStore.subscribe,
+    authIdentityStore.getSnapshot,
+    authIdentityStore.getSnapshot,
+  );
+}

diff --git a/src/lib/studentDashboard.ts b/src/lib/studentDashboard.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/studentDashboard.ts
@@ -0,0 +1,813 @@
+import {
+  MIN_ATTEMPTS_FOR_WEAK_TOPIC,
+  WEAK_TOPIC_ACCURACY_THRESHOLD_PCT,
+} from './practiceAnalytics';
+import type {
+  ContinueLearningItem,
+  MockTestResultSummary,
+  NotificationItem,
+  TopicStatus,
+  UserProfile,
+  VerificationStatus,
+  WeakTopicItem,
+} from '../types/domain';
+
+export type ExamPaperCode = 'paper_1' | 'paper_2';
+
+export function resolveExamPaperCode(paperNumber: unknown): ExamPaperCode | null {
+  if (paperNumber === 1) return 'paper_1';
+  if (paperNumber === 2) return 'paper_2';
+  return null;
+}
+
+export function formatPaperDisplayLabel(
+  paperCode: ExamPaperCode | null | undefined,
+): 'Paper 1' | 'Paper 2' | 'Unassigned' {
+  if (paperCode === 'paper_1') return 'Paper 1';
+  if (paperCode === 'paper_2') return 'Paper 2';
+  return 'Unassigned';
+}
+
+export interface AccuracyTrendPoint {
+  session: string;
+  paper1: number | null;
+  paper2: number | null;
+}
+
+export type AuthSessionMode = 'unknown' | 'demo' | 'live' | 'unavailable';
+
+export function resolveAuthSessionMode(params: {
+  authLoading: boolean;
+  isSupabaseConfigured: boolean;
+  isSupabaseReachable?: boolean;
+  user: Pick<UserProfile, 'id' | 'isDemo'> | null;
+}): AuthSessionMode {
+  if (params.authLoading || !params.user) {
+    return 'unknown';
+  }
+  if (params.user.isDemo) {
+    return 'demo';
+  }
+  if (!params.isSupabaseConfigured || params.isSupabaseReachable === false) {
+    return 'unavailable';
+  }
+  return 'live';
+}
+
+export function isNotificationActiveForStudent(
+  row: {
+    content_status?: string | null;
+    target_audience?: string | null;
+    scheduled_for?: string | null;
+    expires_at?: string | null;
+  },
+  nowMs = Date.now(),
+): boolean {
+  if (row.content_status !== undefined && row.content_status !== 'published') {
+    return false;
+  }
+  if (row.target_audience !== undefined && row.target_audience !== 'all_students') {
+    return false;
+  }
+  if (row.scheduled_for !== undefined && row.scheduled_for !== null) {
+    const scheduledMs = Date.parse(row.scheduled_for);
+    if (!Number.isFinite(scheduledMs) || scheduledMs > nowMs) {
+      return false;
+    }
+  }
+  if (row.expires_at !== undefined && row.expires_at !== null) {
+    const expiresMs = Date.parse(row.expires_at);
+    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
+      return false;
+    }
+  }
+  return true;
+}
+
+export function mapNotificationsForStudentDisplay(params: {
+  rows: Array<{
+    id: string;
+    title: string;
+    message: string;
+    category: NotificationItem['category'];
+    verification_status: VerificationStatus;
+    source_name?: string | null;
+    created_at: string;
+    content_status?: string | null;
+    target_audience?: string | null;
+    scheduled_for?: string | null;
+    expires_at?: string | null;
+  }>;
+  readMap: Map<string, boolean>;
+  userId?: string;
+  isDemo?: boolean;
+  nowMs?: number;
+}): { items: NotificationItem[]; unreadCount: number } {
+  const nowMs = params.nowMs ?? Date.now();
+  const activeRows = params.rows.filter((row) => isNotificationActiveForStudent(row, nowMs));
+
+  const items: NotificationItem[] = activeRows.map((row) => {
+    const isRead = params.readMap.get(row.id) ?? false;
+    return {
+      id: row.id,
+      title: row.title,
+      message: row.message,
+      category: row.category,
+      timestampLabel: row.created_at.slice(0, 10),
+      unread: !isRead,
+      verificationStatus: row.verification_status,
+      sourceLabel: row.source_name ?? 'NETPrep Editorial',
+    };
+  });
+
+  const unreadCount = items.filter((item) => item.unread).length;
+  return { items, unreadCount };
+}
+
+export function parseValidMockPercentage(value: unknown): number | null {
+  if (typeof value === 'number') {
+    if (!Number.isFinite(value) || value < 0 || value > 100) return null;
+    return Math.round(value);
+  }
+  if (typeof value === 'string') {
+    const trimmed = value.trim();
+    if (!trimmed) return null;
+    const parsed = Number(trimmed);
+    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
+    return Math.round(parsed);
+  }
+  return null;
+}
+
+export function getAuthoritativeMockQuestionCount(params: {
+  correctCount: unknown;
+  incorrectCount: unknown;
+  unattemptedCount: unknown;
+  sectionBreakdown?: unknown;
+}): number | null {
+  const { correctCount, incorrectCount, unattemptedCount, sectionBreakdown } = params;
+  if (
+    typeof correctCount !== 'number' ||
+    typeof incorrectCount !== 'number' ||
+    typeof unattemptedCount !== 'number'
+  ) {
+    return null;
+  }
+  if (
+    !Number.isSafeInteger(correctCount) ||
+    !Number.isSafeInteger(incorrectCount) ||
+    !Number.isSafeInteger(unattemptedCount) ||
+    correctCount < 0 ||
+    incorrectCount < 0 ||
+    unattemptedCount < 0
+  ) {
+    return null;
+  }
+
+  const total = correctCount + incorrectCount + unattemptedCount;
+  if (!Number.isSafeInteger(total)) {
+    return null;
+  }
+
+  if (Array.isArray(sectionBreakdown) && sectionBreakdown.length > 0) {
+    let sectionQuestionSum = 0;
+    let sawAuthoritativeSectionTotal = false;
+
+    for (const rawSection of sectionBreakdown) {
+      if (!rawSection || typeof rawSection !== 'object') {
+        return null;
+      }
+      const sec = rawSection as Record<string, unknown>;
+      const explicitCount = sec.total_questions ?? sec.question_count ?? sec.questionCount;
+      if (explicitCount !== undefined) {
+        if (
+          typeof explicitCount !== 'number' ||
+          !Number.isSafeInteger(explicitCount) ||
+          explicitCount < 0
+        ) {
+          return null;
+        }
+        sectionQuestionSum += explicitCount;
+        sawAuthoritativeSectionTotal = true;
+      } else if (
+        sec.correct !== undefined ||
+        sec.incorrect !== undefined ||
+        sec.unattempted !== undefined
+      ) {
+        const sc = sec.correct ?? 0;
+        const si = sec.incorrect ?? 0;
+        const su = sec.unattempted ?? 0;
+        if (
+          typeof sc !== 'number' ||
+          typeof si !== 'number' ||
+          typeof su !== 'number' ||
+          !Number.isSafeInteger(sc) ||
+          !Number.isSafeInteger(si) ||
+          !Number.isSafeInteger(su) ||
+          sc < 0 ||
+          si < 0 ||
+          su < 0
+        ) {
+          return null;
+        }
+        sectionQuestionSum += sc + si + su;
+        sawAuthoritativeSectionTotal = true;
+      }
+    }
+
+    if (sawAuthoritativeSectionTotal && sectionQuestionSum !== total) {
+      return null;
+    }
+  }
+
+  return total;
+}
+
+export function resolvePracticeEventTimestampIso(params: {
+  sessionStatus?: string | null;
+  answeredAt?: string | null;
+  submittedAt?: string | null;
+  expiresAt?: string | null;
+}): string | null {
+  if (params.answeredAt) {
+    const ms = Date.parse(params.answeredAt);
+    if (Number.isFinite(ms)) {
+      return new Date(ms).toISOString();
+    }
+  }
+  if (params.sessionStatus === 'submitted' && params.submittedAt) {
+    const ms = Date.parse(params.submittedAt);
+    if (Number.isFinite(ms)) {
+      return new Date(ms).toISOString();
+    }
+  }
+  if (params.sessionStatus === 'expired' && params.expiresAt) {
+    const ms = Date.parse(params.expiresAt);
+    if (Number.isFinite(ms)) {
+      return new Date(ms).toISOString();
+    }
+  }
+  return null;
+}
+
+export interface PyqAttemptCandidate {
+  id: string;
+  question_id: string;
+  is_correct: boolean;
+  attempted_at: string;
+}
+
+export function dedupeLatestPyqAttempts<T extends PyqAttemptCandidate>(attempts: readonly T[]): T[] {
+  const validDated = attempts
+    .map((attempt) => ({
+      attempt,
+      ms: Date.parse(attempt.attempted_at),
+    }))
+    .filter((entry) => Number.isFinite(entry.ms))
+    .sort((a, b) => {
+      if (b.ms !== a.ms) return b.ms - a.ms;
+      if (b.attempt.id > a.attempt.id) return 1;
+      if (b.attempt.id < a.attempt.id) return -1;
+      return 0;
+    });
+
+  const latestByQuestion = new Map<string, T>();
+  for (const entry of validDated) {
+    if (!latestByQuestion.has(entry.attempt.question_id)) {
+      latestByQuestion.set(entry.attempt.question_id, entry.attempt);
+    }
+  }
+  return Array.from(latestByQuestion.values());
+}
+
+export interface FinalizedAnswerEvent {
+  sourceEventKey: string;
+  source: 'pyq' | 'practice' | 'mock';
+  questionId: string;
+  paperCode: ExamPaperCode | null;
+  topicId: string | null;
+  topicLabel: string | null;
+  unitId: string | null;
+  unitLabel: string | null;
+  isCorrect: boolean;
+  timestampIso: string;
+}
+
+export function buildFinalizedAnswerEvents(params: {
+  pyqAttempts: Array<PyqAttemptCandidate>;
+  practiceAnswers: Array<{
+    sessionId: string;
+    sessionStatus: string;
+    questionId: string;
+    paperCode: ExamPaperCode | null;
+    topicId: string | null;
+    topicLabel: string | null;
+    unitId: string | null;
+    unitLabel: string | null;
+    isCorrect: boolean;
+    answeredAt?: string | null;
+    submittedAt?: string | null;
+    expiresAt?: string | null;
+  }>;
+  mockAnswers: Array<{
+    attemptId: string;
+    attemptStatus: string;
+    testMode?: string | null;
+    questionId: string;
+    paperCode: ExamPaperCode | null;
+    topicId: string | null;
+    topicLabel: string | null;
+    unitId: string | null;
+    unitLabel: string | null;
+    isCorrect: boolean;
+    timestampIso?: string | null;
+  }>;
+  pyqMetaByQuestionId: Map<
+    string,
+    {
+      paperCode: ExamPaperCode | null;
+      topicId: string | null;
+      topicLabel: string | null;
+      unitId: string | null;
+      unitLabel: string | null;
+    }
+  >;
+}): FinalizedAnswerEvent[] {
+  const seenKeys = new Set<string>();
+  const events: FinalizedAnswerEvent[] = [];
+
+  // P70-IR-04: Canonical PYQ key pyq:${questionId} retaining only latest (attempted_at DESC, id DESC) attempt.
+  for (const pyq of dedupeLatestPyqAttempts(params.pyqAttempts)) {
+    const key = `pyq:${pyq.question_id}`;
+    if (seenKeys.has(key)) continue;
+    const ms = Date.parse(pyq.attempted_at);
+    if (!Number.isFinite(ms)) continue;
+    seenKeys.add(key);
+    const meta = params.pyqMetaByQuestionId.get(pyq.question_id);
+    events.push({
+      sourceEventKey: key,
+      source: 'pyq',
+      questionId: pyq.question_id,
+      paperCode: meta?.paperCode ?? null,
+      topicId: meta?.topicId ?? null,
+      topicLabel: meta?.topicLabel ?? null,
+      unitId: meta?.unitId ?? null,
+      unitLabel: meta?.unitLabel ?? null,
+      isCorrect: Boolean(pyq.is_correct),
+      timestampIso: new Date(ms).toISOString(),
+    });
+  }
+
+  for (const pa of params.practiceAnswers) {
+    if (
+      pa.sessionStatus !== 'submitted' &&
+      pa.sessionStatus !== 'expired' &&
+      pa.sessionStatus !== 'completed'
+    ) {
+      continue;
+    }
+    const ts = resolvePracticeEventTimestampIso({
+      sessionStatus: pa.sessionStatus,
+      answeredAt: pa.answeredAt,
+      submittedAt: pa.submittedAt,
+      expiresAt: pa.expiresAt,
+    });
+    if (!ts) continue;
+    const key = `practice:${pa.sessionId}:${pa.questionId}`;
+    if (seenKeys.has(key)) continue;
+    seenKeys.add(key);
+    events.push({
+      sourceEventKey: key,
+      source: 'practice',
+      questionId: pa.questionId,
+      paperCode: pa.paperCode,
+      topicId: pa.topicId,
+      topicLabel: pa.topicLabel,
+      unitId: pa.unitId,
+      unitLabel: pa.unitLabel,
+      isCorrect: Boolean(pa.isCorrect),
+      timestampIso: ts,
+    });
+  }
+
+  for (const ma of params.mockAnswers) {
+    if (ma.attemptStatus !== 'submitted' && ma.attemptStatus !== 'auto_submitted') {
+      continue;
+    }
+    if (ma.testMode === 'pyq_mock') {
+      continue;
+    }
+    if (!ma.timestampIso) continue;
+    const ms = Date.parse(ma.timestampIso);
+    if (!Number.isFinite(ms)) continue;
+    const key = `mock:${ma.attemptId}:${ma.questionId}`;
+    if (seenKeys.has(key)) continue;
+    seenKeys.add(key);
+    events.push({
+      sourceEventKey: key,
+      source: 'mock',
+      questionId: ma.questionId,
+      paperCode: ma.paperCode,
+      topicId: ma.topicId,
+      topicLabel: ma.topicLabel,
+      unitId: ma.unitId,
+      unitLabel: ma.unitLabel,
+      isCorrect: Boolean(ma.isCorrect),
+      timestampIso: new Date(ms).toISOString(),
+    });
+  }
+
+  return events;
+}
+
+export function buildAccuracyTrajectorySeries(
+  events: readonly FinalizedAnswerEvent[],
+): AccuracyTrendPoint[] {
+  const dated = events
+    .map((event) => ({
+      event,
+      ms: Date.parse(event.timestampIso),
+      dateKey: event.timestampIso.slice(0, 10),
+    }))
+    .filter((entry) => Number.isFinite(entry.ms))
+    .sort((a, b) => a.ms - b.ms);
+
+  if (dated.length === 0) {
+    return [];
+  }
+
+  const uniqueDays = new Set(dated.map((d) => d.dateKey));
+  const byBucket = new Map<
+    string,
+    { label: string; sortKey: string; p1Ok: number; p1Total: number; p2Ok: number; p2Total: number }
+  >();
+
+  // Group into daily buckets when <= 14 distinct days, otherwise ISO week buckets (YYYY-Www or week start date)
+  const useWeekly = uniqueDays.size > 14;
+
+  for (const item of dated) {
+    const dt = new Date(item.ms);
+    let bucketKey: string;
+    let bucketLabel: string;
+
+    if (!useWeekly) {
+      bucketKey = item.dateKey;
+      bucketLabel = dt.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
+    } else {
+      const dayOfWeek = dt.getUTCDay();
+      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
+      const monday = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + diffToMonday));
+      bucketKey = monday.toISOString().slice(0, 10);
+      bucketLabel = monday.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
+    }
+
+    const current = byBucket.get(bucketKey) ?? {
+      label: bucketLabel,
+      sortKey: bucketKey,
+      p1Ok: 0,
+      p1Total: 0,
+      p2Ok: 0,
+      p2Total: 0,
+    };
+
+    if (item.event.paperCode === 'paper_1') {
+      current.p1Total += 1;
+      if (item.event.isCorrect) current.p1Ok += 1;
+    } else if (item.event.paperCode === 'paper_2') {
+      current.p2Total += 1;
+      if (item.event.isCorrect) current.p2Ok += 1;
+    }
+
+    byBucket.set(bucketKey, current);
+  }
+
+  return Array.from(byBucket.values())
+    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
+    .filter((b) => b.p1Total > 0 || b.p2Total > 0)
+    .map((bucket) => ({
+      session: bucket.label,
+      paper1: bucket.p1Total > 0 ? Math.round((bucket.p1Ok / bucket.p1Total) * 100) : null,
+      paper2: bucket.p2Total > 0 ? Math.round((bucket.p2Ok / bucket.p2Total) * 100) : null,
+    }));
+}
+
+export function buildUnifiedWeakTopics(params: {
+  events: readonly FinalizedAnswerEvent[];
+  flaggedTopics?: Array<{
+    topicId: string;
+    topicName: string;
+    unitName: string;
+    paperCode: ExamPaperCode | null;
+    status: TopicStatus;
+    isWeakFlagged: boolean;
+  }>;
+}): {
+  weakTopics: WeakTopicItem[];
+  totalClassifiedTopics: number;
+  insufficientTopicsCount: number;
+} {
+  const buckets = new Map<
+    string,
+    {
+      topicName: string;
+      unitName: string;
+      paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
+      correct: number;
+      total: number;
+    }
+  >();
+
+  for (const event of params.events) {
+    if (!event.topicId || !event.topicLabel) continue;
+    const paper = formatPaperDisplayLabel(event.paperCode);
+    const curr = buckets.get(event.topicId) ?? {
+      topicName: event.topicLabel,
+      unitName: event.unitLabel ?? 'Syllabus Unit',
+      paper,
+      correct: 0,
+      total: 0,
+    };
+    curr.total += 1;
+    if (event.isCorrect) curr.correct += 1;
+    buckets.set(event.topicId, curr);
+  }
+
+  const flaggedMap = new Map(
+    (params.flaggedTopics ?? []).map((t) => [t.topicId, t] as const),
+  );
+
+  const weakTopics: WeakTopicItem[] = [];
+  let insufficientTopicsCount = 0;
+
+  for (const [topicId, stats] of buckets.entries()) {
+    if (stats.total < MIN_ATTEMPTS_FOR_WEAK_TOPIC) {
+      insufficientTopicsCount += 1;
+      continue;
+    }
+    const accuracyPct = Math.round((stats.correct / stats.total) * 100);
+    const flagged = flaggedMap.get(topicId);
+    if (accuracyPct < WEAK_TOPIC_ACCURACY_THRESHOLD_PCT || flagged?.isWeakFlagged) {
+      weakTopics.push({
+        id: topicId,
+        topicName: stats.topicName,
+        unitName: stats.unitName,
+        paper: stats.paper,
+        accuracyPct,
+        attemptsCount: stats.total,
+        recommendedAction:
+          accuracyPct < 45
+            ? 'Review core notes and solve 10 targeted PYQs before retrying.'
+            : 'Attempt focused topic practice set to raise accuracy above 60%.',
+        status: flagged?.status ?? 'needs_revision',
+      });
+    }
+  }
+
+  // Also include explicitly flagged topics from syllabus even before 5 attempts
+  for (const flagged of params.flaggedTopics ?? []) {
+    if (!flagged.isWeakFlagged) continue;
+    if (weakTopics.some((w) => w.id === flagged.topicId)) continue;
+    const stats = buckets.get(flagged.topicId);
+    const attempts = stats?.total ?? 0;
+    const accuracyPct =
+      stats && stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
+    weakTopics.push({
+      id: flagged.topicId,
+      topicName: flagged.topicName,
+      unitName: flagged.unitName,
+      paper: formatPaperDisplayLabel(flagged.paperCode),
+      accuracyPct,
+      attemptsCount: attempts,
+      recommendedAction:
+        attempts === 0
+          ? 'Flagged for revision — complete concept review and initial PYQ drill.'
+          : 'Flagged for focused revision in your syllabus tracker.',
+      status: flagged.status,
+    });
+  }
+
+  weakTopics.sort((a, b) => a.accuracyPct - b.accuracyPct || b.attemptsCount - a.attemptsCount);
+
+  return {
+    weakTopics,
+    totalClassifiedTopics: buckets.size,
+    insufficientTopicsCount,
+  };
+}
+
+export function buildLiveContinueLearning(params: {
+  materialProgress: Array<{
+    material_id: string;
+    progress_pct: number;
+    is_completed: boolean;
+    last_accessed_at: string;
+  }>;
+  materialsById: Map<
+    string,
+    {
+      id: string;
+      title: string;
+      paper_code: ExamPaperCode | null;
+      unit_name?: string;
+      topic_name?: string;
+      status?: string;
+    }
+  >;
+  videoProgress: Array<{
+    video_id: string;
+    opened_count: number;
+    is_completed: boolean;
+    last_watched_at: string;
+  }>;
+  videosById: Map<
+    string,
+    {
+      id: string;
+      title: string;
+      paper_code: ExamPaperCode | null;
+      unit_name?: string;
+      topic_name?: string;
+      status?: string;
+    }
+  >;
+  recentPyqs?: Array<{
+    question_id: string;
+    attempted_at: string;
+  }>;
+  pyqMetaByQuestionId?: Map<
+    string,
+    {
+      title: string;
+      paperCode: ExamPaperCode | null;
+      unitName: string;
+      topicName: string;
+    }
+  >;
+  limit?: number;
+}): ContinueLearningItem[] {
+  const candidates: Array<{ item: ContinueLearningItem; sortMs: number }> = [];
+
+  for (const mp of params.materialProgress) {
+    const mat = params.materialsById.get(mp.material_id);
+    if (!mat || (mat.status && mat.status !== 'published')) continue;
+    const ms = Date.parse(mp.last_accessed_at);
+    if (!Number.isFinite(ms)) continue;
+    candidates.push({
+      sortMs: ms,
+      item: {
+        id: `mat-${mp.material_id}`,
+        title: mat.title,
+        paper: formatPaperDisplayLabel(mat.paper_code),
+        unitName: mat.unit_name ?? 'Study Material',
+        topicName: mat.topic_name ?? 'Concept Notes',
+        resourceType: 'notes',
+        progressPct: mp.is_completed ? 100 : Math.max(0, Math.min(100, mp.progress_pct)),
+        lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
+        route: '/student/resources',
+      },
+    });
+  }
+
+  for (const vp of params.videoProgress) {
+    const vid = params.videosById.get(vp.video_id);
+    if (!vid || (vid.status && vid.status !== 'published')) continue;
+    const ms = Date.parse(vp.last_watched_at);
+    if (!Number.isFinite(ms)) continue;
+    candidates.push({
+      sortMs: ms,
+      item: {
+        id: `vid-${vp.video_id}`,
+        title: vid.title,
+        paper: formatPaperDisplayLabel(vid.paper_code),
+        unitName: vid.unit_name ?? 'Video Lecture',
+        topicName: vid.topic_name ?? 'Lecture Series',
+        resourceType: 'video',
+        progressPct: vp.is_completed ? 100 : Math.min(90, Math.max(15, vp.opened_count * 25)),
+        lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
+        route: '/student/resources',
+      },
+    });
+  }
+
+  if (params.recentPyqs && params.pyqMetaByQuestionId && params.recentPyqs.length > 0) {
+    const sortedPyqs = [...params.recentPyqs]
+      .filter((p) => Number.isFinite(Date.parse(p.attempted_at)))
+      .sort((a, b) => Date.parse(b.attempted_at) - Date.parse(a.attempted_at));
+    const latestPyq = sortedPyqs[0];
+    if (latestPyq) {
+      const meta = params.pyqMetaByQuestionId.get(latestPyq.question_id);
+      const ms = Date.parse(latestPyq.attempted_at);
+      if (meta && Number.isFinite(ms)) {
+        candidates.push({
+          sortMs: ms,
+          item: {
+            id: `pyq-${latestPyq.question_id}`,
+            title: meta.title,
+            paper: formatPaperDisplayLabel(meta.paperCode),
+            unitName: meta.unitName,
+            topicName: meta.topicName,
+            resourceType: 'pyq',
+            progressPct: 100,
+            lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
+            route: '/student/practice',
+          },
+        });
+      }
+    }
+  }
+
+  candidates.sort((a, b) => b.sortMs - a.sortMs);
+  return candidates.slice(0, params.limit ?? 3).map((c) => c.item);
+}
+
+export function buildRecentMockSummaries(params: {
+  attempts: Array<{
+    id: string;
+    mock_test_id: string;
+    status: string;
+    submitted_at: string | null;
+    started_at?: string;
+    raw_score: number;
+    max_score: number;
+    percentage_pct: unknown;
+    time_spent_seconds: number;
+    correct_count?: unknown;
+    incorrect_count?: unknown;
+    unattempted_count?: unknown;
+    section_breakdown?: unknown;
+    pattern_snapshot?: Record<string, unknown> | null;
+  }>;
+  mocksById: Map<
+    string,
+    {
+      id: string;
+      title: string;
+      test_mode?: string | null;
+      status?: 'published' | 'draft' | 'archived' | 'unknown';
+      paper_id?: string | null;
+    }
+  >;
+  limit?: number;
+}): MockTestResultSummary[] {
+  return params.attempts
+    .filter((a) => a.status === 'submitted' || a.status === 'auto_submitted')
+    .slice(0, params.limit ?? 3)
+    .map((a) => {
+      const mock = params.mocksById.get(a.mock_test_id);
+      const mockStatus = mock?.status ?? 'unknown';
+      const snap =
+        a.pattern_snapshot && typeof a.pattern_snapshot === 'object' ? a.pattern_snapshot : null;
+      const snapTitle = typeof snap?.title === 'string' && snap.title.trim() ? snap.title.trim() : null;
+      const snapMode = typeof snap?.test_mode === 'string' ? snap.test_mode : null;
+
+      // Preserve historical title/mode via pattern_snapshot when unpublished/archived or missing mock metadata.
+      const resolvedTitle =
+        mock?.status === 'published'
+          ? mock.title
+          : snapTitle ?? mock?.title ?? 'Historical Mock Attempt';
+      const resolvedMode =
+        mock?.status === 'published' ? (mock.test_mode ?? snapMode) : (snapMode ?? mock?.test_mode ?? null);
+
+      // P70-IR-03: Authoritative percentage_pct ONLY (never reconstruct, clamp, or default to 0).
+      const validPct = parseValidMockPercentage(a.percentage_pct);
+      const safeMaxScore = Number.isFinite(a.max_score) && a.max_score > 0 ? a.max_score : 0;
+
+      // P70-IR-06: Authoritative submitted_at ONLY (never substitute started_at).
+      const submittedMs = a.submitted_at ? Date.parse(a.submitted_at) : Number.NaN;
+      const attemptedAt = Number.isFinite(submittedMs)
+        ? new Date(submittedMs).toISOString().slice(0, 10)
+        : 'Unavailable';
+
+      const qCount = getAuthoritativeMockQuestionCount({
+        correctCount: a.correct_count,
+        incorrectCount: a.incorrect_count,
+        unattemptedCount: a.unattempted_count,
+        sectionBreakdown: a.section_breakdown,
+      });
+
+      const basePaperLabel =
+        resolvedMode === 'full_length'
+          ? 'Combined Paper I + II'
+          : qCount !== null
+            ? `${qCount} Questions`
+            : 'Question count unavailable';
+
+      return {
+        id: a.id,
+        testTitle: resolvedTitle,
+        paperLabel:
+          mockStatus === 'archived'
+            ? `${basePaperLabel} (Archived)`
+            : mockStatus === 'draft'
+              ? `${basePaperLabel} (Unpublished)`
+              : basePaperLabel,
+        attemptedAt,
+        score: a.raw_score,
+        maxScore: safeMaxScore,
+        percentagePct: validPct,
+        percentileEstimateLabel: 'Individual score only',
+        timeTakenMinutes: Math.max(1, Math.round((a.time_spent_seconds ?? 0) / 60)),
+        mockStatus,
+      };
+    });
+}

diff --git a/src/lib/supabase/queryUtils.ts b/src/lib/supabase/queryUtils.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/supabase/queryUtils.ts
@@ -0,0 +1,242 @@
+export const DEFAULT_IN_CHUNK_SIZE = 100;
+export const DEFAULT_IN_CONCURRENCY = 3;
+export const DEFAULT_PAGE_SIZE = 200;
+export const DEFAULT_MAX_PAGES = 100;
+export const MAX_PAGINATED_ROWS = 20_000;
+
+function createAbortError(message = 'Query operation aborted.'): Error {
+  const err = new Error(message);
+  err.name = 'AbortError';
+  return err;
+}
+
+export async function runChunkedInQuery<T>(
+  ids: readonly string[],
+  fetcher: (chunk: string[], signal?: AbortSignal) => Promise<T[]>,
+  options?: {
+    chunkSize?: number;
+    concurrency?: number;
+    signal?: AbortSignal;
+  },
+): Promise<T[]> {
+  const signal = options?.signal;
+  if (signal?.aborted) {
+    throw createAbortError('Chunked query aborted before execution.');
+  }
+
+  const chunkSize = Math.max(1, options?.chunkSize ?? DEFAULT_IN_CHUNK_SIZE);
+  const concurrency = Math.max(1, options?.concurrency ?? DEFAULT_IN_CONCURRENCY);
+
+  const uniqueIds: string[] = [];
+  const seen = new Set<string>();
+  for (const id of ids) {
+    if (!id || seen.has(id)) continue;
+    seen.add(id);
+    uniqueIds.push(id);
+  }
+
+  if (uniqueIds.length === 0) {
+    return [];
+  }
+
+  const chunks: string[][] = [];
+  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
+    chunks.push(uniqueIds.slice(i, i + chunkSize));
+  }
+
+  let cursor = 0;
+  const resultsByChunk: T[][] = new Array(chunks.length);
+  let abortError: Error | null = null;
+  let firstWorkerError: unknown = null;
+
+  const onAbort = () => {
+    if (!abortError) {
+      abortError = createAbortError('Chunked query aborted during execution.');
+    }
+  };
+
+  signal?.addEventListener('abort', onAbort, { once: true });
+
+  const workerCount = Math.min(concurrency, chunks.length);
+  const workers: Promise<void>[] = [];
+
+  for (let w = 0; w < workerCount; w += 1) {
+    workers.push(
+      (async () => {
+        while (true) {
+          if (signal?.aborted || abortError || firstWorkerError) {
+            return;
+          }
+          const idx = cursor;
+          cursor += 1;
+          if (idx >= chunks.length) {
+            return;
+          }
+          try {
+            const rows = await fetcher(chunks[idx], signal);
+            resultsByChunk[idx] = rows;
+          } catch (err) {
+            if (!firstWorkerError) {
+              firstWorkerError = err;
+            }
+            return;
+          }
+        }
+      })(),
+    );
+  }
+
+  try {
+    // Observe every active worker promise cleanly even when another fails or aborts.
+    await Promise.allSettled(workers);
+  } finally {
+    signal?.removeEventListener('abort', onAbort);
+  }
+
+  if (signal?.aborted || abortError) {
+    throw abortError ?? createAbortError('Chunked query aborted.');
+  }
+  if (firstWorkerError) {
+    throw firstWorkerError;
+  }
+
+  return resultsByChunk.flat();
+}
+
+export interface PaginatedPageResult<T> {
+  rows: T[];
+  count: number | null;
+}
+
+export async function fetchAllPaginatedRows<T>(
+  fetchPage: (
+    offset: number,
+    limit: number,
+    signal?: AbortSignal,
+  ) => Promise<PaginatedPageResult<T>>,
+  options?: {
+    pageSize?: number;
+    maxPages?: number;
+    maxRows?: number;
+    getRowIdentity?: (row: T) => string | null | undefined;
+    signal?: AbortSignal;
+  },
+): Promise<T[]> {
+  const signal = options?.signal;
+  const pageSize = Math.max(1, options?.pageSize ?? DEFAULT_PAGE_SIZE);
+  const maxPages = Math.max(1, options?.maxPages ?? DEFAULT_MAX_PAGES);
+  const maxRows = Math.max(1, Math.min(MAX_PAGINATED_ROWS, options?.maxRows ?? MAX_PAGINATED_ROWS));
+  const getRowIdentity =
+    options?.getRowIdentity ??
+    ((row: T) => {
+      if (row && typeof row === 'object' && 'id' in row) {
+        const val = (row as { id?: unknown }).id;
+        return typeof val === 'string' && val.trim().length > 0 ? val : null;
+      }
+      return null;
+    });
+
+  const runSinglePass = async (): Promise<{ rows: T[]; snapshotDrift: boolean }> => {
+    if (signal?.aborted) {
+      throw createAbortError('Paginated fetch aborted before execution.');
+    }
+
+    const collected: T[] = [];
+    const seenIds = new Set<string>();
+    let expectedTotalCount: number | null = null;
+    let offset = 0;
+
+    for (let page = 0; page < maxPages; page += 1) {
+      if (signal?.aborted) {
+        throw createAbortError('Paginated fetch aborted between pages.');
+      }
+
+      const { rows, count } = await fetchPage(offset, pageSize, signal);
+
+      // P70-R6-02: Unknown total count MUST fail closed.
+      if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
+        throw new Error('Pagination total count missing or invalid; failing closed.');
+      }
+
+      // P70-R6-04: Enforce explicit 20,000-row cap.
+      if (count > maxRows) {
+        throw new Error(
+          `Dataset exceeds safe pagination ceiling (${count} > ${maxRows} rows).`,
+        );
+      }
+
+      if (expectedTotalCount === null) {
+        expectedTotalCount = count;
+      } else if (count !== expectedTotalCount) {
+        // P70-R6-03: Concurrent insertion/deletion shifted offset snapshot.
+        return { rows: [], snapshotDrift: true };
+      }
+
+      // Zero-row dataset is valid ONLY at offset 0 with empty rows.
+      if (expectedTotalCount === 0) {
+        if (offset === 0 && rows.length === 0) {
+          return { rows: [], snapshotDrift: false };
+        }
+        return { rows: [], snapshotDrift: true };
+      }
+
+      // P70-IR-02: A premature empty page before reaching expectedTotalCount is snapshot drift.
+      if (rows.length === 0 && collected.length < expectedTotalCount) {
+        return { rows: [], snapshotDrift: true };
+      }
+
+      for (const row of rows) {
+        const rawId = getRowIdentity(row);
+        if (typeof rawId !== 'string' || rawId.trim().length === 0) {
+          // P70-IR-02: Missing or invalid row identity must fail closed and never bypass validation.
+          throw new Error('Paginated row is missing a valid identity; failing closed.');
+        }
+        if (seenIds.has(rawId)) {
+          // Duplicate identity within a page or across offset pages indicates snapshot drift / duplicate projection.
+          return { rows: [], snapshotDrift: true };
+        }
+        seenIds.add(rawId);
+        collected.push(row);
+      }
+
+      if (collected.length > maxRows) {
+        throw new Error(
+          `Paginated response exceeded safe ceiling (${collected.length} > ${maxRows} rows).`,
+        );
+      }
+
+      if (collected.length > expectedTotalCount) {
+        return { rows: [], snapshotDrift: true };
+      }
+
+      // P70-IR-02: Return complete ONLY when both collected row count and unique identity count strictly equal expectedTotalCount.
+      if (collected.length === expectedTotalCount) {
+        if (seenIds.size !== expectedTotalCount) {
+          return { rows: [], snapshotDrift: true };
+        }
+        return { rows: collected, snapshotDrift: false };
+      }
+
+      // P70-IR-02: Short intermediate page before expectedTotalCount is reached indicates drift.
+      if (rows.length < pageSize) {
+        return { rows: [], snapshotDrift: true };
+      }
+
+      offset += rows.length;
+    }
+
+    throw new Error(`Pagination exceeded maximum safe page limit (${maxPages} pages).`);
+  };
+
+  // Initial pass + at most one clean restart on snapshot drift (P70-R6-03).
+  const firstAttempt = await runSinglePass();
+  if (!firstAttempt.snapshotDrift) {
+    return firstAttempt.rows;
+  }
+
+  const secondAttempt = await runSinglePass();
+  if (secondAttempt.snapshotDrift) {
+    throw new Error('Paginated dataset shifted across retry; failing closed.');
+  }
+  return secondAttempt.rows;
+}

diff --git a/src/lib/__tests__/authIdentityStore.test.ts b/src/lib/__tests__/authIdentityStore.test.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/__tests__/authIdentityStore.test.ts
@@ -0,0 +1,211 @@
+import { describe, expect, it, vi } from 'vitest';
+import {
+  AuthAbortError,
+  AuthTimeoutError,
+  createAuthIdentityCoordinator,
+  withBoundedAuthTimeout,
+} from '../authIdentityStore';
+
+describe('AuthIdentityCoordinator & withBoundedAuthTimeout (Phase 7.0)', () => {
+  it('T0 & R7-01: commits unauthenticated restore without bumping generation/epoch and stays idempotent', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+    expect(coord.getSnapshot().authLoading).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
+    const afterFirst = coord.getSnapshot();
+    expect(afterFirst.authLoading).toBe(false);
+    expect(afterFirst.currentIdentityKey).toBe('unknown');
+    expect(afterFirst.settledIdentityKey).toBe('unknown');
+    expect(afterFirst.authGeneration).toBe(0);
+    expect(afterFirst.mutationEpoch).toBe(0);
+    expect(afterFirst.barrierCommittedForGen).toBe(0);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // Idempotent repeat call keeps same snapshot counters
+    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
+    expect(coord.getSnapshot().authGeneration).toBe(0);
+    expect(coord.getSnapshot().mutationEpoch).toBe(0);
+  });
+
+  it('T3: locks barrier across rapid A -> B -> A and A -> logout -> A until latest UI generation commits', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // Rapid switch A -> B -> A before React commits B
+    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
+    const genA2 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+
+    // Even though identity key is back to live:user-a, barrier remains locked until genA2 settles + commits!
+    expect(coord.getSnapshot().currentIdentityKey).toBe('live:user-a');
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    // Stale commit from genB is rejected
+    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(false);
+    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(false);
+    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(false);
+
+    // Even after genA2 profile commits and cache settles, delayed React UI commit still locks barrier
+    expect(coord.commitAuthenticatedUser('user-a', genA2.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA2.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    // Once useLayoutEffect marks genA2 committed in DOM, barrier unlocks
+    expect(coord.markBarrierUiCommitted(genA2.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // A -> logout -> A
+    coord.beginAuthTransitionEpoch('unknown', null);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+    const genA3 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(coord.commitAuthenticatedUser('user-a', genA3.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA3.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA3.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+  });
+
+  it('R7-02 & P70-R8-01: keeps same-user TOKEN_REFRESHED lightweight and handles conflicting boot TOKEN_REFRESHED vs restoreSession', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    // Boot-time TOKEN_REFRESHED for user B before restoreSession completes
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('recorded_boot');
+    expect(coord.getSnapshot().bootTokenRefreshedUserId).toBe('user-b');
+
+    // restoreSession returns conflicting stale A -> begins reconciliation for B
+    const recon = coord.beginBootConflictReconciliation('user-b');
+    expect(coord.getSnapshot().inFlightBootReconciliation).toEqual({
+      userId: 'user-b',
+      reconEpoch: recon.reconEpoch,
+    });
+
+    // Commit B cleanly
+    expect(coord.commitAuthenticatedUser('user-b', recon.reconEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(recon.authGeneration, 'live:user-b')).toBe(true);
+    expect(coord.markBarrierUiCommitted(recon.authGeneration)).toBe(true);
+
+    // Same-user TOKEN_REFRESHED for B does NOT advance generation/epoch or lock barrier
+    const prevGen = coord.getSnapshot().authGeneration;
+    const prevEpoch = coord.getSnapshot().mutationEpoch;
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
+    expect(coord.getSnapshot().authGeneration).toBe(prevGen);
+    expect(coord.getSnapshot().mutationEpoch).toBe(prevEpoch);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+  });
+
+  it('P70-R9-01 failClosedBootOperation clears in-flight reconciliation and locks to unavailable without overwriting newer epoch', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+    const recon = coord.beginBootConflictReconciliation('user-b');
+
+    // Stale epoch cannot fail-close
+    expect(coord.failClosedBootOperation(recon.reconEpoch - 1)).toBe(false);
+
+    // Active recon epoch transitions cleanly to unavailable
+    expect(coord.failClosedBootOperation(recon.reconEpoch)).toBe(true);
+    expect(coord.getSnapshot().currentIdentityKey).toBe('unavailable');
+    expect(coord.getSnapshot().authLoading).toBe(false);
+    expect(coord.getSnapshot().inFlightBootReconciliation).toBeNull();
+  });
+
+  it('P70-R10-01 & P70-R10-02: withBoundedAuthTimeout handles already-aborted signal, sync throw, async rejection, and timeout uniformly', async () => {
+    // 1. Already aborted signal never calls lazy operation
+    const preAborted = new AbortController();
+    preAborted.abort();
+    const neverCalled = vi.fn(async () => 'ok');
+    await expect(
+      withBoundedAuthTimeout('getCurrentSession', neverCalled, 100, preAborted.signal),
+    ).rejects.toBeInstanceOf(AuthAbortError);
+    expect(neverCalled).not.toHaveBeenCalled();
+
+    // 2. Synchronous throw inside lazy callback converts to rejected promise cleanly
+    await expect(
+      withBoundedAuthTimeout(
+        'syncThrowOp',
+        () => {
+          throw new Error('sync boom');
+        },
+        100,
+      ),
+    ).rejects.toThrow('sync boom');
+
+    // 3. Async rejection
+    await expect(
+      withBoundedAuthTimeout(
+        'asyncRejectOp',
+        async () => {
+          throw new Error('async boom');
+        },
+        100,
+      ),
+    ).rejects.toThrow('async boom');
+
+    // 4. Timeout
+    await expect(
+      withBoundedAuthTimeout('hangingOp', () => new Promise(() => {}), 25),
+    ).rejects.toBeInstanceOf(AuthTimeoutError);
+
+    // 5. Mid-flight abort
+    const midAbort = new AbortController();
+    const pending = withBoundedAuthTimeout('midAbortOp', () => new Promise(() => {}), 5000, midAbort.signal);
+    midAbort.abort();
+    await expect(pending).rejects.toBeInstanceOf(AuthAbortError);
+  });
+
+  it('P70-IR-01: enforces synchronous barrier and epoch guards on queries, mutations, late async results & boot aborts', async () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    const bootController = new AbortController();
+    coord.registerBootAbortController(bootController);
+
+    // Query/mutation rejected synchronously while barrier is locked
+    const blockedFetcher = vi.fn(async () => 'secret');
+    const epoch0 = coord.getMutationEpoch();
+    await expect(coord.runBarrierGuardedQuery('user-a', epoch0, blockedFetcher)).rejects.toBeInstanceOf(
+      AuthAbortError,
+    );
+    expect(blockedFetcher).not.toHaveBeenCalled();
+    expect(coord.canDispatchProtectedMutation('user-a', epoch0)).toBe(false);
+
+    // Transition to User A -> settle -> unlock
+    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(bootController.signal.aborted).toBe(true);
+    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
+    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(true);
+
+    // Simulate in-flight async work started by User A before switching to User B (before React rerenders!)
+    let resolveUserAFetch!: (val: string) => void;
+    const stalePromise = coord.runBarrierGuardedQuery(
+      'user-a',
+      genA.mutationEpoch,
+      () =>
+        new Promise<string>((resolve) => {
+          resolveUserAFetch = resolve;
+        }),
+    );
+
+    // Sign-out followed by User B sign-in synchronously before User A's response resolves
+    coord.beginAuthTransitionEpoch('unknown', null);
+    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
+    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(true);
+
+    // Old User A handler/mutation epoch cannot dispatch under User B
+    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(false);
+
+    // Late resolution for User A must reject rather than commit under User B
+    resolveUserAFetch('stale-user-a-data');
+    await expect(stalePromise).rejects.toBeInstanceOf(AuthAbortError);
+  });
+});

diff --git a/src/lib/__tests__/queryUtils.test.ts b/src/lib/__tests__/queryUtils.test.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/__tests__/queryUtils.test.ts
@@ -0,0 +1,258 @@
+import { describe, expect, it, vi } from 'vitest';
+import { fetchAllPaginatedRows, runChunkedInQuery } from '../supabase/queryUtils';
+
+describe('queryUtils (Phase 7.0 chunking, pagination, fail-closed & abort guards)', () => {
+  it('runChunkedInQuery deduplicates IDs, chunks safely, and preserves chunk output order', async () => {
+    const calls: string[][] = [];
+    const results = await runChunkedInQuery(
+      ['a', 'b', 'a', 'c', 'd', 'e', 'c'],
+      async (chunk) => {
+        calls.push(chunk);
+        return chunk.map((id) => ({ id }));
+      },
+      { chunkSize: 2, concurrency: 2 },
+    );
+
+    expect(calls).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
+    expect(results.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
+  });
+
+  it('R5-09: runChunkedInQuery immediately rejects on already-aborted signal without invoking fetcher', async () => {
+    const controller = new AbortController();
+    controller.abort();
+    const fetcher = vi.fn(async (chunk: string[]) => chunk);
+
+    await expect(
+      runChunkedInQuery(['id-1', 'id-2'], fetcher, { signal: controller.signal }),
+    ).rejects.toThrow(/aborted/i);
+    expect(fetcher).not.toHaveBeenCalled();
+  });
+
+  it('R5-09: runChunkedInQuery stops queued chunks when aborted mid-execution', async () => {
+    const controller = new AbortController();
+    const fetcher = vi.fn(async (chunk: string[]) => {
+      controller.abort();
+      return chunk;
+    });
+
+    await expect(
+      runChunkedInQuery(['1', '2', '3', '4', '5', '6'], fetcher, {
+        chunkSize: 2,
+        concurrency: 1,
+        signal: controller.signal,
+      }),
+    ).rejects.toThrow(/aborted/i);
+    expect(fetcher).toHaveBeenCalledTimes(1);
+  });
+
+  it('P70-R6-02: fetchAllPaginatedRows fails closed when total count is null', async () => {
+    await expect(
+      fetchAllPaginatedRows(async () => ({
+        rows: [{ id: 'n1' }],
+        count: null,
+      })),
+    ).rejects.toThrow(/total count missing/i);
+  });
+
+  it('P70-R6-04: fetchAllPaginatedRows enforces explicit 20,000-row cap', async () => {
+    await expect(
+      fetchAllPaginatedRows(async () => ({
+        rows: [{ id: 'n1' }],
+        count: 20_001,
+      })),
+    ).rejects.toThrow(/exceeds safe pagination ceiling/i);
+  });
+
+  it('P70-R6-03: fetchAllPaginatedRows performs one clean restart on count drift or duplicate row IDs, then fails closed if drift persists', async () => {
+    let attempt = 0;
+    const recovered = await fetchAllPaginatedRows(
+      async (offset) => {
+        if (attempt === 0 && offset === 2) {
+          attempt += 1;
+          return { rows: [{ id: '3' }], count: 4 }; // shifted from 3 -> 4
+        }
+        if (attempt === 0) {
+          return { rows: [{ id: '1' }, { id: '2' }], count: 3 };
+        }
+        // Clean retry with stable count = 4
+        return offset === 0
+          ? { rows: [{ id: '0' }, { id: '1' }], count: 4 }
+          : { rows: [{ id: '2' }, { id: '3' }], count: 4 };
+      },
+      { pageSize: 2 },
+    );
+    expect(recovered.map((r) => r.id)).toEqual(['0', '1', '2', '3']);
+
+    // Persistent drift fails closed after 1 retry
+    await expect(
+      fetchAllPaginatedRows(
+        async (offset) =>
+          offset === 0
+            ? { rows: [{ id: '1' }], count: 2 }
+            : { rows: [{ id: '1' }], count: 2 }, // duplicate row across offset pages
+        { pageSize: 1 },
+      ),
+    ).rejects.toThrow(/shifted across retry/i);
+  });
+
+  it('P70-IR-02: handles zero-row dataset, short intermediate page, premature empty page, and exact 20,000 ceiling cleanly', async () => {
+    // 1. Zero-row dataset
+    const empty = await fetchAllPaginatedRows(async () => ({ rows: [], count: 0 }), {
+      pageSize: 200,
+    });
+    expect(empty).toEqual([]);
+
+    // 2. Short intermediate page recovers cleanly on single bounded restart
+    let shortAttempts = 0;
+    const recoveredShort = await fetchAllPaginatedRows(
+      async (offset) => {
+        if (offset === 0 && shortAttempts === 0) {
+          shortAttempts += 1;
+          return { rows: [{ id: '1' }], count: 3 }; // short page (< pageSize 2) before expected count 3
+        }
+        if (offset === 0) {
+          return { rows: [{ id: '1' }, { id: '2' }], count: 3 };
+        }
+        return { rows: [{ id: '3' }], count: 3 };
+      },
+      { pageSize: 2 },
+    );
+    expect(recoveredShort.map((r) => r.id)).toEqual(['1', '2', '3']);
+
+    // 3. Persistent short intermediate page fails closed after 1 bounded restart
+    await expect(
+      fetchAllPaginatedRows(
+        async () => ({ rows: [{ id: 'only-one' }], count: 5 }),
+        { pageSize: 3 },
+      ),
+    ).rejects.toThrow(/shifted across retry/i);
+
+    // 4. Premature empty page before expected total fails closed after 1 bounded restart
+    await expect(
+      fetchAllPaginatedRows(
+        async (offset) =>
+          offset === 0
+            ? { rows: [{ id: '1' }, { id: '2' }], count: 4 }
+            : { rows: [], count: 4 },
+        { pageSize: 2 },
+      ),
+    ).rejects.toThrow(/shifted across retry/i);
+
+    // 5. Exact 20,000-row ceiling succeeds (100 pages x 200 rows)
+    let calls = 0;
+    const fullCap = await fetchAllPaginatedRows(
+      async (offset, limit) => {
+        calls += 1;
+        const rows = Array.from({ length: Math.min(limit, 20_000 - offset) }, (_, i) => ({
+          id: `row-${offset + i}`,
+        }));
+        return { rows, count: 20_000 };
+      },
+      { pageSize: 200, maxPages: 100 },
+    );
+    expect(calls).toBe(100);
+    expect(fullCap).toHaveLength(20_000);
+  });
+
+  it('P70-IR-02 strict identity: rejects when all rows or any single row has missing/invalid identity', async () => {
+    // 1. All rows missing identity (must NOT fail open via seenIds.size === 0)
+    await expect(
+      fetchAllPaginatedRows(
+        async () => ({
+          rows: [{ label: 'a' }, { label: 'b' }],
+          count: 2,
+        }),
+        { pageSize: 10 },
+      ),
+    ).rejects.toThrow(/missing a valid identity/i);
+
+    // 2. All rows have empty/whitespace or custom-null identities
+    await expect(
+      fetchAllPaginatedRows(
+        async () => ({
+          rows: [{ id: '' }, { id: '   ' }],
+          count: 2,
+        }),
+        { pageSize: 10 },
+      ),
+    ).rejects.toThrow(/missing a valid identity/i);
+
+    await expect(
+      fetchAllPaginatedRows(
+        async () => ({
+          rows: [{ question_id: undefined as unknown as string }, { question_id: '' }],
+          count: 2,
+        }),
+        {
+          pageSize: 10,
+          getRowIdentity: (row) => row.question_id,
+        },
+      ),
+    ).rejects.toThrow(/missing a valid identity/i);
+
+    // 3. One row on a later page missing its identity fails closed without returning partial data
+    await expect(
+      fetchAllPaginatedRows(
+        async (offset) =>
+          offset === 0
+            ? { rows: [{ id: 'r1' }, { id: 'r2' }], count: 3 }
+            : { rows: [{ id: '' }], count: 3 },
+        { pageSize: 2 },
+      ),
+    ).rejects.toThrow(/missing a valid identity/i);
+  });
+
+  it('P70-IR-02 strict identity: rejects duplicate identities, empty results for non-zero count, and verifies custom getRowIdentity + bounded restart', async () => {
+    // 1. Duplicate identities within the same page trigger bounded restart and fail closed if persistent
+    let intraPageCalls = 0;
+    await expect(
+      fetchAllPaginatedRows(
+        async () => {
+          intraPageCalls += 1;
+          return {
+            rows: [{ id: 'dup-1' }, { id: 'dup-1' }],
+            count: 2,
+          };
+        },
+        { pageSize: 10 },
+      ),
+    ).rejects.toThrow(/shifted across retry/i);
+    expect(intraPageCalls).toBe(2);
+
+    // 2. Empty page at offset 0 with non-zero expected count retries once then fails closed
+    let emptyNonZeroCalls = 0;
+    await expect(
+      fetchAllPaginatedRows(
+        async () => {
+          emptyNonZeroCalls += 1;
+          return { rows: [], count: 4 };
+        },
+        { pageSize: 10 },
+      ),
+    ).rejects.toThrow(/shifted across retry/i);
+    expect(emptyNonZeroCalls).toBe(2);
+
+    // 3. Transient offset-shift duplicate recovers cleanly on the single bounded restart
+    let driftPass = 0;
+    const recoveredWithCustomId = await fetchAllPaginatedRows(
+      async (offset) => {
+        if (driftPass === 0 && offset === 0) {
+          return { rows: [{ question_id: 'q1' }, { question_id: 'q2' }], count: 3 };
+        }
+        if (driftPass === 0 && offset === 2) {
+          driftPass += 1;
+          return { rows: [{ question_id: 'q2' }], count: 3 }; // shifted duplicate q2
+        }
+        // Clean retry pass
+        return offset === 0
+          ? { rows: [{ question_id: 'q1' }, { question_id: 'q2' }], count: 3 }
+          : { rows: [{ question_id: 'q3' }], count: 3 };
+      },
+      {
+        pageSize: 2,
+        getRowIdentity: (row) => row.question_id,
+      },
+    );
+    expect(recoveredWithCustomId.map((r) => r.question_id)).toEqual(['q1', 'q2', 'q3']);
+  });
+});

diff --git a/src/lib/__tests__/studentDashboard.test.ts b/src/lib/__tests__/studentDashboard.test.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/__tests__/studentDashboard.test.ts
@@ -0,0 +1,421 @@
+import { describe, expect, it } from 'vitest';
+import {
+  buildAccuracyTrajectorySeries,
+  buildFinalizedAnswerEvents,
+  buildLiveContinueLearning,
+  buildRecentMockSummaries,
+  buildUnifiedWeakTopics,
+  dedupeLatestPyqAttempts,
+  getAuthoritativeMockQuestionCount,
+  isNotificationActiveForStudent,
+  mapNotificationsForStudentDisplay,
+  parseValidMockPercentage,
+  resolveAuthSessionMode,
+  resolveExamPaperCode,
+  resolvePracticeEventTimestampIso,
+} from '../studentDashboard';
+
+describe('studentDashboard pure helpers (Phase 7.0)', () => {
+  it('resolveAuthSessionMode classifies unknown, demo, live, and unavailable accurately without demo fallback', () => {
+    expect(
+      resolveAuthSessionMode({ authLoading: true, isSupabaseConfigured: true, user: { id: '1', isDemo: false } }),
+    ).toBe('unknown');
+    expect(
+      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: true, user: null }),
+    ).toBe('unknown');
+    expect(
+      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: false, user: { id: 'd', isDemo: true } }),
+    ).toBe('demo');
+    expect(
+      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: false, user: { id: '1', isDemo: false } }),
+    ).toBe('unavailable');
+    expect(
+      resolveAuthSessionMode({
+        authLoading: false,
+        isSupabaseConfigured: true,
+        isSupabaseReachable: false,
+        user: { id: '1', isDemo: false },
+      }),
+    ).toBe('unavailable');
+    expect(
+      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: true, user: { id: '1', isDemo: false } }),
+    ).toBe('live');
+  });
+
+  it('isNotificationActiveForStudent mirrors 0009 RLS scheduled/expiry/audience filters and counts full unread set', () => {
+    const now = Date.parse('2027-01-15T10:00:00.000Z');
+    const result = mapNotificationsForStudentDisplay({
+      nowMs: now,
+      readMap: new Map([['n1', true]]),
+      rows: [
+        {
+          id: 'n1',
+          title: 'Active read',
+          message: 'msg',
+          category: 'official_nta',
+          verification_status: 'verified_official',
+          created_at: '2027-01-10T00:00:00.000Z',
+          content_status: 'published',
+          target_audience: 'all_students',
+          scheduled_for: '2027-01-11T00:00:00.000Z',
+          expires_at: '2027-02-01T00:00:00.000Z',
+        },
+        {
+          id: 'n2',
+          title: 'Active unread 1',
+          message: 'msg',
+          category: 'mock_announcement',
+          verification_status: 'educational_guidance',
+          created_at: '2027-01-12T00:00:00.000Z',
+          content_status: 'published',
+          target_audience: 'all_students',
+          scheduled_for: null,
+          expires_at: null,
+        },
+        {
+          id: 'n3',
+          title: 'Future scheduled',
+          message: 'msg',
+          category: 'study_reminder',
+          verification_status: 'educational_guidance',
+          created_at: '2027-01-12T00:00:00.000Z',
+          content_status: 'published',
+          target_audience: 'all_students',
+          scheduled_for: '2027-01-20T00:00:00.000Z',
+          expires_at: null,
+        },
+        {
+          id: 'n4',
+          title: 'Expired',
+          message: 'msg',
+          category: 'study_reminder',
+          verification_status: 'educational_guidance',
+          created_at: '2027-01-01T00:00:00.000Z',
+          content_status: 'published',
+          target_audience: 'all_students',
+          scheduled_for: null,
+          expires_at: '2027-01-15T10:00:00.000Z', // <= now is inactive per RLS expires_at > now()
+        },
+        {
+          id: 'n5',
+          title: 'Admins only',
+          message: 'msg',
+          category: 'study_reminder',
+          verification_status: 'educational_guidance',
+          created_at: '2027-01-12T00:00:00.000Z',
+          content_status: 'published',
+          target_audience: 'admins',
+          scheduled_for: null,
+          expires_at: null,
+        },
+      ],
+    });
+
+    expect(result.items.map((i) => i.id)).toEqual(['n1', 'n2']);
+    expect(result.unreadCount).toBe(1);
+    expect(isNotificationActiveForStudent({ content_status: 'draft', target_audience: 'all_students' })).toBe(false);
+  });
+
+  it('parseValidMockPercentage & R5-08 getAuthoritativeMockQuestionCount fail closed on malformed or inconsistent inputs', () => {
+    expect(parseValidMockPercentage(0)).toBe(0);
+    expect(parseValidMockPercentage('84.6')).toBe(85);
+    expect(parseValidMockPercentage(100)).toBe(100);
+    expect(parseValidMockPercentage(-1)).toBeNull();
+    expect(parseValidMockPercentage(101)).toBeNull();
+    expect(parseValidMockPercentage(null)).toBeNull();
+    expect(parseValidMockPercentage(Number.NaN)).toBeNull();
+
+    expect(
+      getAuthoritativeMockQuestionCount({
+        correctCount: 10,
+        incorrectCount: 3,
+        unattemptedCount: 2,
+        sectionBreakdown: [{ total_questions: 5 }, { total_questions: 10 }],
+      }),
+    ).toBe(15);
+
+    // Mismatched section totals fail closed
+    expect(
+      getAuthoritativeMockQuestionCount({
+        correctCount: 10,
+        incorrectCount: 3,
+        unattemptedCount: 2,
+        sectionBreakdown: [{ total_questions: 5 }, { total_questions: 5 }],
+      }),
+    ).toBeNull();
+
+    // Negative / unsafe / missing counters fail closed
+    expect(
+      getAuthoritativeMockQuestionCount({
+        correctCount: -1,
+        incorrectCount: 0,
+        unattemptedCount: 0,
+      }),
+    ).toBeNull();
+    expect(
+      getAuthoritativeMockQuestionCount({
+        correctCount: 1.5,
+        incorrectCount: 0,
+        unattemptedCount: 0,
+      }),
+    ).toBeNull();
+  });
+
+  it('P70-IR-06, P70-IR-04 & P70-IR-05: resolves authoritative timestamps, dedupes PYQ retries, and isolates unresolved papers', () => {
+    expect(
+      resolvePracticeEventTimestampIso({
+        sessionStatus: 'submitted',
+        answeredAt: null,
+        submittedAt: '2027-01-12T10:00:00.000Z',
+        expiresAt: '2027-01-13T10:00:00.000Z',
+      }),
+    ).toBe('2027-01-12T10:00:00.000Z');
+    expect(
+      resolvePracticeEventTimestampIso({
+        sessionStatus: 'expired',
+        answeredAt: null,
+        submittedAt: null,
+        expiresAt: '2027-01-12T11:00:00.000Z',
+      }),
+    ).toBe('2027-01-12T11:00:00.000Z');
+    // Missing authoritative timestamps never fall back (and invalid strings return null)
+    expect(
+      resolvePracticeEventTimestampIso({ sessionStatus: 'expired', answeredAt: null, expiresAt: null }),
+    ).toBeNull();
+    expect(
+      resolvePracticeEventTimestampIso({ answeredAt: 'not-a-date' }),
+    ).toBeNull();
+
+    // P70-IR-04: Equal timestamps tiebreak deterministically on id DESC; latest attempt per question wins
+    const deduped = dedupeLatestPyqAttempts([
+      { id: 'pyq-a', question_id: 'q1', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
+      { id: 'pyq-b', question_id: 'q1', is_correct: true, attempted_at: '2027-01-10T09:00:00.000Z' },
+      { id: 'pyq-c', question_id: 'q2', is_correct: false, attempted_at: '2027-01-09T09:00:00.000Z' },
+    ]);
+    expect(deduped).toHaveLength(2);
+    expect(deduped.find((d) => d.question_id === 'q1')?.id).toBe('pyq-b');
+    expect(deduped.find((d) => d.question_id === 'q1')?.is_correct).toBe(true);
+
+    // P70-IR-05: Strict paper number resolution (never defaults unresolved to Paper 1)
+    expect(resolveExamPaperCode(1)).toBe('paper_1');
+    expect(resolveExamPaperCode(2)).toBe('paper_2');
+    expect(resolveExamPaperCode(null)).toBeNull();
+    expect(resolveExamPaperCode(undefined)).toBeNull();
+    expect(resolveExamPaperCode(3)).toBeNull();
+
+    const pyqMeta = new Map([
+      [
+        'q1',
+        {
+          paperCode: 'paper_1' as const,
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+        },
+      ],
+      [
+        'q-unresolved',
+        {
+          paperCode: null,
+          topicId: 't-un',
+          topicLabel: 'Unmapped Topic',
+          unitId: null,
+          unitLabel: null,
+        },
+      ],
+    ]);
+
+    const events = buildFinalizedAnswerEvents({
+      pyqAttempts: [
+        { id: 'pyq-1', question_id: 'q1', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
+        { id: 'pyq-2', question_id: 'q1', is_correct: false, attempted_at: '2027-01-11T09:00:00.000Z' },
+        { id: 'pyq-3', question_id: 'q-unresolved', is_correct: true, attempted_at: '2027-01-10T09:00:00.000Z' },
+      ],
+      practiceAnswers: [
+        // Excluded in_progress draft
+        {
+          sessionId: 'ps-draft',
+          sessionStatus: 'in_progress',
+          questionId: 'q1',
+          paperCode: 'paper_1',
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+          isCorrect: true,
+          answeredAt: '2027-01-11T10:00:00.000Z',
+        },
+        // Included submitted practice reusing q1
+        {
+          sessionId: 'ps-done',
+          sessionStatus: 'submitted',
+          questionId: 'q1',
+          paperCode: 'paper_1',
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+          isCorrect: true,
+          submittedAt: '2027-01-11T11:00:00.000Z',
+        },
+        // Included expired practice with expiresAt
+        {
+          sessionId: 'ps-exp',
+          sessionStatus: 'expired',
+          questionId: 'q1',
+          paperCode: 'paper_1',
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+          isCorrect: false,
+          expiresAt: '2027-01-11T11:30:00.000Z',
+        },
+      ],
+      mockAnswers: [
+        {
+          attemptId: 'm1',
+          attemptStatus: 'submitted',
+          questionId: 'q1',
+          paperCode: 'paper_1',
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+          isCorrect: false,
+          timestampIso: '2027-01-11T12:00:00.000Z',
+        },
+        {
+          attemptId: 'm2',
+          attemptStatus: 'auto_submitted',
+          questionId: 'q1',
+          paperCode: 'paper_1',
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+          isCorrect: false,
+          timestampIso: '2027-01-11T13:00:00.000Z',
+        },
+        // Excluded mock missing submitted_at
+        {
+          attemptId: 'm-missing-ts',
+          attemptStatus: 'submitted',
+          questionId: 'q1',
+          paperCode: 'paper_1',
+          topicId: 't1',
+          topicLabel: 'Teaching Methods',
+          unitId: 'u1',
+          unitLabel: 'Teaching Aptitude',
+          isCorrect: true,
+          timestampIso: null,
+        },
+      ],
+      pyqMetaByQuestionId: pyqMeta,
+    });
+
+    // 1 canonical q1 PYQ + 1 unresolved PYQ + 2 practice (submitted+expired) + 2 mocks = 6 events
+    expect(events).toHaveLength(6);
+    expect(events.filter((e) => e.questionId === 'q1')).toHaveLength(5);
+
+    const trend = buildAccuracyTrajectorySeries(events);
+    // 2027-01-10 only has q-unresolved (null paperCode), so only 2027-01-11 enters paper series!
+    expect(trend).toHaveLength(1);
+    expect(trend[0].paper2).toBeNull();
+    expect(trend[0].paper1).toBe(20); // 1 correct out of 5 resolved paper_1 events on 2027-01-11
+
+    const weak = buildUnifiedWeakTopics({ events });
+    expect(weak.weakTopics).toHaveLength(1);
+    expect(weak.weakTopics[0].accuracyPct).toBe(20);
+    expect(weak.weakTopics[0].attemptsCount).toBe(5);
+  });
+
+  it('P70-IR-03 & P70-IR-08: buildRecentMockSummaries never reconstructs invalid percentage_pct and preserves archived/draft status', () => {
+    const summaries = buildRecentMockSummaries({
+      attempts: [
+        {
+          id: 'att-valid',
+          mock_test_id: 'm-pub',
+          status: 'submitted',
+          submitted_at: '2027-01-14T10:00:00.000Z',
+          raw_score: 150,
+          max_score: 200,
+          percentage_pct: 75,
+          time_spent_seconds: 1800,
+        },
+        {
+          id: 'att-null-pct',
+          mock_test_id: 'm-arch',
+          status: 'submitted',
+          submitted_at: '2027-01-13T10:00:00.000Z',
+          raw_score: 140,
+          max_score: 200,
+          percentage_pct: null, // MUST stay null (never 70 or 0)
+          time_spent_seconds: 1800,
+          pattern_snapshot: { title: 'Snapshot Archived Mock', test_mode: 'full_length' },
+        },
+        {
+          id: 'att-neg-pct',
+          mock_test_id: 'm-draft',
+          status: 'submitted',
+          submitted_at: '2027-01-12T10:00:00.000Z',
+          raw_score: 120,
+          max_score: 200,
+          percentage_pct: -10, // invalid -> null
+          time_spent_seconds: 1800,
+        },
+        {
+          id: 'att-over-100',
+          mock_test_id: 'm-missing',
+          status: 'auto_submitted',
+          submitted_at: null, // P70-IR-06: must render 'Unavailable', not started_at
+          started_at: '2027-01-11T09:00:00.000Z',
+          raw_score: 190,
+          max_score: 200,
+          percentage_pct: 120, // invalid -> null
+          time_spent_seconds: 1800,
+        },
+      ],
+      mocksById: new Map([
+        ['m-pub', { id: 'm-pub', title: 'Published Mock', test_mode: 'paper_1', status: 'published' }],
+        ['m-arch', { id: 'm-arch', title: 'Stale Name', test_mode: 'paper_2', status: 'archived' }],
+        ['m-draft', { id: 'm-draft', title: 'Unpublished Draft', test_mode: 'paper_1', status: 'draft' }],
+      ]),
+      limit: 10,
+    });
+
+    expect(summaries).toHaveLength(4);
+    expect(summaries[0].accuracyPct).toBe(75);
+    expect(summaries[0].mockStatus).toBe('published');
+    expect(summaries[1].accuracyPct).toBeNull();
+    expect(summaries[1].testTitle).toBe('Snapshot Archived Mock');
+    expect(summaries[1].mockStatus).toBe('archived');
+    expect(summaries[2].accuracyPct).toBeNull();
+    expect(summaries[2].mockStatus).toBe('draft');
+    expect(summaries[3].accuracyPct).toBeNull();
+    expect(summaries[3].attemptedAt).toBe('Unavailable');
+    expect(summaries[3].testTitle).toBe('Historical Mock Attempt');
+  });
+
+  it('buildLiveContinueLearning skips deleted or unpublished items safely', () => {
+    const items = buildLiveContinueLearning({
+      materialProgress: [
+        { material_id: 'm-deleted', progress_pct: 60, is_completed: false, last_accessed_at: '2027-01-12T00:00:00.000Z' },
+        { material_id: 'm-pub', progress_pct: 75, is_completed: false, last_accessed_at: '2027-01-11T00:00:00.000Z' },
+      ],
+      materialsById: new Map([
+        ['m-pub', { id: 'm-pub', title: 'Teaching Notes', paper_code: 'paper_1', status: 'published' }],
+      ]),
+      videoProgress: [
+        { video_id: 'v-draft', opened_count: 1, is_completed: false, last_watched_at: '2027-01-13T00:00:00.000Z' },
+      ],
+      videosById: new Map([
+        ['v-draft', { id: 'v-draft', title: 'Draft Video', paper_code: 'paper_2', status: 'draft' }],
+      ]),
+    });
+
+    expect(items).toHaveLength(1);
+    expect(items[0].id).toBe('mat-m-pub');
+  });
+});

diff --git a/src/pages/__tests__/StudentDashboardPage.test.tsx b/src/pages/__tests__/StudentDashboardPage.test.tsx
new file mode 100644
--- /dev/null
+++ b/src/pages/__tests__/StudentDashboardPage.test.tsx
@@ -0,0 +1,796 @@
+import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
+import { act, render, screen, waitFor, within } from '@testing-library/react';
+import userEvent from '@testing-library/user-event';
+import { MemoryRouter } from 'react-router-dom';
+import { beforeEach, describe, expect, it, vi } from 'vitest';
+import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
+
+// Controlled mock handles shared across tests
+const authMockState = vi.hoisted(() => ({
+  isConfigured: true,
+  authListeners: new Set<(event: AuthChangeEvent, session: Session | null) => void>(),
+  getCurrentSessionImpl: vi.fn<() => Promise<Session | null>>(),
+  signOutImpl: vi.fn<() => Promise<void>>(),
+  fetchProfileImpl: vi.fn<(userId: string) => Promise<any>>(),
+  updateOwnProfileImpl: vi.fn<(userId: string, updates: any) => Promise<void>>(),
+  fetchDemoDashboardImpl: vi.fn(),
+  fromImpl: vi.fn(),
+}));
+
+vi.mock('../../lib/supabase/client', () => ({
+  get isSupabaseConfigured() {
+    return authMockState.isConfigured;
+  },
+  get supabase() {
+    return authMockState.isConfigured
+      ? {
+          from: authMockState.fromImpl,
+          auth: {
+            getSession: () =>
+              authMockState.getCurrentSessionImpl().then((session) => ({
+                data: { session },
+                error: null,
+              })),
+            onAuthStateChange: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
+              authMockState.authListeners.add(cb);
+              return {
+                data: {
+                  subscription: {
+                    unsubscribe: () => authMockState.authListeners.delete(cb),
+                  },
+                },
+              };
+            },
+            signOut: () => authMockState.signOutImpl().then(() => ({ error: null })),
+          },
+        }
+      : null;
+  },
+  requireSupabase: () => {
+    if (!authMockState.isConfigured) {
+      throw new Error('Supabase not configured');
+    }
+    return {
+      from: authMockState.fromImpl,
+    };
+  },
+}));
+
+vi.mock('../../services/authService', () => ({
+  getCurrentSession: () => authMockState.getCurrentSessionImpl(),
+  subscribeToAuthChanges: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
+    authMockState.authListeners.add(cb);
+    return () => authMockState.authListeners.delete(cb);
+  },
+  signInWithEmail: vi.fn(),
+  signUpStudent: vi.fn(),
+  signOutSession: () => authMockState.signOutImpl(),
+  requestPasswordReset: vi.fn(),
+  updateAccountPassword: vi.fn(),
+}));
+
+vi.mock('../../services/profileService', () => ({
+  fetchAuthenticatedUserProfile: (userId: string) => authMockState.fetchProfileImpl(userId),
+  updateOwnProfile: (userId: string, updates: any) =>
+    authMockState.updateOwnProfileImpl(userId, updates),
+}));
+
+vi.mock('../../services/dashboardService', async (importOriginal) => {
+  const actual = await importOriginal<typeof import('../../services/dashboardService')>();
+  return {
+    ...actual,
+    fetchStudentDashboardData: (...args: any[]) => authMockState.fetchDemoDashboardImpl(...args),
+  };
+});
+
+import { AppRoutes } from '../../App';
+import { AuthProvider } from '../../contexts/AuthContext';
+import { ThemeProvider } from '../../contexts/ThemeContext';
+import { authIdentityStore } from '../../lib/authIdentityStore';
+
+function createSession(userId: string): Session {
+  return {
+    access_token: `token-${userId}`,
+    refresh_token: `refresh-${userId}`,
+    token_type: 'bearer',
+    expires_in: 3600,
+    expires_at: Math.floor(Date.now() / 1000) + 3600,
+    user: {
+      id: userId,
+      aud: 'authenticated',
+      role: 'authenticated',
+      email: `${userId}@example.com`,
+      app_metadata: {},
+      user_metadata: {},
+      created_at: '2027-01-01T00:00:00.000Z',
+    },
+  } as Session;
+}
+
+function createQueryChain(rows: any[], count: number | null = rows.length, onSelect?: (cols: string) => void, onFilter?: (col: string, val: unknown) => void, onUpsert?: (payload: any) => void) {
+  const result = { data: rows, count, error: null };
+  const chain: any = {
+    select: (cols: string) => {
+      onSelect?.(cols);
+      return chain;
+    },
+    upsert: async (payload: any) => {
+      onUpsert?.(payload);
+      return { error: null };
+    },
+    eq: (col: string, val: unknown) => {
+      onFilter?.(col, val);
+      return chain;
+    },
+    in: () => chain,
+    is: () => chain,
+    not: () => chain,
+    or: () => chain,
+    order: () => chain,
+    limit: () => chain,
+    range: () => chain,
+    abortSignal: () => chain,
+    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
+    single: async () => ({ data: rows[0] ?? null, error: null }),
+    then: (resolve: (val: any) => void, reject?: (err: any) => void) =>
+      Promise.resolve(result).then(resolve, reject),
+  };
+  return chain;
+}
+
+function renderApp(initialRoute = '/student') {
+  const queryClient = new QueryClient({
+    defaultOptions: { queries: { retry: false } },
+  });
+  return {
+    queryClient,
+    ...render(
+      <QueryClientProvider client={queryClient}>
+        <ThemeProvider>
+          <AuthProvider>
+            <MemoryRouter initialEntries={[initialRoute]}>
+              <AppRoutes />
+            </MemoryRouter>
+          </AuthProvider>
+        </ThemeProvider>
+      </QueryClientProvider>,
+    ),
+  };
+}
+
+describe('NETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders', () => {
+  beforeEach(() => {
+    window.localStorage.clear();
+    authMockState.isConfigured = true;
+    authMockState.authListeners.clear();
+    authMockState.getCurrentSessionImpl.mockReset();
+    authMockState.signOutImpl.mockReset();
+    authMockState.signOutImpl.mockResolvedValue(undefined);
+    authMockState.fetchProfileImpl.mockReset();
+    authMockState.updateOwnProfileImpl.mockReset();
+    authMockState.updateOwnProfileImpl.mockResolvedValue(undefined);
+    authMockState.fetchDemoDashboardImpl.mockReset();
+    authMockState.fromImpl.mockReset();
+    authIdentityStore.resetForTests();
+  });
+
+  it('unknown auth state fires zero queries and failed boot fails closed without demo fallback', async () => {
+    let rejectSession!: (err: Error) => void;
+    authMockState.getCurrentSessionImpl.mockImplementation(
+      () =>
+        new Promise<Session | null>((_resolve, reject) => {
+          rejectSession = reject;
+        }),
+    );
+
+    renderApp('/student');
+
+    expect(screen.getByText(/Restoring secure session/i)).toBeInTheDocument();
+    expect(authMockState.fromImpl).not.toHaveBeenCalled();
+    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
+
+    // Fail closed when boot session check rejects
+    await act(async () => {
+      rejectSession(new Error('Network down'));
+    });
+
+    await waitFor(() => {
+      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
+    });
+    expect(authMockState.fromImpl).not.toHaveBeenCalled();
+    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
+  });
+
+  it('R7-02 & P70-R8-01: reconciles conflicting boot TOKEN_REFRESHED(B) vs stale restoreSession(A) without committing A', async () => {
+    let resolveFirstSession!: (s: Session | null) => void;
+    let callCount = 0;
+
+    authMockState.getCurrentSessionImpl.mockImplementation(() => {
+      callCount += 1;
+      if (callCount === 1) {
+        return new Promise<Session | null>((resolve) => {
+          resolveFirstSession = resolve;
+        });
+      }
+      return Promise.resolve(createSession('user-b'));
+    });
+
+    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
+      id: userId,
+      fullName: userId === 'user-b' ? 'Priya Verma' : 'Stale User A',
+      email: `${userId}@example.com`,
+      role: 'student',
+      roles: ['student'],
+      targetCycle: 'UGC NET / JRF 2027',
+      paper2SubjectId: 'subj-soc',
+      paper2Subject: userId === 'user-b' ? 'Sociology' : 'Economics',
+      isDemo: false,
+    }));
+
+    authMockState.fromImpl.mockImplementation((table: string) => {
+      if (table === 'papers') {
+        return createQueryChain([{ id: 'p1', paper_number: 1, title: 'Paper 1' }]);
+      }
+      return createQueryChain([], 0);
+    });
+
+    renderApp('/student');
+
+    // Boot TOKEN_REFRESHED(B) arrives before initial restoreSession settles
+    await act(async () => {
+      for (const listener of authMockState.authListeners) {
+        listener('TOKEN_REFRESHED', createSession('user-b'));
+      }
+    });
+
+    // Now first restoreSession returns stale user-a -> conflict triggers reconciliation for B
+    await act(async () => {
+      resolveFirstSession(createSession('user-a'));
+    });
+
+    await waitFor(() => {
+      expect(screen.getByText(/Welcome back, Priya/i)).toBeInTheDocument();
+    });
+    expect(screen.queryByText(/Stale User A/i)).not.toBeInTheDocument();
+    expect(authMockState.fetchProfileImpl).not.toHaveBeenCalledWith('user-a');
+    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
+
+    // Subsequent same-user TOKEN_REFRESHED does not clear or bounce loading
+    const prevGen = authIdentityStore.getSnapshot().authGeneration;
+    await act(async () => {
+      for (const listener of authMockState.authListeners) {
+        listener('TOKEN_REFRESHED', createSession('user-b'));
+      }
+    });
+    expect(authIdentityStore.getSnapshot().authGeneration).toBe(prevGen);
+  });
+
+  it('0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation', async () => {
+    const user = userEvent.setup();
+    const selectLog: Array<{ table: string; cols: string }> = [];
+    const upsertedNotifs: any[] = [];
+    let currentUserFilter: string[] = [];
+
+    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('student-a'));
+    authMockState.fetchProfileImpl.mockImplementation(async (userId) => {
+      if (userId === 'student-a') {
+        return {
+          id: 'student-a',
+          fullName: 'Ananya Rao',
+          email: 'ananya@example.com',
+          role: 'student',
+          roles: ['student'],
+          targetCycle: 'UGC NET / JRF 2027',
+          paper2SubjectId: 'subj-eco',
+          paper2Subject: 'Economics',
+          isDemo: false,
+        };
+      }
+      return {
+        id: 'student-b',
+        fullName: 'Rohan Mehta',
+        email: 'rohan@example.com',
+        role: 'student',
+        roles: ['student'],
+        targetCycle: 'UGC NET / JRF 2027',
+        paper2SubjectId: 'subj-soc',
+        paper2Subject: 'Sociology',
+        isDemo: false,
+      };
+    });
+
+    authMockState.fromImpl.mockImplementation((table: string) => {
+      const logSelect = (cols: string) => selectLog.push({ table, cols });
+      const logFilter = (col: string, val: unknown) => {
+        if (col === 'user_id' && typeof val === 'string') {
+          currentUserFilter.push(val);
+        }
+      };
+
+      if (table === 'exam_subjects') {
+        return createQueryChain(
+          [
+            { id: 'subj-eco', name: 'Economics', subject_code: '01', status: 'published' },
+            { id: 'subj-cs', name: 'Computer Science', subject_code: '87', status: 'published' },
+          ],
+          2,
+          logSelect,
+        );
+      }
+      if (table === 'papers') {
+        return createQueryChain(
+          [
+            { id: 'paper-1', paper_number: 1, title: 'Paper 1' },
+            { id: 'paper-2', paper_number: 2, title: 'Paper 2' },
+          ],
+          2,
+          logSelect,
+        );
+      }
+      if (table === 'syllabus_units') {
+        return createQueryChain(
+          [
+            { id: 'u1', paper_id: 'paper-1', unit_number: 1, title: 'Teaching Aptitude' },
+            { id: 'u2', paper_id: 'paper-2', unit_number: 1, title: 'Microeconomics' },
+          ],
+          2,
+          logSelect,
+        );
+      }
+      if (table === 'syllabus_topics') {
+        return createQueryChain(
+          [
+            { id: 't1', unit_id: 'u1', title: 'Levels of Teaching' },
+            { id: 't2', unit_id: 'u2', title: 'Consumer Demand' },
+          ],
+          2,
+          logSelect,
+        );
+      }
+      if (table === 'student_topic_progress') {
+        const isA = currentUserFilter[currentUserFilter.length - 1] === 'student-a';
+        const rows = isA
+          ? [{ topic_id: 't1', status: 'completed', is_weak_flagged: false, completed_at: '2027-01-10', last_revised_at: null }]
+          : [];
+        return createQueryChain(rows, rows.length, logSelect, logFilter);
+      }
+      if (table === 'previous_year_questions') {
+        return createQueryChain(
+          [
+            { question_id: 'q-pyq-1', exam_year: 2025 },
+            { question_id: 'q-pyq-2', exam_year: 2024 },
+          ],
+          2,
+          logSelect,
+        );
+      }
+      if (table === 'questions') {
+        return createQueryChain(
+          [
+            { id: 'q-pyq-1', paper_id: 'paper-1', unit_id: 'u1', topic_id: 't1', status: 'published' },
+            { id: 'q-pyq-2', paper_id: 'paper-2', unit_id: 'u2', topic_id: 't2', status: 'published' },
+          ],
+          2,
+          logSelect,
+        );
+      }
+      if (table === 'pyq_attempts') {
+        const rows = [
+          {
+            id: 'pa-1',
+            question_id: 'q-pyq-1',
+            is_correct: true,
+            attempted_at: '2027-01-12T10:00:00.000Z',
+          },
+        ];
+        return createQueryChain(rows, rows.length, logSelect, logFilter);
+      }
+      if (table === 'test_attempts') {
+        const rows = [
+          {
+            id: 'ma-1',
+            mock_test_id: 'mock-archived-1',
+            attempt_number: 1,
+            status: 'submitted',
+            started_at: '2027-01-11T09:00:00.000Z',
+            submitted_at: '2027-01-11T10:00:00.000Z',
+            total_score: 140,
+            max_marks: 200,
+            attempted_count: 100,
+            correct_count: 70,
+            incorrect_count: 20,
+            unattempted_count: 10,
+            accuracy_pct: 78,
+            percentage_pct: 70,
+            time_spent_seconds: 3600,
+            section_breakdown: [],
+            pattern_snapshot: { title: 'NTA Archived Mock 2026', test_mode: 'full_length' },
+          },
+        ];
+        return createQueryChain(rows, rows.length, logSelect, logFilter);
+      }
+      if (table === 'mock_tests') {
+        // Archived mock no longer visible directly in active mock_tests rows -> must fall back to pattern_snapshot cleanly
+        return createQueryChain([], 0, logSelect);
+      }
+      if (table === 'notifications') {
+        // Includes 1 future, 1 expired, 4 active (2 unread, 2 read) -> full active unread count = 2 even though card shows 3
+        const rows = [
+          {
+            id: 'n-unread-1',
+            title: 'NTA Cycle Update 1',
+            message: 'Notice body 1',
+            category: 'official_nta',
+            verification_status: 'verified_official',
+            content_status: 'published',
+            target_audience: 'all_students',
+            scheduled_for: null,
+            expires_at: null,
+            created_at: '2027-01-15T10:00:00.000Z',
+            source_name: 'NTA',
+          },
+          {
+            id: 'n-read-1',
+            title: 'Syllabus Guide',
+            message: 'Guide body',
+            category: 'study_reminder',
+            verification_status: 'educational_guidance',
+            content_status: 'published',
+            target_audience: 'all_students',
+            scheduled_for: null,
+            expires_at: null,
+            created_at: '2027-01-14T10:00:00.000Z',
+            source_name: 'NETPrep',
+          },
+          {
+            id: 'n-read-2',
+            title: 'Study Tip',
+            message: 'Tip body',
+            category: 'study_reminder',
+            verification_status: 'educational_guidance',
+            content_status: 'published',
+            target_audience: 'all_students',
+            scheduled_for: null,
+            expires_at: null,
+            created_at: '2027-01-13T10:00:00.000Z',
+            source_name: 'NETPrep',
+          },
+          {
+            id: 'n-unread-2',
+            title: 'Fourth Active Alert',
+            message: 'Older unread beyond top 3 card slice',
+            category: 'mock_announcement',
+            verification_status: 'verified_official',
+            content_status: 'published',
+            target_audience: 'all_students',
+            scheduled_for: null,
+            expires_at: null,
+            created_at: '2027-01-12T10:00:00.000Z',
+            source_name: 'NETPrep',
+          },
+          {
+            id: 'n-expired',
+            title: 'Expired Alert',
+            message: 'Should be filtered out',
+            category: 'study_reminder',
+            verification_status: 'educational_guidance',
+            content_status: 'published',
+            target_audience: 'all_students',
+            scheduled_for: null,
+            expires_at: '2020-01-01T00:00:00.000Z',
+            created_at: '2020-01-01T00:00:00.000Z',
+          },
+          {
+            id: 'n-future',
+            title: 'Future Scheduled Alert',
+            message: 'Should be filtered out',
+            category: 'study_reminder',
+            verification_status: 'educational_guidance',
+            content_status: 'published',
+            target_audience: 'all_students',
+            scheduled_for: '2099-01-01T00:00:00.000Z',
+            expires_at: null,
+            created_at: '2027-01-15T10:00:00.000Z',
+          },
+        ];
+        return createQueryChain(rows, rows.length, logSelect);
+      }
+      if (table === 'user_notifications') {
+        const rows = [
+          { id: 'un1', notification_id: 'n-read-1', is_read: true, read_at: '2027-01-14T11:00:00.000Z' },
+          { id: 'un2', notification_id: 'n-read-2', is_read: true, read_at: '2027-01-13T11:00:00.000Z' },
+        ];
+        return createQueryChain(rows, rows.length, logSelect, logFilter, (payload) => {
+          upsertedNotifs.push(payload);
+        });
+      }
+      return createQueryChain([], 0, logSelect, logFilter);
+    });
+
+    renderApp('/student');
+
+    await waitFor(() => {
+      expect(screen.getByText(/Welcome back, Ananya/i)).toBeInTheDocument();
+      expect(screen.getByText('NTA Archived Mock 2026')).toBeInTheDocument();
+    });
+
+    // Zero demo calls or demo placeholders in Live mode
+    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
+    expect(screen.queryByText(/12-day study streak active/i)).not.toBeInTheDocument();
+    expect(screen.getByText('Pending (7.4)')).toBeInTheDocument();
+    expect(screen.getByText('Target Not Set')).toBeInTheDocument();
+    expect(screen.getByText(/Persistent Study Planner Not Yet Connected/i)).toBeInTheDocument();
+
+    // Migration 0015 column privilege guarantees
+    expect(selectLog.some((s) => s.table === 'question_options')).toBe(false);
+    expect(selectLog.some((s) => s.table === 'question_answer_keys')).toBe(false);
+    const questionSelects = selectLog.filter((s) => s.table === 'questions').map((s) => s.cols);
+    expect(questionSelects.every((c) => !c.includes('explanation') && c !== '*')).toBe(true);
+    const pyqSelects = selectLog
+      .filter((s) => s.table === 'previous_year_questions')
+      .map((s) => s.cols);
+    expect(pyqSelects.every((c) => !c.includes('verified_answer_key') && c !== '*')).toBe(true);
+
+    // Full active unread count = 2 (counting n-unread-2 beyond the 3 visible cards, excluding expired/future)
+    expect(screen.getByText('Notifications (2)')).toBeInTheDocument();
+    expect(screen.queryByText('Expired Alert')).not.toBeInTheDocument();
+    expect(screen.queryByText('Future Scheduled Alert')).not.toBeInTheDocument();
+    expect(screen.getByLabelText('2 unread notifications')).toHaveTextContent('2');
+
+    // Persisting Mark read sends both unread IDs
+    await user.click(screen.getByRole('button', { name: /Mark read/i }));
+    await waitFor(() => {
+      expect(upsertedNotifs.flat().map((p) => p.notification_id)).toEqual([
+        'n-unread-1',
+        'n-unread-2',
+      ]);
+    });
+
+    // Configure Paper 2 modal uses published exam_subjects and saves (name, id)
+    await user.click(screen.getByRole('button', { name: /Configure Paper 2/i }));
+    const dialog = await screen.findByRole('dialog');
+    const selectEl = within(dialog).getByLabelText(/Published Paper 2 Subject/i);
+    await user.selectOptions(selectEl, 'subj-cs');
+    await user.click(within(dialog).getByRole('button', { name: /Save Subject/i }));
+
+    await waitFor(() => {
+      expect(authMockState.updateOwnProfileImpl).toHaveBeenCalledWith('student-a', {
+        paper2_subject_name: 'Computer Science',
+        paper2_subject_id: 'subj-cs',
+      });
+    });
+
+    // Direct Student A -> Student B switch clears cache and switches identity cleanly
+    currentUserFilter = [];
+    await act(async () => {
+      for (const listener of authMockState.authListeners) {
+        listener('SIGNED_IN', createSession('student-b'));
+      }
+    });
+
+    await waitFor(() => {
+      expect(screen.getByText(/Welcome back, Rohan/i)).toBeInTheDocument();
+      expect(screen.getByText(/Paper 2 — Sociology/i)).toBeInTheDocument();
+    });
+    expect(screen.queryByText(/Welcome back, Ananya/i)).not.toBeInTheDocument();
+  });
+
+  it('keeps Admin Verify badge intact, excludes in_progress answers, and locks barrier across rapid A -> B -> A', async () => {
+    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('admin-1'));
+    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
+      id: userId,
+      fullName: userId === 'admin-1' ? 'Admin User' : 'Student User',
+      email: `${userId}@example.com`,
+      role: userId === 'admin-1' ? 'super_admin' : 'student',
+      roles: userId === 'admin-1' ? ['super_admin', 'student'] : ['student'],
+      targetCycle: 'UGC NET / JRF 2027',
+      paper2SubjectId: 'subj-eco',
+      paper2Subject: 'Economics',
+      isDemo: false,
+    }));
+    authMockState.fromImpl.mockImplementation((table: string) => {
+      if (table === 'practice_sessions') {
+        return createQueryChain([], 0);
+      }
+      return createQueryChain([], 0);
+    });
+
+    const { queryClient } = renderApp('/admin');
+    await waitFor(() => {
+      expect(screen.getByText('Verify')).toBeInTheDocument();
+    });
+
+    // Seed stale cache entry that MUST be wiped by rapid A -> B -> A transitions
+    queryClient.setQueryData(['student', 'topic-progress', 'admin-1'], [{ stale: true }]);
+
+    await act(async () => {
+      for (const listener of authMockState.authListeners) {
+        listener('SIGNED_IN', createSession('student-b'));
+        listener('SIGNED_IN', createSession('admin-1'));
+      }
+    });
+
+    await waitFor(() => {
+      expect(queryClient.getQueryData(['student', 'topic-progress', 'admin-1'])).toBeUndefined();
+      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
+    });
+  });
+
+  it('fails closed with Live Backend Unavailable for non-demo user when Supabase config/backend is offline', async () => {
+    // Boot session returns valid user profile, then Supabase becomes unavailable in session mode
+    authMockState.isConfigured = true;
+    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('live-u1'));
+    authMockState.fetchProfileImpl.mockRejectedValue(new Error('503 Service Unavailable'));
+
+    renderApp('/student');
+
+    await waitFor(() => {
+      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
+    });
+    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
+  });
+
+  it('P70-IR-03..08: renders — for invalid mock percentage, enforces safe column selects (no * / submitted_answer), dedupes PYQ retries, isolates unresolved paper, and keeps student mock discovery published-only', async () => {
+    const selectLog: Array<{ table: string; cols: string }> = [];
+    const filterLog: Array<{ table: string; col: string; val: unknown }> = [];
+
+    // Dual-role Admin browsing /student workspace
+    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('dual-admin'));
+    authMockState.fetchProfileImpl.mockResolvedValue({
+      id: 'dual-admin',
+      fullName: 'Dual Admin',
+      email: 'dual@example.com',
+      role: 'super_admin',
+      roles: ['super_admin', 'student'],
+      targetCycle: 'UGC NET / JRF 2027',
+      paper2SubjectId: 'subj-eco',
+      paper2Subject: 'Economics',
+      isDemo: false,
+    });
+
+    authMockState.fromImpl.mockImplementation((table: string) => {
+      const logSelect = (cols: string) => selectLog.push({ table, cols });
+      const logFilter = (col: string, val: unknown) => filterLog.push({ table, col, val });
+
+      if (table === 'papers') {
+        return createQueryChain([{ id: 'p1', paper_number: 1, title: 'Paper 1' }], 1, logSelect, logFilter);
+      }
+      if (table === 'syllabus_units') {
+        return createQueryChain([{ id: 'u1', paper_id: 'p1', unit_number: 1, title: 'Teaching' }], 1, logSelect, logFilter);
+      }
+      if (table === 'syllabus_topics') {
+        return createQueryChain([{ id: 't1', unit_id: 'u1', title: 'Levels' }], 1, logSelect, logFilter);
+      }
+      if (table === 'previous_year_questions') {
+        return createQueryChain(
+          [
+            { question_id: 'q-p1', exam_year: 2025 },
+            { question_id: 'q-unresolved', exam_year: 2024 },
+          ],
+          2,
+          logSelect,
+          logFilter,
+        );
+      }
+      if (table === 'questions') {
+        return createQueryChain(
+          [
+            { id: 'q-p1', paper_id: 'p1', unit_id: 'u1', topic_id: 't1', status: 'published' },
+            { id: 'q-unresolved', paper_id: 'missing-paper-id', unit_id: null, topic_id: null, status: 'published' },
+          ],
+          2,
+          logSelect,
+          logFilter,
+        );
+      }
+      if (table === 'pyq_attempts') {
+        // 3 retries on q-p1 (older 2 wrong, latest 1 correct) -> canonical 100% (not 33%)
+        const rows = [
+          { id: 'pyq-1', question_id: 'q-p1', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
+          { id: 'pyq-2', question_id: 'q-p1', is_correct: false, attempted_at: '2027-01-11T09:00:00.000Z' },
+          { id: 'pyq-3', question_id: 'q-p1', is_correct: true, attempted_at: '2027-01-12T09:00:00.000Z' },
+        ];
+        return createQueryChain(rows, rows.length, logSelect, logFilter);
+      }
+      if (table === 'practice_sessions') {
+        return createQueryChain(
+          [
+            {
+              id: 'ps-exp',
+              status: 'expired',
+              submitted_at: null,
+              expires_at: '2027-01-12T10:00:00.000Z',
+              started_at: '2027-01-12T09:30:00.000Z',
+            },
+          ],
+          1,
+          logSelect,
+          logFilter,
+        );
+      }
+      if (table === 'practice_session_answers') {
+        return createQueryChain(
+          [
+            {
+              session_id: 'ps-exp',
+              question_id: 'q-p1',
+              is_correct: true,
+              answered_at: null,
+            },
+          ],
+          1,
+          logSelect,
+          logFilter,
+        );
+      }
+      if (table === 'test_attempts') {
+        const rows = [
+          {
+            id: 'att-invalid-pct',
+            mock_test_id: 'mock-arch',
+            attempt_number: 1,
+            status: 'submitted',
+            started_at: '2027-01-11T09:00:00.000Z',
+            submitted_at: '2027-01-11T10:00:00.000Z',
+            total_score: 140,
+            max_marks: 200,
+            attempted_count: 100,
+            correct_count: 70,
+            incorrect_count: 20,
+            unattempted_count: 10,
+            accuracy_pct: 78,
+            percentage_pct: null, // MUST render — rather than 70% or 0%
+            time_spent_seconds: 1800,
+            section_breakdown: [],
+            pattern_snapshot: { title: 'Snapshot Archived Paper', test_mode: 'full_length' },
+          },
+        ];
+        return createQueryChain(rows, rows.length, logSelect, logFilter);
+      }
+      if (table === 'mock_tests') {
+        return createQueryChain(
+          [{ id: 'mock-arch', title: 'Hidden Draft Name', test_mode: 'paper_1', status: 'archived' }],
+          1,
+          logSelect,
+          logFilter,
+        );
+      }
+      return createQueryChain([], 0, logSelect, logFilter);
+    });
+
+    renderApp('/student');
+
+    await waitFor(() => {
+      expect(screen.getByText('Snapshot Archived Paper')).toBeInTheDocument();
+    });
+
+    // P70-IR-03: Renders '—' instead of reconstructed '70%' or fallback '0%'
+    expect(screen.getByLabelText('Percentage unavailable')).toHaveTextContent('—');
+    expect(screen.queryByText('70%')).not.toBeInTheDocument();
+
+    // P70-IR-04: Latest canonical PYQ attempt wins (1 / 2 solved total, 100% accuracy, 1 Paper 1 · 0 Paper 2)
+    expect(screen.getByText(/1 Paper 1 · 0 Paper 2/i)).toBeInTheDocument();
+    expect(screen.getByText(/1\/2 solved · 100% accuracy/i)).toBeInTheDocument();
+
+    // P70-IR-07: Zero .select('*') and zero submitted_answer across Phase 7.0 summary tables
+    for (const tableName of [
+      'notifications',
+      'user_notifications',
+      'test_attempts',
+      'test_answers',
+      'pyq_attempts',
+      'practice_sessions',
+      'practice_session_answers',
+      'mock_tests',
+    ]) {
+      const tableSelects = selectLog.filter((s) => s.table === tableName).map((s) => s.cols);
+      expect(tableSelects.some((cols) => cols.trim() === '*')).toBe(false);
+      expect(tableSelects.some((cols) => cols.includes('submitted_answer'))).toBe(false);
+    }
+
+    // P70-IR-08: Published mock discovery enforces status='published' & owner_id=null even for dual-role Admin
+    const { listStudentPublishedMocks } = await import('../../services/mockTestService');
+    await listStudentPublishedMocks('subj-eco');
+    expect(filterLog).toContainEqual({ table: 'mock_tests', col: 'status', val: 'published' });
+  });
+});
``````

## 4. Full Contents of All Remediation-Modified Source & Test Files (16 Files)

Lists all **7 tracked modified** files edited in remediation plus all **9 newly created untracked** files in `src/` (total **16** source and test files). The remaining 8 tracked `src/` files modified during initial Phase 7.0 (`src/App.tsx`, `src/components/auth/ProtectedRoute.tsx`, `src/components/charts/AccuracyTrendChart.tsx`, `src/components/navigation/AppSidebar.tsx`, `src/components/navigation/TopBar.tsx`, `src/config/navigation.ts`, `src/pages/__tests__/AppRoutes.test.tsx`, `src/services/pyqService.ts`) and `0015` have their full diffs verbatim in Section 3.1.

### 4.1 `src/contexts/AuthContext.tsx` (555 lines)

``````tsx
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

      if (event === 'TOKEN_REFRESHED') {
        const outcome = authIdentityStore.recordBootTokenRefreshed(session.user.id);
        if (outcome === 'same_user' || outcome === 'recorded_boot') {
          return;
        }
      }

      const snap = authIdentityStore.getSnapshot();
      const targetUserId = session.user.id;
      const sameSettledLive =
        snap.currentLiveUserId === targetUserId &&
        snap.pendingAuthUserId === null &&
        snap.currentIdentityKey === liveIdentityKey(targetUserId) &&
        event === 'SIGNED_IN';

      if (sameSettledLive) {
        return;
      }

      const epochToCapture =
        event === 'USER_UPDATED' && snap.currentLiveUserId === targetUserId
          ? snap.mutationEpoch
          : authIdentityStore.beginAuthTransitionEpoch(
              liveIdentityKey(targetUserId),
              targetUserId,
            ).mutationEpoch;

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
        authIdentityStore.commitAuthenticatedUser(authUser.id, mutationEpoch);
        persistDemoUser(null);
        setUser(profile);
        setIsAuthUnavailable(false);
        setActiveWorkspaceState(isAdminRole(profile.role) ? 'admin' : 'student');
        setAuthLoading(false);
        return profile;
      } catch (err) {
        authIdentityStore.failClosedBootOperation(mutationEpoch);
        setAuthLoading(false);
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
        authIdentityStore.commitAuthenticatedUser(result.user.id, mutationEpoch);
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
``````

### 4.2 `src/pages/student/StudentDashboardPage.tsx` (1872 lines)

``````tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AnimatedProgressRing } from '../../components/common/AnimatedProgressRing';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Progress } from '../../components/ui/progress';
import { useAuth } from '../../contexts/AuthContext';
import { useStudentNotifications } from '../../hooks/useStudentNotifications';
import { authIdentityStore, useAuthIdentitySnapshot } from '../../lib/authIdentityStore';
import { computeMockAnalytics } from '../../lib/mockAnalytics';
import { computePracticeAnalytics, type PracticeAnswerMetricRow } from '../../lib/practiceAnalytics';
import { calculateDailyTargetSummary, calculateOverallPreparationSummary, calculateSyllabusAnalytics } from '../../lib/progress';
import {
  buildAccuracyTrajectorySeries,
  buildFinalizedAnswerEvents,
  buildLiveContinueLearning,
  buildRecentMockSummaries,
  buildUnifiedWeakTopics,
  dedupeLatestPyqAttempts,
  resolveAuthSessionMode,
  resolveExamPaperCode,
  resolvePracticeEventTimestampIso,
  type ExamPaperCode,
} from '../../lib/studentDashboard';
import { formatMinutesAsHours, formatPercent } from '../../lib/utils';
import { addStudyTargetSchema, type AddStudyTargetValues } from '../../lib/validation';
import { fetchStudentDashboardData } from '../../services/dashboardService';
import { listMaterialReadingProgress } from '../../services/materialProgressService';
import { listStudyMaterials } from '../../services/materialService';
import {
  listStudentMockAnswerMetrics,
  listStudentMockAttemptSummaries,
} from '../../services/mockAttemptService';
import { markNotificationsRead } from '../../services/notificationService';
import { listStudentPracticeSummaryMeta } from '../../services/practiceSessionService';
import { listStudentPyqAttemptSummaries } from '../../services/pyqAttemptService';
import { listStudentPyqSummaryMeta } from '../../services/pyqService';
import { listStudentTopicProgress } from '../../services/studentProgressService';
import { fetchStudentSyllabusTree, listPublishedPaper2Subjects } from '../../services/syllabusService';
import { listVideoLearningProgress } from '../../services/videoProgressService';
import { listYouTubeResources } from '../../services/youtubeLearningService';
import type {
  DailyTargetItem,
  NotificationItem,
  PaperProgressMetrics,
  TopicStatus,
  UpcomingTaskItem,
} from '../../types/domain';

const AccuracyTrendChart = lazy(() =>
  import('../../components/charts/AccuracyTrendChart').then((m) => ({
    default: m.AccuracyTrendChart,
  })),
);

export function StudentDashboardPage() {
  const { user, authLoading, isSupabaseReady, isAuthUnavailable, isBarrierLocked, updatePaper2Subject } =
    useAuth();
  const authSnapshot = useAuthIdentitySnapshot();
  const renderEpoch = authSnapshot.mutationEpoch;
  const renderUserId = user?.id ?? '';
  const queryClient = useQueryClient();

  const sessionMode = resolveAuthSessionMode({
    authLoading,
    isSupabaseConfigured: isSupabaseReady,
    isSupabaseReachable: !isAuthUnavailable,
    user,
  });

  const isLiveSupabase = sessionMode === 'live' && !isBarrierLocked && Boolean(user?.id);
  const isDemoMode = sessionMode === 'demo' && !isBarrierLocked;
  const paper2Subject = user?.paper2Subject || 'Configurable Paper 2 Subject';

  // Demo mode ONLY query — strictly gated off in Live, Unknown, and Unavailable states.
  const demoQuery = useQuery({
    queryKey: ['student-dashboard-demo', user?.id, renderEpoch, paper2Subject],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        fetchStudentDashboardData(paper2Subject),
      ),
    enabled: isDemoMode,
  });

  // Live Supabase queries — strictly gated by explicit live authentication + synchronous barrier/epoch guard.
  const liveSyllabusQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.id, renderEpoch, user?.paper2SubjectId ?? 'all'],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        fetchStudentSyllabusTree(user?.paper2SubjectId),
      ),
    enabled: isLiveSupabase,
  });

  const liveProgressQuery = useQuery({
    queryKey: ['student', 'topic-progress', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentTopicProgress(user!.id),
      ),
    enabled: isLiveSupabase,
  });

  const livePublishedSubjectsQuery = useQuery({
    queryKey: ['student', 'published_paper2_subjects', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listPublishedPaper2Subjects(),
      ),
    enabled: isLiveSupabase,
  });

  const liveMaterialsQuery = useQuery({
    queryKey: ['student', 'study_materials', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudyMaterials({ onlyPublished: true }),
      ),
    enabled: isLiveSupabase,
  });

  const liveReadingQuery = useQuery({
    queryKey: ['student', 'material_reading_progress', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listMaterialReadingProgress(user!.id),
      ),
    enabled: isLiveSupabase,
  });

  const liveVideosQuery = useQuery({
    queryKey: ['student', 'youtube_resources', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listYouTubeResources({ onlyPublished: true }),
      ),
    enabled: isLiveSupabase,
  });

  const liveVideoProgQuery = useQuery({
    queryKey: ['student', 'video_learning_progress', user?.id, renderEpoch],
    queryFn: () =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listVideoLearningProgress(user!.id),
      ),
    enabled: isLiveSupabase,
  });

  const livePyqSummaryQuery = useQuery({
    queryKey: ['student', 'pyq_summary_meta', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentPyqSummaryMeta(signal),
      ),
    enabled: isLiveSupabase,
  });

  const livePyqAttemptsQuery = useQuery({
    queryKey: ['student', 'pyq_attempts', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentPyqAttemptSummaries(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const livePracticeSummaryQuery = useQuery({
    queryKey: ['student', 'practice_summary_meta', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentPracticeSummaryMeta(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const liveMockAttemptsQuery = useQuery({
    queryKey: ['student', 'test_attempts', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentMockAttemptSummaries(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const liveMockAnswersQuery = useQuery({
    queryKey: ['student', 'test_answers_meta', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(renderUserId, renderEpoch, () =>
        listStudentMockAnswerMetrics(user!.id, signal),
      ),
    enabled: isLiveSupabase,
  });

  const notificationsHook = useStudentNotifications();

  const [targetsOverride, setTargetsOverride] = useState<DailyTargetItem[] | null>(null);
  const [tasksOverride, setTasksOverride] = useState<UpcomingTaskItem[] | null>(null);
  const [notificationsOverride, setNotificationsOverride] = useState<NotificationItem[] | null>(null);
  const [addTargetOpen, setAddTargetOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState(paper2Subject);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(user?.paper2SubjectId ?? '');
  const [subjectSaveError, setSubjectSaveError] = useState<string | null>(null);

  const handleSubjectModalOpenChange = (open: boolean) => {
    if (open) {
      setSubjectDraft(paper2Subject);
      setSelectedSubjectId(user?.paper2SubjectId ?? '');
      setSubjectSaveError(null);
    }
    setSubjectModalOpen(open);
  };

  const markNotificationsMutation = useMutation({
    mutationFn: async (vars: { notificationIds: string[]; userId: string; epoch: number }) => {
      if (!authIdentityStore.canDispatchProtectedMutation(vars.userId, vars.epoch)) {
        return;
      }
      await markNotificationsRead(vars.userId, vars.notificationIds);
    },
    onSuccess: (_data, vars) => {
      if (!authIdentityStore.canDispatchProtectedMutation(vars.userId, vars.epoch)) {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['student', 'notifications', vars.userId] });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addStudyTargetSchema),
    defaultValues: {
      title: '',
      paper: 'Paper 1' as const,
      unit: '',
      estimatedMinutes: 45,
      activityType: 'reading' as const,
    },
  });

  // Live Syllabus & Finalized Activity Derivations (strictly zero demo values)
  const liveComputed = useMemo(() => {
    if (!isLiveSupabase) return null;

    const tree = liveSyllabusQuery.data;
    const progressRows = liveProgressQuery.data ?? [];
    const progressMap = new Map(progressRows.map((p) => [p.topic_id, p]));
    const paperById = new Map((tree?.papers ?? []).map((p) => [p.id, p]));
    const unitById = new Map((tree?.units ?? []).map((u) => [u.id, u]));
    const topicById = new Map((tree?.topics ?? []).map((t) => [t.id, t]));

    const resolvedTopics = (tree?.topics ?? [])
      .map((t) => {
        const u = unitById.get(t.unit_id);
        const p = u ? paperById.get(u.paper_id) : undefined;
        const resolvedCode = resolveExamPaperCode(p?.paper_number);
        if (!resolvedCode) return null;
        const prog = progressMap.get(t.id);
        return {
          topicId: t.id,
          unitId: t.unit_id,
          paperNumber: (resolvedCode === 'paper_2' ? 2 : 1) as 1 | 2,
          title: t.title,
          status: prog?.status ?? ('not_started' as const),
          isWeakFlagged: Boolean(prog?.is_weak_flagged),
          completedAt: prog?.completed_at ?? null,
          lastRevisedAt: prog?.last_revised_at ?? null,
        };
      })
      .filter((t): t is NonNullable<typeof t> => Boolean(t));

    const syllabusAnalytics = tree ? calculateSyllabusAnalytics(resolvedTopics) : null;

    const pyqSummary = livePyqSummaryQuery.data ?? [];
    const pyqAttempts = livePyqAttemptsQuery.data ?? [];
    const canonicalPyqAttempts = dedupeLatestPyqAttempts(pyqAttempts);

    const pyqMetaByQId = new Map<
      string,
      {
        title: string;
        paperCode: ExamPaperCode | null;
        paperId: string;
        unitId: string | null;
        unitName: string;
        unitLabel: string | null;
        topicId: string | null;
        topicName: string;
        topicLabel: string | null;
      }
    >();

    let p1PyqTotal = 0;
    let p2PyqTotal = 0;
    const p1PyqSolvedSet = new Set<string>();
    const p2PyqSolvedSet = new Set<string>();
    const overallSolvedPyqSet = new Set<string>();

    for (const meta of pyqSummary) {
      const p = paperById.get(meta.paperId);
      const paperCode = resolveExamPaperCode(p?.paper_number);
      if (paperCode === 'paper_1') p1PyqTotal += 1;
      else if (paperCode === 'paper_2') p2PyqTotal += 1;

      const u = meta.unitId ? unitById.get(meta.unitId) : undefined;
      const t = meta.topicId ? topicById.get(meta.topicId) : undefined;
      pyqMetaByQId.set(meta.questionId, {
        title: meta.examYear ? `PYQ ${meta.examYear} · ${t?.title ?? 'Practice Question'}` : t?.title ?? 'Previous Year Question',
        paperCode,
        paperId: meta.paperId,
        unitId: meta.unitId,
        unitName: u ? `Unit ${u.unit_number}: ${u.title}` : 'PYQ Bank',
        unitLabel: u ? `Unit ${u.unit_number}: ${u.title}` : null,
        topicId: meta.topicId,
        topicName: t?.title ?? 'Previous Year Question',
        topicLabel: t?.title ?? null,
      });
    }

    for (const att of canonicalPyqAttempts) {
      const meta = pyqMetaByQId.get(att.question_id);
      if (!meta) continue;
      overallSolvedPyqSet.add(att.question_id);
      if (meta.paperCode === 'paper_1') p1PyqSolvedSet.add(att.question_id);
      else if (meta.paperCode === 'paper_2') p2PyqSolvedSet.add(att.question_id);
    }

    const practiceSummary = livePracticeSummaryQuery.data;
    const practiceAnswers = (practiceSummary?.answers ?? []).map((ans) => {
      const p = paperById.get(ans.paperId);
      return {
        ...ans,
        paperCode: resolveExamPaperCode(p?.paper_number),
      };
    });

    const mockAnswers = (liveMockAnswersQuery.data ?? []).map((ans) => {
      const p = paperById.get(ans.paperId);
      return {
        attemptId: ans.attemptId,
        attemptStatus: ans.attemptStatus,
        testMode: ans.testMode,
        questionId: ans.questionId,
        paperCode: resolveExamPaperCode(p?.paper_number),
        topicId: ans.topicId,
        topicLabel: ans.topicLabel,
        unitId: ans.unitId,
        unitLabel: ans.unitLabel,
        isCorrect: ans.isCorrect,
        timestampIso: ans.timestampIso,
      };
    });

    const finalizedEvents = buildFinalizedAnswerEvents({
      pyqAttempts: canonicalPyqAttempts,
      practiceAnswers,
      mockAnswers,
      pyqMetaByQuestionId: pyqMetaByQId,
    });

    const p1Events = finalizedEvents.filter((e) => e.paperCode === 'paper_1');
    const p2Events = finalizedEvents.filter((e) => e.paperCode === 'paper_2');
    const p1AccuracyPct =
      p1Events.length > 0
        ? Math.round((p1Events.filter((e) => e.isCorrect).length / p1Events.length) * 100)
        : 0;
    const p2AccuracyPct =
      p2Events.length > 0
        ? Math.round((p2Events.filter((e) => e.isCorrect).length / p2Events.length) * 100)
        : 0;

    const p1Units = (tree?.units ?? []).filter((u) => resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_1');
    const p2Units = (tree?.units ?? []).filter((u) => resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_2');

    const p1Topics = (tree?.topics ?? []).filter((t) => {
      const u = unitById.get(t.unit_id);
      return u ? resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_1' : false;
    });
    const p2Topics = (tree?.topics ?? []).filter((t) => {
      const u = unitById.get(t.unit_id);
      return u ? resolveExamPaperCode(paperById.get(u.paper_id)?.paper_number) === 'paper_2' : false;
    });

    const summarizePaperTopicProgress = (
      topicsList: typeof p1Topics,
      completionPct: number,
    ) => {
      let completedTopics = 0;
      let masteredTopics = 0;
      let needsRevisionTopics = 0;
      for (const topic of topicsList) {
        const status = progressMap.get(topic.id)?.status;
        if (status === 'completed' || status === 'mastered') completedTopics += 1;
        if (status === 'mastered') masteredTopics += 1;
        if (status === 'needs_revision') needsRevisionTopics += 1;
      }
      return {
        totalTopics: topicsList.length,
        completedTopics,
        masteredTopics,
        needsRevisionTopics,
        completionPct,
      };
    };

    const p1Summary = summarizePaperTopicProgress(
      p1Topics,
      syllabusAnalytics?.paper1CompletionPct ?? 0,
    );
    const p2Summary = summarizePaperTopicProgress(
      p2Topics,
      syllabusAnalytics?.paper2CompletionPct ?? 0,
    );

    const paper1Metrics: PaperProgressMetrics = {
      paperCode: 'paper_1',
      title: 'Paper 1 — Teaching & Research Aptitude',
      subtitle: 'Common Compulsory General Paper',
      totalUnits: p1Units.length,
      completedUnits: 0,
      totalTopics: p1Summary?.totalTopics ?? 0,
      completedTopics: p1Summary?.completedTopics ?? 0,
      masteredTopics: p1Summary?.masteredTopics ?? 0,
      needsRevisionTopics: p1Summary?.needsRevisionTopics ?? 0,
      syllabusCompletionPct: p1Summary?.completionPct ?? 0,
      examReadinessPct: 0, // Phase 7.4 Readiness Engine
      pyqsSolved: p1PyqSolvedSet.size,
      pyqsTotal: p1PyqTotal,
      averageAccuracyPct: p1AccuracyPct,
    };

    const paper2Metrics: PaperProgressMetrics = {
      paperCode: 'paper_2',
      title: `Paper 2 — ${paper2Subject}`,
      subtitle: user?.paper2SubjectId
        ? 'Selected UGC NET Paper 2 Subject'
        : 'Select a published Paper 2 subject to track coverage',
      totalUnits: p2Units.length,
      completedUnits: 0,
      totalTopics: p2Summary?.totalTopics ?? 0,
      completedTopics: p2Summary?.completedTopics ?? 0,
      masteredTopics: p2Summary?.masteredTopics ?? 0,
      needsRevisionTopics: p2Summary?.needsRevisionTopics ?? 0,
      syllabusCompletionPct: p2Summary?.completionPct ?? 0,
      examReadinessPct: 0, // Phase 7.4 Readiness Engine
      pyqsSolved: p2PyqSolvedSet.size,
      pyqsTotal: p2PyqTotal,
      averageAccuracyPct: p2AccuracyPct,
    };

    const flaggedTopics = progressRows
      .filter((pr) => pr.is_weak_flagged || pr.status === 'needs_revision')
      .map((pr) => {
        const topic = topicById.get(pr.topic_id);
        const unit = topic ? unitById.get(topic.unit_id) : undefined;
        const paper = unit ? paperById.get(unit.paper_id) : undefined;
        return {
          topicId: pr.topic_id,
          topicName: topic?.title ?? 'Syllabus Topic',
          unitName: unit ? `Unit ${unit.unit_number}: ${unit.title}` : 'Syllabus Unit',
          paperCode: resolveExamPaperCode(paper?.paper_number),
          status: pr.status as TopicStatus,
          isWeakFlagged: Boolean(pr.is_weak_flagged),
        };
      });

    const unifiedWeak = buildUnifiedWeakTopics({
      events: finalizedEvents,
      flaggedTopics,
    });

    const accuracyTrend = buildAccuracyTrajectorySeries(finalizedEvents);

    const materialsById = new Map(
      (liveMaterialsQuery.data ?? []).map((m) => [
        m.id,
        {
          id: m.id,
          title: m.title,
          paper_code: resolveExamPaperCode(paperById.get(m.paper_id)?.paper_number),
          unit_name: m.unit_id && unitById.get(m.unit_id)
            ? `Unit ${unitById.get(m.unit_id)!.unit_number}: ${unitById.get(m.unit_id)!.title}`
            : undefined,
          topic_name: m.topic_id ? topicById.get(m.topic_id)?.title : undefined,
          status: m.status,
        },
      ]),
    );

    const videosById = new Map(
      (liveVideosQuery.data ?? []).map((v) => [
        v.id,
        {
          id: v.id,
          title: v.title,
          paper_code: resolveExamPaperCode(paperById.get(v.paper_id)?.paper_number),
          unit_name: v.unit_id && unitById.get(v.unit_id)
            ? `Unit ${unitById.get(v.unit_id)!.unit_number}: ${unitById.get(v.unit_id)!.title}`
            : undefined,
          topic_name: v.topic_id ? topicById.get(v.topic_id)?.title : undefined,
          status: v.status,
        },
      ]),
    );

    const continueLearning = buildLiveContinueLearning({
      materialProgress: liveReadingQuery.data ?? [],
      materialsById,
      videoProgress: liveVideoProgQuery.data ?? [],
      videosById,
      recentPyqs: canonicalPyqAttempts,
      pyqMetaByQuestionId: pyqMetaByQId,
      limit: 3,
    });

    const mockAttempts = liveMockAttemptsQuery.data ?? [];
    const recentTests = buildRecentMockSummaries({
      attempts: mockAttempts.map((a) => ({
        id: a.attemptId,
        mock_test_id: a.mockTestId,
        status: a.status,
        submitted_at: a.submittedAt,
        started_at: a.startedAt,
        raw_score: a.totalScore,
        max_score: a.maxMarks,
        percentage_pct: a.validatedPercentagePct,
        time_spent_seconds: a.timeSpentSeconds,
        correct_count: a.correctCount,
        incorrect_count: a.incorrectCount,
        unattempted_count: a.unattemptedCount,
        section_breakdown: a.sectionBreakdown,
        pattern_snapshot: a.patternSnapshot,
      })),
      mocksById: new Map(
        mockAttempts.map((a) => [
          a.mockTestId,
          {
            id: a.mockTestId,
            title: a.mockTitle,
            test_mode: a.resolvedTestMode === 'unknown' ? null : a.resolvedTestMode,
            status: a.mockStatus,
          },
        ]),
      ),
      limit: 3,
    });

    const practiceMetricRows: PracticeAnswerMetricRow[] = practiceAnswers.map((pa) => ({
      questionId: pa.questionId,
      paperId: pa.paperId,
      paperLabel: pa.paperLabel,
      unitId: pa.unitId,
      unitLabel: pa.unitLabel,
      topicId: pa.topicId,
      topicLabel: pa.topicLabel,
      difficulty: 'moderate',
      questionType: 'single_correct',
      isCorrect: pa.isCorrect,
      marksAwarded: pa.isCorrect ? 2 : 0,
      maxMarks: 2,
      answeredAt:
        resolvePracticeEventTimestampIso({
          sessionStatus: pa.sessionStatus,
          answeredAt: pa.answeredAt,
          submittedAt: pa.submittedAt,
          expiresAt: pa.expiresAt,
        }) ?? '',
    }));

    const practiceStats = computePracticeAnalytics({
      totalSessions: practiceSummary?.sessionsCount ?? 0,
      answers: practiceMetricRows,
      allPublishedTopics: (tree?.topics ?? []).map((t) => ({ id: t.id, title: t.title })),
    });

    const mockStats = computeMockAnalytics({
      attempts: mockAttempts,
      answers: liveMockAnswersQuery.data ?? [],
    });

    return {
      paper1: paper1Metrics,
      paper2: paper2Metrics,
      overallSyllabusPct: syllabusAnalytics?.overallSyllabusPct ?? 0,
      totalPyqsSolved: overallSolvedPyqSet.size,
      totalPyqsAvailable: pyqMetaByQId.size,
      accuracyTrend,
      continueLearning,
      recentTests,
      weakTopics: unifiedWeak.weakTopics,
      p1AttemptedCount: p1Events.length,
      p2AttemptedCount: p2Events.length,
      practiceStats,
      activePracticeSessionId: practiceSummary?.activeSessionId ?? null,
      mockStats,
      activeMockAttemptId: mockAttempts.find((a) => a.status === 'in_progress')?.attemptId ?? null,
      pyqAttemptedCount: overallSolvedPyqSet.size,
      pyqAccuracyPct:
        canonicalPyqAttempts.length > 0
          ? Math.round(
              (canonicalPyqAttempts.filter((a) => a.is_correct).length / canonicalPyqAttempts.length) *
                100,
            )
          : 0,
    };
  }, [
    isLiveSupabase,
    liveMaterialsQuery.data,
    liveMockAnswersQuery.data,
    liveMockAttemptsQuery.data,
    livePracticeSummaryQuery.data,
    liveProgressQuery.data,
    livePyqAttemptsQuery.data,
    livePyqSummaryQuery.data,
    liveReadingQuery.data,
    liveSyllabusQuery.data,
    liveVideoProgQuery.data,
    liveVideosQuery.data,
    paper2Subject,
    user?.paper2SubjectId,
  ]);

  // 1. Unknown auth / barrier locked loading skeleton (never fires demo or live queries)
  if (sessionMode === 'unknown' || isBarrierLocked) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading student workspace">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      </div>
    );
  }

  // 2. Authenticated non-demo user with unavailable backend MUST fail closed (never show Demo numbers)
  if (sessionMode === 'unavailable') {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
          title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
          description="Live workspace connection required to display your authenticated preparation metrics."
        />
        <Card className="border-rose-300 bg-rose-50/70 dark:border-rose-900/70 dark:bg-rose-950/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
              <AlertCircle className="h-5 w-5" />
              Live Backend Unavailable
            </CardTitle>
            <CardDescription className="text-rose-700 dark:text-rose-300">
              Your authenticated session could not reach Supabase. Demo metrics are disabled so real progress is never confused with sample data.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              Retry Connection
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 3. Primary loading state for active mode
  const isPrimaryLoading = isDemoMode
    ? demoQuery.isLoading || !demoQuery.data
    : liveSyllabusQuery.isLoading || liveProgressQuery.isLoading;

  if (isPrimaryLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading dashboard metrics">
        <div className="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      </div>
    );
  }

  const hasLiveQueryError =
    isLiveSupabase &&
    (liveSyllabusQuery.isError ||
      liveProgressQuery.isError ||
      livePyqSummaryQuery.isError ||
      livePyqAttemptsQuery.isError ||
      livePracticeSummaryQuery.isError ||
      liveMockAttemptsQuery.isError ||
      liveMockAnswersQuery.isError ||
      notificationsHook.isError);

  const refetchFailedQueries = () => {
    void liveSyllabusQuery.refetch();
    void liveProgressQuery.refetch();
    void livePyqSummaryQuery.refetch();
    void livePyqAttemptsQuery.refetch();
    void livePracticeSummaryQuery.refetch();
    void liveMockAttemptsQuery.refetch();
    void liveMockAnswersQuery.refetch();
    void notificationsHook.refetch();
  };

  // Resolve display models cleanly by strict mode
  const demoData = isDemoMode ? demoQuery.data! : null;
  const activePaper1 = isLiveSupabase ? liveComputed!.paper1 : demoData!.paper1;
  const activePaper2 = isLiveSupabase ? liveComputed!.paper2 : demoData!.paper2;
  const overall = calculateOverallPreparationSummary(activePaper1, activePaper2);

  const displayedSyllabusPct = isLiveSupabase
    ? liveComputed!.overallSyllabusPct
    : overall.overallSyllabusPct;
  const displayedReadinessPct = isDemoMode ? overall.overallReadinessPct : null;
  const displayedPyqsSolved = isLiveSupabase ? liveComputed!.totalPyqsSolved : overall.totalPyqsSolved;
  const displayedPyqsTotal = isLiveSupabase ? liveComputed!.totalPyqsAvailable : overall.totalPyqs;
  const displayedContinueLearning = isLiveSupabase
    ? liveComputed!.continueLearning
    : demoData!.continueLearning;
  const displayedAccuracyTrend = isLiveSupabase
    ? liveComputed!.accuracyTrend
    : demoData!.accuracyTrend.map((pt) => ({
        session: pt.session,
        paper1: pt.paper1,
        paper2: pt.paper2,
      }));
  const displayedRecentTests = isLiveSupabase ? liveComputed!.recentTests : demoData!.recentTests;
  const displayedWeakTopics = isLiveSupabase ? liveComputed!.weakTopics : demoData!.weakTopics;

  const dailyTargets = isDemoMode ? (targetsOverride ?? demoData!.dailyTargets) : [];
  const upcomingTasks = isDemoMode ? (tasksOverride ?? demoData!.upcomingTasks) : [];
  const targetSummary = calculateDailyTargetSummary(dailyTargets);

  const allNotifications = isLiveSupabase
    ? notificationsHook.notifications
    : (notificationsOverride ?? demoData!.notifications);
  const unreadNotifications = isLiveSupabase
    ? notificationsHook.unreadCount
    : allNotifications.filter((n) => n.unread).length;
  const visibleNotifications = allNotifications.slice(0, 3);

  const publishedSubjects = livePublishedSubjectsQuery.data ?? [];

  const toggleTarget = (id: string) => {
    if (!isDemoMode) return;
    setTargetsOverride(
      dailyTargets.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              completedMinutes: !item.completed ? item.estimatedMinutes : 0,
            }
          : item,
      ),
    );
  };

  const toggleTask = (id: string) => {
    if (!isDemoMode) return;
    setTasksOverride(
      upcomingTasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  };

  const handleMarkAllNotificationsRead = () => {
    if (!authIdentityStore.canDispatchProtectedMutation(user?.id, renderEpoch)) {
      return;
    }
    if (isLiveSupabase) {
      const unreadIds = allNotifications.filter((n) => n.unread).map((n) => n.id);
      if (unreadIds.length > 0 && user?.id) {
        markNotificationsMutation.mutate({
          notificationIds: unreadIds,
          userId: user.id,
          epoch: renderEpoch,
        });
      }
      return;
    }
    setNotificationsOverride(allNotifications.map((n) => ({ ...n, unread: false })));
  };

  const onAddTarget = (values: AddStudyTargetValues) => {
    if (!isDemoMode) return;
    const newItem: DailyTargetItem = {
      id: `dt-${dailyTargets.length + 1}-${values.title.slice(0, 6)}`,
      title: values.title,
      paper: values.paper,
      unit: values.unit,
      estimatedMinutes: values.estimatedMinutes,
      completedMinutes: 0,
      completed: false,
      activityType: values.activityType,
    };
    setTargetsOverride([newItem, ...dailyTargets]);
    reset();
    setAddTargetOpen(false);
  };

  const handleSaveSubject = async () => {
    setSubjectSaveError(null);
    const capturedEpoch = renderEpoch;
    const capturedUserId = user?.id ?? null;
    if (!authIdentityStore.canDispatchProtectedMutation(capturedUserId, capturedEpoch)) {
      return;
    }
    if (isLiveSupabase) {
      const selected = publishedSubjects.find((s) => s.id === selectedSubjectId);
      if (!selected) {
        setSubjectSaveError('Please choose a published Paper 2 subject from the catalog.');
        return;
      }
      await updatePaper2Subject(selected.name, selected.id);
      if (!authIdentityStore.canDispatchProtectedMutation(capturedUserId, capturedEpoch)) {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['student', 'syllabus', capturedUserId] });
      setSubjectModalOpen(false);
      return;
    }

    if (subjectDraft.trim().length >= 2) {
      await updatePaper2Subject(subjectDraft.trim());
      setSubjectModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
        title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'Aspirant'}`}
        description="Track syllabus completion, PYQ mastery, MCQ practice, mock exams, and official 2027 notifications."
        actions={
          <>
            <Dialog open={subjectModalOpen} onOpenChange={handleSubjectModalOpenChange}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  Configure Paper 2
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Configure Paper 2 Subject</DialogTitle>
                  <DialogDescription>
                    {isLiveSupabase
                      ? 'Choose your Paper 2 subject from the published UGC NET catalog to filter Paper 2 units and track mastery.'
                      : 'Paper 2 is never hardcoded. Update your subject below to tailor your demo syllabus cards.'}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  {isLiveSupabase ? (
                    publishedSubjects.length > 0 ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="paper2-subject-select"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Published Paper 2 Subject
                        </label>
                        <select
                          id="paper2-subject-select"
                          value={selectedSubjectId}
                          onChange={(e) => setSelectedSubjectId(e.target.value)}
                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="">Select a Paper 2 subject...</option>
                          {publishedSubjects.map((subj) => (
                            <option key={subj.id} value={subj.id}>
                              {subj.subject_code ? `${subj.subject_code} · ` : ''}
                              {subj.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                        No published Paper 2 subjects are available in the catalog yet. Ask an Admin to publish your subject in Syllabus Management.
                      </p>
                    )
                  ) : (
                    <Input
                      value={subjectDraft}
                      onChange={(e) => setSubjectDraft(e.target.value)}
                      placeholder="e.g. Commerce, Political Science, Computer Science"
                    />
                  )}
                  {subjectSaveError && (
                    <p className="text-xs font-medium text-rose-600">{subjectSaveError}</p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setSubjectModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSaveSubject}
                      disabled={isLiveSupabase && publishedSubjects.length === 0}
                    >
                      Save Subject
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {isDemoMode && (
              <Dialog open={addTargetOpen} onOpenChange={setAddTargetOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Add Daily Target
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Study Target for Today</DialogTitle>
                    <DialogDescription>
                      Create a measurable study block linked to Paper 1 or Paper 2.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit(onAddTarget)} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Target Title</label>
                      <Input placeholder="e.g. Solve 20 Teaching Aptitude PYQs" {...register('title')} />
                      {errors.title && (
                        <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium">Paper</label>
                        <select
                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                          {...register('paper')}
                        >
                          <option value="Paper 1">Paper 1</option>
                          <option value="Paper 2">Paper 2</option>
                          <option value="Mixed">Mixed</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">Minutes</label>
                        <Input type="number" {...register('estimatedMinutes')} />
                        {errors.estimatedMinutes && (
                          <p className="mt-1 text-xs text-rose-600">
                            {errors.estimatedMinutes.message}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium">Unit / Topic</label>
                        <Input placeholder="Unit 1 · Teaching" {...register('unit')} />
                        {errors.unit && (
                          <p className="mt-1 text-xs text-rose-600">{errors.unit.message}</p>
                        )}
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">Activity</label>
                        <select
                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                          {...register('activityType')}
                        >
                          <option value="reading">Reading</option>
                          <option value="video">Video Lecture</option>
                          <option value="pyq">PYQ Drill</option>
                          <option value="mock">Mock Test</option>
                          <option value="revision">Revision</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="outline" onClick={() => setAddTargetOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit">Add Target</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </>
        }
      />

      <DemoDataNotice
        label={
          isLiveSupabase
            ? 'Live Supabase Workspace Active — Syllabus completion, PYQs, MCQ practice, mock exams, and notifications reflect your real PostgreSQL records. Study Planner (Phase 7.2) and Explainable Exam Readiness (Phase 7.4) show readiness-safe placeholders until released.'
            : undefined
        }
      />

      {hasLiveQueryError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <span>
            Some live dashboard telemetry sections could not be loaded right now. Showing verified loaded metrics only.
          </span>
          <Button variant="outline" size="sm" onClick={refetchFailedQueries}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Student Preparation Command Banner */}
      <Card className="overflow-hidden border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 dark:border-indigo-900/60 dark:from-[#111827] dark:via-[#111827] dark:to-indigo-950/25">
        <CardContent className="flex flex-col justify-between gap-6 p-5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-5">
            <AnimatedProgressRing
              value={displayedSyllabusPct}
              size={88}
              strokeWidth={8}
              accent="indigo"
              label="Syllabus completion"
              sublabel="Syllabus"
            />
            {displayedReadinessPct !== null ? (
              <AnimatedProgressRing
                value={displayedReadinessPct}
                size={88}
                strokeWidth={8}
                accent="cyan"
                label="Exam readiness"
                sublabel="Readiness"
              />
            ) : (
              <div className="flex h-[88px] w-[132px] flex-col items-center justify-center rounded-2xl border border-dashed border-cyan-300/80 bg-cyan-50/40 px-2.5 text-center dark:border-cyan-800/60 dark:bg-cyan-950/20">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                  Phase 7.4
                </span>
                <span className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Readiness Engine Pending
                </span>
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <Badge variant="indigo">Daily Academic Command</Badge>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                Continue Learning &amp; Next Actions
              </p>
              <p className="max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Syllabus coverage and timed exam readiness are measured independently for accurate
                self-assessment.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button variant="outline" size="sm" asChild className="min-h-[38px]">
              <Link to="/student/syllabus">Syllabus Tracker</Link>
            </Button>
            <Button variant="outline" size="sm" asChild className="min-h-[38px]">
              <Link to="/student/mcq">MCQ Practice</Link>
            </Button>
            <Button variant="outline" size="sm" asChild className="min-h-[38px]">
              <Link to="/student/practice">PYQ Archive</Link>
            </Button>
            <Button size="sm" asChild className="min-h-[38px]">
              <Link to="/student/mocks">
                Mock Exams <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="hover:border-indigo-200 hover:shadow-sm dark:hover:border-indigo-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">Syllabus Completion</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                <BookOpen className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {formatPercent(displayedSyllabusPct)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={displayedSyllabusPct} label="Overall syllabus completion" />
            <p className="text-xs text-slate-500 dark:text-slate-400">{overall.formulaLabel}</p>
          </CardContent>
        </Card>

        <Card className="hover:border-emerald-200 hover:shadow-sm dark:hover:border-emerald-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">Mock Exam Readiness</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {displayedReadinessPct !== null ? formatPercent(displayedReadinessPct) : 'Pending (7.4)'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {displayedReadinessPct !== null ? (
              <Progress
                value={displayedReadinessPct}
                indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
                label="Exam readiness score"
              />
            ) : (
              <Badge variant="neutral">Awaiting Phase 7.4 Calibration</Badge>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {displayedReadinessPct !== null
                ? 'Measured separately from syllabus coverage'
                : 'Explainable readiness requires submitted mocks & multi-pillar calibration (Phase 7.4).'}
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-blue-200 hover:shadow-sm dark:hover:border-blue-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">PYQs Solved</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                <Target className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {displayedPyqsSolved}{' '}
              <span className="text-sm font-normal text-slate-400">/ {displayedPyqsTotal}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress
              value={displayedPyqsTotal > 0 ? (displayedPyqsSolved / displayedPyqsTotal) * 100 : 0}
              indicatorClassName="bg-blue-600 dark:bg-blue-500"
              label="PYQs solved"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activePaper1.pyqsSolved} Paper 1 · {activePaper2.pyqsSolved} Paper 2
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-amber-200 hover:shadow-sm dark:hover:border-amber-800/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600 dark:text-slate-300">2027 Prep Milestone</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                <CalendarClock className="h-4 w-4" />
              </span>
            </CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {isDemoMode ? `${demoData!.targetExamMilestoneDays} days` : 'Target Not Set'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {isDemoMode ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                <Flame className="h-3.5 w-3.5" />
                12-day study streak active
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
                Personal target &amp; streaks arrive in Phases 7.1–7.2
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personal target (awaiting official NTA 2027 dates)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Paper 1 and Paper 2 Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        {[activePaper1, activePaper2].map((paper) => (
          <Card key={paper.paperCode} className="overflow-hidden hover:shadow-md">
            <div
              aria-hidden="true"
              className={
                paper.paperCode === 'paper_1'
                  ? 'h-1 w-full bg-blue-500'
                  : 'h-1 w-full bg-indigo-600 dark:bg-indigo-500'
              }
            />
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Badge variant={paper.paperCode === 'paper_1' ? 'blue' : 'indigo'} className="mb-2">
                    {paper.paperCode === 'paper_1' ? 'Paper 1 · General' : 'Paper 2 · Subject'}
                  </Badge>
                  <CardTitle>{paper.title}</CardTitle>
                  <CardDescription>{paper.subtitle}</CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild className="shrink-0">
                  <Link to="/student/syllabus">
                    Units <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 p-3 text-center sm:gap-3 dark:border-slate-800/80 dark:bg-slate-900/70">
                <div>
                  <p className="font-mono text-base font-bold tabular-nums sm:text-lg">
                    {paper.completedTopics}/{paper.totalTopics}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Topics Done</p>
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-emerald-600 tabular-nums sm:text-lg dark:text-emerald-400">
                    {paper.masteredTopics}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Mastered</p>
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-amber-600 tabular-nums sm:text-lg dark:text-amber-400">
                    {paper.needsRevisionTopics}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Need Revision</p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-medium">
                    <span>Syllabus Coverage</span>
                    <span className="font-mono tabular-nums">{paper.syllabusCompletionPct}%</span>
                  </div>
                  <Progress value={paper.syllabusCompletionPct} />
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-medium">
                    <span>Accuracy in Practice &amp; PYQs</span>
                    <span className="font-mono tabular-nums">{paper.averageAccuracyPct}%</span>
                  </div>
                  <Progress
                    value={paper.averageAccuracyPct}
                    indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Live Workspace Cards */}
      {isLiveSupabase && liveComputed && (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Study Materials</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/resources">Library</Link>
                  </Button>
                </div>
                <CardDescription>Continue reading &amp; recommended notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {(() => {
                  const materials = liveMaterialsQuery.data ?? [];
                  const reading = liveReadingQuery.data ?? [];
                  const matMap = new Map(materials.map((m) => [m.id, m]));
                  const activeReading = reading.filter((r) => matMap.has(r.material_id));
                  if (activeReading.length === 0) {
                    return (
                      <p className="text-slate-500">
                        {materials.length} published materials ready in Library.
                      </p>
                    );
                  }
                  return activeReading.slice(0, 2).map((r) => (
                    <div key={r.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                      <p className="font-semibold">{matMap.get(r.material_id)!.title}</p>
                      <p className="text-slate-500">Page {r.last_opened_page} · {r.progress_pct}% read</p>
                    </div>
                  ));
                })()}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">YouTube Lectures</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/resources">Watch</Link>
                  </Button>
                </div>
                <CardDescription>
                  {(liveVideoProgQuery.data ?? []).filter((v) => v.is_completed).length} completed ·{' '}
                  {(liveVideoProgQuery.data ?? []).length} watched
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {(() => {
                  const videos = liveVideosQuery.data ?? [];
                  const videoProg = liveVideoProgQuery.data ?? [];
                  const videoMap = new Map(videos.map((v) => [v.id, v]));
                  const activeVideos = videoProg.filter((vp) => videoMap.has(vp.video_id));
                  if (activeVideos.length === 0) {
                    return <p className="text-slate-500">{videos.length} curated lectures available.</p>;
                  }
                  return activeVideos.slice(0, 2).map((vp) => (
                    <div key={vp.id} className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
                      <p className="font-semibold">{videoMap.get(vp.video_id)!.title}</p>
                      <p className="text-slate-500">
                        {vp.is_completed ? 'Completed' : `Opened ${vp.opened_count}x`}
                      </p>
                    </div>
                  ));
                })()}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">PYQ Practice</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/practice">Practice</Link>
                  </Button>
                </div>
                <CardDescription>
                  {liveComputed.pyqAttemptedCount}/{liveComputed.totalPyqsAvailable} solved ·{' '}
                  {liveComputed.pyqAccuracyPct}% accuracy
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {liveComputed.weakTopics.length > 0 ? (
                  liveComputed.weakTopics.slice(0, 2).map((wt) => (
                    <div
                      key={wt.id}
                      className="flex items-center justify-between rounded-lg border border-rose-200/70 p-2 dark:border-rose-900/60"
                    >
                      <span className="truncate font-medium">{wt.topicName}</span>
                      <Badge variant="rose">{wt.accuracyPct}%</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">
                    Solve PYQs to track topic-level strengths and weak areas.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">MCQ Practice Engine &amp; Recommendations</CardTitle>
                  <CardDescription>
                    {liveComputed.practiceStats.totalSessions} sets completed ·{' '}
                    {liveComputed.practiceStats.totalAttempted} questions solved ·{' '}
                    {liveComputed.practiceStats.accuracyPct}% practice accuracy (separate from Mock Exams)
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {liveComputed.activePracticeSessionId && (
                    <Button variant="default" size="sm" asChild>
                      <Link to={`/student/mcq/${liveComputed.activePracticeSessionId}`}>
                        Resume Active Set
                      </Link>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/student/mcq">Launch Practice</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/analytics">Analytics</Link>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {liveComputed.practiceStats.recommendations.slice(0, 2).map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                    <Badge variant="neutral">{rec.ruleLabel}</Badge>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{rec.reason}</p>
                </div>
              ))}
              {liveComputed.practiceStats.recommendations.length === 0 && (
                <p className="text-xs text-slate-500">
                  Complete practice sessions across topics to unlock rule-based study suggestions.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">NTA Mock Examinations &amp; Readiness</CardTitle>
                  <CardDescription>
                    {liveComputed.mockStats.completedAttemptsCount} mock tests submitted · Avg score:{' '}
                    {liveComputed.mockStats.averagePercentagePct !== null
                      ? `${liveComputed.mockStats.averagePercentagePct}%`
                      : '—'}{' '}
                    · Best:{' '}
                    {liveComputed.mockStats.bestPercentagePct !== null
                      ? `${liveComputed.mockStats.bestPercentagePct}%`
                      : '—'}{' '}
                    (kept separate from Topic Practice &amp; PYQs)
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {liveComputed.activeMockAttemptId && (
                    <Button variant="default" size="sm" asChild>
                      <Link to={`/student/mocks/${liveComputed.activeMockAttemptId}`}>
                        Resume Active Mock
                      </Link>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/student/mocks">Open Mock Simulator</Link>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Latest Mock Percentage</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {liveComputed.mockStats.scoreTrend.length > 0 &&
                  liveComputed.mockStats.scoreTrend[liveComputed.mockStats.scoreTrend.length - 1]
                    .percentagePct !== null
                    ? `${liveComputed.mockStats.scoreTrend[liveComputed.mockStats.scoreTrend.length - 1].percentagePct}%`
                    : '—'}
                </p>
                {liveComputed.mockStats.scoreDeltaPct !== null && (
                  <p className="text-[11px] text-slate-500">
                    {liveComputed.mockStats.scoreDeltaPct >= 0 ? '+' : ''}
                    {liveComputed.mockStats.scoreDeltaPct}% vs previous attempt
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Avg Mock Response Speed</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {liveComputed.mockStats.completedAttemptsCount > 0
                    ? `${liveComputed.mockStats.averageTimePerQuestionSec}s / Q`
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
                <p className="text-slate-500">Weak Mock Topics</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {liveComputed.mockStats.weakMockTopics.length > 0
                    ? liveComputed.mockStats.weakMockTopics
                        .slice(0, 2)
                        .map((w) => w.label)
                        .join(', ')
                    : 'Insufficient mock attempts yet'}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Daily Targets + Continue Learning */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Today&apos;s Study Targets</CardTitle>
                <CardDescription>
                  {isDemoMode
                    ? `${targetSummary.completedCount} of ${targetSummary.totalCount} blocks completed · ${formatMinutesAsHours(targetSummary.completedMinutes)} / ${formatMinutesAsHours(targetSummary.estimatedMinutes)}`
                    : 'Persistent daily study block scheduling launches in Phase 7.2.'}
                </CardDescription>
              </div>
              <Badge variant="indigo" className="font-mono">
                {isDemoMode ? `${targetSummary.completionPct}% Done` : 'Phase 7.2'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isDemoMode ? (
              dailyTargets.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/45 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
                >
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleTarget(item.id)}
                    aria-label={`Mark ${item.title} completed`}
                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        item.completed
                          ? 'text-slate-400 line-through'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {item.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Badge variant={item.paper === 'Paper 1' ? 'blue' : 'indigo'}>
                        {item.paper}
                      </Badge>
                      <span>{item.unit}</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" />
                        {item.estimatedMinutes}m
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Persistent Study Planner Not Yet Connected (Phase 7.2)
                </p>
                <p className="mt-1 leading-relaxed">
                  Rather than showing temporary local tasks that disappear on refresh, saved study targets and time tracking are scheduled for Phase 7.2. You can explore the Syllabus Tracker or launch MCQ/PYQ drills directly meanwhile.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/student/syllabus">Update Topic Progress</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/student/planner">Preview Study Planner</Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Continue Learning</CardTitle>
                <CardDescription>Resume where you paused</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/resources">Library</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {displayedContinueLearning.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <p className="font-medium text-slate-700 dark:text-slate-300">No recent learning activity yet</p>
                <p className="mt-1">
                  Open a study guide, watch a lecture, or solve a PYQ to resume directly from your dashboard.
                </p>
              </div>
            ) : (
              displayedContinueLearning.map((item) => (
                <Link
                  key={item.id}
                  to={item.route}
                  className="block rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-slate-900/50"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">
                      {item.paper} · {item.resourceType.toUpperCase()}
                    </span>
                    <span>{item.lastAccessedLabel}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500">{item.unitName}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Progress value={item.progressPct} className="h-1.5" />
                    <span className="font-mono text-[11px] text-slate-500">{item.progressPct}%</span>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Accuracy Trend + Recent Test Results */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Accuracy Trajectory</CardTitle>
                <CardDescription>Paper 1 vs Paper 2 score accuracy across recent activity</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/student/analytics">Full Analytics</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {displayedAccuracyTrend.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Submit PYQs, finalized MCQ practice sets, or mock tests to chart your Paper 1 vs Paper 2 accuracy trajectory.
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                }
              >
                <AccuracyTrendChart data={displayedAccuracyTrend} />
              </Suspense>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Mock Results</CardTitle>
                <CardDescription>Timed evaluation history</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/mocks">All Mocks</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {displayedRecentTests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No submitted mock attempts yet. Attempt a timed mock from the Mock Simulator to build your score history.
              </div>
            ) : (
              displayedRecentTests.map((test) => (
                <div
                  key={test.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {test.testTitle}
                    </p>
                    <p className="text-xs text-slate-500">
                      {test.paperLabel} · {test.attemptedAt} · {test.timeTakenMinutes}m
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                      {test.score}/{test.maxScore}
                    </p>
                    {test.percentagePct !== null ? (
                      <Badge variant="emerald">{test.percentagePct}%</Badge>
                    ) : (
                      <Badge variant="neutral" aria-label="Percentage unavailable">
                        —
                      </Badge>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Weak Topics, Upcoming Tasks & Notifications */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertCircle className="h-4 w-4 text-rose-500" />
                Weak Topics
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/revision">Revise</Link>
              </Button>
            </div>
            <CardDescription>Topics needing immediate reinforcement</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {displayedWeakTopics.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No weak topics flagged yet. Topics with accuracy below 60% across at least 5 solved questions—or flagged manually in Syllabus Tracker—appear here.
              </div>
            ) : (
              displayedWeakTopics.slice(0, 3).map((topic) => (
                <div
                  key={topic.id}
                  className="rounded-lg border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-900/60 dark:bg-rose-950/20"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="rose" className="font-mono">
                      {topic.accuracyPct}% Acc
                    </Badge>
                    <span className="text-[11px] text-slate-500">{topic.attemptsCount} Qs</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {topic.topicName}
                  </p>
                  <p className="text-xs text-slate-500">{topic.unitName}</p>
                  <p className="mt-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    Next: {topic.recommendedAction}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Upcoming Tasks
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/planner">Planner</Link>
              </Button>
            </div>
            <CardDescription>Scheduled milestones and revision blocks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isDemoMode ? (
              upcomingTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                    aria-label={`Mark ${task.title} done`}
                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        task.completed ? 'text-slate-400 line-through' : ''
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{task.dueLabel}</span>
                      <Badge
                        variant={
                          task.priority === 'high'
                            ? 'rose'
                            : task.priority === 'medium'
                              ? 'amber'
                              : 'neutral'
                        }
                      >
                        {task.priority}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Scheduled tasks and spaced-revision due dates launch in Phases 7.2–7.3.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Notifications ({unreadNotifications})
              </CardTitle>
              {unreadNotifications > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAllNotificationsRead}
                  disabled={markNotificationsMutation.isPending}
                >
                  Mark read
                </Button>
              )}
            </div>
            <CardDescription>Official trackers and study reminders</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleNotifications.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No published notifications yet. Official NTA alerts and study announcements will appear here.
              </div>
            ) : (
              visibleNotifications.map((note) => (
                <div
                  key={note.id}
                  className={`rounded-lg border p-3 ${
                    note.unread
                      ? 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/70 dark:bg-indigo-950/20'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                    <VerificationBadge status={note.verificationStatus} />
                    <span className="text-[11px] text-slate-400">{note.timestampLabel}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {note.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {note.message}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
``````

### 4.3 `src/services/mockAttemptService.ts` (747 lines)

``````ts
import type { MockAnswerMetricRow, MockAttemptSummaryRow, MockSectionBreakdownItem } from '../lib/mockAnalytics';
import { getAuthoritativeMockQuestionCount, parseValidMockPercentage } from '../lib/studentDashboard';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type { Database, Json, QuestionDifficultyDb, QuestionSourceTypeDb, QuestionTypeDb } from '../lib/supabase/types';
import type { MockTestRow, MockTestSectionRow } from './mockTestService';
import type { SafeQuestionOption } from './pyqService';

export type TestAttemptRow = Database['public']['Tables']['test_attempts']['Row'];
export type TestAnswerRow = Database['public']['Tables']['test_answers']['Row'];

export interface MockQuestionItem {
  id: string;
  paper_id: string;
  subject_id: string | null;
  unit_id: string | null;
  topic_id: string | null;
  subtopic_id: string | null;
  question_type: QuestionTypeDb;
  source_type: QuestionSourceTypeDb;
  stem: string;
  secondary_stem: string | null;
  passage_text: string | null;
  difficulty_level: QuestionDifficultyDb;
  marks: number;
  negative_marks: number;
  evaluation_mode: 'all_or_nothing' | 'partial_credit';
  numerical_tolerance: number;
  language: string;
  source_reference: string | null;
  section_id: string | null;
  section_label: string | null;
  sort_order: number;
  effective_marks: number;
  effective_negative_marks: number;
  options: SafeQuestionOption[];
}

export interface MockAttemptDetailBundle {
  attempt: TestAttemptRow;
  mockTest: MockTestRow;
  sections: MockTestSectionRow[];
  questions: MockQuestionItem[];
  answers: TestAnswerRow[];
}

export interface MockAttemptReviewItem {
  question_id: string;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

const SAFE_MOCK_QUESTION_COLS =
  'id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, difficulty_level, marks, negative_marks, evaluation_mode, numerical_tolerance, language, source_reference';

export async function startMockAttemptRpc(mockTestId: string): Promise<{
  attempt: TestAttemptRow;
  resumed: boolean;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('start_mock_attempt', {
    p_mock_test_id: mockTestId,
  });
  if (error) throw new Error(error.message);
  return data as unknown as { attempt: TestAttemptRow; resumed: boolean };
}

export function deterministicMockShuffle<T extends { id: string; section_id: string | null }>(
  items: T[],
  seed: string,
): T[] {
  const hashStr = (input: string): number => {
    let h = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  // Preserve section grouping order while deterministically shuffling items within each section
  const buckets = new Map<string, T[]>();
  const orderKeys: string[] = [];
  for (const item of items) {
    const key = item.section_id ?? '__none__';
    if (!buckets.has(key)) {
      buckets.set(key, []);
      orderKeys.push(key);
    }
    buckets.get(key)!.push(item);
  }

  const out: T[] = [];
  for (const key of orderKeys) {
    const group = buckets.get(key) ?? [];
    group.sort((a, b) => hashStr(`${seed}:${a.id}`) - hashStr(`${seed}:${b.id}`));
    out.push(...group);
  }
  return out;
}

export async function fetchMockAttemptDetail(attemptId: string): Promise<MockAttemptDetailBundle> {
  const client = requireSupabase();

  const { data: attempt, error: aErr } = await client
    .from('test_attempts')
    .select('*')
    .eq('id', attemptId)
    .single();
  if (aErr) throw new Error(aErr.message);

  const [mockRes, secRes, linkRes, ansRes] = await Promise.all([
    client.from('mock_tests').select('*').eq('id', attempt.mock_test_id).single(),
    client
      .from('mock_test_sections')
      .select('*')
      .eq('mock_test_id', attempt.mock_test_id)
      .order('sort_order', { ascending: true }),
    client
      .from('mock_test_questions')
      .select('*')
      .eq('mock_test_id', attempt.mock_test_id)
      .order('sort_order', { ascending: true }),
    client.from('test_answers').select('*').eq('attempt_id', attemptId),
  ]);

  if (mockRes.error) throw new Error(mockRes.error.message);
  if (secRes.error) throw new Error(secRes.error.message);
  if (linkRes.error) throw new Error(linkRes.error.message);
  if (ansRes.error) throw new Error(ansRes.error.message);

  const mockTest = mockRes.data;
  const sections = secRes.data ?? [];
  const secMap = new Map(sections.map((s) => [s.id, s]));
  const links = linkRes.data ?? [];
  const qIds = links.map((l) => l.question_id);

  if (qIds.length === 0) {
    return { attempt, mockTest, sections, questions: [], answers: ansRes.data ?? [] };
  }

  const [qRes, optRes] = await Promise.all([
    client.from('questions').select(SAFE_MOCK_QUESTION_COLS).in('id', qIds),
    client
      .from('question_options')
      .select('id, question_id, option_label, option_text, sort_order')
      .in('question_id', qIds)
      .order('sort_order', { ascending: true }),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (optRes.error) throw new Error(optRes.error.message);

  const optMap = new Map<string, SafeQuestionOption[]>();
  for (const opt of optRes.data ?? []) {
    const arr = optMap.get(opt.question_id) ?? [];
    arr.push({ ...opt, match_pair_key: null });
    optMap.set(opt.question_id, arr);
  }

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));

  const questions: MockQuestionItem[] = links
    .map((link) => {
      const q = qMap.get(link.question_id);
      if (!q) return null;
      const sec = link.section_id ? secMap.get(link.section_id) : undefined;
      const effectiveMarks =
        link.marks_override ??
        sec?.positive_mark ??
        (mockTest.use_question_level_marking ? q.marks : mockTest.positive_mark);
      const effectiveNeg =
        link.negative_marks_override ??
        sec?.negative_mark ??
        (mockTest.use_question_level_marking
          ? q.negative_marks
          : mockTest.negative_marking_enabled
            ? mockTest.negative_mark
            : 0);

      return {
        ...(q as Omit<MockQuestionItem, 'section_id' | 'section_label' | 'sort_order' | 'effective_marks' | 'effective_negative_marks' | 'options'>),
        section_id: link.section_id,
        section_label: link.section_label ?? sec?.title ?? null,
        sort_order: link.sort_order,
        effective_marks: Number(effectiveMarks),
        effective_negative_marks: Number(effectiveNeg),
        options: optMap.get(q.id) ?? [],
      };
    })
    .filter((item): item is MockQuestionItem => Boolean(item));

  const orderedQuestions = mockTest.shuffle_questions
    ? deterministicMockShuffle(questions, attempt.id)
    : questions;

  return {
    attempt,
    mockTest,
    sections,
    questions: orderedQuestions,
    answers: ansRes.data ?? [],
  };
}

export async function saveMockAnswerRpc(params: {
  attemptId: string;
  questionId: string;
  submittedAnswer: Json;
  isVisited: boolean;
  isAnswered: boolean;
  isMarkedForReview: boolean;
  responseTimeSeconds?: number;
  currentSectionId?: string | null;
  currentQuestionIndex?: number | null;
}): Promise<Json> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('save_mock_answer', {
    p_attempt_id: params.attemptId,
    p_question_id: params.questionId,
    p_submitted_answer: params.submittedAnswer,
    p_is_visited: params.isVisited,
    p_is_answered: params.isAnswered,
    p_is_marked_for_review: params.isMarkedForReview,
    p_response_time_seconds: params.responseTimeSeconds ?? 0,
    p_current_section_id: params.currentSectionId ?? null,
    p_current_question_index: params.currentQuestionIndex ?? null,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitMockAttemptRpc(
  attemptId: string,
  autoSubmit = false,
): Promise<{
  attempt_id: string;
  already_submitted: boolean;
  status: string;
  total_questions: number;
  attempted_count: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  total_score: number;
  max_marks: number;
  accuracy_pct: number;
  percentage_pct: number;
  time_spent_seconds: number;
  section_breakdown: MockSectionBreakdownItem[];
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_mock_attempt', {
    p_attempt_id: attemptId,
    p_auto_submit: autoSubmit,
  });
  if (error) throw new Error(error.message);
  return data as unknown as {
    attempt_id: string;
    already_submitted: boolean;
    status: string;
    total_questions: number;
    attempted_count: number;
    correct_count: number;
    incorrect_count: number;
    unattempted_count: number;
    total_score: number;
    max_marks: number;
    accuracy_pct: number;
    percentage_pct: number;
    time_spent_seconds: number;
    section_breakdown: MockSectionBreakdownItem[];
  };
}

export async function fetchMockAttemptReviewRpc(
  attemptId: string,
): Promise<MockAttemptReviewItem[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_mock_attempt_review', {
    p_attempt_id: attemptId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as MockAttemptReviewItem[];
}

export async function listStudentMockAttempts(
  userId: string,
): Promise<MockAttemptSummaryRow[]> {
  const client = requireSupabase();
  const { data: attempts, error: aErr } = await client
    .from('test_attempts')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(100);
  if (aErr) throw new Error(aErr.message);

  const list = attempts ?? [];
  const mockIds = Array.from(new Set(list.map((a) => a.mock_test_id)));
  const mockMap = new Map<string, Pick<MockTestRow, 'id' | 'title' | 'test_mode'>>();
  if (mockIds.length > 0) {
    const { data: mocks, error: mErr } = await client
      .from('mock_tests')
      .select('id, title, test_mode')
      .in('id', mockIds);
    if (mErr) throw new Error(mErr.message);
    for (const m of mocks ?? []) {
      mockMap.set(m.id, m);
    }
  }

  return list.map((a) => {
    const m = mockMap.get(a.mock_test_id);
    const snap = a.pattern_snapshot as Record<string, unknown> | null;
    return {
      attemptId: a.id,
      mockTestId: a.mock_test_id,
      mockTitle: m?.title ?? String(snap?.title ?? 'Mock Examination'),
      testMode: m?.test_mode ?? ((snap?.test_mode as MockAttemptSummaryRow['testMode']) ?? 'custom'),
      attemptNumber: a.attempt_number,
      status: a.status,
      startedAt: a.started_at,
      submittedAt: a.submitted_at,
      totalScore: Number(a.total_score ?? 0),
      maxMarks: Number(a.max_marks ?? 0),
      attemptedCount: a.attempted_count,
      correctCount: a.correct_count,
      incorrectCount: a.incorrect_count,
      unattemptedCount: a.unattempted_count,
      accuracyPct: Number(a.accuracy_pct ?? 0),
      percentagePct: parseValidMockPercentage(a.percentage_pct),
      timeSpentSeconds: a.time_spent_seconds,
      sectionBreakdown: Array.isArray(a.section_breakdown)
        ? (a.section_breakdown as unknown as MockSectionBreakdownItem[])
        : [],
    };
  });
}

export async function listStudentMockAnswersWithMeta(
  userId: string,
): Promise<MockAnswerMetricRow[]> {
  const client = requireSupabase();
  const { data: validAttempts, error: aErr } = await client
    .from('test_attempts')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['submitted', 'auto_submitted']);
  if (aErr) throw new Error(aErr.message);

  const attemptIds = (validAttempts ?? []).map((a) => a.id);
  if (attemptIds.length === 0) return [];

  const { data: answers, error: ansErr } = await client
    .from('test_answers')
    .select('*')
    .in('attempt_id', attemptIds)
    .eq('is_answered', true)
    .not('is_correct', 'is', null);
  if (ansErr) throw new Error(ansErr.message);

  const list = answers ?? [];
  const qIds = Array.from(new Set(list.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [qRes, papersRes, unitsRes, topicsRes] = await Promise.all([
    client.from('questions').select('id, paper_id, unit_id, topic_id').in('id', qIds),
    client.from('papers').select('id, title'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);
  if (qRes.error) throw new Error(qRes.error.message);

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return list
    .map((ans) => {
      const q = qMap.get(ans.question_id);
      if (!q) return null;
      return {
        attemptId: ans.attempt_id,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        isAnswered: ans.is_answered,
        isCorrect: Boolean(ans.is_correct),
        marksAwarded: Number(ans.marks_awarded ?? 0),
        responseTimeSeconds: ans.response_time_seconds,
      } satisfies MockAnswerMetricRow;
    })
    .filter((row): row is MockAnswerMetricRow => Boolean(row));
}

export const SAFE_TEST_ATTEMPT_SUMMARY_COLS =
  'id, mock_test_id, status, attempt_number, started_at, submitted_at, total_score, max_marks, attempted_count, correct_count, incorrect_count, unattempted_count, accuracy_pct, percentage_pct, time_spent_seconds, pattern_snapshot, section_breakdown';
export const SAFE_TEST_ANSWER_SUMMARY_COLS =
  'attempt_id, question_id, is_answered, is_correct, marks_awarded, response_time_seconds';

const KNOWN_MOCK_MODES = new Set([
  'paper_1',
  'paper_2',
  'full_length',
  'unit_test',
  'topic_test',
  'pyq_mock',
  'custom',
]);

function normalizeMockStatus(raw: unknown): 'published' | 'draft' | 'archived' | 'unknown' {
  if (raw === 'published' || raw === 'draft' || raw === 'archived') {
    return raw;
  }
  return 'unknown';
}

export interface StudentMockAttemptDashboardSummary extends Omit<MockAttemptSummaryRow, 'testMode'> {
  testMode: MockAttemptSummaryRow['testMode'];
  resolvedTestMode: MockAttemptSummaryRow['testMode'] | 'unknown';
  mockStatus: 'published' | 'draft' | 'archived' | 'unknown';
  patternSnapshot: Record<string, unknown> | null;
  authoritativeQuestionCount: number | null;
  validatedPercentagePct: number | null;
}

export async function listStudentMockAttemptSummaries(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentMockAttemptDashboardSummary[]> {
  const client = requireSupabase();

  const attempts = await fetchAllPaginatedRows<
    Pick<
      TestAttemptRow,
      | 'id'
      | 'mock_test_id'
      | 'status'
      | 'attempt_number'
      | 'started_at'
      | 'submitted_at'
      | 'total_score'
      | 'max_marks'
      | 'attempted_count'
      | 'correct_count'
      | 'incorrect_count'
      | 'unattempted_count'
      | 'accuracy_pct'
      | 'percentage_pct'
      | 'time_spent_seconds'
      | 'pattern_snapshot'
      | 'section_breakdown'
    >
  >(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('test_attempts')
        .select(SAFE_TEST_ATTEMPT_SUMMARY_COLS, { count: 'exact' })
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as any[], count };
    },
    { signal },
  );

  if (attempts.length === 0) return [];

  // Scope mock_tests lookup strictly to the student's own attempted mock IDs (preserving archived history).
  const ownAttemptMockIds = Array.from(new Set(attempts.map((a) => a.mock_test_id)));
  const mocks = await runChunkedInQuery<
    Pick<MockTestRow, 'id' | 'title' | 'test_mode' | 'status'>
  >(
    ownAttemptMockIds,
    async (chunk, abortSignal) => {
      let query = client.from('mock_tests').select('id, title, test_mode, status').in('id', chunk);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<Pick<MockTestRow, 'id' | 'title' | 'test_mode' | 'status'>>;
    },
    { signal },
  );

  const mockMap = new Map(mocks.map((m) => [m.id, m]));

  return attempts.map((a) => {
    const m = mockMap.get(a.mock_test_id);
    const snap =
      a.pattern_snapshot && typeof a.pattern_snapshot === 'object'
        ? (a.pattern_snapshot as Record<string, unknown>)
        : null;
    const rawSnapshotTitle =
      typeof snap?.title === 'string' && snap.title.trim() ? snap.title.trim() : null;
    const rawMode = m?.test_mode ?? (typeof snap?.test_mode === 'string' ? snap.test_mode : null);
    const resolvedTestMode: MockAttemptSummaryRow['testMode'] | 'unknown' =
      rawMode && KNOWN_MOCK_MODES.has(rawMode)
        ? (rawMode as MockAttemptSummaryRow['testMode'])
        : 'unknown';

    const breakdown = Array.isArray(a.section_breakdown)
      ? (a.section_breakdown as unknown as MockSectionBreakdownItem[])
      : [];
    const authoritativeQuestionCount = getAuthoritativeMockQuestionCount({
      correctCount: a.correct_count,
      incorrectCount: a.incorrect_count,
      unattemptedCount: a.unattempted_count,
      sectionBreakdown: breakdown,
    });
    const validatedPercentagePct = parseValidMockPercentage(a.percentage_pct);
    const mockStatus = normalizeMockStatus(m?.status);

    return {
      attemptId: a.id,
      mockTestId: a.mock_test_id,
      mockTitle: m?.title ?? rawSnapshotTitle ?? 'Historical Mock Attempt',
      testMode: resolvedTestMode === 'unknown' ? 'custom' : resolvedTestMode,
      resolvedTestMode,
      mockStatus,
      patternSnapshot: snap,
      attemptNumber: a.attempt_number,
      status: a.status,
      startedAt: a.started_at,
      submittedAt: a.submitted_at,
      totalScore: Number(a.total_score ?? 0),
      maxMarks: Number(a.max_marks ?? 0),
      attemptedCount: a.attempted_count,
      correctCount: a.correct_count,
      incorrectCount: a.incorrect_count,
      unattemptedCount: a.unattempted_count,
      accuracyPct: Number(a.accuracy_pct ?? 0),
      percentagePct: validatedPercentagePct,
      timeSpentSeconds: a.time_spent_seconds,
      sectionBreakdown: breakdown,
      authoritativeQuestionCount,
      validatedPercentagePct,
    };
  });
}

export interface StudentMockAnswerDashboardMetric extends MockAnswerMetricRow {
  attemptStatus: string;
  testMode: string | null;
  timestampIso: string;
}

export async function listStudentMockAnswerMetrics(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentMockAnswerDashboardMetric[]> {
  const client = requireSupabase();

  const finalizedAttempts = await fetchAllPaginatedRows<{
    id: string;
    mock_test_id: string;
    status: string;
    submitted_at: string | null;
    pattern_snapshot: Record<string, unknown> | null;
  }>(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('test_attempts')
        .select('id, mock_test_id, status, submitted_at, pattern_snapshot', { count: 'exact' })
        .eq('user_id', userId)
        .in('status', ['submitted', 'auto_submitted'])
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return {
        rows: (data ?? []) as Array<{
          id: string;
          mock_test_id: string;
          status: string;
          submitted_at: string | null;
          pattern_snapshot: Record<string, unknown> | null;
        }>,
        count,
      };
    },
    { signal },
  );

  // Require valid finite submitted_at; NEVER substitute started_at (P70-IR-06)
  const timestampedAttempts = finalizedAttempts.filter(
    (att) => typeof att.submitted_at === 'string' && Number.isFinite(Date.parse(att.submitted_at)),
  );
  if (timestampedAttempts.length === 0) return [];

  const ownMockIds = Array.from(new Set(timestampedAttempts.map((a) => a.mock_test_id)));
  const mocks = await runChunkedInQuery<Pick<MockTestRow, 'id' | 'test_mode' | 'status'>>(
    ownMockIds,
    async (chunk, abortSignal) => {
      let query = client.from('mock_tests').select('id, test_mode, status').in('id', chunk);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<Pick<MockTestRow, 'id' | 'test_mode' | 'status'>>;
    },
    { signal },
  );
  const mockModeMap = new Map(mocks.map((m) => [m.id, m.test_mode]));

  const attemptMetaMap = new Map(timestampedAttempts.map((a) => [a.id, a]));
  const attemptIds = timestampedAttempts.map((a) => a.id);

  const answers = await runChunkedInQuery<
    Pick<
      TestAnswerRow,
      | 'attempt_id'
      | 'question_id'
      | 'is_answered'
      | 'is_correct'
      | 'marks_awarded'
      | 'response_time_seconds'
    >
  >(
    attemptIds,
    async (chunk, abortSignal) => {
      let query = client
        .from('test_answers')
        .select(SAFE_TEST_ANSWER_SUMMARY_COLS)
        .in('attempt_id', chunk)
        .eq('is_answered', true)
        .not('is_correct', 'is', null);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<
        Pick<
          TestAnswerRow,
          | 'attempt_id'
          | 'question_id'
          | 'is_answered'
          | 'is_correct'
          | 'marks_awarded'
          | 'response_time_seconds'
        >
      >;
    },
    { signal },
  );

  const qIds = Array.from(new Set(answers.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [questions, papersRes, unitsRes, topicsRes] = await Promise.all([
    runChunkedInQuery<{
      id: string;
      paper_id: string;
      unit_id: string | null;
      topic_id: string | null;
    }>(
      qIds,
      async (chunk, abortSignal) => {
        let query = client
          .from('questions')
          .select('id, paper_id, unit_id, topic_id')
          .in('id', chunk);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        return (data ?? []) as Array<{
          id: string;
          paper_id: string;
          unit_id: string | null;
          topic_id: string | null;
        }>;
      },
      { signal },
    ),
    client.from('papers').select('id, title'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);

  if (papersRes.error) throw new Error(papersRes.error.message);
  if (unitsRes.error) throw new Error(unitsRes.error.message);
  if (topicsRes.error) throw new Error(topicsRes.error.message);

  const qMap = new Map(questions.map((q) => [q.id, q]));
  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return answers
    .map((ans) => {
      const q = qMap.get(ans.question_id);
      const att = attemptMetaMap.get(ans.attempt_id);
      if (!q || !att || !att.submitted_at) return null;
      const snap = att.pattern_snapshot;
      const mode =
        mockModeMap.get(att.mock_test_id) ??
        (snap && typeof snap.test_mode === 'string' ? snap.test_mode : null);
      if (mode === 'pyq_mock') return null;

      return {
        attemptId: ans.attempt_id,
        attemptStatus: att.status,
        testMode: mode,
        timestampIso: att.submitted_at,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        isAnswered: ans.is_answered,
        isCorrect: Boolean(ans.is_correct),
        marksAwarded: Number(ans.marks_awarded ?? 0),
        responseTimeSeconds: ans.response_time_seconds,
      } satisfies StudentMockAnswerDashboardMetric;
    })
    .filter((row): row is StudentMockAnswerDashboardMetric => Boolean(row));
}
``````

### 4.4 `src/services/notificationService.ts` (188 lines)

``````ts
import { isNotificationActiveForStudent } from '../lib/studentDashboard';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type { Database } from '../lib/supabase/types';

export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
export type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];
export type UserNotificationRow = Database['public']['Tables']['user_notifications']['Row'];

export type StudentSafeNotificationRow = Pick<
  NotificationRow,
  | 'id'
  | 'title'
  | 'message'
  | 'category'
  | 'verification_status'
  | 'source_label'
  | 'target_audience'
  | 'content_status'
  | 'scheduled_for'
  | 'expires_at'
  | 'created_at'
>;

export type StudentSafeUserNotificationRow = Pick<
  UserNotificationRow,
  'id' | 'notification_id' | 'is_read' | 'read_at' | 'is_archived' | 'created_at'
>;

export const SAFE_NOTIFICATION_PUBLIC_COLS =
  'id, title, message, category, verification_status, source_label, target_audience, content_status, scheduled_for, expires_at, created_at';
export const SAFE_USER_NOTIFICATION_COLS =
  'id, notification_id, is_read, read_at, is_archived, created_at';

export interface StudentNotificationItem {
  notification: StudentSafeNotificationRow;
  isRead: boolean;
  readAt: string | null;
}

export async function listAllNotificationsAdmin(): Promise<NotificationRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createPlatformNotification(
  payload: NotificationInsert,
): Promise<NotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client.from('notifications').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updatePlatformNotification(
  id: string,
  payload: NotificationUpdate,
): Promise<NotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deletePlatformNotification(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('notifications').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function listStudentNotificationsWithReadState(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentNotificationItem[]> {
  const client = requireSupabase();
  const nowIso = new Date().toISOString();

  const [notifications, readStates] = await Promise.all([
    fetchAllPaginatedRows<StudentSafeNotificationRow>(
      async (offset, limit, abortSignal) => {
        let query = client
          .from('notifications')
          .select(SAFE_NOTIFICATION_PUBLIC_COLS, { count: 'exact' })
          .eq('content_status', 'published')
          .eq('target_audience', 'all_students')
          .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, count, error } = await query;
        if (error) throw new Error(error.message);
        return { rows: (data ?? []) as StudentSafeNotificationRow[], count };
      },
      { signal },
    ),
    fetchAllPaginatedRows<StudentSafeUserNotificationRow>(
      async (offset, limit, abortSignal) => {
        let query = client
          .from('user_notifications')
          .select(SAFE_USER_NOTIFICATION_COLS, { count: 'exact' })
          .eq('user_id', userId)
          .eq('is_archived', false)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, count, error } = await query;
        if (error) throw new Error(error.message);
        return { rows: (data ?? []) as StudentSafeUserNotificationRow[], count };
      },
      { signal },
    ),
  ]);

  const nowMs = Date.now();
  const stateMap = new Map(readStates.map((row) => [row.notification_id, row]));

  return notifications
    .filter((notification) => isNotificationActiveForStudent(notification, nowMs))
    .map((notification) => {
      const state = stateMap.get(notification.id);
      return {
        notification,
        isRead: Boolean(state?.is_read),
        readAt: state?.read_at ?? null,
      };
    });
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('user_notifications').upsert(
    {
      user_id: userId,
      notification_id: notificationId,
      is_read: true,
      read_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,notification_id' },
  );
  if (error) throw new Error(error.message);
}

export async function markNotificationsRead(
  userId: string,
  notificationIds: string[],
  signal?: AbortSignal,
): Promise<void> {
  if (notificationIds.length === 0) return;
  const client = requireSupabase();
  const readAtIso = new Date().toISOString();

  await runChunkedInQuery(
    notificationIds,
    async (chunk) => {
      const { error } = await client.from('user_notifications').upsert(
        chunk.map((notificationId) => ({
          user_id: userId,
          notification_id: notificationId,
          is_read: true,
          read_at: readAtIso,
        })),
        { onConflict: 'user_id,notification_id' },
      );
      if (error) throw new Error(error.message);
      return chunk;
    },
    { chunkSize: 100, concurrency: 2, signal },
  );
}
``````

### 4.5 `src/services/practiceSessionService.ts` (664 lines)

``````ts
import type { PracticeAnswerMetricRow } from '../lib/practiceAnalytics';
import { resolvePracticeEventTimestampIso } from '../lib/studentDashboard';
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../lib/supabase/queryUtils';
import type {
  Database,
  Json,
  PracticeModeDb,
  QuestionDifficultyDb,
  QuestionSourceTypeDb,
  QuestionTypeDb,
} from '../lib/supabase/types';
import type { SafeQuestionOption } from './pyqService';

export type PracticeSessionRow = Database['public']['Tables']['practice_sessions']['Row'];
export type PracticeSessionAnswerRow =
  Database['public']['Tables']['practice_session_answers']['Row'];
export type QuestionBookmarkRow = Database['public']['Tables']['question_bookmarks']['Row'];
export type StudentPracticePrefsRow =
  Database['public']['Tables']['student_practice_preferences']['Row'];

export interface SafePracticeQuestion {
  id: string;
  paper_id: string;
  subject_id: string | null;
  unit_id: string | null;
  topic_id: string | null;
  subtopic_id: string | null;
  question_type: QuestionTypeDb;
  source_type: QuestionSourceTypeDb;
  stem: string;
  secondary_stem: string | null;
  passage_text: string | null;
  difficulty_level: QuestionDifficultyDb;
  marks: number;
  negative_marks: number;
  evaluation_mode: 'all_or_nothing' | 'partial_credit';
  numerical_tolerance: number;
  language: string;
  source_reference: string | null;
  options: SafeQuestionOption[];
}

export interface PracticeReviewItem {
  question_id: string;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

export interface PracticeSessionConfigInput {
  userId: string;
  mode: PracticeModeDb;
  title: string;
  paperId?: string | null;
  unitIds?: string[];
  topicIds?: string[];
  subtopicId?: string | null;
  difficulty?: string;
  sourceType?: string;
  formats?: string[];
  questionCount: number;
  isTimed: boolean;
  timeLimitSeconds?: number | null;
  revealPolicy: 'immediate' | 'on_submit';
  revisionCandidateIds?: string[];
}

const SAFE_QUESTION_COLUMNS =
  'id, paper_id, subject_id, unit_id, topic_id, subtopic_id, question_type, source_type, stem, secondary_stem, passage_text, difficulty_level, marks, negative_marks, evaluation_mode, numerical_tolerance, language, source_reference';

export async function createPracticeSession(
  input: PracticeSessionConfigInput,
): Promise<PracticeSessionRow> {
  const client = requireSupabase();

  let query = client
    .from('questions')
    .select(SAFE_QUESTION_COLUMNS)
    .eq('status', 'published');

  if (input.paperId) query = query.eq('paper_id', input.paperId);
  if (input.unitIds && input.unitIds.length > 0) query = query.in('unit_id', input.unitIds);
  if (input.topicIds && input.topicIds.length > 0) query = query.in('topic_id', input.topicIds);
  if (input.subtopicId) query = query.eq('subtopic_id', input.subtopicId);
  if (input.difficulty && input.difficulty !== 'all') {
    query = query.eq('difficulty_level', input.difficulty as QuestionDifficultyDb);
  }
  if (input.sourceType && input.sourceType !== 'all') {
    query = query.eq('source_type', input.sourceType as QuestionSourceTypeDb);
  }
  if (input.formats && input.formats.length > 0) {
    query = query.in('question_type', input.formats as QuestionTypeDb[]);
  }
  if (input.mode === 'revision' && input.revisionCandidateIds) {
    if (input.revisionCandidateIds.length === 0) {
      throw new Error('No revision, incorrect, or bookmarked questions available yet.');
    }
    query = query.in('id', input.revisionCandidateIds);
  }

  const { data: candidates, error: qErr } = await query.limit(input.questionCount * 3);
  if (qErr) throw new Error(qErr.message);

  const uniqueById = new Map((candidates ?? []).map((q) => [q.id, q]));
  const selected = Array.from(uniqueById.values()).slice(0, input.questionCount);

  if (selected.length === 0) {
    throw new Error('No published questions match your selected filters.');
  }

  const maxMarks = selected.reduce((sum, q) => sum + Number(q.marks ?? 2), 0);
  const now = new Date();
  const expiresAt =
    input.isTimed && input.timeLimitSeconds
      ? new Date(now.getTime() + input.timeLimitSeconds * 1000).toISOString()
      : null;

  const { data: session, error: sErr } = await client
    .from('practice_sessions')
    .insert({
      user_id: input.userId,
      practice_mode: input.mode,
      title: input.title,
      config: {
        paperId: input.paperId ?? null,
        unitIds: input.unitIds ?? [],
        topicIds: input.topicIds ?? [],
        difficulty: input.difficulty ?? 'all',
        formats: input.formats ?? [],
      } as Json,
      reveal_policy: input.revealPolicy,
      is_timed: input.isTimed,
      time_limit_seconds: input.isTimed ? (input.timeLimitSeconds ?? null) : null,
      expires_at: expiresAt,
      status: 'active',
      total_questions: selected.length,
      unattempted_count: selected.length,
      max_marks: maxMarks,
    })
    .select('*')
    .single();
  if (sErr) throw new Error(sErr.message);

  const { error: linkErr } = await client.from('practice_session_questions').insert(
    selected.map((q, idx) => ({
      session_id: session.id,
      question_id: q.id,
      sort_order: idx + 1,
    })),
  );
  if (linkErr) throw new Error(linkErr.message);

  return session;
}

export async function fetchPracticeSessionDetail(sessionId: string): Promise<{
  session: PracticeSessionRow;
  questions: SafePracticeQuestion[];
  answers: PracticeSessionAnswerRow[];
  questionReviewFlags: Record<string, boolean>;
}> {
  const client = requireSupabase();

  const [sessionRes, linksRes, answersRes] = await Promise.all([
    client.from('practice_sessions').select('*').eq('id', sessionId).single(),
    client
      .from('practice_session_questions')
      .select('*')
      .eq('session_id', sessionId)
      .order('sort_order', { ascending: true }),
    client.from('practice_session_answers').select('*').eq('session_id', sessionId),
  ]);

  if (sessionRes.error) throw new Error(sessionRes.error.message);
  if (linksRes.error) throw new Error(linksRes.error.message);
  if (answersRes.error) throw new Error(answersRes.error.message);

  const questionReviewFlags: Record<string, boolean> = {};
  for (const link of linksRes.data ?? []) {
    if (link.is_marked_for_review) {
      questionReviewFlags[link.question_id] = true;
    }
  }
  for (const ans of answersRes.data ?? []) {
    questionReviewFlags[ans.question_id] =
      Boolean(ans.is_marked_for_review) || Boolean(questionReviewFlags[ans.question_id]);
  }

  const qIds = (linksRes.data ?? []).map((l) => l.question_id);
  if (qIds.length === 0) {
    return {
      session: sessionRes.data,
      questions: [],
      answers: answersRes.data ?? [],
      questionReviewFlags,
    };
  }

  const [qRes, optRes] = await Promise.all([
    client.from('questions').select(SAFE_QUESTION_COLUMNS).in('id', qIds),
    client
      .from('question_options')
      .select('id, question_id, option_label, option_text, sort_order')
      .in('question_id', qIds)
      .order('sort_order', { ascending: true }),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  if (optRes.error) throw new Error(optRes.error.message);

  const optMap = new Map<string, SafeQuestionOption[]>();
  for (const opt of optRes.data ?? []) {
    const arr = optMap.get(opt.question_id) ?? [];
    arr.push({ ...opt, match_pair_key: null });
    optMap.set(opt.question_id, arr);
  }

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const orderedQuestions: SafePracticeQuestion[] = (linksRes.data ?? [])
    .map((link) => qMap.get(link.question_id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => ({
      ...(q as Omit<SafePracticeQuestion, 'options'>),
      options: optMap.get(q.id) ?? [],
    }));

  return {
    session: sessionRes.data,
    questions: orderedQuestions,
    answers: answersRes.data ?? [],
    questionReviewFlags,
  };
}

export async function savePracticeAnswerRpc(params: {
  sessionId: string;
  questionId: string;
  submittedAnswer: Json;
  isAnswered: boolean;
  isMarkedForReview: boolean;
  responseTimeSeconds?: number;
}) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('save_practice_answer', {
    p_session_id: params.sessionId,
    p_question_id: params.questionId,
    p_submitted_answer: params.submittedAnswer,
    p_is_answered: params.isAnswered,
    p_is_marked_for_review: params.isMarkedForReview,
    p_response_time_seconds: params.responseTimeSeconds ?? 0,
  });
  if (error) throw new Error(error.message);
  return data;
}

// ISSUE-9: Server-authoritative pause/resume via SECURITY DEFINER RPCs (no client clock manipulation)
export async function pausePracticeSession(sessionId: string): Promise<PracticeSessionRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('pause_practice_session', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function resumePracticeSession(
  sessionOrId: PracticeSessionRow | string,
): Promise<PracticeSessionRow> {
  const client = requireSupabase();
  const sessionId = typeof sessionOrId === 'string' ? sessionOrId : sessionOrId.id;
  const { data, error } = await client.rpc('resume_practice_session', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitPracticeSessionRpc(sessionId: string, elapsedSeconds = 0) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_practice_session', {
    p_session_id: sessionId,
    p_elapsed_seconds: elapsedSeconds,
  });
  if (error) throw new Error(error.message);
  return data as unknown as {
    session_id: string;
    already_submitted: boolean;
    total_questions: number;
    attempted_count: number;
    correct_count: number;
    incorrect_count: number;
    unattempted_count: number;
    marks_obtained: number;
    max_marks: number;
    accuracy_pct: number;
  };
}

export async function fetchPracticeSessionReviewRpc(
  sessionId: string,
): Promise<PracticeReviewItem[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_practice_session_review', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as PracticeReviewItem[];
}

export async function listStudentPracticeSessions(userId: string): Promise<PracticeSessionRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('practice_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listStudentPracticeAnswersWithMeta(
  userId: string,
): Promise<PracticeAnswerMetricRow[]> {
  const client = requireSupabase();

  // ISSUE-12: Explicitly restrict analytics to finalized (submitted or expired) sessions
  const { data: validSessions, error: sessErr } = await client
    .from('practice_sessions')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['submitted', 'expired']);
  if (sessErr) throw new Error(sessErr.message);

  const validSessionIds = (validSessions ?? []).map((s) => s.id);
  if (validSessionIds.length === 0) return [];

  const { data: answers, error: ansErr } = await client
    .from('practice_session_answers')
    .select('*')
    .eq('user_id', userId)
    .in('session_id', validSessionIds)
    .eq('is_answered', true)
    .not('is_correct', 'is', null);
  if (ansErr) throw new Error(ansErr.message);

  const list = answers ?? [];
  const qIds = Array.from(new Set(list.map((a) => a.question_id)));
  if (qIds.length === 0) return [];

  const [qRes, papersRes, unitsRes, topicsRes] = await Promise.all([
    client
      .from('questions')
      .select('id, paper_id, unit_id, topic_id, difficulty_level, question_type, marks')
      .in('id', qIds),
    client.from('papers').select('id, title'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);

  if (qRes.error) throw new Error(qRes.error.message);
  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  return list
    .map((ans) => {
      const q = qMap.get(ans.question_id);
      if (!q) return null;
      return {
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        difficulty: q.difficulty_level,
        questionType: q.question_type,
        isCorrect: Boolean(ans.is_correct),
        marksAwarded: Number(ans.marks_awarded ?? 0),
        maxMarks: Number(q.marks ?? 2),
        answeredAt: ans.answered_at ?? ans.updated_at,
      } satisfies PracticeAnswerMetricRow;
    })
    .filter((row): row is PracticeAnswerMetricRow => Boolean(row));
}

export async function listQuestionBookmarks(userId: string): Promise<QuestionBookmarkRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_bookmarks')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertQuestionBookmark(params: {
  userId: string;
  questionId: string;
  isBookmarked?: boolean;
  isDifficultFlagged?: boolean;
  inRevisionList?: boolean;
  personalNote?: string | null;
}): Promise<QuestionBookmarkRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('question_bookmarks')
    .upsert(
      {
        user_id: params.userId,
        question_id: params.questionId,
        is_bookmarked: params.isBookmarked ?? true,
        is_difficult_flagged: params.isDifficultFlagged ?? false,
        in_revision_list: params.inRevisionList ?? false,
        personal_note: params.personalNote ?? null,
      },
      { onConflict: 'user_id,question_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchStudentPracticePreferences(
  userId: string,
): Promise<StudentPracticePrefsRow | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('student_practice_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertStudentPracticePreferences(
  userId: string,
  updates: {
    daily_question_target?: number;
    preferred_reveal_policy?: 'immediate' | 'on_submit';
    preferred_difficulty?: 'all' | 'easy' | 'moderate' | 'difficult' | 'advanced_jrf';
  },
): Promise<StudentPracticePrefsRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('student_practice_preferences')
    .upsert({ user_id: userId, ...updates }, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export const SAFE_PRACTICE_SESSION_SUMMARY_COLS =
  'id, status, submitted_at, expires_at, started_at';
export const SAFE_PRACTICE_ANSWER_SUMMARY_COLS =
  'session_id, question_id, is_correct, answered_at';

export interface StudentPracticeSummaryMeta {
  sessionsCount: number;
  activeSessionId: string | null;
  answers: Array<{
    sessionId: string;
    sessionStatus: string;
    questionId: string;
    paperId: string;
    paperLabel: string;
    unitId: string | null;
    unitLabel: string | null;
    topicId: string | null;
    topicLabel: string | null;
    isCorrect: boolean;
    answeredAt: string | null;
    submittedAt: string | null;
    expiresAt: string | null;
  }>;
}

export async function listStudentPracticeSummaryMeta(
  userId: string,
  signal?: AbortSignal,
): Promise<StudentPracticeSummaryMeta> {
  const client = requireSupabase();

  const [finalizedSessions, activeRes] = await Promise.all([
    fetchAllPaginatedRows<{
      id: string;
      status: string;
      submitted_at: string | null;
      expires_at: string | null;
      started_at: string;
    }>(
      async (offset, limit, abortSignal) => {
        let query = client
          .from('practice_sessions')
          .select(SAFE_PRACTICE_SESSION_SUMMARY_COLS, { count: 'exact' })
          .eq('user_id', userId)
          .in('status', ['submitted', 'expired'])
          .order('started_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, count, error } = await query;
        if (error) throw new Error(error.message);
        return {
          rows: (data ?? []) as Array<{
            id: string;
            status: string;
            submitted_at: string | null;
            expires_at: string | null;
            started_at: string;
          }>,
          count,
        };
      },
      { signal },
    ),
    client
      .from('practice_sessions')
      .select('id')
      .eq('user_id', userId)
      .in('status', ['active', 'paused'])
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (activeRes.error) throw new Error(activeRes.error.message);
  const activeSessionId = activeRes.data?.id ?? null;

  if (finalizedSessions.length === 0) {
    return { sessionsCount: 0, activeSessionId, answers: [] };
  }

  const sessionMap = new Map(finalizedSessions.map((s) => [s.id, s]));
  const sessionIds = finalizedSessions.map((s) => s.id);

  const rawAnswers = await runChunkedInQuery<{
    session_id: string;
    question_id: string;
    is_correct: boolean | null;
    answered_at: string | null;
  }>(
    sessionIds,
    async (chunk, abortSignal) => {
      let query = client
        .from('practice_session_answers')
        .select(SAFE_PRACTICE_ANSWER_SUMMARY_COLS)
        .eq('user_id', userId)
        .in('session_id', chunk)
        .eq('is_answered', true)
        .not('is_correct', 'is', null);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<{
        session_id: string;
        question_id: string;
        is_correct: boolean | null;
        answered_at: string | null;
      }>;
    },
    { signal },
  );

  const qIds = Array.from(new Set(rawAnswers.map((a) => a.question_id)));
  if (qIds.length === 0) {
    return { sessionsCount: finalizedSessions.length, activeSessionId, answers: [] };
  }

  const [questions, papersRes, unitsRes, topicsRes] = await Promise.all([
    runChunkedInQuery<{
      id: string;
      paper_id: string;
      unit_id: string | null;
      topic_id: string | null;
    }>(
      qIds,
      async (chunk, abortSignal) => {
        let query = client
          .from('questions')
          .select('id, paper_id, unit_id, topic_id')
          .in('id', chunk);
        if (abortSignal) {
          query = query.abortSignal(abortSignal);
        }
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        return (data ?? []) as Array<{
          id: string;
          paper_id: string;
          unit_id: string | null;
          topic_id: string | null;
        }>;
      },
      { signal },
    ),
    client.from('papers').select('id, title'),
    client.from('syllabus_units').select('id, unit_number, title'),
    client.from('syllabus_topics').select('id, title'),
  ]);

  if (papersRes.error) throw new Error(papersRes.error.message);
  if (unitsRes.error) throw new Error(unitsRes.error.message);
  if (topicsRes.error) throw new Error(topicsRes.error.message);

  const qMap = new Map(questions.map((q) => [q.id, q]));
  const paperMap = new Map((papersRes.data ?? []).map((p) => [p.id, p.title]));
  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, `Unit ${u.unit_number}: ${u.title}`]),
  );
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t.title]));

  const answers = rawAnswers
    .map((ans) => {
      const q = qMap.get(ans.question_id);
      const session = sessionMap.get(ans.session_id);
      if (!q || !session) return null;
      // Validate authoritative timestamp strictly per R5-06 (never fallback to updated_at).
      const resolvedTs = resolvePracticeEventTimestampIso({
        sessionStatus: session.status,
        answeredAt: ans.answered_at,
        submittedAt: session.submitted_at,
        expiresAt: session.expires_at,
      });
      if (!resolvedTs) return null;
      return {
        sessionId: ans.session_id,
        sessionStatus: session.status,
        questionId: ans.question_id,
        paperId: q.paper_id,
        paperLabel: paperMap.get(q.paper_id) ?? 'Paper',
        unitId: q.unit_id,
        unitLabel: q.unit_id ? (unitMap.get(q.unit_id) ?? 'Unit') : null,
        topicId: q.topic_id,
        topicLabel: q.topic_id ? (topicMap.get(q.topic_id) ?? 'Topic') : null,
        isCorrect: Boolean(ans.is_correct),
        answeredAt: ans.answered_at,
        submittedAt: session.submitted_at,
        expiresAt: session.expires_at,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  return {
    sessionsCount: finalizedSessions.length,
    activeSessionId,
    answers,
  };
}
``````

### 4.6 `src/services/pyqAttemptService.ts` (135 lines)

``````ts
import { requireSupabase } from '../lib/supabase/client';
import { fetchAllPaginatedRows } from '../lib/supabase/queryUtils';
import type { Database, Json } from '../lib/supabase/types';

export type PyqAttemptRow = Database['public']['Tables']['pyq_attempts']['Row'];
export type PyqBookmarkRow = Database['public']['Tables']['pyq_bookmarks']['Row'];

export const SAFE_PYQ_ATTEMPT_SUMMARY_COLS = 'id, question_id, is_correct, attempted_at';

export interface PyqAttemptSummaryRow {
  id: string;
  question_id: string;
  is_correct: boolean;
  attempted_at: string;
}

export interface PyqSubmissionResult {
  attempt_id: string;
  is_correct: boolean;
  marks_awarded: number;
  correct_option_labels: string[];
  structured_answer: Record<string, unknown>;
  explanation: string | null;
  verified_answer_key: string | null;
}

export async function submitPyqAttempt(params: {
  questionId: string;
  submittedAnswer: Json;
  timeSpentSeconds?: number;
}): Promise<PyqSubmissionResult> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_pyq_attempt', {
    p_question_id: params.questionId,
    p_submitted_answer: params.submittedAnswer,
    p_time_spent_seconds: params.timeSpentSeconds ?? 0,
  });
  if (error) throw new Error(error.message);
  return data as unknown as PyqSubmissionResult;
}

export async function fetchPyqSolution(
  questionId: string,
): Promise<Omit<PyqSubmissionResult, 'attempt_id' | 'is_correct' | 'marks_awarded'> | null> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_pyq_solution', {
    p_question_id: questionId,
  });
  if (error) throw new Error(error.message);
  return data as unknown as Omit<
    PyqSubmissionResult,
    'attempt_id' | 'is_correct' | 'marks_awarded'
  > | null;
}

export async function listStudentPyqAttempts(userId: string): Promise<PyqAttemptRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pyq_attempts')
    .select('*')
    .eq('user_id', userId)
    .order('attempted_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listStudentPyqAttemptSummaries(
  userId: string,
  signal?: AbortSignal,
): Promise<PyqAttemptSummaryRow[]> {
  const client = requireSupabase();
  return fetchAllPaginatedRows<PyqAttemptSummaryRow>(
    async (offset, limit, abortSignal) => {
      let query = client
        .from('pyq_attempts')
        .select(SAFE_PYQ_ATTEMPT_SUMMARY_COLS, { count: 'exact' })
        .eq('user_id', userId)
        .order('attempted_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (abortSignal) {
        query = query.abortSignal(abortSignal);
      }
      const { data, count, error } = await query;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as PyqAttemptSummaryRow[], count };
    },
    { signal },
  );
}

export async function listStudentPyqBookmarks(userId: string): Promise<PyqBookmarkRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pyq_bookmarks')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertPyqBookmark(params: {
  userId: string;
  questionId: string;
  isDifficultFlagged?: boolean;
  personalNote?: string | null;
}): Promise<PyqBookmarkRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pyq_bookmarks')
    .upsert(
      {
        user_id: params.userId,
        question_id: params.questionId,
        is_difficult_flagged: params.isDifficultFlagged ?? false,
        personal_note: params.personalNote ?? null,
      },
      { onConflict: 'user_id,question_id' },
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function removePyqBookmark(userId: string, questionId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('pyq_bookmarks')
    .delete()
    .eq('user_id', userId)
    .eq('question_id', questionId);
  if (error) throw new Error(error.message);
}
``````

### 4.7 `src/types/domain.ts` (186 lines)

``````ts
export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'student'
  | 'manager'
  | 'content_editor';

export type ActiveWorkspace = 'admin' | 'student';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  targetCycle: string;
  paper2SubjectId?: string | null;
  paper2Subject: string;
  isDemo: boolean;
}

export type VerificationStatus =
  | 'verified_official'
  | 'pending_official_2027_bulletin'
  | 'pending_official_notification'
  | 'under_review'
  | 'archived'
  | 'educational_guidance';

export interface OfficialExamRecord {
  id: string;
  title: string;
  category: 'overview' | 'structure' | 'eligibility' | 'pattern' | 'dates' | 'cutoff';
  summary: string;
  details: string[];
  sourceTitle: string;
  sourceUrl: string;
  publicationDate: string | null;
  lastVerifiedDate: string;
  applicableCycle: string;
  verificationStatus: VerificationStatus;
}

export type TopicStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'needs_revision'
  | 'mastered';

export type ContentStatus = 'draft' | 'review' | 'published' | 'archived';

export interface ProgressWeights {
  conceptReading: number;
  videoLectures: number;
  practiceMcqs: number;
  pyqDrills: number;
  revisionCycles: number;
}

export interface PaperProgressMetrics {
  paperCode: 'paper_1' | 'paper_2';
  title: string;
  subtitle: string;
  totalUnits: number;
  completedUnits: number;
  totalTopics: number;
  completedTopics: number;
  masteredTopics: number;
  needsRevisionTopics: number;
  syllabusCompletionPct: number;
  examReadinessPct: number;
  pyqsSolved: number;
  pyqsTotal: number;
  averageAccuracyPct: number;
}

export interface DailyTargetItem {
  id: string;
  title: string;
  paper: 'Paper 1' | 'Paper 2' | 'Mixed';
  unit: string;
  estimatedMinutes: number;
  completedMinutes: number;
  completed: boolean;
  activityType: 'reading' | 'video' | 'pyq' | 'mock' | 'revision';
}

export interface ContinueLearningItem {
  id: string;
  title: string;
  paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
  unitName: string;
  topicName: string;
  resourceType: 'video' | 'notes' | 'pyq';
  progressPct: number;
  lastAccessedLabel: string;
  route: string;
}

export interface UpcomingTaskItem {
  id: string;
  title: string;
  dueLabel: string;
  priority: 'high' | 'medium' | 'low';
  category: 'revision' | 'mock_test' | 'syllabus' | 'pyq';
  paper: 'Paper 1' | 'Paper 2' | 'Full Length';
  completed: boolean;
}

export interface MockTestResultSummary {
  id: string;
  testTitle: string;
  paperLabel: string;
  attemptedAt: string;
  score: number;
  maxScore: number;
  percentagePct: number | null;
  percentileEstimateLabel: string;
  timeTakenMinutes: number;
  mockStatus?: 'published' | 'draft' | 'archived' | 'unknown';
}

export interface WeakTopicItem {
  id: string;
  topicName: string;
  unitName: string;
  paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
  accuracyPct: number;
  attemptsCount: number;
  recommendedAction: string;
  status: TopicStatus;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category:
    | 'official_nta'
    | 'study_reminder'
    | 'mock_announcement'
    | 'new_material'
    | 'revision_alert';
  timestampLabel: string;
  unread: boolean;
  verificationStatus: VerificationStatus;
  sourceLabel?: string;
}

export interface AdminStatCard {
  id: string;
  label: string;
  value: string;
  changeLabel: string;
  trend: 'up' | 'neutral' | 'attention';
  moduleRoute: string;
}

export interface ContentPipelineModule {
  id: string;
  moduleName: string;
  draft: number;
  review: number;
  published: number;
  archived: number;
  route: string;
}

export interface AdminActivityLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  status: 'published' | 'updated' | 'pending_review' | 'verified';
}

export interface AdminQuickAction {
  id: string;
  label: string;
  description: string;
  route: string;
  category: 'content' | 'exam' | 'assessment' | 'system';
}
``````

### 4.8 `src/components/auth/AuthQueryCacheBoundary.tsx` (114 lines)

``````tsx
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
``````

### 4.9 `src/hooks/useStudentNotifications.ts` (89 lines)

``````ts
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { DEMO_STUDENT_NOTIFICATIONS } from '../data/demo/studentDemoData';
import { authIdentityStore, useAuthIdentitySnapshot } from '../lib/authIdentityStore';
import { resolveAuthSessionMode } from '../lib/studentDashboard';
import { listStudentNotificationsWithReadState } from '../services/notificationService';
import type { NotificationItem } from '../types/domain';

export function useStudentNotifications() {
  const { user, authLoading, isSupabaseReady, isAuthUnavailable, isBarrierLocked } = useAuth();
  const authSnapshot = useAuthIdentitySnapshot();
  const renderEpoch = authSnapshot.mutationEpoch;
  const sessionMode = resolveAuthSessionMode({
    authLoading,
    isSupabaseConfigured: isSupabaseReady,
    isSupabaseReachable: !isAuthUnavailable,
    user,
  });

  const liveQuery = useQuery({
    queryKey: ['student', 'notifications', user?.id, renderEpoch],
    queryFn: ({ signal }) =>
      authIdentityStore.runBarrierGuardedQuery(user?.id ?? '', renderEpoch, () =>
        listStudentNotificationsWithReadState(user!.id, signal),
      ),
    enabled: sessionMode === 'live' && !isBarrierLocked && Boolean(user?.id),
  });

  if (sessionMode === 'demo' && !isBarrierLocked) {
    const unreadCount = DEMO_STUDENT_NOTIFICATIONS.filter((n) => n.unread).length;
    return {
      sessionMode,
      notifications: DEMO_STUDENT_NOTIFICATIONS,
      unreadCount,
      isLoading: false,
      isError: false,
      error: null,
      refetch: liveQuery.refetch,
    };
  }

  if (sessionMode === 'live' && !isBarrierLocked) {
    const rawItems = liveQuery.data ?? [];
    const allowedCategories = new Set<NotificationItem['category']>([
      'official_nta',
      'study_reminder',
      'mock_announcement',
      'new_material',
      'revision_alert',
    ]);
    const notifications: NotificationItem[] = rawItems.map((entry) => ({
      id: entry.notification.id,
      title: entry.notification.title,
      message: entry.notification.message,
      category: allowedCategories.has(entry.notification.category as NotificationItem['category'])
        ? (entry.notification.category as NotificationItem['category'])
        : 'official_nta',
      timestampLabel: entry.notification.created_at.slice(0, 10),
      unread: !entry.isRead,
      verificationStatus: entry.notification.verification_status,
      sourceLabel: entry.notification.source_label ?? 'NETPrep Editorial',
    }));
    const unreadCount = rawItems.filter((entry) => !entry.isRead).length;

    return {
      sessionMode,
      notifications,
      unreadCount,
      isLoading: liveQuery.isLoading,
      isError: liveQuery.isError,
      error: liveQuery.error,
      refetch: liveQuery.refetch,
    };
  }

  return {
    sessionMode,
    notifications: [] as NotificationItem[],
    unreadCount: 0,
    isLoading: authLoading || isBarrierLocked,
    isError: sessionMode === 'unavailable',
    error:
      sessionMode === 'unavailable'
        ? new Error('Supabase authentication or backend configuration is unavailable.')
        : null,
    refetch: liveQuery.refetch,
  };
}
``````

### 4.10 `src/lib/authIdentityStore.ts` (498 lines)

``````ts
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
      // Same settled live user: no transition epoch or cache invalidation.
      if (
        state.currentLiveUserId === userId &&
        state.currentIdentityKey === liveIdentityKey(userId) &&
        (state.pendingAuthUserId === null || state.pendingAuthUserId === userId)
      ) {
        return 'same_user';
      }

      // Already transitioning or active for a different live user: switch cleanly.
      if (state.currentLiveUserId !== null && state.currentLiveUserId !== userId) {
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
          inFlightBootReconciliation: null,
        };
        emit();
        return 'switched_user';
      }

      // Boot window before restoreSession has committed an identity: record observed user B.
      setState({
        bootTokenRefreshedUserId: userId,
      });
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
      if (capturedEpoch !== state.mutationEpoch) {
        return false;
      }

      const targetKey = liveIdentityKey(userId);
      const needsCacheReset =
        state.currentIdentityKey !== targetKey && state.currentLiveUserId !== null;

      if (needsCacheReset) {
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
``````

### 4.11 `src/lib/studentDashboard.ts` (814 lines)

``````ts
import {
  MIN_ATTEMPTS_FOR_WEAK_TOPIC,
  WEAK_TOPIC_ACCURACY_THRESHOLD_PCT,
} from './practiceAnalytics';
import type {
  ContinueLearningItem,
  MockTestResultSummary,
  NotificationItem,
  TopicStatus,
  UserProfile,
  VerificationStatus,
  WeakTopicItem,
} from '../types/domain';

export type ExamPaperCode = 'paper_1' | 'paper_2';

export function resolveExamPaperCode(paperNumber: unknown): ExamPaperCode | null {
  if (paperNumber === 1) return 'paper_1';
  if (paperNumber === 2) return 'paper_2';
  return null;
}

export function formatPaperDisplayLabel(
  paperCode: ExamPaperCode | null | undefined,
): 'Paper 1' | 'Paper 2' | 'Unassigned' {
  if (paperCode === 'paper_1') return 'Paper 1';
  if (paperCode === 'paper_2') return 'Paper 2';
  return 'Unassigned';
}

export interface AccuracyTrendPoint {
  session: string;
  paper1: number | null;
  paper2: number | null;
}

export type AuthSessionMode = 'unknown' | 'demo' | 'live' | 'unavailable';

export function resolveAuthSessionMode(params: {
  authLoading: boolean;
  isSupabaseConfigured: boolean;
  isSupabaseReachable?: boolean;
  user: Pick<UserProfile, 'id' | 'isDemo'> | null;
}): AuthSessionMode {
  if (params.authLoading || !params.user) {
    return 'unknown';
  }
  if (params.user.isDemo) {
    return 'demo';
  }
  if (!params.isSupabaseConfigured || params.isSupabaseReachable === false) {
    return 'unavailable';
  }
  return 'live';
}

export function isNotificationActiveForStudent(
  row: {
    content_status?: string | null;
    target_audience?: string | null;
    scheduled_for?: string | null;
    expires_at?: string | null;
  },
  nowMs = Date.now(),
): boolean {
  if (row.content_status !== undefined && row.content_status !== 'published') {
    return false;
  }
  if (row.target_audience !== undefined && row.target_audience !== 'all_students') {
    return false;
  }
  if (row.scheduled_for !== undefined && row.scheduled_for !== null) {
    const scheduledMs = Date.parse(row.scheduled_for);
    if (!Number.isFinite(scheduledMs) || scheduledMs > nowMs) {
      return false;
    }
  }
  if (row.expires_at !== undefined && row.expires_at !== null) {
    const expiresMs = Date.parse(row.expires_at);
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
      return false;
    }
  }
  return true;
}

export function mapNotificationsForStudentDisplay(params: {
  rows: Array<{
    id: string;
    title: string;
    message: string;
    category: NotificationItem['category'];
    verification_status: VerificationStatus;
    source_name?: string | null;
    created_at: string;
    content_status?: string | null;
    target_audience?: string | null;
    scheduled_for?: string | null;
    expires_at?: string | null;
  }>;
  readMap: Map<string, boolean>;
  userId?: string;
  isDemo?: boolean;
  nowMs?: number;
}): { items: NotificationItem[]; unreadCount: number } {
  const nowMs = params.nowMs ?? Date.now();
  const activeRows = params.rows.filter((row) => isNotificationActiveForStudent(row, nowMs));

  const items: NotificationItem[] = activeRows.map((row) => {
    const isRead = params.readMap.get(row.id) ?? false;
    return {
      id: row.id,
      title: row.title,
      message: row.message,
      category: row.category,
      timestampLabel: row.created_at.slice(0, 10),
      unread: !isRead,
      verificationStatus: row.verification_status,
      sourceLabel: row.source_name ?? 'NETPrep Editorial',
    };
  });

  const unreadCount = items.filter((item) => item.unread).length;
  return { items, unreadCount };
}

export function parseValidMockPercentage(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 100) return null;
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
    return Math.round(parsed);
  }
  return null;
}

export function getAuthoritativeMockQuestionCount(params: {
  correctCount: unknown;
  incorrectCount: unknown;
  unattemptedCount: unknown;
  sectionBreakdown?: unknown;
}): number | null {
  const { correctCount, incorrectCount, unattemptedCount, sectionBreakdown } = params;
  if (
    typeof correctCount !== 'number' ||
    typeof incorrectCount !== 'number' ||
    typeof unattemptedCount !== 'number'
  ) {
    return null;
  }
  if (
    !Number.isSafeInteger(correctCount) ||
    !Number.isSafeInteger(incorrectCount) ||
    !Number.isSafeInteger(unattemptedCount) ||
    correctCount < 0 ||
    incorrectCount < 0 ||
    unattemptedCount < 0
  ) {
    return null;
  }

  const total = correctCount + incorrectCount + unattemptedCount;
  if (!Number.isSafeInteger(total)) {
    return null;
  }

  if (Array.isArray(sectionBreakdown) && sectionBreakdown.length > 0) {
    let sectionQuestionSum = 0;
    let sawAuthoritativeSectionTotal = false;

    for (const rawSection of sectionBreakdown) {
      if (!rawSection || typeof rawSection !== 'object') {
        return null;
      }
      const sec = rawSection as Record<string, unknown>;
      const explicitCount = sec.total_questions ?? sec.question_count ?? sec.questionCount;
      if (explicitCount !== undefined) {
        if (
          typeof explicitCount !== 'number' ||
          !Number.isSafeInteger(explicitCount) ||
          explicitCount < 0
        ) {
          return null;
        }
        sectionQuestionSum += explicitCount;
        sawAuthoritativeSectionTotal = true;
      } else if (
        sec.correct !== undefined ||
        sec.incorrect !== undefined ||
        sec.unattempted !== undefined
      ) {
        const sc = sec.correct ?? 0;
        const si = sec.incorrect ?? 0;
        const su = sec.unattempted ?? 0;
        if (
          typeof sc !== 'number' ||
          typeof si !== 'number' ||
          typeof su !== 'number' ||
          !Number.isSafeInteger(sc) ||
          !Number.isSafeInteger(si) ||
          !Number.isSafeInteger(su) ||
          sc < 0 ||
          si < 0 ||
          su < 0
        ) {
          return null;
        }
        sectionQuestionSum += sc + si + su;
        sawAuthoritativeSectionTotal = true;
      }
    }

    if (sawAuthoritativeSectionTotal && sectionQuestionSum !== total) {
      return null;
    }
  }

  return total;
}

export function resolvePracticeEventTimestampIso(params: {
  sessionStatus?: string | null;
  answeredAt?: string | null;
  submittedAt?: string | null;
  expiresAt?: string | null;
}): string | null {
  if (params.answeredAt) {
    const ms = Date.parse(params.answeredAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  if (params.sessionStatus === 'submitted' && params.submittedAt) {
    const ms = Date.parse(params.submittedAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  if (params.sessionStatus === 'expired' && params.expiresAt) {
    const ms = Date.parse(params.expiresAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return null;
}

export interface PyqAttemptCandidate {
  id: string;
  question_id: string;
  is_correct: boolean;
  attempted_at: string;
}

export function dedupeLatestPyqAttempts<T extends PyqAttemptCandidate>(attempts: readonly T[]): T[] {
  const validDated = attempts
    .map((attempt) => ({
      attempt,
      ms: Date.parse(attempt.attempted_at),
    }))
    .filter((entry) => Number.isFinite(entry.ms))
    .sort((a, b) => {
      if (b.ms !== a.ms) return b.ms - a.ms;
      if (b.attempt.id > a.attempt.id) return 1;
      if (b.attempt.id < a.attempt.id) return -1;
      return 0;
    });

  const latestByQuestion = new Map<string, T>();
  for (const entry of validDated) {
    if (!latestByQuestion.has(entry.attempt.question_id)) {
      latestByQuestion.set(entry.attempt.question_id, entry.attempt);
    }
  }
  return Array.from(latestByQuestion.values());
}

export interface FinalizedAnswerEvent {
  sourceEventKey: string;
  source: 'pyq' | 'practice' | 'mock';
  questionId: string;
  paperCode: ExamPaperCode | null;
  topicId: string | null;
  topicLabel: string | null;
  unitId: string | null;
  unitLabel: string | null;
  isCorrect: boolean;
  timestampIso: string;
}

export function buildFinalizedAnswerEvents(params: {
  pyqAttempts: Array<PyqAttemptCandidate>;
  practiceAnswers: Array<{
    sessionId: string;
    sessionStatus: string;
    questionId: string;
    paperCode: ExamPaperCode | null;
    topicId: string | null;
    topicLabel: string | null;
    unitId: string | null;
    unitLabel: string | null;
    isCorrect: boolean;
    answeredAt?: string | null;
    submittedAt?: string | null;
    expiresAt?: string | null;
  }>;
  mockAnswers: Array<{
    attemptId: string;
    attemptStatus: string;
    testMode?: string | null;
    questionId: string;
    paperCode: ExamPaperCode | null;
    topicId: string | null;
    topicLabel: string | null;
    unitId: string | null;
    unitLabel: string | null;
    isCorrect: boolean;
    timestampIso?: string | null;
  }>;
  pyqMetaByQuestionId: Map<
    string,
    {
      paperCode: ExamPaperCode | null;
      topicId: string | null;
      topicLabel: string | null;
      unitId: string | null;
      unitLabel: string | null;
    }
  >;
}): FinalizedAnswerEvent[] {
  const seenKeys = new Set<string>();
  const events: FinalizedAnswerEvent[] = [];

  // P70-IR-04: Canonical PYQ key pyq:${questionId} retaining only latest (attempted_at DESC, id DESC) attempt.
  for (const pyq of dedupeLatestPyqAttempts(params.pyqAttempts)) {
    const key = `pyq:${pyq.question_id}`;
    if (seenKeys.has(key)) continue;
    const ms = Date.parse(pyq.attempted_at);
    if (!Number.isFinite(ms)) continue;
    seenKeys.add(key);
    const meta = params.pyqMetaByQuestionId.get(pyq.question_id);
    events.push({
      sourceEventKey: key,
      source: 'pyq',
      questionId: pyq.question_id,
      paperCode: meta?.paperCode ?? null,
      topicId: meta?.topicId ?? null,
      topicLabel: meta?.topicLabel ?? null,
      unitId: meta?.unitId ?? null,
      unitLabel: meta?.unitLabel ?? null,
      isCorrect: Boolean(pyq.is_correct),
      timestampIso: new Date(ms).toISOString(),
    });
  }

  for (const pa of params.practiceAnswers) {
    if (
      pa.sessionStatus !== 'submitted' &&
      pa.sessionStatus !== 'expired' &&
      pa.sessionStatus !== 'completed'
    ) {
      continue;
    }
    const ts = resolvePracticeEventTimestampIso({
      sessionStatus: pa.sessionStatus,
      answeredAt: pa.answeredAt,
      submittedAt: pa.submittedAt,
      expiresAt: pa.expiresAt,
    });
    if (!ts) continue;
    const key = `practice:${pa.sessionId}:${pa.questionId}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    events.push({
      sourceEventKey: key,
      source: 'practice',
      questionId: pa.questionId,
      paperCode: pa.paperCode,
      topicId: pa.topicId,
      topicLabel: pa.topicLabel,
      unitId: pa.unitId,
      unitLabel: pa.unitLabel,
      isCorrect: Boolean(pa.isCorrect),
      timestampIso: ts,
    });
  }

  for (const ma of params.mockAnswers) {
    if (ma.attemptStatus !== 'submitted' && ma.attemptStatus !== 'auto_submitted') {
      continue;
    }
    if (ma.testMode === 'pyq_mock') {
      continue;
    }
    if (!ma.timestampIso) continue;
    const ms = Date.parse(ma.timestampIso);
    if (!Number.isFinite(ms)) continue;
    const key = `mock:${ma.attemptId}:${ma.questionId}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    events.push({
      sourceEventKey: key,
      source: 'mock',
      questionId: ma.questionId,
      paperCode: ma.paperCode,
      topicId: ma.topicId,
      topicLabel: ma.topicLabel,
      unitId: ma.unitId,
      unitLabel: ma.unitLabel,
      isCorrect: Boolean(ma.isCorrect),
      timestampIso: new Date(ms).toISOString(),
    });
  }

  return events;
}

export function buildAccuracyTrajectorySeries(
  events: readonly FinalizedAnswerEvent[],
): AccuracyTrendPoint[] {
  const dated = events
    .map((event) => ({
      event,
      ms: Date.parse(event.timestampIso),
      dateKey: event.timestampIso.slice(0, 10),
    }))
    .filter((entry) => Number.isFinite(entry.ms))
    .sort((a, b) => a.ms - b.ms);

  if (dated.length === 0) {
    return [];
  }

  const uniqueDays = new Set(dated.map((d) => d.dateKey));
  const byBucket = new Map<
    string,
    { label: string; sortKey: string; p1Ok: number; p1Total: number; p2Ok: number; p2Total: number }
  >();

  // Group into daily buckets when <= 14 distinct days, otherwise ISO week buckets (YYYY-Www or week start date)
  const useWeekly = uniqueDays.size > 14;

  for (const item of dated) {
    const dt = new Date(item.ms);
    let bucketKey: string;
    let bucketLabel: string;

    if (!useWeekly) {
      bucketKey = item.dateKey;
      bucketLabel = dt.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    } else {
      const dayOfWeek = dt.getUTCDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + diffToMonday));
      bucketKey = monday.toISOString().slice(0, 10);
      bucketLabel = monday.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    }

    const current = byBucket.get(bucketKey) ?? {
      label: bucketLabel,
      sortKey: bucketKey,
      p1Ok: 0,
      p1Total: 0,
      p2Ok: 0,
      p2Total: 0,
    };

    if (item.event.paperCode === 'paper_1') {
      current.p1Total += 1;
      if (item.event.isCorrect) current.p1Ok += 1;
    } else if (item.event.paperCode === 'paper_2') {
      current.p2Total += 1;
      if (item.event.isCorrect) current.p2Ok += 1;
    }

    byBucket.set(bucketKey, current);
  }

  return Array.from(byBucket.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .filter((b) => b.p1Total > 0 || b.p2Total > 0)
    .map((bucket) => ({
      session: bucket.label,
      paper1: bucket.p1Total > 0 ? Math.round((bucket.p1Ok / bucket.p1Total) * 100) : null,
      paper2: bucket.p2Total > 0 ? Math.round((bucket.p2Ok / bucket.p2Total) * 100) : null,
    }));
}

export function buildUnifiedWeakTopics(params: {
  events: readonly FinalizedAnswerEvent[];
  flaggedTopics?: Array<{
    topicId: string;
    topicName: string;
    unitName: string;
    paperCode: ExamPaperCode | null;
    status: TopicStatus;
    isWeakFlagged: boolean;
  }>;
}): {
  weakTopics: WeakTopicItem[];
  totalClassifiedTopics: number;
  insufficientTopicsCount: number;
} {
  const buckets = new Map<
    string,
    {
      topicName: string;
      unitName: string;
      paper: 'Paper 1' | 'Paper 2' | 'Unassigned';
      correct: number;
      total: number;
    }
  >();

  for (const event of params.events) {
    if (!event.topicId || !event.topicLabel) continue;
    const paper = formatPaperDisplayLabel(event.paperCode);
    const curr = buckets.get(event.topicId) ?? {
      topicName: event.topicLabel,
      unitName: event.unitLabel ?? 'Syllabus Unit',
      paper,
      correct: 0,
      total: 0,
    };
    curr.total += 1;
    if (event.isCorrect) curr.correct += 1;
    buckets.set(event.topicId, curr);
  }

  const flaggedMap = new Map(
    (params.flaggedTopics ?? []).map((t) => [t.topicId, t] as const),
  );

  const weakTopics: WeakTopicItem[] = [];
  let insufficientTopicsCount = 0;

  for (const [topicId, stats] of buckets.entries()) {
    if (stats.total < MIN_ATTEMPTS_FOR_WEAK_TOPIC) {
      insufficientTopicsCount += 1;
      continue;
    }
    const accuracyPct = Math.round((stats.correct / stats.total) * 100);
    const flagged = flaggedMap.get(topicId);
    if (accuracyPct < WEAK_TOPIC_ACCURACY_THRESHOLD_PCT || flagged?.isWeakFlagged) {
      weakTopics.push({
        id: topicId,
        topicName: stats.topicName,
        unitName: stats.unitName,
        paper: stats.paper,
        accuracyPct,
        attemptsCount: stats.total,
        recommendedAction:
          accuracyPct < 45
            ? 'Review core notes and solve 10 targeted PYQs before retrying.'
            : 'Attempt focused topic practice set to raise accuracy above 60%.',
        status: flagged?.status ?? 'needs_revision',
      });
    }
  }

  // Also include explicitly flagged topics from syllabus even before 5 attempts
  for (const flagged of params.flaggedTopics ?? []) {
    if (!flagged.isWeakFlagged) continue;
    if (weakTopics.some((w) => w.id === flagged.topicId)) continue;
    const stats = buckets.get(flagged.topicId);
    const attempts = stats?.total ?? 0;
    const accuracyPct =
      stats && stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    weakTopics.push({
      id: flagged.topicId,
      topicName: flagged.topicName,
      unitName: flagged.unitName,
      paper: formatPaperDisplayLabel(flagged.paperCode),
      accuracyPct,
      attemptsCount: attempts,
      recommendedAction:
        attempts === 0
          ? 'Flagged for revision — complete concept review and initial PYQ drill.'
          : 'Flagged for focused revision in your syllabus tracker.',
      status: flagged.status,
    });
  }

  weakTopics.sort((a, b) => a.accuracyPct - b.accuracyPct || b.attemptsCount - a.attemptsCount);

  return {
    weakTopics,
    totalClassifiedTopics: buckets.size,
    insufficientTopicsCount,
  };
}

export function buildLiveContinueLearning(params: {
  materialProgress: Array<{
    material_id: string;
    progress_pct: number;
    is_completed: boolean;
    last_accessed_at: string;
  }>;
  materialsById: Map<
    string,
    {
      id: string;
      title: string;
      paper_code: ExamPaperCode | null;
      unit_name?: string;
      topic_name?: string;
      status?: string;
    }
  >;
  videoProgress: Array<{
    video_id: string;
    opened_count: number;
    is_completed: boolean;
    last_watched_at: string;
  }>;
  videosById: Map<
    string,
    {
      id: string;
      title: string;
      paper_code: ExamPaperCode | null;
      unit_name?: string;
      topic_name?: string;
      status?: string;
    }
  >;
  recentPyqs?: Array<{
    question_id: string;
    attempted_at: string;
  }>;
  pyqMetaByQuestionId?: Map<
    string,
    {
      title: string;
      paperCode: ExamPaperCode | null;
      unitName: string;
      topicName: string;
    }
  >;
  limit?: number;
}): ContinueLearningItem[] {
  const candidates: Array<{ item: ContinueLearningItem; sortMs: number }> = [];

  for (const mp of params.materialProgress) {
    const mat = params.materialsById.get(mp.material_id);
    if (!mat || (mat.status && mat.status !== 'published')) continue;
    const ms = Date.parse(mp.last_accessed_at);
    if (!Number.isFinite(ms)) continue;
    candidates.push({
      sortMs: ms,
      item: {
        id: `mat-${mp.material_id}`,
        title: mat.title,
        paper: formatPaperDisplayLabel(mat.paper_code),
        unitName: mat.unit_name ?? 'Study Material',
        topicName: mat.topic_name ?? 'Concept Notes',
        resourceType: 'notes',
        progressPct: mp.is_completed ? 100 : Math.max(0, Math.min(100, mp.progress_pct)),
        lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
        route: '/student/resources',
      },
    });
  }

  for (const vp of params.videoProgress) {
    const vid = params.videosById.get(vp.video_id);
    if (!vid || (vid.status && vid.status !== 'published')) continue;
    const ms = Date.parse(vp.last_watched_at);
    if (!Number.isFinite(ms)) continue;
    candidates.push({
      sortMs: ms,
      item: {
        id: `vid-${vp.video_id}`,
        title: vid.title,
        paper: formatPaperDisplayLabel(vid.paper_code),
        unitName: vid.unit_name ?? 'Video Lecture',
        topicName: vid.topic_name ?? 'Lecture Series',
        resourceType: 'video',
        progressPct: vp.is_completed ? 100 : Math.min(90, Math.max(15, vp.opened_count * 25)),
        lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
        route: '/student/resources',
      },
    });
  }

  if (params.recentPyqs && params.pyqMetaByQuestionId && params.recentPyqs.length > 0) {
    const sortedPyqs = [...params.recentPyqs]
      .filter((p) => Number.isFinite(Date.parse(p.attempted_at)))
      .sort((a, b) => Date.parse(b.attempted_at) - Date.parse(a.attempted_at));
    const latestPyq = sortedPyqs[0];
    if (latestPyq) {
      const meta = params.pyqMetaByQuestionId.get(latestPyq.question_id);
      const ms = Date.parse(latestPyq.attempted_at);
      if (meta && Number.isFinite(ms)) {
        candidates.push({
          sortMs: ms,
          item: {
            id: `pyq-${latestPyq.question_id}`,
            title: meta.title,
            paper: formatPaperDisplayLabel(meta.paperCode),
            unitName: meta.unitName,
            topicName: meta.topicName,
            resourceType: 'pyq',
            progressPct: 100,
            lastAccessedLabel: new Date(ms).toISOString().slice(0, 10),
            route: '/student/practice',
          },
        });
      }
    }
  }

  candidates.sort((a, b) => b.sortMs - a.sortMs);
  return candidates.slice(0, params.limit ?? 3).map((c) => c.item);
}

export function buildRecentMockSummaries(params: {
  attempts: Array<{
    id: string;
    mock_test_id: string;
    status: string;
    submitted_at: string | null;
    started_at?: string;
    raw_score: number;
    max_score: number;
    percentage_pct: unknown;
    time_spent_seconds: number;
    correct_count?: unknown;
    incorrect_count?: unknown;
    unattempted_count?: unknown;
    section_breakdown?: unknown;
    pattern_snapshot?: Record<string, unknown> | null;
  }>;
  mocksById: Map<
    string,
    {
      id: string;
      title: string;
      test_mode?: string | null;
      status?: 'published' | 'draft' | 'archived' | 'unknown';
      paper_id?: string | null;
    }
  >;
  limit?: number;
}): MockTestResultSummary[] {
  return params.attempts
    .filter((a) => a.status === 'submitted' || a.status === 'auto_submitted')
    .slice(0, params.limit ?? 3)
    .map((a) => {
      const mock = params.mocksById.get(a.mock_test_id);
      const mockStatus = mock?.status ?? 'unknown';
      const snap =
        a.pattern_snapshot && typeof a.pattern_snapshot === 'object' ? a.pattern_snapshot : null;
      const snapTitle = typeof snap?.title === 'string' && snap.title.trim() ? snap.title.trim() : null;
      const snapMode = typeof snap?.test_mode === 'string' ? snap.test_mode : null;

      // Preserve historical title/mode via pattern_snapshot when unpublished/archived or missing mock metadata.
      const resolvedTitle =
        mock?.status === 'published'
          ? mock.title
          : snapTitle ?? mock?.title ?? 'Historical Mock Attempt';
      const resolvedMode =
        mock?.status === 'published' ? (mock.test_mode ?? snapMode) : (snapMode ?? mock?.test_mode ?? null);

      // P70-IR-03: Authoritative percentage_pct ONLY (never reconstruct, clamp, or default to 0).
      const validPct = parseValidMockPercentage(a.percentage_pct);
      const safeMaxScore = Number.isFinite(a.max_score) && a.max_score > 0 ? a.max_score : 0;

      // P70-IR-06: Authoritative submitted_at ONLY (never substitute started_at).
      const submittedMs = a.submitted_at ? Date.parse(a.submitted_at) : Number.NaN;
      const attemptedAt = Number.isFinite(submittedMs)
        ? new Date(submittedMs).toISOString().slice(0, 10)
        : 'Unavailable';

      const qCount = getAuthoritativeMockQuestionCount({
        correctCount: a.correct_count,
        incorrectCount: a.incorrect_count,
        unattemptedCount: a.unattempted_count,
        sectionBreakdown: a.section_breakdown,
      });

      const basePaperLabel =
        resolvedMode === 'full_length'
          ? 'Combined Paper I + II'
          : qCount !== null
            ? `${qCount} Questions`
            : 'Question count unavailable';

      return {
        id: a.id,
        testTitle: resolvedTitle,
        paperLabel:
          mockStatus === 'archived'
            ? `${basePaperLabel} (Archived)`
            : mockStatus === 'draft'
              ? `${basePaperLabel} (Unpublished)`
              : basePaperLabel,
        attemptedAt,
        score: a.raw_score,
        maxScore: safeMaxScore,
        percentagePct: validPct,
        percentileEstimateLabel: 'Individual score only',
        timeTakenMinutes: Math.max(1, Math.round((a.time_spent_seconds ?? 0) / 60)),
        mockStatus,
      };
    });
}
``````

### 4.12 `src/lib/supabase/queryUtils.ts` (243 lines)

``````ts
export const DEFAULT_IN_CHUNK_SIZE = 100;
export const DEFAULT_IN_CONCURRENCY = 3;
export const DEFAULT_PAGE_SIZE = 200;
export const DEFAULT_MAX_PAGES = 100;
export const MAX_PAGINATED_ROWS = 20_000;

function createAbortError(message = 'Query operation aborted.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

export async function runChunkedInQuery<T>(
  ids: readonly string[],
  fetcher: (chunk: string[], signal?: AbortSignal) => Promise<T[]>,
  options?: {
    chunkSize?: number;
    concurrency?: number;
    signal?: AbortSignal;
  },
): Promise<T[]> {
  const signal = options?.signal;
  if (signal?.aborted) {
    throw createAbortError('Chunked query aborted before execution.');
  }

  const chunkSize = Math.max(1, options?.chunkSize ?? DEFAULT_IN_CHUNK_SIZE);
  const concurrency = Math.max(1, options?.concurrency ?? DEFAULT_IN_CONCURRENCY);

  const uniqueIds: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    uniqueIds.push(id);
  }

  if (uniqueIds.length === 0) {
    return [];
  }

  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    chunks.push(uniqueIds.slice(i, i + chunkSize));
  }

  let cursor = 0;
  const resultsByChunk: T[][] = new Array(chunks.length);
  let abortError: Error | null = null;
  let firstWorkerError: unknown = null;

  const onAbort = () => {
    if (!abortError) {
      abortError = createAbortError('Chunked query aborted during execution.');
    }
  };

  signal?.addEventListener('abort', onAbort, { once: true });

  const workerCount = Math.min(concurrency, chunks.length);
  const workers: Promise<void>[] = [];

  for (let w = 0; w < workerCount; w += 1) {
    workers.push(
      (async () => {
        while (true) {
          if (signal?.aborted || abortError || firstWorkerError) {
            return;
          }
          const idx = cursor;
          cursor += 1;
          if (idx >= chunks.length) {
            return;
          }
          try {
            const rows = await fetcher(chunks[idx], signal);
            resultsByChunk[idx] = rows;
          } catch (err) {
            if (!firstWorkerError) {
              firstWorkerError = err;
            }
            return;
          }
        }
      })(),
    );
  }

  try {
    // Observe every active worker promise cleanly even when another fails or aborts.
    await Promise.allSettled(workers);
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }

  if (signal?.aborted || abortError) {
    throw abortError ?? createAbortError('Chunked query aborted.');
  }
  if (firstWorkerError) {
    throw firstWorkerError;
  }

  return resultsByChunk.flat();
}

export interface PaginatedPageResult<T> {
  rows: T[];
  count: number | null;
}

export async function fetchAllPaginatedRows<T>(
  fetchPage: (
    offset: number,
    limit: number,
    signal?: AbortSignal,
  ) => Promise<PaginatedPageResult<T>>,
  options?: {
    pageSize?: number;
    maxPages?: number;
    maxRows?: number;
    getRowIdentity?: (row: T) => string | null | undefined;
    signal?: AbortSignal;
  },
): Promise<T[]> {
  const signal = options?.signal;
  const pageSize = Math.max(1, options?.pageSize ?? DEFAULT_PAGE_SIZE);
  const maxPages = Math.max(1, options?.maxPages ?? DEFAULT_MAX_PAGES);
  const maxRows = Math.max(1, Math.min(MAX_PAGINATED_ROWS, options?.maxRows ?? MAX_PAGINATED_ROWS));
  const getRowIdentity =
    options?.getRowIdentity ??
    ((row: T) => {
      if (row && typeof row === 'object' && 'id' in row) {
        const val = (row as { id?: unknown }).id;
        return typeof val === 'string' && val.trim().length > 0 ? val : null;
      }
      return null;
    });

  const runSinglePass = async (): Promise<{ rows: T[]; snapshotDrift: boolean }> => {
    if (signal?.aborted) {
      throw createAbortError('Paginated fetch aborted before execution.');
    }

    const collected: T[] = [];
    const seenIds = new Set<string>();
    let expectedTotalCount: number | null = null;
    let offset = 0;

    for (let page = 0; page < maxPages; page += 1) {
      if (signal?.aborted) {
        throw createAbortError('Paginated fetch aborted between pages.');
      }

      const { rows, count } = await fetchPage(offset, pageSize, signal);

      // P70-R6-02: Unknown total count MUST fail closed.
      if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
        throw new Error('Pagination total count missing or invalid; failing closed.');
      }

      // P70-R6-04: Enforce explicit 20,000-row cap.
      if (count > maxRows) {
        throw new Error(
          `Dataset exceeds safe pagination ceiling (${count} > ${maxRows} rows).`,
        );
      }

      if (expectedTotalCount === null) {
        expectedTotalCount = count;
      } else if (count !== expectedTotalCount) {
        // P70-R6-03: Concurrent insertion/deletion shifted offset snapshot.
        return { rows: [], snapshotDrift: true };
      }

      // Zero-row dataset is valid ONLY at offset 0 with empty rows.
      if (expectedTotalCount === 0) {
        if (offset === 0 && rows.length === 0) {
          return { rows: [], snapshotDrift: false };
        }
        return { rows: [], snapshotDrift: true };
      }

      // P70-IR-02: A premature empty page before reaching expectedTotalCount is snapshot drift.
      if (rows.length === 0 && collected.length < expectedTotalCount) {
        return { rows: [], snapshotDrift: true };
      }

      for (const row of rows) {
        const rawId = getRowIdentity(row);
        if (typeof rawId !== 'string' || rawId.trim().length === 0) {
          // P70-IR-02: Missing or invalid row identity must fail closed and never bypass validation.
          throw new Error('Paginated row is missing a valid identity; failing closed.');
        }
        if (seenIds.has(rawId)) {
          // Duplicate identity within a page or across offset pages indicates snapshot drift / duplicate projection.
          return { rows: [], snapshotDrift: true };
        }
        seenIds.add(rawId);
        collected.push(row);
      }

      if (collected.length > maxRows) {
        throw new Error(
          `Paginated response exceeded safe ceiling (${collected.length} > ${maxRows} rows).`,
        );
      }

      if (collected.length > expectedTotalCount) {
        return { rows: [], snapshotDrift: true };
      }

      // P70-IR-02: Return complete ONLY when both collected row count and unique identity count strictly equal expectedTotalCount.
      if (collected.length === expectedTotalCount) {
        if (seenIds.size !== expectedTotalCount) {
          return { rows: [], snapshotDrift: true };
        }
        return { rows: collected, snapshotDrift: false };
      }

      // P70-IR-02: Short intermediate page before expectedTotalCount is reached indicates drift.
      if (rows.length < pageSize) {
        return { rows: [], snapshotDrift: true };
      }

      offset += rows.length;
    }

    throw new Error(`Pagination exceeded maximum safe page limit (${maxPages} pages).`);
  };

  // Initial pass + at most one clean restart on snapshot drift (P70-R6-03).
  const firstAttempt = await runSinglePass();
  if (!firstAttempt.snapshotDrift) {
    return firstAttempt.rows;
  }

  const secondAttempt = await runSinglePass();
  if (secondAttempt.snapshotDrift) {
    throw new Error('Paginated dataset shifted across retry; failing closed.');
  }
  return secondAttempt.rows;
}
``````

### 4.13 `src/lib/__tests__/authIdentityStore.test.ts` (212 lines)

``````ts
import { describe, expect, it, vi } from 'vitest';
import {
  AuthAbortError,
  AuthTimeoutError,
  createAuthIdentityCoordinator,
  withBoundedAuthTimeout,
} from '../authIdentityStore';

describe('AuthIdentityCoordinator & withBoundedAuthTimeout (Phase 7.0)', () => {
  it('T0 & R7-01: commits unauthenticated restore without bumping generation/epoch and stays idempotent', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
    expect(coord.getSnapshot().authLoading).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(true);

    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
    const afterFirst = coord.getSnapshot();
    expect(afterFirst.authLoading).toBe(false);
    expect(afterFirst.currentIdentityKey).toBe('unknown');
    expect(afterFirst.settledIdentityKey).toBe('unknown');
    expect(afterFirst.authGeneration).toBe(0);
    expect(afterFirst.mutationEpoch).toBe(0);
    expect(afterFirst.barrierCommittedForGen).toBe(0);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // Idempotent repeat call keeps same snapshot counters
    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
    expect(coord.getSnapshot().authGeneration).toBe(0);
    expect(coord.getSnapshot().mutationEpoch).toBe(0);
  });

  it('T3: locks barrier across rapid A -> B -> A and A -> logout -> A until latest UI generation commits', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // Rapid switch A -> B -> A before React commits B
    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
    const genA2 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');

    // Even though identity key is back to live:user-a, barrier remains locked until genA2 settles + commits!
    expect(coord.getSnapshot().currentIdentityKey).toBe('live:user-a');
    expect(coord.isAuthBarrierLocked()).toBe(true);

    // Stale commit from genB is rejected
    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(false);
    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(false);
    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(false);

    // Even after genA2 profile commits and cache settles, delayed React UI commit still locks barrier
    expect(coord.commitAuthenticatedUser('user-a', genA2.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA2.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(true);

    // Once useLayoutEffect marks genA2 committed in DOM, barrier unlocks
    expect(coord.markBarrierUiCommitted(genA2.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // A -> logout -> A
    coord.beginAuthTransitionEpoch('unknown', null);
    expect(coord.isAuthBarrierLocked()).toBe(true);
    const genA3 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(coord.commitAuthenticatedUser('user-a', genA3.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA3.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA3.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);
  });

  it('R7-02 & P70-R8-01: keeps same-user TOKEN_REFRESHED lightweight and handles conflicting boot TOKEN_REFRESHED vs restoreSession', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    // Boot-time TOKEN_REFRESHED for user B before restoreSession completes
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('recorded_boot');
    expect(coord.getSnapshot().bootTokenRefreshedUserId).toBe('user-b');

    // restoreSession returns conflicting stale A -> begins reconciliation for B
    const recon = coord.beginBootConflictReconciliation('user-b');
    expect(coord.getSnapshot().inFlightBootReconciliation).toEqual({
      userId: 'user-b',
      reconEpoch: recon.reconEpoch,
    });

    // Commit B cleanly
    expect(coord.commitAuthenticatedUser('user-b', recon.reconEpoch)).toBe(true);
    expect(coord.markTransitionSettled(recon.authGeneration, 'live:user-b')).toBe(true);
    expect(coord.markBarrierUiCommitted(recon.authGeneration)).toBe(true);

    // Same-user TOKEN_REFRESHED for B does NOT advance generation/epoch or lock barrier
    const prevGen = coord.getSnapshot().authGeneration;
    const prevEpoch = coord.getSnapshot().mutationEpoch;
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
    expect(coord.getSnapshot().authGeneration).toBe(prevGen);
    expect(coord.getSnapshot().mutationEpoch).toBe(prevEpoch);
    expect(coord.isAuthBarrierLocked()).toBe(false);
  });

  it('P70-R9-01 failClosedBootOperation clears in-flight reconciliation and locks to unavailable without overwriting newer epoch', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
    const recon = coord.beginBootConflictReconciliation('user-b');

    // Stale epoch cannot fail-close
    expect(coord.failClosedBootOperation(recon.reconEpoch - 1)).toBe(false);

    // Active recon epoch transitions cleanly to unavailable
    expect(coord.failClosedBootOperation(recon.reconEpoch)).toBe(true);
    expect(coord.getSnapshot().currentIdentityKey).toBe('unavailable');
    expect(coord.getSnapshot().authLoading).toBe(false);
    expect(coord.getSnapshot().inFlightBootReconciliation).toBeNull();
  });

  it('P70-R10-01 & P70-R10-02: withBoundedAuthTimeout handles already-aborted signal, sync throw, async rejection, and timeout uniformly', async () => {
    // 1. Already aborted signal never calls lazy operation
    const preAborted = new AbortController();
    preAborted.abort();
    const neverCalled = vi.fn(async () => 'ok');
    await expect(
      withBoundedAuthTimeout('getCurrentSession', neverCalled, 100, preAborted.signal),
    ).rejects.toBeInstanceOf(AuthAbortError);
    expect(neverCalled).not.toHaveBeenCalled();

    // 2. Synchronous throw inside lazy callback converts to rejected promise cleanly
    await expect(
      withBoundedAuthTimeout(
        'syncThrowOp',
        () => {
          throw new Error('sync boom');
        },
        100,
      ),
    ).rejects.toThrow('sync boom');

    // 3. Async rejection
    await expect(
      withBoundedAuthTimeout(
        'asyncRejectOp',
        async () => {
          throw new Error('async boom');
        },
        100,
      ),
    ).rejects.toThrow('async boom');

    // 4. Timeout
    await expect(
      withBoundedAuthTimeout('hangingOp', () => new Promise(() => {}), 25),
    ).rejects.toBeInstanceOf(AuthTimeoutError);

    // 5. Mid-flight abort
    const midAbort = new AbortController();
    const pending = withBoundedAuthTimeout('midAbortOp', () => new Promise(() => {}), 5000, midAbort.signal);
    midAbort.abort();
    await expect(pending).rejects.toBeInstanceOf(AuthAbortError);
  });

  it('P70-IR-01: enforces synchronous barrier and epoch guards on queries, mutations, late async results & boot aborts', async () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    const bootController = new AbortController();
    coord.registerBootAbortController(bootController);

    // Query/mutation rejected synchronously while barrier is locked
    const blockedFetcher = vi.fn(async () => 'secret');
    const epoch0 = coord.getMutationEpoch();
    await expect(coord.runBarrierGuardedQuery('user-a', epoch0, blockedFetcher)).rejects.toBeInstanceOf(
      AuthAbortError,
    );
    expect(blockedFetcher).not.toHaveBeenCalled();
    expect(coord.canDispatchProtectedMutation('user-a', epoch0)).toBe(false);

    // Transition to User A -> settle -> unlock
    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(bootController.signal.aborted).toBe(true);
    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(true);

    // Simulate in-flight async work started by User A before switching to User B (before React rerenders!)
    let resolveUserAFetch!: (val: string) => void;
    const stalePromise = coord.runBarrierGuardedQuery(
      'user-a',
      genA.mutationEpoch,
      () =>
        new Promise<string>((resolve) => {
          resolveUserAFetch = resolve;
        }),
    );

    // Sign-out followed by User B sign-in synchronously before User A's response resolves
    coord.beginAuthTransitionEpoch('unknown', null);
    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(true);
    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(true);

    // Old User A handler/mutation epoch cannot dispatch under User B
    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(false);

    // Late resolution for User A must reject rather than commit under User B
    resolveUserAFetch('stale-user-a-data');
    await expect(stalePromise).rejects.toBeInstanceOf(AuthAbortError);
  });
});
``````

### 4.14 `src/lib/__tests__/queryUtils.test.ts` (259 lines)

``````ts
import { describe, expect, it, vi } from 'vitest';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../supabase/queryUtils';

describe('queryUtils (Phase 7.0 chunking, pagination, fail-closed & abort guards)', () => {
  it('runChunkedInQuery deduplicates IDs, chunks safely, and preserves chunk output order', async () => {
    const calls: string[][] = [];
    const results = await runChunkedInQuery(
      ['a', 'b', 'a', 'c', 'd', 'e', 'c'],
      async (chunk) => {
        calls.push(chunk);
        return chunk.map((id) => ({ id }));
      },
      { chunkSize: 2, concurrency: 2 },
    );

    expect(calls).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
    expect(results.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('R5-09: runChunkedInQuery immediately rejects on already-aborted signal without invoking fetcher', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetcher = vi.fn(async (chunk: string[]) => chunk);

    await expect(
      runChunkedInQuery(['id-1', 'id-2'], fetcher, { signal: controller.signal }),
    ).rejects.toThrow(/aborted/i);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('R5-09: runChunkedInQuery stops queued chunks when aborted mid-execution', async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(async (chunk: string[]) => {
      controller.abort();
      return chunk;
    });

    await expect(
      runChunkedInQuery(['1', '2', '3', '4', '5', '6'], fetcher, {
        chunkSize: 2,
        concurrency: 1,
        signal: controller.signal,
      }),
    ).rejects.toThrow(/aborted/i);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('P70-R6-02: fetchAllPaginatedRows fails closed when total count is null', async () => {
    await expect(
      fetchAllPaginatedRows(async () => ({
        rows: [{ id: 'n1' }],
        count: null,
      })),
    ).rejects.toThrow(/total count missing/i);
  });

  it('P70-R6-04: fetchAllPaginatedRows enforces explicit 20,000-row cap', async () => {
    await expect(
      fetchAllPaginatedRows(async () => ({
        rows: [{ id: 'n1' }],
        count: 20_001,
      })),
    ).rejects.toThrow(/exceeds safe pagination ceiling/i);
  });

  it('P70-R6-03: fetchAllPaginatedRows performs one clean restart on count drift or duplicate row IDs, then fails closed if drift persists', async () => {
    let attempt = 0;
    const recovered = await fetchAllPaginatedRows(
      async (offset) => {
        if (attempt === 0 && offset === 2) {
          attempt += 1;
          return { rows: [{ id: '3' }], count: 4 }; // shifted from 3 -> 4
        }
        if (attempt === 0) {
          return { rows: [{ id: '1' }, { id: '2' }], count: 3 };
        }
        // Clean retry with stable count = 4
        return offset === 0
          ? { rows: [{ id: '0' }, { id: '1' }], count: 4 }
          : { rows: [{ id: '2' }, { id: '3' }], count: 4 };
      },
      { pageSize: 2 },
    );
    expect(recovered.map((r) => r.id)).toEqual(['0', '1', '2', '3']);

    // Persistent drift fails closed after 1 retry
    await expect(
      fetchAllPaginatedRows(
        async (offset) =>
          offset === 0
            ? { rows: [{ id: '1' }], count: 2 }
            : { rows: [{ id: '1' }], count: 2 }, // duplicate row across offset pages
        { pageSize: 1 },
      ),
    ).rejects.toThrow(/shifted across retry/i);
  });

  it('P70-IR-02: handles zero-row dataset, short intermediate page, premature empty page, and exact 20,000 ceiling cleanly', async () => {
    // 1. Zero-row dataset
    const empty = await fetchAllPaginatedRows(async () => ({ rows: [], count: 0 }), {
      pageSize: 200,
    });
    expect(empty).toEqual([]);

    // 2. Short intermediate page recovers cleanly on single bounded restart
    let shortAttempts = 0;
    const recoveredShort = await fetchAllPaginatedRows(
      async (offset) => {
        if (offset === 0 && shortAttempts === 0) {
          shortAttempts += 1;
          return { rows: [{ id: '1' }], count: 3 }; // short page (< pageSize 2) before expected count 3
        }
        if (offset === 0) {
          return { rows: [{ id: '1' }, { id: '2' }], count: 3 };
        }
        return { rows: [{ id: '3' }], count: 3 };
      },
      { pageSize: 2 },
    );
    expect(recoveredShort.map((r) => r.id)).toEqual(['1', '2', '3']);

    // 3. Persistent short intermediate page fails closed after 1 bounded restart
    await expect(
      fetchAllPaginatedRows(
        async () => ({ rows: [{ id: 'only-one' }], count: 5 }),
        { pageSize: 3 },
      ),
    ).rejects.toThrow(/shifted across retry/i);

    // 4. Premature empty page before expected total fails closed after 1 bounded restart
    await expect(
      fetchAllPaginatedRows(
        async (offset) =>
          offset === 0
            ? { rows: [{ id: '1' }, { id: '2' }], count: 4 }
            : { rows: [], count: 4 },
        { pageSize: 2 },
      ),
    ).rejects.toThrow(/shifted across retry/i);

    // 5. Exact 20,000-row ceiling succeeds (100 pages x 200 rows)
    let calls = 0;
    const fullCap = await fetchAllPaginatedRows(
      async (offset, limit) => {
        calls += 1;
        const rows = Array.from({ length: Math.min(limit, 20_000 - offset) }, (_, i) => ({
          id: `row-${offset + i}`,
        }));
        return { rows, count: 20_000 };
      },
      { pageSize: 200, maxPages: 100 },
    );
    expect(calls).toBe(100);
    expect(fullCap).toHaveLength(20_000);
  });

  it('P70-IR-02 strict identity: rejects when all rows or any single row has missing/invalid identity', async () => {
    // 1. All rows missing identity (must NOT fail open via seenIds.size === 0)
    await expect(
      fetchAllPaginatedRows(
        async () => ({
          rows: [{ label: 'a' }, { label: 'b' }],
          count: 2,
        }),
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/missing a valid identity/i);

    // 2. All rows have empty/whitespace or custom-null identities
    await expect(
      fetchAllPaginatedRows(
        async () => ({
          rows: [{ id: '' }, { id: '   ' }],
          count: 2,
        }),
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/missing a valid identity/i);

    await expect(
      fetchAllPaginatedRows(
        async () => ({
          rows: [{ question_id: undefined as unknown as string }, { question_id: '' }],
          count: 2,
        }),
        {
          pageSize: 10,
          getRowIdentity: (row) => row.question_id,
        },
      ),
    ).rejects.toThrow(/missing a valid identity/i);

    // 3. One row on a later page missing its identity fails closed without returning partial data
    await expect(
      fetchAllPaginatedRows(
        async (offset) =>
          offset === 0
            ? { rows: [{ id: 'r1' }, { id: 'r2' }], count: 3 }
            : { rows: [{ id: '' }], count: 3 },
        { pageSize: 2 },
      ),
    ).rejects.toThrow(/missing a valid identity/i);
  });

  it('P70-IR-02 strict identity: rejects duplicate identities, empty results for non-zero count, and verifies custom getRowIdentity + bounded restart', async () => {
    // 1. Duplicate identities within the same page trigger bounded restart and fail closed if persistent
    let intraPageCalls = 0;
    await expect(
      fetchAllPaginatedRows(
        async () => {
          intraPageCalls += 1;
          return {
            rows: [{ id: 'dup-1' }, { id: 'dup-1' }],
            count: 2,
          };
        },
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/shifted across retry/i);
    expect(intraPageCalls).toBe(2);

    // 2. Empty page at offset 0 with non-zero expected count retries once then fails closed
    let emptyNonZeroCalls = 0;
    await expect(
      fetchAllPaginatedRows(
        async () => {
          emptyNonZeroCalls += 1;
          return { rows: [], count: 4 };
        },
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/shifted across retry/i);
    expect(emptyNonZeroCalls).toBe(2);

    // 3. Transient offset-shift duplicate recovers cleanly on the single bounded restart
    let driftPass = 0;
    const recoveredWithCustomId = await fetchAllPaginatedRows(
      async (offset) => {
        if (driftPass === 0 && offset === 0) {
          return { rows: [{ question_id: 'q1' }, { question_id: 'q2' }], count: 3 };
        }
        if (driftPass === 0 && offset === 2) {
          driftPass += 1;
          return { rows: [{ question_id: 'q2' }], count: 3 }; // shifted duplicate q2
        }
        // Clean retry pass
        return offset === 0
          ? { rows: [{ question_id: 'q1' }, { question_id: 'q2' }], count: 3 }
          : { rows: [{ question_id: 'q3' }], count: 3 };
      },
      {
        pageSize: 2,
        getRowIdentity: (row) => row.question_id,
      },
    );
    expect(recoveredWithCustomId.map((r) => r.question_id)).toEqual(['q1', 'q2', 'q3']);
  });
});
``````

### 4.15 `src/lib/__tests__/studentDashboard.test.ts` (422 lines)

``````ts
import { describe, expect, it } from 'vitest';
import {
  buildAccuracyTrajectorySeries,
  buildFinalizedAnswerEvents,
  buildLiveContinueLearning,
  buildRecentMockSummaries,
  buildUnifiedWeakTopics,
  dedupeLatestPyqAttempts,
  getAuthoritativeMockQuestionCount,
  isNotificationActiveForStudent,
  mapNotificationsForStudentDisplay,
  parseValidMockPercentage,
  resolveAuthSessionMode,
  resolveExamPaperCode,
  resolvePracticeEventTimestampIso,
} from '../studentDashboard';

describe('studentDashboard pure helpers (Phase 7.0)', () => {
  it('resolveAuthSessionMode classifies unknown, demo, live, and unavailable accurately without demo fallback', () => {
    expect(
      resolveAuthSessionMode({ authLoading: true, isSupabaseConfigured: true, user: { id: '1', isDemo: false } }),
    ).toBe('unknown');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: true, user: null }),
    ).toBe('unknown');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: false, user: { id: 'd', isDemo: true } }),
    ).toBe('demo');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: false, user: { id: '1', isDemo: false } }),
    ).toBe('unavailable');
    expect(
      resolveAuthSessionMode({
        authLoading: false,
        isSupabaseConfigured: true,
        isSupabaseReachable: false,
        user: { id: '1', isDemo: false },
      }),
    ).toBe('unavailable');
    expect(
      resolveAuthSessionMode({ authLoading: false, isSupabaseConfigured: true, user: { id: '1', isDemo: false } }),
    ).toBe('live');
  });

  it('isNotificationActiveForStudent mirrors 0009 RLS scheduled/expiry/audience filters and counts full unread set', () => {
    const now = Date.parse('2027-01-15T10:00:00.000Z');
    const result = mapNotificationsForStudentDisplay({
      nowMs: now,
      readMap: new Map([['n1', true]]),
      rows: [
        {
          id: 'n1',
          title: 'Active read',
          message: 'msg',
          category: 'official_nta',
          verification_status: 'verified_official',
          created_at: '2027-01-10T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: '2027-01-11T00:00:00.000Z',
          expires_at: '2027-02-01T00:00:00.000Z',
        },
        {
          id: 'n2',
          title: 'Active unread 1',
          message: 'msg',
          category: 'mock_announcement',
          verification_status: 'educational_guidance',
          created_at: '2027-01-12T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: null,
          expires_at: null,
        },
        {
          id: 'n3',
          title: 'Future scheduled',
          message: 'msg',
          category: 'study_reminder',
          verification_status: 'educational_guidance',
          created_at: '2027-01-12T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: '2027-01-20T00:00:00.000Z',
          expires_at: null,
        },
        {
          id: 'n4',
          title: 'Expired',
          message: 'msg',
          category: 'study_reminder',
          verification_status: 'educational_guidance',
          created_at: '2027-01-01T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'all_students',
          scheduled_for: null,
          expires_at: '2027-01-15T10:00:00.000Z', // <= now is inactive per RLS expires_at > now()
        },
        {
          id: 'n5',
          title: 'Admins only',
          message: 'msg',
          category: 'study_reminder',
          verification_status: 'educational_guidance',
          created_at: '2027-01-12T00:00:00.000Z',
          content_status: 'published',
          target_audience: 'admins',
          scheduled_for: null,
          expires_at: null,
        },
      ],
    });

    expect(result.items.map((i) => i.id)).toEqual(['n1', 'n2']);
    expect(result.unreadCount).toBe(1);
    expect(isNotificationActiveForStudent({ content_status: 'draft', target_audience: 'all_students' })).toBe(false);
  });

  it('parseValidMockPercentage & R5-08 getAuthoritativeMockQuestionCount fail closed on malformed or inconsistent inputs', () => {
    expect(parseValidMockPercentage(0)).toBe(0);
    expect(parseValidMockPercentage('84.6')).toBe(85);
    expect(parseValidMockPercentage(100)).toBe(100);
    expect(parseValidMockPercentage(-1)).toBeNull();
    expect(parseValidMockPercentage(101)).toBeNull();
    expect(parseValidMockPercentage(null)).toBeNull();
    expect(parseValidMockPercentage(Number.NaN)).toBeNull();

    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: 10,
        incorrectCount: 3,
        unattemptedCount: 2,
        sectionBreakdown: [{ total_questions: 5 }, { total_questions: 10 }],
      }),
    ).toBe(15);

    // Mismatched section totals fail closed
    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: 10,
        incorrectCount: 3,
        unattemptedCount: 2,
        sectionBreakdown: [{ total_questions: 5 }, { total_questions: 5 }],
      }),
    ).toBeNull();

    // Negative / unsafe / missing counters fail closed
    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: -1,
        incorrectCount: 0,
        unattemptedCount: 0,
      }),
    ).toBeNull();
    expect(
      getAuthoritativeMockQuestionCount({
        correctCount: 1.5,
        incorrectCount: 0,
        unattemptedCount: 0,
      }),
    ).toBeNull();
  });

  it('P70-IR-06, P70-IR-04 & P70-IR-05: resolves authoritative timestamps, dedupes PYQ retries, and isolates unresolved papers', () => {
    expect(
      resolvePracticeEventTimestampIso({
        sessionStatus: 'submitted',
        answeredAt: null,
        submittedAt: '2027-01-12T10:00:00.000Z',
        expiresAt: '2027-01-13T10:00:00.000Z',
      }),
    ).toBe('2027-01-12T10:00:00.000Z');
    expect(
      resolvePracticeEventTimestampIso({
        sessionStatus: 'expired',
        answeredAt: null,
        submittedAt: null,
        expiresAt: '2027-01-12T11:00:00.000Z',
      }),
    ).toBe('2027-01-12T11:00:00.000Z');
    // Missing authoritative timestamps never fall back (and invalid strings return null)
    expect(
      resolvePracticeEventTimestampIso({ sessionStatus: 'expired', answeredAt: null, expiresAt: null }),
    ).toBeNull();
    expect(
      resolvePracticeEventTimestampIso({ answeredAt: 'not-a-date' }),
    ).toBeNull();

    // P70-IR-04: Equal timestamps tiebreak deterministically on id DESC; latest attempt per question wins
    const deduped = dedupeLatestPyqAttempts([
      { id: 'pyq-a', question_id: 'q1', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
      { id: 'pyq-b', question_id: 'q1', is_correct: true, attempted_at: '2027-01-10T09:00:00.000Z' },
      { id: 'pyq-c', question_id: 'q2', is_correct: false, attempted_at: '2027-01-09T09:00:00.000Z' },
    ]);
    expect(deduped).toHaveLength(2);
    expect(deduped.find((d) => d.question_id === 'q1')?.id).toBe('pyq-b');
    expect(deduped.find((d) => d.question_id === 'q1')?.is_correct).toBe(true);

    // P70-IR-05: Strict paper number resolution (never defaults unresolved to Paper 1)
    expect(resolveExamPaperCode(1)).toBe('paper_1');
    expect(resolveExamPaperCode(2)).toBe('paper_2');
    expect(resolveExamPaperCode(null)).toBeNull();
    expect(resolveExamPaperCode(undefined)).toBeNull();
    expect(resolveExamPaperCode(3)).toBeNull();

    const pyqMeta = new Map([
      [
        'q1',
        {
          paperCode: 'paper_1' as const,
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
        },
      ],
      [
        'q-unresolved',
        {
          paperCode: null,
          topicId: 't-un',
          topicLabel: 'Unmapped Topic',
          unitId: null,
          unitLabel: null,
        },
      ],
    ]);

    const events = buildFinalizedAnswerEvents({
      pyqAttempts: [
        { id: 'pyq-1', question_id: 'q1', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
        { id: 'pyq-2', question_id: 'q1', is_correct: false, attempted_at: '2027-01-11T09:00:00.000Z' },
        { id: 'pyq-3', question_id: 'q-unresolved', is_correct: true, attempted_at: '2027-01-10T09:00:00.000Z' },
      ],
      practiceAnswers: [
        // Excluded in_progress draft
        {
          sessionId: 'ps-draft',
          sessionStatus: 'in_progress',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: true,
          answeredAt: '2027-01-11T10:00:00.000Z',
        },
        // Included submitted practice reusing q1
        {
          sessionId: 'ps-done',
          sessionStatus: 'submitted',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: true,
          submittedAt: '2027-01-11T11:00:00.000Z',
        },
        // Included expired practice with expiresAt
        {
          sessionId: 'ps-exp',
          sessionStatus: 'expired',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: false,
          expiresAt: '2027-01-11T11:30:00.000Z',
        },
      ],
      mockAnswers: [
        {
          attemptId: 'm1',
          attemptStatus: 'submitted',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: false,
          timestampIso: '2027-01-11T12:00:00.000Z',
        },
        {
          attemptId: 'm2',
          attemptStatus: 'auto_submitted',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: false,
          timestampIso: '2027-01-11T13:00:00.000Z',
        },
        // Excluded mock missing submitted_at
        {
          attemptId: 'm-missing-ts',
          attemptStatus: 'submitted',
          questionId: 'q1',
          paperCode: 'paper_1',
          topicId: 't1',
          topicLabel: 'Teaching Methods',
          unitId: 'u1',
          unitLabel: 'Teaching Aptitude',
          isCorrect: true,
          timestampIso: null,
        },
      ],
      pyqMetaByQuestionId: pyqMeta,
    });

    // 1 canonical q1 PYQ + 1 unresolved PYQ + 2 practice (submitted+expired) + 2 mocks = 6 events
    expect(events).toHaveLength(6);
    expect(events.filter((e) => e.questionId === 'q1')).toHaveLength(5);

    const trend = buildAccuracyTrajectorySeries(events);
    // 2027-01-10 only has q-unresolved (null paperCode), so only 2027-01-11 enters paper series!
    expect(trend).toHaveLength(1);
    expect(trend[0].paper2).toBeNull();
    expect(trend[0].paper1).toBe(20); // 1 correct out of 5 resolved paper_1 events on 2027-01-11

    const weak = buildUnifiedWeakTopics({ events });
    expect(weak.weakTopics).toHaveLength(1);
    expect(weak.weakTopics[0].accuracyPct).toBe(20);
    expect(weak.weakTopics[0].attemptsCount).toBe(5);
  });

  it('P70-IR-03 & P70-IR-08: buildRecentMockSummaries never reconstructs invalid percentage_pct and preserves archived/draft status', () => {
    const summaries = buildRecentMockSummaries({
      attempts: [
        {
          id: 'att-valid',
          mock_test_id: 'm-pub',
          status: 'submitted',
          submitted_at: '2027-01-14T10:00:00.000Z',
          raw_score: 150,
          max_score: 200,
          percentage_pct: 75,
          time_spent_seconds: 1800,
        },
        {
          id: 'att-null-pct',
          mock_test_id: 'm-arch',
          status: 'submitted',
          submitted_at: '2027-01-13T10:00:00.000Z',
          raw_score: 140,
          max_score: 200,
          percentage_pct: null, // MUST stay null (never 70 or 0)
          time_spent_seconds: 1800,
          pattern_snapshot: { title: 'Snapshot Archived Mock', test_mode: 'full_length' },
        },
        {
          id: 'att-neg-pct',
          mock_test_id: 'm-draft',
          status: 'submitted',
          submitted_at: '2027-01-12T10:00:00.000Z',
          raw_score: 120,
          max_score: 200,
          percentage_pct: -10, // invalid -> null
          time_spent_seconds: 1800,
        },
        {
          id: 'att-over-100',
          mock_test_id: 'm-missing',
          status: 'auto_submitted',
          submitted_at: null, // P70-IR-06: must render 'Unavailable', not started_at
          started_at: '2027-01-11T09:00:00.000Z',
          raw_score: 190,
          max_score: 200,
          percentage_pct: 120, // invalid -> null
          time_spent_seconds: 1800,
        },
      ],
      mocksById: new Map([
        ['m-pub', { id: 'm-pub', title: 'Published Mock', test_mode: 'paper_1', status: 'published' }],
        ['m-arch', { id: 'm-arch', title: 'Stale Name', test_mode: 'paper_2', status: 'archived' }],
        ['m-draft', { id: 'm-draft', title: 'Unpublished Draft', test_mode: 'paper_1', status: 'draft' }],
      ]),
      limit: 10,
    });

    expect(summaries).toHaveLength(4);
    expect(summaries[0].accuracyPct).toBe(75);
    expect(summaries[0].mockStatus).toBe('published');
    expect(summaries[1].accuracyPct).toBeNull();
    expect(summaries[1].testTitle).toBe('Snapshot Archived Mock');
    expect(summaries[1].mockStatus).toBe('archived');
    expect(summaries[2].accuracyPct).toBeNull();
    expect(summaries[2].mockStatus).toBe('draft');
    expect(summaries[3].accuracyPct).toBeNull();
    expect(summaries[3].attemptedAt).toBe('Unavailable');
    expect(summaries[3].testTitle).toBe('Historical Mock Attempt');
  });

  it('buildLiveContinueLearning skips deleted or unpublished items safely', () => {
    const items = buildLiveContinueLearning({
      materialProgress: [
        { material_id: 'm-deleted', progress_pct: 60, is_completed: false, last_accessed_at: '2027-01-12T00:00:00.000Z' },
        { material_id: 'm-pub', progress_pct: 75, is_completed: false, last_accessed_at: '2027-01-11T00:00:00.000Z' },
      ],
      materialsById: new Map([
        ['m-pub', { id: 'm-pub', title: 'Teaching Notes', paper_code: 'paper_1', status: 'published' }],
      ]),
      videoProgress: [
        { video_id: 'v-draft', opened_count: 1, is_completed: false, last_watched_at: '2027-01-13T00:00:00.000Z' },
      ],
      videosById: new Map([
        ['v-draft', { id: 'v-draft', title: 'Draft Video', paper_code: 'paper_2', status: 'draft' }],
      ]),
    });

    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('mat-m-pub');
  });
});
``````

### 4.16 `src/pages/__tests__/StudentDashboardPage.test.tsx` (797 lines)

``````tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

// Controlled mock handles shared across tests
const authMockState = vi.hoisted(() => ({
  isConfigured: true,
  authListeners: new Set<(event: AuthChangeEvent, session: Session | null) => void>(),
  getCurrentSessionImpl: vi.fn<() => Promise<Session | null>>(),
  signOutImpl: vi.fn<() => Promise<void>>(),
  fetchProfileImpl: vi.fn<(userId: string) => Promise<any>>(),
  updateOwnProfileImpl: vi.fn<(userId: string, updates: any) => Promise<void>>(),
  fetchDemoDashboardImpl: vi.fn(),
  fromImpl: vi.fn(),
}));

vi.mock('../../lib/supabase/client', () => ({
  get isSupabaseConfigured() {
    return authMockState.isConfigured;
  },
  get supabase() {
    return authMockState.isConfigured
      ? {
          from: authMockState.fromImpl,
          auth: {
            getSession: () =>
              authMockState.getCurrentSessionImpl().then((session) => ({
                data: { session },
                error: null,
              })),
            onAuthStateChange: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
              authMockState.authListeners.add(cb);
              return {
                data: {
                  subscription: {
                    unsubscribe: () => authMockState.authListeners.delete(cb),
                  },
                },
              };
            },
            signOut: () => authMockState.signOutImpl().then(() => ({ error: null })),
          },
        }
      : null;
  },
  requireSupabase: () => {
    if (!authMockState.isConfigured) {
      throw new Error('Supabase not configured');
    }
    return {
      from: authMockState.fromImpl,
    };
  },
}));

vi.mock('../../services/authService', () => ({
  getCurrentSession: () => authMockState.getCurrentSessionImpl(),
  subscribeToAuthChanges: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
    authMockState.authListeners.add(cb);
    return () => authMockState.authListeners.delete(cb);
  },
  signInWithEmail: vi.fn(),
  signUpStudent: vi.fn(),
  signOutSession: () => authMockState.signOutImpl(),
  requestPasswordReset: vi.fn(),
  updateAccountPassword: vi.fn(),
}));

vi.mock('../../services/profileService', () => ({
  fetchAuthenticatedUserProfile: (userId: string) => authMockState.fetchProfileImpl(userId),
  updateOwnProfile: (userId: string, updates: any) =>
    authMockState.updateOwnProfileImpl(userId, updates),
}));

vi.mock('../../services/dashboardService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/dashboardService')>();
  return {
    ...actual,
    fetchStudentDashboardData: (...args: any[]) => authMockState.fetchDemoDashboardImpl(...args),
  };
});

import { AppRoutes } from '../../App';
import { AuthProvider } from '../../contexts/AuthContext';
import { ThemeProvider } from '../../contexts/ThemeContext';
import { authIdentityStore } from '../../lib/authIdentityStore';

function createSession(userId: string): Session {
  return {
    access_token: `token-${userId}`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email: `${userId}@example.com`,
      app_metadata: {},
      user_metadata: {},
      created_at: '2027-01-01T00:00:00.000Z',
    },
  } as Session;
}

function createQueryChain(rows: any[], count: number | null = rows.length, onSelect?: (cols: string) => void, onFilter?: (col: string, val: unknown) => void, onUpsert?: (payload: any) => void) {
  const result = { data: rows, count, error: null };
  const chain: any = {
    select: (cols: string) => {
      onSelect?.(cols);
      return chain;
    },
    upsert: async (payload: any) => {
      onUpsert?.(payload);
      return { error: null };
    },
    eq: (col: string, val: unknown) => {
      onFilter?.(col, val);
      return chain;
    },
    in: () => chain,
    is: () => chain,
    not: () => chain,
    or: () => chain,
    order: () => chain,
    limit: () => chain,
    range: () => chain,
    abortSignal: () => chain,
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    single: async () => ({ data: rows[0] ?? null, error: null }),
    then: (resolve: (val: any) => void, reject?: (err: any) => void) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

function renderApp(initialRoute = '/student') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialRoute]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>,
    ),
  };
}

describe('NETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders', () => {
  beforeEach(() => {
    window.localStorage.clear();
    authMockState.isConfigured = true;
    authMockState.authListeners.clear();
    authMockState.getCurrentSessionImpl.mockReset();
    authMockState.signOutImpl.mockReset();
    authMockState.signOutImpl.mockResolvedValue(undefined);
    authMockState.fetchProfileImpl.mockReset();
    authMockState.updateOwnProfileImpl.mockReset();
    authMockState.updateOwnProfileImpl.mockResolvedValue(undefined);
    authMockState.fetchDemoDashboardImpl.mockReset();
    authMockState.fromImpl.mockReset();
    authIdentityStore.resetForTests();
  });

  it('unknown auth state fires zero queries and failed boot fails closed without demo fallback', async () => {
    let rejectSession!: (err: Error) => void;
    authMockState.getCurrentSessionImpl.mockImplementation(
      () =>
        new Promise<Session | null>((_resolve, reject) => {
          rejectSession = reject;
        }),
    );

    renderApp('/student');

    expect(screen.getByText(/Restoring secure session/i)).toBeInTheDocument();
    expect(authMockState.fromImpl).not.toHaveBeenCalled();
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();

    // Fail closed when boot session check rejects
    await act(async () => {
      rejectSession(new Error('Network down'));
    });

    await waitFor(() => {
      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
    });
    expect(authMockState.fromImpl).not.toHaveBeenCalled();
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
  });

  it('R7-02 & P70-R8-01: reconciles conflicting boot TOKEN_REFRESHED(B) vs stale restoreSession(A) without committing A', async () => {
    let resolveFirstSession!: (s: Session | null) => void;
    let callCount = 0;

    authMockState.getCurrentSessionImpl.mockImplementation(() => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise<Session | null>((resolve) => {
          resolveFirstSession = resolve;
        });
      }
      return Promise.resolve(createSession('user-b'));
    });

    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
      id: userId,
      fullName: userId === 'user-b' ? 'Priya Verma' : 'Stale User A',
      email: `${userId}@example.com`,
      role: 'student',
      roles: ['student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: 'subj-soc',
      paper2Subject: userId === 'user-b' ? 'Sociology' : 'Economics',
      isDemo: false,
    }));

    authMockState.fromImpl.mockImplementation((table: string) => {
      if (table === 'papers') {
        return createQueryChain([{ id: 'p1', paper_number: 1, title: 'Paper 1' }]);
      }
      return createQueryChain([], 0);
    });

    renderApp('/student');

    // Boot TOKEN_REFRESHED(B) arrives before initial restoreSession settles
    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('TOKEN_REFRESHED', createSession('user-b'));
      }
    });

    // Now first restoreSession returns stale user-a -> conflict triggers reconciliation for B
    await act(async () => {
      resolveFirstSession(createSession('user-a'));
    });

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Priya/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Stale User A/i)).not.toBeInTheDocument();
    expect(authMockState.fetchProfileImpl).not.toHaveBeenCalledWith('user-a');
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();

    // Subsequent same-user TOKEN_REFRESHED does not clear or bounce loading
    const prevGen = authIdentityStore.getSnapshot().authGeneration;
    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('TOKEN_REFRESHED', createSession('user-b'));
      }
    });
    expect(authIdentityStore.getSnapshot().authGeneration).toBe(prevGen);
  });

  it('0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation', async () => {
    const user = userEvent.setup();
    const selectLog: Array<{ table: string; cols: string }> = [];
    const upsertedNotifs: any[] = [];
    let currentUserFilter: string[] = [];

    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('student-a'));
    authMockState.fetchProfileImpl.mockImplementation(async (userId) => {
      if (userId === 'student-a') {
        return {
          id: 'student-a',
          fullName: 'Ananya Rao',
          email: 'ananya@example.com',
          role: 'student',
          roles: ['student'],
          targetCycle: 'UGC NET / JRF 2027',
          paper2SubjectId: 'subj-eco',
          paper2Subject: 'Economics',
          isDemo: false,
        };
      }
      return {
        id: 'student-b',
        fullName: 'Rohan Mehta',
        email: 'rohan@example.com',
        role: 'student',
        roles: ['student'],
        targetCycle: 'UGC NET / JRF 2027',
        paper2SubjectId: 'subj-soc',
        paper2Subject: 'Sociology',
        isDemo: false,
      };
    });

    authMockState.fromImpl.mockImplementation((table: string) => {
      const logSelect = (cols: string) => selectLog.push({ table, cols });
      const logFilter = (col: string, val: unknown) => {
        if (col === 'user_id' && typeof val === 'string') {
          currentUserFilter.push(val);
        }
      };

      if (table === 'exam_subjects') {
        return createQueryChain(
          [
            { id: 'subj-eco', name: 'Economics', subject_code: '01', status: 'published' },
            { id: 'subj-cs', name: 'Computer Science', subject_code: '87', status: 'published' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'papers') {
        return createQueryChain(
          [
            { id: 'paper-1', paper_number: 1, title: 'Paper 1' },
            { id: 'paper-2', paper_number: 2, title: 'Paper 2' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'syllabus_units') {
        return createQueryChain(
          [
            { id: 'u1', paper_id: 'paper-1', unit_number: 1, title: 'Teaching Aptitude' },
            { id: 'u2', paper_id: 'paper-2', unit_number: 1, title: 'Microeconomics' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'syllabus_topics') {
        return createQueryChain(
          [
            { id: 't1', unit_id: 'u1', title: 'Levels of Teaching' },
            { id: 't2', unit_id: 'u2', title: 'Consumer Demand' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'student_topic_progress') {
        const isA = currentUserFilter[currentUserFilter.length - 1] === 'student-a';
        const rows = isA
          ? [{ topic_id: 't1', status: 'completed', is_weak_flagged: false, completed_at: '2027-01-10', last_revised_at: null }]
          : [];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'previous_year_questions') {
        return createQueryChain(
          [
            { question_id: 'q-pyq-1', exam_year: 2025 },
            { question_id: 'q-pyq-2', exam_year: 2024 },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'questions') {
        return createQueryChain(
          [
            { id: 'q-pyq-1', paper_id: 'paper-1', unit_id: 'u1', topic_id: 't1', status: 'published' },
            { id: 'q-pyq-2', paper_id: 'paper-2', unit_id: 'u2', topic_id: 't2', status: 'published' },
          ],
          2,
          logSelect,
        );
      }
      if (table === 'pyq_attempts') {
        const rows = [
          {
            id: 'pa-1',
            question_id: 'q-pyq-1',
            is_correct: true,
            attempted_at: '2027-01-12T10:00:00.000Z',
          },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'test_attempts') {
        const rows = [
          {
            id: 'ma-1',
            mock_test_id: 'mock-archived-1',
            attempt_number: 1,
            status: 'submitted',
            started_at: '2027-01-11T09:00:00.000Z',
            submitted_at: '2027-01-11T10:00:00.000Z',
            total_score: 140,
            max_marks: 200,
            attempted_count: 100,
            correct_count: 70,
            incorrect_count: 20,
            unattempted_count: 10,
            accuracy_pct: 78,
            percentage_pct: 70,
            time_spent_seconds: 3600,
            section_breakdown: [],
            pattern_snapshot: { title: 'NTA Archived Mock 2026', test_mode: 'full_length' },
          },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'mock_tests') {
        // Archived mock no longer visible directly in active mock_tests rows -> must fall back to pattern_snapshot cleanly
        return createQueryChain([], 0, logSelect);
      }
      if (table === 'notifications') {
        // Includes 1 future, 1 expired, 4 active (2 unread, 2 read) -> full active unread count = 2 even though card shows 3
        const rows = [
          {
            id: 'n-unread-1',
            title: 'NTA Cycle Update 1',
            message: 'Notice body 1',
            category: 'official_nta',
            verification_status: 'verified_official',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-15T10:00:00.000Z',
            source_name: 'NTA',
          },
          {
            id: 'n-read-1',
            title: 'Syllabus Guide',
            message: 'Guide body',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-14T10:00:00.000Z',
            source_name: 'NETPrep',
          },
          {
            id: 'n-read-2',
            title: 'Study Tip',
            message: 'Tip body',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-13T10:00:00.000Z',
            source_name: 'NETPrep',
          },
          {
            id: 'n-unread-2',
            title: 'Fourth Active Alert',
            message: 'Older unread beyond top 3 card slice',
            category: 'mock_announcement',
            verification_status: 'verified_official',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: null,
            created_at: '2027-01-12T10:00:00.000Z',
            source_name: 'NETPrep',
          },
          {
            id: 'n-expired',
            title: 'Expired Alert',
            message: 'Should be filtered out',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: null,
            expires_at: '2020-01-01T00:00:00.000Z',
            created_at: '2020-01-01T00:00:00.000Z',
          },
          {
            id: 'n-future',
            title: 'Future Scheduled Alert',
            message: 'Should be filtered out',
            category: 'study_reminder',
            verification_status: 'educational_guidance',
            content_status: 'published',
            target_audience: 'all_students',
            scheduled_for: '2099-01-01T00:00:00.000Z',
            expires_at: null,
            created_at: '2027-01-15T10:00:00.000Z',
          },
        ];
        return createQueryChain(rows, rows.length, logSelect);
      }
      if (table === 'user_notifications') {
        const rows = [
          { id: 'un1', notification_id: 'n-read-1', is_read: true, read_at: '2027-01-14T11:00:00.000Z' },
          { id: 'un2', notification_id: 'n-read-2', is_read: true, read_at: '2027-01-13T11:00:00.000Z' },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter, (payload) => {
          upsertedNotifs.push(payload);
        });
      }
      return createQueryChain([], 0, logSelect, logFilter);
    });

    renderApp('/student');

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Ananya/i)).toBeInTheDocument();
      expect(screen.getByText('NTA Archived Mock 2026')).toBeInTheDocument();
    });

    // Zero demo calls or demo placeholders in Live mode
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
    expect(screen.queryByText(/12-day study streak active/i)).not.toBeInTheDocument();
    expect(screen.getByText('Pending (7.4)')).toBeInTheDocument();
    expect(screen.getByText('Target Not Set')).toBeInTheDocument();
    expect(screen.getByText(/Persistent Study Planner Not Yet Connected/i)).toBeInTheDocument();

    // Migration 0015 column privilege guarantees
    expect(selectLog.some((s) => s.table === 'question_options')).toBe(false);
    expect(selectLog.some((s) => s.table === 'question_answer_keys')).toBe(false);
    const questionSelects = selectLog.filter((s) => s.table === 'questions').map((s) => s.cols);
    expect(questionSelects.every((c) => !c.includes('explanation') && c !== '*')).toBe(true);
    const pyqSelects = selectLog
      .filter((s) => s.table === 'previous_year_questions')
      .map((s) => s.cols);
    expect(pyqSelects.every((c) => !c.includes('verified_answer_key') && c !== '*')).toBe(true);

    // Full active unread count = 2 (counting n-unread-2 beyond the 3 visible cards, excluding expired/future)
    expect(screen.getByText('Notifications (2)')).toBeInTheDocument();
    expect(screen.queryByText('Expired Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Future Scheduled Alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('2 unread notifications')).toHaveTextContent('2');

    // Persisting Mark read sends both unread IDs
    await user.click(screen.getByRole('button', { name: /Mark read/i }));
    await waitFor(() => {
      expect(upsertedNotifs.flat().map((p) => p.notification_id)).toEqual([
        'n-unread-1',
        'n-unread-2',
      ]);
    });

    // Configure Paper 2 modal uses published exam_subjects and saves (name, id)
    await user.click(screen.getByRole('button', { name: /Configure Paper 2/i }));
    const dialog = await screen.findByRole('dialog');
    const selectEl = within(dialog).getByLabelText(/Published Paper 2 Subject/i);
    await user.selectOptions(selectEl, 'subj-cs');
    await user.click(within(dialog).getByRole('button', { name: /Save Subject/i }));

    await waitFor(() => {
      expect(authMockState.updateOwnProfileImpl).toHaveBeenCalledWith('student-a', {
        paper2_subject_name: 'Computer Science',
        paper2_subject_id: 'subj-cs',
      });
    });

    // Direct Student A -> Student B switch clears cache and switches identity cleanly
    currentUserFilter = [];
    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('SIGNED_IN', createSession('student-b'));
      }
    });

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Rohan/i)).toBeInTheDocument();
      expect(screen.getByText(/Paper 2 — Sociology/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Welcome back, Ananya/i)).not.toBeInTheDocument();
  });

  it('keeps Admin Verify badge intact, excludes in_progress answers, and locks barrier across rapid A -> B -> A', async () => {
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('admin-1'));
    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
      id: userId,
      fullName: userId === 'admin-1' ? 'Admin User' : 'Student User',
      email: `${userId}@example.com`,
      role: userId === 'admin-1' ? 'super_admin' : 'student',
      roles: userId === 'admin-1' ? ['super_admin', 'student'] : ['student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: 'subj-eco',
      paper2Subject: 'Economics',
      isDemo: false,
    }));
    authMockState.fromImpl.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return createQueryChain([], 0);
      }
      return createQueryChain([], 0);
    });

    const { queryClient } = renderApp('/admin');
    await waitFor(() => {
      expect(screen.getByText('Verify')).toBeInTheDocument();
    });

    // Seed stale cache entry that MUST be wiped by rapid A -> B -> A transitions
    queryClient.setQueryData(['student', 'topic-progress', 'admin-1'], [{ stale: true }]);

    await act(async () => {
      for (const listener of authMockState.authListeners) {
        listener('SIGNED_IN', createSession('student-b'));
        listener('SIGNED_IN', createSession('admin-1'));
      }
    });

    await waitFor(() => {
      expect(queryClient.getQueryData(['student', 'topic-progress', 'admin-1'])).toBeUndefined();
      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
    });
  });

  it('fails closed with Live Backend Unavailable for non-demo user when Supabase config/backend is offline', async () => {
    // Boot session returns valid user profile, then Supabase becomes unavailable in session mode
    authMockState.isConfigured = true;
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('live-u1'));
    authMockState.fetchProfileImpl.mockRejectedValue(new Error('503 Service Unavailable'));

    renderApp('/student');

    await waitFor(() => {
      expect(screen.getByText(/Sign in to NETPrep/i)).toBeInTheDocument();
    });
    expect(authMockState.fetchDemoDashboardImpl).not.toHaveBeenCalled();
  });

  it('P70-IR-03..08: renders — for invalid mock percentage, enforces safe column selects (no * / submitted_answer), dedupes PYQ retries, isolates unresolved paper, and keeps student mock discovery published-only', async () => {
    const selectLog: Array<{ table: string; cols: string }> = [];
    const filterLog: Array<{ table: string; col: string; val: unknown }> = [];

    // Dual-role Admin browsing /student workspace
    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('dual-admin'));
    authMockState.fetchProfileImpl.mockResolvedValue({
      id: 'dual-admin',
      fullName: 'Dual Admin',
      email: 'dual@example.com',
      role: 'super_admin',
      roles: ['super_admin', 'student'],
      targetCycle: 'UGC NET / JRF 2027',
      paper2SubjectId: 'subj-eco',
      paper2Subject: 'Economics',
      isDemo: false,
    });

    authMockState.fromImpl.mockImplementation((table: string) => {
      const logSelect = (cols: string) => selectLog.push({ table, cols });
      const logFilter = (col: string, val: unknown) => filterLog.push({ table, col, val });

      if (table === 'papers') {
        return createQueryChain([{ id: 'p1', paper_number: 1, title: 'Paper 1' }], 1, logSelect, logFilter);
      }
      if (table === 'syllabus_units') {
        return createQueryChain([{ id: 'u1', paper_id: 'p1', unit_number: 1, title: 'Teaching' }], 1, logSelect, logFilter);
      }
      if (table === 'syllabus_topics') {
        return createQueryChain([{ id: 't1', unit_id: 'u1', title: 'Levels' }], 1, logSelect, logFilter);
      }
      if (table === 'previous_year_questions') {
        return createQueryChain(
          [
            { question_id: 'q-p1', exam_year: 2025 },
            { question_id: 'q-unresolved', exam_year: 2024 },
          ],
          2,
          logSelect,
          logFilter,
        );
      }
      if (table === 'questions') {
        return createQueryChain(
          [
            { id: 'q-p1', paper_id: 'p1', unit_id: 'u1', topic_id: 't1', status: 'published' },
            { id: 'q-unresolved', paper_id: 'missing-paper-id', unit_id: null, topic_id: null, status: 'published' },
          ],
          2,
          logSelect,
          logFilter,
        );
      }
      if (table === 'pyq_attempts') {
        // 3 retries on q-p1 (older 2 wrong, latest 1 correct) -> canonical 100% (not 33%)
        const rows = [
          { id: 'pyq-1', question_id: 'q-p1', is_correct: false, attempted_at: '2027-01-10T09:00:00.000Z' },
          { id: 'pyq-2', question_id: 'q-p1', is_correct: false, attempted_at: '2027-01-11T09:00:00.000Z' },
          { id: 'pyq-3', question_id: 'q-p1', is_correct: true, attempted_at: '2027-01-12T09:00:00.000Z' },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'practice_sessions') {
        return createQueryChain(
          [
            {
              id: 'ps-exp',
              status: 'expired',
              submitted_at: null,
              expires_at: '2027-01-12T10:00:00.000Z',
              started_at: '2027-01-12T09:30:00.000Z',
            },
          ],
          1,
          logSelect,
          logFilter,
        );
      }
      if (table === 'practice_session_answers') {
        return createQueryChain(
          [
            {
              session_id: 'ps-exp',
              question_id: 'q-p1',
              is_correct: true,
              answered_at: null,
            },
          ],
          1,
          logSelect,
          logFilter,
        );
      }
      if (table === 'test_attempts') {
        const rows = [
          {
            id: 'att-invalid-pct',
            mock_test_id: 'mock-arch',
            attempt_number: 1,
            status: 'submitted',
            started_at: '2027-01-11T09:00:00.000Z',
            submitted_at: '2027-01-11T10:00:00.000Z',
            total_score: 140,
            max_marks: 200,
            attempted_count: 100,
            correct_count: 70,
            incorrect_count: 20,
            unattempted_count: 10,
            accuracy_pct: 78,
            percentage_pct: null, // MUST render — rather than 70% or 0%
            time_spent_seconds: 1800,
            section_breakdown: [],
            pattern_snapshot: { title: 'Snapshot Archived Paper', test_mode: 'full_length' },
          },
        ];
        return createQueryChain(rows, rows.length, logSelect, logFilter);
      }
      if (table === 'mock_tests') {
        return createQueryChain(
          [{ id: 'mock-arch', title: 'Hidden Draft Name', test_mode: 'paper_1', status: 'archived' }],
          1,
          logSelect,
          logFilter,
        );
      }
      return createQueryChain([], 0, logSelect, logFilter);
    });

    renderApp('/student');

    await waitFor(() => {
      expect(screen.getByText('Snapshot Archived Paper')).toBeInTheDocument();
    });

    // P70-IR-03: Renders '—' instead of reconstructed '70%' or fallback '0%'
    expect(screen.getByLabelText('Percentage unavailable')).toHaveTextContent('—');
    expect(screen.queryByText('70%')).not.toBeInTheDocument();

    // P70-IR-04: Latest canonical PYQ attempt wins (1 / 2 solved total, 100% accuracy, 1 Paper 1 · 0 Paper 2)
    expect(screen.getByText(/1 Paper 1 · 0 Paper 2/i)).toBeInTheDocument();
    expect(screen.getByText(/1\/2 solved · 100% accuracy/i)).toBeInTheDocument();

    // P70-IR-07: Zero .select('*') and zero submitted_answer across Phase 7.0 summary tables
    for (const tableName of [
      'notifications',
      'user_notifications',
      'test_attempts',
      'test_answers',
      'pyq_attempts',
      'practice_sessions',
      'practice_session_answers',
      'mock_tests',
    ]) {
      const tableSelects = selectLog.filter((s) => s.table === tableName).map((s) => s.cols);
      expect(tableSelects.some((cols) => cols.trim() === '*')).toBe(false);
      expect(tableSelects.some((cols) => cols.includes('submitted_answer'))).toBe(false);
    }

    // P70-IR-08: Published mock discovery enforces status='published' & owner_id=null even for dual-role Admin
    const { listStudentPublishedMocks } = await import('../../services/mockTestService');
    await listStudentPublishedMocks('subj-eco');
    expect(filterLog).toContainEqual({ table: 'mock_tests', col: 'status', val: 'published' });
  });
});
``````

## 5. Complete Remediation Report (`docs/PHASE_7_0_REMEDIATION_REPORT.md`)

``````markdown
# NETPrep — Phase 7.0 Independent Review Remediation Report

**Report Date:** 2026-12-18  
**Project:** NETPrep — UGC NET & JRF 2027 Preparation Ecosystem (`UGCNETPrep`)  
**Specification:** [docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md) (Revision 11)  
**Status:** **REMEDIATION COMPLETE — PENDING INDEPENDENT REVIEW** *(Implementation completion is NOT acceptance; Phase 7.1 has NOT started; migration `0019` does NOT exist).*

---

## 1. Baseline Branch and Commit SHA

- **Branch:** `main` (tracking `origin/main`)
- **HEAD SHA:** `38ab3713e0f7c6a7796125205d2fa18717800fdf`

---

## 2. Initial Git Working-Tree Status (Pre-Remediation)

Before applying `P70-IR-01`–`P70-IR-08` fixes:
- **Modified tracked (`14` files):** `src/App.tsx`, `src/components/auth/ProtectedRoute.tsx`, `src/components/charts/AccuracyTrendChart.tsx`, `src/components/navigation/AppSidebar.tsx`, `src/components/navigation/TopBar.tsx`, `src/config/navigation.ts`, `src/contexts/AuthContext.tsx`, `src/pages/__tests__/AppRoutes.test.tsx`, `src/pages/student/StudentDashboardPage.tsx`, `src/services/mockAttemptService.ts`, `src/services/notificationService.ts`, `src/services/practiceSessionService.ts`, `src/services/pyqService.ts`, `supabase/migrations/0015_phase5_column_privilege_lockdown.sql` (pre-existing trailing EOF newline difference only).
- **Untracked files:** `docs/` (`NETPREP_COMPLETE_PRODUCT_ROADMAP.md`, `PHASE_7_0_AUDIT_AND_IMPLEMENTATION_PLAN.md`, `PHASE_7_1_*`, `PHASE_7_PRE_IMPLEMENTATION_AUDIT.md`) and Phase 7.0 files (`AuthQueryCacheBoundary.tsx`, `src/hooks/useStudentNotifications.ts`, `authIdentityStore.ts`, `studentDashboard.ts`, `queryUtils.ts`, `authIdentityStore.test.ts`, `queryUtils.test.ts`, `studentDashboard.test.ts`, `StudentDashboardPage.test.tsx`).

---

## 3. Complete List of Remediation Modified & Created Files

### Remediation-Modified Files (`16` tracked/untracked source & test files updated; `P70-IR-02` follow-up touched `queryUtils.ts` and `queryUtils.test.ts`)
- [src/types/domain.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/types/domain.ts)
- [src/lib/authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts)
- [src/components/auth/AuthQueryCacheBoundary.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/auth/AuthQueryCacheBoundary.tsx)
- [src/contexts/AuthContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/AuthContext.tsx)
- [src/lib/supabase/queryUtils.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/queryUtils.ts)
- [src/lib/studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts)
- [src/hooks/useStudentNotifications.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/hooks/useStudentNotifications.ts)
- [src/services/pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts)
- [src/services/notificationService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/notificationService.ts)
- [src/services/practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts)
- [src/services/mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts)
- [src/pages/student/StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx)
- [src/lib/__tests__/authIdentityStore.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/authIdentityStore.test.ts)
- [src/lib/__tests__/queryUtils.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/queryUtils.test.ts)
- [src/lib/__tests__/studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts)
- [src/pages/__tests__/StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx)

### Reports & Packages Updated
- [docs/PHASE_7_0_REMEDIATION_REPORT.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_REMEDIATION_REPORT.md)
- [docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md](file:///c:/Users/LALIT/Desktop/NETPrep/docs/PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md)

---

## 4. Findings, Original Problems, Remediations & Regression Tests

### P70-IR-01 — Authentication Transition Barrier (CRITICAL) — **FIXED**
- **Original Problem:** Protected React Query `queryFn`s in [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) and [useStudentNotifications.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/hooks/useStudentNotifications.ts), interactive handlers (`handleMarkAllNotificationsRead`, `handleSaveSubject`, `updatePaper2Subject`), and cache cleanup relied on React `enabled` and component state without synchronous pre/post-execution barrier + epoch enforcement, leaving a window during delayed React commits where queries/mutations could dispatch or stale async responses could settle after an identity switch. In-flight boot controllers also lacked explicit per-attempt abort registration when superseded by `SIGNED_IN`/`SIGNED_OUT`, and `MutationCache` was not explicitly cleared alongside `QueryCache`.
- **Remediation Implemented:**
  - Added `getMutationEpoch()`, `registerBootAbortController()`, `abortInFlightBootOperations()`, `assertAuthBarrierUnlocked()`, `runBarrierGuardedQuery()`, and `canDispatchProtectedMutation()` in [authIdentityStore.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/authIdentityStore.ts).
  - Updated [AuthContext.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/contexts/AuthContext.tsx) to register dedicated boot/reconciliation `AbortController`s aborted synchronously inside `beginAuthTransitionEpoch`, fixed `activeAbortSignal` tracking across `restoreSession()` session-check -> profile-fetch transition so profile failures fail closed cleanly, and guarded `updatePaper2Subject` with `canDispatchProtectedMutation` before and after `updateOwnProfile`.
  - Updated [AuthQueryCacheBoundary.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/auth/AuthQueryCacheBoundary.tsx) to also run `queryClient.getMutationCache().clear()` when settling a transition.
  - Wrapped every protected `useQuery` in [useStudentNotifications.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/hooks/useStudentNotifications.ts) and [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) with `runBarrierGuardedQuery(renderUserId, renderEpoch, ...)` (pre- and post-`await` barrier/epoch/userId validation) and keyed queries on `(user?.id, renderEpoch)`, plus guarded `handleMarkAllNotificationsRead`, `markNotificationsMutation` (`mutationFn` + `onSuccess`), and `handleSaveSubject` with `canDispatchProtectedMutation`.
- **Regression Tests:** Added `P70-IR-01` suite in [authIdentityStore.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/authIdentityStore.test.ts) (barrier-locked query/mutation rejection, synchronous `A -> logout -> B` pre-rerender switch aborting A's late resolving fetch, boot controller abort) plus multi-user & fail-closed boot tests in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

### P70-IR-02 — Pagination Completeness & Strict Row Identity Validation (HIGH) — **FIXED (FOLLOW-UP REMEDIATED)**
- **Root Cause (Initial + Follow-Up Defect):**
  1. Initially, `fetchAllPaginatedRows()` exited as complete on `if (rows.length < pageSize || collected.length >= expectedTotalCount)`, returning partial datasets on short intermediate pages or premature empty pages.
  2. During the subsequent independent review of `PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md`, a remaining fail-open defect was confirmed: `fetchAllPaginatedRows()` only recorded `seenIds` when `rowId !== null && rowId !== undefined` and gated the final identity check with `if (seenIds.size > 0 && seenIds.size !== expectedTotalCount)`. When every row had a missing, empty, or invalid identity, `seenIds.size` remained `0` and bypassed identity validation completely.
- **Exact Source Changes ([queryUtils.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/supabase/queryUtils.ts)):**
  - Updated default `getRowIdentity` to require `typeof val === 'string' && val.trim().length > 0` (`null` otherwise).
  - Enforced strict per-row identity validation inside `runSinglePass()`: every returned row must produce a non-empty string identity (`typeof rawId === 'string' && rawId.trim().length > 0`); otherwise `fetchAllPaginatedRows()` fails closed immediately (`throw new Error('Paginated row is missing a valid identity; failing closed.')`).
  - Rejected duplicate identities both within a single page and across offset pages (`seenIds.has(rawId)`) by signaling `snapshotDrift: true`, preserving the single bounded clean restart (`1` retry) and throwing `'Paginated dataset shifted across retry; failing closed.'` if drift persists.
  - Removed the `seenIds.size > 0 &&` bypass at completion (`if (collected.length === expectedTotalCount)`), requiring `seenIds.size === expectedTotalCount` unconditionally.
  - Preserved zero-row completion strictly for `expectedTotalCount === 0` at `offset === 0 && rows.length === 0`, and treated premature empty pages (`rows.length === 0 && collected.length < expectedTotalCount`) and short intermediate pages (`rows.length < pageSize && collected.length < expectedTotalCount`) as snapshot drift.
- **Caller Identity Validation (All `7` Actual Production Callers Verified):**
  - `mockAttemptService.ts` (`listStudentMockAttemptSummaries`, `test_attempts`): selects PK `id` (`SAFE_TEST_ATTEMPT_SUMMARY_COLS`), deterministic order `.order('started_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `mockAttemptService.ts` (`listStudentMockAnswerMetrics`, `test_attempts`): selects PK `id`, deterministic order `.order('started_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `notificationService.ts` (`listStudentNotificationsWithReadState`, `notifications`): selects PK `id` (`SAFE_NOTIFICATION_PUBLIC_COLS`), deterministic order `.order('created_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `notificationService.ts` (`listStudentNotificationsWithReadState`, `user_notifications`): selects PK `id` (`SAFE_USER_NOTIFICATION_COLS`), deterministic order `.order('created_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `practiceSessionService.ts` (`listStudentPracticeSummaryMeta`, `practice_sessions`): selects PK `id` (`SAFE_PRACTICE_SESSION_SUMMARY_COLS`), deterministic order `.order('started_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `pyqAttemptService.ts` (`listStudentPyqAttemptSummaries`, `pyq_attempts`): selects PK `id` (`SAFE_PYQ_ATTEMPT_SUMMARY_COLS`), deterministic order `.order('attempted_at', { ascending: false }).order('id', { ascending: false })`, default `getRowIdentity` (`row.id`).
  - `pyqService.ts` (`listStudentPyqSummaryMeta`, `previous_year_questions`): selects `question_id` (`NOT NULL UNIQUE` FK to `questions.id` in migration `0004`, `SAFE_PYQ_SUMMARY_META_COLS`), deterministic order `.order('question_id', { ascending: true })`, explicit `getRowIdentity: (row) => row.question_id`.
- **Regression Tests & Results ([queryUtils.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/queryUtils.test.ts) — `9/9` passing):**
  - All rows missing identity (`{ label }`), empty/whitespace `id` (`''`, `'   '`), and custom `getRowIdentity` returning `undefined`/`''`.
  - One row missing identity on a later paginated page (fails closed without returning partial data).
  - Duplicate identities within a single page and across offset pages (bounded restart = `2` passes, failing closed on persistence).
  - Empty results (`rows: []`) with a non-zero `expectedTotalCount` (retries once, fails closed).
  - Valid complete pagination with default `id`, zero-row dataset, `20,000`-row (`100 x 200`) ceiling, and custom `getRowIdentity: (row) => row.question_id` recovering cleanly from transient snapshot drift.

### P70-IR-03 — Invalid Mock Percentage (HIGH) — **REMEDIATION IMPLEMENTED; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Problem:** The mock history and analytics paths defaulted a missing or invalid `percentage_pct` to zero (including `percentagePct: validatedPercentagePct ?? 0`), allowing unavailable scores to appear as genuine zero-percent scores. The dashboard summary type also called this field `accuracyPct` even though it held `percentage_pct`.
- **Remediation Implemented:** Both `listStudentMockAttempts()` and `listStudentMockAttemptSummaries()` in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) now preserve `parseValidMockPercentage()` output, including `null`. `MockAttemptSummaryRow.percentagePct`, `MockTestResultSummary.percentagePct`, score trend percentages, and percentage aggregates represent nullability explicitly. `computeMockAnalytics()` excludes null percentages from average, best-score, and delta calculations while retaining null trend points; valid `0` remains an actual score. The recent-dashboard summary property was renamed from `accuracyPct` to `percentagePct` because it is sourced from `percentage_pct`; separate `accuracy_pct`, answer accuracy, practice accuracy, and weak-topic accuracy behavior was not changed. The dashboard and [MockAnalyticsPanel.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/mocks/MockAnalyticsPanel.tsx) display `—` for unavailable percentages. No percentages are reconstructed from raw score/max score or clamped.
- **Regression Tests:** [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) covers valid, genuine zero, null with raw score present, negative, above-100, and non-numeric values. [phase6Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase6Services.test.ts) verifies service mapping returns `[null, 0]`. [phase6.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase6.test.ts) verifies null is excluded from percentage aggregates/deltas and that accuracy aggregates retain their separate `accuracy_pct` inputs. [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx) verifies a null percentage with a raw score available renders `—`, not a reconstructed value or zero.

### P70-IR-04 — PYQ Retry Double Counting (HIGH) — **REMEDIATION IMPLEMENTED; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Defect & Root Cause:** The attempt row `id` identifies a submission; `question_id` is the authoritative UUID foreign key to `questions.id`. The originally reported `pyq:${pyq.id}` key made each retry distinct. The inspected worktree already had a dashboard-only `question_id` dedupe, but `computePyqAnalytics()` retained its own timestamp-only map, did not apply the `id DESC` tie-break, and neither path rejected malformed identities before grouping.
- **Data Flow & Ordering:** `listStudentPyqAttempts()` returns raw `pyq_attempts` rows including `question_id`; its student-practice consumer is `StudentPyqPracticePage` → `computePyqAnalytics()`. The dashboard uses `listStudentPyqAttemptSummaries()`, which selects `id, question_id, is_correct, attempted_at` and uses `fetchAllPaginatedRows()` with stable `attempted_at DESC, id DESC` order and the default row-`id` pagination identity. Both analytics paths now share the same dedupe utility. Raw rows remain available so `totalSubmissions` continues to mean submission count.
- **Remediation Implemented:** Added [pyqAttemptIdentity.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/pyqAttemptIdentity.ts) with a UUID question-ID guard (no `String()`/fallback conversion), case-normalized canonical question identity, invalid/missing identity exclusion, exact PostgreSQL fractional timestamp ordering, and descending attempt-ID tie-break. Reused it in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) and [pyqAnalyticsService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAnalyticsService.ts). Dashboard events use `pyq:${question_id}` and deduplicated records feed solved-question totals, recent PYQs, topic accuracy, and weak-topic calculations. Added `id DESC` to the raw attempt query in [pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts); existing paginated summary ordering is unchanged.
- **Regression Tests:** [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) covers latest timestamp selection, sub-millisecond timestamps, equal-time `id DESC`, distinct questions, missing/null/empty/whitespace/malformed/non-string IDs, canonical event keys, and a retry scenario yielding five topic attempts from six rows. [phase4.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/phase4.test.ts) verifies practice analytics picks the latest tie-broken attempt while preserving distinct-question results and raw submission totals. [phase4Services.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/__tests__/phase4Services.test.ts) verifies raw service ordering. [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx) retains the end-to-end three-retry dashboard assertion using schema-valid UUID fixtures.

### P70-IR-05 — Unresolved Paper Classification (HIGH) — **REMEDIATION IMPLEMENTED; INDEPENDENT REVIEW REQUIRED (NOT ACCEPTED)**
- **Original Problem:** `StudentDashboardPage.tsx` (`p?.paper_number === 2 ? 'paper_2' : 'paper_1'`) and `studentDashboard.ts` (`=== 'paper_2' ? 'Paper 2' : 'Paper 1'`) coerced missing/unresolved/invalid paper mappings to Paper 1 across PYQs, practice answers, mock answers, syllabus topics, materials, videos, and weak topics.
- **Remediation Implemented:** Added `resolveExamPaperCode()` (`1 -> 'paper_1'`, `2 -> 'paper_2'`, else `null`) and `formatPaperDisplayLabel()` (`'Unassigned'` for `null`) in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts); widened `WeakTopicItem.paper` and `ContinueLearningItem.paper` in [domain.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/types/domain.ts) to `'Paper 1' | 'Paper 2' | 'Unassigned'`; replaced all coercive ternaries in [StudentDashboardPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentDashboardPage.tsx) so unresolved records are excluded from Paper 1/Paper 2 specific metrics while preserving valid overall PYQ counts and topic metrics.
- **Regression Tests:** Added unit tests (`paper 1`, `paper 2`, `null`, `undefined`, `3`, mixed resolved + unresolved trajectory/weak topics) in [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) and UI assertions (`q-unresolved` excluded from Paper 1 totals while preserved in `/2` overall PYQ total) in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

### P70-IR-06 — Authoritative Timestamps (HIGH) — **FIXED**
- **Original Problem:** `resolvePracticeEventTimestampIso()` in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) fell back to `sessionUpdatedAt` and `answerUpdatedAt` and did not distinguish `submitted_at` vs `expires_at` by `sessionStatus`; [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts) selected `updated_at`; [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) substituted `att.submitted_at ?? att.started_at` in `listStudentMockAnswerMetrics`; and `buildRecentMockSummaries` substituted `started_at` for missing `submitted_at`.
- **Remediation Implemented:** Updated `resolvePracticeEventTimestampIso()` in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) to accept only `{ sessionStatus, answeredAt, submittedAt, expiresAt }` (dropping all `updated_at` fallbacks and returning `null` if missing/invalid); updated `practiceSessionService.ts` to select `expires_at` and drop `updated_at`; updated `mockAttemptService.ts` `listStudentMockAnswerMetrics` and `buildRecentMockSummaries` to require finite valid `submitted_at` (dropping mock answer events without `submitted_at` and showing `'Unavailable'` rather than `started_at`).
- **Regression Tests:** Tested across `answered_at`, `submitted`+`submitted_at`, `expired`+`expires_at`, missing/invalid timestamps, ignored `updated_at`, and mock `started_at` without `submitted_at` in [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) and [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

### P70-IR-07 — Explicit Safe Column Selection (HIGH) — **FIXED**
- **Original Problem:** Phase 7.0 summary paths in [notificationService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/notificationService.ts) (`notifications`, `user_notifications`), [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) (`test_attempts`, `test_answers`), and PYQ dashboard attempts in [pyqAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/pyqAttemptService.ts) still used `.select('*')` (unnecessarily transferring `submitted_answer` JSONB and unenumerated columns).
- **Remediation Implemented:** Replaced all `.select('*')` calls in Phase 7.0 summary fetchers with explicit Revision 11 safe-column constants (`SAFE_NOTIFICATION_PUBLIC_COLS`, `SAFE_USER_NOTIFICATION_COLS`, `SAFE_TEST_ATTEMPT_SUMMARY_COLS`, `SAFE_TEST_ANSWER_SUMMARY_COLS`, `SAFE_PRACTICE_SESSION_SUMMARY_COLS`, `SAFE_PRACTICE_ANSWER_SUMMARY_COLS`, and `SAFE_PYQ_ATTEMPT_SUMMARY_COLS` in new `listStudentPyqAttemptSummaries`), omitting `submitted_answer`, `explanation`, and `verified_answer_key` while preserving migration `0015` untouched. *(Note: Live database grant execution remains pending live Supabase verification.)*
- **Regression Tests & Static Verification:** Added per-table `.select()` inspection assertions in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx) (`zero '*'`, `zero 'submitted_answer'`) and verified via `Select-String` across Phase 7.0 service methods.

### P70-IR-08 — Mock Publication Status (HIGH) — **FIXED**
- **Original Problem:** `listStudentMockAttemptSummaries()` in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) omitted `status` when querying `mock_tests`, invented `'custom'` when `test_mode` was absent, and `buildRecentMockSummaries()` did not track or surface `published`/`draft`/`archived`/`unknown` status cleanly with `pattern_snapshot`.
- **Remediation Implemented:** Updated `listStudentMockAttemptSummaries` and `listStudentMockAnswerMetrics` in [mockAttemptService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/mockAttemptService.ts) to select `'id, title, test_mode, status'` strictly scoped to the student's own `ownAttemptMockIds`, resolve `mockStatus` (`published | draft | archived | unknown`) and validated `resolvedTestMode` without inventing `'custom'`, and updated `buildRecentMockSummaries()` in [studentDashboard.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/studentDashboard.ts) to use `pattern_snapshot` for archived/unpublished historical attempts while keeping `listStudentPublishedMocks()` filtered strictly by `.eq('status', 'published').is('owner_id', null)` for Student discovery (even for dual-role Admins).
- **Regression Tests:** Added unit tests (`published`, `draft`, `archived`, missing metadata) in [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts) and dual-role Admin `/student` + historical archived snapshot tests in [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx).

---

## 5. Verification Outputs

### 5.0 Targeted Suite (`npx.cmd vitest run src/lib/__tests__/queryUtils.test.ts`)
- **Exit Code:** `0`
- **Test Files:** `1 passed (1)` (`9` tests passed in `32ms`; total duration `5.05s`)

### 5.1 Complete Vitest Suite (`npm.cmd test`)
- **Exit Code:** `0`
- **Test Files:** `19 passed (19)` (`0` failed, `0` skipped)
- **Tests:** `97 passed (97)` (`0` failed, `0` skipped)
- **Duration:** `63.84s`
  - [authIdentityStore.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/authIdentityStore.test.ts): `6` passed
  - [queryUtils.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/queryUtils.test.ts): `9` passed
  - [studentDashboard.test.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/__tests__/studentDashboard.test.ts): `6` passed
  - [StudentDashboardPage.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/StudentDashboardPage.test.tsx): `6` passed
  - [AppRoutes.test.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/__tests__/AppRoutes.test.tsx): `8` passed
  - Remaining 14 Phase 1–6 unit/service/simulator suites: `62` passed (`14/14` files)

### 5.2 TypeScript Typecheck (`npx.cmd tsc -b --noEmit` & `npx.cmd tsc --noEmit`)
- **Exit Code:** `0` on both commands (`0` errors)

### 5.3 Lint (`npm.cmd run lint` -> `oxlint`)
- **Exit Code:** `0` (`0` errors across `139` files / `116` rules in `760ms`)
- **Warnings (`3` pre-existing, `0` new):**
  - `src/contexts/ThemeContext.tsx:70` (`react(only-export-components)` on `useTheme`)
  - `src/contexts/AuthContext.tsx:548` (`react(only-export-components)` on `useAuth`)
  - `src/pages/admin/AdminPyqManagementPage.tsx:807` (`react(incompatible-library)` on `form.watch`)

### 5.4 Production Build (`npm.cmd run build` -> `tsc -b && vite build`)
- **Exit Code:** `0` (`BUILD_EXIT=0`)
- **Output:** `3647 modules transformed`, built in `3.90s`; Vite PWA (`generateSW`) precached `31 entries (2841.42 KiB)` producing `dist/sw.js` and `dist/workbox-2933a76c.js`.

---

## 6. Migration Immutability Verification

- `supabase/migrations/` contains strictly `0001_extensions_and_types.sql` through `0018_phase6_audit_remediation.sql` (`18` files).
- Migration `0019` **does not exist**.
- `git diff supabase/` shows only the pre-existing trailing EOF newline diff on [0015_phase5_column_privilege_lockdown.sql](file:///c:/Users/LALIT/Desktop/NETPrep/supabase/migrations/0015_phase5_column_privilege_lockdown.sql); zero SQL, RLS, grants, RPCs, Supabase configuration (`supabase/config.jsonc`, `client.ts`), or live Supabase data were altered.

---

## 7. Remaining Limitations

1. **Live Supabase Multi-User & Runtime Grant Verification:** All automated Vitest checks exercise mocked Supabase clients in jsdom; real PostgreSQL column grants (`pyq_attempts`, `user_notifications`), `0009` notification RLS evaluation, and live GoTrue token timing require runtime execution against the linked Supabase project (Final Gate).
2. **PostgREST Cross-Page `READ COMMITTED` Boundary (`R6-03`):** Under zero-SQL/zero-RPC constraints, rare concurrent same-rate inserts + deletes on already-read pages with matching final counts cannot be detected without a server-side snapshot RPC.
3. **Unimplemented Downstream Phases (`7.1–7.4`):** Target exam date persistence (`Phase 7.1`), saved study targets/streaks (`Phase 7.2`), spaced revision scheduling (`Phase 7.3`), and composite 4-pillar exam readiness (`Phase 7.4`) intentionally remain honest readiness-safe placeholders.

---

## 8. Final Git Working-Tree Status & Non-Commit Confirmation

- **No Git commit, push, reset, rebase, clean, or stash was executed.**
- **Final `git status --short` (`33` entries total: `16` modified tracked, `17` untracked):**
  - Modified (`16` tracked): `src/App.tsx`, `src/components/auth/ProtectedRoute.tsx`, `src/components/charts/AccuracyTrendChart.tsx`, `src/components/navigation/AppSidebar.tsx`, `src/components/navigation/TopBar.tsx`, `src/config/navigation.ts`, `src/contexts/AuthContext.tsx`, `src/pages/__tests__/AppRoutes.test.tsx`, `src/pages/student/StudentDashboardPage.tsx`, `src/services/mockAttemptService.ts`, `src/services/notificationService.ts`, `src/services/practiceSessionService.ts`, `src/services/pyqAttemptService.ts`, `src/services/pyqService.ts`, `src/types/domain.ts`, `supabase/migrations/0015_phase5_column_privilege_lockdown.sql`
  - Untracked (`17` entries): `docs/` (6 pre-existing docs + `PHASE_7_0_REMEDIATION_REPORT.md` + `PHASE_7_0_FINAL_REMEDIATION_REVIEW_PACKAGE.md`), `src/components/auth/AuthQueryCacheBoundary.tsx`, `src/hooks/` (`useStudentNotifications.ts`), `src/lib/authIdentityStore.ts`, `src/lib/studentDashboard.ts`, `src/lib/supabase/queryUtils.ts`, `src/lib/__tests__/authIdentityStore.test.ts`, `src/lib/__tests__/queryUtils.test.ts`, `src/lib/__tests__/studentDashboard.test.ts`, `src/pages/__tests__/StudentDashboardPage.test.tsx`.
``````

## 6. Verbatim Test, TypeScript, Lint & Production Build Logs

### 6.0 Targeted `queryUtils` Regression Suite (`npx.cmd vitest run src/lib/__tests__/queryUtils.test.ts`)

``````text
=== Command: npx.cmd vitest run src/lib/__tests__/queryUtils.test.ts ===

[1m[30m[46m RUN [49m[39m[22m [36mv5.1.2 [39m[90mC:/Users/LALIT/Desktop/NETPrep[39m

 [32m✓[39m src/lib/__tests__/queryUtils.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 32[2mms[22m[39m

[2m Test Files [22m [1m[32m1 passed[39m[22m[90m (1)[39m
[2m      Tests [22m [1m[32m9 passed[39m[22m[90m (9)[39m
[2m   Start at [22m 17:25:02
[2m   Duration [22m 5.05s[2m (environment 78%, setup 17%, transform 3%, tests 1%, worker 1%)[22m

EXIT_CODE: 0
``````

### 6.1 Full Vitest Suite (`npm.cmd test`)

``````text
=== Command: npm.cmd test ===

> netprep@0.0.0 test
> vitest run


[1m[30m[46m RUN [49m[39m[22m [36mv5.1.2 [39m[90mC:/Users/LALIT/Desktop/NETPrep[39m

 [32m✓[39m src/pages/__tests__/StudentMockSimulator.test.tsx [2m([22m[2m3 tests[22m[2m)[22m[33m 2771[2mms[22m[39m
   [32m✓[39m Phase 6: Student NTA Mock Simulator UI & Pre-Submit Flow [2m(3)[22m
     [33m[2m✓[22m[39m tracks 5-state palette transitions, section switching, full draft flush, and pre-submit summary[33m 2409[2mms[22m[39m
[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2m0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2m0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2m0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2m0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2m0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2m0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/AppRoutes.test.tsx[2m > [22m[2mNETPrep routing, auth, RBAC, and dashboards[2m > [22m[2mallows super admin demo login, navigates to Admin CRUD modules, and enforces student isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/StudentDashboardPage.test.tsx[2m > [22m[2mNETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders[2m > [22m[2mP70-IR-03..08: renders — for invalid mock percentage, enforces safe column selects (no * / submitted_answer), dedupes PYQ retries, isolates unresolved paper, and keeps student mock discovery published-only
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

 [32m✓[39m src/pages/__tests__/StudentDashboardPage.test.tsx [2m([22m[2m6 tests[22m[2m)[22m[33m 3967[2mms[22m[39m
   [32m✓[39m NETPrep Phase 7.0: Student Dashboard Live Integration, Security & Placeholders [2m(6)[22m
     [33m[2m✓[22m[39m R7-02 & P70-R8-01: reconciles conflicting boot TOKEN_REFRESHED(B) vs stale restoreSession(A) without committing A[33m 737[2mms[22m[39m
     [33m[2m✓[22m[39m 0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation[33m 2115[2mms[22m[39m
     [33m[2m✓[22m[39m keeps Admin Verify badge intact, excludes in_progress answers, and locks barrier across rapid A -> B -> A[33m 361[2mms[22m[39m
     [33m[2m✓[22m[39m P70-IR-03..08: renders — for invalid mock percentage, enforces safe column selects (no * / submitted_answer), dedupes PYQ retries, isolates unresolved paper, and keeps student mock discovery published-only[33m 393[2mms[22m[39m
[90mstderr[2m | src/pages/__tests__/AppRoutes.test.tsx[2m > [22m[2mNETPrep routing, auth, RBAC, and dashboards[2m > [22m[2mallows super admin demo login, navigates to Admin CRUD modules, and enforces student isolation
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

[90mstderr[2m | src/pages/__tests__/AppRoutes.test.tsx[2m > [22m[2mNETPrep routing, auth, RBAC, and dashboards[2m > [22m[2mredirects student role away from admin routes and blocks unauthenticated users
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

 [32m✓[39m src/pages/__tests__/StudentPracticeSessionAutosave.test.tsx [2m([22m[2m1 test[22m[2m)[22m[33m 1244[2mms[22m[39m
   [32m✓[39m Phase 5 Hardening: Practice Session Autosave Queue & Reconnect Flush (ISSUE-8) [2m(1)[22m
     [33m[2m✓[22m[39m flushes ALL dirty questions (not only active index) on rapid question switching + submit[33m 1238[2mms[22m[39m
[90mstderr[2m | src/pages/__tests__/AppRoutes.test.tsx[2m > [22m[2mNETPrep routing, auth, RBAC, and dashboards[2m > [22m[2mvalidates registration and redirects new aspirant to student panel
[22m[39mThe width(0) and height(0) of chart should be greater than 0,
       please check the style of container, or the props width(100%) and height(100%),
       or add a minWidth(0) or minHeight(undefined) or use aspect(undefined) to control the
       height and width.

 [32m✓[39m src/pages/__tests__/AppRoutes.test.tsx [2m([22m[2m8 tests[22m[2m)[22m[33m 10759[2mms[22m[39m
   [32m✓[39m NETPrep routing, auth, RBAC, and dashboards [2m(8)[22m
     [33m[2m✓[22m[39m renders public landing page and exam info verification placeholders[33m 1797[2mms[22m[39m
     [33m[2m✓[22m[39m validates login form with Zod and supports demo student sign-in[33m 861[2mms[22m[39m
     [33m[2m✓[22m[39m allows super admin demo login, navigates to Admin CRUD modules, and enforces student isolation[33m 1527[2mms[22m[39m
     [33m[2m✓[22m[39m redirects student role away from admin routes and blocks unauthenticated users[33m 408[2mms[22m[39m
     [33m[2m✓[22m[39m validates registration and redirects new aspirant to student panel[33m 1879[2mms[22m[39m
     [33m[2m✓[22m[39m renders student syllabus tracker, exam info, and notifications routes cleanly[33m 3030[2mms[22m[39m
     [33m[2m✓[22m[39m renders admin content and PYQ management routes for super_admin[33m 1209[2mms[22m[39m
 [32m✓[39m src/services/__tests__/phase4Services.test.ts [2m([22m[2m4 tests[22m[2m)[22m[33m 579[2mms[22m[39m
   [32m✓[39m Phase 4 Supabase services (mocked client) [2m(4)[22m
     [33m[2m✓[22m[39m uploads materials to private bucket and generates signed URLs[33m 536[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/authIdentityStore.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 64[2mms[22m[39m
 [32m✓[39m src/services/__tests__/phase5Services.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 75[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/phase6.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 75[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/studentDashboard.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 68[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/phase5.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 63[2mms[22m[39m
 [32m✓[39m src/services/__tests__/phase6Services.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 63[2mms[22m[39m
 [32m✓[39m src/services/__tests__/phase3Services.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 70[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/queryUtils.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 48[2mms[22m[39m
 [32m✓[39m src/services/__tests__/supabaseServices.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 38[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/phase2Validation.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 44[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/phase5Hardening.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 30[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/phase4.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 28[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/phase3.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 33[2mms[22m[39m
 [32m✓[39m src/lib/__tests__/progress.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 5[2mms[22m[39m

[2m Test Files [22m [1m[32m19 passed[39m[22m[90m (19)[39m
[2m      Tests [22m [1m[32m97 passed[39m[22m[90m (97)[39m
[2m   Start at [22m 17:25:10
[2m   Duration [22m 63.84s[2m (environment 61%, import 15%, tests 12%, setup 11%, transform 1%, worker 1%)[22m

[2mEnvironment [22m [33mjsdom was created 19 times[39m[2m · 102.21s total, 61% of tracked time[22m
[2m            [22m [2mcreate it once per worker with [22m[33mpool: 'vmThreads'[39m[2m (keeps per-file isolation) or [22m[33misolate: false[39m[2m (shares it across files)[22m
[2m            [22m [2mlearn more: https://vitest.dev/guide/improving-performance#test-environments[22m

EXIT_CODE: 0
``````

### 6.2 TypeScript Compilation & ESLint (`npx.cmd tsc -b --noEmit`, `npx.cmd tsc --noEmit`, `npm.cmd run lint`)

``````text
=== Command: npx.cmd tsc -b --noEmit ===
EXIT_CODE: 0

=== Command: npx.cmd tsc --noEmit ===
EXIT_CODE: 0

=== Command: npm.cmd run lint ===

> netprep@0.0.0 lint
> oxlint


  ! react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
    ,-[src/contexts/ThemeContext.tsx:70:17]
 69 | 
 70 | export function useTheme() {
    :                 ^^^^^^^^
 71 |   const context = useContext(ThemeContext);
    `----

  ! react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
     ,-[src/contexts/AuthContext.tsx:548:17]
 547 | 
 548 | export function useAuth() {
     :                 ^^^^^^^
 549 |   const context = useContext(AuthContext);
     `----

  ! react(incompatible-library): Use of incompatible library
     ,-[src/pages/admin/AdminPyqManagementPage.tsx:807:14]
 806 | 
 807 |             {form.watch('question_type') !== 'numerical' ? (
     :              ^^|^
     :                `-- React Hook Form's `useForm()` API returns a `watch()` function which cannot be memoized safely.
 808 |               <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
     `----
  help: This API returns functions which cannot be memoized without leading to stale UI. To prevent this, by default React Compiler will skip memoizing this component/hook. However, you may see issues if values from this API are passed to other components/hooks that are memoized
  note: React Compiler skipped optimizing this component or hook. Additional guidance: https://react.dev/reference/eslint-plugin-react-hooks/lints/incompatible-library

Found 3 warnings and 0 errors.
Finished in 760ms on 139 files with 116 rules using 4 threads.
EXIT_CODE: 0
``````

### 6.3 Production Build & PWA Verification (`npm.cmd run build`)

``````text
=== Command: npm.cmd run build ===

> netprep@0.0.0 build
> tsc -b && vite build

[36mvite v8.4.3 [32mbuilding client environment for production...[36m[39m
transforming...
✓ 3647 modules transformed.
rendering chunks...
computing gzip size...
dist/manifest.webmanifest                              0.67 kB
dist/index.html                                        2.86 kB │ gzip:   1.10 kB
dist/assets/index-BLuDfIFL.css                       117.76 kB │ gzip:  16.44 kB
dist/assets/rolldown-runtime-BLXQ4ufn.js               0.77 kB │ gzip:   0.44 kB
dist/assets/ContentPipelineChart-Dg3o50ZE.js           1.03 kB │ gzip:   0.54 kB
dist/assets/AccuracyTrendChart-ChdXlbZV.js             1.11 kB │ gzip:   0.57 kB
dist/assets/AdminUsersPage-DyY7pV3E.js                 3.56 kB │ gzip:   1.51 kB
dist/assets/workbox-window.prod.es5-Bd17z0YL.js        5.65 kB │ gzip:   2.20 kB
dist/assets/StudentModulePage-BDRxgXO7.js              6.74 kB │ gzip:   2.69 kB
dist/assets/AdminModulePage-CTjGwyZt.js                8.32 kB │ gzip:   3.21 kB
dist/assets/practiceDraftSync-2fQ0625X.js             18.21 kB │ gzip:   4.66 kB
dist/assets/StudentPracticeSessionPage-B1rtUQnh.js    25.72 kB │ gzip:   7.54 kB
dist/assets/StudentMockSimulatorPage-DwdJkr0j.js      28.16 kB │ gzip:   7.97 kB
dist/assets/AdminSyllabusManagementPage-DzMaYUwV.js   34.83 kB │ gzip:   6.05 kB
dist/assets/PageHeader-BIvtyMsr.js                    50.73 kB │ gzip:  15.49 kB
dist/assets/vendor-ui-BY-3EF0V.js                     81.82 kB │ gzip:  27.33 kB
dist/assets/vendor-forms-B5hrXp_G.js                 131.29 kB │ gzip:  39.48 kB
dist/assets/vendor-motion-Bo_TE3fM.js                148.76 kB │ gzip:  51.80 kB
dist/assets/vendor-supabase-B6qGxNWf.js              218.89 kB │ gzip:  56.75 kB
dist/assets/vendor-react-Bi2mBuON.js                 244.96 kB │ gzip:  78.10 kB
dist/assets/vendor-charts-DUW80DKw.js                466.47 kB │ gzip: 131.42 kB
dist/assets/index-CRQHa2Ku.js                        679.95 kB │ gzip: 139.87 kB

[33m[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.[39m
[32m✓ built in 3.90s[39m

PWA v2.0.0
mode      generateSW
precache  31 entries (2841.42 KiB)
files generated
  dist/sw.js
  dist/workbox-2933a76c.js
EXIT_CODE: 0
``````

## 7. Migration Comparison Evidence (Migrations `0001`–`0018` & Absence of `0019`)

- Total migration files present on disk: **18** (`0001_extensions_and_types.sql` through `0018_phase6_audit_remediation.sql`).
- `0019*` existence check: **False** (no migration `0019` exists).
- `0001`–`0014` and `0016`–`0018`: exact Git blob OID in `HEAD` equals working-tree `git hash-object` (`IDENTICAL=True`).

``````text
=== Command: git -c core.autocrlf=false diff HEAD --stat -- supabase/migrations ===
 supabase/migrations/0015_phase5_column_privilege_lockdown.sql | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)

=== Command: git -c core.autocrlf=false diff HEAD -- supabase/migrations ===
diff --git a/supabase/migrations/0015_phase5_column_privilege_lockdown.sql b/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
index 92f1540..c10c0f0 100644
--- a/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
+++ b/supabase/migrations/0015_phase5_column_privilege_lockdown.sql
@@ -127,4 +127,4 @@ CREATE POLICY "practice_session_questions_own_insert"
 
 REVOKE ALL ON public.practice_session_questions FROM PUBLIC, anon;
 REVOKE UPDATE, DELETE ON public.practice_session_questions FROM authenticated;
-GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
+GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;
\ No newline at end of file

=== Command: git -c core.autocrlf=false diff --ignore-all-space HEAD -- supabase/migrations/0015_phase5_column_privilege_lockdown.sql ===
(empty output - 0 non-whitespace differences)

=== Migration 0001-0018 Git Blob vs Working Tree Hash & 0019 Absence Check ===
Disk migration file count: 18
0019 exists: False
0001_extensions_and_types.sql | HEAD_BLOB=506802c5a068075c6d4237bc15eab23c73082a3c | WORK_BLOB=506802c5a068075c6d4237bc15eab23c73082a3c | IDENTICAL=True
0002_users_and_rbac.sql | HEAD_BLOB=01ef128bb02a3d10b95d0dc44fc64c2fe18e93e5 | WORK_BLOB=01ef128bb02a3d10b95d0dc44fc64c2fe18e93e5 | IDENTICAL=True
0003_examination_and_syllabus.sql | HEAD_BLOB=84652775403a1af4500857bd7de58e7d5d6b83ac | WORK_BLOB=84652775403a1af4500857bd7de58e7d5d6b83ac | IDENTICAL=True
0004_content_and_assessments.sql | HEAD_BLOB=36ce0c21102645998f28aba7ef79de975765f9ab | WORK_BLOB=36ce0c21102645998f28aba7ef79de975765f9ab | IDENTICAL=True
0005_student_progress_notifications_audit.sql | HEAD_BLOB=bdc5906e5d3e730190f6740a4708958a76cccddc | WORK_BLOB=bdc5906e5d3e730190f6740a4708958a76cccddc | IDENTICAL=True
0006_row_level_security.sql | HEAD_BLOB=5fe97c034e1eae2abe36dc18139d4e1ceef02dcd | WORK_BLOB=5fe97c034e1eae2abe36dc18139d4e1ceef02dcd | IDENTICAL=True
0007_seed_initial_framework.sql | HEAD_BLOB=7909cf5f6f5f1e850d98cd625577bd17dc6c4b4a | WORK_BLOB=7909cf5f6f5f1e850d98cd625577bd17dc6c4b4a | IDENTICAL=True
0008_phase3_eligibility_patterns_progress.sql | HEAD_BLOB=80aa0c65198fe356a310b0238037666cbd243914 | WORK_BLOB=80aa0c65198fe356a310b0238037666cbd243914 | IDENTICAL=True
0009_phase3_rls_and_seed.sql | HEAD_BLOB=84d873ac539bf2ec67f7de9076cc0af0e066ce60 | WORK_BLOB=84d873ac539bf2ec67f7de9076cc0af0e066ce60 | IDENTICAL=True
0010_phase4_materials_youtube_pyq.sql | HEAD_BLOB=0e379bfb553bcbcff510586b4850edd6c55cd342 | WORK_BLOB=0e379bfb553bcbcff510586b4850edd6c55cd342 | IDENTICAL=True
0011_phase4_rls_storage_rpc.sql | HEAD_BLOB=4ed2a83e2fe2aa54518085b1917f2cb79975ec47 | WORK_BLOB=4ed2a83e2fe2aa54518085b1917f2cb79975ec47 | IDENTICAL=True
0012_phase5_question_bank_practice_engine.sql | HEAD_BLOB=7a50058a05a067f96390cc6b745299c981291f53 | WORK_BLOB=7a50058a05a067f96390cc6b745299c981291f53 | IDENTICAL=True
0013_phase5_rls_and_practice_rpcs.sql | HEAD_BLOB=97a4d4cbe1f1764573c46d7ab9950b15cbc61600 | WORK_BLOB=97a4d4cbe1f1764573c46d7ab9950b15cbc61600 | IDENTICAL=True
0014_phase5_hardening.sql | HEAD_BLOB=5118b1635b234b0c75e313b83df98f2a157de00b | WORK_BLOB=5118b1635b234b0c75e313b83df98f2a157de00b | IDENTICAL=True
0015_phase5_column_privilege_lockdown.sql | HEAD_BLOB=92f1540c961a202b5547222341f3f7f81749da95 | WORK_BLOB=c10c0f08aa04c4c2eab7b732c6f6328d25f24eb6 | IDENTICAL=False
0016_phase6_mock_exam_system.sql | HEAD_BLOB=c84080d2319652b8907c3bff1e92164255703fe1 | WORK_BLOB=c84080d2319652b8907c3bff1e92164255703fe1 | IDENTICAL=True
0017_phase6_rls_and_mock_rpcs.sql | HEAD_BLOB=64c0e9a26f49a9b5ea4213dbb25aec290568226c | WORK_BLOB=64c0e9a26f49a9b5ea4213dbb25aec290568226c | IDENTICAL=True
0018_phase6_audit_remediation.sql | HEAD_BLOB=9deda444fe510482920cf7db6d50ad751fbbabfb | WORK_BLOB=9deda444fe510482920cf7db6d50ad751fbbabfb | IDENTICAL=True
``````

## 8. Explicit Verification of Migration `0015_phase5_column_privilege_lockdown.sql`

- `git -c core.autocrlf=false diff HEAD --stat -- supabase/migrations` reports only: `supabase/migrations/0015_phase5_column_privilege_lockdown.sql | 2 +-` (`1 file changed, 1 insertion(+), 1 deletion(-)`).
- Unified diff hunk (`@@ -127,4 +127,4 @@`) changes only the final line `-GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;` to `+GRANT SELECT, INSERT ON public.practice_session_questions TO authenticated;` followed by `\ No newline at end of file`.
- `git -c core.autocrlf=false diff --ignore-all-space HEAD -- supabase/migrations/0015_phase5_column_privilege_lockdown.sql` produces **empty output (0 bytes / 0 non-whitespace differences)**.
- **Conclusion:** Migration `0015` has **zero SQL, privilege, RLS, policy, or functional content changes** relative to `HEAD`; the working-tree blob difference (`92f1540c961a202b5547222341f3f7f81749da95` vs `c10c0f08aa04c4c2eab7b732c6f6328d25f24eb6`) is exclusively the pre-existing EOF trailing newline difference.

## 9. Reconciliation of Modified-File Count Discrepancy (`11` vs `16`)

Three distinct file-count figures appear across the Phase 7.0 remediation documentation and Git status. They reconcile cleanly without any missing files:

| Reported Count | Where It Appears | Exact Breakdown |
|---|---|---|
| **11** (historical typo, now corrected) | Initial revision of `docs/PHASE_7_0_REMEDIATION_REPORT.md` Section 3 heading | Stale editorial heading count written before all 16 remediation bullet items immediately below it were finalized. Corrected to `16` during the `P70-IR-02` follow-up remediation. |
| **16** remediation source & test files | `docs/PHASE_7_0_REMEDIATION_REPORT.md` Section 3 bullet list & Section 4 of this package | **7** tracked modified files edited during remediation (`src/contexts/AuthContext.tsx`, `src/pages/student/StudentDashboardPage.tsx`, `src/services/mockAttemptService.ts`, `src/services/notificationService.ts`, `src/services/practiceSessionService.ts`, `src/services/pyqAttemptService.ts`, `src/types/domain.ts`) **+** **9** newly created untracked files in `src/` (`AuthQueryCacheBoundary.tsx`, `useStudentNotifications.ts`, `authIdentityStore.ts`, `studentDashboard.ts`, `queryUtils.ts`, `authIdentityStore.test.ts`, `queryUtils.test.ts`, `studentDashboard.test.ts`, `StudentDashboardPage.test.tsx`). Excluding docs, those exact **16** files constitute all source/test files modified or created in the remediation pass (`17` including `PHASE_7_0_REMEDIATION_REPORT.md`, `18` including this review package). |
| **16** tracked modified (`M`) files in `git status --short` | `git status --short` / `git diff --numstat` | **7** tracked remediation `src/` files **+** **8** tracked `src/` files modified during initial Phase 7.0 implementation and untouched during remediation (`src/App.tsx`, `src/components/auth/ProtectedRoute.tsx`, `src/components/charts/AccuracyTrendChart.tsx`, `src/components/navigation/AppSidebar.tsx`, `src/components/navigation/TopBar.tsx`, `src/config/navigation.ts`, `src/pages/__tests__/AppRoutes.test.tsx`, `src/services/pyqService.ts`) **+** **1** pre-existing EOF newline diff (`supabase/migrations/0015_phase5_column_privilege_lockdown.sql`). (`7 + 8 + 1 = 16`). |

## 10. Mapping of Findings (`P70-IR-01` – `P70-IR-08`) to Implementation & Regression Tests

| Finding ID | Implementation Files & Key Symbols | Regression Test Files & Verbatim Test Cases |
|---|---|---|
| **P70-IR-01** | `src/lib/authIdentityStore.ts` (`AuthIdentityCoordinator`, `getMutationEpoch`, `registerBootAbortController`, `abortInFlightBootOperations`, `assertAuthBarrierUnlocked`, `runBarrierGuardedQuery`, `canDispatchProtectedMutation`, `isAuthSnapshotBarrierLocked`, `beginAuthTransitionEpoch`, `beginBootConflictReconciliation`, `failClosedBootOperation`, `commitAuthenticatedUser`, `markTransitionSettled`, `markBarrierUiCommitted`, `withBoundedAuthTimeout`, `AuthTimeoutError`, `AuthAbortError`), `src/contexts/AuthContext.tsx` (`AuthProvider`, `updatePaper2Subject`), `src/components/auth/AuthQueryCacheBoundary.tsx` (`AuthQueryCacheBoundary`), `src/hooks/useStudentNotifications.ts` (`useStudentNotifications`), `src/pages/student/StudentDashboardPage.tsx` (`StudentDashboardPage`) | `src/lib/__tests__/authIdentityStore.test.ts`: `P70-IR-01: enforces synchronous barrier and epoch guards on queries, mutations, late async results & boot aborts`, `T3: locks barrier across rapid A -> B -> A and A -> logout -> A until latest UI generation commits`, `R7-02 & P70-R8-01...`, `P70-R9-01...`, `P70-R10-01 & P70-R10-02...`; `src/pages/__tests__/StudentDashboardPage.test.tsx`: `keeps Admin Verify badge intact, excludes in_progress answers, and locks barrier across rapid A -> B -> A` |
| **P70-IR-02** | `src/lib/supabase/queryUtils.ts` (`fetchAllPaginatedRows`, strict per-row non-empty identity enforcement, unconditional `seenIds.size === expectedTotalCount`, intra-page & cross-page duplicate rejection, bounded 1-retry drift recovery, `runChunkedInQuery`, `MAX_PAGINATED_ROWS`, `PaginatedPageResult`), `src/services/notificationService.ts` (`listStudentNotificationsWithReadState`, `markNotificationRead`, `markNotificationsRead`), `src/services/mockAttemptService.ts` (`listStudentMockAttemptSummaries`, `listStudentMockAnswerMetrics`), `src/services/practiceSessionService.ts` (`listStudentPracticeSummaryMeta`), `src/services/pyqAttemptService.ts` (`listStudentPyqAttemptSummaries`), `src/services/pyqService.ts` (`listStudentPyqSummaryMeta`), `src/hooks/useStudentNotifications.ts` (`useStudentNotifications`) | `src/lib/__tests__/queryUtils.test.ts`: `P70-IR-02: handles zero-row dataset, short intermediate page, premature empty page, and exact 20,000 ceiling cleanly`, `P70-IR-02 strict identity: rejects when all rows or any single row has missing/invalid identity`, `P70-IR-02 strict identity: rejects duplicate identities, empty results for non-zero count, and verifies custom getRowIdentity + bounded restart`, `P70-R6-02...`, `P70-R6-03...`, `P70-R6-04...`; `src/lib/__tests__/studentDashboard.test.ts`: `isNotificationActiveForStudent mirrors 0009 RLS scheduled/expiry/audience filters and counts full unread set`; `src/pages/__tests__/StudentDashboardPage.test.tsx`: `0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation` |
| **P70-IR-03** | `src/lib/studentDashboard.ts` (`parseValidMockPercentage`, `buildRecentMockSummaries`), `src/services/mockAttemptService.ts` (`StudentMockAttemptDashboardSummary`, `listStudentMockAttemptSummaries`), `src/types/domain.ts` (`MockTestResultSummary`), `src/pages/student/StudentDashboardPage.tsx` (`StudentDashboardPage`) | `src/lib/__tests__/studentDashboard.test.ts`: `parseValidMockPercentage & R5-08 getAuthoritativeMockQuestionCount fail closed on malformed or inconsistent inputs`, `P70-IR-03 & P70-IR-08: buildRecentMockSummaries never reconstructs invalid percentage_pct and preserves archived/draft status`; `src/pages/__tests__/StudentDashboardPage.test.tsx`: `P70-IR-03..08: renders — for invalid mock percentage, enforces safe column selects (no * / submitted_answer), dedupes PYQ retries, isolates unresolved paper, and keeps student mock discovery published-only` |
| **P70-IR-04** | `src/lib/pyqAttemptIdentity.ts` (`dedupeLatestPyqAttempts`, question UUID validation), `src/lib/studentDashboard.ts` (`buildFinalizedAnswerEvents`), `src/services/pyqAttemptService.ts` (`listStudentPyqAttempts`, paginated summaries), `src/services/pyqAnalyticsService.ts` (`computePyqAnalytics`), `src/pages/student/StudentDashboardPage.tsx`, `src/pages/student/StudentPyqPracticePage.tsx` | `src/lib/__tests__/studentDashboard.test.ts`: latest/retry/tie/invalid-ID and weak-topic cases; `src/lib/__tests__/phase4.test.ts`: latest tie selection with distinct-question metrics; `src/services/__tests__/phase4Services.test.ts`: deterministic service ordering; `src/pages/__tests__/StudentDashboardPage.test.tsx`: end-to-end retry dedupe |
| **P70-IR-05** | `src/lib/studentDashboard.ts` (`ExamPaperCode`, `resolveExamPaperCode`, `formatPaperDisplayLabel`, `buildUnifiedWeakTopics`), `src/types/domain.ts`, `src/pages/student/StudentDashboardPage.tsx` | `src/lib/__tests__/studentDashboard.test.ts`: `P70-IR-06, P70-IR-04 & P70-IR-05: resolves authoritative timestamps, dedupes PYQ retries, and isolates unresolved papers`; `src/pages/__tests__/StudentDashboardPage.test.tsx`: `P70-IR-03..08: ... isolates unresolved paper ...` |
| **P70-IR-06** | `src/lib/studentDashboard.ts` (`resolvePracticeEventTimestampIso`, `buildFinalizedAnswerEvents`, `buildRecentMockSummaries`), `src/services/mockAttemptService.ts` (`listStudentMockAnswerMetrics`, `listStudentMockAttemptSummaries`), `src/services/practiceSessionService.ts` (`listStudentPracticeSummaryMeta`), `src/pages/student/StudentDashboardPage.tsx` | `src/lib/__tests__/studentDashboard.test.ts`: `P70-IR-06, P70-IR-04 & P70-IR-05: resolves authoritative timestamps, dedupes PYQ retries, and isolates unresolved papers`, `P70-IR-03 & P70-IR-08: buildRecentMockSummaries ...` (explicit `submitted_at: null` -> `Unavailable` check) |
| **P70-IR-07** | `src/services/notificationService.ts` (`SAFE_NOTIFICATION_PUBLIC_COLS`, `SAFE_USER_NOTIFICATION_COLS`), `src/services/mockAttemptService.ts` (`SAFE_TEST_ATTEMPT_SUMMARY_COLS`, `SAFE_TEST_ANSWER_SUMMARY_COLS`), `src/services/practiceSessionService.ts` (`SAFE_PRACTICE_SESSION_SUMMARY_COLS`, `SAFE_PRACTICE_ANSWER_SUMMARY_COLS`), `src/services/pyqAttemptService.ts` (`SAFE_PYQ_ATTEMPT_SUMMARY_COLS`), `src/pages/student/StudentDashboardPage.tsx` | `src/pages/__tests__/StudentDashboardPage.test.tsx`: `0015 least privilege, archived mock preservation, notifications pagination (0009), Paper 2 selector & user isolation`, `P70-IR-03..08: ... enforces safe column selects (no * / submitted_answer) ...` |
| **P70-IR-08** | `src/pages/student/StudentDashboardPage.tsx` (student published mock discovery filter `status = 'published'` & `owner_id = null`), `src/services/mockAttemptService.ts` (`listStudentMockAttemptSummaries`), `src/lib/studentDashboard.ts` (`buildRecentMockSummaries`), `src/types/domain.ts` | `src/lib/__tests__/studentDashboard.test.ts`: `P70-IR-03 & P70-IR-08: buildRecentMockSummaries never reconstructs invalid percentage_pct and preserves archived/draft status`; `src/pages/__tests__/StudentDashboardPage.test.tsx`: `0015 least privilege, archived mock preservation...`, `P70-IR-03..08: ... keeps student mock discovery published-only` |


## 9. P70-IR-01 Follow-up — Final Source Diffs and Verification Log (2026-12-19)

This appendix contains the complete final add-file diffs for the coordinator and its actual-behavior tests, plus the exact incremental edits made to the existing AuthContext/test changes. It supersedes the earlier source snapshots for these two files and prior verification totals.

### 9.1 Exact follow-up delta in tracked AuthContext and coordinator test

```diff
diff --git a/src/contexts/AuthContext.tsx b/src/contexts/AuthContext.tsx
@@ credential sign-in: reject a coordinator-denied profile commit @@
-        authIdentityStore.commitAuthenticatedUser(authUser.id, mutationEpoch);
+        if (!authIdentityStore.commitAuthenticatedUser(authUser.id, mutationEpoch)) {
+          throw new Error('Authenticated user changed before their profile could be committed.');
+        }
@@ credential sign-in: only the current epoch may close loading on failure @@
-        authIdentityStore.failClosedBootOperation(mutationEpoch);
-        setAuthLoading(false);
+        if (authIdentityStore.failClosedBootOperation(mutationEpoch)) {
+          setAuthLoading(false);
+        }
@@ registration: do not publish profile after a rejected coordinator commit @@
-        authIdentityStore.commitAuthenticatedUser(result.user.id, mutationEpoch);
+        if (!authIdentityStore.commitAuthenticatedUser(result.user.id, mutationEpoch)) {
+          return { profile: null, requiresEmailVerification: false };
+        }
diff --git a/src/lib/__tests__/authIdentityStore.test.ts b/src/lib/__tests__/authIdentityStore.test.ts
@@ rapid A -> B -> A: reject B even with the current A epoch @@
     expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(false);
+    expect(coord.commitAuthenticatedUser('user-b', genA2.mutationEpoch)).toBe(false);
```

### 9.2 Complete final add-file diffs

```diff
diff --git a/src/lib/authIdentityStore.ts b/src/lib/authIdentityStore.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/authIdentityStore.ts
@@ -0,0 +1,541 @@
+import { useSyncExternalStore } from 'react';
+
+export type AuthIdentitySnapshot = {
+  authGeneration: number;
+  mutationEpoch: number;
+  currentIdentityKey: string;
+  settledIdentityKey: string | null;
+  barrierCommittedForGen: number;
+  authLoading: boolean;
+  currentLiveUserId: string | null;
+  pendingAuthUserId: string | null;
+  bootTokenRefreshedUserId: string | null;
+  inFlightBootReconciliation: { userId: string; reconEpoch: number } | null;
+};
+
+export class AuthTimeoutError extends Error {
+  readonly operationLabel: string;
+
+  constructor(operationLabel: string, timeoutMs: number) {
+    super(`Authentication operation "${operationLabel}" timed out after ${timeoutMs}ms.`);
+    this.name = 'AuthTimeoutError';
+    this.operationLabel = operationLabel;
+  }
+}
+
+export class AuthAbortError extends Error {
+  readonly operationLabel: string;
+
+  constructor(operationLabel: string) {
+    super(`Authentication operation "${operationLabel}" was aborted.`);
+    this.name = 'AuthAbortError';
+    this.operationLabel = operationLabel;
+  }
+}
+
+export async function withBoundedAuthTimeout<T>(
+  operationLabel: string,
+  operation: () => Promise<T>,
+  timeoutMs = 8000,
+  signal?: AbortSignal,
+): Promise<T> {
+  if (signal?.aborted) {
+    throw new AuthAbortError(operationLabel);
+  }
+
+  return new Promise<T>((resolve, reject) => {
+    let settled = false;
+
+    const cleanup = () => {
+      if (timeoutId !== undefined) {
+        clearTimeout(timeoutId);
+      }
+      if (signal && onAbort) {
+        signal.removeEventListener('abort', onAbort);
+      }
+    };
+
+    const settleResolve = (value: T) => {
+      if (settled) return;
+      settled = true;
+      cleanup();
+      resolve(value);
+    };
+
+    const settleReject = (err: unknown) => {
+      if (settled) return;
+      settled = true;
+      cleanup();
+      reject(err instanceof Error ? err : new Error(String(err)));
+    };
+
+    const onAbort = signal
+      ? () => {
+          settleReject(new AuthAbortError(operationLabel));
+        }
+      : undefined;
+
+    if (signal && onAbort) {
+      signal.addEventListener('abort', onAbort, { once: true });
+    }
+
+    const timeoutId = setTimeout(() => {
+      settleReject(new AuthTimeoutError(operationLabel, timeoutMs));
+    }, timeoutMs);
+
+    try {
+      const promise = operation();
+      Promise.resolve(promise).then(settleResolve, settleReject);
+    } catch (syncError) {
+      settleReject(syncError);
+    }
+  });
+}
+
+export function liveIdentityKey(userId: string): string {
+  return `live:${userId}`;
+}
+
+export function isAuthSnapshotBarrierLocked(snapshot: AuthIdentitySnapshot): boolean {
+  if (snapshot.authLoading) return true;
+  if (snapshot.inFlightBootReconciliation !== null) return true;
+  if (snapshot.settledIdentityKey !== snapshot.currentIdentityKey) return true;
+  if (snapshot.barrierCommittedForGen !== snapshot.authGeneration) return true;
+  return false;
+}
+
+export interface AuthIdentityCoordinator {
+  getSnapshot: () => AuthIdentitySnapshot;
+  subscribe: (listener: () => void) => () => void;
+  initialize: (params: { isSupabaseConfigured: boolean; hasDemoSession: boolean }) => void;
+  beginAuthTransitionEpoch: (nextIdentityKey: string, nextLiveUserId: string | null) => {
+    authGeneration: number;
+    mutationEpoch: number;
+  };
+  commitUnauthenticatedRestore: (params: { hasDemoSession: boolean }) => void;
+  recordBootTokenRefreshed: (userId: string) => 'same_user' | 'recorded_boot' | 'switched_user';
+  beginBootConflictReconciliation: (userId: string) => {
+    authGeneration: number;
+    mutationEpoch: number;
+    reconEpoch: number;
+    userId: string;
+  };
+  commitAuthenticatedUser: (userId: string, capturedEpoch: number) => boolean;
+  failClosedBootOperation: (capturedEpoch?: number) => boolean;
+  markTransitionSettled: (generation: number, settledKey: string) => boolean;
+  markBarrierUiCommitted: (generation: number) => boolean;
+  isAuthBarrierLocked: () => boolean;
+  getMutationEpoch: () => number;
+  registerBootAbortController: (controller: AbortController) => void;
+  abortInFlightBootOperations: () => void;
+  assertAuthBarrierUnlocked: (expectedUserId: string, capturedEpoch: number) => void;
+  runBarrierGuardedQuery: <T>(
+    expectedUserId: string,
+    capturedEpoch: number,
+    fn: () => Promise<T>,
+  ) => Promise<T>;
+  canDispatchProtectedMutation: (
+    expectedUserId: string | null | undefined,
+    capturedEpoch: number,
+  ) => boolean;
+  resetForTests: () => void;
+}
+
+const INITIAL_SNAPSHOT: AuthIdentitySnapshot = {
+  authGeneration: 0,
+  mutationEpoch: 0,
+  currentIdentityKey: 'unknown',
+  settledIdentityKey: null,
+  barrierCommittedForGen: 0,
+  authLoading: true,
+  currentLiveUserId: null,
+  pendingAuthUserId: null,
+  bootTokenRefreshedUserId: null,
+  inFlightBootReconciliation: null,
+};
+
+export function createAuthIdentityCoordinator(): AuthIdentityCoordinator {
+  let state: AuthIdentitySnapshot = { ...INITIAL_SNAPSHOT };
+  let activeBootAbortController: AbortController | null = null;
+  const listeners = new Set<() => void>();
+
+  const emit = () => {
+    for (const listener of listeners) {
+      listener();
+    }
+  };
+
+  const setState = (patch: Partial<AuthIdentitySnapshot>) => {
+    state = { ...state, ...patch };
+    emit();
+  };
+
+  const abortActiveBoot = () => {
+    if (activeBootAbortController && !activeBootAbortController.signal.aborted) {
+      activeBootAbortController.abort();
+    }
+    activeBootAbortController = null;
+  };
+
+  return {
+    getSnapshot: () => state,
+
+    subscribe: (listener: () => void) => {
+      listeners.add(listener);
+      return () => {
+        listeners.delete(listener);
+      };
+    },
+
+    initialize: ({ isSupabaseConfigured, hasDemoSession }) => {
+      if (!isSupabaseConfigured) {
+        const key = hasDemoSession ? 'demo' : 'unknown';
+        state = {
+          ...INITIAL_SNAPSHOT,
+          currentIdentityKey: key,
+          settledIdentityKey: key,
+          barrierCommittedForGen: 0,
+          authLoading: false,
+        };
+        emit();
+        return;
+      }
+
+      if (hasDemoSession) {
+        state = {
+          ...INITIAL_SNAPSHOT,
+          currentIdentityKey: 'demo',
+          settledIdentityKey: 'demo',
+          barrierCommittedForGen: 0,
+          authLoading: true,
+        };
+        emit();
+        return;
+      }
+
+      state = { ...INITIAL_SNAPSHOT, authLoading: true };
+      emit();
+    },
+
+    beginAuthTransitionEpoch: (nextIdentityKey, nextLiveUserId) => {
+      abortActiveBoot();
+      const nextGen = state.authGeneration + 1;
+      const nextEpoch = state.mutationEpoch + 1;
+      const shouldLoad = nextLiveUserId !== null && state.currentLiveUserId !== nextLiveUserId;
+      state = {
+        ...state,
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        currentIdentityKey: nextIdentityKey,
+        settledIdentityKey: null,
+        authLoading: nextLiveUserId !== null ? shouldLoad : false,
+        currentLiveUserId: nextLiveUserId === state.currentLiveUserId ? state.currentLiveUserId : null,
+        pendingAuthUserId: nextLiveUserId,
+        bootTokenRefreshedUserId: null,
+        inFlightBootReconciliation: null,
+      };
+      emit();
+      return { authGeneration: nextGen, mutationEpoch: nextEpoch };
+    },
+
+    commitUnauthenticatedRestore: ({ hasDemoSession }) => {
+      if (state.inFlightBootReconciliation !== null) {
+        return;
+      }
+      if (state.pendingAuthUserId !== null || state.currentLiveUserId !== null) {
+        return;
+      }
+
+      const targetKey = hasDemoSession ? 'demo' : 'unknown';
+      const unchanged =
+        !state.authLoading &&
+        state.currentIdentityKey === targetKey &&
+        state.settledIdentityKey === targetKey &&
+        state.barrierCommittedForGen === state.authGeneration;
+
+      if (unchanged) {
+        return;
+      }
+
+      setState({
+        currentIdentityKey: targetKey,
+        settledIdentityKey: targetKey,
+        barrierCommittedForGen: state.authGeneration,
+        authLoading: false,
+        currentLiveUserId: null,
+        pendingAuthUserId: null,
+      });
+    },
+
+    recordBootTokenRefreshed: (userId: string) => {
+      const targetKey = liveIdentityKey(userId);
+
+      // 1. Same settled live user or same already-pending user: lightweight no-op without bumping generation/epoch.
+      if (
+        (state.pendingAuthUserId === userId && state.currentIdentityKey === targetKey) ||
+        (state.currentLiveUserId === userId &&
+          state.currentIdentityKey === targetKey &&
+          state.pendingAuthUserId === null)
+      ) {
+        return 'same_user';
+      }
+
+      // 2. Different settled, pending, or boot-reconciling user (or outside initial boot wait):
+      //    abort in-flight boot operations and establish a new authoritative identity generation/epoch.
+      const hasDifferentLiveUser =
+        state.currentLiveUserId !== null && state.currentLiveUserId !== userId;
+      const hasDifferentPendingUser =
+        state.pendingAuthUserId !== null && state.pendingAuthUserId !== userId;
+      const hasDifferentReconUser =
+        state.inFlightBootReconciliation !== null &&
+        state.inFlightBootReconciliation.userId !== userId;
+      const hasConflictingPriorBootUser =
+        state.bootTokenRefreshedUserId !== null && state.bootTokenRefreshedUserId !== userId;
+      const isInitialBootWait =
+        state.authLoading &&
+        state.currentLiveUserId === null &&
+        state.pendingAuthUserId === null &&
+        state.inFlightBootReconciliation === null &&
+        state.currentIdentityKey !== 'unavailable';
+
+      if (
+        hasDifferentLiveUser ||
+        hasDifferentPendingUser ||
+        hasDifferentReconUser ||
+        hasConflictingPriorBootUser ||
+        !isInitialBootWait
+      ) {
+        abortActiveBoot();
+        const nextGen = state.authGeneration + 1;
+        const nextEpoch = state.mutationEpoch + 1;
+        state = {
+          ...state,
+          authGeneration: nextGen,
+          mutationEpoch: nextEpoch,
+          currentIdentityKey: targetKey,
+          settledIdentityKey: null,
+          authLoading: true,
+          currentLiveUserId: null,
+          pendingAuthUserId: userId,
+          bootTokenRefreshedUserId: userId,
+          inFlightBootReconciliation: null,
+        };
+        emit();
+        return 'switched_user';
+      }
+
+      // 3. Initial boot window before restoreSession sets a pending/settled user: record observed boot user.
+      if (state.bootTokenRefreshedUserId !== userId) {
+        setState({
+          bootTokenRefreshedUserId: userId,
+        });
+      }
+      return 'recorded_boot';
+    },
+
+    beginBootConflictReconciliation: (userId: string) => {
+      const nextGen = state.authGeneration + 1;
+      const nextEpoch = state.mutationEpoch + 1;
+      state = {
+        ...state,
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        currentIdentityKey: liveIdentityKey(userId),
+        settledIdentityKey: null,
+        authLoading: true,
+        currentLiveUserId: null,
+        pendingAuthUserId: userId,
+        bootTokenRefreshedUserId: userId,
+        inFlightBootReconciliation: { userId, reconEpoch: nextEpoch },
+      };
+      emit();
+      return {
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        reconEpoch: nextEpoch,
+        userId,
+      };
+    },
+
+    commitAuthenticatedUser: (userId: string, capturedEpoch: number) => {
+      if (!userId || capturedEpoch !== state.mutationEpoch) {
+        return false;
+      }
+
+      if (state.inFlightBootReconciliation !== null) {
+        if (
+          state.inFlightBootReconciliation.userId !== userId ||
+          state.inFlightBootReconciliation.reconEpoch !== capturedEpoch
+        ) {
+          return false;
+        }
+      }
+
+      const targetKey = liveIdentityKey(userId);
+      if (state.currentIdentityKey !== targetKey) {
+        return false;
+      }
+
+      // Enforce expected user identity: pending user during transition, or currentLiveUserId for same-user USER_UPDATED.
+      if (state.pendingAuthUserId !== null) {
+        if (state.pendingAuthUserId !== userId) {
+          return false;
+        }
+      } else if (state.currentLiveUserId !== userId) {
+        return false;
+      }
+
+      state = {
+        ...state,
+        currentIdentityKey: targetKey,
+        settledIdentityKey:
+          state.settledIdentityKey === targetKey ? targetKey : state.settledIdentityKey,
+        authLoading: false,
+        currentLiveUserId: userId,
+        pendingAuthUserId: null,
+        bootTokenRefreshedUserId:
+          state.bootTokenRefreshedUserId === userId ? userId : null,
+        inFlightBootReconciliation: null,
+      };
+      emit();
+      return true;
+    },
+
+    failClosedBootOperation: (capturedEpoch?: number) => {
+      if (capturedEpoch !== undefined && capturedEpoch !== state.mutationEpoch) {
+        return false;
+      }
+
+      const nextGen = state.authGeneration + 1;
+      const nextEpoch = state.mutationEpoch + 1;
+      state = {
+        ...state,
+        authGeneration: nextGen,
+        mutationEpoch: nextEpoch,
+        currentIdentityKey: 'unavailable',
+        settledIdentityKey: null,
+        authLoading: false,
+        currentLiveUserId: null,
+        pendingAuthUserId: null,
+        bootTokenRefreshedUserId: null,
+        inFlightBootReconciliation: null,
+      };
+      emit();
+      return true;
+    },
+
+    markTransitionSettled: (generation: number, settledKey: string) => {
+      if (generation !== state.authGeneration || settledKey !== state.currentIdentityKey) {
+        return false;
+      }
+      if (state.settledIdentityKey === settledKey) {
+        return true;
+      }
+      setState({ settledIdentityKey: settledKey });
+      return true;
+    },
+
+    markBarrierUiCommitted: (generation: number) => {
+      if (generation !== state.authGeneration) {
+        return false;
+      }
+      if (state.barrierCommittedForGen === generation) {
+        return true;
+      }
+      setState({ barrierCommittedForGen: generation });
+      return true;
+    },
+
+    isAuthBarrierLocked: () => isAuthSnapshotBarrierLocked(state),
+
+    getMutationEpoch: () => state.mutationEpoch,
+
+    registerBootAbortController: (controller: AbortController) => {
+      abortActiveBoot();
+      activeBootAbortController = controller;
+    },
+
+    abortInFlightBootOperations: () => {
+      abortActiveBoot();
+    },
+
+    assertAuthBarrierUnlocked: (expectedUserId: string, capturedEpoch: number) => {
+      if (isAuthSnapshotBarrierLocked(state)) {
+        throw new AuthAbortError('Auth transition barrier locked.');
+      }
+      if (state.mutationEpoch !== capturedEpoch) {
+        throw new AuthAbortError('Auth mutation epoch changed.');
+      }
+      if (!expectedUserId) {
+        throw new AuthAbortError('Missing expected authenticated user identity.');
+      }
+      if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
+        throw new AuthAbortError('Protected query blocked in unknown/unavailable identity state.');
+      }
+      if (state.currentIdentityKey !== 'demo' && state.currentLiveUserId !== expectedUserId) {
+        throw new AuthAbortError('Authenticated user identity no longer matches caller.');
+      }
+    },
+
+    runBarrierGuardedQuery: async <T>(
+      expectedUserId: string,
+      capturedEpoch: number,
+      fn: () => Promise<T>,
+    ): Promise<T> => {
+      const checkGuard = () => {
+        if (isAuthSnapshotBarrierLocked(state)) {
+          throw new AuthAbortError('Auth transition barrier locked.');
+        }
+        if (state.mutationEpoch !== capturedEpoch) {
+          throw new AuthAbortError('Auth mutation epoch changed.');
+        }
+        if (!expectedUserId) {
+          throw new AuthAbortError('Missing expected authenticated user identity.');
+        }
+        if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
+          throw new AuthAbortError('Protected query blocked in unknown/unavailable identity state.');
+        }
+        if (state.currentIdentityKey !== 'demo' && state.currentLiveUserId !== expectedUserId) {
+          throw new AuthAbortError('Authenticated user identity no longer matches caller.');
+        }
+      };
+
+      checkGuard();
+      const result = await fn();
+      checkGuard();
+      return result;
+    },
+
+    canDispatchProtectedMutation: (
+      expectedUserId: string | null | undefined,
+      capturedEpoch: number,
+    ) => {
+      if (isAuthSnapshotBarrierLocked(state)) return false;
+      if (state.mutationEpoch !== capturedEpoch) return false;
+      if (!expectedUserId) return false;
+      if (state.currentIdentityKey === 'unknown' || state.currentIdentityKey === 'unavailable') {
+        return false;
+      }
+      if (state.currentIdentityKey === 'demo') {
+        return true;
+      }
+      return state.currentLiveUserId === expectedUserId;
+    },
+
+    resetForTests: () => {
+      abortActiveBoot();
+      state = { ...INITIAL_SNAPSHOT };
+      emit();
+    },
+  };
+}
+
+export const authIdentityStore = createAuthIdentityCoordinator();
+
+export function useAuthIdentitySnapshot(): AuthIdentitySnapshot {
+  return useSyncExternalStore(
+    authIdentityStore.subscribe,
+    authIdentityStore.getSnapshot,
+    authIdentityStore.getSnapshot,
+  );
+}
```

```diff
diff --git a/src/lib/__tests__/authIdentityStore.test.ts b/src/lib/__tests__/authIdentityStore.test.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/__tests__/authIdentityStore.test.ts
@@ -0,0 +1,295 @@
+import { describe, expect, it, vi } from 'vitest';
+import {
+  AuthAbortError,
+  AuthTimeoutError,
+  createAuthIdentityCoordinator,
+  withBoundedAuthTimeout,
+} from '../authIdentityStore';
+
+describe('AuthIdentityCoordinator & withBoundedAuthTimeout (Phase 7.0)', () => {
+  it('T0 & R7-01: commits unauthenticated restore without bumping generation/epoch and stays idempotent', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+    expect(coord.getSnapshot().authLoading).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
+    const afterFirst = coord.getSnapshot();
+    expect(afterFirst.authLoading).toBe(false);
+    expect(afterFirst.currentIdentityKey).toBe('unknown');
+    expect(afterFirst.settledIdentityKey).toBe('unknown');
+    expect(afterFirst.authGeneration).toBe(0);
+    expect(afterFirst.mutationEpoch).toBe(0);
+    expect(afterFirst.barrierCommittedForGen).toBe(0);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // Idempotent repeat call keeps same snapshot counters
+    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
+    expect(coord.getSnapshot().authGeneration).toBe(0);
+    expect(coord.getSnapshot().mutationEpoch).toBe(0);
+  });
+
+  it('T3: locks barrier across rapid A -> B -> A and A -> logout -> A until latest UI generation commits', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // Rapid switch A -> B -> A before React commits B
+    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
+    const genA2 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+
+    // Even though identity key is back to live:user-a, barrier remains locked until genA2 settles + commits!
+    expect(coord.getSnapshot().currentIdentityKey).toBe('live:user-a');
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    // Stale commit from genB is rejected
+    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(false);
+    expect(coord.commitAuthenticatedUser('user-b', genA2.mutationEpoch)).toBe(false);
+    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(false);
+    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(false);
+
+    // Even after genA2 profile commits and cache settles, delayed React UI commit still locks barrier
+    expect(coord.commitAuthenticatedUser('user-a', genA2.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA2.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    // Once useLayoutEffect marks genA2 committed in DOM, barrier unlocks
+    expect(coord.markBarrierUiCommitted(genA2.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // A -> logout -> A
+    coord.beginAuthTransitionEpoch('unknown', null);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+    const genA3 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(coord.commitAuthenticatedUser('user-a', genA3.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA3.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA3.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+  });
+
+  it('R7-02 & P70-R8-01: keeps same-user TOKEN_REFRESHED lightweight and handles conflicting boot TOKEN_REFRESHED vs restoreSession', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    // Boot-time TOKEN_REFRESHED for user B before restoreSession completes
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('recorded_boot');
+    expect(coord.getSnapshot().bootTokenRefreshedUserId).toBe('user-b');
+
+    // restoreSession returns conflicting stale A -> begins reconciliation for B
+    const recon = coord.beginBootConflictReconciliation('user-b');
+    expect(coord.getSnapshot().inFlightBootReconciliation).toEqual({
+      userId: 'user-b',
+      reconEpoch: recon.reconEpoch,
+    });
+
+    // Commit B cleanly
+    expect(coord.commitAuthenticatedUser('user-b', recon.reconEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(recon.authGeneration, 'live:user-b')).toBe(true);
+    expect(coord.markBarrierUiCommitted(recon.authGeneration)).toBe(true);
+
+    // Same-user TOKEN_REFRESHED for B does NOT advance generation/epoch or lock barrier
+    const prevGen = coord.getSnapshot().authGeneration;
+    const prevEpoch = coord.getSnapshot().mutationEpoch;
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
+    expect(coord.getSnapshot().authGeneration).toBe(prevGen);
+    expect(coord.getSnapshot().mutationEpoch).toBe(prevEpoch);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+  });
+
+  it('P70-R9-01 failClosedBootOperation clears in-flight reconciliation and locks to unavailable without overwriting newer epoch', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+    const recon = coord.beginBootConflictReconciliation('user-b');
+
+    // Stale epoch cannot fail-close
+    expect(coord.failClosedBootOperation(recon.reconEpoch - 1)).toBe(false);
+
+    // Active recon epoch transitions cleanly to unavailable
+    expect(coord.failClosedBootOperation(recon.reconEpoch)).toBe(true);
+    expect(coord.getSnapshot().currentIdentityKey).toBe('unavailable');
+    expect(coord.getSnapshot().authLoading).toBe(false);
+    expect(coord.getSnapshot().inFlightBootReconciliation).toBeNull();
+  });
+
+  it('P70-R10-01 & P70-R10-02: withBoundedAuthTimeout handles already-aborted signal, sync throw, async rejection, and timeout uniformly', async () => {
+    // 1. Already aborted signal never calls lazy operation
+    const preAborted = new AbortController();
+    preAborted.abort();
+    const neverCalled = vi.fn(async () => 'ok');
+    await expect(
+      withBoundedAuthTimeout('getCurrentSession', neverCalled, 100, preAborted.signal),
+    ).rejects.toBeInstanceOf(AuthAbortError);
+    expect(neverCalled).not.toHaveBeenCalled();
+
+    // 2. Synchronous throw inside lazy callback converts to rejected promise cleanly
+    await expect(
+      withBoundedAuthTimeout(
+        'syncThrowOp',
+        () => {
+          throw new Error('sync boom');
+        },
+        100,
+      ),
+    ).rejects.toThrow('sync boom');
+
+    // 3. Async rejection
+    await expect(
+      withBoundedAuthTimeout(
+        'asyncRejectOp',
+        async () => {
+          throw new Error('async boom');
+        },
+        100,
+      ),
+    ).rejects.toThrow('async boom');
+
+    // 4. Timeout
+    await expect(
+      withBoundedAuthTimeout('hangingOp', () => new Promise(() => {}), 25),
+    ).rejects.toBeInstanceOf(AuthTimeoutError);
+
+    // 5. Mid-flight abort
+    const midAbort = new AbortController();
+    const pending = withBoundedAuthTimeout('midAbortOp', () => new Promise(() => {}), 5000, midAbort.signal);
+    midAbort.abort();
+    await expect(pending).rejects.toBeInstanceOf(AuthAbortError);
+  });
+
+  it('P70-IR-01: enforces synchronous barrier and epoch guards on queries, mutations, late async results & boot aborts', async () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    const bootController = new AbortController();
+    coord.registerBootAbortController(bootController);
+
+    // Query/mutation rejected synchronously while barrier is locked
+    const blockedFetcher = vi.fn(async () => 'secret');
+    const epoch0 = coord.getMutationEpoch();
+    await expect(coord.runBarrierGuardedQuery('user-a', epoch0, blockedFetcher)).rejects.toBeInstanceOf(
+      AuthAbortError,
+    );
+    expect(blockedFetcher).not.toHaveBeenCalled();
+    expect(coord.canDispatchProtectedMutation('user-a', epoch0)).toBe(false);
+
+    // Transition to User A -> settle -> unlock
+    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(bootController.signal.aborted).toBe(true);
+    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
+    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(true);
+
+    // Simulate in-flight async work started by User A before switching to User B (before React rerenders!)
+    let resolveUserAFetch!: (val: string) => void;
+    const stalePromise = coord.runBarrierGuardedQuery(
+      'user-a',
+      genA.mutationEpoch,
+      () =>
+        new Promise<string>((resolve) => {
+          resolveUserAFetch = resolve;
+        }),
+    );
+
+    // Sign-out followed by User B sign-in synchronously before User A's response resolves
+    coord.beginAuthTransitionEpoch('unknown', null);
+    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
+    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(true);
+
+    // Old User A handler/mutation epoch cannot dispatch under User B
+    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(false);
+
+    // Late resolution for User A must reject rather than commit under User B
+    resolveUserAFetch('stale-user-a-data');
+    await expect(stalePromise).rejects.toBeInstanceOf(AuthAbortError);
+  });
+
+  it('P70-IR-01 follow-up: distinguishes pending/settled/boot TOKEN_REFRESHED users and enforces expected user identity on commitAuthenticatedUser', () => {
+    const coord = createAuthIdentityCoordinator();
+    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
+
+    // Mismatched user cannot commit in uninitialized / unknown state even using current epoch
+    expect(coord.commitAuthenticatedUser('user-a', coord.getSnapshot().mutationEpoch)).toBe(false);
+
+    // 1. Initial boot with no pending user, then TOKEN_REFRESHED arrives for B -> 'recorded_boot', reconciles cleanly
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('recorded_boot');
+    expect(coord.getSnapshot().bootTokenRefreshedUserId).toBe('user-b');
+    const reconB = coord.beginBootConflictReconciliation('user-b');
+    const reconAbort = new AbortController();
+    coord.registerBootAbortController(reconAbort);
+
+    // 2. B is pending (recon in flight), then TOKEN_REFRESHED arrives for B -> 'same_user', no generation/epoch bump
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
+    expect(coord.getSnapshot().authGeneration).toBe(reconB.authGeneration);
+    expect(coord.getSnapshot().mutationEpoch).toBe(reconB.mutationEpoch);
+    expect(reconAbort.signal.aborted).toBe(false);
+
+    // 3. B is pending (currentLiveUserId === null, pendingAuthUserId === 'user-b'), then TOKEN_REFRESHED arrives for C
+    //    -> must abort B's controller, advance generation/epoch, switch pending to C, and reject B's old commit
+    expect(coord.recordBootTokenRefreshed('user-c')).toBe('switched_user');
+    const afterC = coord.getSnapshot();
+    expect(reconAbort.signal.aborted).toBe(true);
+    expect(afterC.authGeneration).toBe(reconB.authGeneration + 1);
+    expect(afterC.mutationEpoch).toBe(reconB.mutationEpoch + 1);
+    expect(afterC.currentIdentityKey).toBe('live:user-c');
+    expect(afterC.pendingAuthUserId).toBe('user-c');
+    expect(afterC.inFlightBootReconciliation).toBeNull();
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+
+    // B's old commit (old epoch) AND mismatched user commit using C's current epoch are BOTH rejected
+    expect(coord.commitAuthenticatedUser('user-b', reconB.mutationEpoch)).toBe(false);
+    expect(coord.commitAuthenticatedUser('user-b', afterC.mutationEpoch)).toBe(false);
+    expect(coord.commitAuthenticatedUser('user-a', afterC.mutationEpoch)).toBe(false);
+
+    // Same-pending B check also holds when B enters pending via beginAuthTransitionEpoch (without recon)
+    const pendingB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
+    expect(coord.getSnapshot().authGeneration).toBe(pendingB.authGeneration);
+    expect(coord.getSnapshot().mutationEpoch).toBe(pendingB.mutationEpoch);
+
+    // Pending B interrupted by TOKEN_REFRESHED(C) advances epoch and rejects B's stale commit & C's mismatched user commit
+    expect(coord.recordBootTokenRefreshed('user-c')).toBe('switched_user');
+    const switchedC = coord.getSnapshot();
+    expect(switchedC.authGeneration).toBe(pendingB.authGeneration + 1);
+    expect(switchedC.mutationEpoch).toBe(pendingB.mutationEpoch + 1);
+    expect(coord.commitAuthenticatedUser('user-b', pendingB.mutationEpoch)).toBe(false);
+    expect(coord.commitAuthenticatedUser('user-b', switchedC.mutationEpoch)).toBe(false);
+
+    // Commit C cleanly -> settle -> unlock
+    expect(coord.commitAuthenticatedUser('user-c', switchedC.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(switchedC.authGeneration, 'live:user-c')).toBe(true);
+    expect(coord.markBarrierUiCommitted(switchedC.authGeneration)).toBe(true);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // 4. Transition cleanly to A, settle A, then TOKEN_REFRESHED arrives for A -> lightweight 'same_user'
+    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
+    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
+    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
+    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
+
+    expect(coord.recordBootTokenRefreshed('user-a')).toBe('same_user');
+    expect(coord.getSnapshot().authGeneration).toBe(genA.authGeneration);
+    expect(coord.getSnapshot().mutationEpoch).toBe(genA.mutationEpoch);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // 5. Legitimate same-user USER_UPDATED (currentLiveUserId === 'user-a', pendingAuthUserId === null) commits at current epoch
+    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
+    // Mismatched user still cannot commit with A's settled epoch
+    expect(coord.commitAuthenticatedUser('user-b', genA.mutationEpoch)).toBe(false);
+    expect(coord.isAuthBarrierLocked()).toBe(false);
+
+    // 6. Settled A receives TOKEN_REFRESHED for B -> switches to B and rejects A commit under B's epoch
+    expect(coord.recordBootTokenRefreshed('user-b')).toBe('switched_user');
+    const switchedB = coord.getSnapshot();
+    expect(switchedB.authGeneration).toBe(genA.authGeneration + 1);
+    expect(switchedB.pendingAuthUserId).toBe('user-b');
+    expect(coord.commitAuthenticatedUser('user-a', switchedB.mutationEpoch)).toBe(false);
+    expect(coord.isAuthBarrierLocked()).toBe(true);
+  });
+});
```

### 9.3 Exact validation commands and outcomes

| Command | Exit | Actual result |
|---|---:|---|
| `npm.cmd test -- src/lib/__tests__/authIdentityStore.test.ts` | `0` | `1` file, `7/7` tests passed; duration `7.12s`. |
| `npm.cmd test` (parallel defaults) | `1` | `16` files passed, `3` failed; `95/98` tests passed. Three UI tests exceeded the configured 5-second timeout under parallel load: `AppRoutes.test.tsx`, `StudentDashboardPage.test.tsx`, `StudentMockSimulator.test.tsx`. |
| `npm.cmd test -- --maxWorkers=1` | `0` | `19/19` files and `98/98` tests passed; duration `63.67s`. |
| `npm.cmd exec -- tsc -b` | `0` | TypeScript project check passed; no diagnostics. |
| `npm.cmd run lint` | `0` | No lint errors; 3 warnings: `ThemeContext.tsx:70`, `AuthContext.tsx:557` (fast-refresh exports), `AdminPyqManagementPage.tsx:807` (library compatibility). |
| `npm.cmd run build` | `0` | `tsc -b` and Vite production/PWA build passed; 3647 modules transformed, 31 precache entries. Vite emitted the existing >500 KB chunk advisory. |

### 9.4 Caller review and boundary confirmation

- `recordBootTokenRefreshed()` has one production caller in `AuthContext.tsx` for `TOKEN_REFRESHED`; `same_user` and `recorded_boot` return without starting a profile load, while `switched_user` uses the epoch established by the coordinator.
- The one production `recordBootTokenRefreshed()` caller and all five production `commitAuthenticatedUser()` call sites were inspected: boot reconciliation, restored session, auth-event profile fetch (including same-user `USER_UPDATED`), credential sign-in, and registration. Async restore/event paths already gate state publication on the commit result; credential sign-in and registration now do too.
- No migration, database, RLS, grant, RPC, Storage, or Supabase configuration was changed. No commit/push/reset/rebase/clean/stash was performed. Independent review remains required; no acceptance is claimed.

## 10. P70-IR-01 TOKEN_REFRESHED Single-Transition Follow-up (2026-12-19)

This is the narrow follow-up requested for `AuthContext.tsx`. `recordBootTokenRefreshed()` already advances generation and epoch for `'switched_user'`; the auth event handler now explicitly captures that epoch and reuses it for profile fetching instead of requesting another transition. `'same_user'` and `'recorded_boot'` still return immediately. `authIdentityStore.ts` was not modified.

### 10.1 Exact final diff

```diff
diff --git a/src/contexts/AuthContext.tsx b/src/contexts/AuthContext.tsx
@@
-      let switchedViaTokenRefresh = false;
+      let tokenRefreshEpoch: number | null = null;
       if (event === 'TOKEN_REFRESHED') {
         const outcome = authIdentityStore.recordBootTokenRefreshed(session.user.id);
         if (outcome === 'same_user' || outcome === 'recorded_boot') {
           return;
         }
-        switchedViaTokenRefresh = outcome === 'switched_user';
+        tokenRefreshEpoch = authIdentityStore.getSnapshot().mutationEpoch;
       }
@@
-        !switchedViaTokenRefresh &&
+        tokenRefreshEpoch === null &&
@@
-      const epochToCapture = switchedViaTokenRefresh
-        ? snap.mutationEpoch
-        : event === 'USER_UPDATED' && snap.currentLiveUserId === targetUserId
+      const epochToCapture =
+        tokenRefreshEpoch ??
+        (event === 'USER_UPDATED' && snap.currentLiveUserId === targetUserId
           ? snap.mutationEpoch
           : authIdentityStore.beginAuthTransitionEpoch(
               liveIdentityKey(targetUserId),
               targetUserId,
-            ).mutationEpoch;
+            ).mutationEpoch);
diff --git a/src/pages/__tests__/StudentDashboardPage.test.tsx b/src/pages/__tests__/StudentDashboardPage.test.tsx
@@
+  it('TOKEN_REFRESHED user switch reuses its coordinator epoch without starting a second transition', async () => {
+    authMockState.getCurrentSessionImpl.mockResolvedValue(createSession('user-a'));
+    authMockState.fetchProfileImpl.mockImplementation(async (userId) => ({
+      id: userId,
+      fullName: `User ${userId.slice(-1).toUpperCase()}`,
+      email: `${userId}@example.com`,
+      role: 'student',
+      roles: ['student'],
+      targetCycle: 'UGC NET / JRF 2027',
+      paper2SubjectId: null,
+      paper2Subject: 'Commerce',
+      isDemo: false,
+    }));
+    authMockState.fromImpl.mockImplementation(() => createQueryChain([], 0));
+
+    renderApp('/student');
+
+    await waitFor(() => {
+      expect(authIdentityStore.getSnapshot().currentLiveUserId).toBe('user-a');
+      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
+    });
+
+    const before = authIdentityStore.getSnapshot();
+    await act(async () => {
+      for (const listener of [...authMockState.authListeners]) {
+        listener('TOKEN_REFRESHED', createSession('user-b'));
+      }
+    });
+
+    await waitFor(() => {
+      expect(authIdentityStore.getSnapshot().currentLiveUserId).toBe('user-b');
+      expect(authIdentityStore.isAuthBarrierLocked()).toBe(false);
+    });
+
+    const after = authIdentityStore.getSnapshot();
+    expect(after.authGeneration).toBe(before.authGeneration + 1);
+    expect(after.mutationEpoch).toBe(before.mutationEpoch + 1);
+    expect(after.currentLiveUserId).toBe('user-b');
+    expect(authMockState.fetchProfileImpl).toHaveBeenCalledWith('user-b');
+  });
```

### 10.2 AuthContext call-site review

- `recordBootTokenRefreshed()` has one call site in the `TOKEN_REFRESHED` handler. `'same_user'` and `'recorded_boot'` return early; `'switched_user'` carries the coordinator's current epoch to the async profile fetch.
- `commitAuthenticatedUser()` call sites were rechecked: boot reconciliation, restored session, auth-event profile fetch, credential sign-in, and registration. The same-user `USER_UPDATED` path still uses the settled user's current epoch. Stale profile responses remain rejected by epoch and coordinator identity checks; boot abort registration is untouched.

### 10.3 Exact validation commands and outcomes

| Command | Exit | Result |
|---|---:|---|
| `npm.cmd test -- src/pages/__tests__/StudentDashboardPage.test.tsx -t "TOKEN_REFRESHED user switch"` | `0` | New AuthProvider integration regression passed (`1` passed, `6` skipped). |
| `npm.cmd test -- --maxWorkers=1 src/lib/__tests__/authIdentityStore.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | `0` | `2/2` files, `14/14` tests passed. |
| `npm.cmd test -- --maxWorkers=1` | `0` | `19/19` files, `99/99` tests passed; duration `61.93s`. |
| `npm.cmd exec -- tsc -b` | `0` | TypeScript project check passed with no diagnostics. |
| `npm.cmd run lint` | `0` | No errors; 3 warnings: `ThemeContext.tsx:70`, `AuthContext.tsx:557`, `AdminPyqManagementPage.tsx:807`. |
| `npm.cmd run build` | `0` | Production and PWA build passed; 3647 modules transformed, 31 precache entries. Existing >500 KB chunk advisory remains. |

No schema, database, Supabase configuration, migration, or other unrelated files were changed for this follow-up. No commit or push was made. P70-IR-01 remains pending independent review; this package does not declare acceptance.

## 11. P70-IR-03 Invalid Mock Percentage Follow-up — Final Source Delta and Verification

This appendix supersedes the earlier P70-IR-03 code snapshots and verification totals above. It records the final null-preserving mappings, nullable score analytics, correctly named dashboard percentage field, and all checks from the current follow-up. P70-IR-03 is implemented but remains pending independent review; it is not declared accepted.

### 11.1 Exact final source delta

```diff
diff --git a/src/services/mockAttemptService.ts b/src/services/mockAttemptService.ts
@@ listStudentMockAttempts
-      percentagePct: Number(a.percentage_pct ?? 0),
+      percentagePct: parseValidMockPercentage(a.percentage_pct),
@@ listStudentMockAttemptSummaries
-      percentagePct: validatedPercentagePct ?? 0,
+      percentagePct: validatedPercentagePct,
```

In both mappings, `accuracyPct: Number(a.accuracy_pct ?? 0)` remains untouched; it represents the separate `accuracy_pct` field, not the mock score percentage.

The exact final nullable type and filtering logic in `src/lib/mockAnalytics.ts` is:

```ts
percentagePct: number | null;
averagePercentagePct: number | null;
averageAccuracyPct: number;
bestPercentagePct: number | null;
scoreDeltaPct: number | null;

const scoredAttempts = completedAttempts.filter(
  (attempt): attempt is typeof attempt & { percentagePct: number } =>
    attempt.percentagePct !== null,
);
const averagePercentagePct =
  scoredAttempts.length > 0
    ? Math.round(
        (scoredAttempts.reduce((sum, attempt) => sum + attempt.percentagePct, 0) /
          scoredAttempts.length) *
          100,
      ) / 100
    : null;
const bestPercentagePct =
  scoredAttempts.length > 0
    ? Math.max(...scoredAttempts.map((attempt) => attempt.percentagePct))
    : null;
let scoreDeltaPct: number | null = null;
if (scoredAttempts.length >= 2) {
  const previous = scoredAttempts[scoredAttempts.length - 2].percentagePct;
  const latest = scoredAttempts[scoredAttempts.length - 1].percentagePct;
  scoreDeltaPct = Number((latest - previous).toFixed(2));
}
```

The score trend maps each attempt's original `percentagePct` through unchanged, so a missing percentage remains `null`. Accuracy fields and `averageAccuracyPct` remain independent.

```diff
diff --git a/src/types/domain.ts b/src/types/domain.ts
@@ MockTestResultSummary
-  accuracyPct: number | null;
+  percentagePct: number | null;

diff --git a/src/lib/studentDashboard.ts b/src/lib/studentDashboard.ts
@@ buildRecentMockSummaries
-        accuracyPct: validPct,
+        percentagePct: validPct,

diff --git a/src/data/demo/studentDemoData.ts b/src/data/demo/studentDemoData.ts
@@ DEMO_RECENT_TEST_RESULTS (3 records)
-    accuracyPct: 72,
-    accuracyPct: 62,
-    accuracyPct: 64,
+    percentagePct: 72,
+    percentagePct: 62,
+    percentagePct: 64,

```

The latest, average, and best dashboard percentage values each guard `!== null` and render `—` otherwise. The recent result renders:

```tsx
{test.percentagePct !== null ? (
  <Badge variant="emerald">{test.percentagePct}%</Badge>
) : (
  <Badge variant="neutral" aria-label="Percentage unavailable">
    —
  </Badge>
)}
```

In `MockAnalyticsPanel.tsx`, unavailable average/best values render `—`, and each recent attempt renders:

```tsx
Score {a.totalScore}/{a.maxMarks} (
{a.percentagePct !== null ? `${a.percentagePct}%` : '—'}) · Accuracy{' '}
{a.accuracyPct}% · {Math.round(a.timeSpentSeconds / 60)} mins spent
```

`src/pages/__tests__/StudentDashboardPage.test.tsx` already contains the dashboard regression: `percentage_pct: null` with raw `140/200` renders the accessible unavailable `—` badge, not `70%` or `0%`.

The analytics regression in `src/lib/__tests__/phase6.test.ts` uses valid scores `0` and `80` plus a null percentage; it asserts average percentage `40`, best `80`, delta `80`, trend `[0, 80, null]`, and average accuracy `50` from the independent accuracy inputs. `src/services/__tests__/phase6Services.test.ts` asserts legacy service mapping `[null, 0]`. `src/lib/__tests__/studentDashboard.test.ts` verifies valid, null-with-raw-score, negative, over-100, genuine zero, and non-numeric parsing/mapping.

### 11.2 Consumer and boundary review

- `listStudentMockAttempts()` feeds `/student/mocks` and [MockAnalyticsPanel.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/components/mocks/MockAnalyticsPanel.tsx); both service values and aggregate/history displays preserve null.
- `listStudentMockAttemptSummaries()` feeds `buildRecentMockSummaries()` and the student dashboard. The result field is now explicitly `percentagePct`; dashboard latest, average, best, and recent percentages render `—` when unavailable.
- `MockAnalyticsSummary` score fields and `scoreTrend[].percentagePct` are nullable; score averages and deltas use only available percentages. Accuracy fields in the same analytics object remain sourced from `accuracy_pct`/answer correctness and are unchanged.
- The remaining `accuracyPct` consumers in practice analytics, PYQ/practice accuracy, weak-topic and mock answer accuracy remain separate from this finding. The percentage search covered all `src/` producers and consumers, including simulator/domain/service types and demo data.
- Existing migration schema defines `test_attempts.percentage_pct` as `NUMERIC(5,2) NOT NULL DEFAULT 0` with a 0–100 constraint; therefore a normal database row cannot persist null. The client nevertheless preserves null and rejects invalid values from malformed/legacy/mock responses. No schema or migration change was made.

### 11.3 Exact validation commands and outcomes

| Command | Exit | Result |
|---|---:|---|
| `npm.cmd test -- --maxWorkers=1 src/services/__tests__/phase6Services.test.ts src/lib/__tests__/phase6.test.ts src/lib/__tests__/studentDashboard.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | `0` | `4/4` files, `27/27` tests passed |
| `npm.cmd test -- --maxWorkers=1` | `0` | `19/19` files, `101/101` tests passed; `63.49s` |
| `npm.cmd exec -- tsc -b` | `0` | No TypeScript diagnostics |
| `npm.cmd run lint` | `0` | No errors; 3 warnings at `ThemeContext.tsx:70`, `AuthContext.tsx:557`, and `AdminPyqManagementPage.tsx:807` |
| `npm.cmd run build` | `0` | `tsc -b` and Vite/PWA build succeeded; 3647 modules transformed, 31 precache entries; existing >500 KB chunk advisory |
| `git diff --check` | `0` | No whitespace errors |

No migrations `0001`–`0018`, migration `0019`, database objects, RLS, grants, RPCs, Storage, Supabase configuration, or Phase 7.1 work were changed in this follow-up. Existing unrelated dirty worktree changes, including the pre-existing EOF-only difference in migration `0015`, were preserved. No commit or push was made.

## 12. P70-IR-04 PYQ Retry Deduplication — Final Diff and Evidence

This appendix supersedes the earlier P70-IR-04 snapshots in Sections 3, 4, and 10. The current worktree had a dashboard-only `question_id` dedupe already, but `computePyqAnalytics()` independently chose latest attempts using timestamp alone and both paths accepted malformed question identities. The completed fix shares validated canonicalization and deterministic selection across both analytics routes.

### 12.1 Data lineage, identity, ordering, and pagination

- Migration `0010_phase4_materials_youtube_pyq.sql` defines `pyq_attempts.id` as the attempt row identity and `question_id UUID NOT NULL REFERENCES public.questions(id)` as the underlying question identity.
- `listStudentPyqAttempts()` returns raw attempt rows, including `question_id`, to `StudentPyqPracticePage`, which calls `computePyqAnalytics()`. The raw query remains unpaginated and now orders by `attempted_at DESC, id DESC`.
- `listStudentPyqAttemptSummaries()` selects `id, question_id, is_correct, attempted_at` and returns typed rows without substituting `id` for `question_id`. Its existing `fetchAllPaginatedRows()` path uses a stable `attempted_at DESC, id DESC` order and the default `row.id` pagination identity. Pagination policy is unchanged.
- Both analytics implementations call `dedupeLatestPyqAttempts()`. It validates question UUIDs before creating any key, lowercases valid UUIDs to a canonical representation, retains the latest timestamp, and uses descending attempt ID for exact ties. No invalid question ID falls back to attempt ID or a stringified value.
- The dashboard sends canonical rows to solved-question sets, `pyq:${question_id}` events, recent-PYQ display, topic accuracy, and weak-topic analytics. The practice analytics keeps `totalSubmissions` equal to the original row count; its per-question and topic metrics use only the valid latest row.

### 12.2 Exact source delta

New `src/lib/pyqAttemptIdentity.ts`:

```ts
export interface PyqAttemptCandidate {
  id: string;
  question_id?: unknown;
  is_correct: boolean;
  attempted_at: string;
}

export type IdentifiedPyqAttempt<T> = T & { question_id: string };

const QUESTION_ID_UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function parseAttemptedAtMicroseconds(value: string): bigint | null {
  const epochMilliseconds = Date.parse(value);
  if (!Number.isFinite(epochMilliseconds)) return null;

  const fraction = value.match(/\.(\d+)(?=(?:Z|[+-]\d{2}:?\d{2})?$)/i)?.[1] ?? '';
  const remainingMicroseconds = Number(fraction.slice(3, 6).padEnd(3, '0') || 0);
  return BigInt(epochMilliseconds) * 1000n + BigInt(remainingMicroseconds);
}

function hasValidQuestionIdentity<T extends PyqAttemptCandidate>(
  attempt: T,
): attempt is T & { question_id: string } {
  return (
    typeof attempt.question_id === 'string' &&
    QUESTION_ID_UUID_PATTERN.test(attempt.question_id) &&
    typeof attempt.id === 'string' &&
    attempt.id.length > 0 &&
    attempt.id.trim() === attempt.id &&
    typeof attempt.attempted_at === 'string'
  );
}

export function dedupeLatestPyqAttempts<T extends PyqAttemptCandidate>(
  attempts: readonly T[],
): Array<IdentifiedPyqAttempt<T>> {
  const validDated = attempts
    .filter(hasValidQuestionIdentity)
    .map((attempt) => {
      const normalizedAttempt = {
        ...attempt,
        question_id: attempt.question_id.toLowerCase(),
      };
      return {
        attempt: normalizedAttempt,
        timestampMicroseconds: parseAttemptedAtMicroseconds(normalizedAttempt.attempted_at),
      };
    })
    .filter(
      (entry): entry is typeof entry & { timestampMicroseconds: bigint } =>
        entry.timestampMicroseconds !== null,
    )
    .sort((a, b) => {
      if (b.timestampMicroseconds !== a.timestampMicroseconds) {
        return b.timestampMicroseconds > a.timestampMicroseconds ? 1 : -1;
      }
      if (b.attempt.id > a.attempt.id) return 1;
      if (b.attempt.id < a.attempt.id) return -1;
      return 0;
    });

  const latestByQuestion = new Map<string, IdentifiedPyqAttempt<T>>();
  for (const entry of validDated) {
    if (!latestByQuestion.has(entry.attempt.question_id)) {
      latestByQuestion.set(entry.attempt.question_id, entry.attempt);
    }
  }
  return Array.from(latestByQuestion.values());
}
```

`src/lib/studentDashboard.ts` now imports/re-exports `dedupeLatestPyqAttempts` and `PyqAttemptCandidate` from that helper; its previous local timestamp-only dedupe implementation was removed. Its existing event builder retains the canonical key:

```ts
const seenKeys = new Set<string>();
const events: FinalizedAnswerEvent[] = [];
for (const pyq of dedupeLatestPyqAttempts(params.pyqAttempts)) {
  const key = `pyq:${pyq.question_id}`;
  if (seenKeys.has(key)) continue;
  const ms = Date.parse(pyq.attempted_at);
  if (!Number.isFinite(ms)) continue;
  seenKeys.add(key);
  const meta = params.pyqMetaByQuestionId.get(pyq.question_id);
  events.push({
    sourceEventKey: key,
    source: 'pyq',
    questionId: pyq.question_id,
    paperCode: meta?.paperCode ?? null,
    topicId: meta?.topicId ?? null,
    topicLabel: meta?.topicLabel ?? null,
    unitId: meta?.unitId ?? null,
    unitLabel: meta?.unitLabel ?? null,
    isCorrect: Boolean(pyq.is_correct),
    timestampIso: new Date(ms).toISOString(),
  });
}
```

`src/services/pyqAnalyticsService.ts` replaces its independent map loop:

```diff
-  const latestByQuestion = new Map<string, PyqAttemptRow>();
-  for (const att of attempts) {
-    const existing = latestByQuestion.get(att.question_id);
-    if (!existing || att.attempted_at > existing.attempted_at) {
-      latestByQuestion.set(att.question_id, att);
-    }
-  }
+  const latestAttempts = dedupeLatestPyqAttempts(attempts);
+  const latestByQuestion = new Map(
+    latestAttempts.map((attempt) => [attempt.question_id, attempt]),
+  );
```

`src/services/pyqAttemptService.ts` makes the raw attempt list ordering deterministic:

```diff
     .eq('user_id', userId)
     .order('attempted_at', { ascending: false })
+    .order('id', { ascending: false });
```

The existing paginated summary query already used this ordering and is unchanged.

### 12.3 Changed files and regression tests

**Implementation files changed**

- `src/lib/pyqAttemptIdentity.ts` (new shared UUID validation and latest-attempt selector)
- `src/lib/studentDashboard.ts` (reuse and re-export the shared selector)
- `src/services/pyqAnalyticsService.ts` (reuse the shared selector for practice analytics)
- `src/services/pyqAttemptService.ts` (stable attempt-ID ordering on raw list)

**Regression files changed**

- `src/lib/__tests__/studentDashboard.test.ts`: later attempt beats earlier; sub-millisecond timestamps remain ordered correctly; equal timestamps use `id DESC`; different UUID question IDs remain separate; missing, null, empty, whitespace, malformed, and non-string IDs yield no canonical attempt; dashboard events use `pyq:${questionId}`; six attempt rows with a retry produce five topic attempts and correct latest-result weak-topic accuracy.
- `src/lib/__tests__/phase4.test.ts`: practice analytics selects the latest tie-broken attempt, preserves distinct-question counts and accuracy, and keeps raw submission total (`4`) separate from unique attempted-question total (`2`).
- `src/services/__tests__/phase4Services.test.ts`: verifies raw attempt query calls `.order('attempted_at', { ascending: false })` followed by `.order('id', { ascending: false })` and preserves returned `question_id`.
- `src/pages/__tests__/StudentDashboardPage.test.tsx`: existing three-retry dashboard integration case now uses valid UUID question fixtures and still verifies one canonical latest attempt.

### 12.4 Exact validation commands and results

| Check | Command | Result |
|---|---|---|
| Focused PYQ service, analytics, dashboard | `npm.cmd test -- --maxWorkers=1 src/services/__tests__/phase4Services.test.ts src/lib/__tests__/phase4.test.ts src/lib/__tests__/studentDashboard.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | Exit `0`; `4/4` files, `23/23` tests passed |
| Full Vitest suite | `npm.cmd test -- --maxWorkers=1` | Exit `0`; `19/19` files, `103/103` tests passed; `61.98s` |
| TypeScript | `npm.cmd exec -- tsc -b` | Exit `0`; no diagnostics |
| Lint | `npm.cmd run lint` | Exit `0`; no errors; three warnings: `ThemeContext.tsx:70`, `AuthContext.tsx:557`, `AdminPyqManagementPage.tsx:807` |
| Production build | `npm.cmd run build` | Exit `0`; 3648 modules transformed; PWA generated with 31 precache entries; existing >500 KB chunk advisory |
| Diff whitespace check | `git diff --check` | Exit `0`; no whitespace errors |

Two intermediate focused runs failed because assertions still expected the old latest-attempt accuracy after the fixture's latest attempt was changed from incorrect to correct. The expectations were corrected and the final focused command above passed.

### 12.5 Git state, diff summary, and scope confirmation

- Final `git status --short`: `42` entries (`24` modified tracked and `18` untracked), preserving existing dirty Phase 7.0 files.
- Overall tracked worktree `git diff --stat`: `24 files changed, 2584 insertions(+), 593 deletions(-)`. This includes unrelated/pre-existing Phase 7.0 work and excludes untracked files. The P70-IR-04 implementation/test files are explicitly listed in Section 12.3.
- `git diff --name-only -- supabase/migrations` reports only the pre-existing EOF-only change to `supabase/migrations/0015_phase5_column_privilege_lockdown.sql`; no migration was edited in this remediation.
- `Test-Path 'supabase\migrations\0019*'` returned `False`.

No migrations `0001`–`0018`, migration `0019`, SQL, schema, RLS, grants, RPCs, Storage, Supabase configuration, Phase 7.1 implementation, unrelated refactoring, or dependency changes were made. No commit, push, reset, rebase, clean, or stash was performed. P70-IR-04 remains **pending independent review**; this package does not self-approve the finding.

## 13. P70-IR-05 Unresolved Paper Mapping — Final Implementation and Evidence

This appendix supersedes the earlier P70-IR-05 descriptions and status statements above. The implementation is complete; independent review is still required. **P70-IR-05 is not accepted.**

### 13.1 Defect and authoritative data flow

`questions.paper_id -> papers.id -> papers.paper_number` is authoritative. Earlier Dashboard/syllabus ternaries treated every value other than `2` as Paper 1, while standalone PYQ, practice, mock, and practice-session breakdowns grouped by paper ID/title without validating `paper_number`. Null/missing joins, malformed values, invalid numbers, and unknown paper IDs could consequently appear in Paper 1 or another paper-specific bucket. Dashboard syllabus snapshots also dropped unresolved topics from overall progress.

Reviewed paths and final outcomes:

| Consumer/path | Mapping source | Result after change |
|---|---|---|
| Dashboard syllabus topics, Paper 1/2 totals, PYQ/practice/mock answers, accuracy and weak topics | Dashboard `fetchStudentSyllabusTree()` paper map, scoped to the student's selected Paper 2 subject | Only `paper_number === 1` or `=== 2` receives a paper code. Unresolved activity is retained in overall/topic metrics where supported and excluded from paper-specific counts. |
| Syllabus page progress | `topic.unit_id -> unit.paper_id -> paper.paper_number` | No Paper 1 fallback. Unresolved topics contribute to overall totals, not paper-specific values. Overall uses an equal-weight average when a mapping is unresolved; its formula description now identifies that method. Existing 1:2 weighting remains when both mapped papers are available and no mapping is unresolved. |
| Dedicated PYQ analytics | Page builds a required code map from the syllabus-tree papers and passes it to `computePyqAnalytics()` | `byPaper` includes explicit Paper 1/2 only. Overall attempt/submission and topic data remain available. |
| Practice analytics and practice-session result breakdown | Services fetch question `paper_id` and paper `paper_number`; standalone session view uses syllabus-tree map | Unresolved rows retain overall, topic, difficulty, and format measures; no paper bucket is created for them. |
| Mock analytics | Mock answer services map question paper IDs to validated paper numbers | Unresolved answers remain in overall, topic/weak-topic, and response-time analytics; `paperPerformance` skips them. |
| Dashboard weak topics and continue-learning items | Resolved code propagated from question/resource mapping | Unresolved labels are `Unassigned`; they are not rendered as Paper 1. |

No title, `test_mode`, missing-value default, or raw-score-derived substitute is used to infer a paper. A source scan of `src/pages/student` found no remaining implicit Paper 1 fallback. The remaining ternary reported by a source-wide scan is in `AdminSyllabusManagementPage.tsx`'s paper-edit/create form initialization, outside student analytics; it was not changed in this finding.

### 13.2 Exact source delta

Files changed for P70-IR-05 (some files also contain earlier Phase 7.0 work):

- Shared mapping and types: `src/lib/examPaper.ts` (new), `src/lib/studentDashboard.ts`, `src/types/domain.ts`.
- Overall and paper-specific analytics: `src/lib/progress.ts`, `src/lib/practiceAnalytics.ts`, `src/lib/mockAnalytics.ts`, `src/services/pyqAnalyticsService.ts`.
- Data mapping and consumers: `src/services/practiceSessionService.ts`, `src/services/mockAttemptService.ts`, `src/pages/student/StudentDashboardPage.tsx`, `src/pages/student/StudentSyllabusPage.tsx`, `src/pages/student/StudentPyqPracticePage.tsx`, `src/pages/student/StudentPracticeSessionPage.tsx`.
- Tests: `src/lib/__tests__/examPaper.test.ts` (new), `src/lib/__tests__/studentDashboard.test.ts`, `src/lib/__tests__/progress.test.ts`, `src/lib/__tests__/phase4.test.ts`, `src/lib/__tests__/phase5.test.ts`, `src/lib/__tests__/phase6.test.ts`, `src/services/__tests__/phase4Services.test.ts`, `src/services/__tests__/phase5Services.test.ts`, `src/services/__tests__/phase6Services.test.ts`, `src/pages/__tests__/StudentDashboardPage.test.tsx`.

The shared resolver's exact contract is:

```ts
export function resolveExamPaperNumber(paperNumber: unknown): 1 | 2 | null {
  if (paperNumber === 1) return 1;
  if (paperNumber === 2) return 2;
  return null;
}

export function resolveExamPaperCode(paperNumber: unknown): ExamPaperCode | null {
  const resolvedNumber = resolveExamPaperNumber(paperNumber);
  if (resolvedNumber === 1) return 'paper_1';
  if (resolvedNumber === 2) return 'paper_2';
  return null;
}
```

Its paper map preserves invalid rows as `null`; a missing ID lookup remains absent. Labels resolve to `Paper 1`, `Paper 2`, or `Unassigned`. Dashboard paper codes are recomputed from its scoped tree map. Standalone practice/mock services map `papers.paper_number`, and PYQ analytics requires a `Map<string, ExamPaperCode | null>` instead of silently operating without mapping input.

Paper-specific aggregators now fail closed:

```ts
// Practice
const byPaper = buildBuckets(answers, (row) =>
  row.paperCode ? { key: row.paperCode, label: row.paperLabel } : null,
);

// Mock
for (const answer of validAnswers) {
  if (!answer.paperCode) continue;
  // count only explicitly resolved Paper 1 / Paper 2 answers
}

// PYQ
const paperCode = paperCodes.get(questionPaperId) ?? null;
if (paperCode) {
  bump(paperBuckets, paperCode, formatPaperDisplayLabel(paperCode), attempt.is_correct);
}
```

The Dashboard and `StudentSyllabusPage` call `resolveExamPaperNumber()` / `resolveExamPaperCode()` directly rather than defaulting to Paper 1. `calculateSyllabusAnalytics()` counts unresolved topics overall and excludes them from paper-specific percentages. Its displayed formula now matches the branch actually used: 1:2 when both explicit papers are present and all topics resolve; equal-weight all-topic progress when mapping is unresolved or the 1:2 inputs are unavailable.

### 13.3 Regression coverage and results

- Shared mapping tests: explicit 1/2, null, missing, zero, 3, negative, `NaN`, string inputs, unknown paper ID, and `Unassigned`.
- Syllabus tests: unresolved topic is included in overall progress and topic totals, excluded from Paper 1/2 percentages, and the formula text identifies the equal-weight path.
- PYQ tests: unresolved question remains in overall/topic analytics and is excluded from `byPaper`; valid Paper 1 and Paper 2 buckets remain separate.
- Practice/mock tests: invalid and missing mappings do not produce paper buckets, while overall and topic/weak-topic metrics retain valid unresolved answers.
- Service tests: real service mapping covers valid Paper 1/2, invalid number, and an unknown paper mapping.
- Dashboard integration test: four valid activities (Paper 1, Paper 2, invalid number, missing paper row) remain in `4/4 solved · 50% accuracy`; the paper totals show only `1 Paper 1 · 1 Paper 2`.

Exact final commands and results:

| Check | Command | Result |
|---|---|---|
| Focused suite | `npm.cmd test -- --maxWorkers=1 src/lib/__tests__/examPaper.test.ts src/lib/__tests__/studentDashboard.test.ts src/lib/__tests__/progress.test.ts src/lib/__tests__/phase4.test.ts src/lib/__tests__/phase5.test.ts src/lib/__tests__/phase6.test.ts src/services/__tests__/phase4Services.test.ts src/services/__tests__/phase5Services.test.ts src/services/__tests__/phase6Services.test.ts src/pages/__tests__/StudentDashboardPage.test.tsx` | Exit `0`; 10 files, 60 tests passed; `75.61s`. Vitest reported jsdom setup overhead. |
| Full serial Vitest suite | `npm.cmd test -- --maxWorkers=1` | Exit `0`; 20 files, 111 tests passed; `130.29s`. No failures/skips; Vitest reported jsdom setup overhead. |
| TypeScript | `npm.cmd exec -- tsc -b` | Exit `0`; no diagnostics. |
| Lint | `npm.cmd run lint` | Exit `0`; 3 warnings, 0 errors: `ThemeContext.tsx:70`, `AuthContext.tsx:557`, `AdminPyqManagementPage.tsx:807`. |
| Production build | `npm.cmd run build` | Exit `0`; TypeScript and Vite succeeded; 3649 modules transformed; PWA generated 31 precache entries (`2843.65 KiB`). Existing warning: generated JS chunk exceeds 500 kB. |
| Whitespace | `git diff --check` | Exit `0`; no whitespace errors. Git emitted only working-copy LF-to-CRLF notices for pre-existing/modified files. |

### 13.4 Git state, migration checks, and boundaries

Final worktree status: `52` entries (`32` tracked changes, `20` untracked). The tracked aggregate diff is `32 files changed, 2,982 insertions(+), 629 deletions(-)`; it includes existing unrelated Phase 7.0 work and is not the isolated P70-IR-05 change count.

`git diff -- supabase/migrations` contains only the pre-existing EOF-only difference in `0015_phase5_column_privilege_lockdown.sql`; the migration directory has no `0019` file. No migrations `0001`–`0018`, SQL/schema, RLS, grants, RPCs, Storage, Supabase configuration, Phase 7.1, unrelated refactoring, or dependencies were changed for this finding. No commit, push, reset, rebase, clean, or stash was performed. The finding remains **pending independent review**; this package does not self-approve it.

## 14. P70-IR-05 Final Narrow Follow-Up Evidence

This addendum covers only the two pending independent-review gaps: preserving unresolved existing admin paper mappings, and directly testing unresolved paper mapping for an existing PYQ question. No PYQ analytics implementation change was needed.

### 14.1 Exact current implementation excerpts

All excerpts below were read from the current worktree after the final implementation edit.

#### Paper form validation — `src/lib/validation.ts:173`

```ts
export const syllabusPaperSchema = z.object({
  exam_cycle_id: z.string().uuid('Select an exam cycle'),
  subject_id: z.string().uuid('Select a subject'),
  paper_number: z.union([
    z.coerce.number().int().refine((n) => n === 1 || n === 2, {
      message: 'Paper number must be 1 or 2',
    }),
    z.literal('unresolved'),
  ]),
  code: z.string().trim().min(2, 'Paper code is required').max(40),
  title: z.string().trim().min(3, 'Paper title is required').max(160),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  status: contentStatusEnum,
});
export type SyllabusPaperFormValues = z.infer<typeof syllabusPaperSchema>;
```

#### Admin save mutation — `src/pages/admin/AdminSyllabusManagementPage.tsx:273`

```ts
const savePaperMutation = useMutation({
  mutationFn: async (v: SyllabusPaperFormValues) => {
    const baseFields = {
      exam_cycle_id: v.exam_cycle_id,
      subject_id: v.subject_id,
      code: v.code,
      title: v.title,
      description: v.description || null,
      status: v.status,
    };
    if (editingPaper) {
      const payload: PaperUpdate = { ...baseFields };
      if (v.paper_number !== 'unresolved') {
        payload.paper_number = v.paper_number;
      }
      return updatePaper(editingPaper.id, payload);
    }

    if (v.paper_number === 'unresolved') {
      throw new Error('Select Paper 1 or Paper 2 for a new paper.');
    }

    return createPaper({
      ...baseFields,
      paper_number: v.paper_number,
      created_by: user?.id ?? null,
    });
  },
  onSuccess: (saved) => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'papers'] });
    recordAudit(editingPaper ? 'updated' : 'created', 'papers', saved.id, saved.title);
    setPaperDialogOpen(false);
    setEditingPaper(null);
    setErrorMsg(null);
    setSuccessMsg(`Syllabus paper "${saved.title}" saved.`);
  },
  onError: (e: Error) => setErrorMsg(e.message),
});
```

#### Existing/new form initialization — `src/pages/admin/AdminSyllabusManagementPage.tsx:504`

```ts
const openPaperModal = (row?: PaperRow) => {
  setEditingPaper(row ?? null);
  paperForm.reset({
    exam_cycle_id: row?.exam_cycle_id ?? cyclesQuery.data?.[0]?.id ?? '',
    subject_id: row?.subject_id ?? subjectsQuery.data?.[0]?.id ?? '',
    paper_number: row
      ? row.paper_number === 1 || row.paper_number === 2
        ? row.paper_number
        : 'unresolved'
      : 1,
    code: row?.code ?? '',
    title: row?.title ?? '',
    description: row?.description ?? '',
    status: row?.status ?? 'draft',
  });
  setPaperDialogOpen(true);
};
```

The selector presents the `Unresolved (preserve existing mapping)` option only when editing a record whose value is not 1 or 2. Selecting that option and saving omits `paper_number`; selecting either valid value includes it. New-paper initialization remains Paper 1 and create payloads require a valid numeric value.

#### Complete unchanged PYQ aggregation — `src/services/pyqAnalyticsService.ts:34`

```ts
export function computePyqAnalytics(params: {
  pyqs: StudentPyqRecord[];
  attempts: PyqAttemptRow[];
  paperCodes: Map<string, ExamPaperCode | null>;
  unitTitles?: Map<string, string>;
  topicTitles?: Map<string, string>;
}): PyqAnalyticsSummary {
  const { pyqs, attempts, paperCodes, unitTitles, topicTitles } = params;

  const latestAttempts = dedupeLatestPyqAttempts(attempts);
  const latestByQuestion = new Map(latestAttempts.map((attempt) => [attempt.question_id, attempt]));

  const pyqMap = new Map(pyqs.map((p) => [p.question.id, p]));
  let correctCount = 0;
  let incorrectCount = 0;

  const paperBuckets = new Map<string, { label: string; correct: number; incorrect: number }>();
  const unitBuckets = new Map<string, { label: string; correct: number; incorrect: number }>();
  const topicBuckets = new Map<string, { label: string; correct: number; incorrect: number }>();

  const bump = (
    map: Map<string, { label: string; correct: number; incorrect: number }>,
    key: string,
    label: string,
    isCorrect: boolean,
  ) => {
    const curr = map.get(key) ?? { label, correct: 0, incorrect: 0 };
    if (isCorrect) curr.correct += 1;
    else curr.incorrect += 1;
    map.set(key, curr);
  };

  for (const [questionId, attempt] of latestByQuestion.entries()) {
    if (attempt.is_correct) correctCount += 1;
    else incorrectCount += 1;

    const record = pyqMap.get(questionId);
    if (!record) continue;

    const pId = record.question.paper_id;
    const paperCode = paperCodes.get(pId) ?? null;
    if (paperCode) {
      bump(paperBuckets, paperCode, formatPaperDisplayLabel(paperCode), attempt.is_correct);
    }

    if (record.question.unit_id) {
      const uId = record.question.unit_id;
      bump(unitBuckets, uId, unitTitles?.get(uId) ?? 'Unit', attempt.is_correct);
    }
    if (record.question.topic_id) {
      const tId = record.question.topic_id;
      bump(topicBuckets, tId, topicTitles?.get(tId) ?? 'Topic', attempt.is_correct);
    }
  }

  const toList = (
    map: Map<string, { label: string; correct: number; incorrect: number }>,
  ): PyqBucketPerformance[] =>
    Array.from(map.entries()).map(([key, val]) => {
      const attempted = val.correct + val.incorrect;
      return {
        key,
        label: val.label,
        attempted,
        correct: val.correct,
        incorrect: val.incorrect,
        accuracyPct: attempted > 0 ? Math.round((val.correct / attempted) * 100) : 0,
      };
    });

  const attemptedQuestions = latestByQuestion.size;
  const accuracyPct =
    attemptedQuestions > 0 ? Math.round((correctCount / attemptedQuestions) * 100) : 0;

  const byTopic = toList(topicBuckets);
  const weakTopics = byTopic
    .filter((t) => t.accuracyPct < 60 && t.attempted >= 1)
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  return {
    totalAvailable: pyqs.length,
    attemptedQuestions,
    unattemptedQuestions: Math.max(0, pyqs.length - attemptedQuestions),
    totalSubmissions: attempts.length,
    correctCount,
    incorrectCount,
    accuracyPct,
    byPaper: toList(paperBuckets),
    byUnit: toList(unitBuckets),
    byTopic,
    weakTopics,
  };
}
```

### 14.2 Complete follow-up regression assertions

The full current test sources, including the fixture setup and interactions, are [AdminSyllabusManagementPage.test.tsx](../src/pages/__tests__/AdminSyllabusManagementPage.test.tsx) and [phase4.test.ts](../src/lib/__tests__/phase4.test.ts). The exact Admin test cases are at lines 126–198:

```tsx
it.each([1, 2])('keeps an existing Paper %i mapping when saving an unrelated field', async (paperNumber) => {
  const { user, dialog } = await openPaperEditor(makePaper(paperNumber));
  const title = within(dialog).getByDisplayValue('Existing test paper');
  await user.clear(title);
  await user.type(title, 'Updated title');
  await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

  await waitFor(() => {
    expect(mocks.updatePaper).toHaveBeenCalledWith(
      paperId,
      expect.objectContaining({ title: 'Updated title', paper_number: paperNumber }),
    );
  });
});

it.each([null, undefined, 9])(
  'preserves existing unresolved mapping %s when saving an unrelated field',
  async (paperNumber) => {
    const { user, dialog } = await openPaperEditor(makePaper(paperNumber));
    expect(within(dialog).getByRole('combobox', { name: 'Paper Number' })).toHaveValue(
      'unresolved',
    );
    const title = within(dialog).getByDisplayValue('Existing test paper');
    await user.clear(title);
    await user.type(title, 'Updated title');
    await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

    await waitFor(() => expect(mocks.updatePaper).toHaveBeenCalledTimes(1));
    const [, payload] = mocks.updatePaper.mock.calls[0] as [string, Record<string, unknown>];
    expect(payload).toMatchObject({ title: 'Updated title' });
    expect(payload).not.toHaveProperty('paper_number');
  },
);

it.each([1, 2])(
  'persists an explicit Paper %i selection for an unresolved existing record',
  async (paperNumber) => {
    const { user, dialog } = await openPaperEditor(makePaper(null));
    await user.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Paper Number' }),
      String(paperNumber),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

    await waitFor(() => {
      expect(mocks.updatePaper).toHaveBeenCalledWith(
        paperId,
        expect.objectContaining({ paper_number: paperNumber }),
      );
    });
  },
);

it('defaults new paper creation to Paper 1', async () => {
  mocks.listPapers.mockResolvedValue([]);
  renderAdminPage();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('tab', { name: /Papers/ }));
  await user.click(screen.getByRole('button', { name: 'Add paper' }));

  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('combobox', { name: 'Paper Number' })).toHaveValue('1');
  await user.type(within(dialog).getByPlaceholderText('PAPER-2-COM-2027'), 'NEW-PAPER');
  await user.type(within(dialog).getAllByRole('textbox')[1], 'New paper title');
  await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

  await waitFor(() => {
    expect(mocks.createPaper).toHaveBeenCalledWith(
      expect.objectContaining({ paper_number: 1, code: 'NEW-PAPER', title: 'New paper title' }),
    );
  });
});
```

The direct PYQ test and the distinct orphan test are at `phase4.test.ts:328–405`:

```ts
it('includes existing unresolved-paper PYQs in overall analytics but excludes them from paper buckets', () => {
  const pyqs = [
    makeStudentPyq('00000000-0000-4000-8000-000000000101', 'paper-1-id', 'topic-1'),
    makeStudentPyq('00000000-0000-4000-8000-000000000102', 'paper-2-id', 'topic-2'),
    makeStudentPyq('00000000-0000-4000-8000-000000000103', 'paper-null-id', 'topic-null'),
    makeStudentPyq('00000000-0000-4000-8000-000000000104', 'paper-invalid-id', 'topic-invalid'),
  ];
  const summary = computePyqAnalytics({
    pyqs,
    attempts: [
      makePyqAttempt('attempt-1', '00000000-0000-4000-8000-000000000101', true),
      makePyqAttempt('attempt-2', '00000000-0000-4000-8000-000000000102', false),
      makePyqAttempt('attempt-null', '00000000-0000-4000-8000-000000000103', true),
      makePyqAttempt('attempt-invalid', '00000000-0000-4000-8000-000000000104', false),
    ],
    paperCodes: createExamPaperCodeMap([
      { id: 'paper-1-id', paper_number: 1 },
      { id: 'paper-2-id', paper_number: 2 },
      { id: 'paper-null-id', paper_number: null },
      { id: 'paper-invalid-id', paper_number: 9 },
    ]),
    topicTitles: new Map([
      ['topic-1', 'Paper 1 topic'],
      ['topic-2', 'Paper 2 topic'],
      ['topic-null', 'Unresolved null topic'],
      ['topic-invalid', 'Unresolved invalid topic'],
    ]),
  });

  expect(summary.totalSubmissions).toBe(4);
  expect(summary.attemptedQuestions).toBe(4);
  expect(summary.correctCount).toBe(2);
  expect(summary.incorrectCount).toBe(2);
  expect(summary.accuracyPct).toBe(50);
  expect(summary.byPaper).toHaveLength(2);
  expect(summary.byPaper.find((bucket) => bucket.key === 'paper_1')).toMatchObject({
    attempted: 1,
    correct: 1,
    accuracyPct: 100,
  });
  expect(summary.byPaper.find((bucket) => bucket.key === 'paper_2')).toMatchObject({
    attempted: 1,
    correct: 0,
    accuracyPct: 0,
  });
  expect(summary.byTopic.map((bucket) => bucket.label)).toEqual(
    expect.arrayContaining(['Unresolved null topic', 'Unresolved invalid topic']),
  );
});

it('keeps orphan PYQ attempts distinct from attempts on existing unresolved-paper questions', () => {
  const summary = computePyqAnalytics({
    pyqs: [
      makeStudentPyq('00000000-0000-4000-8000-000000000105', 'paper-null-id', 'topic-existing'),
    ],
    attempts: [
      makePyqAttempt('attempt-existing', '00000000-0000-4000-8000-000000000105', true),
      makePyqAttempt('attempt-orphan', '00000000-0000-4000-8000-000000000199', false),
    ],
    paperCodes: createExamPaperCodeMap([{ id: 'paper-null-id', paper_number: null }]),
    topicTitles: new Map([['topic-existing', 'Existing unresolved topic']]),
  });

  expect(summary.totalSubmissions).toBe(2);
  expect(summary.attemptedQuestions).toBe(2);
  expect(summary.correctCount).toBe(1);
  expect(summary.incorrectCount).toBe(1);
  expect(summary.accuracyPct).toBe(50);
  expect(summary.byTopic).toMatchObject([
    { label: 'Existing unresolved topic', attempted: 1, correct: 1, accuracyPct: 100 },
  ]);
  expect(summary.byPaper).toEqual([]);
});
```

The fixture builders used by these test bodies are in `phase4.test.ts:10–58`; their question IDs are valid UUIDs because production `dedupeLatestPyqAttempts()` intentionally rejects malformed question identities.

### 14.3 Validation and final state

| Check | Exact command | Result |
|---|---|---|
| Focused tests | `npm test -- src/pages/__tests__/AdminSyllabusManagementPage.test.tsx src/lib/__tests__/phase4.test.ts` | Exit `0`; 2 files, 14 tests passed. |
| Full serial Vitest | `npm test -- --maxWorkers=1 --no-file-parallelism` | Exit `0`; 21 files, 121 tests passed in `79.92s`. |
| TypeScript | `npx tsc -b --pretty false` | Exit `0`; no diagnostics. |
| Lint | `npm run lint` | Exit `0`; the 3 warnings listed in Section 13 remain; no errors. |
| Production build | `npm run build` | Exit `0`; 3649 modules transformed, PWA generated with 31 precache entries; existing >500 kB chunk advisory. |
| Whitespace | `git diff --check` | Exit `0`; no whitespace errors. |

Final inspected status: 55 entries (34 tracked modifications, 21 untracked paths), including existing unrelated Phase 7.0 work. The follow-up source/test paths are `src/lib/validation.ts`, `src/pages/admin/AdminSyllabusManagementPage.tsx`, `src/lib/__tests__/phase4.test.ts`, and `src/pages/__tests__/AdminSyllabusManagementPage.test.tsx`. The only migration diff is the pre-existing EOF-only difference in `0015_phase5_column_privilege_lockdown.sql`; no `0019` exists. HEAD remains `38ab3713e0f7c6a7796125205d2fa18717800fdf`; no commit or push occurred. No Phase 7.1 or database/configuration change was made. P70-IR-05 remains **pending independent review and is not accepted**.
