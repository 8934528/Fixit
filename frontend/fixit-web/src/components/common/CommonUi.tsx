import React, { useEffect, useState } from 'react';
import type { ReportPriority, ReportStatus } from '../../types/models';
import { reportsApi } from '../../services/api';

export const StatusBadge: React.FC<{ status: ReportStatus }> = ({ status }) => {
  const meta: Record<ReportStatus, { cls: string; icon: string; label: string }> = {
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

  const current = meta[status] || { cls: 'fixit-badge-neutral', icon: 'bi-circle', label: status };
  return (
    <span className={`fixit-badge ${current.cls}`}>
      <i className={`bi ${current.icon}`} />
      <span>{current.label}</span>
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: ReportPriority }> = ({ priority }) => {
  const meta: Record<ReportPriority, { cls: string; icon: string }> = {
    Low: { cls: 'fixit-badge-neutral', icon: 'bi-arrow-down-short' },
    Medium: { cls: 'fixit-badge-soft-orange', icon: 'bi-dash' },
    High: { cls: 'fixit-badge-orange', icon: 'bi-arrow-up-short' },
    Critical: { cls: 'fixit-badge-charcoal', icon: 'bi-exclamation-diamond-fill' },
  };

  const current = meta[priority] || meta.Medium;
  return (
    <span className={`fixit-badge ${current.cls}`}>
      <i className={`bi ${current.icon}`} />
      <span>{priority}</span>
    </span>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({ message = 'Loading data...' }) => (
  <div className="card p-4 text-center my-3">
    <div className="d-flex align-items-center justify-content-center gap-2 text-muted">
      <div
        className="spinner-border spinner-border-sm"
        style={{ color: '#E88B32' }}
        role="status"
      />
      <span>{message}</span>
    </div>
  </div>
);

export const EmptyState: React.FC<{
  icon?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon = 'bi-folder2-open', title, description, action }) => (
  <div className="card p-4 text-center my-3">
    <div className="py-3">
      <i className={`bi ${icon} fs-2 d-block mb-2`} style={{ color: '#E88B32' }} />
      <h5 className="mb-1">{title}</h5>
      <p className="text-muted small mb-3">{description}</p>
      {action}
    </div>
  </div>
);

export const PaginationBar: React.FC<{
  pageNumber: number;
  totalPages: number;
  totalCount: number;
  onPageChange: (page: number) => void;
}> = ({ pageNumber, totalPages, totalCount, onPageChange }) => {
  if (totalCount <= 0) return null;
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">
      <span className="text-muted small">
        Page {pageNumber} of {safeTotalPages} ({totalCount} {totalCount === 1 ? 'record' : 'records'})
      </span>
      <nav aria-label="Pagination">
        <ul className="pagination pagination-sm mb-0">
          <li className={`page-item ${pageNumber <= 1 ? 'disabled' : ''}`}>
            <button
              type="button"
              className="page-link"
              onClick={() => onPageChange(pageNumber - 1)}
              disabled={pageNumber <= 1}
              title="Previous page"
              aria-label="Previous page"
            >
              <i className="bi bi-chevron-left" />
            </button>
          </li>
          {Array.from({ length: Math.min(5, safeTotalPages) }, (_, idx) => {
            const start = Math.max(1, Math.min(pageNumber - 2, safeTotalPages - 4));
            const page = start + idx;
            return (
              <li key={page} className={`page-item ${page === pageNumber ? 'active' : ''}`}>
                <button
                  type="button"
                  className="page-link"
                  onClick={() => onPageChange(page)}
                >
                  {page}
                </button>
              </li>
            );
          })}
          <li className={`page-item ${pageNumber >= safeTotalPages ? 'disabled' : ''}`}>
            <button
              type="button"
              className="page-link"
              onClick={() => onPageChange(pageNumber + 1)}
              disabled={pageNumber >= safeTotalPages}
              title="Next page"
              aria-label="Next page"
            >
              <i className="bi bi-chevron-right" />
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ isOpen, title, message, confirmLabel = 'Confirm', onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
      <div className="fixit-modal-dialog" style={{ maxWidth: '460px' }}>
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>{title}</span>
          <button type="button" className="btn-close" aria-label="Close" onClick={onCancel} />
        </div>
        <div className="card-body">
          <p className="mb-4">{message}</p>
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-charcoal" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="btn btn-orange" onClick={onConfirm}>
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthPhoto: React.FC<{
  downloadUrl: string;
  alt: string;
  className?: string;
}> = ({ downloadUrl, alt, className }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl = '';

    reportsApi
      .fetchPhotoBlobUrl(downloadUrl)
      .then((url) => {
        if (active) {
          createdUrl = url;
          setBlobUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [downloadUrl]);

  if (failed) {
    return (
      <div className="d-flex align-items-center justify-content-center bg-light border rounded p-3 text-muted small">
        <i className="bi bi-image me-2" /> Photo unavailable
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="d-flex align-items-center justify-content-center bg-light border rounded p-3 text-muted small">
        <span className="spinner-border spinner-border-sm me-2" /> Loading...
      </div>
    );
  }

  return <img src={blobUrl} alt={alt} className={className} style={{ borderRadius: '7px' }} />;
};

