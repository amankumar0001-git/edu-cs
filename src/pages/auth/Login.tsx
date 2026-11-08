import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

const OAUTH_ERRORS: Record<string, string> = {
  google_auth_failed: 'Google sign-in was cancelled or failed. Please try again.',
  google_no_userinfo: 'Google did not return your profile. Please try again.',
  google_no_subject: 'Google did not return an account id. Please try again.',
  account_exists_use_password:
    'An account with this email already exists. Please sign in with your email and password.',
};

export const Login: React.FC = () => {
  usePageTitle('Sign in');
  const { login, continueAsGuest } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    params.get('error') ? OAUTH_ERRORS[params.get('error')!] ?? 'Sign-in failed.' : null,
  );
  const [busy, setBusy] = useState<'login' | 'guest' | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy('login');
    try {
      await login(email, password);
      navigate('/app/dashboard', { replace: true });
    } catch {
      setError('Incorrect email or password.');
    } finally {
      setBusy(null);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setBusy('guest');
    try {
      await continueAsGuest();
      navigate('/app/dashboard', { replace: true });
    } catch {
      setError('Could not start a guest session. Is the server running?');
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your roadmap"
      subtitle="Pick up exactly where you left off across all your devices."
      footer={
        <p>
          New here?{' '}
          <Link to="/signup" className="font-semibold text-accent hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      {error && (
        <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="login-email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <Input
          id="login-password"
          label="Password"
          labelAction={
            <Link to="/forgot-password" className="text-[11px] font-semibold text-accent hover:underline">
              Forgot?
            </Link>
          }
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
        <Button type="submit" loading={busy === 'login'} disabled={busy !== null} className="mt-1">
          Sign in
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
        <div className="h-px flex-1 bg-subtle" />
        or
        <div className="h-px flex-1 bg-subtle" />
      </div>

      <div className="flex flex-col gap-3">
        <GoogleButton label="Continue with Google" />
        <Button
          variant="outline"
          onClick={handleGuest}
          loading={busy === 'guest'}
          disabled={busy !== null}
          className="border-dashed"
        >
          Continue as guest
        </Button>
      </div>
    </AuthLayout>
  );
};
