import React from 'react';

const getInitials = (name?: string | null): string => {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

export interface AvatarProps {
  name?: string | null;
  size?: 'sm' | 'md';
}

export const Avatar: React.FC<AvatarProps> = ({ name, size = 'md' }) => {
  const sizeClass = size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-[12px]';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-[999px] bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border border-[var(--ws-primary-border)] font-semibold shrink-0 ${sizeClass}`}
    >
      {getInitials(name)}
    </span>
  );
};
