import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '../components/navigation/AppSidebar';
import { MobileBottomNav } from '../components/navigation/MobileBottomNav';
import { TopBar } from '../components/navigation/TopBar';
import { OnboardingWalkthrough } from '../components/common/OnboardingWalkthrough';
import { PwaStatusBar } from '../components/common/PwaStatusBar';
import type { NavItemConfig } from '../config/navigation';
import type { ActiveWorkspace } from '../types/domain';

interface WorkspaceShellProps {
  workspace: ActiveWorkspace;
  navItems: NavItemConfig[];
  mobilePrimaryPaths: string[];
}

export function WorkspaceShell({
  workspace,
  navItems,
  mobilePrimaryPaths,
}: WorkspaceShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerState, setDrawerState] = useState({ open: false, route: '' });
  const [tourSignal, setTourSignal] = useState(0);
  const { pathname } = useLocation();

  const mobileDrawerOpen = drawerState.open && drawerState.route === pathname;
  const setMobileDrawerOpen = (open: boolean) => {
    setDrawerState({ open, route: pathname });
  };

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerState({ open: false, route: pathname });
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawerOpen, pathname]);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        <AppSidebar
          items={navItems}
          workspace={workspace}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
      </div>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-[#0D1320]"
            >
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation drawer"
                className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
              <AppSidebar
                items={navItems}
                workspace={workspace}
                collapsed={false}
                onToggleCollapse={() => {}}
                onItemSelect={() => setMobileDrawerOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main content region */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          workspace={workspace}
          onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
          onOpenGuide={() => setTourSignal((n) => n + 1)}
        />
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6"
        >
          <PwaStatusBar />
          <Outlet />
        </motion.main>
      </div>

      <MobileBottomNav
        items={navItems}
        primaryPaths={mobilePrimaryPaths}
        onOpenMore={() => setMobileDrawerOpen(true)}
      />
      <OnboardingWalkthrough scope={workspace} forceOpenSignal={tourSignal} />
    </div>
  );
}
