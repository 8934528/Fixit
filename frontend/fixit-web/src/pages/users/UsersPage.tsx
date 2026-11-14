import React, { useEffect, useState } from 'react';
import { usersApi } from '../../services/api';
import type { AccountStatus, PagedResult, RoleName, UserProfile } from '../../types/models';
import { LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';

export const UsersPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<UserProfile> | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [pageNumber, setPageNumber] = useState(1);

  // Create Staff Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('Staff@Fixit2026!');
  const [newPhone, setNewPhone] = useState('');
  const [newDept, setNewDept] = useState('');
  const [newRole, setNewRole] = useState<RoleName>('MunicipalStaff');

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editArea, setEditArea] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState<AccountStatus>('Active');
  const [editRole, setEditRole] = useState<RoleName>('Resident');

  const loadUsers = (page = pageNumber) => {
    setLoading(true);
    usersApi
      .getUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter,
        pageNumber: page,
        pageSize: 12,
      })
      .then((res) => {
        setData(res);
        setPageNumber(page);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load users', 'error')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers(1);
  }, [roleFilter, statusFilter]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await usersApi.createStaff({
        fullName: newFullName,
        email: newEmail,
        password: newPassword,
        phoneNumber: newPhone || undefined,
        department: newDept || undefined,
        role: newRole,
      });
      showToast('Account Created', `Created ${newRole} account for ${newEmail}.`, 'success');
      setCreateOpen(false);
      setNewFullName('');
      setNewEmail('');
      loadUsers(1);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Creation failed', 'error');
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
    try {
      await usersApi.adminUpdateUser(editingUser.id, {
        fullName: editFullName,
        phoneNumber: editPhone || undefined,
        residentialArea: editArea || undefined,
        department: editDept || undefined,
        status: editStatus,
        role: editRole,
      });
      showToast('Updated', `Account ${editingUser.email} updated.`, 'success');
      setEditingUser(null);
      loadUsers(pageNumber);
    } catch (err) {
      showToast('Update Failed', err instanceof Error ? err.message : 'Error updating user', 'error');
    }
  };

  const handleToggleStatus = async (u: UserProfile) => {
    const nextStatus: AccountStatus = u.status === 'Active' ? 'Deactivated' : 'Active';
    try {
      await usersApi.setStatus(u.id, nextStatus);
      showToast('Status Changed', `${u.email} is now ${nextStatus}.`, 'success');
      loadUsers(pageNumber);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">User & Role Administration</h1>
          <p className="text-muted small mb-0">
            Manage resident, maintenance worker, municipal staff, and administrator accounts.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-orange"
          onClick={() => setCreateOpen(true)}
        >
          <i className="bi bi-person-plus me-1" /> Create
        </button>
      </div>

      <div className="card mb-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers(1);
          }}
          className="card-body py-2"
        >
          <div className="row g-2 align-items-center">
            <div className="col-md-5">
              <input
                type="text"
                className="form-control"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, department, or area..."
              />
            </div>
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="">All Roles</option>
                <option value="Administrator">Administrator</option>
                <option value="MunicipalStaff">Municipal Staff</option>
                <option value="MaintenanceWorker">Maintenance Worker</option>
                <option value="Resident">Resident</option>
              </select>
            </div>
            <div className="col-sm-6 col-md-2">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AccountStatus | '')}
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Deactivated">Deactivated</option>
                <option value="Locked">Locked</option>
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
        <LoadingState message="Loading user accounts..." />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Full Name & Email</th>
                  <th>Role</th>
                  <th>Department / Area</th>
                  <th>Account Status</th>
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
                          {r}
                        </span>
                      ))}
                    </td>
                    <td className="small">
                      {u.department || u.residentialArea || '—'}
                    </td>
                    <td>
                      <span
                        className={`fixit-badge ${
                          u.status === 'Active'
                            ? 'fixit-badge-charcoal'
                            : 'fixit-badge-muted'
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
                          title="Edit user"
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => handleToggleStatus(u)}
                          title={u.status === 'Active' ? 'Deactivate account' : 'Activate account'}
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

      {/* Create Staff Modal */}
      {createOpen && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Provision Staff or System Account</span>
              <button
                type="button"
                className="btn-close"
                onClick={() => setCreateOpen(false)}
              />
            </div>
            <form onSubmit={handleCreateStaff} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Email</label>
                  <input
                    type="email"
                    className="form-control"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Role</label>
                  <select
                    className="form-select"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as RoleName)}
                  >
                    <option value="MunicipalStaff">Municipal Staff</option>
                    <option value="MaintenanceWorker">Maintenance Worker</option>
                    <option value="Administrator">Administrator</option>
                    <option value="Resident">Resident</option>
                  </select>
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Department</label>
                  <input
                    type="text"
                    className="form-control"
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Phone Number</label>
                  <input
                    type="text"
                    className="form-control"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Initial Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange">
                  Create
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
                onClick={() => setEditingUser(null)}
              />
            </div>
            <form onSubmit={handleUpdateUser} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Full Name</label>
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
                    <option value="Resident">Resident</option>
                    <option value="MaintenanceWorker">Maintenance Worker</option>
                    <option value="MunicipalStaff">Municipal Staff</option>
                    <option value="Administrator">Administrator</option>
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
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Phone</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

