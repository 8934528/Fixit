import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../services/api';
import type { PagedResult, ReportSummary } from '../../types/models';
import {
  EmptyState,
  LoadingState,
  PaginationBar,
  ReportCard,
} from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';

export const WorkerCompletedTasksPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<ReportSummary> | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCompleted = useCallback(
    (page = 1) => {
      reportsApi
        .getReports({
          status: 'Resolved',
          sortBy: 'SubmittedAtUtc',
          sortDescending: true,
          pageNumber: page,
          pageSize: 8,
        })
        .then(setData)
        .catch((err) =>
          showToast('Error', err instanceof Error ? err.message : 'Failed to load completed tasks', 'error')
        )
        .finally(() => setLoading(false));
    },
    [showToast]
  );

  useEffect(() => {
    loadCompleted(1);
  }, [loadCompleted]);

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">Completed Tasks</h1>
        <Link to="/worker" className="btn btn-sm btn-outline-charcoal">
          <i className="bi bi-arrow-left me-1" /> Active Tasks
        </Link>
      </div>

      {loading ? (
        <LoadingState message="Loading completed tasks..." />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon="bi-check2-circle"
          title="No completed tasks yet"
          description="Resolved assignments will appear here."
        />
      ) : (
        <>
          <div className="d-flex flex-column gap-2 mb-3">
            {data.items.map((task) => (
              <ReportCard key={task.id} report={task} showPriority />
            ))}
          </div>
          <PaginationBar
            pageNumber={data.pageNumber}
            totalPages={data.totalPages}
            totalCount={data.totalCount}
            onPageChange={(p) => loadCompleted(p)}
          />
        </>
      )}
    </div>
  );
};
