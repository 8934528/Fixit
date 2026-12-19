import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_NAV_ITEMS } from '../../config/navigation';
import type { UserProfile } from '../../types/models';
import fixitLogo from '../../assets/fixit-logo.png';
import '../../styles/layouts/staff-layout.css';

interface RoleLayoutProps {
  user: UserProfile | null;
  unreadCount: number;
  onLogout: () => void;
}

export const StaffLayout: React.FC<RoleLayoutProps> = ({
  user,
  unreadCount,
  onLogout,
}) => {
  const [railOpen, setRailOpen] = useState(false);
  const navItems = ROLE_NAV_ITEMS.MunicipalStaff;

  return (
    <div className="staff-shell">
      <header className="staff-topbar">
        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="btn btn-sm text-light d-lg-none"
            onClick={() => setRailOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            <i className={`bi ${railOpen ? 'bi-x-lg' : 'bi-list'}`} />
          </button>
          <Link to="/staff" className="staff-brand">
            <img
              src={fixitLogo}
              alt="Fixit"
              className="fixit-logo-img"
              style={{ width: 28, height: 28 }}
            />
            <span>FIXIT</span>
          </Link>
          <span className="fixit-badge fixit-badge-orange ms-2 d-none d-sm-inline-flex">
            <i className="bi bi-building me-1" />
            {user?.municipalityName || 'Municipal Operations'}
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          <Link
            to="/staff/queue"
            className="btn btn-sm btn-orange d-none d-md-inline-flex align-items-center gap-1"
          >
            <i className="bi bi-inboxes" />
            <span>Queue</span>
          </Link>
          <Link
            to="/notifications"
            className="btn btn-sm text-light position-relative"
            aria-label="Notifications"
          >
            <i className="bi bi-bell" />
            {unreadCount > 0 && (
              <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-warning text-dark">
                {unreadCount}
              </span>
            )}
          </Link>
          <span className="small text-white-50 d-none d-md-inline">{user?.fullName}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-light"
            onClick={onLogout}
            title="Logout"
          >
            <i className="bi bi-box-arrow-right" />
          </button>
        </div>
      </header>

      <div className="staff-body">
        <aside className={`staff-rail ${railOpen ? 'show' : ''}`}>
          <nav className="flex-grow-1" aria-label="Municipal Staff Navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setRailOpen(false)}
                className={({ isActive }) => `staff-nav-link ${isActive ? 'active' : ''}`}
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

          <div className="pt-2 border-top small text-muted px-2">
            <div className="fw-semibold text-truncate text-dark">{user?.fullName}</div>
            <div className="text-truncate fw-medium" style={{ color: '#E88B32' }}>
              {user?.municipalityName || 'Unassigned Municipality'}
            </div>
            <div className="text-truncate">{user?.department || 'Municipal Staff'}</div>
          </div>
        </aside>

        <main className="staff-content">
          <div className="container-fluid px-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
