import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../services/api';
import type { PagedResult, ReportStatus, ReportSummary } from '../../types/models';
import {
  EmptyState,
  LoadingState,
  PaginationBar,
  ReportCard,
} from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';

const STATUS_PILLS: { value: ReportStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'Submitted', label: 'Submitted' },
  { value: 'UnderReview', label: 'Under Review' },
  { value: 'InProgress', label: 'In Progress' },
  { value: 'Resolved', label: 'Resolved' },
];

export const ResidentMyReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<ReportSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [status, setStatus] = useState<ReportStatus | ''>('');

  const loadReports = useCallback(
    (page = 1) => {
      reportsApi
        .getReports({
          search: submittedSearch.trim() || undefined,
          status: status || undefined,
          sortBy: 'SubmittedAtUtc',
          sortDescending: true,
          pageNumber: page,
          pageSize: 8,
        })
        .then(setData)
        .catch((err) =>
          showToast('Error', err instanceof Error ? err.message : 'Failed to load reports', 'error')
        )
        .finally(() => setLoading(false));
    },
    [showToast, status, submittedSearch]
  );

  useEffect(() => {
    loadReports(1);
  }, [loadReports]);

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">My Reports</h1>
        <Link to="/resident/report" className="btn btn-orange">
          <i className="bi bi-plus-circle me-1" /> Report an Issue
        </Link>
      </div>

      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="row g-2 align-items-center">
            <div className="col-md-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubmittedSearch(search);
                }}
                className="input-group input-group-sm"
              >
                <span className="input-group-text bg-light">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search reference # or address..."
                />
                <button type="submit" className="btn btn-charcoal">
                  Search
                </button>
              </form>
            </div>
            <div className="col-md-7 d-flex flex-wrap gap-1 justify-content-md-end">
              {STATUS_PILLS.map((pill) => (
                <button
                  key={pill.label}
                  type="button"
                  className={`btn btn-sm ${
                    status === pill.value ? 'btn-charcoal' : 'btn-outline-charcoal'
                  }`}
                  onClick={() => setStatus(pill.value)}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading your reports..." />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon="bi-clipboard2-x"
          title="No reports found"
          description="Try another filter or submit a new issue."
          action={
            <Link to="/resident/report" className="btn btn-orange btn-sm">
              Report an Issue
            </Link>
          }
        />
      ) : (
        <>
          <div className="d-flex flex-column gap-2 mb-3">
            {data.items.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </div>
          <PaginationBar
            pageNumber={data.pageNumber}
            totalPages={data.totalPages}
            totalCount={data.totalCount}
            onPageChange={(p) => loadReports(p)}
          />
        </>
      )}
    </div>
  );
};
