import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Loader2, AlertCircle, Check, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleButton } from '../pages/auth/GoogleButton';
import { useModalA11y } from './useModalA11y';

const inputClass =
  'w-full rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:bg-card focus:border-accent focus:ring-4 focus:ring-accent/15';

export const GuestUpgradeModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { upgradeGuest } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalA11y(panelRef, onClose, open);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await upgradeGuest(email, password, fullName || undefined);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(
        message.includes('already exists')
          ? 'An account with this email already exists.'
          : 'Could not save your account. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-upgrade-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-upgrade-title"
<<<<<<< HEAD
            className="w-full max-w-md max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-3xl bg-card p-6 shadow-2xl md:p-8"
=======
            className="w-full max-w-md rounded-3xl border border-subtle bg-card p-6 md:p-8 shadow-pop"
>>>>>>> 9a9e1f919f4ee6ac084c1197eb94f143f7150aee
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-emerald-700 ring-1 ring-emerald-500/15 dark:bg-emerald-500/10 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" /> Keep your progress
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 id="guest-upgrade-title" className="mt-4 font-display text-2xl font-semibold tracking-tight">
              Save your account
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              You're studying as a guest. Create an account to sync your progress across
              devices — everything you've done so far carries over.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
              <input
                type="text"
                autoComplete="name"
                aria-label="Name (optional)"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
                placeholder="Name (optional)"
              />
              <input
                type="email"
                required
                autoComplete="email"
                aria-label="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="you@example.com"
              />
              <div>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  aria-label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                  placeholder="Password (8+ characters)"
                />
                <p
                  className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold ${
                    password.length >= 8 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-muted'
                  }`}
                >
                  <Check className="w-3 h-3" /> 8+ characters
                </p>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-contrast px-4 py-3 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Save my account
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
              <div className="h-px flex-1 bg-subtle" />
              or
              <div className="h-px flex-1 bg-subtle" />
            </div>
            <GoogleButton label="Continue with Google" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
