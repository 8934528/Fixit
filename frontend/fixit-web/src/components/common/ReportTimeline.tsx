import React from 'react';
import type { ReportStatus, ReportStatusHistory } from '../../types/models';
import { StatusBadge } from './Badges';

const LIFECYCLE_STAGES: { key: ReportStatus; label: string }[] = [
  { key: 'Submitted', label: 'Submitted' },
  { key: 'UnderReview', label: 'Review' },
  { key: 'Verified', label: 'Verified' },
  { key: 'Assigned', label: 'Assigned' },
  { key: 'InProgress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
];

function getStageIndex(status: ReportStatus): number {
  switch (status) {
    case 'Submitted':
      return 0;
    case 'UnderReview':
    case 'AwaitingInformation':
    case 'Reopened':
      return 1;
    case 'Verified':
      return 2;
    case 'Assigned':
      return 3;
    case 'InProgress':
      return 4;
    case 'Resolved':
      return 5;
    default:
      return -1;
  }
}

export const ReportProgressStepper: React.FC<{ status: ReportStatus }> = ({ status }) => {
  const stageIdx = getStageIndex(status);
  if (stageIdx < 0) return null;

  return (
    <div className="fixit-stepper">
      {LIFECYCLE_STAGES.map((stage, idx) => {
        const isDone = idx < stageIdx;
        const isCurrent = idx === stageIdx;
        return (
          <div
            key={stage.key}
            className={`fixit-stepper-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
          >
            <span className="fixit-stepper-dot">
              {isDone || (isCurrent && status === 'Resolved') ? (
                <i className="bi bi-check2" />
              ) : (
                idx + 1
              )}
            </span>
            <span className="fixit-stepper-label">{stage.label}</span>
          </div>
        );
      })}
    </div>
  );
};

export const ReportTimeline: React.FC<{ history: ReportStatusHistory[] }> = ({ history }) => {
  if (history.length === 0) {
    return <p className="text-muted small mb-0">No status updates recorded yet.</p>;
  }

  return (
    <div className="d-flex flex-column gap-2">
      {history.map((item) => (
        <div key={item.id} className="fixit-timeline-item">
          <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
            <StatusBadge status={item.toStatus} />
            <span className="small text-muted">
              {new Date(item.changedAtUtc).toLocaleString()}
            </span>
          </div>
          {item.notes && <div className="small mb-1">{item.notes}</div>}
          <div className="small text-muted">By {item.changedByName}</div>
        </div>
      ))}
    </div>
  );
};
