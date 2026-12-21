import { ArrowLeftRight, Bell, Compass, ExternalLink, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useStudentNotifications } from '../../hooks/useStudentNotifications';
import type { ActiveWorkspace } from '../../types/domain';
import { ThemeToggle } from '../common/ThemeToggle';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface TopBarProps {
  workspace: ActiveWorkspace;
  onOpenMobileDrawer: () => void;
  onOpenGuide?: () => void;
}

export function TopBar({ workspace, onOpenMobileDrawer, onOpenGuide }: TopBarProps) {
  const { user, canAccessAdmin, setActiveWorkspace } = useAuth();
  const { unreadCount } = useStudentNotifications();
  const navigate = useNavigate();

  const handleSwitchWorkspace = () => {
    const next: ActiveWorkspace = workspace === 'admin' ? 'student' : 'admin';
    setActiveWorkspace(next);
    navigate(next === 'admin' ? '/admin' : '/student');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-[#0D1320]/95">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 shrink-0 lg:hidden"
          onClick={onOpenMobileDrawer}
          aria-label="Open navigation drawer"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <Badge variant={workspace === 'admin' ? 'indigo' : 'blue'} className="shrink-0">
            <span className="sm:hidden">{workspace === 'admin' ? 'Admin' : 'Student'}</span>
            <span className="hidden sm:inline">
              {workspace === 'admin' ? 'Admin Panel' : 'Student Panel'}
            </span>
          </Badge>
          {user?.isDemo && (
            <Badge variant="neutral" className="hidden sm:inline-flex">
              Demo Mode
            </Badge>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {canAccessAdmin && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleSwitchWorkspace}
            className="px-2.5 text-xs sm:h-9 sm:px-3"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {workspace === 'admin' ? 'Switch to Student Prep' : 'Switch to Admin'}
            </span>
            <span className="sm:hidden">
              {workspace === 'admin' ? 'Student' : 'Admin'}
            </span>
          </Button>
        )}

        {onOpenGuide && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenGuide}
            aria-label="Open walkthrough guide"
            title="Quick Workspace Walkthrough"
            className="px-2.5 text-xs sm:h-9 sm:px-3"
          >
            <Compass className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden md:inline">Guide</span>
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          asChild
          aria-label={
            workspace === 'student' && unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : 'Notifications'
          }
          className="relative"
        >
          <Link to={workspace === 'admin' ? '/admin/exam-info' : '/student/notifications'}>
            <Bell className="h-4 w-4" />
            {workspace === 'student' && unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          asChild
          aria-label="Public exam overview"
          className="hidden sm:inline-flex"
        >
          <Link to="/exam-info" title="View Public Exam Information Center">
            <ExternalLink className="h-4 w-4" />
          </Link>
        </Button>

        <ThemeToggle />
      </div>
    </header>
  );
}
