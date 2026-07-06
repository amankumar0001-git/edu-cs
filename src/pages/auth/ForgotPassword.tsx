import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, MailCheck } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { requestPasswordReset } from '../../api';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

/** C3: request a password-reset link. Always shows the same confirmation, whether
 *  or not the email maps to an account (no account enumeration). */
export const ForgotPassword: React.FC = () => {
  usePageTitle('Reset your password');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch {
      // Only reached on rate-limit / server error; the normal path is always 202.
      setError('Too many attempts. Please wait a bit and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Forgot password"
      title="Reset your password"
      subtitle="Enter your email and we'll send you a link to set a new password."
      footer={
        <p>
          Remembered it?{' '}
          <Link to="/login" className="font-bold text-accent hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      {sent ? (
        <Alert tone="success" icon={<MailCheck className="h-4 w-4" />}>
          If an account exists for <strong>{email}</strong>, a reset link is on its way. Check your
          inbox (and spam).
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
              id="reset-email"
              label="Email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="submit" loading={busy} className="mt-1">
              Send reset link
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
};
