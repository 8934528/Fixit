import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { reportsApi, teamsApi } from '../../services/api';
import type { MaintenanceTeam, PhotoType, ReportDetail } from '../../types/models';
import { getPrimaryRole } from '../../config/navigation';
import {
  ActionButton,
  ConfirmModal,
  LoadingState,
  LocationMapPicker,
  OverdueBadge,
  PhotoPreviewGrid,
  PriorityBadge,
  ReportPhotoGallery,
  ReportProgressStepper,
  ReportTimeline,
  StatusBadge,
} from '../../components/common/CommonUi';
import {
  AssignReportModal,
  UpdateStatusModal,
} from '../../components/modals/ReportActionModals';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/report-detail.css';

export const ReportDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [loading, setLoading] = useState(true);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [withdrawConfirmOpen, setWithdrawConfirmOpen] = useState(false);
  const [quickBusy, setQuickBusy] = useState(false);

  // Comment form
  const [commentText, setCommentText] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  // Photo upload form
  const [photoType, setPhotoType] = useState<PhotoType>('Progress');
  const [photoCaption, setPhotoCaption] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const primaryRole = getPrimaryRole(user?.roles);
  const isAdmin = primaryRole === 'Administrator';
  const isMunicipalStaff = primaryRole === 'MunicipalStaff';
  const isStaffOrAdmin = isAdmin || isMunicipalStaff;
  const isWorker = primaryRole === 'MaintenanceWorker';
  const isResident = primaryRole === 'Resident';
  const canManageStatus = isMunicipalStaff || isWorker;

  const backRoute =
    primaryRole === 'Resident'
      ? '/resident/reports'
      : primaryRole === 'MaintenanceWorker'
      ? '/worker'
      : primaryRole === 'MunicipalStaff'
      ? '/staff/queue'
      : '/reports';

  useEffect(() => {
    if (!id) return;
    reportsApi
      .getById(id)
      .then(setReport)
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Could not load report', 'error')
      )
      .finally(() => setLoading(false));

    if (isMunicipalStaff) {
      teamsApi.getAll(false).then(setTeams).catch(() => {});
    }
  }, [id, isMunicipalStaff, showToast]);

  if (loading || !report) {
    return <LoadingState message="Loading report..." />;
  }

  const activeAssignment = report.assignments.find((a) => a.isActive);
  const canResidentWithdraw =
    isResident &&
    report.residentId === user?.id &&
    ['Submitted', 'UnderReview', 'AwaitingInformation'].includes(report.status);
  const canStaffVerify =
    isMunicipalStaff && (report.status === 'Submitted' || report.status === 'UnderReview');

  const handleAcknowledge = async () => {
    setQuickBusy(true);
    try {
      const updated = await reportsApi.acknowledgeAssignment(report.id);
      setReport(updated);
      showToast('Acknowledged', 'Assignment acknowledged.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Acknowledge failed', 'error');
    } finally {
      setQuickBusy(false);
    }
  };

  const handleQuickStartWork = async () => {
    setQuickBusy(true);
    try {
      const updated = await reportsApi.updateStatus(report.id, {
        status: 'InProgress',
        notes: 'Maintenance work started on site.',
        isPublic: true,
      });
      setReport(updated);
      showToast('Started', 'Task status updated to In Progress.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to start work', 'error');
    } finally {
      setQuickBusy(false);
    }
  };

  const handleQuickVerify = async () => {
    setQuickBusy(true);
    try {
      const updated = await reportsApi.updateStatus(report.id, {
        status: 'Verified',
        notes: 'Report verified by municipal staff.',
        isPublic: true,
      });
      setReport(updated);
      showToast('Verified', 'Report marked as Verified.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Verification failed', 'error');
    } finally {
      setQuickBusy(false);
    }
  };

  const handleWithdraw = async () => {
    setQuickBusy(true);
    try {
      await reportsApi.withdrawReport(report.id, 'Withdrawn by resident.');
      const updated = await reportsApi.getById(report.id);
      setReport(updated);
      setWithdrawConfirmOpen(false);
      showToast('Withdrawn', 'Your report has been withdrawn.', 'success');
    } catch (err) {
      showToast('Cannot Withdraw', err instanceof Error ? err.message : 'Withdraw failed', 'error');
    } finally {
      setQuickBusy(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const created = await reportsApi.addComment(
        report.id,
        commentText.trim(),
        canManageStatus ? isInternalComment : false
      );
      setReport((prev) =>
        prev ? { ...prev, comments: [...prev.comments, created] } : prev
      );
      setCommentText('');
      showToast('Posted', isInternalComment ? 'Internal note added.' : 'Update posted.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleUploadPhotos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) return;
    setUploadingPhotos(true);
    try {
      const effectivePhotoType: PhotoType = canManageStatus ? photoType : 'Submission';
      const added = await reportsApi.uploadPhotos(
        report.id,
        effectivePhotoType,
        photoCaption,
        selectedFiles
      );
      setReport((prev) =>
        prev ? { ...prev, photos: [...added, ...prev.photos] } : prev
      );
      setSelectedFiles([]);
      setPhotoCaption('');
      showToast('Uploaded', `${added.length} photograph(s) uploaded.`, 'success');
    } catch (err) {
      showToast('Upload Failed', err instanceof Error ? err.message : 'Photo upload error', 'error');
    } finally {
      setUploadingPhotos(false);
    }
  };

  return (
    <div>
      {/* Header & Role-Scoped Actions */}
      <div className="fixit-page-header">
        <div className="d-flex align-items-center gap-2">
          <Link to={backRoute} className="btn btn-sm btn-outline-charcoal" aria-label="Back">
            <i className="bi bi-arrow-left" />
          </Link>
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h1 className="mb-0">{report.referenceNumber}</h1>
              <StatusBadge status={report.status} />
              {!isResident && <PriorityBadge priority={report.priority} />}
              {report.isOverdue && !isResident && <OverdueBadge />}
            </div>
            <div className="text-muted small">
              {report.categoryName} · {new Date(report.submittedAtUtc).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {canResidentWithdraw && (
            <ActionButton
              variant="outline"
              size="sm"
              icon="bi-slash-circle"
              onClick={() => setWithdrawConfirmOpen(true)}
            >
              Withdraw
            </ActionButton>
          )}

          {isWorker && activeAssignment && !activeAssignment.isAcknowledged && (
            <ActionButton
              variant="charcoal"
              size="sm"
              icon="bi-check2-square"
              loading={quickBusy}
              onClick={handleAcknowledge}
            >
              Acknowledge
            </ActionButton>
          )}

          {isWorker && report.status === 'Assigned' && (
            <ActionButton
              variant="orange"
              size="sm"
              icon="bi-play-fill"
              loading={quickBusy}
              onClick={handleQuickStartWork}
            >
              Start Work
            </ActionButton>
          )}

          {canStaffVerify && (
            <ActionButton
              variant="soft-orange"
              size="sm"
              icon="bi-patch-check"
              loading={quickBusy}
              onClick={handleQuickVerify}
            >
              Verify
            </ActionButton>
          )}

          {isMunicipalStaff && (
            <ActionButton
              variant="outline"
              size="sm"
              icon="bi-person-check"
              onClick={() => setAssignModalOpen(true)}
            >
              {report.assignedTeamId ? 'Reassign' : 'Assign Team'}
            </ActionButton>
          )}

          {canManageStatus && (
            <ActionButton
              variant="orange"
              size="sm"
              icon="bi-arrow-repeat"
              onClick={() => setStatusModalOpen(true)}
            >
              {isWorker ? 'Update / Complete' : 'Update Status'}
            </ActionButton>
          )}
        </div>
      </div>

      {/* Progress Stepper (great for Residents & quick orientation for all) */}
      <div className="card mb-3">
        <div className="card-body py-3">
          <ReportProgressStepper status={report.status} />
        </div>
      </div>

      <div className="row g-3">
        {/* Main Column */}
        <div className="col-lg-8">
          {/* Issue Details */}
          <div className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>{report.title}</span>
              <span className="fixit-badge fixit-badge-neutral">{report.categoryName}</span>
            </div>
            <div className="card-body">
              <p className="mb-3" style={{ whiteSpace: 'pre-line' }}>
                {report.description}
              </p>

              {activeAssignment?.instructions && canManageStatus && (
                <div className="report-note-box mb-3">
                  <div className="fw-semibold small mb-1">
                    <i className="bi bi-clipboard-check me-1 fixit-accent-icon" /> Dispatch Instructions
                  </div>
                  <div className="small">{activeAssignment.instructions}</div>
                </div>
              )}

              {report.rejectionReason && (
                <div className="report-note-box mb-3">
                  <div className="fw-semibold small mb-1">Rejection Reason</div>
                  <div className="small">{report.rejectionReason}</div>
                </div>
              )}

              {report.duplicateOfReferenceNumber && (
                <div className="report-note-box mb-3 small">
                  <strong>Duplicate of:</strong>{' '}
                  <Link to={`/reports/${report.duplicateOfReportId}`}>
                    {report.duplicateOfReferenceNumber}
                  </Link>
                </div>
              )}

              {report.resolutionNotes && (
                <div className="report-resolution-box mb-3">
                  <div className="fw-semibold small mb-1">
                    <i className="bi bi-check2-circle me-1" /> Resolution Notes
                  </div>
                  <div className="small">{report.resolutionNotes}</div>
                </div>
              )}

              {report.obstacleNotes && (
                <div className="report-note-box mb-3">
                  <div className="fw-semibold small mb-1">Field Obstacles</div>
                  <div className="small">{report.obstacleNotes}</div>
                </div>
              )}

              <div className="border-top pt-3">
                <div className="row g-2 align-items-center mb-2 small">
                  <div className="col-md-7">
                    <i className="bi bi-geo-alt-fill me-1 fixit-accent-icon" />
                    <span className="fw-medium">{report.addressDescription}</span>
                    {report.areaOrWard && <span className="text-muted"> · {report.areaOrWard}</span>}
                  </div>
                  <div className="col-md-5 text-md-end font-monospace text-muted">
                    {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
                  </div>
                </div>
                <LocationMapPicker
                  latitude={report.latitude}
                  longitude={report.longitude}
                  interactive={false}
                  className="report-map-embed"
                />
              </div>
            </div>
          </div>

          {/* Photographs */}
          <div className="card mb-3">
            <div className="card-header">
              <i className="bi bi-camera me-2 fixit-accent-icon" />
              Photographs ({report.photos.length})
            </div>
            <div className="card-body">
              <ReportPhotoGallery photos={report.photos} />

              <form onSubmit={handleUploadPhotos} className="border-top mt-3 pt-3">
                <div className="small fw-semibold mb-2">
                  {isWorker ? 'Upload Progress / Resolution Photo' : 'Add Photograph'}
                </div>
                <div className="row g-2 align-items-end">
                  {canManageStatus && (
                    <div className="col-sm-3">
                      <label className="form-label small mb-1">Type</label>
                      <select
                        className="form-select form-select-sm"
                        value={photoType}
                        onChange={(e) => setPhotoType(e.target.value as PhotoType)}
                      >
                        {isStaffOrAdmin && <option value="Submission">Submission</option>}
                        <option value="Progress">Progress</option>
                        <option value="Resolution">Resolution</option>
                      </select>
                    </div>
                  )}
                  <div className={canManageStatus ? 'col-sm-4' : 'col-sm-5'}>
                    <label className="form-label small mb-1">Caption</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Optional caption"
                    />
                  </div>
                  <div className={canManageStatus ? 'col-sm-3' : 'col-sm-5'}>
                    <label className="form-label small mb-1">Photo</label>
                    <input
                      type="file"
                      className="form-control form-control-sm"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      capture={isWorker ? 'environment' : undefined}
                      multiple
                      onChange={(e) => {
                        const incoming = Array.from(e.target.files || []).filter((f) => {
                          if (f.size > 5 * 1024 * 1024) {
                            showToast('File Too Large', `${f.name} exceeds 5 MB.`, 'error');
                            return false;
                          }
                          return true;
                        });
                        setSelectedFiles(incoming.slice(0, 5));
                      }}
                    />
                  </div>
                  <div className="col-sm-2">
                    <ActionButton
                      type="submit"
                      variant="orange"
                      size="sm"
                      className="w-100"
                      loading={uploadingPhotos}
                      disabled={selectedFiles.length === 0}
                    >
                      Upload
                    </ActionButton>
                  </div>
                </div>
                <PhotoPreviewGrid
                  files={selectedFiles}
                  onRemove={(idx) =>
                    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                  }
                />
              </form>
            </div>
          </div>

          {/* Comments & Updates */}
          <div className="card">
            <div className="card-header">
              <i className="bi bi-chat-left-text me-2 fixit-accent-icon" />
              {canManageStatus ? 'Updates & Notes' : 'Messages & Updates'} ({report.comments.length})
            </div>
            <div className="card-body">
              {report.comments.length === 0 ? (
                <p className="text-muted small mb-3">No messages yet.</p>
              ) : (
                <div className="d-flex flex-column gap-2 mb-3">
                  {report.comments.map((c) => (
                    <div
                      key={c.id}
                      className={`report-comment-card ${c.isInternal ? 'internal' : ''}`}
                    >
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-1">
                        <div className="d-flex align-items-center gap-2">
                          <span className="fw-semibold small">{c.authorName}</span>
                          {c.isInternal && (
                            <span className="fixit-badge fixit-badge-charcoal">
                              <i className="bi bi-lock-fill" /> Internal
                            </span>
                          )}
                        </div>
                        <span className="small text-muted">
                          {new Date(c.createdAtUtc).toLocaleString()}
                        </span>
                      </div>
                      <div className="small">{c.content}</div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddComment} className="border-top pt-3">
                <textarea
                  className="form-control mb-2"
                  rows={2}
                  required
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={
                    canManageStatus
                      ? 'Add an update for the resident or an internal note...'
                      : 'Add a follow-up message...'
                  }
                />
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                  {canManageStatus ? (
                    <div className="form-check">
                      <input
                        id="internalNoteCheck"
                        type="checkbox"
                        className="form-check-input"
                        checked={isInternalComment}
                        onChange={(e) => setIsInternalComment(e.target.checked)}
                      />
                      <label htmlFor="internalNoteCheck" className="form-check-label small">
                        Internal note (hidden from resident)
                      </label>
                    </div>
                  ) : (
                    <span />
                  )}
                  <ActionButton
                    type="submit"
                    variant="charcoal"
                    size="sm"
                    icon="bi-send"
                    loading={postingComment}
                  >
                    Post
                  </ActionButton>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Right Column: Assignment & Timeline */}
        <div className="col-lg-4">
          {!isResident && (
            <div className="card mb-3">
              <div className="card-header">Assignment</div>
              <div className="card-body small">
                <div className="mb-2">
                  <div className="text-muted">Team</div>
                  <div className="fw-semibold">
                    {report.assignedTeamName || 'Unassigned'}
                  </div>
                </div>
                <div className="mb-2">
                  <div className="text-muted">Technician</div>
                  <div className="fw-semibold">
                    {report.assignedWorkerName || 'Team Queue'}
                  </div>
                </div>
                {activeAssignment && (
                  <div className="mb-2">
                    <div className="text-muted">Acknowledgement</div>
                    {activeAssignment.isAcknowledged ? (
                      <span className="fixit-badge fixit-badge-charcoal">Acknowledged</span>
                    ) : (
                      <span className="fixit-badge fixit-badge-soft-orange">Awaiting Ack</span>
                    )}
                  </div>
                )}
                {isStaffOrAdmin && report.residentName && (
                  <div className="border-top pt-2 mt-2">
                    <div className="text-muted">Resident</div>
                    <div className="fw-semibold">{report.residentName}</div>
                    {report.residentEmail && <div>{report.residentEmail}</div>}
                    {report.residentPhone && <div>{report.residentPhone}</div>}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <i className="bi bi-clock-history me-2 fixit-accent-icon" />
              Status History
            </div>
            <div className="card-body">
              <ReportTimeline history={report.statusHistory} />
            </div>
          </div>
        </div>
      </div>

      <AssignReportModal
        isOpen={assignModalOpen}
        report={report}
        teams={teams}
        onClose={() => setAssignModalOpen(false)}
        onUpdated={setReport}
      />

      <UpdateStatusModal
        isOpen={statusModalOpen}
        report={report}
        isWorkerOnly={isWorker}
        onClose={() => setStatusModalOpen(false)}
        onUpdated={setReport}
      />

      <ConfirmModal
        isOpen={withdrawConfirmOpen}
        title="Withdraw Report"
        message={`Withdraw ${report.referenceNumber}? This cannot be undone.`}
        confirmLabel="Withdraw"
        loading={quickBusy}
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawConfirmOpen(false)}
      />
    </div>
  );
};
