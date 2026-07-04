import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';

const inputClass =
  'w-full rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink outline-none transition-shadow placeholder:text-ink-subtle focus:ring-2 focus:ring-accent/25 focus:border-accent/50';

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
          <Link to="/signup" className="font-bold text-accent hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="login-email" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label htmlFor="login-password" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
            placeholder="••••••••"
          />
        </div>
        <button
          type="submit"
          disabled={busy !== null}
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-contrast px-4 py-3 text-sm font-bold text-contrast-fg transition-colors hover:bg-accent hover:text-accent-fg disabled:opacity-60"
        >
          {busy === 'login' && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign in
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-ink-subtle">
        <div className="h-px flex-1 bg-subtle" />
        or
        <div className="h-px flex-1 bg-subtle" />
      </div>

      <div className="flex flex-col gap-3">
        <GoogleButton label="Continue with Google" />
        <button
          type="button"
          onClick={handleGuest}
          disabled={busy !== null}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-dashed border-strong px-4 py-3 text-sm font-bold text-ink-muted transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-60"
        >
          {busy === 'guest' && <Loader2 className="w-4 h-4 animate-spin" />}
          Continue as guest
        </button>
      </div>
    </AuthLayout>
  );
};
