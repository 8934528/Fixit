import React, { useCallback, useEffect, useState } from 'react';
import { municipalitiesApi } from '../../services/api';
import {
  PROVINCE_LABELS,
  type Municipality,
  type MunicipalitySuggestion,
  type MunicipalitySuggestionStatus,
  type MunicipalityType,
} from '../../types/models';
import { EmptyState, LoadingState } from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';

export const MunicipalitySuggestionsPage: React.FC = () => {
  const { showToast } = useToast();
  const [suggestions, setSuggestions] = useState<MunicipalitySuggestion[]>([]);
  const [statusFilter, setStatusFilter] = useState<MunicipalitySuggestionStatus | ''>('Pending');
  const [loading, setLoading] = useState(true);

  // Review Modal
  const [reviewing, setReviewing] = useState<MunicipalitySuggestion | null>(null);
  const [provinceMunicipalities, setProvinceMunicipalities] = useState<Municipality[]>([]);
  const [decision, setDecision] = useState<MunicipalitySuggestionStatus>('Merged');
  const [targetMunicipalityId, setTargetMunicipalityId] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<MunicipalityType>('Local');
  const [newDistrictId, setNewDistrictId] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [linkPendingReports, setLinkPendingReports] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadSuggestions = useCallback(() => {
    municipalitiesApi
      .getSuggestions(statusFilter)
      .then(setSuggestions)
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load suggestions', 'error')
      )
      .finally(() => setLoading(false));
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  const openReview = async (s: MunicipalitySuggestion) => {
    setReviewing(s);
    setDecision('Merged');
    setTargetMunicipalityId('');
    setNewCode('');
    setNewName(s.suggestedName);
    setNewType(s.municipalityType || 'Local');
    setNewDistrictId('');
    setReviewNotes('');
    setLinkPendingReports(true);
    try {
      const list = await municipalitiesApi.getAll({ province: s.province });
      setProvinceMunicipalities(list);
    } catch {
      setProvinceMunicipalities([]);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    setSubmitting(true);
    try {
      await municipalitiesApi.reviewSuggestion(reviewing.id, {
        decision,
        targetMunicipalityId:
          decision === 'Merged' || (decision === 'Approved' && targetMunicipalityId)
            ? targetMunicipalityId || undefined
            : undefined,
        newMunicipalityCode:
          decision === 'Approved' && !targetMunicipalityId ? newCode.trim().toUpperCase() : undefined,
        newMunicipalityName:
          decision === 'Approved' && !targetMunicipalityId ? newName.trim() : undefined,
        newMunicipalityType:
          decision === 'Approved' && !targetMunicipalityId ? newType : undefined,
        newDistrictMunicipalityId:
          decision === 'Approved' && !targetMunicipalityId && newType === 'Local'
            ? newDistrictId || undefined
            : undefined,
        reviewNotes: reviewNotes.trim() || undefined,
        linkPendingReports,
      });
      showToast('Suggestion Reviewed', `Suggestion marked as ${decision}.`, 'success');
      setReviewing(null);
      loadSuggestions();
    } catch (err) {
      showToast('Review Failed', err instanceof Error ? err.message : 'Error reviewing suggestion', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">Municipality Suggestions</h1>
          <p className="text-muted small mb-0">
            Review resident submissions for unlisted municipalities and link verified residents to the correct municipality.
          </p>
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: '200px' }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as MunicipalitySuggestionStatus | '')}
        >
          <option value="Pending">Pending Review</option>
          <option value="Approved">Approved</option>
          <option value="Merged">Merged</option>
          <option value="Rejected">Rejected</option>
          <option value="">All Suggestions</option>
        </select>
      </div>

      {loading ? (
        <LoadingState message="Loading municipality suggestions..." />
      ) : suggestions.length === 0 ? (
        <EmptyState
          icon="bi-lightbulb"
          title="No Suggestions"
          description="There are no municipality suggestions matching the selected status."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Suggested Name</th>
                  <th>Province</th>
                  <th>Submitted By</th>
                  <th>Status</th>
                  <th>Resolved Municipality</th>
                  <th className="text-end pe-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map((s) => (
                  <tr key={s.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{s.suggestedName}</div>
                      <div className="small text-muted">
                        {new Date(s.createdAtUtc).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="small">{PROVINCE_LABELS[s.province]}</td>
                    <td className="small">
                      <div className="fw-medium">{s.submittedByName}</div>
                      <div className="text-muted">{s.submittedByEmail}</div>
                    </td>
                    <td>
                      <span
                        className={`fixit-badge ${
                          s.status === 'Pending'
                            ? 'fixit-badge-soft-orange'
                            : s.status === 'Rejected'
                            ? 'fixit-badge-muted'
                            : 'fixit-badge-charcoal'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="small">{s.approvedMunicipalityName || '—'}</td>
                    <td className="text-end pe-3">
                      {s.status === 'Pending' ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-orange"
                          onClick={() => openReview(s)}
                        >
                          Review
                        </button>
                      ) : (
                        <span className="small text-muted">
                          {s.reviewedByAdminName || 'Reviewed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reviewing && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Review Suggestion — {reviewing.suggestedName}</span>
              <button type="button" className="btn-close" onClick={() => setReviewing(null)} />
            </div>
            <form onSubmit={handleReviewSubmit} className="card-body">
              <div className="small text-muted mb-3">
                Province: <strong>{PROVINCE_LABELS[reviewing.province]}</strong> · Submitted by{' '}
                <strong>{reviewing.submittedByName}</strong> ({reviewing.submittedByEmail})
              </div>

              <div className="mb-3">
                <label className="form-label fw-medium">Decision *</label>
                <select
                  className="form-select"
                  value={decision}
                  onChange={(e) => setDecision(e.target.value as MunicipalitySuggestionStatus)}
                >
                  <option value="Merged">Link / Merge into Existing Official Municipality</option>
                  <option value="Approved">Approve &amp; Create New Official Municipality</option>
                  <option value="Rejected">Reject Suggestion</option>
                </select>
              </div>

              {decision === 'Merged' && (
                <div className="mb-3">
                  <label className="form-label fw-medium">Official Municipality *</label>
                  <select
                    className="form-select"
                    required
                    value={targetMunicipalityId}
                    onChange={(e) => setTargetMunicipalityId(e.target.value)}
                  >
                    <option value="">-- Select Official Municipality --</option>
                    {provinceMunicipalities.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.officialCode}) — {m.type}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {decision === 'Approved' && (
                <>
                  <div className="row g-2 mb-3">
                    <div className="col-md-8">
                      <label className="form-label fw-medium">New Municipality Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-medium">Official Code *</label>
                      <input
                        type="text"
                        className="form-control font-monospace"
                        required
                        value={newCode}
                        onChange={(e) => setNewCode(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-medium">Type *</label>
                      <select
                        className="form-select"
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as MunicipalityType)}
                      >
                        <option value="District">District</option>
                        <option value="Local">Local</option>
                      </select>
                    </div>
                    {newType === 'Local' && (
                      <div className="col-md-6">
                        <label className="form-label fw-medium">District Municipality *</label>
                        <select
                          className="form-select"
                          required
                          value={newDistrictId}
                          onChange={(e) => setNewDistrictId(e.target.value)}
                        >
                          <option value="">-- Select District --</option>
                          {provinceMunicipalities
                            .filter((m) => m.type === 'District')
                            .map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.officialCode})
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </div>
                </>
              )}

              {decision !== 'Rejected' && (
                <div className="form-check mb-3">
                  <input
                    id="linkPendingReportsCheck"
                    type="checkbox"
                    className="form-check-input"
                    checked={linkPendingReports}
                    onChange={(e) => setLinkPendingReports(e.target.checked)}
                  />
                  <label htmlFor="linkPendingReportsCheck" className="form-check-label small">
                    Also link the resident&apos;s pending central-review reports to this municipality
                  </label>
                </div>
              )}

              <div className="mb-3">
                <label className="form-label fw-medium">Review Notes</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Optional notes recorded in audit log and notification..."
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setReviewing(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Submit Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
