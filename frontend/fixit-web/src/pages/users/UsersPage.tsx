import React, { useCallback, useEffect, useState } from 'react';
import { usersApi } from '../../services/api';
import type { AccountStatus, PagedResult, RoleName, UserProfile } from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';

type DirectoryView = 'StaffAndWorkers' | 'MunicipalStaff' | 'MaintenanceWorker' | 'Resident' | 'Administrator' | '';

export const UsersPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<UserProfile> | null>(null);
  const [loading, setLoading] = useState(true);

  const [roleCounts, setRoleCounts] = useState({
    staff: 0,
    workers: 0,
    residents: 0,
    admins: 0,
  });

  const [search, setSearch] = useState('');
  const [activeView, setActiveView] = useState<DirectoryView>('StaffAndWorkers');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [pageNumber, setPageNumber] = useState(1);

  // Create Staff / Worker Account Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newDept, setNewDept] = useState('');
  const [newRole, setNewRole] = useState<'MunicipalStaff' | 'MaintenanceWorker' | 'Administrator'>('MunicipalStaff');
  const [creating, setCreating] = useState(false);

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editArea, setEditArea] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState<AccountStatus>('Active');
  const [editRole, setEditRole] = useState<RoleName>('MunicipalStaff');
  const [updating, setUpdating] = useState(false);

  const loadRoleCounts = useCallback(() => {
    Promise.all([
      usersApi.getUsers({ role: 'MunicipalStaff', pageNumber: 1, pageSize: 1 }),
      usersApi.getUsers({ role: 'MaintenanceWorker', pageNumber: 1, pageSize: 1 }),
      usersApi.getUsers({ role: 'Resident', pageNumber: 1, pageSize: 1 }),
      usersApi.getUsers({ role: 'Administrator', pageNumber: 1, pageSize: 1 }),
    ])
      .then(([staffRes, workerRes, residentRes, adminRes]) => {
        setRoleCounts({
          staff: staffRes.totalCount,
          workers: workerRes.totalCount,
          residents: residentRes.totalCount,
          admins: adminRes.totalCount,
        });
      })
      .catch(() => {});
  }, []);

  const loadUsers = useCallback((page = 1) => {
    usersApi
      .getUsers({
        search: search.trim() || undefined,
        role: activeView || undefined,
        status: statusFilter,
        pageNumber: page,
        pageSize: 8,
      })
      .then((res) => {
        setData(res);
        setPageNumber(page);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load user accounts', 'error')
      )
      .finally(() => setLoading(false));
  }, [activeView, search, showToast, statusFilter]);

  useEffect(() => {
    loadUsers(1);
    loadRoleCounts();
  }, [activeView, statusFilter, loadRoleCounts, loadUsers]);

  const openCreateModalWithRole = (role: 'MunicipalStaff' | 'MaintenanceWorker') => {
    setNewFullName('');
    setNewEmail('');
    setNewPassword('');
    setNewPhone('');
    setNewDept(role === 'MunicipalStaff' ? 'Municipal Operations & Dispatch' : 'Field Maintenance Unit');
    setNewRole(role);
    setCreateOpen(true);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await usersApi.createStaff({
        fullName: newFullName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        phoneNumber: newPhone.trim() || undefined,
        department: newDept.trim() || undefined,
        role: newRole,
      });
      const roleLabel =
        newRole === 'MunicipalStaff'
          ? 'Municipal Staff'
          : newRole === 'MaintenanceWorker'
          ? 'Maintenance Worker'
          : 'Administrator';
      showToast('Account Created', `Provisioned ${roleLabel} account for ${newEmail.trim()}.`, 'success');
      setCreateOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewDept('');
      loadUsers(1);
      loadRoleCounts();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Account creation failed', 'error');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (u: UserProfile) => {
    setEditingUser(u);
    setEditFullName(u.fullName);
    setEditPhone(u.phoneNumber || '');
    setEditArea(u.residentialArea || '');
    setEditDept(u.department || '');
    setEditStatus(u.status);
    setEditRole((u.roles[0] as RoleName) || 'Resident');
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUpdating(true);
    try {
      await usersApi.adminUpdateUser(editingUser.id, {
        fullName: editFullName.trim(),
        phoneNumber: editPhone.trim() || undefined,
        residentialArea: editArea.trim() || undefined,
        department: editDept.trim() || undefined,
        status: editStatus,
        role: editRole,
      });
      showToast('Account Updated', `Updated ${editingUser.email}.`, 'success');
      setEditingUser(null);
      loadUsers(pageNumber);
      loadRoleCounts();
    } catch (err) {
      showToast('Update Failed', err instanceof Error ? err.message : 'Error updating user', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleStatus = async (u: UserProfile) => {
    const nextStatus: AccountStatus = u.status === 'Active' ? 'Deactivated' : 'Active';
    try {
      await usersApi.setStatus(u.id, nextStatus);
      showToast('Status Changed', `${u.email} is now ${nextStatus}.`, 'success');
      loadUsers(pageNumber);
      loadRoleCounts();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const formatRoleBadge = (role: string) => {
    switch (role) {
      case 'MunicipalStaff':
        return 'Municipal Staff';
      case 'MaintenanceWorker':
        return 'Maintenance Worker';
      default:
        return role;
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">Staff &amp; Worker Account Administration</h1>
          <p className="text-muted small mb-0">
            Create and manage Municipal Staff and Maintenance Worker accounts, and oversee registered system users.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-charcoal"
            onClick={() => openCreateModalWithRole('MaintenanceWorker')}
          >
            <i className="bi bi-tools me-1" /> New Maintenance Worker
          </button>
          <button
            type="button"
            className="btn btn-orange"
            onClick={() => openCreateModalWithRole('MunicipalStaff')}
          >
            <i className="bi bi-person-plus-fill me-1" /> New Municipal Staff
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <div className="card h-100">
            <div className="card-body d-flex align-items-center justify-content-between py-3">
              <div>
                <div className="text-muted small">Municipal Staff</div>
                <div className="fs-4 fw-bold">{roleCounts.staff}</div>
              </div>
              <div
                className="d-inline-flex align-items-center justify-content-center rounded"
                style={{ width: 40, height: 40, backgroundColor: '#E88B32', color: '#252B2B' }}
              >
                <i className="bi bi-person-workspace fs-5" />
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card h-100">
            <div className="card-body d-flex align-items-center justify-content-between py-3">
              <div>
                <div className="text-muted small">Maintenance Workers</div>
                <div className="fs-4 fw-bold">{roleCounts.workers}</div>
              </div>
              <div
                className="d-inline-flex align-items-center justify-content-center rounded"
                style={{ width: 40, height: 40, backgroundColor: '#252B2B', color: '#F7F7F4' }}
              >
                <i className="bi bi-person-badge fs-5" />
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card h-100">
            <div className="card-body d-flex align-items-center justify-content-between py-3">
              <div>
                <div className="text-muted small">Self-Registered Residents</div>
                <div className="fs-4 fw-bold">{roleCounts.residents}</div>
              </div>
              <div
                className="d-inline-flex align-items-center justify-content-center rounded"
                style={{ width: 40, height: 40, backgroundColor: '#252B2B', color: '#F7F7F4' }}
              >
                <i className="bi bi-house-heart fs-5" />
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card h-100">
            <div className="card-body d-flex align-items-center justify-content-between py-3">
              <div>
                <div className="text-muted small">Administrators</div>
                <div className="fs-4 fw-bold">{roleCounts.admins}</div>
              </div>
              <div
                className="d-inline-flex align-items-center justify-content-between justify-content-center rounded"
                style={{ width: 40, height: 40, backgroundColor: '#E88B32', color: '#252B2B' }}
              >
                <i className="bi bi-shield-lock fs-5" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section Tabs & Filter Bar */}
      <div className="card mb-3">
        <div className="card-header bg-white border-bottom py-2">
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className={`btn btn-sm ${
                activeView === 'StaffAndWorkers' ? 'btn-orange' : 'btn-outline-charcoal'
              }`}
              onClick={() => setActiveView('StaffAndWorkers')}
            >
              <i className="bi bi-people-fill me-1" />
              Staff &amp; Workers ({roleCounts.staff + roleCounts.workers})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                activeView === 'MunicipalStaff' ? 'btn-orange' : 'btn-outline-charcoal'
              }`}
              onClick={() => setActiveView('MunicipalStaff')}
            >
              Municipal Staff ({roleCounts.staff})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                activeView === 'MaintenanceWorker' ? 'btn-orange' : 'btn-outline-charcoal'
              }`}
              onClick={() => setActiveView('MaintenanceWorker')}
            >
              Maintenance Workers ({roleCounts.workers})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                activeView === 'Resident' ? 'btn-orange' : 'btn-outline-charcoal'
              }`}
              onClick={() => setActiveView('Resident')}
            >
              Residents ({roleCounts.residents})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                activeView === 'Administrator' ? 'btn-orange' : 'btn-outline-charcoal'
              }`}
              onClick={() => setActiveView('Administrator')}
            >
              Administrators ({roleCounts.admins})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeView === '' ? 'btn-orange' : 'btn-outline-charcoal'}`}
              onClick={() => setActiveView('')}
            >
              All Accounts
            </button>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers(1);
          }}
          className="card-body py-2"
        >
          <div className="row g-2 align-items-center">
            <div className="col-md-7">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by full name, email address, department, or residential ward..."
                />
              </div>
            </div>
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AccountStatus | '')}
              >
                <option value="">All Account Statuses</option>
                <option value="Active">Active</option>
                <option value="Deactivated">Deactivated</option>
                <option value="Locked">Locked</option>
              </select>
            </div>
            <div className="col-sm-6 col-md-2">
              <button type="submit" className="btn btn-charcoal w-100">
                Search
              </button>
            </div>
          </div>
        </form>
      </div>

      {loading || !data ? (
        <LoadingState message="Loading accounts..." />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="bi-people"
          title="No Accounts Found"
          description={
            activeView === 'StaffAndWorkers' ||
            activeView === 'MunicipalStaff' ||
            activeView === 'MaintenanceWorker'
              ? 'No Staff or Maintenance Worker accounts match the selected filter. Use the buttons above to create Municipal Staff or Maintenance Worker accounts.'
              : 'No user accounts match the current search or filter criteria.'
          }
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Full Name &amp; Email</th>
                  <th>Role</th>
                  <th>Department / Ward</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th className="text-end pe-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{u.fullName}</div>
                      <div className="small text-muted">{u.email}</div>
                    </td>
                    <td>
                      {u.roles.map((r) => (
                        <span key={r} className="fixit-badge fixit-badge-soft-orange me-1">
                          {formatRoleBadge(r)}
                        </span>
                      ))}
                    </td>
                    <td className="small">{u.department || u.residentialArea || '—'}</td>
                    <td className="small text-muted">{u.phoneNumber || '—'}</td>
                    <td>
                      <span
                        className={`fixit-badge ${
                          u.status === 'Active' ? 'fixit-badge-charcoal' : 'fixit-badge-muted'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="small text-muted">
                      {u.lastLoginAtUtc
                        ? new Date(u.lastLoginAtUtc).toLocaleDateString()
                        : 'Never'}
                    </td>
                    <td className="text-end pe-3">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => openEditModal(u)}
                          title="Edit account"
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => handleToggleStatus(u)}
                          title={
                            u.status === 'Active' ? 'Deactivate account' : 'Activate account'
                          }
                        >
                          <i
                            className={`bi ${
                              u.status === 'Active' ? 'bi-person-slash' : 'bi-person-check'
                            }`}
                          />
                        </button>
                      </div>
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
              onPageChange={(p) => loadUsers(p)}
            />
          </div>
        </div>
      )}

      {/* Create Staff or Worker Account Modal */}
      {createOpen && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>
                <i className="bi bi-person-plus-fill me-2" style={{ color: '#E88B32' }} />
                Create Staff or Maintenance Worker Account
              </span>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setCreateOpen(false)}
              />
            </div>
            <form onSubmit={handleCreateAccount} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Account Type / Role *</label>
                <select
                  className="form-select"
                  value={newRole}
                  onChange={(e) =>
                    setNewRole(
                      e.target.value as 'MunicipalStaff' | 'MaintenanceWorker' | 'Administrator'
                    )
                  }
                >
                  <option value="MunicipalStaff">
                    Municipal Staff (Report Verification &amp; Team Dispatch)
                  </option>
                  <option value="MaintenanceWorker">
                    Maintenance Worker (Field Repairs &amp; Status Updates)
                  </option>
                  <option value="Administrator">Administrator (Full System Management)</option>
                </select>
              </div>

              <div className="mb-3">
                <label className="form-label fw-medium">Full Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  maxLength={120}
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g., Lerato Mokoena"
                />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Official Email Address *</label>
                  <input
                    type="email"
                    className="form-control"
                    required
                    maxLength={180}
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="name@fixit.gov.za"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Phone Number</label>
                  <input
                    type="tel"
                    className="form-control"
                    maxLength={30}
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+27 11 555 0100"
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label fw-medium">Municipal Department / Unit *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  maxLength={120}
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  placeholder="e.g., Civil Engineering Dispatch or Roads & Stormwater Unit"
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-medium">Initial Password *</label>
                <div className="input-group">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    className="form-control"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 8 chars, uppercase, lowercase, digit"
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary bg-light"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    title={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={`bi ${showNewPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                </div>
                <div className="form-text small">
                  Must contain at least 8 characters, one uppercase letter, one lowercase letter, and one digit.
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Update Account — {editingUser.email}</span>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setEditingUser(null)}
              />
            </div>
            <form onSubmit={handleUpdateUser} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Full Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Role</label>
                  <select
                    className="form-select"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as RoleName)}
                  >
                    <option value="MunicipalStaff">Municipal Staff</option>
                    <option value="MaintenanceWorker">Maintenance Worker</option>
                    <option value="Administrator">Administrator</option>
                    <option value="Resident">Resident</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Account Status</label>
                  <select
                    className="form-select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                  >
                    <option value="Active">Active</option>
                    <option value="Deactivated">Deactivated</option>
                    <option value="Locked">Locked</option>
                  </select>
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Department</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value)}
                    placeholder="Department or operational unit"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Residential Area / Ward</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editArea}
                    onChange={(e) => setEditArea(e.target.value)}
                    placeholder="Ward or suburb"
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Phone Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange" disabled={updating}>
                  {updating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
