import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailWarning, Loader2, Check, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resendVerificationEmail } from '../api';

/**
 * H12: prompts a signed-in user with an unverified email to verify it, with a
 * one-click resend. Hidden for guests, already-verified users, and after dismiss.
 */
export const VerifyEmailBanner: React.FC = () => {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const show = user && !user.is_guest && !user.is_verified && Boolean(user.email) && !dismissed;
  if (!show) return null;

  const resend = async () => {
    setState('sending');
    try {
      await resendVerificationEmail();
      setState('sent');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 app-gutter py-2 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <MailWarning className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">
        Verify your email to secure your account.{' '}
        <Link className="font-semibold underline" to="/verify-email">Enter the code</Link>
        {' '}from your inbox.
        {state === 'error' && <span role="alert" className="block">Couldn’t request a code. Try again in a moment.</span>}
      </span>
      {state === 'sent' ? (
        <span role="status" className="inline-flex items-center gap-1 font-semibold">
          <Check className="h-4 w-4" /> Sent
        </span>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={state === 'sending'}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-800 px-3 py-2 text-xs font-semibold text-white shadow-card transition-colors hover:bg-amber-900 disabled:opacity-60"
        >
          {state === 'sending' && <Loader2 className="h-3 w-3 animate-spin" />}
          Resend
        </button>
      )}
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        className="shrink-0 rounded-full p-1 hover:bg-amber-100 dark:hover:bg-amber-500/20"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
