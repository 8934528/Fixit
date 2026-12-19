import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getPrimaryRole } from '../../config/navigation';
import { notificationsApi } from '../../services/api';
import { AdminLayout } from './AdminLayout';
import { ResidentLayout } from './ResidentLayout';
import { StaffLayout } from './StaffLayout';
import { WorkerLayout } from './WorkerLayout';

export const RoleLayoutShell: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const refreshUnread = () => {
      notificationsApi
        .getMy(true)
        .then((list) => {
          if (active) setUnreadCount(list.length);
        })
        .catch(() => {});
    };

    refreshUnread();
    window.addEventListener('fixit:notifications-changed', refreshUnread);
    return () => {
      active = false;
      window.removeEventListener('fixit:notifications-changed', refreshUnread);
    };
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const role = getPrimaryRole(user?.roles);

  switch (role) {
    case 'Administrator':
      return <AdminLayout user={user} unreadCount={unreadCount} onLogout={handleLogout} />;
    case 'MunicipalStaff':
      return <StaffLayout user={user} unreadCount={unreadCount} onLogout={handleLogout} />;
    case 'MaintenanceWorker':
      return <WorkerLayout user={user} unreadCount={unreadCount} onLogout={handleLogout} />;
    case 'Resident':
    default:
      return <ResidentLayout user={user} unreadCount={unreadCount} onLogout={handleLogout} />;
  }
};
