import React from 'react';
import { Link } from 'react-router-dom';
import type { NotificationItem } from '../../types/models';
import { ActionButton } from './ActionButton';

export const NotificationList: React.FC<{
  items: NotificationItem[];
  onMarkRead?: (id: string) => void;
  compact?: boolean;
}> = ({ items, onMarkRead, compact = false }) => {
  if (items.length === 0) {
    return <p className="text-muted small mb-0">No notifications.</p>;
  }

  return (
    <div className="d-flex flex-column gap-2">
      {items.map((n) => (
        <div
          key={n.id}
          className={`fixit-notif-item ${!n.isRead ? 'unread' : ''} ${compact ? 'py-2 px-3' : ''}`}
        >
          <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
            <div className="min-w-0 flex-grow-1">
              <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                {!n.isRead && <span className="fixit-badge fixit-badge-orange">New</span>}
                <span className="fw-semibold small">{n.title}</span>
                {n.reportReferenceNumber && n.reportId && (
                  <Link
                    to={`/reports/${n.reportId}`}
                    className="fixit-badge fixit-badge-soft-orange text-decoration-none"
                  >
                    {n.reportReferenceNumber}
                  </Link>
                )}
              </div>
              <div className="small text-muted">{n.message}</div>
              <div className="small text-muted mt-1" style={{ fontSize: '0.75rem' }}>
                {new Date(n.createdAtUtc).toLocaleString()}
              </div>
            </div>
            {!n.isRead && onMarkRead && (
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => onMarkRead(n.id)}
              >
                Mark Read
              </ActionButton>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
