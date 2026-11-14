import React, { createContext, useCallback, useContext, useState } from 'react';

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastMessage {
  id: number;
  title: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (title: string, message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((title: string, message: string, variant: ToastVariant = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, title, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="toast-container position-fixed bottom-0 end-0 p-3"
        style={{ zIndex: 1090 }}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="toast show mb-2 card"
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
            style={{
              minWidth: '300px',
              borderLeft:
                t.variant === 'error'
                  ? '4px solid #252B2B'
                  : '4px solid #E88B32',
            }}
          >
            <div className="toast-header bg-white border-bottom">
              <i
                className={`bi ${
                  t.variant === 'success'
                    ? 'bi-check-circle-fill'
                    : t.variant === 'error'
                    ? 'bi-exclamation-triangle-fill'
                    : 'bi-info-circle-fill'
                } me-2`}
                style={{ color: t.variant === 'error' ? '#252B2B' : '#E88B32' }}
              />
              <strong className="me-auto text-dark">{t.title}</strong>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => dismiss(t.id)}
              />
            </div>
            <div className="toast-body text-dark">{t.message}</div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

