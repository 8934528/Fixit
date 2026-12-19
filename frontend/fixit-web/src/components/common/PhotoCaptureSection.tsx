import React, { useRef, useState } from 'react';
import { ActionButton } from './ActionButton';
import { CameraCaptureModal } from './CameraCaptureModal';
import { PhotoPreviewGrid } from './PhotoGallery';
import { useToast } from '../../contexts/ToastContext';

const MAX_PHOTOS = 5;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

function isSupportedImageFile(file: File): boolean {
  if (file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export const PhotoCaptureSection: React.FC<{
  photos: File[];
  onChange: (next: File[]) => void;
  maxPhotos?: number;
}> = ({ photos, onChange, maxPhotos = MAX_PHOTOS }) => {
  const { showToast } = useToast();
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  const addValidatedFiles = (incomingList: File[]) => {
    if (incomingList.length === 0) return;

    const remainingSlots = Math.max(0, maxPhotos - photos.length);
    if (remainingSlots === 0) {
      showToast('Photo Limit Reached', `You can attach up to ${maxPhotos} photographs per report.`, 'info');
      return;
    }

    const accepted: File[] = [];
    for (const file of incomingList) {
      if (!isSupportedImageFile(file)) {
        showToast(
          'Unsupported Format',
          `${file.name} is not a supported image. Please use JPEG, PNG, or WEBP.`,
          'error'
        );
        continue;
      }
      if (file.size === 0) {
        showToast('Empty File', `${file.name} is empty and could not be added.`, 'error');
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        showToast('File Too Large', `${file.name} exceeds the 5 MB maximum file size.`, 'error');
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length === 0) return;

    if (accepted.length > remainingSlots) {
      showToast(
        'Photo Limit Applied',
        `Only ${remainingSlots} more photograph(s) could be added (maximum ${maxPhotos}).`,
        'info'
      );
    }

    onChange([...photos, ...accepted.slice(0, remainingSlots)]);
  };

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) {
      // User cancelled gallery picker — keep existing photos untouched without error
      return;
    }
    addValidatedFiles(files);
  };

  const handleRemove = (index: number) => {
    onChange(photos.filter((_, i) => i !== index));
  };

  return (
    <>
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        className="d-none"
        onChange={handleGalleryChange}
      />

      <div className="d-flex flex-wrap gap-2">
        <ActionButton
          variant="outline"
          icon="bi-camera"
          disabled={photos.length >= maxPhotos}
          onClick={() => setCameraModalOpen(true)}
        >
          Take a Photo
        </ActionButton>
        <ActionButton
          variant="outline"
          icon="bi-images"
          disabled={photos.length >= maxPhotos}
          onClick={() => galleryInputRef.current?.click()}
        >
          Choose from Gallery
        </ActionButton>
      </div>

      <div className="small text-muted mt-2">
        JPEG, PNG, or WEBP · up to 5 MB each · maximum {maxPhotos} photographs. Photos are uploaded only when you submit the report.
      </div>

      <PhotoPreviewGrid files={photos} onRemove={handleRemove} />

      <CameraCaptureModal
        isOpen={cameraModalOpen}
        onCapture={(file) => addValidatedFiles([file])}
        onClose={() => setCameraModalOpen(false)}
      />
    </>
  );
};
