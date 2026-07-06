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

  // Exchange the code exactly once (guarded against StrictMode double-invoke).
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const code = params.get('code');
    if (!code) {
      setFailed(true);
      return;
    }

    exchangeCode(code)
      .then(() => refreshUser())
      .then(() => {
        window.history.replaceState(null, '', window.location.pathname);
        navigate('/app/dashboard', { replace: true });
      })
      .catch(() => setFailed(true));
  }, [navigate, refreshUser]);

  // Delayed redirect on failure, with proper cleanup so we never navigate after
  // unmount (and the timer is cancelled if the component goes away).
  useEffect(() => {
    if (!failed) return undefined;
    const timer = window.setTimeout(
      () => navigate('/login?error=google_auth_failed', { replace: true }),
      1200,
    );
    return () => window.clearTimeout(timer);
  }, [failed, navigate]);

  return (
    <div className="min-h-screen bg-surface text-ink flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-8 h-8 animate-spin text-accent" />
      <p className="text-sm font-semibold text-ink-muted">
        {failed ? 'Sign-in failed. Redirecting…' : 'Finishing sign-in…'}
      </p>
    </div>
  );
};
