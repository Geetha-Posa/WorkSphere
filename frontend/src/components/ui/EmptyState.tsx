import React from 'react';

export interface EmptyStateProps {
  id?: string;
  icon?: React.ReactNode;
  title: string;
  description?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ id, icon, title, description }) => (
  <div
    id={id}
    className="py-12 px-4 text-center bg-[var(--ws-surface-subtle)] rounded-[12px] border border-dashed border-[var(--ws-border-strong)] flex flex-col items-center justify-center gap-2"
  >
    {icon && <div className="text-[var(--ws-text-muted)]">{icon}</div>}
    <p className="text-[14px] font-medium text-[var(--ws-text)]">{title}</p>
    {description && <p className="text-[12px] text-[var(--ws-text-muted)] max-w-md">{description}</p>}
  </div>
);
