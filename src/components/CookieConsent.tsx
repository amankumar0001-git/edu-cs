import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, X } from 'lucide-react';

const STORAGE_KEY = 'lattice-cookie-consent';

/** Lightweight, dismissable consent notice. Pairs with the Privacy Policy. */
export const CookieConsent: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      /* private mode — just skip the banner */
    }
  }, []);

  const dismiss = (choice: 'accepted' | 'dismissed') => {
    try {
      window.localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      /* ignore */
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4" role="dialog" aria-label="Cookie notice">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-subtle bg-card p-4 shadow-pop sm:flex-row sm:items-center">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent ring-1 ring-accent/20">
          <Cookie className="h-4 w-4" />
        </span>
        <p className="flex-1 text-sm text-ink-muted">
          Lattice uses cookies for account sign-in and browser storage for preferences and progress. See our{' '}
          <Link to="/privacy" className="font-semibold text-accent hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => dismiss('accepted')}
            className="inline-flex items-center rounded-full bg-contrast px-4 py-2 text-xs font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
          >
            Got it
          </button>
          <button
            type="button"
            onClick={() => dismiss('dismissed')}
            aria-label="Dismiss"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-subtle transition-colors hover:bg-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
