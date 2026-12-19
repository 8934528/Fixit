import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_NAV_ITEMS } from '../../config/navigation';
import type { UserProfile } from '../../types/models';
import fixitLogo from '../../assets/fixit-logo.png';
import '../../styles/layouts/worker-layout.css';

interface RoleLayoutProps {
  user: UserProfile | null;
  unreadCount: number;
  onLogout: () => void;
}

export const WorkerLayout: React.FC<RoleLayoutProps> = ({
  user,
  unreadCount,
  onLogout,
}) => {
  const navItems = ROLE_NAV_ITEMS.MaintenanceWorker;

  return (
    <div className="worker-shell">
      <header className="worker-header">
        <div className="container d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <Link to="/worker" className="worker-brand">
              <img
                src={fixitLogo}
                alt="Fixit"
                className="fixit-logo-img"
                style={{ width: 28, height: 28 }}
              />
              <span>FIXIT</span>
            </Link>
            <span className="fixit-badge fixit-badge-orange">
              {user?.municipalityName || 'Field Ops'}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className="small text-white-50 d-none d-sm-inline">{user?.fullName}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-light"
              onClick={onLogout}
              aria-label="Logout"
              title="Logout"
            >
              <i className="bi bi-box-arrow-right" />
            </button>
          </div>
        </div>
      </header>

      <nav className="worker-desktop-nav d-none d-lg-block" aria-label="Worker Navigation">
        <div className="container d-flex align-items-center gap-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `worker-tab-desktop ${isActive ? 'active' : ''}`}
            >
              <i className={`bi ${item.icon}`} />
              <span>{item.label}</span>
              {item.showUnreadBadge && unreadCount > 0 && (
                <span className="badge rounded-pill bg-dark text-white">{unreadCount}</span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <main className="worker-main">
        <div className="container">
          <Outlet />
        </div>
      </main>

      <nav className="worker-bottom-nav d-lg-none" aria-label="Field Bottom Navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `worker-bottom-link ${isActive ? 'active' : ''}`}
          >
            <i className={`bi ${item.icon}`} />
            <span>{item.label.replace(' Tasks', '').replace('My ', '')}</span>
            {item.showUnreadBadge && unreadCount > 0 && (
              <span
                className="position-absolute top-0 end-0 badge rounded-pill"
                style={{ backgroundColor: '#E88B32', color: '#252B2B', fontSize: '0.62rem' }}
              >
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
