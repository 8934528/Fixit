import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { notificationsApi } from '../../services/api';
import type { RoleName } from '../../types/models';

interface NavItem {
  to: string;
  icon: string;
  label: string;
  roles: RoleName[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    icon: 'bi-speedometer2',
    label: 'Dashboard',
    roles: ['Administrator', 'MunicipalStaff', 'MaintenanceWorker'],
  },
  {
    to: '/reports',
    icon: 'bi-Clipboard2-data'.toLowerCase(),
    label: 'Reports',
    roles: ['Administrator', 'MunicipalStaff', 'MaintenanceWorker', 'Resident'],
  },
  {
    to: '/map',
    icon: 'bi-geo-alt',
    label: 'Report Map',
    roles: ['Administrator', 'MunicipalStaff', 'MaintenanceWorker'],
  },
  {
    to: '/teams',
    icon: 'bi-people',
    label: 'Maintenance Teams',
    roles: ['Administrator', 'MunicipalStaff', 'MaintenanceWorker'],
  },
  {
    to: '/categories',
    icon: 'bi-tags',
    label: 'Categories & Priority',
    roles: ['Administrator', 'MunicipalStaff'],
  },
  {
    to: '/users',
    icon: 'bi-person-gear',
    label: 'User Management',
    roles: ['Administrator'],
  },
  {
    to: '/notifications',
    icon: 'bi-bell',
    label: 'Notifications',
    roles: ['Administrator', 'MunicipalStaff', 'MaintenanceWorker', 'Resident'],
  },
  {
    to: '/audit-logs',
    icon: 'bi-shield-check',
    label: 'Audit Logs',
    roles: ['Administrator'],
  },
  {
    to: '/settings',
    icon: 'bi-sliders',
    label: 'Profile & Settings',
    roles: ['Administrator', 'MunicipalStaff', 'MaintenanceWorker', 'Resident'],
  },
];

export const AppLayout: React.FC = () => {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    notificationsApi
      .getMy(true)
      .then((list) => setUnreadCount(list.length))
      .catch(() => {});
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const visibleItems = NAV_ITEMS.filter((item) => hasRole(...item.roles));

  return (
    <div className="fixit-app-shell">
      <aside className={`fixit-sidebar ${sidebarOpen ? 'show' : ''}`}>
        <div className="fixit-sidebar-brand justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <span
              className="d-inline-flex align-items-center justify-content-center rounded"
              style={{
                width: 32,
                height: 32,
                backgroundColor: '#E88B32',
                color: '#252B2B',
              }}
            >
              <i className="bi bi-wrench-adjustable-circle-fill fs-5" />
            </span>
            <span>FIXIT</span>
          </div>
          <button
            type="button"
            className="btn btn-sm text-light d-lg-none"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="px-3 py-3 border-bottom border-secondary border-opacity-25">
          <div className="small text-white-50">Signed in as</div>
          <div className="fw-semibold text-truncate">{user?.fullName}</div>
          <span className="fixit-badge fixit-badge-orange mt-1">
            <i className="bi bi-shield-lock" />
            <span>{user?.roles[0]}</span>
          </span>
        </div>

        <nav className="py-2 flex-grow-1">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `fixit-nav-link ${isActive ? 'active' : ''}`}
            >
              <i className={`bi ${item.icon}`} />
              <span>{item.label}</span>
              {item.to === '/notifications' && unreadCount > 0 && (
                <span className="ms-auto badge rounded-pill bg-dark text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-top border-secondary border-opacity-25">
          <button
            type="button"
            className="btn btn-outline-light w-100 d-flex align-items-center justify-content-center gap-2"
            onClick={handleLogout}
          >
            <i className="bi bi-box-arrow-right" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="fixit-main">
        <header className="fixit-topbar">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-outline-charcoal btn-sm d-lg-none"
              onClick={() => setSidebarOpen(true)}
              title="Toggle menu"
              aria-label="Toggle menu"
            >
              <i className="bi bi-list" />
            </button>
            <span className="fw-semibold d-none d-sm-inline">
              Municipal Community Issue Reporting & Operations Portal
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-charcoal btn-sm position-relative"
              onClick={() => navigate('/notifications')}
              title="Notifications"
              aria-label="Notifications"
            >
              <i className="bi bi-bell" />
              {unreadCount > 0 && (
                <span
                  className="position-absolute top-0 start-100 translate-middle badge rounded-pill"
                  style={{ backgroundColor: '#E88B32', color: '#252B2B' }}
                >
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className="btn btn-outline-charcoal btn-sm d-flex align-items-center gap-1"
              onClick={() => navigate('/settings')}
              title="Profile Settings"
            >
              <i className="bi bi-person-circle" />
              <span className="d-none d-md-inline">{user?.email}</span>
            </button>
          </div>
        </header>

        <main className="fixit-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

