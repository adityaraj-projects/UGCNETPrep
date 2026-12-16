import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '../components/navigation/AppSidebar';
import { MobileBottomNav } from '../components/navigation/MobileBottomNav';
import { TopBar } from '../components/navigation/TopBar';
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { pathname } = useLocation();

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
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white dark:bg-[#0D1320]">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation drawer"
              className="absolute right-3 top-4 z-20 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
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
          </div>
        </div>
      )}

      {/* Main content region */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          workspace={workspace}
          onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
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
    </div>
  );
}
