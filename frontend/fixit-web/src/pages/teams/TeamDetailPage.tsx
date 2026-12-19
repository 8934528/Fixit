import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { reportsApi, teamsApi, usersApi } from '../../services/api';
import type { MaintenanceTeam, ReportSummary, UserProfile } from '../../types/models';
import {
  EmptyState,
  LoadingState,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/municipalities.css';

export const TeamDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { hasRole } = useAuth();
  const { showToast } = useToast();

  const isStaff = hasRole('MunicipalStaff') && !hasRole('Administrator');

  const [team, setTeam] = useState<MaintenanceTeam | null>(null);
  const [assignedReports, setAssignedReports] = useState<ReportSummary[]>([]);
  const [availableWorkers, setAvailableWorkers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Member Modal
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [roleInTeam, setRoleInTeam] = useState('Field Technician');

  // Edit Team Modal
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [department, setDepartment] = useState('');
  const [description, setDescription] = useState('');
  const [coverageArea, setCoverageArea] = useState('');
  const [isActive, setIsActive] = useState(true);

  const loadData = useCallback(() => {
    if (!id) return;
    Promise.all([
      teamsApi.getById(id),
      reportsApi.getReports({ assignedTeamId: id, pageNumber: 1, pageSize: 25 }),
      isStaff ? usersApi.getUsers({ pageSize: 100 }) : Promise.resolve(null),
    ])
      .then(([teamRes, reportsRes, workersRes]) => {
        setTeam(teamRes);
        setAssignedReports(reportsRes.items);
        if (workersRes) {
          setAvailableWorkers(workersRes.items.filter((w) => w.status === 'Active'));
        }
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Unable to load team details', 'error')
      )
      .finally(() => setLoading(false));
  }, [id, isStaff, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEdit = () => {
    if (!team) return;
    setName(team.name);
    setCode(team.code);
    setDepartment(team.department);
    setDescription(team.description);
    setCoverageArea(team.coverageArea || '');
    setIsActive(team.isActive);
    setEditOpen(true);
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team) return;
    try {
      await teamsApi.update(team.id, {
        name: name.trim(),
        code: code.trim(),
        department: department.trim(),
        description: description.trim(),
        coverageArea: coverageArea.trim() || undefined,
        supervisorId: team.supervisorId,
        isActive,
      });
      showToast('Team Updated', `${name.trim()} updated.`, 'success');
      setEditOpen(false);
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !selectedWorkerId) return;
    try {
      await teamsApi.addMember(team.id, selectedWorkerId, roleInTeam.trim() || 'Technician');
      showToast('Worker Added', 'Maintenance worker added to team.', 'success');
      setAddMemberOpen(false);
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not add worker', 'error');
    }
  };

  const handleRemoveMember = async (workerId: string) => {
    if (!team) return;
    try {
      await teamsApi.removeMember(team.id, workerId);
      showToast('Worker Removed', 'Worker removed from team.', 'success');
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not remove worker', 'error');
    }
  };

  if (loading || !team) {
    return <LoadingState message="Loading maintenance team details..." />;
  }

  return (
    <div>
      <div className="fixit-page-header">
        <div className="d-flex align-items-center gap-2">
          <Link to="/teams" className="btn btn-sm btn-outline-charcoal">
            <i className="bi bi-arrow-left" />
          </Link>
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h1 className="mb-0">{team.name}</h1>
              <span className="fixit-badge fixit-badge-neutral">{team.code}</span>
              <span
                className={`fixit-badge ${
                  team.isActive ? 'fixit-badge-charcoal' : 'fixit-badge-muted'
                }`}
              >
                {team.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="small text-muted">
              {team.municipalityName || 'Municipality'} · {team.department}
            </div>
          </div>
        </div>
        {isStaff && (
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={openEdit}
            >
              <i className="bi bi-pencil me-1" /> Edit Team
            </button>
            <button
              type="button"
              className="btn btn-sm btn-orange"
              onClick={() => {
                setSelectedWorkerId(availableWorkers[0]?.id || '');
                setAddMemberOpen(true);
              }}
            >
              <i className="bi bi-person-plus me-1" /> Add Worker
            </button>
          </div>
        )}
      </div>

      <div className="card team-detail-header-card mb-3">
        <div className="card-body">
          <p className="mb-3">{team.description}</p>
          <div className="row g-3 small">
            <div className="col-sm-6 col-md-3">
              <div className="text-muted">Municipality</div>
              <div className="fw-semibold">{team.municipalityName || '—'}</div>
            </div>
            <div className="col-sm-6 col-md-3">
              <div className="text-muted">Supervisor</div>
              <div className="fw-semibold">{team.supervisorName || 'Unassigned'}</div>
            </div>
            <div className="col-sm-6 col-md-3">
              <div className="text-muted">Coverage Area</div>
              <div className="fw-semibold">{team.coverageArea || 'All Municipality Areas'}</div>
            </div>
            <div className="col-sm-6 col-md-3">
              <div className="text-muted">Workload</div>
              <div>
                <span className="fixit-badge fixit-badge-soft-orange me-1">
                  {team.activeReportCount} Active
                </span>
                <span className="fixit-badge fixit-badge-charcoal">
                  {team.resolvedReportCount} Resolved
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        {/* Team Members */}
        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Team Members ({team.members.length})</span>
            </div>
            <div className="card-body p-0">
              {team.members.length === 0 ? (
                <div className="p-3 small text-muted">No active workers assigned yet.</div>
              ) : (
                <div className="list-group list-group-flush">
                  {team.members.map((m) => (
                    <div
                      key={m.id}
                      className="list-group-item d-flex align-items-center justify-content-between"
                    >
                      <div>
                        <div className="fw-semibold small">{m.workerName}</div>
                        <div className="small text-muted">
                          {m.roleInTeam} · {m.workerEmail}
                        </div>
                      </div>
                      {isStaff && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => handleRemoveMember(m.workerId)}
                          title="Remove from team"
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

        {/* Assigned Reports */}
        <div className="col-lg-7">
          <div className="card h-100">
            <div className="card-header">Assigned Reports ({assignedReports.length})</div>
            {assignedReports.length === 0 ? (
              <div className="card-body">
                <EmptyState
                  icon="bi-clipboard2-check"
                  title="No Assigned Reports"
                  description="Reports assigned to this team will appear here."
                />
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="ps-3">Reference</th>
                      <th>Issue</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th className="text-end pe-3">View</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignedReports.map((r) => (
                      <tr key={r.id}>
                        <td className="ps-3 small fw-semibold">{r.referenceNumber}</td>
                        <td className="small">
                          <div className="fw-medium">{r.title}</div>
                          <div className="text-muted">{r.addressDescription}</div>
                        </td>
                        <td>
                          <PriorityBadge priority={r.priority} />
                        </td>
                        <td>
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="text-end pe-3">
                          <Link to={`/reports/${r.id}`} className="btn btn-sm btn-outline-charcoal">
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Team Modal */}
      {editOpen && isStaff && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Edit {team.name}</span>
              <button type="button" className="btn-close" onClick={() => setEditOpen(false)} />
            </div>
            <form onSubmit={handleSaveTeam} className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-md-8">
                  <label className="form-label fw-medium">Team Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Code *</label>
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
                  <label className="form-label fw-medium">Department *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Coverage Area</label>
                  <input
                    type="text"
                    className="form-control"
                    value={coverageArea}
                    onChange={(e) => setCoverageArea(e.target.value)}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Description *</label>
                <textarea
                  className="form-control"
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="form-check mb-3">
                <input
                  id="teamActiveCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <label htmlFor="teamActiveCheck" className="form-check-label">
                  Active team
                </label>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setEditOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {addMemberOpen && isStaff && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog" style={{ maxWidth: '460px' }}>
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Add Worker to {team.name}</span>
              <button
                type="button"
                className="btn-close"
                onClick={() => setAddMemberOpen(false)}
              />
            </div>
            <form onSubmit={handleAddMember} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">
                  Maintenance Worker (Same Municipality Only) *
                </label>
                <select
                  className="form-select"
                  required
                  value={selectedWorkerId}
                  onChange={(e) => setSelectedWorkerId(e.target.value)}
                >
                  <option value="">-- Select Worker --</option>
                  {availableWorkers.map((w) => (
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
                  onClick={() => setAddMemberOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange">
                  Add Worker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
