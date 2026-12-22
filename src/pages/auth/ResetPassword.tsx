import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { confirmPasswordReset, ApiError } from '../../api';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

/** Accept older email fragments until they expire. New messages use a pasted code. */
export const ResetPassword: React.FC = () => {
  usePageTitle('Set a new password');
  const [token, setToken] = useState(
    () => new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token') ?? '',
  );
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, []);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await confirmPasswordReset(token.trim(), password);
      setToken('');
      setPassword('');
      setConfirm('');
      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400
          ? 'This reset code is invalid or has expired. Request a new one.'
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Reset password"
      title="Set a new password"
      subtitle={done ? 'Sign in with your new password to continue.' : 'Paste your reset code and choose a password you don’t use elsewhere.'}
      footer={
        <p>
          <Link to="/login" className="font-bold text-accent hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      {done ? (
        <Alert tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
          Password updated.
        </Alert>
      ) : (
        <>
          {error && (
            <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">
              {error}
            </Alert>
          )}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              id="reset-code" label="Reset code" type="text" required maxLength={512}
              autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
              value={token} onChange={(event) => setToken(event.target.value)}
            />
            <Input
              id="new-password"
              maxLength={128}
              label="New password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
            <Input
              id="confirm-password"
              maxLength={128}
              label="Confirm password"
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
            />
            <Button type="submit" loading={busy} disabled={!token.trim()} className="mt-1">
              Update password
            </Button>
            <Link to="/forgot-password" className="text-center text-sm font-semibold text-accent hover:underline">
              Request a new code
            </Link>
          </form>
        </>
      )}
    </AuthLayout>
  );
};
