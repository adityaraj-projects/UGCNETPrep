import { STUDENT_MOBILE_TABS, STUDENT_NAV_ITEMS } from '../config/navigation';
import { WorkspaceShell } from './WorkspaceShell';

export function StudentLayout() {
  return (
    <WorkspaceShell
      workspace="student"
      navItems={STUDENT_NAV_ITEMS}
      mobilePrimaryPaths={STUDENT_MOBILE_TABS}
    />
  );
}
