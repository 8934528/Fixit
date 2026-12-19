import type { RoleName } from '../types/models';

export interface RoleNavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  isPrimaryAction?: boolean;
  showUnreadBadge?: boolean;
}

export function getPrimaryRole(roles?: RoleName[]): RoleName {
  if (!roles || roles.length === 0) return 'Resident';
  if (roles.includes('Administrator')) return 'Administrator';
  if (roles.includes('MunicipalStaff')) return 'MunicipalStaff';
  if (roles.includes('MaintenanceWorker')) return 'MaintenanceWorker';
  return 'Resident';
}

export function getRoleHomeRoute(roles?: RoleName[]): string {
  switch (getPrimaryRole(roles)) {
    case 'Administrator':
      return '/admin';
    case 'MunicipalStaff':
      return '/staff';
    case 'MaintenanceWorker':
      return '/worker';
    case 'Resident':
    default:
      return '/resident';
  }
}

export function getRoleDisplayName(role: RoleName): string {
  switch (role) {
    case 'Administrator':
      return 'Administrator';
    case 'MunicipalStaff':
      return 'Municipal Staff';
    case 'MaintenanceWorker':
      return 'Maintenance Worker';
    case 'Resident':
    default:
      return 'Resident';
  }
}

export const ROLE_NAV_ITEMS: Record<RoleName, RoleNavItem[]> = {
  Resident: [
    { to: '/resident', label: 'Home', icon: 'bi-house-door', end: true },
    { to: '/resident/report', label: 'Report an Issue', icon: 'bi-plus-circle', isPrimaryAction: true },
    { to: '/resident/reports', label: 'My Reports', icon: 'bi-card-checklist' },
    { to: '/notifications', label: 'Notifications', icon: 'bi-bell', showUnreadBadge: true },
    { to: '/profile', label: 'My Profile', icon: 'bi-person-circle' },
  ],
  MunicipalStaff: [
    { to: '/staff', label: 'Overview', icon: 'bi-grid', end: true },
    { to: '/staff/queue', label: 'Reports', icon: 'bi-inboxes' },
    { to: '/staff/workers', label: 'Maintenance Workers', icon: 'bi-person-badge' },
    { to: '/teams', label: 'Maintenance Teams', icon: 'bi-people' },
    { to: '/map', label: 'Report Map', icon: 'bi-geo-alt' },
    { to: '/official-documents', label: 'Official Documents', icon: 'bi-file-earmark-pdf' },
    { to: '/notifications', label: 'Notifications', icon: 'bi-bell', showUnreadBadge: true },
    { to: '/profile', label: 'My Profile', icon: 'bi-person-circle' },
  ],
  MaintenanceWorker: [
    { to: '/worker', label: 'My Tasks', icon: 'bi-tools', end: true },
    { to: '/worker/team', label: 'My Team', icon: 'bi-people' },
    { to: '/worker/completed', label: 'Completed Tasks', icon: 'bi-check2-circle' },
    { to: '/notifications', label: 'Notifications', icon: 'bi-bell', showUnreadBadge: true },
    { to: '/profile', label: 'My Profile', icon: 'bi-person-circle' },
  ],
  Administrator: [
    { to: '/admin', label: 'Overview', icon: 'bi-speedometer2', end: true },
    { to: '/municipalities', label: 'Municipalities', icon: 'bi-building' },
    { to: '/admin/staff', label: 'Municipal Staff', icon: 'bi-person-workspace' },
    { to: '/admin/residents', label: 'Residents', icon: 'bi-house-heart' },
    { to: '/admin/workers', label: 'Maintenance Workers', icon: 'bi-person-badge' },
    { to: '/teams', label: 'Maintenance Teams', icon: 'bi-diagram-3' },
    { to: '/reports', label: 'Reports', icon: 'bi-clipboard2-data' },
    { to: '/official-documents', label: 'Official Documents', icon: 'bi-file-earmark-pdf' },
    { to: '/municipalities/suggestions', label: 'Municipality Suggestions', icon: 'bi-lightbulb' },
    { to: '/audit-logs', label: 'Audit Logs', icon: 'bi-shield-check' },
    { to: '/settings', label: 'Settings', icon: 'bi-sliders' },
  ],
};

export function getCategoryIcon(code?: string, name?: string): string {
  const key = (code || name || '').toUpperCase();
  if (key.includes('ROAD') || key.includes('POTHOLE')) return 'bi-cone-striped';
  if (key.includes('LIGHT')) return 'bi-lightbulb';
  if (key.includes('WATER') || key.includes('SANITATION')) return 'bi-droplet';
  if (key.includes('DUMP') || key.includes('WASTE')) return 'bi-trash3';
  if (key.includes('DRAIN')) return 'bi-water';
  if (key.includes('FACILIT') || key.includes('PARK')) return 'bi-building';
  if (key.includes('TREE') || key.includes('VEG')) return 'bi-tree';
  if (key.includes('SIGN')) return 'bi-sign-stop';
  if (key.includes('SAFE')) return 'bi-exclamation-triangle';
  return 'bi-wrench-adjustable';
}
