import React from 'react';

export interface DrawerProps {
  id?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onClose: () => void;
  closeButtonId?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  id,
  title,
  subtitle,
  onClose,
  closeButtonId,
  headerActions,
  children,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
    <div
      aria-hidden="true"
      onClick={onClose}
      className="fixed inset-0 ws-glass-overlay ws-glass-overlay-enter"
    />
    <section
      id={id}
      role="dialog"
      aria-modal="true"
      className="relative z-10 ws-rect-modal flex flex-col overflow-hidden bg-white text-[#111827]"
    >
      <div className="px-6 py-4 border-b border-slate-200 bg-white flex flex-wrap items-start justify-between gap-3 shrink-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] leading-[1.5] font-semibold text-[#111827] tracking-tight break-words">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[14px] leading-[1.5] text-[#4B5563] mt-0.5 break-words">
              {subtitle}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {headerActions}
          <button
            type="button"
            id={closeButtonId}
            onClick={onClose}
            className="text-[13px] leading-[1.5] font-medium text-[#111827] hover:text-[var(--ws-primary)] border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 rounded-[10px] cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      <div className="flex-auto min-h-0 overflow-y-auto overflow-x-hidden p-6 space-y-4 bg-white text-[15px] leading-[1.5] text-[#111827] [&_label]:text-[13px] [&_label]:leading-[1.5] [&_label]:text-[#4B5563]">
        {children}
      </div>
    </section>
  </div>
);
