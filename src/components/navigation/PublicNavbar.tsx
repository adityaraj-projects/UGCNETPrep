import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Compass, Menu, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  PUBLIC_NAV_LINKS,
  PUBLIC_PREPARATION_DROPDOWN,
} from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { BrandLogo } from '../common/BrandLogo';
import { ThemeToggle } from '../common/ThemeToggle';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { NavIcon } from './NavIcon';

export function PublicNavbar({ onOpenGuide }: { onOpenGuide?: () => void }) {
  const [mobileMenuState, setMobileMenuState] = useState({ open: false, route: '' });
  const [prepMenuState, setPrepMenuState] = useState({ open: false, route: '' });
  const [scrolled, setScrolled] = useState(false);
  const { isAuthenticated, canAccessAdmin } = useAuth();
  const { pathname } = useLocation();
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const mobileOpen = mobileMenuState.open && mobileMenuState.route === pathname;
  const prepMenuOpen = prepMenuState.open && prepMenuState.route === pathname;
  const setMobileOpen = (updater: boolean | ((prev: boolean) => boolean)) => {
    setMobileMenuState((prev) => {
      const current = prev.open && prev.route === pathname;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { open: next, route: pathname };
    });
  };
  const setPrepMenuOpen = (updater: boolean | ((prev: boolean) => boolean)) => {
    setPrepMenuState((prev) => {
      const current = prev.open && prev.route === pathname;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { open: next, route: pathname };
    });
  };

  const workspacePath = canAccessAdmin ? '/admin' : '/student';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!prepMenuOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPrepMenuState({ open: false, route: pathname });
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setPrepMenuState({ open: false, route: pathname });
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [prepMenuOpen, pathname]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-all duration-200',
        scrolled
          ? 'border-b border-slate-200/90 bg-white/90 shadow-xs backdrop-blur-md dark:border-slate-800/90 dark:bg-[#090D16]/90'
          : 'border-b border-slate-200/60 bg-white/80 backdrop-blur-xs dark:border-slate-800/70 dark:bg-[#090D16]/85',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <BrandLogo to="/" subtitle="UGC NET & JRF Ecosystem" className="min-w-0" />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {PUBLIC_NAV_LINKS.slice(0, 3).map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                cn(
                  'relative rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="public-nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-lg bg-indigo-50 ring-1 ring-indigo-200/80 dark:bg-indigo-950/70 dark:ring-indigo-800/80"
                    />
                  )}
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}

          {/* Preparation Ecosystem Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setPrepMenuOpen((prev) => !prev)}
              aria-expanded={prepMenuOpen}
              aria-haspopup="menu"
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                prepMenuOpen
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-slate-800 dark:text-white dark:ring-slate-700'
                  : 'text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
              )}
            >
              <span>Preparation</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-150',
                  prepMenuOpen && 'rotate-180',
                )}
              />
            </button>

            <AnimatePresence>
              {prepMenuOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="absolute left-0 top-full mt-2 w-[360px] rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-[#0D1320]"
                >
                  <div className="mb-1.5 flex items-center justify-between px-2.5 pt-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      NETPrep Ecosystem Modules
                    </span>
                    <Badge variant="cyan" className="text-[10px]">
                      Live Routes
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    {PUBLIC_PREPARATION_DROPDOWN.map((entry) => (
                      <Link
                        key={entry.path + entry.label}
                        to={entry.path}
                        role="menuitem"
                        onClick={() => setPrepMenuOpen(false)}
                        className="group flex items-start gap-3 rounded-xl border border-transparent px-2.5 py-2 transition-all hover:border-indigo-200/70 hover:bg-indigo-50/60 dark:hover:border-indigo-900/60 dark:hover:bg-slate-800/70"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/70 dark:text-indigo-400">
                          <NavIcon name={entry.iconName} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {entry.label}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {entry.tag}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
                            {entry.description}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <NavLink
            to={PUBLIC_NAV_LINKS[3].path}
            className={({ isActive }) =>
              cn(
                'relative rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="public-nav-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-lg bg-indigo-50 ring-1 ring-indigo-200/80 dark:bg-indigo-950/70 dark:ring-indigo-800/80"
                  />
                )}
                <span>{PUBLIC_NAV_LINKS[3].label}</span>
              </>
            )}
          </NavLink>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {onOpenGuide && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onOpenGuide}
              aria-label="Open walkthrough guide"
              title="Quick Platform Walkthrough"
            >
              <Compass className="h-4 w-4" />
            </Button>
          )}
          <ThemeToggle />
          {isAuthenticated ? (
            <Button asChild className="shadow-xs">
              <Link to={workspacePath}>Open Workspace</Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild className="shadow-sm">
                <Link to="/register">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Start Preparing
                </Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          {onOpenGuide && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-10 w-10"
              onClick={onOpenGuide}
              aria-label="Open walkthrough guide"
              title="Quick Platform Walkthrough"
            >
              <Compass className="h-4 w-4" />
            </Button>
          )}
          <ThemeToggle />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-200 bg-white lg:hidden dark:border-slate-800 dark:bg-[#090D16]"
          >
            <div className="max-h-[80vh] overflow-y-auto px-4 py-4">
              <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Portal
              </p>
              <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
                {PUBLIC_NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/70'
                          : 'text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-slate-800',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <p className="mb-2 mt-4 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Preparation Modules
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {PUBLIC_PREPARATION_DROPDOWN.map((entry) => (
                  <Link
                    key={entry.path + entry.label}
                    to={entry.path}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-slate-200/80 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:text-slate-200 dark:hover:border-indigo-800 dark:hover:bg-slate-800/60"
                  >
                    <NavIcon name={entry.iconName} className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span className="truncate">{entry.label}</span>
                  </Link>
                ))}
              </div>

              <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                {isAuthenticated ? (
                  <Button asChild className="min-h-[44px] w-full" onClick={() => setMobileOpen(false)}>
                    <Link to={workspacePath}>Open Workspace</Link>
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" asChild className="min-h-[44px] w-full">
                      <Link to="/login" onClick={() => setMobileOpen(false)}>
                        Sign in
                      </Link>
                    </Button>
                    <Button asChild className="min-h-[44px] w-full">
                      <Link to="/register" onClick={() => setMobileOpen(false)}>
                        Start Preparing
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
