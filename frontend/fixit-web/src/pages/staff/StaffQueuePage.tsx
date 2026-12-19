import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { categoriesApi, reportsApi, teamsApi } from '../../services/api';
import type {
  Category,
  MaintenanceTeam,
  ReportDetail,
  ReportPriority,
  ReportSummary,
} from '../../types/models';
import {
  ActionButton,
  EmptyState,
  LoadingState,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/CommonUi';
import {
  AssignReportModal,
  UpdateStatusModal,
} from '../../components/modals/ReportActionModals';
import { useToast } from '../../contexts/ToastContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import '../../styles/pages/staff-queue.css';

type QueueTab = 'new' | 'review' | 'unassigned' | 'priority' | 'overdue';

const QUEUE_TABS: { key: QueueTab; label: string; icon: string }[] = [
  { key: 'new', label: 'New', icon: 'bi-inbox' },
  { key: 'review', label: 'Awaiting Review', icon: 'bi-eye' },
  { key: 'unassigned', label: 'Unassigned', icon: 'bi-person-exclamation' },
  { key: 'priority', label: 'High Priority', icon: 'bi-exclamation-diamond' },
  { key: 'overdue', label: 'Overdue', icon: 'bi-clock-history' },
];

export const StaffQueuePage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as QueueTab) || 'new';

  const [activeTab, setActiveTab] = useState<QueueTab>(
    QUEUE_TABS.some((t) => t.key === initialTab) ? initialTab : 'new'
  );
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Compact filters
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<ReportPriority | ''>('');
  const [areaOrWard, setAreaOrWard] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const debouncedArea = useDebouncedValue(areaOrWard, 300);

  // Quick triage modals
  const [assignTarget, setAssignTarget] = useState<ReportDetail | null>(null);
  const [statusTarget, setStatusTarget] = useState<ReportDetail | null>(null);

  useEffect(() => {
    categoriesApi.getAll(false).then(setCategories).catch(() => {});
    teamsApi.getAll(false).then(setTeams).catch(() => {});
  }, []);

  const loadQueue = useCallback(() => {
    const statusParam =
      activeTab === 'new'
        ? 'Submitted'
        : activeTab === 'review'
        ? 'UnderReview'
        : activeTab === 'unassigned'
        ? 'Verified'
        : undefined;

    reportsApi
      .getReports({
        search: debouncedSearch.trim() || undefined,
        status: statusParam,
        categoryId: categoryId || undefined,
        priority: priority || undefined,
        areaOrWard: debouncedArea.trim() || undefined,
        sortBy: activeTab === 'priority' ? 'Priority' : 'SubmittedAtUtc',
        sortDescending: true,
        pageNumber: 1,
        pageSize: 50,
      })
      .then((res) => {
        let items = res.items;
        if (activeTab === 'unassigned') {
          items = items.filter((r) => !r.assignedTeamId);
        } else if (activeTab === 'priority') {
          items = items.filter(
            (r) =>
              (r.priority === 'High' || r.priority === 'Critical') &&
              r.status !== 'Resolved' &&
              r.status !== 'Rejected' &&
              r.status !== 'Withdrawn'
          );
        } else if (activeTab === 'overdue') {
          items = items.filter((r) => r.isOverdue);
        }
        setReports(items);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load queue', 'error')
      )
      .finally(() => setLoading(false));
  }, [activeTab, categoryId, debouncedArea, debouncedSearch, priority, showToast]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleTabChange = (tab: QueueTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleQuickVerify = async (report: ReportSummary) => {
    setBusyId(report.id);
    try {
      await reportsApi.updateStatus(report.id, {
        status: 'Verified',
        notes: 'Report verified by municipal staff.',
        isPublic: true,
      });
      showToast('Verified', `${report.referenceNumber} verified.`, 'success');
      loadQueue();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Verification failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openAssignModal = async (reportId: string) => {
    setBusyId(reportId);
    try {
      const detail = await reportsApi.getById(reportId);
      setAssignTarget(detail);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not load report', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openStatusModal = async (reportId: string) => {
    setBusyId(reportId);
    try {
      const detail = await reportsApi.getById(reportId);
      setStatusTarget(detail);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not load report', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">Report Queue</h1>
        <div className="d-flex gap-2">
          <ActionButton
            variant="outline"
            size="sm"
            icon="bi-sliders"
            onClick={() => setShowFilters((p) => !p)}
          >
            {showFilters ? 'Hide Filters' : 'Filters'}
          </ActionButton>
          <ActionButton variant="outline" size="sm" icon="bi-arrow-clockwise" onClick={loadQueue}>
            Refresh
          </ActionButton>
        </div>
      </div>

      {/* Queue Tabs + Quick Search */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="queue-tab-bar">
              {QUEUE_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`queue-tab-btn ${activeTab === t.key ? 'active' : ''}`}
                  onClick={() => handleTabChange(t.key)}
                >
                  <i className={`bi ${t.icon}`} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="input-group input-group-sm" style={{ maxWidth: '280px' }}>
              <span className="input-group-text bg-light">
                <i className="bi bi-search" />
              </span>
              <input
                type="text"
                className="form-control"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref # or address..."
              />
            </div>
          </div>

          {showFilters && (
            <div className="row g-2 mt-2 pt-2 border-top">
              <div className="col-sm-4">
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
              <div className="col-sm-4">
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
              <div className="col-sm-4">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={areaOrWard}
                  onChange={(e) => setAreaOrWard(e.target.value)}
                  placeholder="Ward / Area..."
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading report queue..." />
      ) : reports.length === 0 ? (
        <EmptyState
          icon="bi-check2-all"
          title="Queue clear"
          description="No reports in this queue view."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Reference</th>
                  <th>Issue &amp; Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Team</th>
                  <th className="text-end pe-3">Triage Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => {
                  const canVerify = r.status === 'Submitted' || r.status === 'UnderReview';
                  const isBusy = busyId === r.id;
                  return (
                    <tr key={r.id} className={r.isOverdue ? 'queue-row-overdue' : ''}>
                      <td className="ps-3">
                        <div className="fw-semibold">{r.referenceNumber}</div>
                        <div className="small text-muted">
                          {new Date(r.submittedAtUtc).toLocaleDateString()}
                        </div>
                        {r.isOverdue && <OverdueBadge />}
                      </td>
                      <td style={{ maxWidth: '280px' }}>
                        <div className="fw-semibold text-truncate">{r.title}</div>
                        <div className="small text-muted text-truncate">
                          {r.categoryName} · {r.addressDescription}
                        </div>
                      </td>
                      <td>
                        <PriorityBadge priority={r.priority} />
                      </td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="small">
                        {r.assignedTeamName || <span className="text-muted">Unassigned</span>}
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                          {canVerify && (
                            <ActionButton
                              variant="soft-orange"
                              size="sm"
                              icon="bi-patch-check"
                              disabled={isBusy}
                              onClick={() => handleQuickVerify(r)}
                            >
                              Verify
                            </ActionButton>
                          )}
                          <ActionButton
                            variant="outline"
                            size="sm"
                            icon="bi-person-check"
                            disabled={isBusy}
                            onClick={() => openAssignModal(r.id)}
                          >
                            {r.assignedTeamId ? 'Reassign' : 'Assign'}
                          </ActionButton>
                          <ActionButton
                            variant="outline"
                            size="sm"
                            icon="bi-arrow-repeat"
                            disabled={isBusy}
                            onClick={() => openStatusModal(r.id)}
                            title="Update status or priority"
                          >
                            Status
                          </ActionButton>
                          <Link
                            to={`/reports/${r.id}`}
                            className="btn btn-sm btn-charcoal"
                          >
                            Open
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {assignTarget && (
        <AssignReportModal
          isOpen
          report={assignTarget}
          teams={teams}
          onClose={() => setAssignTarget(null)}
          onUpdated={() => loadQueue()}
        />
      )}

      {statusTarget && (
        <UpdateStatusModal
          isOpen
          report={statusTarget}
          isWorkerOnly={false}
          onClose={() => setStatusTarget(null)}
          onUpdated={() => loadQueue()}
        />
      )}
    </div>
  );
};
