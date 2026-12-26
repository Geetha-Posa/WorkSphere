import { useState, useEffect, useCallback } from 'react';
import { User } from './types';
import { Header, Sidebar } from './components/Header';
import { LoginPage } from './components/LoginPage';
import { AdminPanel } from './components/AdminPanel';
import { ManagerPanel } from './components/ManagerPanel';
import { EmployeePanel } from './components/EmployeePanel';
import { EmployeeProfilePage } from './components/EmployeeProfilePage';
import { EmployeeTaskDetailPage } from './components/EmployeeTaskDetailPage';
import { ManagerTeamPage } from './components/ManagerTeamPage';
import { AccessDenied } from './components/AccessDenied';
import { TeamsProvider } from './context/TeamsContext';
import {
  apiFetch,
  setAccessToken,
  setOnAuthFailure,
  setOnUserUpdate,
} from './api/client';

const VALID_ROUTES = new Set([
  '/admin',
  '/manager',
  '/manager/team',
  '/employee',
  '/employee/profile',
  '/login',
]);

const isValidRoute = (path: string): boolean => {
  return VALID_ROUTES.has(path) || /^\/employee\/tasks\/[a-fA-F0-9]{24}$/.test(path);
};

const GlassBackdrop = () => (
  <div aria-hidden="true" className="ws-bg-canvas">
    <div className="ws-bg-orb-1" />
    <div className="ws-bg-orb-2" />
    <div className="ws-bg-orb-3" />
  </div>
);

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<string>(() => {
    const path = window.location.pathname;
    if (isValidRoute(path)) {
      return path;
    }
    return '/login';
  });

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
  }, []);

  // Sync with browser history
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (isValidRoute(path)) {
        setCurrentPath(path);
      } else {
        setCurrentPath('/login');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Clear legacy tokens and restore session on app load
  useEffect(() => {
    // Ensure no tokens or roles remain in localStorage
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('role');

    // Register auth callbacks
    setOnAuthFailure((message?: string) => {
      setAccessToken(null);
      setCurrentUser(null);
      setAuthNotice(message || 'Your session has expired. Please sign in again.');
      navigate('/login');
    });

    setOnUserUpdate((user: User) => {
      setCurrentUser(user);
    });

    const restoreSession = async () => {
      try {
        const response = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const data = await response.json();
          setAccessToken(data.accessToken);
          setCurrentUser(data.user);
        } else {
          setAccessToken(null);
          setCurrentUser(null);
        }
      } catch (error) {
        setAccessToken(null);
        setCurrentUser(null);
      } finally {
        setIsSessionLoading(false);
      }
    };

    restoreSession();
  }, [navigate]);

  const handleLogin = (user: User) => {
    setAuthNotice(null);
    setCurrentUser(user);
    const targetRoute = `/${user.role}`;
    navigate(targetRoute);
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setAccessToken(null);
      setCurrentUser(null);
      setAuthNotice(null);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      navigate('/login');
    }
  };

  // If logged in and on login route, handle automatic redirection
  useEffect(() => {
    if (!isSessionLoading && currentUser && (currentPath === '/login' || currentPath === '/')) {
      navigate(`/${currentUser.role}`);
    }
  }, [isSessionLoading, currentUser, currentPath, navigate]);

  // Loading state while restoring session on app load
  if (isSessionLoading) {
    return (
      <div
        id="session-loading-screen"
        className="min-h-screen relative flex flex-col items-center justify-center p-4"
      >
        <GlassBackdrop />
        <div className="ws-glass-surface border border-[var(--ws-glass-border)] rounded-[16px] px-8 py-7 flex flex-col items-center space-y-3.5">
          <div className="w-8 h-8 border-2 border-[var(--ws-border-strong)] border-t-[var(--ws-primary)] rounded-full animate-spin"></div>
          <p className="text-[14px] font-medium text-[var(--ws-text-secondary)]">Restoring session...</p>
        </div>
      </div>
    );
  }

  // Render view based on authentication and route
  const renderContent = () => {
    // 1. Not logged in
    if (!currentUser) {
      if (currentPath === '/login' || currentPath === '/') {
        return <LoginPage onLogin={handleLogin} sessionMessage={authNotice} />;
      }
      // Accessing protected route while logged out
      return (
        <AccessDenied
          currentUser={null}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate('/login')}
          onLogout={handleLogout}
        />
      );
    }

    // 2. Logged in, navigating to /login
    if (currentPath === '/login' || currentPath === '/') {
      return (
        <div className="py-16 text-center text-sm text-ink-muted">
          Redirecting to /{currentUser.role}...
        </div>
      );
    }

    // 3. Admin Route
    if (currentPath === '/admin') {
      if (currentUser.role === 'admin') {
        return <AdminPanel />;
      }
      return (
        <AccessDenied
          currentUser={currentUser}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate(`/${currentUser.role}`)}
          onLogout={handleLogout}
        />
      );
    }

    // 4. Manager Routes
    if (currentPath === '/manager') {
      if (currentUser.role === 'manager') {
        return <ManagerPanel currentUser={currentUser} />;
      }
      return (
        <AccessDenied
          currentUser={currentUser}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate(`/${currentUser.role}`)}
          onLogout={handleLogout}
        />
      );
    }

    if (currentPath === '/manager/team') {
      if (currentUser.role === 'manager') {
        return <ManagerTeamPage currentUser={currentUser} />;
      }
      return (
        <AccessDenied
          currentUser={currentUser}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate(`/${currentUser.role}`)}
          onLogout={handleLogout}
        />
      );
    }

    // 5. Employee Routes
    if (currentPath === '/employee') {
      if (currentUser.role === 'employee') {
        return (
          <EmployeePanel
            currentUser={currentUser}
            onOpenTask={(taskId) => navigate(`/employee/tasks/${taskId}`)}
          />
        );
      }
      return (
        <AccessDenied
          currentUser={currentUser}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate(`/${currentUser.role}`)}
          onLogout={handleLogout}
        />
      );
    }

    const employeeTaskMatch = currentPath.match(/^\/employee\/tasks\/([a-fA-F0-9]{24})$/);
    if (employeeTaskMatch) {
      if (currentUser.role === 'employee') {
        return (
          <EmployeeTaskDetailPage
            taskId={employeeTaskMatch[1]}
            currentUser={currentUser}
            onBack={() => navigate('/employee')}
          />
        );
      }
      return (
        <AccessDenied
          currentUser={currentUser}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate(`/${currentUser.role}`)}
          onLogout={handleLogout}
        />
      );
    }

    if (currentPath === '/employee/profile') {
      if (currentUser.role === 'employee') {
        return (
          <EmployeeProfilePage
            currentUser={currentUser}
            onUserUpdate={(updated) => setCurrentUser(updated)}
          />
        );
      }
      return (
        <AccessDenied
          currentUser={currentUser}
          attemptedPath={currentPath}
          onGoToRolePanel={() => navigate(`/${currentUser.role}`)}
          onLogout={handleLogout}
        />
      );
    }

    // Unknown route
    return (
      <div className="max-w-md mx-auto py-16 px-4">
        <div className="ws-glass-surface border border-[var(--ws-glass-border)] rounded-[16px] p-7 text-center space-y-3">
          <h2 className="text-[16px] font-semibold text-[var(--ws-text)] tracking-tight">Page Not Found</h2>
          <p className="text-[13px] text-[var(--ws-text-secondary)]">
            The route <code className="font-mono bg-[var(--ws-neutral-bg)] px-1.5 py-0.5 rounded-[6px] border border-[var(--ws-neutral-border)]">{currentPath}</code> does not exist.
          </p>
          <div className="pt-2">
            <button
              onClick={() => navigate(currentUser ? `/${currentUser.role}` : '/login')}
              className="text-[13px] font-medium bg-[var(--ws-primary)] hover:bg-[var(--ws-primary-hover)] text-white px-4 py-2 rounded-[10px] cursor-pointer transition-colors"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (!currentUser) {
    return (
      <TeamsProvider currentUser={currentUser}>
        <div className="min-h-screen relative text-[var(--ws-text)] flex flex-col font-sans antialiased overflow-x-clip">
          <GlassBackdrop />
          <Header
            currentUser={currentUser}
            currentPath={currentPath}
            onNavigate={navigate}
            onLogout={handleLogout}
          />

          <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 pb-12">
            {renderContent()}
          </main>

          <footer className="py-4 px-4 border-t border-[var(--ws-glass-border)] bg-white/45 text-center text-[12px] text-[var(--ws-text-muted)]">
            WorkSphere
          </footer>
        </div>
      </TeamsProvider>
    );
  }

  return (
    <TeamsProvider currentUser={currentUser}>
      <div className="min-h-screen relative text-[var(--ws-text)] flex font-sans antialiased overflow-x-clip">
        <GlassBackdrop />
        <input id="ws-sidebar-toggle" type="checkbox" className="peer sr-only" />

        <Sidebar
          currentUser={currentUser}
          currentPath={currentPath}
          onNavigate={navigate}
          onLogout={handleLogout}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <Header
            currentUser={currentUser}
            currentPath={currentPath}
            onNavigate={navigate}
            onLogout={handleLogout}
          />

          <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-12">
            {renderContent()}
          </main>

          <footer className="py-3.5 px-4 border-t border-[var(--ws-glass-border)] bg-white/45 text-center text-[12px] text-[var(--ws-text-muted)]">
            WorkSphere
          </footer>
        </div>
      </div>
    </TeamsProvider>
  );
}
