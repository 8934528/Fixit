import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../services/api';
import type { DashboardStatistics } from '../../types/models';
import { LoadingState } from '../../components/common/CommonUi';
import {
  HorizontalBarChart,
  TeamPerformanceTable,
  TimeSeriesComparisonChart,
} from '../../components/charts/DashboardCharts';
import { useToast } from '../../contexts/ToastContext';

export const DashboardPage: React.FC = () => {
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = () => {
    setLoading(true);
    reportsApi
      .getStatistics()
      .then(setStats)
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load dashboard', 'error')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading || !stats) {
    return <LoadingState message="Loading live municipal operational statistics..." />;
  }

  const kpiCards = [
    { label: 'Total Reports', value: stats.totalReports, icon: 'bi-layers', accent: false },
    { label: 'New Reports', value: stats.newReports, icon: 'bi-inbox-fill', accent: true },
    { label: 'Pending Review', value: stats.pendingReports, icon: 'bi-hourglass-split', accent: false },
    { label: 'Awaiting Assignment', value: stats.awaitingAssignmentReports, icon: 'bi-person-exclamation', accent: true },
    { label: 'In Progress', value: stats.inProgressReports, icon: 'bi-tools', accent: false },
    { label: 'Resolved Reports', value: stats.resolvedReports, icon: 'bi-check2-circle', accent: false },
    { label: 'Rejected / Duplicate', value: stats.rejectedReports, icon: 'bi-x-octagon', accent: false },
    { label: 'Overdue Reports', value: stats.overdueReports, icon: 'bi-exclamation-triangle-fill', accent: true },
    { label: 'Registered Residents', value: stats.totalRegisteredResidents, icon: 'bi-house-heart', accent: false },
    { label: 'Maintenance Workers', value: stats.totalMaintenanceWorkers, icon: 'bi-person-badge', accent: false },
    { label: 'Active Teams', value: stats.activeMaintenanceTeams, icon: 'bi-people-fill', accent: false },
  ];

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h1 className="mb-1">Administrator & Operations Dashboard</h1>
          <p className="text-muted small mb-0">
            Real-time overview of community infrastructure reports, SLA compliance, and team workload.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-charcoal"
            onClick={loadStats}
            title="Refresh statistics"
          >
            <i className="bi bi-arrow-clockwise me-1" /> Refresh
          </button>
          <Link to="/reports" className="btn btn-orange">
            <i className="bi bi-list-task me-1" /> Manage
          </Link>
        </div>
      </div>

      {/* 11 Required KPI Cards */}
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

      {/* Visual Charts Row 1: Category & Status */}
      <div className="row g-3 mb-4">
        <div className="col-lg-6">
          <HorizontalBarChart
            title="Reports by Category"
            icon="bi-tags"
            items={stats.reportsByCategory}
            variant="orange"
          />
        </div>
        <div className="col-lg-6">
          <HorizontalBarChart
            title="Reports by Status"
            icon="bi-pie-chart"
            items={stats.reportsByStatus}
            variant="charcoal"
          />
        </div>
      </div>

      {/* Visual Charts Row 2: Time Series & Geographical Area */}
      <div className="row g-3 mb-4">
        <div className="col-lg-7">
          <TimeSeriesComparisonChart
            submitted={stats.reportsSubmittedOverTime}
            resolved={stats.reportsResolvedOverTime}
          />
        </div>
        <div className="col-lg-5">
          <HorizontalBarChart
            title="Reports by Geographical Area / Ward"
            icon="bi-geo-alt"
            items={stats.reportsByArea}
            variant="orange"
          />
        </div>
      </div>

      {/* Row 3: Maintenance Team Performance */}
      <div className="row g-3">
        <div className="col-12">
          <TeamPerformanceTable teams={stats.teamPerformance} />
        </div>
      </div>
    </div>
  );
};

