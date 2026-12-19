import React, { useEffect, useMemo, useState } from 'react';
import type { ReportPhoto } from '../../types/models';
import { reportsApi } from '../../services/api';

export const AuthPhoto: React.FC<{
  downloadUrl: string;
  alt: string;
  className?: string;
  onClick?: (blobUrl: string) => void;
}> = ({ downloadUrl, alt, className = 'fixit-photo-thumb', onClick }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl = '';

    reportsApi
      .fetchPhotoBlobUrl(downloadUrl)
      .then((url) => {
        if (active) {
          createdUrl = url;
          setBlobUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [downloadUrl]);

  if (failed) {
    return (
      <div className="d-flex align-items-center justify-content-center bg-light border rounded p-3 text-muted small">
        <i className="bi bi-image me-2" /> Unavailable
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="d-flex align-items-center justify-content-center bg-light border rounded p-3 text-muted small">
        <span className="spinner-border spinner-border-sm me-2" /> Loading...
      </div>
    );
  }

  return (
    <img
      src={blobUrl}
      alt={alt}
      loading="lazy"
      className={className}
      onClick={onClick ? () => onClick(blobUrl) : undefined}
    />
  );
};

export const PhotoPreviewGrid: React.FC<{
  files: File[];
  onRemove: (index: number) => void;
}> = ({ files, onRemove }) => {
  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  if (files.length === 0) return null;

  return (
    <div className="row g-2 mt-2">
      {previews.map((item, idx) => (
        <div key={`${item.file.name}-${idx}`} className="col-6 col-sm-4 col-md-3">
          <div className="fixit-photo-preview-card p-1">
            <img
              src={item.url}
              alt={item.file.name}
              className="w-100 rounded"
              style={{ height: '100px', objectFit: 'cover' }}
            />
            <button
              type="button"
              className="btn btn-charcoal fixit-photo-remove-btn"
              onClick={() => onRemove(idx)}
              aria-label={`Remove ${item.file.name}`}
              title="Remove photo"
            >
              <i className="bi bi-x" />
            </button>
            <div className="small text-muted text-truncate px-1 pt-1">{item.file.name}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const ReportPhotoGallery: React.FC<{ photos: ReportPhoto[] }> = ({ photos }) => {
  const [lightbox, setLightbox] = useState<{ downloadUrl: string; caption: string } | null>(null);

  if (photos.length === 0) {
    return <p className="text-muted small mb-0">No photographs uploaded yet.</p>;
  }

  return (
    <>
      <div className="row g-3">
        {photos.map((photo) => (
          <div key={photo.id} className="col-6 col-md-4">
            <div className="card h-100 p-2">
              <AuthPhoto
                downloadUrl={photo.thumbnailUrl || photo.downloadUrl}
                alt={photo.caption || photo.originalFileName}
                className="fixit-photo-thumb mb-2"
                onClick={() =>
                  setLightbox({
                    downloadUrl: photo.downloadUrl,
                    caption: photo.caption || `${photo.photoType} — ${photo.originalFileName}`,
                  })
                }
              />
              <div className="d-flex justify-content-between align-items-center gap-1">
                <span className="fixit-badge fixit-badge-neutral">{photo.photoType}</span>
                <span className="small text-muted">
                  {Math.max(1, Math.round(photo.fileSizeBytes / 1024))} KB
                </span>
              </div>
              {photo.caption && (
                <div className="small mt-1 text-truncate" title={photo.caption}>
                  {photo.caption}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {lightbox && (
        <div
          className="fixit-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <div
            className="fixit-modal-dialog p-3 text-center"
            style={{ maxWidth: '820px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="small fw-semibold text-truncate">{lightbox.caption}</span>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setLightbox(null)}
              />
            </div>
            <AuthPhoto
              downloadUrl={lightbox.downloadUrl}
              alt={lightbox.caption}
              className="fixit-lightbox-img"
            />
          </div>
        </div>
      )}
    </>
  );
};
