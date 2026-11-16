import React, { useCallback, useEffect, useState } from 'react';
import { teamsApi, usersApi } from '../../services/api';
import type { MaintenanceTeam, UserProfile } from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const TEAMS_PAGE_SIZE = 8;

export const TeamsPage: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Administrator');
  const isStaffOrAdmin = hasRole('Administrator', 'MunicipalStaff');
  const isWorkerOnly = !isStaffOrAdmin && hasRole('MaintenanceWorker');

  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [workers, setWorkers] = useState<UserProfile[]>([]);
  const [supervisors, setSupervisors] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);

  // Create/Edit Team Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<MaintenanceTeam | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [department, setDepartment] = useState('');
  const [description, setDescription] = useState('');
  const [coverageArea, setCoverageArea] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Add Member Modal
  const [memberModalTeam, setMemberModalTeam] = useState<MaintenanceTeam | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [roleInTeam, setRoleInTeam] = useState('Field Technician');

  const loadData = useCallback(() => {
    teamsApi
      .getAll(isAdmin)
      .then((list) => {
        if (isWorkerOnly && user) {
          setTeams(list.filter((t) => t.members.some((m) => m.workerId === user.id)));
        } else {
          setTeams(list);
        }
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load teams', 'error')
      )
      .finally(() => setLoading(false));

    if (isStaffOrAdmin) {
      usersApi
        .getUsers({ role: 'MaintenanceWorker', pageSize: 100 })
        .then((res) => setWorkers(res.items))
        .catch(() => {});
      usersApi
        .getUsers({ role: 'MunicipalStaff', pageSize: 100 })
        .then((res) => setSupervisors(res.items))
        .catch(() => {});
    }
  }, [isAdmin, isStaffOrAdmin, isWorkerOnly, showToast, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingTeam(null);
    setName('');
    setCode('');
    setDepartment('');
    setDescription('');
    setCoverageArea('');
    setSupervisorId('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (t: MaintenanceTeam) => {
    setEditingTeam(t);
    setName(t.name);
    setCode(t.code);
    setDepartment(t.department);
    setDescription(t.description);
    setCoverageArea(t.coverageArea || '');
    setSupervisorId(t.supervisorId || '');
    setIsActive(t.isActive);
    setModalOpen(true);
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name,
        code,
        department,
        description,
        coverageArea: coverageArea || undefined,
        supervisorId: supervisorId || undefined,
        isActive,
      };
      if (editingTeam) {
        await teamsApi.update(editingTeam.id, payload);
        showToast('Team Updated', `${name} updated.`, 'success');
      } else {
        await teamsApi.create(payload);
        showToast('Team Created', `${name} created.`, 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not save team', 'error');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberModalTeam || !selectedWorkerId) return;
    try {
      await teamsApi.addMember(memberModalTeam.id, selectedWorkerId, roleInTeam);
      showToast('Member Added', 'Technician assigned to team.', 'success');
      setMemberModalTeam(null);
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to add member', 'error');
    }
  };

  const handleRemoveMember = async (teamId: string, workerId: string) => {
    try {
      await teamsApi.removeMember(teamId, workerId);
      showToast('Removed', 'Worker removed from team.', 'success');
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not remove member', 'error');
    }
  };

  if (loading) {
    return <LoadingState message="Loading maintenance teams..." />;
  }

  const totalPages = Math.max(1, Math.ceil(teams.length / TEAMS_PAGE_SIZE));
  const safePage = Math.min(pageNumber, totalPages);
  const pagedTeams = teams.slice(
    (safePage - 1) * TEAMS_PAGE_SIZE,
    safePage * TEAMS_PAGE_SIZE
  );

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">
            {isWorkerOnly ? 'My Maintenance Team' : 'Maintenance Team Management'}
          </h1>
          <p className="text-muted small mb-0">
            {isWorkerOnly
              ? 'View your assigned maintenance squad, supervisor, coverage ward, and fellow team members.'
              : 'Organise field maintenance squads, supervisors, technicians, and workload distribution.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-orange" onClick={openCreateModal}>
            <i className="bi bi-plus-lg me-1" /> Create
          </button>
        )}
      </div>

      {teams.length === 0 ? (
        <EmptyState
          icon="bi-people"
          title="No Teams Found"
          description={
            isWorkerOnly
              ? 'You are not currently assigned to an active maintenance team.'
              : 'No maintenance teams have been configured yet.'
          }
        />
      ) : (
        <>
          <div className="row g-3">
            {pagedTeams.map((t) => (
              <div key={t.id} className="col-lg-6">
                <div className="card h-100">
                  <div className="card-header d-flex align-items-center justify-content-between">
                    <div>
                      <span className="fw-bold me-2">{t.name}</span>
                      <span className="fixit-badge fixit-badge-neutral">{t.code}</span>
                    </div>
                    <div className="d-flex gap-1">
                      {isStaffOrAdmin && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => {
                            setMemberModalTeam(t);
                            setSelectedWorkerId(workers[0]?.id || '');
                          }}
                          title="Add worker to team"
                        >
                          <i className="bi bi-person-plus" />
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => openEditModal(t)}
                          title="Edit team"
                        >
                          <i className="bi bi-pencil" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="card-body">
                    <p className="small text-muted mb-2">{t.description}</p>
                    <div className="row g-2 small mb-3">
                      <div className="col-sm-6">
                        <span className="text-muted">Department:</span>{' '}
                        <span className="fw-medium">{t.department}</span>
                      </div>
                      <div className="col-sm-6">
                        <span className="text-muted">Supervisor:</span>{' '}
                        <span className="fw-medium">{t.supervisorName || 'Unassigned'}</span>
                      </div>
                      <div className="col-sm-6">
                        <span className="text-muted">Coverage Area:</span>{' '}
                        <span className="fw-medium">{t.coverageArea || 'All Wards'}</span>
                      </div>
                      <div className="col-sm-6">
                        <span className="text-muted">Workload:</span>{' '}
                        <span className="fixit-badge fixit-badge-soft-orange me-1">
                          {t.activeReportCount} Active
                        </span>
                        <span className="fixit-badge fixit-badge-charcoal">
                          {t.resolvedReportCount} Resolved
                        </span>
                      </div>
                    </div>

                    <div className="border-top pt-2">
                      <div className="small fw-semibold mb-2">
                        Team Members ({t.members.length})
                      </div>
                      {t.members.length === 0 ? (
                        <div className="small text-muted">No technicians assigned yet.</div>
                      ) : (
                        <div className="list-group list-group-flush">
                          {t.members.map((m) => (
                            <div
                              key={m.id}
                              className="list-group-item px-0 py-2 d-flex align-items-center justify-content-between"
                            >
                              <div>
                                <div className="small fw-semibold">{m.workerName}</div>
                                <div className="small text-muted">
                                  {m.roleInTeam}
                                  {isStaffOrAdmin ? ` • ${m.workerEmail}` : ''}
                                </div>
                              </div>
                              {isStaffOrAdmin && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-charcoal"
                                  onClick={() => handleRemoveMember(t.id, m.workerId)}
                                  title="Remove worker from team"
                                >
                                  <i className="bi bi-person-dash" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card mt-3">
            <div className="card-body py-2">
              <PaginationBar
                pageNumber={safePage}
                totalPages={totalPages}
                totalCount={teams.length}
                onPageChange={(p) => setPageNumber(p)}
              />
            </div>
          </div>
        </>
      )}

      {/* Create/Edit Team Modal */}
      {modalOpen && isAdmin && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>{editingTeam ? 'Edit Maintenance Team' : 'Create Maintenance Team'}</span>
              <button type="button" className="btn-close" onClick={() => setModalOpen(false)} />
            </div>
            <form onSubmit={handleSaveTeam} className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-md-8">
                  <label className="form-label fw-medium">Team Name</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Team Code</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Department</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Supervisor</label>
                  <select
                    className="form-select"
                    value={supervisorId}
                    onChange={(e) => setSupervisorId(e.target.value)}
                  >
                    <option value="">-- Select Supervisor --</option>
                    {supervisors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Coverage Area</label>
                <input
                  type="text"
                  className="form-control"
                  value={coverageArea}
                  onChange={(e) => setCoverageArea(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Description</label>
                <textarea
                  className="form-control"
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setModalOpen(false)}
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

      {/* Add Member Modal */}
      {memberModalTeam && isStaffOrAdmin && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog" style={{ maxWidth: '460px' }}>
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Add Technician to {memberModalTeam.name}</span>
              <button
                type="button"
                className="btn-close"
                onClick={() => setMemberModalTeam(null)}
              />
            </div>
            <form onSubmit={handleAddMember} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Maintenance Worker</label>
                <select
                  className="form-select"
                  required
                  value={selectedWorkerId}
                  onChange={(e) => setSelectedWorkerId(e.target.value)}
                >
                  <option value="">-- Choose Worker --</option>
                  {workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName} ({w.email})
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
                  onClick={() => setMemberModalTeam(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange">
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
