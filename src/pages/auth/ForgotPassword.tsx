import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, MailCheck } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { ApiError, requestPasswordReset } from '../../api';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

/** C3: request a password-reset code. Always shows the same confirmation, whether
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
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429
        ? 'Too many attempts. Please wait a bit and try again.'
        : 'We couldn’t request a code. Check your email address and connection, then try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Forgot password"
      title="Reset your password"
      subtitle="Enter the email you used to sign up. You’ll need the code from your inbox."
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
          If an account exists for this email and uses a password, check your inbox and spam folder
          for a reset code.{' '}
          <Link to="/reset-password" className="font-semibold underline">Enter reset code</Link>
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
              Send reset code
            </Button>
            <Link to="/reset-password" className="text-center text-sm font-semibold text-accent hover:underline">
              I already have a code
            </Link>
          </form>
        </>
      )}
    </AuthLayout>
  );
};
