import React from 'react';
import { User } from '../types';
import { Button, Card, CardBody } from './ui';

interface AccessDeniedProps {
  currentUser: User | null;
  attemptedPath: string;
  onGoToRolePanel: () => void;
  onLogout: () => void;
}

export const AccessDenied: React.FC<AccessDeniedProps> = ({
  currentUser,
  attemptedPath,
  onGoToRolePanel,
  onLogout,
}) => {
  return (
    <div id="access-denied-container" className="max-w-md mx-auto py-16 px-4">
      <Card className="shadow-[var(--ws-shadow-card)]">
        <CardBody className="p-7 text-center space-y-4">
          <div className="mx-auto inline-flex items-center justify-center w-11 h-11 rounded-full bg-[var(--ws-danger-bg)] text-[var(--ws-danger-text)] border border-[var(--ws-danger-border)]">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>

          <div className="text-[var(--ws-danger-text)] font-semibold text-[18px] tracking-tight" id="access-denied-title">
            Access Denied
          </div>
          <p className="text-[14px] text-[var(--ws-text-secondary)]">
            You do not have permission to access{' '}
            <code className="bg-[var(--ws-neutral-bg)] text-[var(--ws-text)] px-1.5 py-0.5 rounded-[6px] border border-[var(--ws-neutral-border)] text-[12px] font-mono">
              {attemptedPath}
            </code>.
          </p>

          {currentUser && (
            <div className="text-[12px] text-[var(--ws-text-secondary)] bg-[var(--ws-glass-surface-strong)] p-3.5 rounded-[10px] border border-[var(--ws-border-subtle)] text-left space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="font-medium text-[var(--ws-text-muted)]">Logged in as</span>
                <span className="font-medium text-[var(--ws-text)]">{currentUser.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-medium text-[var(--ws-text-muted)]">Account role</span>
                <span className="capitalize font-semibold text-[var(--ws-text)]">{currentUser.role}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-medium text-[var(--ws-text-muted)]">Required role</span>
                <span className="capitalize font-semibold text-[var(--ws-text)]">{attemptedPath.replace('/', '')}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {currentUser ? (
              <Button id="return-to-authorized-panel-button" size="sm" onClick={onGoToRolePanel}>
                Go to my /{currentUser.role} panel
              </Button>
            ) : (
              <Button id="login-redirect-button" size="sm" onClick={onLogout}>
                Sign in
              </Button>
            )}

            {currentUser && (
              <Button id="access-denied-logout-button" variant="secondary" size="sm" onClick={onLogout}>
                Sign out
              </Button>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
};
