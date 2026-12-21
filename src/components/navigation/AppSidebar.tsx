import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import type { NavItemConfig } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useStudentNotifications } from '../../hooks/useStudentNotifications';
import { cn } from '../../lib/utils';
import type { ActiveWorkspace } from '../../types/domain';
import { BrandLogo } from '../common/BrandLogo';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { NavIcon } from './NavIcon';

interface AppSidebarProps {
  items: NavItemConfig[];
  workspace: ActiveWorkspace;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onItemSelect?: () => void;
}

export function AppSidebar({
  items,
  workspace,
  collapsed,
  onToggleCollapse,
  onItemSelect,
}: AppSidebarProps) {
  const { user, signOut } = useAuth();
  const { unreadCount } = useStudentNotifications();
  const navigate = useNavigate();

  const groups = items.reduce<Record<string, NavItemConfig[]>>((acc, item) => {
    const existing = acc[item.group] ?? [];
    existing.push(item);
    acc[item.group] = existing;
    return acc;
  }, {});

  const handleSignOut = async () => {
    try {
      await signOut();
    } finally {
      navigate('/login');
    }
  };

  return (
    <aside
      aria-label={`${workspace === 'admin' ? 'Admin' : 'Student'} sidebar navigation`}
      className={cn(
        'flex h-full flex-col border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-[#0D1320]',
        collapsed ? 'w-[76px]' : 'w-64',
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3.5 dark:border-slate-800">
        <BrandLogo
          to={workspace === 'admin' ? '/admin' : '/student'}
          compact={collapsed}
          subtitle={workspace === 'admin' ? 'Admin Console' : 'Aspirant Workspace'}
        />
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-4">
        <div className="space-y-5">
          {Object.entries(groups).map(([groupName, groupItems]) => (
            <div key={groupName}>
              {!collapsed && (
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {groupName}
                </p>
              )}
              <nav className="space-y-0.5">
                {groupItems.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end={item.path === '/student' || item.path === '/admin'}
                    onClick={onItemSelect}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-all',
                        collapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/90 dark:bg-indigo-950/75 dark:text-indigo-200 dark:ring-indigo-800/70'
                          : 'text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                      )
                    }
                  >
                    <NavIcon name={item.iconName} className="h-4 w-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {workspace === 'student' && item.id === 'student-notifications' ? (
                          unreadCount > 0 && (
                            <Badge variant="indigo" aria-label={`${unreadCount} unread notifications`}>
                              {unreadCount}
                            </Badge>
                          )
                        ) : (
                          item.badge && (
                            <Badge variant={workspace === 'admin' ? 'amber' : 'indigo'}>
                              {item.badge}
                            </Badge>
                          )
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        {!collapsed && user && (
          <div className="mb-2.5 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-900">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {user.fullName}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user.role.replace('_', ' ')} · {user.targetCycle}
            </p>
          </div>
        )}
        <Button
          variant="outline"
          size={collapsed ? 'icon' : 'sm'}
          className={cn('w-full', !collapsed && 'justify-start')}
          onClick={handleSignOut}
          title="Sign out"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </Button>
      </div>
    </aside>
  );
}
