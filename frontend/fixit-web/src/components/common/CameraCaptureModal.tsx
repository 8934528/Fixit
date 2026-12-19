import React, { useCallback, useEffect, useRef, useState } from 'react';

type CameraErrorKind = 'permission_denied' | 'unavailable' | 'in_use' | 'unsupported' | 'insecure_context';

interface CameraErrorState {
  kind: CameraErrorKind;
  title: string;
  message: string;
}

export const CameraCaptureModal: React.FC<{
  isOpen: boolean;
  onCapture: (file: File) => void;
  onClose: () => void;
}> = ({ isOpen, onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<CameraErrorState | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearCaptured = useCallback(() => {
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
    }
    setCapturedPreviewUrl(null);
    setCapturedFile(null);
  }, [capturedPreviewUrl]);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      stopStream();
      setCameraError(null);
      setStarting(true);

      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        setStarting(false);
        setCameraError({
          kind: 'insecure_context',
          title: 'Secure Connection Required',
          message:
            'Camera access requires HTTPS (or localhost). Open Fixit over HTTPS to take photographs with your camera.',
        });
        return;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setStarting(false);
        setCameraError({
          kind: 'unsupported',
          title: 'Camera Unsupported',
          message:
            'This browser or device does not support live camera capture. Use a supported browser or choose an existing photo from your gallery.',
        });
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: requestedFacing },
              width: { ideal: 1600 },
              height: { ideal: 1200 },
            },
            audio: false,
          });
        } catch (err) {
          // If facingMode constraint is not satisfiable (e.g., desktop webcam), fall back to any camera
          if (err instanceof DOMException && (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError')) {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw err;
          }
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setCameraError({
            kind: 'permission_denied',
            title: 'Camera Permission Denied',
            message:
              'Camera access was denied. Please allow camera permission in your browser settings and click Retry.',
          });
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError({
            kind: 'unavailable',
            title: 'No Camera Found',
            message:
              'No camera device was detected on this device. Connect or enable a camera, or use Choose from Gallery instead.',
          });
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError({
            kind: 'in_use',
            title: 'Camera Unavailable',
            message:
              'Your camera appears to be in use by another application. Close other apps using the camera and retry.',
          });
        } else {
          setCameraError({
            kind: 'unavailable',
            title: 'Camera Unavailable',
            message:
              'Unable to start the camera. Check device camera permissions and try again.',
          });
        }
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }

    let cancelled = false;
    if (!capturedPreviewUrl) {
      void Promise.resolve().then(() => {
        if (!cancelled) {
          void startCamera(facingMode);
        }
      });
    }

    return () => {
      cancelled = true;
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, facingMode]);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const file = new File([blob], `fixit-camera-${stamp}.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });
        const previewUrl = URL.createObjectURL(blob);
        stopStream();
        setCapturedFile(file);
        setCapturedPreviewUrl(previewUrl);
      },
      'image/jpeg',
      0.88
    );
  };

  const handleRetake = () => {
    clearCaptured();
    void startCamera(facingMode);
  };

  const handleUsePhoto = () => {
    if (!capturedFile) return;
    const fileToSend = capturedFile;
    clearCaptured();
    stopStream();
    onCapture(fileToSend);
    onClose();
  };

  const handleClose = () => {
    clearCaptured();
    stopStream();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixit-modal-backdrop" role="dialog" aria-modal="true" aria-label="Take a Photo">
      <div className="fixit-modal-dialog" style={{ maxWidth: '580px' }}>
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>
            <i className="bi bi-camera me-2" style={{ color: '#E88B32' }} />
            Take a Photo
          </span>
          <button type="button" className="btn-close" aria-label="Close" onClick={handleClose} />
        </div>

        <div className="card-body">
          <canvas ref={canvasRef} className="d-none" />

          {cameraError ? (
            <div className="text-center py-3">
              <i className="bi bi-camera-video-off fs-1 text-muted d-block mb-2" />
              <div className="fw-semibold mb-1">{cameraError.title}</div>
              <p className="small text-muted mb-3">{cameraError.message}</p>
              <div className="d-flex justify-content-center gap-2">
                {(cameraError.kind === 'permission_denied' ||
                  cameraError.kind === 'in_use' ||
                  cameraError.kind === 'unavailable') && (
                  <button
                    type="button"
                    className="btn btn-orange btn-sm"
                    onClick={() => void startCamera(facingMode)}
                  >
                    <i className="bi bi-arrow-clockwise me-1" /> Retry Camera
                  </button>
                )}
                <button type="button" className="btn btn-outline-charcoal btn-sm" onClick={handleClose}>
                  Close
                </button>
              </div>
            </div>
          ) : capturedPreviewUrl ? (
            <div>
              <div className="mb-3 text-center bg-dark rounded overflow-hidden">
                <img
                  src={capturedPreviewUrl}
                  alt="Captured photograph preview"
                  className="img-fluid"
                  style={{ maxHeight: '360px', objectFit: 'contain' }}
                />
              </div>
              <div className="d-flex justify-content-between gap-2">
                <button type="button" className="btn btn-outline-charcoal" onClick={handleRetake}>
                  <i className="bi bi-arrow-counterclockwise me-1" /> Retake
                </button>
                <button type="button" className="btn btn-orange" onClick={handleUsePhoto}>
                  <i className="bi bi-check-lg me-1" /> Use Photo
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div
                className="position-relative bg-dark rounded overflow-hidden mb-3 d-flex align-items-center justify-content-center"
                style={{ minHeight: '280px', maxHeight: '380px' }}
              >
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-100"
                  style={{ maxHeight: '380px', objectFit: 'cover' }}
                />
                {starting && (
                  <div className="position-absolute text-white small d-flex align-items-center gap-2">
                    <span className="spinner-border spinner-border-sm" />
                    Requesting camera access...
                  </div>
                )}
              </div>

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal btn-sm"
                  disabled={starting}
                  onClick={() =>
                    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                  }
                >
                  <i className="bi bi-arrow-repeat me-1" /> Switch Camera
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-outline-charcoal" onClick={handleClose}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-orange"
                    disabled={starting}
                    onClick={handleCaptureFrame}
                  >
                    <i className="bi bi-camera-fill me-1" /> Capture Photo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
