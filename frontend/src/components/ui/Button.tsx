import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--ws-primary)] hover:bg-[var(--ws-primary-hover)] text-white border border-transparent shadow-sm',
  secondary:
    'bg-white/65 hover:bg-white/90 text-[var(--ws-text)] border border-[var(--ws-border-strong)] shadow-xs',
  ghost:
    'bg-transparent hover:bg-white/55 text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)] border border-transparent',
  danger:
    'bg-[var(--ws-danger-text)] hover:bg-red-800 text-white border border-transparent shadow-sm',
  success:
    'bg-[var(--ws-success-text)] hover:bg-emerald-800 text-white border border-transparent shadow-sm',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'text-[12px] px-3 py-1.5',
  md: 'text-[14px] px-4 py-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-[10px] transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0"
        />
      )}
      {children}
    </button>
  );
};
