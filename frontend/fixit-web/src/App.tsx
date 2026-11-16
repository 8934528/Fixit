import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthProvider';
import { useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastProvider';
import { AppLayout } from './components/layout/AppLayout';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { DashboardPage } from './pages/dashboard/DashboardPage';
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
  const { isAuthenticated, isLoading, hasRole } = useAuth();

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
    return <Navigate to="/reports" replace />;
  }

  return <>{children}</>;
};

const HomeRedirect: React.FC = () => {
  const { hasRole } = useAuth();
  if (hasRole('Administrator', 'MunicipalStaff', 'MaintenanceWorker')) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/reports" replace />;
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
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomeRedirect />} />
              <Route
                path="dashboard"
                element={
                  <ProtectedRoute
                    allowedRoles={['Administrator', 'MunicipalStaff', 'MaintenanceWorker']}
                  >
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="reports" element={<ReportsListPage />} />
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
                  <ProtectedRoute
                    allowedRoles={['Administrator', 'MunicipalStaff', 'MaintenanceWorker']}
                  >
                    <TeamsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="categories"
                element={
                  <ProtectedRoute allowedRoles={['Administrator', 'MunicipalStaff']}>
                    <CategoriesPage />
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
              <Route path="notifications" element={<NotificationsPage />} />
              <Route
                path="audit-logs"
                element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
