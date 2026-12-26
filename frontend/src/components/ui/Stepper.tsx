import React from 'react';

export interface StepperStep {
  key: string;
  label: string;
}

export interface StepperProps {
  steps: StepperStep[];
  currentKey: string;
}

export const Stepper: React.FC<StepperProps> = ({ steps, currentKey }) => {
  const activeIdx = Math.max(
    0,
    steps.findIndex((s) => s.key === currentKey)
  );

  return (
    <nav aria-label="Task progress" className="ws-glass-surface border border-[var(--ws-glass-border)] rounded-[16px] px-5 py-4">
      <ol className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-2">
        {steps.map((step, idx) => {
          const isCompleted = idx < activeIdx || (idx === steps.length - 1 && currentKey === step.key);
          const isCurrent = idx === activeIdx && !isCompleted;

          return (
            <li key={step.key} className="flex items-center gap-2.5 flex-1 min-w-0">
              <span
                className={`inline-flex items-center justify-center w-6 h-6 rounded-[999px] text-[12px] font-semibold shrink-0 border ${
                  isCompleted
                    ? 'bg-[var(--ws-success-bg)] text-[var(--ws-success-text)] border-[var(--ws-success-border)]'
                    : isCurrent
                      ? 'bg-[var(--ws-primary)] text-white border-[var(--ws-primary)]'
                      : 'bg-[var(--ws-neutral-bg)] text-[var(--ws-text-muted)] border-[var(--ws-neutral-border)]'
                }`}
              >
                {isCompleted ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  idx + 1
                )}
              </span>
              <span
                className={`text-[13px] font-medium truncate ${
                  isCompleted
                    ? 'text-[var(--ws-success-text)]'
                    : isCurrent
                      ? 'text-[var(--ws-primary)] font-semibold'
                      : 'text-[var(--ws-text-muted)]'
                }`}
              >
                {step.label}
              </span>
              {idx < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`hidden sm:block flex-1 h-px mx-2 ${
                    idx < activeIdx ? 'bg-[var(--ws-success-border)]' : 'bg-[var(--ws-border-subtle)]'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
