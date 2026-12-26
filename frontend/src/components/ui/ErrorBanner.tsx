import React from 'react';

export interface ErrorBannerProps {
  id?: string;
  tone?: 'danger' | 'warning';
  onDismiss?: () => void;
  children: React.ReactNode;
  className?: string;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  id,
  tone = 'danger',
  onDismiss,
  children,
  className = '',
}) => {
  const toneClasses =
    tone === 'warning'
      ? 'bg-[var(--ws-warning-bg)] border-[var(--ws-warning-border)] text-[var(--ws-warning-text)]'
      : 'bg-[var(--ws-danger-bg)] border-[var(--ws-danger-border)] text-[var(--ws-danger-text)]';

  return (
    <div
      id={id}
      role="alert"
      className={`p-3 border rounded-[10px] text-[13px] flex items-start justify-between gap-2.5 shadow-xs ${toneClasses} ${className}`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div className="min-w-0">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-[12px] font-medium underline hover:no-underline cursor-pointer shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
};
