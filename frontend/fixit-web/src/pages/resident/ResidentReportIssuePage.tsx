import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { categoriesApi, reportsApi } from '../../services/api';
import { requestDeviceGpsLocation } from '../../services/locationService';
import { useReverseGeocode } from '../../hooks/useReverseGeocode';
import type { Category, ReportDetail } from '../../types/models';
import { getCategoryIcon } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  ActionButton,
  LoadingState,
  LocationMapPicker,
  PhotoCaptureSection,
} from '../../components/common/CommonUi';
import '../../styles/pages/resident-report.css';

interface MapHandoffState {
  latitude?: number;
  longitude?: number;
  addressDescription?: string;
  areaOrWard?: string;
}

function buildSuggestedTitle(categoryName: string, address: string, description: string): string {
  const cleanAddr = address.trim().split(',')[0];
  if (categoryName && cleanAddr) {
    return `${categoryName} — ${cleanAddr}`.slice(0, 140);
  }
  const firstSentence = description.trim().split(/[.!?\n]/)[0]?.trim();
  if (categoryName && firstSentence) {
    return `${categoryName}: ${firstSentence}`.slice(0, 140);
  }
  return categoryName || '';
}

export const ResidentReportIssuePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const routerLocation = useLocation();
  const handoff = (routerLocation.state as MapHandoffState | null) ?? null;

  const hasHandoffCoords =
    typeof handoff?.latitude === 'number' &&
    typeof handoff?.longitude === 'number' &&
    Number.isFinite(handoff.latitude) &&
    Number.isFinite(handoff.longitude);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Section A: Problem details
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);

  // Section B: Location (never initialized with hardcoded/fake coordinates)
  const [latitude, setLatitude] = useState<number | null>(
    hasHandoffCoords ? Number((handoff!.latitude as number).toFixed(6)) : null
  );
  const [longitude, setLongitude] = useState<number | null>(
    hasHandoffCoords ? Number((handoff!.longitude as number).toFixed(6)) : null
  );
  const [accuracyMeters, setAccuracyMeters] = useState<number | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'detecting' | 'detected' | 'manual' | 'error'>(
    hasHandoffCoords ? 'manual' : 'idle'
  );
  const [gpsFeedback, setGpsFeedback] = useState<{ title: string; message: string; canRetry: boolean } | null>(null);
  const [addressDescription, setAddressDescription] = useState(handoff?.addressDescription ?? '');
  const [areaOrWard, setAreaOrWard] = useState(handoff?.areaOrWard ?? user?.residentialArea ?? '');

  // Section C: Photographs
  const [photos, setPhotos] = useState<File[]>([]);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<ReportDetail | null>(null);

  const reverseGeocode = useReverseGeocode((result) => {
    if (result.formattedAddress) {
      setAddressDescription(result.formattedAddress);
    }
    if (!areaOrWard.trim() && result.suburb) {
      setAreaOrWard(result.suburb);
    }
  });

  useEffect(() => {
    categoriesApi
      .getAll(false)
      .then((list) => {
        const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
        setCategories(sorted);
        if (sorted.length > 0) setCategoryId(sorted[0].id);
      })
      .catch(() => {})
      .finally(() => setLoadingCategories(false));
  }, []);

  // If navigated from Report Map with coordinates but no address yet, resolve address once
  useEffect(() => {
    if (hasHandoffCoords && !handoff?.addressDescription && latitude !== null && longitude !== null) {
      reverseGeocode.trigger(latitude, longitude, { immediate: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUseMyGps = async () => {
    setGpsStatus('detecting');
    setGpsFeedback(null);

    const result = await requestDeviceGpsLocation();
    if (result.ok) {
      setLatitude(result.latitude);
      setLongitude(result.longitude);
      setAccuracyMeters(result.accuracyMeters);
      setGpsStatus('detected');
      setGpsFeedback(null);
      showToast('GPS Location Detected', 'Map pin moved to your current location.', 'success');
      reverseGeocode.trigger(result.latitude, result.longitude, { immediate: true });
      return;
    }

    setGpsStatus(latitude !== null && longitude !== null ? 'manual' : 'error');
    setGpsFeedback({
      title: result.title,
      message: result.message,
      canRetry: result.status === 'timeout' || result.status === 'unavailable' || result.status === 'permission_denied',
    });
    showToast(result.title, result.message, result.status === 'permission_denied' ? 'error' : 'info');
  };

  const handleMapPinChange = (lat: number, lng: number) => {
    setLatitude(lat);
    setLongitude(lng);
    setAccuracyMeters(undefined);
    setGpsStatus('manual');
    setGpsFeedback(null);
    reverseGeocode.trigger(lat, lng);
  };

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const generatedTitle = buildSuggestedTitle(
    selectedCategory?.name || '',
    addressDescription,
    description
  );
  const effectiveTitle = titleManuallyEdited ? customTitle : generatedTitle;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      showToast('Select Category', 'Please choose an issue category.', 'error');
      return;
    }
    if (!description.trim()) {
      showToast('Add Description', 'Please enter a short description of the problem.', 'error');
      return;
    }
    if (latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      showToast(
        'Select Map Location',
        'Please click Use My GPS or place a pin on the map to set the issue location.',
        'error'
      );
      return;
    }
    if (!addressDescription.trim()) {
      showToast('Add Location', 'Please enter a street address or landmark.', 'error');
      return;
    }

    const finalTitle = (effectiveTitle || selectedCategory?.name || 'Community Issue').trim();

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('Title', finalTitle);
      fd.append('Description', description.trim());
      fd.append('CategoryId', categoryId);
      fd.append('Latitude', String(latitude));
      fd.append('Longitude', String(longitude));
      fd.append('AddressDescription', addressDescription.trim());
      if (areaOrWard.trim()) fd.append('AreaOrWard', areaOrWard.trim());
      if (user?.wardId) fd.append('WardId', user.wardId);
      if (user?.townOrSuburb) fd.append('TownOrSuburb', user.townOrSuburb);
      fd.append('ClientSubmissionKey', `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      photos.forEach((p) => fd.append('Photos', p));

      const created = await reportsApi.createMultipart(fd);
      setSubmittedReport(created);
      showToast('Report Submitted', `Reference ${created.referenceNumber} created.`, 'success');
    } catch (err) {
      showToast(
        'Submission Failed',
        err instanceof Error ? err.message : 'Unable to submit report.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedReport(null);
    setDescription('');
    setCustomTitle('');
    setTitleManuallyEdited(false);
    setLatitude(null);
    setLongitude(null);
    setAccuracyMeters(undefined);
    setGpsStatus('idle');
    setGpsFeedback(null);
    setAddressDescription('');
    setPhotos([]);
    reverseGeocode.reset();
  };

  if (submittedReport) {
    return (
      <div className="card report-confirmation-card p-4">
        <div className="mb-3">
          <i className="bi bi-check-circle-fill fs-1 fixit-accent-icon" />
        </div>
        <h1 className="h4 mb-2">Report Submitted</h1>
        <p className="text-muted small mb-3">Keep your reference number to track progress.</p>
        <div className="mb-4">
          <span className="report-confirmation-ref">{submittedReport.referenceNumber}</span>
        </div>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <Link to={`/reports/${submittedReport.id}`} className="btn btn-orange">
            <i className="bi bi-eye me-1" /> View Report
          </Link>
          <Link to="/resident/reports" className="btn btn-outline-charcoal">
            My Reports
          </Link>
          <ActionButton variant="outline" onClick={handleReset}>
            Report Another Issue
          </ActionButton>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="fixit-page-header">
        <div>
          <h1 className="mb-0">Report an Issue</h1>
          <div className="small text-muted mt-1">
            {user?.municipalityName ? (
              <>
                <i className="bi bi-building me-1 fixit-accent-icon" />
                Submitting to <strong>{user.municipalityName}</strong>
                {user.wardName ? ` · ${user.wardName}` : ''}
              </>
            ) : (
              <span className="text-warning-emphasis">
                <i className="bi bi-exclamation-triangle me-1" />
                Your municipality is pending verification — this report will be routed to central review.
              </span>
            )}
          </div>
        </div>
        <Link to="/resident" className="btn btn-sm btn-outline-charcoal">
          <i className="bi bi-arrow-left me-1" /> Back
        </Link>
      </div>

      {/* SECTION A: Problem Details */}
      <section className="report-section-card">
        <div className="report-section-header">
          <span className="report-section-step">A</span>
          <h2 className="h6 mb-0">Problem Details</h2>
        </div>
        <div className="card-body">
          <label className="form-label small fw-semibold mb-2">Select Issue Category *</label>
          {loadingCategories ? (
            <LoadingState message="Loading categories..." />
          ) : (
            <div className="row g-2 mb-3">
              {categories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <div key={cat.id} className="col-6 col-md-4 col-lg-3">
                    <button
                      type="button"
                      className={`category-card-btn ${selected ? 'selected' : ''}`}
                      onClick={() => setCategoryId(cat.id)}
                    >
                      <span className="category-card-icon">
                        <i className={`bi ${getCategoryIcon(cat.code, cat.name)}`} />
                      </span>
                      <span className="small lh-sm">{cat.name}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mb-3">
            <label className="form-label small fw-semibold">Short Description *</label>
            <textarea
              className="form-control"
              rows={3}
              required
              maxLength={3000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe the problem and any hazards..."
            />
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center">
              <label className="form-label small fw-semibold mb-1">
                Report Title (auto-generated, editable)
              </label>
              {titleManuallyEdited && (
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none"
                  onClick={() => {
                    setTitleManuallyEdited(false);
                    setCustomTitle('');
                  }}
                >
                  Reset auto-title
                </button>
              )}
            </div>
            <input
              type="text"
              className="form-control"
              maxLength={160}
              value={effectiveTitle}
              onChange={(e) => {
                setCustomTitle(e.target.value);
                setTitleManuallyEdited(true);
              }}
              placeholder="Generated automatically from category & location"
            />
          </div>
        </div>
      </section>

      {/* SECTION B: Location */}
      <section className="report-section-card">
        <div className="report-section-header justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <span className="report-section-step">B</span>
            <h2 className="h6 mb-0">Location</h2>
          </div>
          <ActionButton
            variant="outline"
            size="sm"
            icon="bi-crosshair"
            loading={gpsStatus === 'detecting'}
            loadingLabel="Detecting GPS..."
            onClick={() => void handleUseMyGps()}
          >
            Use My GPS
          </ActionButton>
        </div>
        <div className="card-body">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 small">
            <span className="text-muted">
              <i className="bi bi-geo-alt-fill me-1 fixit-accent-icon" />
              {gpsStatus === 'detecting'
                ? 'Requesting your real GPS location...'
                : gpsStatus === 'detected'
                ? `GPS location detected${accuracyMeters ? ` (±${accuracyMeters} m)` : ''} — drag pin or click map to fine-tune`
                : latitude !== null && longitude !== null
                ? 'Pin placed — drag pin or click map to adjust'
                : 'Click Use My GPS or click the map to place a pin'}
            </span>
            <span className="font-monospace text-muted">
              {latitude !== null && longitude !== null
                ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
                : 'No coordinates selected'}
            </span>
          </div>

          {gpsFeedback && (
            <div className="alert alert-warning py-2 px-3 small d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <strong>{gpsFeedback.title}:</strong> {gpsFeedback.message}
              </div>
              {gpsFeedback.canRetry && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-charcoal"
                  onClick={() => void handleUseMyGps()}
                >
                  <i className="bi bi-arrow-clockwise me-1" /> Retry GPS
                </button>
              )}
            </div>
          )}

          <div className="mb-3">
            <LocationMapPicker
              latitude={latitude}
              longitude={longitude}
              accuracyMeters={accuracyMeters}
              interactive
              onChange={handleMapPinChange}
            />
          </div>

          <div className="row g-3">
            <div className="col-md-8">
              <div className="d-flex justify-content-between align-items-center">
                <label className="form-label small fw-semibold mb-1">
                  Street Address or Landmark *
                </label>
                {reverseGeocode.resolving && (
                  <span className="small text-muted">
                    <span className="spinner-border spinner-border-sm me-1" style={{ width: '0.75rem', height: '0.75rem' }} />
                    Detecting address...
                  </span>
                )}
              </div>
              <input
                type="text"
                className="form-control"
                required
                value={addressDescription}
                onChange={(e) => setAddressDescription(e.target.value)}
                placeholder="Auto-filled from map pin, or type street address / landmark"
              />
              {reverseGeocode.error && (
                <div className="form-text text-warning-emphasis">{reverseGeocode.error}</div>
              )}
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold mb-1">Ward / Suburb</label>
              <input
                type="text"
                className="form-control"
                value={areaOrWard}
                onChange={(e) => setAreaOrWard(e.target.value)}
                placeholder="e.g., Ward 12 or Suburb"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION C: Photographs */}
      <section className="report-section-card">
        <div className="report-section-header justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <span className="report-section-step">C</span>
            <h2 className="h6 mb-0">Photographs</h2>
          </div>
          <span className="small text-muted">{photos.length} / 5</span>
        </div>
        <div className="card-body">
          <PhotoCaptureSection photos={photos} onChange={setPhotos} />
        </div>
      </section>

      {/* Single Clear Submit Action */}
      <div className="d-flex justify-content-end">
        <ActionButton
          type="submit"
          variant="orange"
          size="lg"
          icon="bi-send-check"
          loading={submitting}
          loadingLabel="Submitting..."
          className="px-4 w-100 w-sm-auto"
        >
          Submit Report
        </ActionButton>
      </div>
    </form>
  );
};
