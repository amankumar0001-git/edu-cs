import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Check } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';

const inputClass =
  'w-full rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink outline-none transition-shadow placeholder:text-ink-subtle focus:ring-2 focus:ring-accent/25 focus:border-accent/50';

export const Signup: React.FC = () => {
  usePageTitle('Create account');
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const passwordOk = password.length >= 8;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passwordOk) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await signup(email, password, fullName || undefined);
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(
        message.includes('already exists')
          ? 'An account with this email already exists.'
          : 'Could not create your account. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      subtitle="Save your progress and sync it across every device."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-accent hover:underline">
            Sign in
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
          <label htmlFor="signup-name" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
            Name <span className="text-ink-subtle">(optional)</span>
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
            placeholder="Ada Lovelace"
          />
        </div>
        <div>
          <label htmlFor="signup-email" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
            Email
          </label>
          <input
            id="signup-email"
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
          <label htmlFor="signup-password" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
            placeholder="At least 8 characters"
          />
          <p
            className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold ${
              passwordOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-subtle'
            }`}
          >
            <Check className="w-3 h-3" /> 8+ characters
          </p>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-contrast px-4 py-3 text-sm font-bold text-contrast-fg transition-colors hover:bg-accent hover:text-accent-fg disabled:opacity-60"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Create account
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-ink-subtle">
        <div className="h-px flex-1 bg-subtle" />
        or
        <div className="h-px flex-1 bg-subtle" />
      </div>

      <GoogleButton label="Sign up with Google" />
    </AuthLayout>
  );
};
