import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../services/api';
import type { DashboardStatistics } from '../../types/models';
import { LoadingState } from '../../components/common/CommonUi';
import {
  HorizontalBarChart,
  TeamPerformanceTable,
  TimeSeriesComparisonChart,
} from '../../components/charts/DashboardCharts';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export const DashboardPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = hasRole('Administrator');
  const isStaff = hasRole('MunicipalStaff');
  const isStaffOrAdmin = isAdmin || isStaff;

  const loadStats = useCallback(() => {
    reportsApi
      .getStatistics()
      .then(setStats)
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load dashboard', 'error')
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading || !stats) {
    return <LoadingState message="Loading live municipal operational statistics..." />;
  }

  const allKpiCards = [
    {
      label: isStaffOrAdmin ? 'Total Reports' : 'My Assigned Tasks',
      value: stats.totalReports,
      icon: 'bi-layers',
      accent: false,
      visible: true,
    },
    {
      label: 'New Reports',
      value: stats.newReports,
      icon: 'bi-inbox-fill',
      accent: true,
      visible: isStaffOrAdmin,
    },
    {
      label: 'Pending Review',
      value: stats.pendingReports,
      icon: 'bi-hourglass-split',
      accent: false,
      visible: isStaffOrAdmin,
    },
    {
      label: 'Awaiting Assignment',
      value: stats.awaitingAssignmentReports,
      icon: 'bi-person-exclamation',
      accent: true,
      visible: isStaffOrAdmin,
    },
    {
      label: 'In Progress',
      value: stats.inProgressReports,
      icon: 'bi-tools',
      accent: false,
      visible: true,
    },
    {
      label: isStaffOrAdmin ? 'Resolved Reports' : 'Resolved Tasks',
      value: stats.resolvedReports,
      icon: 'bi-check2-circle',
      accent: false,
      visible: true,
    },
    {
      label: 'Rejected / Duplicate',
      value: stats.rejectedReports,
      icon: 'bi-x-octagon',
      accent: false,
      visible: isStaffOrAdmin,
    },
    {
      label: isStaffOrAdmin ? 'Overdue Reports' : 'Overdue Tasks',
      value: stats.overdueReports,
      icon: 'bi-exclamation-triangle-fill',
      accent: true,
      visible: true,
    },
    {
      label: 'Registered Residents',
      value: stats.totalRegisteredResidents,
      icon: 'bi-house-heart',
      accent: false,
      visible: isAdmin,
    },
    {
      label: 'Maintenance Workers',
      value: stats.totalMaintenanceWorkers,
      icon: 'bi-person-badge',
      accent: false,
      visible: isAdmin,
    },
    {
      label: 'Active Teams',
      value: stats.activeMaintenanceTeams,
      icon: 'bi-people-fill',
      accent: false,
      visible: isStaffOrAdmin,
    },
  ];

  const kpiCards = allKpiCards.filter((card) => card.visible);

  const dashboardTitle = isAdmin
    ? 'Administrator & Operations Dashboard'
    : isStaff
    ? 'Municipal Staff & Dispatch Dashboard'
    : 'Field Maintenance Worker Dashboard';

  const dashboardSubtitle = isAdmin
    ? 'Real-time overview of community infrastructure reports, SLA compliance, users, and team workload.'
    : isStaff
    ? 'Verify incoming community reports, dispatch maintenance teams, and monitor SLA resolution.'
    : 'Overview of maintenance tasks assigned to you and your team, active field repairs, and SLA deadlines.';

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h1 className="mb-1">{dashboardTitle}</h1>
          <p className="text-muted small mb-0">{dashboardSubtitle}</p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-charcoal"
            onClick={() => {
              setLoading(true);
              loadStats();
            }}
            title="Refresh statistics"
          >
            <i className="bi bi-arrow-clockwise me-1" /> Refresh
          </button>
          <Link to="/reports" className="btn btn-orange">
            <i className="bi bi-list-task me-1" /> {isStaffOrAdmin ? 'Manage' : 'My Tasks'}
          </Link>
        </div>
      </div>

      {/* Role-Scoped KPI Cards */}
      <div className="row g-3 mb-4">
        {kpiCards.map((kpi) => (
          <div key={kpi.label} className="col-6 col-md-4 col-xl-3">
            <div className="card h-100">
              <div className="card-body d-flex align-items-center justify-content-between">
                <div>
                  <div className="text-muted small mb-1">{kpi.label}</div>
                  <div className="fs-4 fw-bold">{kpi.value}</div>
                </div>
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded"
                  style={{
                    width: 42,
                    height: 42,
                    backgroundColor: kpi.accent ? '#E88B32' : '#252B2B',
                    color: kpi.accent ? '#252B2B' : '#F7F7F4',
                  }}
                >
                  <i className={`bi ${kpi.icon} fs-5`} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* All 4 Visual Analytical Cards in the Same Row, Different Columns */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-md-6 col-xl-3">
          <HorizontalBarChart
            title="Reports by Category"
            icon="bi-tags"
            items={stats.reportsByCategory}
            variant="orange"
          />
        </div>
        <div className="col-12 col-md-6 col-xl-3">
          <HorizontalBarChart
            title="Reports by Status"
            icon="bi-pie-chart"
            items={stats.reportsByStatus}
            variant="charcoal"
          />
        </div>
        <div className="col-12 col-md-6 col-xl-3">
          <TimeSeriesComparisonChart
            submitted={stats.reportsSubmittedOverTime}
            resolved={stats.reportsResolvedOverTime}
          />
        </div>
        <div className="col-12 col-md-6 col-xl-3">
          <HorizontalBarChart
            title="Reports by Geographical Area / Ward"
            icon="bi-geo-alt"
            items={stats.reportsByArea}
            variant="orange"
          />
        </div>
      </div>

      {/* Maintenance Team Performance (Admin & Municipal Staff Only) */}
      {isStaffOrAdmin && (
        <div className="row g-3">
          <div className="col-12">
            <TeamPerformanceTable teams={stats.teamPerformance} />
          </div>
        </div>
      )}
    </div>
  );
};
