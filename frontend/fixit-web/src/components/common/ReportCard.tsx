import React from 'react';
import { Link } from 'react-router-dom';
import type { ReportSummary } from '../../types/models';
import { OverdueBadge, PriorityBadge, StatusBadge } from './Badges';

interface ReportCardProps {
  report: ReportSummary;
  showPriority?: boolean;
  showTeam?: boolean;
  actions?: React.ReactNode;
}

export const ReportCard: React.FC<ReportCardProps> = ({
  report,
  showPriority = false,
  showTeam = false,
  actions,
}) => {
  return (
    <div
      className={`card fixit-report-card ${report.isOverdue ? 'fixit-report-card-overdue' : ''}`}
    >
      <div className="card-body">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Link
              to={`/reports/${report.id}`}
              className="fw-bold text-decoration-none"
            >
              {report.referenceNumber}
            </Link>
            <span className="fixit-badge fixit-badge-neutral">{report.categoryName}</span>
            {report.isOverdue && <OverdueBadge />}
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {showPriority && <PriorityBadge priority={report.priority} />}
            <StatusBadge status={report.status} />
          </div>
        </div>

        <Link
          to={`/reports/${report.id}`}
          className="d-block fw-semibold text-decoration-none mb-1"
        >
          {report.title}
        </Link>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 small text-muted">
          <span className="text-truncate">
            <i className="bi bi-geo-alt me-1 fixit-accent-icon" />
            {report.addressDescription}
            {report.areaOrWard ? ` · ${report.areaOrWard}` : ''}
          </span>
          <div className="d-flex align-items-center gap-3 flex-shrink-0">
            {showTeam && (
              <span>
                <i className="bi bi-people me-1" />
                {report.assignedTeamName || 'Unassigned'}
              </span>
            )}
            <span>{new Date(report.submittedAtUtc).toLocaleDateString()}</span>
          </div>
        </div>

        {actions && <div className="mt-3 pt-2 border-top">{actions}</div>}
      </div>
    </div>
  );
};
