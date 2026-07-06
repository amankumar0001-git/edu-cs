import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Captured at module load — BEFORE React renders or LandingOrRedirect navigates
// away — so the ?verified flag from the email-confirm redirect isn't lost.
const capturedVerified =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('verified')
    : null;

/**
 * H12: shows a transient toast after the email-verification link is followed
 * (backend redirects to `/?verified=1|0`), refreshes the user so is_verified
 * updates, and strips the param from the URL. Mount once at the app root.
 */
export const VerificationNotice: React.FC = () => {
  const { refreshUser } = useAuth();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!capturedVerified) return;
    if (capturedVerified === '1') {
      setNotice({ ok: true, text: 'Email verified — thanks!' });
      void refreshUser();
    } else {
      setNotice({ ok: false, text: 'That verification link is invalid or has expired.' });
    }
    // Remove ?verified so a refresh/share doesn't re-trigger the toast.
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('verified');
      window.history.replaceState({}, '', url.toString());
    } catch {
      /* ignore */
    }
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!notice) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-3 z-[60] mx-auto flex w-fit max-w-[92vw] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-lg backdrop-blur"
      style={{ left: 0, right: 0 }}
    >
      <span
        className={
          notice.ok
            ? 'flex items-center gap-2 text-emerald-700 dark:text-emerald-300'
            : 'flex items-center gap-2 text-red-700 dark:text-red-300'
        }
      >
        {notice.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
        {notice.text}
      </span>
    </div>
  );
};
