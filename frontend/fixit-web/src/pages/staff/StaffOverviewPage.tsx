import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../services/api';
import type { DashboardStatistics, ReportSummary } from '../../types/models';
import {
  ActionButton,
  EmptyState,
  LoadingState,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/dashboard.css';

export const StaffOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [highPriorityCount, setHighPriorityCount] = useState(0);
  const [recentReports, setRecentReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(() => {
    Promise.all([
      reportsApi.getStatistics(),
      reportsApi.getReports({ priority: 'High', pageNumber: 1, pageSize: 1 }),
      reportsApi.getReports({ priority: 'Critical', pageNumber: 1, pageSize: 1 }),
      reportsApi.getReports({
        pageNumber: 1,
        pageSize: 8,
        sortBy: 'SubmittedAtUtc',
        sortDescending: true,
      }),
    ])
      .then(([statsRes, highRes, critRes, recentRes]) => {
        setStats(statsRes);
        setHighPriorityCount(highRes.totalCount + critRes.totalCount);
        setRecentReports(recentRes.items);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load overview', 'error')
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading || !stats) {
    return <LoadingState message="Loading operations overview..." />;
  }

  const queueCards = [
    {
      label: 'New Reports',
      value: stats.newReports,
      icon: 'bi-inbox-fill',
      accent: true,
      to: '/staff/queue?tab=new',
    },
    {
      label: 'Awaiting Review',
      value: stats.pendingReports,
      icon: 'bi-eye',
      accent: false,
      to: '/staff/queue?tab=review',
    },
    {
      label: 'Unassigned',
      value: stats.awaitingAssignmentReports,
      icon: 'bi-person-exclamation',
      accent: false,
      to: '/staff/queue?tab=unassigned',
    },
    {
      label: 'In Progress',
      value: stats.inProgressReports,
      icon: 'bi-wrench-adjustable',
      accent: true,
      to: '/staff/queue',
    },
    {
      label: 'Resolved',
      value: stats.resolvedReports,
      icon: 'bi-check2-circle',
      accent: false,
      to: '/staff/queue',
    },
    {
      label: 'Active Teams',
      value: stats.activeMaintenanceTeams,
      icon: 'bi-people',
      accent: false,
      to: '/teams',
    },
    {
      label: 'Workers',
      value: stats.totalMaintenanceWorkers,
      icon: 'bi-person-badge',
      accent: false,
      to: '/staff/workers',
    },
    {
      label: 'High Priority',
      value: highPriorityCount,
      icon: 'bi-exclamation-diamond',
      accent: highPriorityCount > 0,
      to: '/staff/queue?tab=priority',
    },
  ];

  return (
    <div>
      <div className="fixit-page-header">
        <div>
          <h1 className="mb-0">Operations Overview</h1>
          <div className="small text-muted mt-1">
            <i className="bi bi-building me-1 fixit-accent-icon" />
            <strong>{user?.municipalityName || 'Your Municipality'}</strong>
            {user?.municipalityCode ? ` (${user.municipalityCode})` : ''}
          </div>
        </div>
        <div className="d-flex gap-2">
          <ActionButton variant="outline" size="sm" icon="bi-arrow-clockwise" onClick={loadData}>
            Refresh
          </ActionButton>
          <Link to="/staff/queue" className="btn btn-sm btn-orange">
            <i className="bi bi-inboxes me-1" /> Open Report Queue
          </Link>
        </div>
      </div>

      {/* Municipality Operational Counters */}
      <div className="row row-cols-2 row-cols-md-4 g-3 mb-4">
        {queueCards.map((c) => (
          <div key={c.label} className="col">
            <Link to={c.to} className="text-decoration-none text-reset">
              <div className="fixit-stat-card">
                <div>
                  <div className="small text-muted">{c.label}</div>
                  <div className="fs-4 fw-bold">{c.value}</div>
                </div>
                <div
                  className={`fixit-stat-icon ${
                    c.accent ? 'fixit-stat-icon-orange' : 'fixit-stat-icon-charcoal'
                  }`}
                >
                  <i className={`bi ${c.icon}`} />
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>

      {/* Recently Updated Reports */}
      <div className="card">
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>Recently Updated Reports</span>
          <Link to="/staff/queue" className="small fw-semibold text-decoration-none">
            Go to Queue
          </Link>
        </div>
        {recentReports.length === 0 ? (
          <div className="card-body">
            <EmptyState icon="bi-inboxes" title="No reports yet" />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Reference</th>
                  <th>Issue &amp; Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Team</th>
                  <th className="text-end pe-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {recentReports.map((r) => (
                  <tr key={r.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{r.referenceNumber}</div>
                      {r.isOverdue && <OverdueBadge />}
                    </td>
                    <td style={{ maxWidth: '280px' }}>
                      <div className="fw-semibold text-truncate">{r.title}</div>
                      <div className="small text-muted text-truncate">
                        {r.categoryName} · {r.addressDescription}
                      </div>
                    </td>
                    <td>
                      <PriorityBadge priority={r.priority} />
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="small">
                      {r.assignedTeamName || <span className="text-muted">Unassigned</span>}
                    </td>
                    <td className="text-end pe-3">
                      <Link to={`/reports/${r.id}`} className="btn btn-sm btn-outline-charcoal">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
