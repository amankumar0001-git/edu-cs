import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AuthCallback: React.FC = () => {
  const { completeGoogle } = useAuth();
  const navigate = useNavigate();
  const pending = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let active = true;
    // Only one request may redeem the cookie, including during StrictMode probes.
    pending.current ??= completeGoogle();
    const finish = (to: string) => { if (active) navigate(to, { replace: true }); };
    void pending.current.then(
      () => finish('/app/dashboard'),
      () => finish('/login?error=google_auth_failed'),
    );
    return () => { active = false; };
  }, [completeGoogle, navigate]);

  return (
    <div role="status" className="min-h-screen bg-surface text-ink flex flex-col items-center justify-center gap-4">
      <Loader2 aria-hidden="true" className="w-8 h-8 motion-safe:animate-spin text-accent" />
      <p className="text-sm font-semibold text-ink-muted">Finishing sign-in…</p>
    </div>
  );
};
