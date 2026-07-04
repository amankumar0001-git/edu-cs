import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { useAuth } from '../../context/AuthContext';

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none transition-shadow focus:ring-2 focus:ring-blue-500/25 focus:border-blue-400';

const OAUTH_ERRORS: Record<string, string> = {
  google_auth_failed: 'Google sign-in was cancelled or failed. Please try again.',
  google_no_userinfo: 'Google did not return your profile. Please try again.',
  google_no_subject: 'Google did not return an account id. Please try again.',
  account_exists_use_password:
    'An account with this email already exists. Please sign in with your email and password.',
};

export const Login: React.FC = () => {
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
      navigate('/', { replace: true });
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
      navigate('/', { replace: true });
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
          <Link to="/signup" className="font-bold text-blue-600 hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="login-email" className="text-[11px] font-black uppercase tracking-widest text-gray-500">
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
          <label htmlFor="login-password" className="text-[11px] font-black uppercase tracking-widest text-gray-500">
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
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-600 disabled:opacity-60"
        >
          {busy === 'login' && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign in
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-gray-400">
        <div className="h-px flex-1 bg-gray-200" />
        or
        <div className="h-px flex-1 bg-gray-200" />
      </div>

      <div className="flex flex-col gap-3">
        <GoogleButton label="Continue with Google" />
        <button
          type="button"
          onClick={handleGuest}
          disabled={busy !== null}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-dashed border-gray-300 px-4 py-3 text-sm font-bold text-gray-600 transition-colors hover:border-blue-300 hover:text-blue-700 disabled:opacity-60"
        >
          {busy === 'guest' && <Loader2 className="w-4 h-4 animate-spin" />}
          Continue as guest
        </button>
      </div>
    </AuthLayout>
  );
};
