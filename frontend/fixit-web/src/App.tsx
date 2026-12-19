import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthProvider';
import { useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastProvider';
import { RoleLayoutShell } from './components/layout/RoleLayoutShell';
import { getRoleHomeRoute } from './config/navigation';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import type { RoleName } from './types/models';
import { LoadingState } from './components/common/CommonUi';

// Route-level code splitting so each role only downloads the pages & libraries it uses
const ResidentHomePage = lazy(() =>
  import('./pages/resident/ResidentHomePage').then((m) => ({ default: m.ResidentHomePage }))
);
const ResidentReportIssuePage = lazy(() =>
  import('./pages/resident/ResidentReportIssuePage').then((m) => ({
    default: m.ResidentReportIssuePage,
  }))
);
const ResidentMyReportsPage = lazy(() =>
  import('./pages/resident/ResidentMyReportsPage').then((m) => ({
    default: m.ResidentMyReportsPage,
  }))
);
const StaffOverviewPage = lazy(() =>
  import('./pages/staff/StaffOverviewPage').then((m) => ({ default: m.StaffOverviewPage }))
);
const StaffQueuePage = lazy(() =>
  import('./pages/staff/StaffQueuePage').then((m) => ({ default: m.StaffQueuePage }))
);
const StaffWorkersPage = lazy(() =>
  import('./pages/staff/StaffWorkersPage').then((m) => ({ default: m.StaffWorkersPage }))
);
const WorkerTasksPage = lazy(() =>
  import('./pages/worker/WorkerTasksPage').then((m) => ({ default: m.WorkerTasksPage }))
);
const WorkerMyTeamPage = lazy(() =>
  import('./pages/worker/WorkerMyTeamPage').then((m) => ({ default: m.WorkerMyTeamPage }))
);
const WorkerCompletedTasksPage = lazy(() =>
  import('./pages/worker/WorkerCompletedTasksPage').then((m) => ({
    default: m.WorkerCompletedTasksPage,
  }))
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const MunicipalitiesPage = lazy(() =>
  import('./pages/admin/MunicipalitiesPage').then((m) => ({ default: m.MunicipalitiesPage }))
);
const MunicipalitySuggestionsPage = lazy(() =>
  import('./pages/admin/MunicipalitySuggestionsPage').then((m) => ({
    default: m.MunicipalitySuggestionsPage,
  }))
);
const TeamDetailPage = lazy(() =>
  import('./pages/teams/TeamDetailPage').then((m) => ({ default: m.TeamDetailPage }))
);
const ReportsListPage = lazy(() =>
  import('./pages/reports/ReportsListPage').then((m) => ({ default: m.ReportsListPage }))
);
const ReportDetailPage = lazy(() =>
  import('./pages/reports/ReportDetailPage').then((m) => ({ default: m.ReportDetailPage }))
);
const ReportMapPage = lazy(() =>
  import('./pages/reports/ReportMapPage').then((m) => ({ default: m.ReportMapPage }))
);
const UsersPage = lazy(() =>
  import('./pages/users/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const TeamsPage = lazy(() =>
  import('./pages/teams/TeamsPage').then((m) => ({ default: m.TeamsPage }))
);
const CategoriesPage = lazy(() =>
  import('./pages/categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/notifications/NotificationsAndAuditPages').then((m) => ({
    default: m.NotificationsPage,
  }))
);
const AuditLogsPage = lazy(() =>
  import('./pages/notifications/NotificationsAndAuditPages').then((m) => ({
    default: m.AuditLogsPage,
  }))
);
const SettingsPage = lazy(() =>
  import('./pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const OfficialDocumentsPage = lazy(() =>
  import('./pages/documents/OfficialDocumentsPage').then((m) => ({
    default: m.OfficialDocumentsPage,
  }))
);

const PageFallback: React.FC = () => (
  <div className="p-4">
    <LoadingState message="Loading page..." />
  </div>
);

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
          <Suspense fallback={<PageFallback />}>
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
                <Route
                  path="staff/workers"
                  element={
                    <ProtectedRoute allowedRoles={['MunicipalStaff']}>
                      <StaffWorkersPage />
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
                  path="worker/team"
                  element={
                    <ProtectedRoute allowedRoles={['MaintenanceWorker']}>
                      <WorkerMyTeamPage />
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
                  path="municipalities"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator']}>
                      <MunicipalitiesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="municipalities/suggestions"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator']}>
                      <MunicipalitySuggestionsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/staff"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator']}>
                      <UsersPage mode="MunicipalStaff" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/residents"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator']}>
                      <UsersPage mode="Resident" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/workers"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator']}>
                      <UsersPage mode="MaintenanceWorker" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="users"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator']}>
                      <UsersPage mode="All" />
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
                <Route
                  path="teams/:id"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator', 'MunicipalStaff']}>
                      <TeamDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="official-documents"
                  element={
                    <ProtectedRoute allowedRoles={['Administrator', 'MunicipalStaff']}>
                      <OfficialDocumentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
