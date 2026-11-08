import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Check } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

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
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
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
          id="signup-name"
          label={<>Name <span className="text-ink-subtle">(optional)</span></>}
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ada Lovelace"
        />
        <Input
          id="signup-email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <div>
          <Input
            id="signup-password"
            label="Password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
        <Button type="submit" loading={busy} disabled={busy} className="mt-1">
          Create account
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
        <div className="h-px flex-1 bg-subtle" />
        or
        <div className="h-px flex-1 bg-subtle" />
      </div>

      <GoogleButton label="Sign up with Google" />
    </AuthLayout>
  );
};
