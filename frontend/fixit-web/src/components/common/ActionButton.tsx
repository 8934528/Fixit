import React from 'react';

export type ButtonVariant = 'orange' | 'charcoal' | 'outline' | 'soft-orange';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  loading?: boolean;
  loadingLabel?: string;
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = 'orange',
  size = 'md',
  icon,
  loading = false,
  loadingLabel,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}) => {
  const variantClass =
    variant === 'orange'
      ? 'btn-orange'
      : variant === 'charcoal'
      ? 'btn-charcoal'
      : variant === 'soft-orange'
      ? 'btn-soft-orange'
      : 'btn-outline-charcoal';

  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';

  return (
    <button
      type={type}
      className={`btn ${variantClass} ${sizeClass} d-inline-flex align-items-center justify-content-center gap-1 ${className}`.trim()}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <>
          <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
          <span>{loadingLabel || children}</span>
        </>
      ) : (
        <>
          {icon && <i className={`bi ${icon}`} />}
          <span>{children}</span>
        </>
      )}
    </button>
  );
};
