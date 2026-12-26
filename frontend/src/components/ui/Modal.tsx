import React from 'react';

export interface ModalProps {
  id?: string;
  title?: string;
  children: React.ReactNode;
  actions: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ id, title, children, actions }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div aria-hidden="true" className="fixed inset-0 ws-glass-overlay" />
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      className="relative z-10 w-full max-w-md ws-glass-strong border border-[var(--ws-glass-border)] rounded-[16px] shadow-[var(--ws-shadow-overlay)] p-6 space-y-4"
    >
      {title && <h3 className="text-[16px] font-semibold text-[var(--ws-text)]">{title}</h3>}
      <div className="text-[14px] text-[var(--ws-text-secondary)]">{children}</div>
      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[var(--ws-border-subtle)]">
        {actions}
      </div>
    </div>
  </div>
);
