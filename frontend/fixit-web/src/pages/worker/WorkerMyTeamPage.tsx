import React, { useEffect, useState } from 'react';
import { teamsApi } from '../../services/api';
import type { MaintenanceTeam } from '../../types/models';
import { EmptyState, LoadingState } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/municipalities.css';

export const WorkerMyTeamPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [team, setTeam] = useState<MaintenanceTeam | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    teamsApi
      .getAll(false)
      .then((list) => setTeam(list[0] ?? null))
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Unable to load your team', 'error')
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) {
    return <LoadingState message="Loading your maintenance team..." />;
  }

  return (
    <div>
      <div className="fixit-page-header">
        <div>
          <h1 className="mb-0">My Team</h1>
          {user?.municipalityName && (
            <div className="small text-muted mt-1">
              <i className="bi bi-building me-1 fixit-accent-icon" />
              {user.municipalityName}
            </div>
          )}
        </div>
      </div>

      {!team ? (
        <EmptyState
          icon="bi-people"
          title="No Team Assigned"
          description="You have not been assigned to a maintenance team yet."
        />
      ) : (
        <>
          <div className="card team-detail-header-card mb-3">
            <div className="card-body">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <div className="d-flex align-items-center gap-2">
                  <h2 className="h5 mb-0 fw-bold">{team.name}</h2>
                  <span className="fixit-badge fixit-badge-neutral">{team.code}</span>
                </div>
                <span className="fixit-badge fixit-badge-charcoal">Active Team</span>
              </div>
              <p className="small text-muted mb-3">{team.description}</p>
              <div className="row g-3 small">
                <div className="col-sm-6 col-md-3">
                  <div className="text-muted">Municipality</div>
                  <div className="fw-semibold">{team.municipalityName || '—'}</div>
                </div>
                <div className="col-sm-6 col-md-3">
                  <div className="text-muted">Department</div>
                  <div className="fw-semibold">{team.department}</div>
                </div>
                <div className="col-sm-6 col-md-3">
                  <div className="text-muted">Supervisor</div>
                  <div className="fw-semibold">{team.supervisorName || 'Unassigned'}</div>
                </div>
                <div className="col-sm-6 col-md-3">
                  <div className="text-muted">Coverage Area</div>
                  <div className="fw-semibold">{team.coverageArea || 'Assigned Municipal Area'}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <i className="bi bi-people-fill me-2 fixit-accent-icon" />
              Team Members ({team.members.length})
            </div>
            <div className="list-group list-group-flush">
              {team.members.map((m) => (
                <div
                  key={m.id}
                  className="list-group-item d-flex align-items-center justify-content-between"
                >
                  <div>
                    <div className="fw-semibold small">
                      {m.workerName}
                      {m.workerId === user?.id && (
                        <span className="fixit-badge fixit-badge-soft-orange ms-2">You</span>
                      )}
                    </div>
                    <div className="small text-muted">{m.roleInTeam}</div>
                  </div>
                  {m.workerPhone && (
                    <span className="small text-muted">
                      <i className="bi bi-telephone me-1" />
                      {m.workerPhone}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
