import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  FileCheck2,
  FileQuestion,
  Layers,
  LayoutDashboard,
  Library,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import type { NavItemConfig } from '../../config/navigation';

const ICON_MAP = {
  LayoutDashboard,
  BookOpen,
  CalendarCheck,
  Library,
  FileQuestion,
  ClipboardCheck,
  BarChart3,
  RotateCcw,
  Bell,
  ShieldCheck,
  Layers,
  Video,
  Users,
  Sparkles,
  Settings,
  FileCheck2,
} as const;

export function NavIcon({
  name,
  className = 'h-4 w-4',
}: {
  name: NavItemConfig['iconName'];
  className?: string;
}) {
  const Icon = ICON_MAP[name];
  return <Icon className={className} aria-hidden="true" />;
}
