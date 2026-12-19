import React from 'react';

export const LoadingState: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => (
  <div className="card p-4 text-center my-3">
    <div className="d-flex align-items-center justify-content-center gap-2 text-muted">
      <div className="spinner-border spinner-border-sm fixit-accent-icon" role="status" />
      <span>{message}</span>
    </div>
  </div>
);

export const EmptyState: React.FC<{
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon = 'bi-folder2-open', title, description, action }) => (
  <div className="card p-4 text-center my-3">
    <div className="py-2">
      <i className={`bi ${icon} fs-2 d-block mb-2 fixit-accent-icon`} />
      <h5 className="mb-1">{title}</h5>
      {description && <p className="text-muted small mb-3">{description}</p>}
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
        Page {pageNumber} of {safeTotalPages} ({totalCount} {totalCount === 1 ? 'item' : 'items'})
      </span>
      <nav aria-label="Pagination">
        <ul className="pagination pagination-sm mb-0">
          <li className={`page-item ${pageNumber <= 1 ? 'disabled' : ''}`}>
            <button
              type="button"
              className="page-link"
              onClick={() => onPageChange(pageNumber - 1)}
              disabled={pageNumber <= 1}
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
