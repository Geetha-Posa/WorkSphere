import React from 'react';
import { User } from '../types';
import { useTeams } from '../context/TeamsContext';

interface HeaderProps {
  currentUser: User | null;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

const getInitials = (name?: string): string => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

const getPageTitle = (currentPath: string, currentUser: User | null): string => {
  if (!currentUser) return 'Sign in';
  if (currentPath === '/admin') return 'Admin Console';
  if (currentPath === '/manager') return 'Team Tasks';
  if (currentPath === '/manager/team') return 'My Team';
  if (currentPath === '/employee') return 'My Tasks';
  if (currentPath === '/employee/profile') return 'My Profile';
  if (currentPath.startsWith('/employee/tasks/')) return 'Task Details';
  return 'WorkSphere';
};

export const Sidebar: React.FC<HeaderProps> = ({
  currentUser,
  currentPath,
  onNavigate,
}) => {
  const { getTeamName } = useTeams();

  if (!currentUser) return null;

  const teamLabel = currentUser.team ? getTeamName(currentUser.team) : '';

  return (
    <>
      <label
        htmlFor="ws-sidebar-toggle"
        aria-hidden="true"
        className="fixed inset-0 z-30 ws-glass-overlay hidden peer-checked:block lg:hidden cursor-pointer"
      />
      <aside
        aria-label="Primary sidebar"
        className="ws-sidebar fixed top-0 left-0 z-40 w-[240px] shrink-0 ws-glass-surface border-r border-[var(--ws-glass-border)] flex flex-col transform -translate-x-full peer-checked:translate-x-0 lg:translate-x-0 lg:sticky lg:top-0 lg:self-start transition-transform duration-200 ease-out"
      >
        <div className="h-16 px-5 shrink-0 flex items-center justify-between border-b border-[var(--ws-border-subtle)]">
          <button
            id="nav-brand-button"
            onClick={() => onNavigate(`/${currentUser.role}`)}
            className="inline-flex items-center gap-2.5 text-[16px] font-semibold text-[var(--ws-text)] tracking-tight hover:text-[var(--ws-primary)] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-[var(--ws-primary)] text-white shrink-0 shadow-sm">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </span>
            <span>WorkSphere</span>
          </button>

          <label
            htmlFor="ws-sidebar-toggle"
            className="lg:hidden p-1.5 rounded-[10px] text-[var(--ws-text-muted)] hover:text-[var(--ws-text)] hover:bg-white/60 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </label>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
              Workspace
            </p>

            {currentUser.role === 'admin' && (
              <nav aria-label="Admin navigation" className="space-y-1">
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/admin');
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] font-medium transition-colors ${
                    currentPath === '/admin'
                      ? 'bg-white/80 text-[var(--ws-primary)] font-semibold border border-[var(--ws-glass-border)] shadow-xs'
                      : 'text-[var(--ws-text-secondary)] hover:bg-white/55 hover:text-[var(--ws-text)]'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                  </svg>
                  <span>Teams &amp; Users</span>
                </a>
              </nav>
            )}

            {currentUser.role === 'manager' && (
              <nav aria-label="Manager navigation" className="space-y-1">
                <a
                  id="nav-manager-dashboard"
                  href="/manager"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/manager');
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] font-medium transition-colors ${
                    currentPath === '/manager'
                      ? 'bg-white/80 text-[var(--ws-primary)] font-semibold border border-[var(--ws-glass-border)] shadow-xs'
                      : 'text-[var(--ws-text-secondary)] hover:bg-white/55 hover:text-[var(--ws-text)]'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <span>Dashboard</span>
                </a>
                <a
                  id="nav-manager-team"
                  href="/manager/team"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/manager/team');
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] font-medium transition-colors ${
                    currentPath === '/manager/team'
                      ? 'bg-white/80 text-[var(--ws-primary)] font-semibold border border-[var(--ws-glass-border)] shadow-xs'
                      : 'text-[var(--ws-text-secondary)] hover:bg-white/55 hover:text-[var(--ws-text)]'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span>My Team</span>
                </a>
              </nav>
            )}

            {currentUser.role === 'employee' && (
              <nav aria-label="Employee navigation" className="space-y-1">
                <a
                  id="nav-employee-tasks"
                  href="/employee"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/employee');
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] font-medium transition-colors ${
                    currentPath === '/employee' || currentPath.startsWith('/employee/tasks/')
                      ? 'bg-white/80 text-[var(--ws-primary)] font-semibold border border-[var(--ws-glass-border)] shadow-xs'
                      : 'text-[var(--ws-text-secondary)] hover:bg-white/55 hover:text-[var(--ws-text)]'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>My Tasks</span>
                </a>
                <a
                  id="nav-employee-profile"
                  href="/employee/profile"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/employee/profile');
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] font-medium transition-colors ${
                    currentPath === '/employee/profile'
                      ? 'bg-white/80 text-[var(--ws-primary)] font-semibold border border-[var(--ws-glass-border)] shadow-xs'
                      : 'text-[var(--ws-text-secondary)] hover:bg-white/55 hover:text-[var(--ws-text)]'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>My Profile</span>
                </a>
              </nav>
            )}
          </div>
        </div>

        <div className="shrink-0 mt-auto p-4 border-t border-[var(--ws-border-subtle)] bg-white/35">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border border-[var(--ws-primary-border)] text-[12px] font-semibold shrink-0">
              {getInitials(currentUser.name)}
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-[var(--ws-text)] truncate">
                {currentUser.name}
              </div>
              <div className="text-[12px] text-[var(--ws-text-muted)] capitalize truncate">
                {currentUser.role}
                {teamLabel ? ` · ${teamLabel}` : ''}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  currentPath,
  onNavigate,
  onLogout,
}) => {
  const { getTeamName } = useTeams();

  if (!currentUser) {
    return (
      <header id="app-header" className="sticky top-0 z-20 ws-glass-surface border-b border-[var(--ws-glass-border)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            id="nav-brand-button"
            onClick={() => onNavigate('/login')}
            className="inline-flex items-center gap-2.5 text-[16px] font-semibold text-[var(--ws-text)] tracking-tight hover:text-[var(--ws-primary)] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-[var(--ws-primary)] text-white shrink-0 shadow-sm">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </span>
            <span>WorkSphere</span>
          </button>
          <span className="text-[12px] font-medium text-[var(--ws-text-muted)]">
            IT Task Assignment Platform
          </span>
        </div>
      </header>
    );
  }

  const teamLabel = currentUser.team ? getTeamName(currentUser.team) : '';
  const pageTitle = getPageTitle(currentPath, currentUser);

  return (
    <header
      id="app-header"
      className="sticky top-0 z-20 h-16 ws-glass-surface border-b border-[var(--ws-glass-border)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <label
          htmlFor="ws-sidebar-toggle"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-[var(--ws-border-subtle)] bg-white/60 text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)] hover:bg-white/85 cursor-pointer shrink-0 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <span className="sr-only">Toggle navigation</span>
        </label>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[16px] font-semibold text-[var(--ws-text)] truncate">
            {pageTitle}
          </span>
          {teamLabel && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-[999px] text-[12px] font-medium bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border border-[var(--ws-primary-border)] shrink-0">
              {teamLabel}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden md:flex items-center gap-2 pr-2 border-r border-[var(--ws-border-subtle)]">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border border-[var(--ws-primary-border)] text-[11px] font-semibold">
            {getInitials(currentUser.name)}
          </span>
          <div className="leading-tight">
            <div className="text-[13px] font-medium text-[var(--ws-text)]">
              {currentUser.name}
            </div>
            <div className="text-[11px] text-[var(--ws-text-muted)] capitalize">
              {currentUser.role}
            </div>
          </div>
        </div>

        {currentUser.role === 'employee' && (
          <button
            type="button"
            onClick={() => onNavigate('/employee/profile')}
            className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)] px-2.5 py-1.5 rounded-[10px] hover:bg-white/60 cursor-pointer transition-colors"
          >
            Profile
          </button>
        )}

        <button
          id="logout-button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)] border border-[var(--ws-border-subtle)] hover:border-[var(--ws-border-strong)] bg-white/60 hover:bg-white/90 px-3 py-1.5 rounded-[10px] cursor-pointer transition-colors whitespace-nowrap"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
};
