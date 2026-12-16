import { ADMIN_MOBILE_TABS, ADMIN_NAV_ITEMS } from '../config/navigation';
import { WorkspaceShell } from './WorkspaceShell';

export function AdminLayout() {
  return (
    <WorkspaceShell
      workspace="admin"
      navItems={ADMIN_NAV_ITEMS}
      mobilePrimaryPaths={ADMIN_MOBILE_TABS}
    />
  );
}
