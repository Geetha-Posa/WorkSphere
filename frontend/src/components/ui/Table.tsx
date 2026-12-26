import React from 'react';

export const TableContainer: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`overflow-x-auto rounded-[12px] border border-[var(--ws-glass-border)] bg-[var(--ws-glass-surface-strong)] shadow-xs ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <table className={`w-full text-left text-[14px] border-collapse ${className}`} {...rest}>
    {children}
  </table>
);

export const TableHead: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <thead
    className={`sticky top-0 z-10 bg-slate-100/95 border-b border-[var(--ws-border-subtle)] text-[12px] font-semibold text-[var(--ws-text-muted)] uppercase tracking-wider ${className}`}
    {...rest}
  >
    {children}
  </thead>
);

export const TableHeaderCell: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <th className={`py-3 px-4 font-semibold whitespace-nowrap ${className}`} {...rest}>
    {children}
  </th>
);

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <tbody className={`divide-y divide-[var(--ws-border-subtle)] bg-transparent ${className}`} {...rest}>
    {children}
  </tbody>
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement> & { active?: boolean }> = ({
  active = false,
  className = '',
  children,
  ...rest
}) => (
  <tr
    className={`transition-colors ${
      active ? 'bg-[#EEF2FF]/90' : 'hover:bg-white/75'
    } ${className}`}
    {...rest}
  >
    {children}
  </tr>
);

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <td className={`py-3.5 px-4 align-middle ${className}`} {...rest}>
    {children}
  </td>
);
