import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROLE_NAV_ITEMS } from '../../config/navigation';
import type { UserProfile } from '../../types/models';
import fixitLogo from '../../assets/fixit-logo.png';
import '../../styles/layouts/resident-layout.css';

interface RoleLayoutProps {
  user: UserProfile | null;
  unreadCount: number;
  onLogout: () => void;
}

const MOBILE_NAV_ORDER = [
  { to: '/resident', label: 'Home', icon: 'bi-house-door', end: true },
  { to: '/resident/reports', label: 'My Reports', icon: 'bi-card-checklist' },
  { to: '/resident/report', label: 'Report an Issue', icon: 'bi-plus-circle-fill', isCenter: true },
  { to: '/notifications', label: 'Notifications', icon: 'bi-bell', showUnreadBadge: true },
  { to: '/profile', label: 'My Profile', icon: 'bi-person-circle' },
];

export const ResidentLayout: React.FC<RoleLayoutProps> = ({
  user,
  unreadCount,
  onLogout,
}) => {
  const navItems = ROLE_NAV_ITEMS.Resident;

  return (
    <div className="resident-shell">
      {/* Top Navigation — Web / Desktop View Only */}
      <header className="resident-navbar d-none d-lg-block">
        <div className="container py-2 d-flex align-items-center justify-content-between gap-3">
          <Link to="/resident" className="resident-brand">
            <img
              src={fixitLogo}
              alt="Fixit"
              className="fixit-logo-img"
              style={{ width: 32, height: 32 }}
            />
            <span>FIXIT</span>
          </Link>

          <nav className="d-flex align-items-center gap-1" aria-label="Resident Navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `resident-nav-link ${item.isPrimaryAction ? 'resident-nav-cta' : ''} ${
                    isActive ? 'active' : ''
                  }`
                }
              >
                <i className={`bi ${item.icon}`} />
                <span>{item.label}</span>
                {item.showUnreadBadge && unreadCount > 0 && (
                  <span className="badge rounded-pill bg-dark text-white ms-1">{unreadCount}</span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="d-flex align-items-center gap-2">
            <span className="small text-muted d-none d-xl-inline">{user?.fullName}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal d-inline-flex align-items-center gap-1"
              onClick={onLogout}
            >
              <i className="bi bi-box-arrow-right" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="resident-main">
        <div className="container">
          <Outlet />
        </div>
      </main>

      {/* Bottom Navigation — Mobile View Only */}
      <nav className="resident-bottom-nav d-lg-none" aria-label="Resident Mobile Navigation">
        {MOBILE_NAV_ORDER.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `resident-bottom-link ${item.isCenter ? 'resident-bottom-link-report' : ''} ${
                isActive ? 'active' : ''
              }`
            }
          >
            <span className="resident-bottom-icon-wrap">
              <i className={`bi ${item.icon}`} />
              {item.showUnreadBadge && unreadCount > 0 && (
                <span className="resident-bottom-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </span>
            <span className="resident-bottom-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
