import React from 'react';

export const TabList: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`flex flex-wrap items-center gap-2 border-b border-[var(--ws-border-subtle)] pb-3 ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface TabButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  count?: number;
  badgeId?: string;
  highlightBadge?: boolean;
}

export const TabButton: React.FC<TabButtonProps> = ({
  active = false,
  count,
  badgeId,
  highlightBadge = false,
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={`inline-flex items-center gap-2 text-[13px] font-medium px-3 py-1.5 rounded-[10px] border transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--ws-primary)] text-white border-[var(--ws-primary)] shadow-xs'
        : 'bg-white/65 text-[var(--ws-text-secondary)] border-[var(--ws-border-subtle)] hover:bg-white/90 hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]'
    } ${className}`}
    {...rest}
  >
    <span>{children}</span>
    {typeof count === 'number' && (
      <span
        id={badgeId}
        className={`px-2 py-0.5 rounded-[999px] text-[11px] font-mono tabular-nums ${
          active
            ? 'bg-white/20 text-white'
            : highlightBadge && count > 0
              ? 'bg-[var(--ws-warning-bg)] text-[var(--ws-warning-text)]'
              : 'bg-[var(--ws-neutral-bg)] text-[var(--ws-neutral-text)]'
        }`}
      >
        {count}
      </span>
    )}
  </button>
);
