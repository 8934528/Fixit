import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { auditApi, notificationsApi } from '../../services/api';
import type {
  AuditLogItem,
  NotificationDeliveryStatus,
  NotificationItem,
  PagedResult,
} from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export const NotificationsPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isStaffOrAdmin = hasRole('Administrator', 'MunicipalStaff');

  const [tab, setTab] = useState<'my' | 'admin'>('my');
  const [myItems, setMyItems] = useState<NotificationItem[]>([]);
  const [adminData, setAdminData] = useState<PagedResult<NotificationItem> | null>(null);
  const [statusFilter, setStatusFilter] = useState<NotificationDeliveryStatus | ''>('');
  const [loading, setLoading] = useState(true);

  const loadMy = () => {
    setLoading(true);
    notificationsApi
      .getMy(false)
      .then(setMyItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const loadAdmin = (page = 1) => {
    setLoading(true);
    notificationsApi
      .getAdminList(statusFilter, page, 15)
      .then(setAdminData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (tab === 'my') loadMy();
    else loadAdmin(1);
  }, [tab, statusFilter]);

  const handleMarkRead = async (id: string) => {
    await notificationsApi.markRead(id);
    loadMy();
  };

  const handleMarkAllRead = async () => {
    await notificationsApi.markAllRead();
    showToast('Updated', 'All notifications marked as read.', 'success');
    loadMy();
  };

  const handleRetry = async (id: string) => {
    try {
      await notificationsApi.retry(id);
      showToast('Retried', 'Notification delivery retried.', 'success');
      loadAdmin(adminData?.pageNumber || 1);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Retry failed', 'error');
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">Notifications & Delivery Monitor</h1>
          <p className="text-muted small mb-0">
            Track system notifications, delivery statuses, and retry failed dispatches.
          </p>
        </div>
        <div className="d-flex gap-2">
          {tab === 'my' && myItems.some((i) => !i.isRead) && (
            <button
              type="button"
              className="btn btn-outline-charcoal"
              onClick={handleMarkAllRead}
            >
              <i className="bi bi-check2-all me-1" /> Read All
            </button>
          )}
          {isStaffOrAdmin && (
            <div className="btn-group">
              <button
                type="button"
                className={`btn ${tab === 'my' ? 'btn-charcoal' : 'btn-outline-charcoal'}`}
                onClick={() => setTab('my')}
              >
                My Inbox
              </button>
              <button
                type="button"
                className={`btn ${tab === 'admin' ? 'btn-charcoal' : 'btn-outline-charcoal'}`}
                onClick={() => setTab('admin')}
              >
                Delivery Log
              </button>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : tab === 'my' ? (
        myItems.length === 0 ? (
          <EmptyState
            icon="bi-bell-slash"
            title="No Notifications"
            description="You have no notifications in your inbox."
          />
        ) : (
          <div className="d-flex flex-column gap-2">
            {myItems.map((n) => (
              <div
                key={n.id}
                className="card"
                style={{
                  borderLeft: n.isRead ? undefined : '4px solid #E88B32',
                }}
              >
                <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span className="fw-semibold">{n.title}</span>
                      {n.reportReferenceNumber && n.reportId && (
                        <Link
                          to={`/reports/${n.reportId}`}
                          className="fixit-badge fixit-badge-soft-orange text-decoration-none"
                        >
                          {n.reportReferenceNumber}
                        </Link>
                      )}
                      <span className="small text-muted">
                        {new Date(n.createdAtUtc).toLocaleString()}
                      </span>
                    </div>
                    <div className="small">{n.message}</div>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-charcoal"
                      onClick={() => handleMarkRead(n.id)}
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span>System Notification Delivery Queue</span>
            <select
              className="form-select form-select-sm"
              style={{ width: '180px' }}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as NotificationDeliveryStatus | '')
              }
            >
              <option value="">All Delivery States</option>
              <option value="Pending">Pending</option>
              <option value="Delivered">Delivered</option>
              <option value="Failed">Failed</option>
              <option value="Read">Read</option>
            </select>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Recipient</th>
                  <th>Title & Report</th>
                  <th>Delivery Status</th>
                  <th>Retries</th>
                  <th>Created</th>
                  <th className="text-end pe-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {adminData?.items.map((n) => (
                  <tr key={n.id}>
                    <td className="ps-3 small fw-medium">{n.userEmail}</td>
                    <td>
                      <div className="small fw-semibold">{n.title}</div>
                      <div className="small text-muted">{n.message}</div>
                    </td>
                    <td>
                      <span
                        className={`fixit-badge ${
                          n.deliveryStatus === 'Failed'
                            ? 'fixit-badge-orange'
                            : 'fixit-badge-charcoal'
                        }`}
                      >
                        {n.deliveryStatus}
                      </span>
                    </td>
                    <td className="small">{n.retryCount}</td>
                    <td className="small text-muted">
                      {new Date(n.createdAtUtc).toLocaleString()}
                    </td>
                    <td className="text-end pe-3">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-charcoal"
                        onClick={() => handleRetry(n.id)}
                        title="Retry delivery"
                      >
                        <i className="bi bi-arrow-repeat me-1" /> Retry
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {adminData && (
            <div className="card-body border-top py-2">
              <PaginationBar
                pageNumber={adminData.pageNumber}
                totalPages={adminData.totalPages}
                totalCount={adminData.totalCount}
                onPageChange={(p) => loadAdmin(p)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<AuditLogItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityName, setEntityName] = useState('');
  const [pageNumber, setPageNumber] = useState(1);

  const loadLogs = (page = pageNumber) => {
    setLoading(true);
    auditApi
      .getLogs({
        search: search.trim() || undefined,
        entityName: entityName || undefined,
        pageNumber: page,
        pageSize: 15,
      })
      .then((res) => {
        setData(res);
        setPageNumber(page);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load audit logs', 'error')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLogs(1);
  }, [entityName]);

  return (
    <div>
      <div className="mb-3">
        <h1 className="mb-1">Security & Operational Audit Logs</h1>
        <p className="text-muted small mb-0">
          Immutable trail of authentication events, report status changes, assignments, and role administration.
        </p>
      </div>

      <div className="card mb-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadLogs(1);
          }}
          className="card-body py-2"
        >
          <div className="row g-2 align-items-center">
            <div className="col-md-6">
              <input
                type="text"
                className="form-control"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by actor email, action, or change summary..."
              />
            </div>
            <div className="col-md-4">
              <select
                className="form-select"
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
              >
                <option value="">All Resource Types</option>
                <option value="CommunityReport">CommunityReport</option>
                <option value="User">User</option>
                <option value="MaintenanceTeam">MaintenanceTeam</option>
                <option value="ReportCategory">ReportCategory</option>
              </select>
            </div>
            <div className="col-md-2">
              <button type="submit" className="btn btn-charcoal w-100">
                Search
              </button>
            </div>
          </div>
        </form>
      </div>

      {loading || !data ? (
        <LoadingState message="Loading security audit logs..." />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Timestamp (UTC)</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Change Summary</th>
                  <th className="pe-3">IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log) => (
                  <tr key={log.id}>
                    <td className="ps-3 small text-muted">
                      {new Date(log.timestampUtc).toLocaleString()}
                    </td>
                    <td>
                      <div className="small fw-semibold">{log.userEmail || 'System'}</div>
                      {log.userRole && (
                        <div className="small text-muted">{log.userRole}</div>
                      )}
                    </td>
                    <td>
                      <span className="fixit-badge fixit-badge-soft-orange">
                        {log.action}
                      </span>
                    </td>
                    <td className="small">{log.entityName}</td>
                    <td className="small">{log.changeSummary}</td>
                    <td className="pe-3 small font-monospace text-muted">
                      {log.ipAddress || '—'}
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
              onPageChange={(p) => loadLogs(p)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

