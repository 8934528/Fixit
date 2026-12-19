import React, { useState } from 'react';
import type {
  Category,
  MaintenanceTeam,
  ReportDetail,
  ReportPriority,
  ReportStatus,
} from '../../types/models';
import { reportsApi } from '../../services/api';
import { requestDeviceGpsLocation, reverseGeocodeCoordinates } from '../../services/locationService';
import { useToast } from '../../contexts/ToastContext';

export const AssignReportModal: React.FC<{
  isOpen: boolean;
  report: ReportDetail;
  teams: MaintenanceTeam[];
  onClose: () => void;
  onUpdated: (updated: ReportDetail) => void;
}> = ({ isOpen, report, teams, onClose, onUpdated }) => {
  const { showToast } = useToast();
  const [teamId, setTeamId] = useState(report.assignedTeamId || (teams[0]?.id ?? ''));
  const [workerId, setWorkerId] = useState(report.assignedWorkerId || '');
  const [priority, setPriority] = useState<ReportPriority>(report.priority);
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const selectedTeam = teams.find((t) => t.id === teamId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamId) {
      showToast('Validation Error', 'Please select a maintenance team.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await reportsApi.assignReport(report.id, {
        teamId,
        workerId: workerId || undefined,
        priority,
        instructions: instructions || undefined,
      });
      showToast('Assigned', `Report ${report.referenceNumber} assigned successfully.`, 'success');
      onUpdated(updated);
      onClose();
    } catch (err) {
      showToast('Assignment Failed', err instanceof Error ? err.message : 'Error assigning report', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
      <div className="fixit-modal-dialog">
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>
            <i className="bi bi-person-check me-2" style={{ color: '#E88B32' }} />
            Assign Report {report.referenceNumber}
          </span>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit} className="card-body">
          <div className="mb-3">
            <label className="form-label fw-medium">Maintenance Team</label>
            <select
              className="form-select"
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setWorkerId('');
              }}
              required
            >
              <option value="">-- Select Team --</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.department})
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label fw-medium">Assign Specific Technician (Optional)</label>
            <select
              className="form-select"
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
            >
              <option value="">-- Any Available Team Member --</option>
              {selectedTeam?.members.map((m) => (
                <option key={m.workerId} value={m.workerId}>
                  {m.workerName} — {m.roleInTeam}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label fw-medium">Report Priority</label>
            <select
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ReportPriority)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label fw-medium">Dispatch Instructions</label>
            <textarea
              className="form-control"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Provide safety notes, required equipment, or SLA instructions..."
            />
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-charcoal" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-orange" disabled={submitting}>
              {submitting ? 'Assigning...' : 'Assign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const UpdateStatusModal: React.FC<{
  isOpen: boolean;
  report: ReportDetail;
  isWorkerOnly: boolean;
  onClose: () => void;
  onUpdated: (updated: ReportDetail) => void;
}> = ({ isOpen, report, isWorkerOnly, onClose, onUpdated }) => {
  const { showToast } = useToast();
  const [status, setStatus] = useState<ReportStatus>(
    isWorkerOnly ? 'InProgress' : report.status
  );
  const [priority, setPriority] = useState<ReportPriority>(report.priority);
  const [notes, setNotes] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [rejectionReason, setRejectionReason] = useState('');
  const [duplicateOfReportId, setDuplicateOfReportId] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [obstacleNotes, setObstacleNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const allowedStatuses: ReportStatus[] = isWorkerOnly
    ? ['InProgress', 'AwaitingInformation', 'Resolved']
    : [
        'UnderReview',
        'Verified',
        'Assigned',
        'InProgress',
        'AwaitingInformation',
        'Resolved',
        'Rejected',
        'Duplicate',
        'Reopened',
      ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      showToast('Validation', 'Please provide a status update note.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await reportsApi.updateStatus(report.id, {
        status,
        notes,
        priority: isWorkerOnly ? undefined : priority,
        isPublic,
        rejectionReason: status === 'Rejected' ? rejectionReason : undefined,
        duplicateOfReportId: status === 'Duplicate' ? duplicateOfReportId : undefined,
        resolutionNotes: status === 'Resolved' ? resolutionNotes || notes : undefined,
        obstacleNotes: obstacleNotes || undefined,
      });
      showToast('Status Updated', `Report transitioned to ${status}.`, 'success');
      onUpdated(updated);
      onClose();
    } catch (err) {
      showToast('Update Failed', err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
      <div className="fixit-modal-dialog">
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>
            <i className="bi bi-arrow-repeat me-2" style={{ color: '#E88B32' }} />
            Update Status — {report.referenceNumber}
          </span>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit} className="card-body">
          <div className="row g-3 mb-3">
            <div className={isWorkerOnly ? 'col-12' : 'col-md-6'}>
              <label className="form-label fw-medium">Target Status</label>
              <select
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ReportStatus)}
              >
                {allowedStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            {!isWorkerOnly && (
              <div className="col-md-6">
                <label className="form-label fw-medium">Priority</label>
                <select
                  className="form-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ReportPriority)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            )}
          </div>

          {status === 'Rejected' && (
            <div className="mb-3">
              <label className="form-label fw-medium">Mandatory Rejection Reason</label>
              <textarea
                className="form-control"
                rows={2}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain clearly why this report is invalid or out of municipal jurisdiction..."
              />
            </div>
          )}

          {status === 'Duplicate' && (
            <div className="mb-3">
              <label className="form-label fw-medium">Original Report ID (GUID)</label>
              <input
                type="text"
                className="form-control"
                required
                value={duplicateOfReportId}
                onChange={(e) => setDuplicateOfReportId(e.target.value)}
                placeholder="Enter the GUID of the primary report..."
              />
            </div>
          )}

          {status === 'Resolved' && (
            <div className="mb-3">
              <label className="form-label fw-medium">Resolution Summary</label>
              <textarea
                className="form-control"
                rows={2}
                required
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Describe the completed repair work and materials used..."
              />
            </div>
          )}

          <div className="mb-3">
            <label className="form-label fw-medium">Progress / Timeline Notes</label>
            <textarea
              className="form-control"
              rows={3}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter status update note..."
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-medium">Obstacles Encountered (Optional)</label>
            <input
              type="text"
              className="form-control"
              value={obstacleNotes}
              onChange={(e) => setObstacleNotes(e.target.value)}
              placeholder="e.g., Awaiting spare valve delivery or traffic control permit..."
            />
          </div>

          <div className="form-check mb-3">
            <input
              id="isPublicStatusCheck"
              type="checkbox"
              className="form-check-input"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            <label htmlFor="isPublicStatusCheck" className="form-check-label">
              Visible to submitting resident on timeline & send notification
            </label>
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-charcoal" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-orange" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const CreateReportModal: React.FC<{
  isOpen: boolean;
  categories: Category[];
  canSelectPriority?: boolean;
  onClose: () => void;
  onCreated: () => void;
}> = ({ isOpen, categories, canSelectPriority = true, onClose, onCreated }) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<ReportPriority>('Medium');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [capturingGps, setCapturingGps] = useState(false);
  const [addressDescription, setAddressDescription] = useState('');
  const [areaOrWard, setAreaOrWard] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const selectedCategoryId = categoryId || categories[0]?.id || '';

  if (!isOpen) return null;

  const handleCaptureGps = async () => {
    setCapturingGps(true);
    try {
      const result = await requestDeviceGpsLocation();
      if (!result.ok) {
        showToast(result.title, result.message, result.status === 'permission_denied' ? 'error' : 'info');
        return;
      }
      setLatitude(result.latitude.toFixed(6));
      setLongitude(result.longitude.toFixed(6));
      showToast('Location Captured', 'GPS coordinates updated.', 'success');

      try {
        const geo = await reverseGeocodeCoordinates(result.latitude, result.longitude);
        if (geo.resolved && geo.formattedAddress) {
          setAddressDescription(geo.formattedAddress);
        }
        if (!areaOrWard.trim() && geo.suburb) {
          setAreaOrWard(geo.suburb);
        }
      } catch {
        // Keep GPS coordinates even if address lookup fails
      }
    } finally {
      setCapturingGps(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('Title', title.trim());
      fd.append('Description', description.trim());
      fd.append('CategoryId', selectedCategoryId);
      fd.append('Latitude', latitude);
      fd.append('Longitude', longitude);
      fd.append('AddressDescription', addressDescription.trim());
      if (areaOrWard.trim()) fd.append('AreaOrWard', areaOrWard.trim());
      fd.append('Priority', priority);
      fd.append('ClientSubmissionKey', `${Date.now()}-${Math.random()}`);
      photos.forEach((p) => fd.append('Photos', p));

      await reportsApi.createMultipart(fd);
      showToast('Report Logged', 'Community report created successfully.', 'success');
      onCreated();
      onClose();
    } catch (err) {
      showToast('Submission Failed', err instanceof Error ? err.message : 'Failed to log report', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
      <div className="fixit-modal-dialog">
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>
            <i className="bi bi-plus-circle me-2" style={{ color: '#E88B32' }} />
            Log New Community Report
          </span>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        <form onSubmit={handleSubmit} className="card-body">
          <div className="mb-3">
            <label className="form-label fw-medium">Report Title</label>
            <input
              type="text"
              className="form-control"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of the infrastructure issue..."
            />
          </div>

          <div className="row g-3 mb-3">
            <div className={canSelectPriority ? 'col-md-7' : 'col-12'}>
              <label className="form-label fw-medium">Category</label>
              <select
                className="form-select"
                required
                value={selectedCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {[...categories]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            {canSelectPriority && (
              <div className="col-md-5">
                <label className="form-label fw-medium">Priority</label>
                <select
                  className="form-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ReportPriority)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            )}
          </div>

          <div className="mb-3">
            <label className="form-label fw-medium">Detailed Description</label>
            <textarea
              className="form-control"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the severity, landmarks, and any public hazards..."
            />
          </div>

          <div className="row g-2 mb-3 align-items-end">
            <div className="col-sm-4">
              <label className="form-label fw-medium">Latitude</label>
              <input
                type="number"
                step="any"
                className="form-control"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
              />
            </div>
            <div className="col-sm-4">
              <label className="form-label fw-medium">Longitude</label>
              <input
                type="number"
                step="any"
                className="form-control"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </div>
            <div className="col-sm-4">
              <button
                type="button"
                className="btn btn-outline-charcoal w-100"
                disabled={capturingGps}
                onClick={() => void handleCaptureGps()}
              >
                <i className="bi bi-crosshair me-1" /> {capturingGps ? 'Detecting...' : 'Use My GPS'}
              </button>
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-8">
              <label className="form-label fw-medium">Street Address / Location Description</label>
              <input
                type="text"
                className="form-control"
                required
                value={addressDescription}
                onChange={(e) => setAddressDescription(e.target.value)}
                placeholder="e.g., 142 Oxford Road, Rosebank"
              />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-medium">Ward / Area</label>
              <input
                type="text"
                className="form-control"
                value={areaOrWard}
                onChange={(e) => setAreaOrWard(e.target.value)}
                placeholder="e.g., Ward 12"
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-medium">Photographs (Max 5 files, JPEG/PNG/WEBP, 5MB each)</label>
            <input
              type="file"
              className="form-control"
              accept=".jpg,.jpeg,.png,.webp"
              multiple
              onChange={(e) => {
                const list = Array.from(e.target.files || []).slice(0, 5);
                setPhotos(list);
              }}
            />
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-charcoal" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-orange" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

