import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-[10px] bg-slate-200/75 ${className}`} />
);

export const TableSkeleton: React.FC<{ id?: string; rows?: number; cols?: number; label?: string }> = ({
  id,
  rows = 4,
  cols = 4,
  label = 'Loading...',
}) => (
  <div id={id} className="space-y-3 py-2" aria-busy="true">
    <p className="sr-only">{label}</p>
    <div className="border border-[var(--ws-glass-border)] rounded-[12px] overflow-hidden bg-[var(--ws-glass-surface-strong)]">
      <div className="bg-slate-100/90 px-4 py-3 border-b border-[var(--ws-border-subtle)] grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 w-20" />
        ))}
      </div>
      <div className="divide-y divide-[var(--ws-border-subtle)] bg-transparent">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="px-4 py-3.5 grid gap-4 items-center"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, cIdx) => (
              <Skeleton key={cIdx} className={`h-4 ${cIdx === 0 ? 'w-4/5' : 'w-3/5'}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const CardSkeleton: React.FC<{ id?: string; label?: string }> = ({ id, label = 'Loading...' }) => (
  <div
    id={id}
    aria-busy="true"
    className="ws-glass-surface border border-[var(--ws-glass-border)] rounded-[16px] p-6 space-y-4"
  >
    <p className="sr-only">{label}</p>
    <Skeleton className="h-5 w-48" />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
    <Skeleton className="h-24 w-full" />
  </div>
);
