import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { municipalitiesApi, usersApi } from '../../services/api';
import {
  PROVINCE_LABELS,
  type AccountStatus,
  type Municipality,
  type PagedResult,
  type RoleName,
  type UserProfile,
} from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';

interface UsersPageProps {
  mode?: 'MunicipalStaff' | 'Resident' | 'MaintenanceWorker' | 'All';
}

export const UsersPage: React.FC<UsersPageProps> = ({ mode = 'MunicipalStaff' }) => {
  const { showToast } = useToast();
  const [data, setData] = useState<PagedResult<UserProfile> | null>(null);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [municipalityFilter, setMunicipalityFilter] = useState('');
  const [pageNumber, setPageNumber] = useState(1);

  const isReadOnlyWorkers = mode === 'MaintenanceWorker';
  const canCreateMunicipalStaff = mode === 'MunicipalStaff' || mode === 'All';

  // Create Municipal Staff Modal (Administrator ONLY creates Municipal Staff, NEVER Maintenance Workers)
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newDept, setNewDept] = useState('Municipal Operations');
  const [newDistrictId, setNewDistrictId] = useState('');
  const [newMunicipalityId, setNewMunicipalityId] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit User Modal (for Municipal Staff & Residents only)
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editArea, setEditArea] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState<AccountStatus>('Active');
  const [editRole, setEditRole] = useState<RoleName>('MunicipalStaff');
  const [editDistrictId, setEditDistrictId] = useState('');
  const [editMunicipalityId, setEditMunicipalityId] = useState('');
  const [updating, setUpdating] = useState(false);

  const sortedMunicipalities = useMemo(
    () => [...municipalities].sort((a, b) => a.name.localeCompare(b.name)),
    [municipalities]
  );

  const districtMunicipalities = useMemo(
    () =>
      municipalities
        .filter((m) => m.type === 'District')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [municipalities]
  );

  const newLocalMunicipalities = useMemo(
    () =>
      newDistrictId
        ? municipalities
            .filter((m) => m.type === 'Local' && m.districtMunicipalityId === newDistrictId)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [municipalities, newDistrictId]
  );

  const editLocalMunicipalities = useMemo(
    () =>
      editDistrictId
        ? municipalities
            .filter((m) => m.type === 'Local' && m.districtMunicipalityId === editDistrictId)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [municipalities, editDistrictId]
  );

  useEffect(() => {
    municipalitiesApi
      .getAll()
      .then(setMunicipalities)
      .catch(() => {});
  }, []);

  const loadUsers = useCallback(
    (page = 1) => {
      usersApi
        .getUsers({
          search: search.trim() || undefined,
          role: mode === 'All' ? undefined : mode,
          status: statusFilter,
          municipalityId: municipalityFilter || undefined,
          pageNumber: page,
          pageSize: 10,
        })
        .then((res) => {
          setData(res);
          setPageNumber(page);
        })
        .catch((err) =>
          showToast('Error', err instanceof Error ? err.message : 'Failed to load accounts', 'error')
        )
        .finally(() => setLoading(false));
    },
    [mode, municipalityFilter, search, showToast, statusFilter]
  );

  useEffect(() => {
    loadUsers(1);
  }, [loadUsers]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDistrictId) {
      showToast('District Required', 'Please select a District Municipality first.', 'error');
      return;
    }
    if (!newMunicipalityId) {
      showToast('Local Municipality Required', 'Please select a Local Municipality for this Municipal Staff account.', 'error');
      return;
    }
    setCreating(true);
    try {
      await usersApi.createStaff({
        fullName: newFullName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        phoneNumber: newPhone.trim() || undefined,
        department: newDept.trim() || undefined,
        role: 'MunicipalStaff',
        municipalityId: newMunicipalityId,
      });
      showToast('Municipal Staff Created', `Created account for ${newEmail.trim()}.`, 'success');
      setCreateOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewDistrictId('');
      setNewMunicipalityId('');
      loadUsers(1);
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
    setEditRole((u.roles[0] as RoleName) || 'MunicipalStaff');

    const currentMun = municipalities.find((m) => m.id === u.municipalityId);
    if (currentMun?.type === 'Local') {
      setEditDistrictId(currentMun.districtMunicipalityId || '');
      setEditMunicipalityId(currentMun.id);
    } else if (currentMun?.type === 'District') {
      setEditDistrictId(currentMun.id);
      setEditMunicipalityId('');
    } else {
      setEditDistrictId('');
      setEditMunicipalityId(u.municipalityId || '');
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (editRole === 'MunicipalStaff' && !editMunicipalityId) {
      showToast(
        'Local Municipality Required',
        'Please select both a District Municipality and a Local Municipality.',
        'error'
      );
      return;
    }
    setUpdating(true);
    try {
      await usersApi.adminUpdateUser(editingUser.id, {
        fullName: editFullName.trim(),
        phoneNumber: editPhone.trim() || undefined,
        residentialArea: editArea.trim() || undefined,
        department: editDept.trim() || undefined,
        status: editStatus,
        role: editRole,
        municipalityId: editMunicipalityId || undefined,
      });
      showToast('Account Updated', `Updated ${editingUser.email}.`, 'success');
      setEditingUser(null);
      loadUsers(pageNumber);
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
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const pageTitle =
    mode === 'MunicipalStaff'
      ? 'Municipal Staff Management'
      : mode === 'Resident'
      ? 'Registered Residents'
      : mode === 'MaintenanceWorker'
      ? 'Maintenance Workers (Read-Only Oversight)'
      : 'System Accounts';

  const pageSubtitle =
    mode === 'MunicipalStaff'
      ? 'Create, update, and deactivate Municipal Staff accounts assigned to South African municipalities.'
      : mode === 'Resident'
      ? 'View registered residents, their assigned municipalities, and verification status.'
      : mode === 'MaintenanceWorker'
      ? 'System-wide read-only visibility of Maintenance Workers across all municipalities. Worker management belongs to Municipal Staff.'
      : 'System-wide user directory.';

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">{pageTitle}</h1>
          <p className="text-muted small mb-0">{pageSubtitle}</p>
        </div>
        {canCreateMunicipalStaff && (
          <button
            type="button"
            className="btn btn-orange"
            onClick={() => setCreateOpen(true)}
          >
            <i className="bi bi-person-plus-fill me-1" /> New Municipal Staff
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers(1);
          }}
          className="card-body py-2"
        >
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
                  placeholder="Search by name, email, or department..."
                />
              </div>
            </div>
            <div className="col-sm-6 col-md-4">
              <select
                className="form-select form-select-sm"
                value={municipalityFilter}
                onChange={(e) => setMunicipalityFilter(e.target.value)}
              >
                <option value="">All Municipalities</option>
                {sortedMunicipalities.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.officialCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-sm-6 col-md-2">
              <select
                className="form-select form-select-sm"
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
              <button type="submit" className="btn btn-sm btn-charcoal w-100">
                Filter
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
          description="No accounts match the selected filters."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Full Name &amp; Email</th>
                  <th>Municipality</th>
                  <th>Department / Locality</th>
                  <th>Phone</th>
                  <th>Status</th>
                  {!isReadOnlyWorkers && <th className="text-end pe-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => {
                  const rowIsWorker = u.roles.includes('MaintenanceWorker');
                  return (
                    <tr key={u.id}>
                      <td className="ps-3">
                        <div className="fw-semibold">{u.fullName}</div>
                        <div className="small text-muted">{u.email}</div>
                      </td>
                      <td className="small">
                        {u.municipalityName ? (
                          <div>
                            <div className="fw-medium">{u.municipalityName}</div>
                            <div className="text-muted">
                              {u.municipalityCode}
                              {u.province ? ` · ${PROVINCE_LABELS[u.province]}` : ''}
                            </div>
                          </div>
                        ) : u.municipalityVerificationStatus === 'PendingVerification' ? (
                          <span className="fixit-badge fixit-badge-soft-orange">
                            Pending Verification
                          </span>
                        ) : (
                          <span className="text-muted">System-wide / Unassigned</span>
                        )}
                      </td>
                      <td className="small">
                        {u.department || u.townOrSuburb || u.residentialArea || '—'}
                      </td>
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
                      {!isReadOnlyWorkers && (
                        <td className="text-end pe-3">
                          {rowIsWorker ? (
                            <span className="small text-muted">Managed by Staff</span>
                          ) : (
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
                                title={u.status === 'Active' ? 'Deactivate' : 'Activate'}
                              >
                                <i
                                  className={`bi ${
                                    u.status === 'Active' ? 'bi-person-slash' : 'bi-person-check'
                                  }`}
                                />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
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

      {/* Create Municipal Staff Modal */}
      {createOpen && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>
                <i className="bi bi-person-plus-fill me-2" style={{ color: '#E88B32' }} />
                Create Municipal Staff Account
              </span>
              <button type="button" className="btn-close" onClick={() => setCreateOpen(false)} />
            </div>
            <form onSubmit={handleCreateStaff} className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">District Municipality *</label>
                  <select
                    className="form-select"
                    required
                    value={newDistrictId}
                    onChange={(e) => {
                      setNewDistrictId(e.target.value);
                      setNewMunicipalityId('');
                    }}
                  >
                    <option value="">-- Select District --</option>
                    {districtMunicipalities.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.officialCode}) — {PROVINCE_LABELS[d.province]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Local Municipality *</label>
                  <select
                    className="form-select"
                    required
                    disabled={!newDistrictId}
                    value={newMunicipalityId}
                    onChange={(e) => setNewMunicipalityId(e.target.value)}
                  >
                    <option value="">
                      {!newDistrictId
                        ? '-- Select District first --'
                        : `-- Select Local Municipality (${newLocalMunicipalities.length}) --`}
                    </option>
                    {newLocalMunicipalities.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.officialCode})
                      </option>
                    ))}
                  </select>
                </div>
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
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Official Email *</label>
                  <input
                    type="email"
                    className="form-control"
                    required
                    maxLength={180}
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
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
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Department *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  maxLength={120}
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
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
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary bg-light"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                  >
                    <i className={`bi ${showNewPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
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
                  {creating ? 'Creating...' : 'Create Municipal Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Account Modal */}
      {editingUser && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Update Account — {editingUser.email}</span>
              <button type="button" className="btn-close" onClick={() => setEditingUser(null)} />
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
              {(editRole === 'MunicipalStaff' || editRole === 'Resident') && (
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-medium">
                      District Municipality {editRole === 'MunicipalStaff' ? '*' : ''}
                    </label>
                    <select
                      className="form-select"
                      required={editRole === 'MunicipalStaff'}
                      value={editDistrictId}
                      onChange={(e) => {
                        setEditDistrictId(e.target.value);
                        setEditMunicipalityId('');
                      }}
                    >
                      <option value="">-- Select District --</option>
                      {districtMunicipalities.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.officialCode}) — {PROVINCE_LABELS[d.province]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium">
                      Local Municipality {editRole === 'MunicipalStaff' ? '*' : ''}
                    </label>
                    <select
                      className="form-select"
                      required={editRole === 'MunicipalStaff'}
                      disabled={!editDistrictId}
                      value={editMunicipalityId}
                      onChange={(e) => setEditMunicipalityId(e.target.value)}
                    >
                      <option value="">
                        {!editDistrictId
                          ? '-- Select District first --'
                          : `-- Select Local Municipality (${editLocalMunicipalities.length}) --`}
                      </option>
                      {editLocalMunicipalities.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.officialCode})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <div className="row g-3 mb-3">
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
                <div className="col-md-6">
                  <label className="form-label fw-medium">Phone Number</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                  />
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
                  <label className="form-label fw-medium">Residential Area</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editArea}
                    onChange={(e) => setEditArea(e.target.value)}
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
