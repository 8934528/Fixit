import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificationsApi, reportsApi } from '../../services/api';
import type { NotificationItem, ReportSummary } from '../../types/models';
import { useAuth } from '../../contexts/AuthContext';
import {
  EmptyState,
  LoadingState,
  NotificationList,
  ReportCard,
} from '../../components/common/CommonUi';
import '../../styles/pages/dashboard.css';

export const ResidentHomePage: React.FC = () => {
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [totalSubmitted, setTotalSubmitted] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      reportsApi.getReports({ pageNumber: 1, pageSize: 50, sortBy: 'SubmittedAtUtc', sortDescending: true }),
      notificationsApi.getMy(false),
    ])
      .then(([reportsRes, notifRes]) => {
        setReports(reportsRes.items);
        setTotalSubmitted(reportsRes.totalCount);
        setNotifications(notifRes.slice(0, 4));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const inProgressCount = reports.filter((r) =>
    ['UnderReview', 'Verified', 'Assigned', 'InProgress', 'AwaitingInformation', 'Reopened'].includes(
      r.status
    )
  ).length;
  const resolvedCount = reports.filter((r) => r.status === 'Resolved').length;
  const recentReports = reports.slice(0, 4);

  return (
    <div>
      {/* Welcome Banner & Primary Action */}
      <section className="resident-hero mb-4">
        <div className="row align-items-center g-3">
          <div className="col-md-8">
            <h1 className="mb-1">Welcome, {user?.fullName?.split(' ')[0] || 'Resident'}</h1>
            <p className="text-white-50 mb-0 small">
              {user?.residentialArea ? `${user.residentialArea} · ` : ''}
              Report local issues and track municipal repairs.
            </p>
          </div>
          <div className="col-md-4 text-md-end">
            <Link to="/resident/report" className="btn btn-orange btn-lg w-100 w-md-auto">
              <i className="bi bi-plus-circle-fill me-2" />
              Report an Issue
            </Link>
          </div>
        </div>
      </section>

      {/* 3 Status Counters */}
      <div className="row g-3 mb-4">
        <div className="col-4">
          <div className="fixit-stat-card">
            <div>
              <div className="small text-muted">Submitted</div>
              <div className="fs-4 fw-bold">{totalSubmitted}</div>
            </div>
            <div className="fixit-stat-icon fixit-stat-icon-charcoal d-none d-sm-inline-flex">
              <i className="bi bi-inbox" />
            </div>
          </div>
        </div>
        <div className="col-4">
          <div className="fixit-stat-card">
            <div>
              <div className="small text-muted">In Progress</div>
              <div className="fs-4 fw-bold" style={{ color: '#E88B32' }}>
                {inProgressCount}
              </div>
            </div>
            <div className="fixit-stat-icon fixit-stat-icon-orange d-none d-sm-inline-flex">
              <i className="bi bi-tools" />
            </div>
          </div>
        </div>
        <div className="col-4">
          <div className="fixit-stat-card">
            <div>
              <div className="small text-muted">Resolved</div>
              <div className="fs-4 fw-bold">{resolvedCount}</div>
            </div>
            <div className="fixit-stat-icon fixit-stat-icon-soft d-none d-sm-inline-flex">
              <i className="bi bi-check2-circle" />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading your activity..." />
      ) : (
        <div className="row g-4">
          {/* Recent Reports */}
          <div className="col-lg-7">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h2 className="h5 mb-0">Recent Reports</h2>
              <Link to="/resident/reports" className="small fw-semibold text-decoration-none">
                View All
              </Link>
            </div>

            {recentReports.length === 0 ? (
              <EmptyState
                icon="bi-clipboard2-plus"
                title="No reports yet"
                description="Spotted an issue in your area? Submit your first report."
                action={
                  <Link to="/resident/report" className="btn btn-orange btn-sm">
                    <i className="bi bi-plus-circle me-1" /> Report an Issue
                  </Link>
                }
              />
            ) : (
              <div className="d-flex flex-column gap-2">
                {recentReports.map((r) => (
                  <ReportCard key={r.id} report={r} />
                ))}
              </div>
            )}
          </div>

          {/* Recent Notifications */}
          <div className="col-lg-5">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h2 className="h5 mb-0">Recent Notifications</h2>
              <Link to="/notifications" className="small fw-semibold text-decoration-none">
                View All
              </Link>
            </div>
            <div className="card">
              <div className="card-body">
                <NotificationList items={notifications} compact />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
