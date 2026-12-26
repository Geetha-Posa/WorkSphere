import React from 'react';

export interface ProgressBarProps {
  label: string;
  valueLabel: string;
  percent: number;
  tone?: 'primary' | 'info' | 'success' | 'warning';
}

const BAR_COLORS = {
  primary: 'bg-[var(--ws-primary)]',
  info: 'bg-[var(--ws-info-text)]',
  success: 'bg-[var(--ws-success-text)]',
  warning: 'bg-[var(--ws-warning-text)]',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({
  label,
  valueLabel,
  percent,
  tone = 'primary',
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div>
      <div className="flex justify-between gap-2 text-[13px] leading-[1.5] text-[#4B5563] mb-1.5">
        <span className="font-medium text-[#111827]">{label}</span>
        <span className="font-mono tabular-nums text-right">{valueLabel}</span>
      </div>
      <div className="w-full h-1.5 bg-slate-200/80 rounded-[999px] overflow-hidden">
        <div
          className={`h-full rounded-[999px] ${BAR_COLORS[tone]}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
