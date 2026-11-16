import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { reportsApi, teamsApi } from '../../services/api';
import type { MaintenanceTeam, PhotoType, ReportDetail } from '../../types/models';
import {
  AuthPhoto,
  LoadingState,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/CommonUi';
import {
  AssignReportModal,
  UpdateStatusModal,
} from '../../components/modals/ReportActionModals';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export const ReportDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [loading, setLoading] = useState(true);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  // Comment form
  const [commentText, setCommentText] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  // Photo upload form
  const [photoType, setPhotoType] = useState<PhotoType>('Resolution');
  const [photoCaption, setPhotoCaption] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const isStaffOrAdmin = hasRole('Administrator', 'MunicipalStaff');
  const isWorker = hasRole('MaintenanceWorker');
  const canManageStatus = isStaffOrAdmin || isWorker;

  useEffect(() => {
    if (!id) return;
    reportsApi
      .getById(id)
      .then(setReport)
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Could not load report', 'error')
      )
      .finally(() => setLoading(false));

    if (isStaffOrAdmin) {
      teamsApi.getAll(false).then(setTeams).catch(() => {});
    }
  }, [id, isStaffOrAdmin, showToast]);

  if (loading || !report) {
    return <LoadingState message="Loading report details..." />;
  }

  const activeAssignment = report.assignments.find((a) => a.isActive);

  const handleAcknowledge = async () => {
    try {
      const updated = await reportsApi.acknowledgeAssignment(report.id);
      setReport(updated);
      showToast('Acknowledged', 'Assignment acknowledged.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Acknowledge failed', 'error');
    }
  };

  const handleWithdraw = async () => {
    try {
      await reportsApi.withdrawReport(report.id, 'Withdrawn by resident via web portal.');
      const updated = await reportsApi.getById(report.id);
      setReport(updated);
      showToast('Withdrawn', 'Your report has been withdrawn.', 'success');
    } catch (err) {
      showToast('Cannot Withdraw', err instanceof Error ? err.message : 'Withdraw failed', 'error');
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
        isInternalComment
      );
      setReport((prev) =>
        prev ? { ...prev, comments: [...prev.comments, created] } : prev
      );
      setCommentText('');
      showToast('Saved', isInternalComment ? 'Internal note added.' : 'Public update posted.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not add comment', 'error');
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
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <Link to="/reports" className="btn btn-sm btn-outline-charcoal" title="Back to reports">
            <i className="bi bi-arrow-left" />
          </Link>
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h1 className="mb-0">{report.referenceNumber}</h1>
              <StatusBadge status={report.status} />
              <PriorityBadge priority={report.priority} />
              {report.isOverdue && (
                <span className="fixit-badge fixit-badge-orange">
                  <i className="bi bi-exclamation-circle" /> Overdue
                </span>
              )}
            </div>
            <div className="text-muted small">
              Submitted {new Date(report.submittedAtUtc).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {!canManageStatus &&
            report.residentId === user?.id &&
            (report.status === 'Submitted' || report.status === 'UnderReview') && (
              <button
                type="button"
                className="btn btn-outline-charcoal"
                onClick={handleWithdraw}
              >
                <i className="bi bi-slash-circle me-1" /> Withdraw Report
              </button>
            )}
          {isWorker && activeAssignment && !activeAssignment.isAcknowledged && (
            <button
              type="button"
              className="btn btn-charcoal"
              onClick={handleAcknowledge}
            >
              <i className="bi bi-check2-square me-1" /> Acknowledge
            </button>
          )}
          {isStaffOrAdmin && (
            <button
              type="button"
              className="btn btn-outline-charcoal"
              onClick={() => setAssignModalOpen(true)}
            >
              <i className="bi bi-person-check me-1" />
              {report.assignedTeamId ? 'Reassign' : 'Assign'}
            </button>
          )}
          {canManageStatus && (
            <button
              type="button"
              className="btn btn-orange"
              onClick={() => setStatusModalOpen(true)}
            >
              <i className="bi bi-arrow-repeat me-1" /> Status
            </button>
          )}
        </div>
      </div>

      <div className="row g-3">
        {/* Left Column: Report Details, Photos, Comments */}
        <div className="col-lg-8">
          <div className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Report Overview</span>
              <span className="fixit-badge fixit-badge-neutral">{report.categoryName}</span>
            </div>
            <div className="card-body">
              <h2 className="h5 mb-2">{report.title}</h2>
              <p className="mb-3" style={{ whiteSpace: 'pre-line' }}>
                {report.description}
              </p>

              {report.rejectionReason && (
                <div className="p-3 mb-3 rounded border bg-light">
                  <div className="fw-semibold small mb-1">
                    <i className="bi bi-x-octagon me-1" /> Rejection Reason:
                  </div>
                  <div className="small">{report.rejectionReason}</div>
                </div>
              )}

              {report.duplicateOfReferenceNumber && (
                <div className="p-3 mb-3 rounded border bg-light">
                  <div className="fw-semibold small">
                    <i className="bi bi-files me-1" /> Marked as Duplicate of:{' '}
                    <Link to={`/reports/${report.duplicateOfReportId}`}>
                      {report.duplicateOfReferenceNumber}
                    </Link>
                  </div>
                </div>
              )}

              {report.resolutionNotes && (
                <div
                  className="p-3 mb-3 rounded border"
                  style={{ backgroundColor: 'rgba(232, 139, 50, 0.1)' }}
                >
                  <div className="fw-semibold small mb-1">
                    <i className="bi bi-check2-circle me-1" /> Resolution Details:
                  </div>
                  <div className="small">{report.resolutionNotes}</div>
                </div>
              )}

              {report.obstacleNotes && (
                <div className="p-3 mb-3 rounded border bg-light">
                  <div className="fw-semibold small mb-1">
                    <i className="bi bi-cone-striped me-1" /> Reported Field Obstacles:
                  </div>
                  <div className="small">{report.obstacleNotes}</div>
                </div>
              )}

              <div className="row g-3 pt-2 border-top small">
                <div className="col-md-6">
                  <div className="text-muted">Address / Location</div>
                  <div className="fw-medium">{report.addressDescription}</div>
                  {report.areaOrWard && <div className="text-muted">{report.areaOrWard}</div>}
                </div>
                <div className="col-md-6">
                  <div className="text-muted">GPS Coordinates</div>
                  <div className="fw-medium font-monospace">
                    {report.latitude}, {report.longitude}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Photographs Card */}
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center justify-content-between">
              <span>
                <i className="bi bi-camera me-2" style={{ color: '#E88B32' }} />
                Submitted & Completion Photographs ({report.photos.length})
              </span>
            </div>
            <div className="card-body">
              {report.photos.length === 0 ? (
                <p className="text-muted small mb-3">No photographs uploaded yet.</p>
              ) : (
                <div className="row g-3 mb-3">
                  {report.photos.map((photo) => (
                    <div key={photo.id} className="col-sm-6 col-md-4">
                      <div className="card h-100 p-2">
                        <AuthPhoto
                          downloadUrl={photo.downloadUrl}
                          alt={photo.caption || photo.originalFileName}
                          className="w-100 object-fit-cover mb-2"
                        />
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="fixit-badge fixit-badge-neutral">
                            {photo.photoType}
                          </span>
                          <span className="small text-muted">
                            {Math.round(photo.fileSizeBytes / 1024)} KB
                          </span>
                        </div>
                        {photo.caption && (
                          <div className="small mt-1 text-truncate">{photo.caption}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleUploadPhotos} className="border-top pt-3">
                <div className="small fw-semibold mb-2">Upload Additional Photographs</div>
                <div className="row g-2 align-items-end">
                  {canManageStatus && (
                    <div className="col-sm-3">
                      <label className="form-label small mb-1">Photo Type</label>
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
                  <div className="col-sm-4">
                    <label className="form-label small mb-1">Caption</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="e.g., Completed tar patch"
                    />
                  </div>
                  <div className="col-sm-3">
                    <label className="form-label small mb-1">Files</label>
                    <input
                      type="file"
                      className="form-control form-control-sm"
                      accept=".jpg,.jpeg,.png,.webp"
                      multiple
                      onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                    />
                  </div>
                  <div className="col-sm-2">
                    <button
                      type="submit"
                      className="btn btn-sm btn-orange w-100"
                      disabled={uploadingPhotos || selectedFiles.length === 0}
                    >
                      {uploadingPhotos ? '...' : 'Upload'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Internal & Public Notes / Comments */}
          <div className="card">
            <div className="card-header">
              <i className="bi bi-chat-left-text me-2" style={{ color: '#E88B32' }} />
              {canManageStatus ? 'Operational Notes & Public Updates' : 'Updates & Comments'} ({report.comments.length})
            </div>
            <div className="card-body">
              {report.comments.length === 0 ? (
                <p className="text-muted small">No notes or updates posted yet.</p>
              ) : (
                <div className="d-flex flex-column gap-2 mb-3">
                  {report.comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded border"
                      style={{
                        backgroundColor: c.isInternal
                          ? 'rgba(232, 139, 50, 0.08)'
                          : '#F7F7F4',
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <div className="d-flex align-items-center gap-2">
                          <span className="fw-semibold small">{c.authorName}</span>
                          <span className="fixit-badge fixit-badge-neutral">{c.authorRole}</span>
                          {c.isInternal && (
                            <span className="fixit-badge fixit-badge-charcoal">
                              <i className="bi bi-lock-fill" /> Internal Note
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
                <div className="mb-2">
                  <textarea
                    className="form-control"
                    rows={2}
                    required
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={
                      canManageStatus
                        ? 'Write an internal operational note or a public update for the resident...'
                        : 'Write a comment or provide additional details on your report...'
                    }
                  />
                </div>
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
                        Mark as Internal Note (hidden from resident)
                      </label>
                    </div>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    className="btn btn-sm btn-charcoal"
                    disabled={postingComment}
                  >
                    <i className="bi bi-send me-1" /> Post
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Right Column: Assignment Info, Resident Info, Status History Timeline */}
        <div className="col-lg-4">
          <div className="card mb-3">
            <div className="card-header">Assignment & Ownership</div>
            <div className="card-body small">
              <div className="mb-3">
                <div className="text-muted">Assigned Maintenance Team</div>
                <div className="fw-semibold">
                  {report.assignedTeamName || 'Not yet assigned'}
                </div>
              </div>
              <div className="mb-3">
                <div className="text-muted">Assigned Technician</div>
                <div className="fw-semibold">
                  {report.assignedWorkerName || 'Unassigned / Team Queue'}
                </div>
              </div>
              {activeAssignment && (
                <div className="mb-3">
                  <div className="text-muted">Acknowledgement Status</div>
                  <div>
                    {activeAssignment.isAcknowledged ? (
                      <span className="fixit-badge fixit-badge-charcoal">
                        <i className="bi bi-check2" /> Acknowledged
                      </span>
                    ) : (
                      <span className="fixit-badge fixit-badge-soft-orange">
                        Awaiting Technician Acknowledgement
                      </span>
                    )}
                  </div>
                </div>
              )}
              {(isStaffOrAdmin || report.residentId === user?.id) && (
                <div className="border-top pt-3">
                  <div className="text-muted">Submitting Resident</div>
                  <div className="fw-semibold">{report.residentName}</div>
                  {report.residentEmail && <div>{report.residentEmail}</div>}
                  {report.residentPhone && <div>{report.residentPhone}</div>}
                </div>
              )}
            </div>
          </div>

          {/* Status History Timeline */}
          <div className="card">
            <div className="card-header">
              <i className="bi bi-clock-history me-2" style={{ color: '#E88B32' }} />
              Progress Timeline
            </div>
            <div className="card-body">
              <div className="d-flex flex-column gap-2">
                {report.statusHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-2 rounded border"
                    style={{ backgroundColor: '#F7F7F4' }}
                  >
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <StatusBadge status={item.toStatus} />
                      <span className="small text-muted">
                        {new Date(item.changedAtUtc).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="small mb-1">{item.notes}</div>
                    <div className="small text-muted">By {item.changedByName}</div>
                  </div>
                ))}
              </div>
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
        isWorkerOnly={!isStaffOrAdmin && isWorker}
        onClose={() => setStatusModalOpen(false)}
        onUpdated={setReport}
      />
    </div>
  );
};

