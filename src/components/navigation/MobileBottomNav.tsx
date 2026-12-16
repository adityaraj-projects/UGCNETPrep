import { Menu } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { NavItemConfig } from '../../config/navigation';
import { cn } from '../../lib/utils';
import { NavIcon } from './NavIcon';

interface MobileBottomNavProps {
  items: NavItemConfig[];
  primaryPaths: string[];
  onOpenMore: () => void;
}

export function MobileBottomNav({ items, primaryPaths, onOpenMore }: MobileBottomNavProps) {
  const primaryItems = primaryPaths
    .map((path) => items.find((item) => item.path === path))
    .filter((item): item is NavItemConfig => Boolean(item));

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-xs lg:hidden dark:border-slate-800 dark:bg-[#0D1320]/95"
    >
      {primaryItems.map((item) => (
        <NavLink
          key={item.id}
          to={item.path}
          end={item.path === '/student' || item.path === '/admin'}
          className={({ isActive }) =>
            cn(
              'flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium transition-colors',
              isActive
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100',
            )
          }
        >
          <NavIcon name={item.iconName} className="h-4 w-4" />
          <span className="max-w-full truncate">{item.label.split(' ')[0]}</span>
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onOpenMore}
        className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:text-slate-100"
      >
        <Menu className="h-4 w-4" />
        <span>More</span>
      </button>
    </nav>
  );
}
