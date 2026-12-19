import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoriesApi, reportsApi, teamsApi } from '../../services/api';
import type {
  Category,
  MaintenanceTeam,
  PagedResult,
  ReportPriority,
  ReportStatus,
  ReportSummary,
} from '../../types/models';
import {
  EmptyState,
  LoadingState,
  PaginationBar,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/CommonUi';
import { CreateReportModal } from '../../components/modals/ReportActionModals';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const REPORTS_PAGE_SIZE = 8;

export const ReportsListPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isStaffOrAdmin = hasRole('Administrator', 'MunicipalStaff');
  const isWorkerOnly = !isStaffOrAdmin && hasRole('MaintenanceWorker');
  const isResidentOnly = !isStaffOrAdmin && !isWorkerOnly;
  const canCreateReport = isStaffOrAdmin || isResidentOnly;

  const [categories, setCategories] = useState<Category[]>([]);
  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [data, setData] = useState<PagedResult<ReportSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<ReportPriority | ''>('');
  const [assignedTeamId, setAssignedTeamId] = useState('');
  const [areaOrWard, setAreaOrWard] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState('SubmittedAtUtc');
  const [sortDesc, setSortDesc] = useState(true);
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [submittedArea, setSubmittedArea] = useState('');
  const [submittedFromDate, setSubmittedFromDate] = useState('');
  const [submittedToDate, setSubmittedToDate] = useState('');

  useEffect(() => {
    categoriesApi.getAll(false).then(setCategories).catch(() => {});
    if (isStaffOrAdmin) {
      teamsApi.getAll(false).then(setTeams).catch(() => {});
    }
  }, [isStaffOrAdmin]);

  const loadReports = useCallback((targetPage = 1) => {
    reportsApi
      .getReports({
        search: submittedSearch.trim() || undefined,
        status: status || undefined,
        categoryId: categoryId || undefined,
        priority: priority || undefined,
        assignedTeamId: isStaffOrAdmin ? assignedTeamId || undefined : undefined,
        areaOrWard: submittedArea.trim() || undefined,
        fromDateUtc: submittedFromDate ? new Date(submittedFromDate).toISOString() : undefined,
        toDateUtc: submittedToDate ? new Date(submittedToDate).toISOString() : undefined,
        sortBy,
        sortDescending: sortDesc,
        pageNumber: targetPage,
        pageSize: REPORTS_PAGE_SIZE,
      })
      .then((res) => {
        setData(res);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load reports', 'error')
      )
      .finally(() => setLoading(false));
  }, [
    assignedTeamId,
    categoryId,
    isStaffOrAdmin,
    priority,
    showToast,
    sortBy,
    sortDesc,
    status,
    submittedArea,
    submittedFromDate,
    submittedSearch,
    submittedToDate,
  ]);

  useEffect(() => {
    loadReports(1);
  }, [loadReports]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedSearch(search);
    setSubmittedArea(areaOrWard);
    setSubmittedFromDate(fromDate);
    setSubmittedToDate(toDate);
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatus('');
    setCategoryId('');
    setPriority('');
    setAssignedTeamId('');
    setAreaOrWard('');
    setFromDate('');
    setToDate('');
    setSortBy('SubmittedAtUtc');
    setSortDesc(true);
    setSubmittedSearch('');
    setSubmittedArea('');
    setSubmittedFromDate('');
    setSubmittedToDate('');
  };

  const handleExportCsv = async () => {
    try {
      await reportsApi.exportCsv({
        search: search.trim() || undefined,
        status: status || undefined,
        categoryId: categoryId || undefined,
        priority: priority || undefined,
        assignedTeamId: assignedTeamId || undefined,
      });
      showToast('Export Complete', 'Report data exported to CSV.', 'success');
    } catch (err) {
      showToast('Export Failed', err instanceof Error ? err.message : 'Export error', 'error');
    }
  };

  const pageTitle = isWorkerOnly
    ? 'Assigned Tasks'
    : isResidentOnly
    ? 'My Reports'
    : 'All Reports';

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">{pageTitle}</h1>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-charcoal"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
          >
            <i className="bi bi-sliders me-1" />
            {showAdvancedFilters ? 'Hide Filters' : 'More Filters'}
          </button>
          {isStaffOrAdmin && (
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={handleExportCsv}
              title="Export filtered reports to CSV"
            >
              <i className="bi bi-download me-1" /> Export CSV
            </button>
          )}
          {canCreateReport && (
            <button
              type="button"
              className="btn btn-sm btn-orange"
              onClick={() => setCreateOpen(true)}
            >
              <i className="bi bi-plus-lg me-1" /> Log Report
            </button>
          )}
        </div>
      </div>

      {/* Compact Filter Bar */}
      <div className="card mb-3">
        <form onSubmit={handleSearchSubmit} className="card-body py-2">
          <div className="row g-2 align-items-center">
            <div className="col-md-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Reference #, title, street address..."
                />
              </div>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select form-select-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value as ReportStatus | '')}
              >
                <option value="">All Statuses</option>
                {!isWorkerOnly && <option value="Submitted">Submitted</option>}
                {!isWorkerOnly && <option value="UnderReview">Under Review</option>}
                {!isWorkerOnly && <option value="Verified">Verified</option>}
                <option value="Assigned">Assigned</option>
                <option value="InProgress">In Progress</option>
                <option value="AwaitingInformation">Awaiting Info</option>
                <option value="Resolved">Resolved</option>
                {!isWorkerOnly && <option value="Rejected">Rejected</option>}
                {!isWorkerOnly && <option value="Duplicate">Duplicate</option>}
                <option value="Reopened">Reopened</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select form-select-sm"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReportPriority | '')}
              >
                <option value="">All Priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select form-select-sm"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-2 d-flex gap-1">
              <button type="submit" className="btn btn-sm btn-charcoal flex-grow-1">
                Apply
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-charcoal"
                onClick={handleResetFilters}
                title="Clear filters"
                aria-label="Clear filters"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>

          {showAdvancedFilters && (
            <div className="row g-2 mt-2 pt-2 border-top align-items-center">
              {isStaffOrAdmin && (
                <div className="col-sm-6 col-md-3">
                  <select
                    className="form-select form-select-sm"
                    value={assignedTeamId}
                    onChange={(e) => setAssignedTeamId(e.target.value)}
                  >
                    <option value="">All Teams</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="col-sm-6 col-md-3">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={areaOrWard}
                  onChange={(e) => setAreaOrWard(e.target.value)}
                  placeholder="Ward / Area..."
                />
              </div>
              <div className="col-6 col-md-2">
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  title="From date"
                />
              </div>
              <div className="col-6 col-md-2">
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  title="To date"
                />
              </div>
              <div className="col-12 col-md-2">
                <div className="input-group input-group-sm">
                  <select
                    className="form-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="SubmittedAtUtc">Date</option>
                    <option value="Priority">Priority</option>
                    <option value="Status">Status</option>
                    <option value="ReferenceNumber">Ref #</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-outline-charcoal"
                    onClick={() => setSortDesc((prev) => !prev)}
                    title={sortDesc ? 'Descending' : 'Ascending'}
                    aria-label="Toggle sort direction"
                  >
                    <i className={`bi ${sortDesc ? 'bi-sort-down' : 'bi-sort-up'}`} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>

      {loading ? (
        <LoadingState message="Loading community reports..." />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon="bi-clipboard2-x"
          title="No Reports Found"
          description="No community reports match your current filter criteria."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Reference</th>
                  <th>Issue & Location</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned Team</th>
                  <th>Submitted</th>
                  <th className="text-end pe-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{r.referenceNumber}</div>
                      {r.isOverdue && (
                        <span className="fixit-badge fixit-badge-orange mt-1">
                          <i className="bi bi-clock-history" /> Overdue
                        </span>
                      )}
                    </td>
                    <td style={{ maxWidth: '280px' }}>
                      <div className="fw-semibold text-truncate">{r.title}</div>
                      <div className="small text-muted text-truncate">
                        <i className="bi bi-geo-alt me-1" />
                        {r.addressDescription}
                      </div>
                    </td>
                    <td>
                      <span className="small fw-medium">{r.categoryName}</span>
                    </td>
                    <td>
                      <PriorityBadge priority={r.priority} />
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      {r.assignedTeamName ? (
                        <div>
                          <div className="small fw-medium">{r.assignedTeamName}</div>
                          {r.assignedWorkerName && (
                            <div className="small text-muted">{r.assignedWorkerName}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted small">Unassigned</span>
                      )}
                    </td>
                    <td className="small text-muted">
                      {new Date(r.submittedAtUtc).toLocaleDateString()}
                    </td>
                    <td className="text-end pe-3">
                      <Link
                        to={`/reports/${r.id}`}
                        className="btn btn-sm btn-outline-charcoal"
                      >
                        <i className="bi bi-eye me-1" /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body border-top py-2">
            <PaginationBar
              pageNumber={data.pageNumber}
              totalPages={data.totalPages}
              totalCount={data.totalCount}
              onPageChange={(p) => loadReports(p)}
            />
          </div>
        </div>
      )}

      {canCreateReport && (
        <CreateReportModal
          isOpen={createOpen}
          categories={categories}
          canSelectPriority={isStaffOrAdmin}
          onClose={() => setCreateOpen(false)}
          onCreated={() => loadReports(1)}
        />
      )}
    </div>
  );
};
