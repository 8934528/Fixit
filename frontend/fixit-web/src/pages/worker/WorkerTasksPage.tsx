import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi, teamsApi } from '../../services/api';
import type { MaintenanceTeam, ReportSummary } from '../../types/models';
import {
  ActionButton,
  EmptyState,
  LoadingState,
  PhotoPreviewGrid,
  ReportCard,
} from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/worker-tasks.css';

type TaskFilter = 'active' | 'assigned' | 'inprogress' | 'overdue';

export const WorkerTasksPage: React.FC = () => {
  const { showToast } = useToast();
  const [allTasks, setAllTasks] = useState<ReportSummary[]>([]);
  const [myTeam, setMyTeam] = useState<MaintenanceTeam | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TaskFilter>('active');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Quick Complete Task Modal
  const [completingTask, setCompletingTask] = useState<ReportSummary | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [resolutionFiles, setResolutionFiles] = useState<File[]>([]);
  const [submittingComplete, setSubmittingComplete] = useState(false);

  const loadTasks = useCallback(() => {
    Promise.all([
      reportsApi.getReports({
        pageNumber: 1,
        pageSize: 100,
        sortBy: 'Priority',
        sortDescending: true,
      }),
      teamsApi.getAll(false).catch(() => []),
    ])
      .then(([res, teams]) => {
        setAllTasks(res.items);
        setMyTeam(teams[0] ?? null);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load tasks', 'error')
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const activeTasks = allTasks.filter((t) => t.status !== 'Resolved' && t.status !== 'Rejected' && t.status !== 'Withdrawn');
  const awaitingAckCount = activeTasks.filter((t) => t.status === 'Assigned').length;
  const inProgressCount = activeTasks.filter((t) => t.status === 'InProgress').length;
  const completedCount = allTasks.filter((t) => t.status === 'Resolved').length;
  const overdueCount = activeTasks.filter((t) => t.isOverdue).length;

  const visibleTasks = activeTasks.filter((t) => {
    if (filter === 'assigned') return t.status === 'Assigned';
    if (filter === 'inprogress') return t.status === 'InProgress';
    if (filter === 'overdue') return t.isOverdue;
    return true;
  });

  const handleAcknowledge = async (task: ReportSummary) => {
    setBusyId(task.id);
    try {
      await reportsApi.acknowledgeAssignment(task.id);
      showToast('Acknowledged', `${task.referenceNumber} acknowledged.`, 'success');
      loadTasks();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not acknowledge task', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleStartWork = async (task: ReportSummary) => {
    setBusyId(task.id);
    try {
      await reportsApi.updateStatus(task.id, {
        status: 'InProgress',
        notes: 'Maintenance work started on site.',
        isPublic: true,
      });
      showToast('Started', `${task.referenceNumber} is now In Progress.`, 'success');
      loadTasks();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not start work', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingTask || !completionNotes.trim()) return;
    setSubmittingComplete(true);
    try {
      if (resolutionFiles.length > 0) {
        await reportsApi.uploadPhotos(
          completingTask.id,
          'Resolution',
          completionNotes.trim(),
          resolutionFiles
        );
      }
      await reportsApi.updateStatus(completingTask.id, {
        status: 'Resolved',
        notes: completionNotes.trim(),
        resolutionNotes: completionNotes.trim(),
        isPublic: true,
      });
      showToast('Completed', `${completingTask.referenceNumber} marked as Resolved.`, 'success');
      setCompletingTask(null);
      setCompletionNotes('');
      setResolutionFiles([]);
      loadTasks();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not complete task', 'error');
    } finally {
      setSubmittingComplete(false);
    }
  };

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">My Tasks</h1>
        <ActionButton variant="outline" size="sm" icon="bi-arrow-clockwise" onClick={loadTasks}>
          Refresh
        </ActionButton>
      </div>

      {/* Compact 5-Tile Field Summary */}
      <div className="worker-summary-strip mb-3">
        <div className="worker-metric-tile">
          <div className="worker-metric-value">{activeTasks.length}</div>
          <div className="worker-metric-label">Active</div>
        </div>
        <div className="worker-metric-tile accent">
          <div className="worker-metric-value">{awaitingAckCount}</div>
          <div className="worker-metric-label">Awaiting Ack</div>
        </div>
        <div className="worker-metric-tile">
          <div className="worker-metric-value">{inProgressCount}</div>
          <div className="worker-metric-label">In Progress</div>
        </div>
        <div className="worker-metric-tile">
          <div className="worker-metric-value">{completedCount}</div>
          <div className="worker-metric-label">Completed</div>
        </div>
        <div className={`worker-metric-tile ${overdueCount > 0 ? 'accent' : ''}`}>
          <div className="worker-metric-value">{overdueCount}</div>
          <div className="worker-metric-label">Overdue</div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {[
          { key: 'active', label: `All Active (${activeTasks.length})` },
          { key: 'assigned', label: `Assigned (${awaitingAckCount})` },
          { key: 'inprogress', label: `In Progress (${inProgressCount})` },
          { key: 'overdue', label: `Overdue (${overdueCount})` },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            className={`btn btn-sm ${
              filter === f.key ? 'btn-charcoal' : 'btn-outline-charcoal'
            }`}
            onClick={() => setFilter(f.key as TaskFilter)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Loading assigned tasks..." />
      ) : !myTeam ? (
        <EmptyState
          icon="bi-people"
          title="No Team Assignment"
          description="You have not been assigned to a maintenance team yet."
        />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon="bi-check2-circle"
          title="No tasks in this view"
          description="All caught up on your field assignments."
        />
      ) : (
        <div className="d-flex flex-column gap-3">
          {visibleTasks.map((task) => {
            const isBusy = busyId === task.id;
            return (
              <ReportCard
                key={task.id}
                report={task}
                showPriority
                actions={
                  <div className="worker-task-actions">
                    {task.status === 'Assigned' && (
                      <>
                        <ActionButton
                          variant="outline"
                          size="sm"
                          icon="bi-check2-square"
                          disabled={isBusy}
                          onClick={() => handleAcknowledge(task)}
                        >
                          Acknowledge
                        </ActionButton>
                        <ActionButton
                          variant="orange"
                          size="sm"
                          icon="bi-play-fill"
                          disabled={isBusy}
                          onClick={() => handleStartWork(task)}
                        >
                          Start Work
                        </ActionButton>
                      </>
                    )}
                    {task.status === 'InProgress' && (
                      <ActionButton
                        variant="orange"
                        size="sm"
                        icon="bi-check2-circle"
                        disabled={isBusy}
                        onClick={() => {
                          setCompletingTask(task);
                          setCompletionNotes('');
                          setResolutionFiles([]);
                        }}
                      >
                        Complete Task
                      </ActionButton>
                    )}
                    <Link
                      to={`/reports/${task.id}`}
                      className="btn btn-sm btn-charcoal ms-auto"
                    >
                      <i className="bi bi-box-arrow-up-right me-1" /> Open Task
                    </Link>
                  </div>
                }
              />
            );
          })}
        </div>
      )}

      {/* Quick Complete Task Modal */}
      {completingTask && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Complete {completingTask.referenceNumber}</span>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setCompletingTask(null)}
              />
            </div>
            <form onSubmit={handleCompleteSubmit} className="card-body">
              <div className="mb-3">
                <label className="form-label small fw-semibold">Completion Note *</label>
                <textarea
                  className="form-control"
                  rows={3}
                  required
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Briefly describe the repair completed..."
                />
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold">
                  Resolution Photograph (Optional)
                </label>
                <input
                  type="file"
                  className="form-control form-control-sm"
                  accept="image/*"
                  capture="environment"
                  multiple
                  onChange={(e) =>
                    setResolutionFiles(Array.from(e.target.files || []).slice(0, 5))
                  }
                />
                <PhotoPreviewGrid
                  files={resolutionFiles}
                  onRemove={(i) =>
                    setResolutionFiles((prev) => prev.filter((_, idx) => idx !== i))
                  }
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                <ActionButton
                  variant="outline"
                  onClick={() => setCompletingTask(null)}
                  disabled={submittingComplete}
                >
                  Cancel
                </ActionButton>
                <ActionButton
                  type="submit"
                  variant="orange"
                  icon="bi-check2-circle"
                  loading={submittingComplete}
                  loadingLabel="Completing..."
                >
                  Complete Task
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
