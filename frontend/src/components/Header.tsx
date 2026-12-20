import React from 'react';
import { User } from '../types';
import { useTeams } from '../context/TeamsContext';

interface HeaderProps {
  currentUser: User | null;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  currentPath,
  onNavigate,
  onLogout,
}) => {
  const { getTeamName } = useTeams();
  return (
    <header id="app-header" className="bg-white border-b border-gray-200">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <button
            id="nav-brand-button"
            onClick={() => {
              if (currentUser) {
                onNavigate(`/${currentUser.role}`);
              } else {
                onNavigate('/login');
              }
            }}
            className="text-lg font-semibold text-gray-900 tracking-tight hover:text-gray-700 cursor-pointer"
          >
            WorkSphere
          </button>
          {currentUser && (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span className="font-mono bg-gray-100 text-gray-700 px-2 py-0.5 rounded border border-gray-200">
                {currentPath}
              </span>
            </div>
          )}
          {currentUser && currentUser.role === 'employee' && (
            <nav aria-label="Employee navigation" className="flex items-center gap-1 ml-1">
              <a
                id="nav-employee-tasks"
                href="/employee"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/employee');
                }}
                className={`text-xs font-medium px-2.5 py-1.5 rounded transition-colors ${
                  currentPath === '/employee' || currentPath.startsWith('/employee/tasks/')
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                My Tasks
              </a>
              <a
                id="nav-employee-profile"
                href="/employee/profile"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/employee/profile');
                }}
                className={`text-xs font-medium px-2.5 py-1.5 rounded transition-colors ${
                  currentPath === '/employee/profile'
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                My Profile
              </a>
            </nav>
          )}
          {currentUser && currentUser.role === 'manager' && (
            <nav aria-label="Manager navigation" className="flex items-center gap-1 ml-1">
              <a
                id="nav-manager-dashboard"
                href="/manager"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/manager');
                }}
                className={`text-xs font-medium px-2.5 py-1.5 rounded transition-colors ${
                  currentPath === '/manager'
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Dashboard
              </a>
              <a
                id="nav-manager-team"
                href="/manager/team"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/manager/team');
                }}
                className={`text-xs font-medium px-2.5 py-1.5 rounded transition-colors ${
                  currentPath === '/manager/team'
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                My Team
              </a>
            </nav>
          )}
        </div>

        {currentUser ? (
          <div className="flex items-center gap-4">
            <div className="text-right text-xs">
              <div className="font-medium text-gray-900">{currentUser.name}</div>
              <div className="text-gray-500">
                <span className="capitalize font-semibold text-gray-700">{currentUser.role}</span>
                {currentUser.team ? (
                  <>
                    {' · '}
                    <span>{getTeamName(currentUser.team)}</span>
                  </>
                ) : null}
              </div>
            </div>
            <button
              id="logout-button"
              onClick={onLogout}
              className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 bg-white px-3 py-1.5 rounded cursor-pointer transition-colors"
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="text-xs text-gray-500 font-medium">Task Assignment System</div>
        )}
      </div>
    </header>
  );
};
