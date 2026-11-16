import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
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

const MY_NOTIFICATIONS_PAGE_SIZE = 8;
const ADMIN_DELIVERY_PAGE_SIZE = 8;
const AUDIT_LOG_PAGE_SIZE = 8;

function formatAuditAction(action: string): string {
  return action.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function formatAuditResource(entityName: string): string {
  switch (entityName) {
    case 'CommunityReport':
      return 'Report';
    case 'ReportCategory':
      return 'Category';
    case 'MaintenanceTeam':
      return 'Team';
    case 'User':
      return 'User Account';
    default:
      return entityName;
  }
}

export const NotificationsPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Administrator');

  const [tab, setTab] = useState<'my' | 'admin'>('my');
  const [myItems, setMyItems] = useState<NotificationItem[]>([]);
  const [myPage, setMyPage] = useState(1);
  const [adminData, setAdminData] = useState<PagedResult<NotificationItem> | null>(null);
  const [statusFilter, setStatusFilter] = useState<NotificationDeliveryStatus | ''>('');
  const [loading, setLoading] = useState(true);

  const loadMy = useCallback(() => {
    notificationsApi
      .getMy(false)
      .then((list) => {
        setMyItems(list);
        setMyPage(1);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadAdmin = useCallback((page = 1) => {
    notificationsApi
      .getAdminList(statusFilter, page, ADMIN_DELIVERY_PAGE_SIZE)
      .then(setAdminData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    if (tab === 'my' || !isAdmin) loadMy();
    else loadAdmin(1);
  }, [tab, statusFilter, isAdmin, loadMy, loadAdmin]);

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

  const myTotalPages = Math.max(1, Math.ceil(myItems.length / MY_NOTIFICATIONS_PAGE_SIZE));
  const safeMyPage = Math.min(myPage, myTotalPages);
  const pagedMyItems = myItems.slice(
    (safeMyPage - 1) * MY_NOTIFICATIONS_PAGE_SIZE,
    safeMyPage * MY_NOTIFICATIONS_PAGE_SIZE
  );

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">
            {isAdmin ? 'Notifications & Delivery Monitor' : 'My Notifications'}
          </h1>
          <p className="text-muted small mb-0">
            {isAdmin
              ? 'View your personal alerts or monitor system-wide notification delivery statuses.'
              : 'Stay updated on status changes, assignments, and messages for your reports.'}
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
          {isAdmin && (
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
      ) : tab === 'my' || !isAdmin ? (
        myItems.length === 0 ? (
          <EmptyState
            icon="bi-bell-slash"
            title="No Notifications"
            description="You have no notifications in your inbox."
          />
        ) : (
          <div className="card">
            <div className="card-body d-flex flex-column gap-2">
              {pagedMyItems.map((n) => (
                <div
                  key={n.id}
                  className="card"
                  style={{
                    backgroundColor: n.isRead ? '#FFFFFF' : 'rgba(232, 139, 50, 0.06)',
                  }}
                >
                  <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                        {!n.isRead && (
                          <span className="fixit-badge fixit-badge-orange">Unread</span>
                        )}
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
            <div className="card-body border-top py-2">
              <PaginationBar
                pageNumber={safeMyPage}
                totalPages={myTotalPages}
                totalCount={myItems.length}
                onPageChange={(p) => setMyPage(p)}
              />
            </div>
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
                  <th>Title & Message</th>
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
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<AuditLogItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityName, setEntityName] = useState('');
  const [pageNumber, setPageNumber] = useState(1);

  const isAdmin = hasRole('Administrator');

  const loadLogs = useCallback((page = pageNumber) => {
    auditApi
      .getLogs({
        search: search.trim() || undefined,
        entityName: entityName || undefined,
        pageNumber: page,
        pageSize: AUDIT_LOG_PAGE_SIZE,
      })
      .then((res) => {
        setData(res);
        setPageNumber(page);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load audit logs', 'error')
      )
      .finally(() => setLoading(false));
  }, [entityName, pageNumber, search, showToast]);

  useEffect(() => {
    if (isAdmin) {
      loadLogs(1);
    }
  }, [entityName, isAdmin, loadLogs]);

  if (!isAdmin) {
    return <Navigate to="/reports" replace />;
  }

  return (
    <div>
      <div className="mb-3">
        <h1 className="mb-1">Audit Log</h1>
        <p className="text-muted small mb-0">
          Simplified administrator summary of recent system activity and changes.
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
                placeholder="Search by user email, activity, or summary..."
              />
            </div>
            <div className="col-md-4">
              <select
                className="form-select"
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
              >
                <option value="">All Activity Areas</option>
                <option value="CommunityReport">Reports</option>
                <option value="User">Users & Accounts</option>
                <option value="MaintenanceTeam">Maintenance Teams</option>
                <option value="ReportCategory">Categories</option>
              </select>
            </div>
            <div className="col-md-2 d-flex gap-2">
              <button type="submit" className="btn btn-charcoal flex-grow-1">
                Filter
              </button>
              {(search || entityName) && (
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => {
                    setSearch('');
                    setEntityName('');
                    setTimeout(() => loadLogs(1), 0);
                  }}
                  title="Reset filters"
                >
                  <i className="bi bi-x-lg" />
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {loading || !data ? (
        <LoadingState message="Loading audit log..." />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="bi-shield-check"
          title="No Audit Entries"
          description="No audit entries match your filter."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Date & Time</th>
                  <th>User</th>
                  <th>Activity</th>
                  <th className="pe-3">Summary</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log) => (
                  <tr key={log.id}>
                    <td className="ps-3 small text-muted text-nowrap">
                      {new Date(log.timestampUtc).toLocaleString()}
                    </td>
                    <td>
                      <div className="small fw-semibold">{log.userEmail || 'System'}</div>
                      {log.userRole && (
                        <span className="fixit-badge fixit-badge-neutral mt-1">
                          {log.userRole}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="fixit-badge fixit-badge-soft-orange">
                        {formatAuditAction(log.action)}
                      </span>
                      <div className="small text-muted mt-1">
                        {formatAuditResource(log.entityName)}
                      </div>
                    </td>
                    <td className="pe-3 small">{log.changeSummary}</td>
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
