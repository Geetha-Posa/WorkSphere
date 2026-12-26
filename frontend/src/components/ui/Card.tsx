import React from 'react';

export const Card: React.FC<React.HTMLAttributes<HTMLElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <section
    className={`ws-glass-surface border border-[var(--ws-glass-border)] rounded-[16px] ${className}`}
    {...rest}
  >
    {children}
  </section>
);

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`px-6 py-4 border-b border-[var(--ws-border-subtle)] flex flex-wrap items-center justify-between gap-3 ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <h2 className={`text-[16px] font-semibold text-[var(--ws-text)] tracking-tight ${className}`} {...rest}>
    {children}
  </h2>
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <p className={`text-[12px] text-[var(--ws-text-muted)] mt-0.5 ${className}`} {...rest}>
    {children}
  </p>
);

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`p-6 ${className}`} {...rest}>
    {children}
  </div>
);
