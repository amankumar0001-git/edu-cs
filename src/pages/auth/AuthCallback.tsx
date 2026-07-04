import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { exchangeCode } from '../../api';
import { useAuth } from '../../context/AuthContext';

/**
 * Landing route for the Google OAuth redirect. The backend redirects here with a
 * short-lived, single-use code in the URL fragment (#code=...). We exchange it
 * for a real token pair, strip the fragment from history, then enter the app.
 */
export const AuthCallback: React.FC = () => {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return; // guard against React StrictMode double-invoke
    handled.current = true;

    const fail = () => {
      setFailed(true);
      // Not cleared on cleanup: under StrictMode the second mount early-returns,
      // so this timer must survive to perform the redirect.
      window.setTimeout(
        () => navigate('/login?error=google_auth_failed', { replace: true }),
        1200,
      );
    };

    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const code = params.get('code');
    if (!code) {
      fail();
      return;
    }

    exchangeCode(code)
      .then(() => refreshUser())
      .then(() => {
        window.history.replaceState(null, '', window.location.pathname);
        navigate('/app/dashboard', { replace: true });
      })
      .catch(fail);
  }, [navigate, refreshUser]);

  return (
    <div className="min-h-screen bg-surface text-ink flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-8 h-8 animate-spin text-accent" />
      <p className="text-sm font-semibold text-ink-muted">
        {failed ? 'Sign-in failed. Redirecting…' : 'Finishing sign-in…'}
      </p>
    </div>
  );
};
