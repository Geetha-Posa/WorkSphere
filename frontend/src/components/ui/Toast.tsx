import React from 'react';

export interface ToastProps {
  id?: string;
  tone?: 'success' | 'info';
  onDismiss?: () => void;
  children: React.ReactNode;
}

export const Toast: React.FC<ToastProps> = ({ id, tone = 'success', onDismiss, children }) => {
  const toneClasses =
    tone === 'success'
      ? 'bg-[var(--ws-success-bg)] border-[var(--ws-success-border)] text-[var(--ws-success-text)]'
      : 'bg-[var(--ws-info-bg)] border-[var(--ws-info-border)] text-[var(--ws-info-text)]';

  return (
    <div
      id={id}
      role="status"
      className={`p-3 border rounded-[10px] text-[13px] font-medium flex items-center justify-between gap-3 shadow-xs ${toneClasses}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {tone === 'success' ? (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )}
        <span>{children}</span>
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
