import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { auditApi, reportsApi, usersApi } from '../../services/api';
import type { AuditLogItem, DashboardStatistics } from '../../types/models';
import { ActionButton, LoadingState } from '../../components/common/CommonUi';
import { HorizontalBarChart } from '../../components/charts/DashboardCharts';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/dashboard.css';

export const AdminOverviewPage: React.FC = () => {
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [recentActivity, setRecentActivity] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(() => {
    Promise.all([
      reportsApi.getStatistics(),
      usersApi.getUsers({ pageNumber: 1, pageSize: 1 }),
      auditApi.getLogs({ pageNumber: 1, pageSize: 6 }),
    ])
      .then(([statsRes, usersRes, auditRes]) => {
        setStats(statsRes);
        setTotalUsers(usersRes.totalCount);
        setRecentActivity(auditRes.items);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load overview', 'error')
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading || !stats) {
    return <LoadingState message="Loading system overview..." />;
  }

  const unresolvedReports = Math.max(
    0,
    stats.totalReports - stats.resolvedReports - stats.rejectedReports
  );

  const kpis = [
    {
      label: 'Registered Users',
      value: totalUsers,
      icon: 'bi-people',
      accent: false,
      to: '/users',
    },
    {
      label: 'Total Reports',
      value: stats.totalReports,
      icon: 'bi-clipboard2-data',
      accent: false,
      to: '/reports',
    },
    {
      label: 'Unresolved Reports',
      value: unresolvedReports,
      icon: 'bi-hourglass-split',
      accent: true,
      to: '/reports',
    },
    {
      label: 'Active Teams',
      value: stats.activeMaintenanceTeams,
      icon: 'bi-diagram-3',
      accent: false,
      to: '/teams',
    },
  ];

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">System Overview</h1>
        <ActionButton variant="outline" size="sm" icon="bi-arrow-clockwise" onClick={loadOverview}>
          Refresh
        </ActionButton>
      </div>

      {/* 4 Core KPI Cards */}
      <div className="row g-3 mb-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="col-6 col-xl-3">
            <Link to={kpi.to} className="text-decoration-none text-reset">
              <div className="fixit-stat-card">
                <div>
                  <div className="small text-muted">{kpi.label}</div>
                  <div className="fs-4 fw-bold">{kpi.value}</div>
                </div>
                <div
                  className={`fixit-stat-icon ${
                    kpi.accent ? 'fixit-stat-icon-orange' : 'fixit-stat-icon-charcoal'
                  }`}
                >
                  <i className={`bi ${kpi.icon}`} />
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>

      {/* Status & Category Breakdowns */}
      <div className="row g-3 mb-4">
        <div className="col-lg-6">
          <HorizontalBarChart
            title="Reports by Status"
            icon="bi-pie-chart"
            items={stats.reportsByStatus}
            variant="charcoal"
          />
        </div>
        <div className="col-lg-6">
          <HorizontalBarChart
            title="Reports by Category"
            icon="bi-tags"
            items={stats.reportsByCategory}
            variant="orange"
          />
        </div>
      </div>

      {/* Recent System Activity */}
      <div className="card">
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>
            <i className="bi bi-activity me-2 fixit-accent-icon" />
            Recent System Activity
          </span>
          <Link to="/audit-logs" className="small fw-semibold text-decoration-none">
            View Audit Logs
          </Link>
        </div>
        <div className="card-body">
          {recentActivity.length === 0 ? (
            <p className="text-muted small mb-0">No recent system activity.</p>
          ) : (
            recentActivity.map((log) => (
              <div key={log.id} className="activity-row">
                <div className="min-w-0">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="fixit-badge fixit-badge-soft-orange">
                      {log.action.replace(/([a-z])([A-Z])/g, '$1 $2')}
                    </span>
                    <span className="small fw-semibold">{log.userEmail || 'System'}</span>
                  </div>
                  <div className="small text-muted mt-1">{log.changeSummary}</div>
                </div>
                <span className="small text-muted text-nowrap">
                  {new Date(log.timestampUtc).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
