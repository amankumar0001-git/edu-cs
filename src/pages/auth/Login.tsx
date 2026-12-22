import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { SharedDevice } from './SharedDevice';
import { ApiError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

const OAUTH_ERRORS: Record<string, string> = {
  google_unavailable: 'Google sign-in is unavailable. Use email or continue as a guest.',
  google_auth_failed: 'Google sign-in was cancelled or failed. Please try again.',
  google_no_userinfo: 'Google did not return your profile. Please try again.',
  google_no_subject: 'Google did not return an account id. Please try again.',
  account_exists_use_password:
    'Please sign in using the method you used when you created your account.',
};

export const Login: React.FC = () => {
  usePageTitle('Sign in');
  const { login, continueAsGuest, sessionNotice } = useAuth();
  const [shared, setShared] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    params.get('error') ? OAUTH_ERRORS[params.get('error')!] ?? 'Sign-in failed.' : null,
  );
  const [busy, setBusy] = useState<'login' | 'guest' | 'google' | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy('login');
    try {
      await login(email.trim(), password, shared);
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && [400, 401, 422].includes(err.status)) {
        setError('Incorrect email or password.');
      } else if (err instanceof ApiError && err.status === 429) {
        setError('Too many attempts. Wait a moment and try again.');
      } else {
        setError('We couldn’t sign you in. Check your connection and try again, or continue as a guest.');
      }
    } finally {
      setBusy(null);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setBusy('guest');
    try {
      await continueAsGuest(shared);
      navigate('/app/dashboard', { replace: true });
    } catch {
      setError('Could not start a guest session. Reload the page and try again.');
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
      {(error || sessionNotice) && (
        <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">
          {error || sessionNotice}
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
          maxLength={512}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
        <SharedDevice checked={shared} disabled={Boolean(busy)} onChange={setShared} />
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
        <GoogleButton label="Continue with Google" shared={shared} disabled={Boolean(busy)}
          onPending={(value) => setBusy(value ? 'google' : null)} />
        <Button
          variant="outline"
          onClick={handleGuest}
          loading={busy === 'guest'}
          disabled={busy !== null}
          className="border-dashed"
        >
          Continue as guest
        </Button>
        <p className="text-xs text-ink-muted text-center">
          {shared ? 'Guest progress ends when you sign out or close this tab.' : 'Guest progress stays in this browser until you clear it or choose to sync.'}
        </p>
      </div>
    </AuthLayout>
  );
};
