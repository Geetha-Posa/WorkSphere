import React from 'react';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  rightMeta?: React.ReactNode;
  error?: string | null;
  hint?: string | null;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  rightMeta,
  error,
  hint,
  children,
  className = '',
}) => (
  <div className={className}>
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <label htmlFor={htmlFor} className="block text-[12px] font-medium text-[var(--ws-text-secondary)]">
        {label}
      </label>
      {rightMeta}
    </div>
    {children}
    {error && <p className="mt-1 text-[12px] text-[var(--ws-danger-text)]">{error}</p>}
    {!error && hint && <p className="mt-1 text-[12px] text-[var(--ws-text-muted)]">{hint}</p>}
  </div>
);

const CONTROL_BASE =
  'w-full px-3 py-2 border border-[var(--ws-input-border)] rounded-[10px] text-[14px] text-[var(--ws-text)] bg-[var(--ws-input-bg)] placeholder:text-[var(--ws-text-muted)]/80 focus:outline-none focus:border-[var(--ws-primary)] focus:ring-2 focus:ring-[var(--ws-primary)]/25 transition-shadow disabled:bg-slate-100/90 disabled:text-[var(--ws-text-muted)] disabled:cursor-not-allowed';

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  readOnly,
  ...rest
}) => (
  <input
    readOnly={readOnly}
    className={`${CONTROL_BASE} ${
      readOnly ? 'bg-slate-100/90 text-[var(--ws-text-secondary)] cursor-not-allowed' : ''
    } ${className}`}
    {...rest}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <select className={`${CONTROL_BASE} ${className}`} {...rest}>
    {children}
  </select>
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  className = '',
  ...rest
}) => <textarea className={`${CONTROL_BASE} ${className}`} {...rest} />;
