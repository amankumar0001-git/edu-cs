import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X, Loader2, AlertCircle, Check, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api';
import { useProgress } from '../context/AppDataContext';
import { prepareGuestTransfer } from '../context/guestTransfer';
import { useModalA11y } from './useModalA11y';

const inputClass =
  'w-full rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:bg-card focus:border-accent focus:ring-4 focus:ring-accent/15';

export const GuestUpgradeModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { upgradeGuest, isLocalGuest, sharedDevice } = useAuth();
  const progress = useProgress();
  const reduce = useReducedMotion();
  const [transfer, setTransfer] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dismiss = () => { if (!busy) onClose(); };
  useModalA11y(panelRef, dismiss, open);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (password.length < 8 || password.length > 128) {
      setError('Use 8 to 128 characters for your password.');
      return;
    }
    if (!transfer) return;
    setError(null);
    setBusy(true);
    try {
      const copy = isLocalGuest ? await prepareGuestTransfer(progress, sharedDevice) : undefined;
      await upgradeGuest(email.trim(), password, fullName.trim() || undefined, copy);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError && [400, 409, 422].includes(err.status)
          ? 'Check your email and password or try a different email. Your guest progress is still here.'
          : 'Could not save your account. Your guest progress is still here. Check your connection and retry.',
      );
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismiss}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-upgrade-title"

            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-subtle bg-card p-6 md:p-8 shadow-pop"
            initial={reduce ? false : { opacity: 0, scale: 0.96, y: 12 }}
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
                onClick={dismiss}
                disabled={busy}
                aria-label="Close"
                className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 id="guest-upgrade-title" className="mt-4 font-display text-2xl font-semibold tracking-tight">
              Save your progress
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {isLocalGuest
                ? sharedDevice
                  ? 'Sign out before you close this shared tab. Create an account first if you want to keep your work.'
                  : 'Your guest work stays in this browser until you choose to move it to a new account.'
                : 'Create an account to keep your guest work and use it on other devices.'}
            </p>

            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4" aria-busy={busy}>
              <input
                type="text"
                disabled={busy}
                maxLength={120}
                autoComplete="name"
                aria-label="Name (optional)"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
                placeholder="Name (optional)"
              />
              <input
                type="email"
                disabled={busy}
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
                  disabled={busy}
                  maxLength={128}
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
              <label className="flex items-start gap-3 text-sm leading-relaxed text-ink">
                <input
                  type="checkbox" required disabled={busy} checked={transfer}
                  onChange={(event) => setTransfer(event.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-accent"
                />
                Move my guest progress, notes and study settings to this account and sync future changes across devices.
              </label>
              <button
                type="submit"
                disabled={busy || !transfer}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-contrast px-4 py-3 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {busy ? 'Saving…' : 'Create account and sync'}
              </button>
              <button type="button" disabled={busy} onClick={dismiss} className="text-sm font-semibold text-ink-muted">
                Keep studying as a guest
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
