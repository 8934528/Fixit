import React from 'react';
import type { ReportPriority, ReportStatus } from '../../types/models';

const STATUS_META: Record<ReportStatus, { cls: string; icon: string; label: string }> = {
  Submitted: { cls: 'fixit-badge-neutral', icon: 'bi-inbox', label: 'Submitted' },
  UnderReview: { cls: 'fixit-badge-soft-orange', icon: 'bi-eye', label: 'Under Review' },
  Verified: { cls: 'fixit-badge-soft-orange', icon: 'bi-patch-check', label: 'Verified' },
  Assigned: { cls: 'fixit-badge-orange', icon: 'bi-person-check', label: 'Assigned' },
  InProgress: { cls: 'fixit-badge-orange', icon: 'bi-tools', label: 'In Progress' },
  AwaitingInformation: { cls: 'fixit-badge-neutral', icon: 'bi-question-circle', label: 'Awaiting Info' },
  Resolved: { cls: 'fixit-badge-charcoal', icon: 'bi-check2-circle', label: 'Resolved' },
  Rejected: { cls: 'fixit-badge-muted', icon: 'bi-x-circle', label: 'Rejected' },
  Duplicate: { cls: 'fixit-badge-muted', icon: 'bi-files', label: 'Duplicate' },
  Reopened: { cls: 'fixit-badge-soft-orange', icon: 'bi-arrow-counterclockwise', label: 'Reopened' },
  Withdrawn: { cls: 'fixit-badge-muted', icon: 'bi-slash-circle', label: 'Withdrawn' },
};

const PRIORITY_META: Record<ReportPriority, { cls: string; icon: string }> = {
  Low: { cls: 'fixit-badge-neutral', icon: 'bi-arrow-down-short' },
  Medium: { cls: 'fixit-badge-soft-orange', icon: 'bi-dash' },
  High: { cls: 'fixit-badge-orange', icon: 'bi-arrow-up-short' },
  Critical: { cls: 'fixit-badge-charcoal', icon: 'bi-exclamation-diamond-fill' },
};

export const StatusBadge: React.FC<{ status: ReportStatus }> = ({ status }) => {
  const current = STATUS_META[status] || { cls: 'fixit-badge-neutral', icon: 'bi-circle', label: status };
  return (
    <span className={`fixit-badge ${current.cls}`}>
      <i className={`bi ${current.icon}`} />
      <span>{current.label}</span>
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: ReportPriority }> = ({ priority }) => {
  const current = PRIORITY_META[priority] || PRIORITY_META.Medium;
  return (
    <span className={`fixit-badge ${current.cls}`}>
      <i className={`bi ${current.icon}`} />
      <span>{priority}</span>
    </span>
  );
};

export const OverdueBadge: React.FC = () => (
  <span className="fixit-badge fixit-badge-orange">
    <i className="bi bi-clock-history" />
    <span>Overdue</span>
  </span>
);
