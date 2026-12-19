import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoriesApi, reportsApi } from '../../services/api';
import type { Category, ReportDetail } from '../../types/models';
import { getCategoryIcon } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  ActionButton,
  LoadingState,
  LocationMapPicker,
  PhotoPreviewGrid,
} from '../../components/common/CommonUi';
import '../../styles/pages/resident-report.css';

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

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Section A: Problem details
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);

  // Section B: Location
  const [latitude, setLatitude] = useState(-26.195246);
  const [longitude, setLongitude] = useState(28.034088);
  const [gpsStatus, setGpsStatus] = useState<'detecting' | 'detected' | 'manual'>('detecting');
  const [addressDescription, setAddressDescription] = useState('');
  const [areaOrWard, setAreaOrWard] = useState(user?.residentialArea || '');

  // Section C: Photographs
  const [photos, setPhotos] = useState<File[]>([]);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<ReportDetail | null>(null);

  useEffect(() => {
    categoriesApi
      .getAll(false)
      .then((list) => {
        setCategories(list);
        if (list.length > 0) setCategoryId(list[0].id);
      })
      .catch(() => {})
      .finally(() => setLoadingCategories(false));
  }, []);

  const captureGps = (silent = false) => {
    if (!navigator.geolocation) {
      setGpsStatus('manual');
      if (!silent) showToast('GPS Unavailable', 'Enter your location manually or adjust the map.', 'info');
      return;
    }

    setGpsStatus('detecting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setGpsStatus('detected');
        if (!silent) showToast('Location Updated', 'GPS coordinates captured.', 'success');
      },
      () => {
        setGpsStatus('manual');
        if (!silent) showToast('GPS Unavailable', 'Adjust the pin on the map or enter the address.', 'info');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setGpsStatus('detected');
      },
      () => {
        setGpsStatus('manual');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const generatedTitle = buildSuggestedTitle(
    selectedCategory?.name || '',
    addressDescription,
    description
  );
  const effectiveTitle = titleManuallyEdited ? customTitle : generatedTitle;

  const handleAddFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const incoming = Array.from(fileList).filter((f) => {
      if (f.size > 5 * 1024 * 1024) {
        showToast('File Too Large', `${f.name} exceeds 5 MB.`, 'error');
        return false;
      }
      return true;
    });
    setPhotos((prev) => [...prev, ...incoming].slice(0, 5));
  };

  const handleRemovePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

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
    setAddressDescription('');
    setPhotos([]);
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
        <h1 className="mb-0">Report an Issue</h1>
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
            onClick={() => captureGps(false)}
          >
            {gpsStatus === 'detecting' ? 'Detecting...' : 'Use My GPS'}
          </ActionButton>
        </div>
        <div className="card-body">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 small">
            <span className="text-muted">
              <i className="bi bi-geo-alt-fill me-1 fixit-accent-icon" />
              {gpsStatus === 'detected'
                ? 'GPS detected — drag pin or click map to adjust'
                : gpsStatus === 'detecting'
                ? 'Detecting your GPS location...'
                : 'Click map or drag pin to set exact location'}
            </span>
            <span className="font-monospace text-muted">
              {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </span>
          </div>

          <div className="mb-3">
            <LocationMapPicker
              latitude={latitude}
              longitude={longitude}
              interactive
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />
          </div>

          <div className="row g-3">
            <div className="col-md-8">
              <label className="form-label small fw-semibold">Street Address or Landmark *</label>
              <input
                type="text"
                className="form-control"
                required
                value={addressDescription}
                onChange={(e) => setAddressDescription(e.target.value)}
                placeholder="e.g., 142 Oxford Road, near traffic light"
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Ward / Suburb</label>
              <input
                type="text"
                className="form-control"
                value={areaOrWard}
                onChange={(e) => setAreaOrWard(e.target.value)}
                placeholder="e.g., Ward 12"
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
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="d-none"
            onChange={(e) => {
              handleAddFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            multiple
            className="d-none"
            onChange={(e) => {
              handleAddFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="d-flex flex-wrap gap-2">
            <ActionButton
              variant="outline"
              icon="bi-camera"
              disabled={photos.length >= 5}
              onClick={() => cameraInputRef.current?.click()}
            >
              Take Photo
            </ActionButton>
            <ActionButton
              variant="outline"
              icon="bi-images"
              disabled={photos.length >= 5}
              onClick={() => galleryInputRef.current?.click()}
            >
              Choose from Gallery
            </ActionButton>
          </div>

          <PhotoPreviewGrid files={photos} onRemove={handleRemovePhoto} />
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
