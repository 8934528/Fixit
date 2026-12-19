import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthProvider';
import { useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastProvider';
import { RoleLayoutShell } from './components/layout/RoleLayoutShell';
import { getRoleHomeRoute } from './config/navigation';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { ResidentHomePage } from './pages/resident/ResidentHomePage';
import { ResidentReportIssuePage } from './pages/resident/ResidentReportIssuePage';
import { ResidentMyReportsPage } from './pages/resident/ResidentMyReportsPage';
import { StaffOverviewPage } from './pages/staff/StaffOverviewPage';
import { StaffQueuePage } from './pages/staff/StaffQueuePage';
import { WorkerTasksPage } from './pages/worker/WorkerTasksPage';
import { WorkerCompletedTasksPage } from './pages/worker/WorkerCompletedTasksPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { ReportsListPage } from './pages/reports/ReportsListPage';
import { ReportDetailPage } from './pages/reports/ReportDetailPage';
import { ReportMapPage } from './pages/reports/ReportMapPage';
import { UsersPage } from './pages/users/UsersPage';
import { TeamsPage } from './pages/teams/TeamsPage';
import { CategoriesPage } from './pages/categories/CategoriesPage';
import {
  AuditLogsPage,
  NotificationsPage,
} from './pages/notifications/NotificationsAndAuditPages';
import { SettingsPage } from './pages/settings/SettingsPage';
import type { RoleName } from './types/models';
import { LoadingState } from './components/common/CommonUi';

const ProtectedRoute: React.FC<{
  allowedRoles?: RoleName[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, isAuthenticated, isLoading, hasRole } = useAuth();

  if (isLoading) {
    return (
      <div className="p-5">
        <LoadingState message="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !hasRole(...allowedRoles)) {
    return <Navigate to={getRoleHomeRoute(user?.roles)} replace />;
  }

  return <>{children}</>;
};

const HomeRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="p-5">
        <LoadingState message="Loading..." />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getRoleHomeRoute(user?.roles)} replace />;
};

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <RoleLayoutShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomeRedirect />} />
              <Route path="dashboard" element={<HomeRedirect />} />

              {/* Resident Portal */}
              <Route
                path="resident"
                element={
                  <ProtectedRoute allowedRoles={['Resident']}>
                    <ResidentHomePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="resident/report"
                element={
                  <ProtectedRoute allowedRoles={['Resident']}>
                    <ResidentReportIssuePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="resident/reports"
                element={
                  <ProtectedRoute allowedRoles={['Resident']}>
                    <ResidentMyReportsPage />
                  </ProtectedRoute>
                }
              />

              {/* Municipal Staff Portal */}
              <Route
                path="staff"
                element={
                  <ProtectedRoute allowedRoles={['MunicipalStaff']}>
                    <StaffOverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="staff/queue"
                element={
                  <ProtectedRoute allowedRoles={['MunicipalStaff', 'Administrator']}>
                    <StaffQueuePage />
                  </ProtectedRoute>
                }
              />

              {/* Maintenance Worker Field Portal */}
              <Route
                path="worker"
                element={
                  <ProtectedRoute allowedRoles={['MaintenanceWorker']}>
                    <WorkerTasksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="worker/completed"
                element={
                  <ProtectedRoute allowedRoles={['MaintenanceWorker']}>
                    <WorkerCompletedTasksPage />
                  </ProtectedRoute>
                }
              />

              {/* Administrator Portal */}
              <Route
                path="admin"
                element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <AdminOverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="users"
                element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="categories"
                element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <CategoriesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="audit-logs"
                element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Shared Role-Scoped Routes */}
              <Route
                path="reports"
                element={
                  <ProtectedRoute allowedRoles={['Administrator', 'MunicipalStaff']}>
                    <ReportsListPage />
                  </ProtectedRoute>
                }
              />
              <Route path="reports/:id" element={<ReportDetailPage />} />
              <Route
                path="map"
                element={
                  <ProtectedRoute
                    allowedRoles={['Administrator', 'MunicipalStaff', 'MaintenanceWorker']}
                  >
                    <ReportMapPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="teams"
                element={
                  <ProtectedRoute allowedRoles={['Administrator', 'MunicipalStaff']}>
                    <TeamsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
