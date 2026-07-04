import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Check } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { useAuth } from '../../context/AuthContext';

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none transition-shadow focus:ring-2 focus:ring-blue-500/25 focus:border-blue-400';

export const Signup: React.FC = () => {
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
      navigate('/', { replace: true });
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
          <Link to="/login" className="font-bold text-blue-600 hover:underline">
            Sign in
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
          <label htmlFor="signup-name" className="text-[11px] font-black uppercase tracking-widest text-gray-500">
            Name <span className="text-gray-400">(optional)</span>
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
          <label htmlFor="signup-email" className="text-[11px] font-black uppercase tracking-widest text-gray-500">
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
          <label htmlFor="signup-password" className="text-[11px] font-black uppercase tracking-widest text-gray-500">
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
              passwordOk ? 'text-emerald-600' : 'text-gray-400'
            }`}
          >
            <Check className="w-3 h-3" /> 8+ characters
          </p>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-600 disabled:opacity-60"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Create account
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-gray-400">
        <div className="h-px flex-1 bg-gray-200" />
        or
        <div className="h-px flex-1 bg-gray-200" />
      </div>

      <GoogleButton label="Sign up with Google" />
    </AuthLayout>
  );
};
