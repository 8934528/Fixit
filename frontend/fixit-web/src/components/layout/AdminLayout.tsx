import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_NAV_ITEMS } from '../../config/navigation';
import type { UserProfile } from '../../types/models';
import fixitLogo from '../../assets/fixit-logo.png';
import '../../styles/layouts/admin-layout.css';

interface RoleLayoutProps {
  user: UserProfile | null;
  unreadCount: number;
  onLogout: () => void;
}

export const AdminLayout: React.FC<RoleLayoutProps> = ({
  user,
  unreadCount,
  onLogout,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navItems = ROLE_NAV_ITEMS.Administrator;

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${sidebarOpen ? 'show' : ''}`}>
        <div className="admin-sidebar-brand">
          <Link to="/admin" className="d-flex align-items-center gap-2 text-white text-decoration-none fw-bold">
            <img
              src={fixitLogo}
              alt="Fixit"
              className="fixit-logo-img"
              style={{ width: 30, height: 30 }}
            />
            <span>FIXIT ADMIN</span>
          </Link>
          <button
            type="button"
            className="btn btn-sm text-light d-lg-none"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <nav className="py-2 flex-grow-1" aria-label="Administrator Navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
            >
              <i className={`bi ${item.icon}`} />
              <span>{item.label}</span>
              {item.showUnreadBadge && unreadCount > 0 && (
                <span className="ms-auto badge rounded-pill bg-dark text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-top border-secondary border-opacity-25">
          <div className="small text-white-50 text-truncate mb-2">{user?.email}</div>
          <button
            type="button"
            className="btn btn-sm btn-outline-light w-100 d-flex align-items-center justify-content-center gap-2"
            onClick={onLogout}
          >
            <i className="bi bi-box-arrow-right" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal d-lg-none"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <i className="bi bi-list" />
            </button>
            <span className="fw-semibold">System Management</span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link
              to="/notifications"
              className="btn btn-sm btn-outline-charcoal position-relative"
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
            </Link>
            <Link
              to="/settings"
              className="btn btn-sm btn-outline-charcoal d-flex align-items-center gap-1"
            >
              <i className="bi bi-person-circle" />
              <span className="d-none d-md-inline">{user?.fullName}</span>
            </Link>
          </div>
        </header>

        <main className="admin-content">
          <div className="container-fluid px-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
