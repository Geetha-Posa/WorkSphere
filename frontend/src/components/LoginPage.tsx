import React, { useState } from 'react';
import { User } from '../types';
import { apiFetch, setAccessToken } from '../api/client';
import { Button, Card, CardBody, ErrorBanner, FormField, Input } from './ui';

interface LoginPageProps {
  onLogin: (user: User) => void;
  sessionMessage?: string | null;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, sessionMessage }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const data = await response.json();

      if (response.ok) {
        setAccessToken(data.accessToken);
        
        const userObj: User = data.user || {
          id: data._id || data.id,
          name: data.name,
          email: data.email,
          role: data.role,
          team: data.team,
        };
        
        onLogin(userObj);
      } else {
        setErrorMessage(data.message || 'Invalid email or password. Please check your credentials.');
      }

    } catch (error) {
      setErrorMessage('Failed to connect to the server. Please try again later.');
    }
  };

  return (
    <div id="login-page-container" className="min-h-[calc(100vh-11rem)] flex items-center justify-center py-10 px-4">
      <Card className="w-full max-w-md shadow-[var(--ws-shadow-overlay)]">
        <CardBody className="p-7 sm:p-8">
          <div className="mb-6 text-center">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-[10px] bg-[var(--ws-primary)] text-white mb-3.5 shadow-sm">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <h1 id="login-heading" className="text-[20px] font-semibold text-[var(--ws-text)] tracking-tight">
              Sign in to WorkSphere
            </h1>
            <p className="text-[14px] text-[var(--ws-text-secondary)] mt-1">
              Role is automatically resolved from your account.
            </p>
          </div>

          {sessionMessage && !errorMessage && (
            <ErrorBanner id="login-session-expired-message" tone="warning" className="mb-5">
              {sessionMessage}
            </ErrorBanner>
          )}

          {errorMessage && (
            <ErrorBanner id="login-error-message" tone="danger" className="mb-5">
              {errorMessage}
            </ErrorBanner>
          )}

          <form id="login-form" onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Email address" htmlFor="login-email-input">
              <Input
                id="login-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. admin@test.com"
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password-input">
              <div className="relative">
                <Input
                  id="login-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--ws-text-muted)] hover:text-[var(--ws-text)] cursor-pointer transition-colors"
                >
                  <span className="sr-only">{showPassword ? 'Hide password' : 'Show password'}</span>
                  {showPassword ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </FormField>

            <Button id="login-submit-button" type="submit" variant="primary" className="w-full mt-1">
              Sign in
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
};
