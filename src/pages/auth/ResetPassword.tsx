import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { confirmPasswordReset, ApiError } from '../../api';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

/** C3: complete a password reset. The single-use token arrives in the URL
 *  fragment (#token=…) so it never lands in server logs or the Referer header. */
export const ResetPassword: React.FC = () => {
  usePageTitle('Set a new password');
  const navigate = useNavigate();
  const token = useMemo(
    () => new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token') ?? '',
    [],
  );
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
      await confirmPasswordReset(token, password);
      setDone(true);
      window.setTimeout(() => navigate('/login', { replace: true }), 2500);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400
          ? 'This reset link is invalid or has expired. Request a new one.'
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
      subtitle="Choose a strong password you don't use elsewhere."
      footer={
        <p>
          <Link to="/login" className="font-bold text-accent hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      {!token ? (
        <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>
          This link is missing its reset token.{' '}
          <Link to="/forgot-password" className="font-bold underline">
            Request a new link
          </Link>
          .
        </Alert>
      ) : done ? (
        <Alert tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
          Password updated. Redirecting you to sign in…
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
              id="new-password"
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
              label="Confirm password"
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
            />
            <Button type="submit" loading={busy} className="mt-1">
              Update password
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
};
