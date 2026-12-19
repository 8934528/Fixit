import React from 'react';
import { ActionButton } from './ActionButton';

export const ConfirmModal: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
      <div className="fixit-modal-dialog fixit-modal-dialog-sm">
        <div className="card-header d-flex align-items-center justify-content-between">
          <span>{title}</span>
          <button type="button" className="btn-close" aria-label="Close" onClick={onCancel} />
        </div>
        <div className="card-body">
          <p className="mb-4">{message}</p>
          <div className="d-flex justify-content-end gap-2">
            <ActionButton variant="outline" onClick={onCancel} disabled={loading}>
              Cancel
            </ActionButton>
            <ActionButton variant="orange" onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};
