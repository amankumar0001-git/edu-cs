import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { ApiError, confirmEmail, resendVerificationEmail } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { Alert, Button, Input } from '../../ui';

export const VerifyEmail: React.FC = () => {
  usePageTitle('Verify your email');
  const { user, refreshUser } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy('verify');
    try {
      await confirmEmail(code.trim());
      setCode('');
      setDone(true);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400
        ? 'This code is invalid or has expired. Use the newest code or request another one.'
        : 'We couldn’t verify this code. Wait a moment and try again.');
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    setBusy('resend');
    setError('');
    try {
      await resendVerificationEmail();
      setSent(true);
      setCode('');
    } catch {
      setError('We couldn’t request another code. Wait a moment and try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account security"
      title={done ? 'Email verified' : 'Verify your email'}
      subtitle={done ? 'Thanks for confirming your email address.' : 'Paste the code from your latest Lattice verification email.'}
      footer={
        <Link className="font-semibold text-accent hover:underline" to={user ? '/app/dashboard' : '/login'}>
          {user ? 'Go to dashboard' : 'Sign in'}
        </Link>
      }
    >
      {!done && (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          {error && <Alert tone="error">{error}</Alert>}
          {sent && <Alert tone="success">Check your inbox and spam folder for a new code.</Alert>}
          <Input
            id="verification-code" label="Verification code" required type="text" maxLength={1024}
            autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
            value={code} onChange={(e) => setCode(e.target.value)}
          />
          <Button type="submit" loading={busy === 'verify'} disabled={Boolean(busy) || !code.trim()}>Verify email</Button>
          {user && !user.is_guest && !user.is_verified && (
            <Button variant="outline" onClick={resend} loading={busy === 'resend'} disabled={Boolean(busy)}>
              Resend code
            </Button>
          )}
        </form>
      )}
    </AuthLayout>
  );
};
