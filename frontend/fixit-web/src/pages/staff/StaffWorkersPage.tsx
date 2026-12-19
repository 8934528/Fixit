import React, { useCallback, useEffect, useState } from 'react';
import { teamsApi, usersApi } from '../../services/api';
import type { AccountStatus, MaintenanceTeam, PagedResult, UserProfile } from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export const StaffWorkersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<PagedResult<UserProfile> | null>(null);
  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [pageNumber, setPageNumber] = useState(1);

  // Create Worker Modal (Municipality auto-assigned server-side to staff's municipality)
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDept, setNewDept] = useState('Field Maintenance');
  const [creating, setCreating] = useState(false);

  // Edit Worker Modal
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState<AccountStatus>('Active');
  const [saving, setSaving] = useState(false);

  // Assign to Team Modal
  const [assigningWorker, setAssigningWorker] = useState<UserProfile | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [roleInTeam, setRoleInTeam] = useState('Field Technician');

  const loadData = useCallback(
    (page = 1) => {
      Promise.all([
        usersApi.getUsers({
          search: search.trim() || undefined,
          status: statusFilter,
          pageNumber: page,
          pageSize: 10,
        }),
        teamsApi.getAll(true),
      ])
        .then(([usersRes, teamsRes]) => {
          setData(usersRes);
          setTeams(teamsRes);
          setPageNumber(page);
        })
        .catch((err) =>
          showToast('Error', err instanceof Error ? err.message : 'Failed to load workers', 'error')
        )
        .finally(() => setLoading(false));
    },
    [search, statusFilter, showToast]
  );

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  const findWorkerTeam = (workerId: string): MaintenanceTeam | undefined =>
    teams.find((t) => t.members.some((m) => m.workerId === workerId && m.isActive));

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await usersApi.createStaff({
        fullName: newFullName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        phoneNumber: newPhone.trim() || undefined,
        department: newDept.trim() || undefined,
        role: 'MaintenanceWorker',
      });
      showToast('Worker Created', `Maintenance worker ${newFullName.trim()} added to ${user?.municipalityName}.`, 'success');
      setCreateOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      loadData(1);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to create worker', 'error');
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (w: UserProfile) => {
    setEditing(w);
    setEditFullName(w.fullName);
    setEditPhone(w.phoneNumber || '');
    setEditDept(w.department || '');
    setEditStatus(w.status);
  };

  const handleUpdateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await usersApi.adminUpdateUser(editing.id, {
        fullName: editFullName.trim(),
        phoneNumber: editPhone.trim() || undefined,
        department: editDept.trim() || undefined,
        status: editStatus,
        role: 'MaintenanceWorker',
      });
      showToast('Worker Updated', `Updated ${editing.fullName}.`, 'success');
      setEditing(null);
      loadData(pageNumber);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (w: UserProfile) => {
    const next: AccountStatus = w.status === 'Active' ? 'Deactivated' : 'Active';
    try {
      await usersApi.setStatus(w.id, next);
      showToast('Status Updated', `${w.fullName} is now ${next}.`, 'success');
      loadData(pageNumber);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Status change failed', 'error');
    }
  };

  const handleAssignTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningWorker || !selectedTeamId) return;
    try {
      await teamsApi.addMember(selectedTeamId, assigningWorker.id, roleInTeam.trim() || 'Technician');
      showToast('Team Assigned', `${assigningWorker.fullName} added to team.`, 'success');
      setAssigningWorker(null);
      loadData(pageNumber);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not add worker to team', 'error');
    }
  };

  const handleRemoveFromTeam = async (teamId: string, worker: UserProfile) => {
    try {
      await teamsApi.removeMember(teamId, worker.id);
      showToast('Removed from Team', `${worker.fullName} removed from team.`, 'success');
      loadData(pageNumber);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not remove from team', 'error');
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">Maintenance Workers</h1>
          <p className="text-muted small mb-0">
            Manage field maintenance workers for{' '}
            <strong>{user?.municipalityName || 'your municipality'}</strong>.
          </p>
        </div>
        <button type="button" className="btn btn-orange" onClick={() => setCreateOpen(true)}>
          <i className="bi bi-person-plus-fill me-1" /> New Maintenance Worker
        </button>
      </div>

      {/* Search & Filter */}
      <div className="card mb-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData(1);
          }}
          className="card-body py-2"
        >
          <div className="row g-2 align-items-center">
            <div className="col-md-7">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search workers by name, email, or unit..."
                />
              </div>
            </div>
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AccountStatus | '')}
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Deactivated">Deactivated</option>
              </select>
            </div>
            <div className="col-sm-6 col-md-2">
              <button type="submit" className="btn btn-sm btn-charcoal w-100">
                Search
              </button>
            </div>
          </div>
        </form>
      </div>

      {loading || !data ? (
        <LoadingState message="Loading maintenance workers..." />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="bi-person-badge"
          title="No Maintenance Workers Yet"
          description="Create maintenance workers for your municipality and assign them to maintenance teams."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Worker</th>
                  <th>Department / Unit</th>
                  <th>Assigned Team</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th className="text-end pe-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((w) => {
                  const team = findWorkerTeam(w.id);
                  return (
                    <tr key={w.id}>
                      <td className="ps-3">
                        <div className="fw-semibold">{w.fullName}</div>
                        <div className="small text-muted">{w.email}</div>
                      </td>
                      <td className="small">{w.department || '—'}</td>
                      <td className="small">
                        {team ? (
                          <div className="d-flex align-items-center gap-2">
                            <span className="fixit-badge fixit-badge-soft-orange">
                              {team.name}
                            </span>
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 text-danger text-decoration-none"
                              onClick={() => handleRemoveFromTeam(team.id, w)}
                              title="Remove from team"
                            >
                              <i className="bi bi-x-circle" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-charcoal"
                            disabled={w.status !== 'Active' || teams.length === 0}
                            onClick={() => {
                              setAssigningWorker(w);
                              setSelectedTeamId(teams.find((t) => t.isActive)?.id || '');
                            }}
                          >
                            <i className="bi bi-people me-1" /> Assign Team
                          </button>
                        )}
                      </td>
                      <td className="small text-muted">{w.phoneNumber || '—'}</td>
                      <td>
                        <span
                          className={`fixit-badge ${
                            w.status === 'Active' ? 'fixit-badge-charcoal' : 'fixit-badge-muted'
                          }`}
                        >
                          {w.status}
                        </span>
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-charcoal"
                            onClick={() => openEdit(w)}
                            title="Edit worker"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-charcoal"
                            onClick={() => handleToggleStatus(w)}
                            title={w.status === 'Active' ? 'Deactivate worker' : 'Activate worker'}
                          >
                            <i
                              className={`bi ${
                                w.status === 'Active' ? 'bi-person-slash' : 'bi-person-check'
                              }`}
                            />
                          </button>
                        </div>
                      </td>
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
              onPageChange={(p) => loadData(p)}
            />
          </div>
        </div>
      )}

      {/* Create Worker Modal */}
      {createOpen && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Create Maintenance Worker</span>
              <button type="button" className="btn-close" onClick={() => setCreateOpen(false)} />
            </div>
            <form onSubmit={handleCreateWorker} className="card-body">
              <div className="mb-3 p-2 rounded bg-light border small">
                <i className="bi bi-building me-1" style={{ color: '#E88B32' }} />
                Municipality: <strong>{user?.municipalityName}</strong>{' '}
                <span className="text-muted">(Assigned automatically)</span>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Full Name *</label>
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
                  <label className="form-label fw-medium">Email Address *</label>
                  <input
                    type="email"
                    className="form-control"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Phone Number</label>
                  <input
                    type="tel"
                    className="form-control"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Department / Unit *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Initial Password *</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 chars, upper, lower, digit"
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
                <button type="submit" className="btn btn-orange" disabled={creating}>
                  {creating ? 'Creating...' : 'Save Worker'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Worker Modal */}
      {editing && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Edit Worker — {editing.email}</span>
              <button type="button" className="btn-close" onClick={() => setEditing(null)} />
            </div>
            <form onSubmit={handleUpdateWorker} className="card-body">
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
                  <label className="form-label fw-medium">Phone Number</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Status</label>
                  <select
                    className="form-select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                  >
                    <option value="Active">Active</option>
                    <option value="Deactivated">Deactivated</option>
                  </select>
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Department / Unit</label>
                <input
                  type="text"
                  className="form-control"
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Worker to Team Modal */}
      {assigningWorker && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog" style={{ maxWidth: '460px' }}>
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Assign {assigningWorker.fullName} to Team</span>
              <button
                type="button"
                className="btn-close"
                onClick={() => setAssigningWorker(null)}
              />
            </div>
            <form onSubmit={handleAssignTeam} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Maintenance Team *</label>
                <select
                  className="form-select"
                  required
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                >
                  <option value="">-- Select Active Team --</option>
                  {teams
                    .filter((t) => t.isActive)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code}) — {t.department}
                      </option>
                    ))}
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Role in Team</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={roleInTeam}
                  onChange={(e) => setRoleInTeam(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setAssigningWorker(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange">
                  Assign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
