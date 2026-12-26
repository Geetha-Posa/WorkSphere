import React from 'react';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-[var(--ws-success-bg)] text-[var(--ws-success-text)] border-[var(--ws-success-border)]',
  warning: 'bg-[var(--ws-warning-bg)] text-[var(--ws-warning-text)] border-[var(--ws-warning-border)]',
  danger: 'bg-[var(--ws-danger-bg)] text-[var(--ws-danger-text)] border-[var(--ws-danger-border)]',
  info: 'bg-[var(--ws-info-bg)] text-[var(--ws-info-text)] border-[var(--ws-info-border)]',
  neutral: 'bg-[var(--ws-neutral-bg)] text-[var(--ws-neutral-text)] border-[var(--ws-neutral-border)]',
  primary: 'bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border-[var(--ws-primary-border)]',
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  className = '',
  children,
  ...rest
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[999px] border text-[12px] font-medium leading-5 ${TONE_CLASSES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
};

export const getStatusBadgeTone = (status?: string | null): BadgeTone => {
  if (status === 'resolved') return 'success';
  if (status === 'pending review') return 'warning';
  if (status === 'assigned') return 'info';
  return 'neutral';
};

export const getPriorityBadgeTone = (priority?: string | null): BadgeTone => {
  if (priority === 'high') return 'danger';
  if (priority === 'medium') return 'warning';
  if (priority === 'low') return 'neutral';
  return 'neutral';
};

export const getDifficultyBadgeTone = (difficulty?: string | null): BadgeTone => {
  if (difficulty === 'high') return 'danger';
  if (difficulty === 'medium') return 'warning';
  if (difficulty === 'low') return 'success';
  return 'neutral';
};
