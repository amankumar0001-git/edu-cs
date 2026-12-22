import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, User as UserIcon, ChevronDown, Sparkles, RotateCcw, Shield, Download, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress, useSync } from '../context/AppDataContext';
import { ApiError, deleteAccount, exportAccount } from '../api';
import { progressScope, readProgressValue } from '../hooks/usePersistentState';
import { useModalA11y } from './useModalA11y';
import { GuestUpgradeModal } from './GuestUpgradeModal';

const initialsOf = (user: { email: string | null; full_name: string | null }): string => {
  if (user.full_name) {
    return user.full_name
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }
  return (user.email ?? '?').slice(0, 2).toUpperCase();
};

const AccountDataDialog: React.FC<{
  action: 'export' | 'delete';
  onClose: () => void;
  onDeleted: () => Promise<void>;
}> = ({ action, onClose, onDeleted }) => {
  const { isLocalGuest, sharedDevice } = useAuth();
  const progress = useProgress();
  const { saveNow } = useSync();
  const ref = useRef<HTMLDivElement>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const removing = action === 'delete';
  const dismiss = () => { if (!busy) onClose(); };
  useModalA11y(ref, dismiss);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (removing) {
        if (isLocalGuest) return;
        await deleteAccount(password || undefined);
        await onDeleted();
        return;
      }
      if (!isLocalGuest && !await saveNow()) {
        setError('Your latest changes have not synced. Reconnect and try again.');
        return;
      }
      const { completed: _completed, weak: _weak, ...snapshot } = progress;
      const data = isLocalGuest ? { progress: snapshot } : await exportAccount();
      if (!ref.current) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'lattice-progress.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onClose();
    } catch (err) {
      setError(removing && err instanceof ApiError && err.status === 400
        ? 'Check your current password and try again.'
        : 'Could not complete this request. Check your connection and retry.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" onClick={dismiss}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="account-data-title"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-subtle bg-card p-6 text-ink shadow-pop"
        onClick={(event) => event.stopPropagation()}>
        <h2 id="account-data-title" className="font-display text-xl font-semibold">
          {removing ? 'Delete your account?' : 'Download your data'}
        </h2>
        <form onSubmit={submit} className="mt-3 space-y-4 text-sm leading-relaxed" aria-busy={busy}>
          {removing ? (
            <>
              <p>You'll lose access immediately on every device. Your account and progress will be scheduled for deletion. Download a copy first if you need one.</p>
              <label className="block">Current password (leave empty for Google)
                <input type="password" autoComplete="current-password" maxLength={128} disabled={busy}
                  className="mt-1 w-full rounded-lg border border-subtle bg-muted p-3"
                  value={password} onChange={event => setPassword(event.target.value)} />
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" required disabled={busy} /> I want to delete my account and all progress.
              </label>
            </>
          ) : (
            <p>The JSON file includes {isLocalGuest ? 'your guest progress' : 'your account details and progress'}, including personal notes. {sharedDevice ? 'It will stay on this shared device even after you leave. ' : ''}Keep it somewhere private.</p>
          )}
          {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" disabled={busy} className="rounded-full border border-subtle px-4 py-2 font-semibold" onClick={dismiss}>Cancel</button>
            <button type="submit" disabled={busy} className={`rounded-full px-4 py-2 font-semibold disabled:opacity-60 ${removing ? 'bg-red-700 text-white' : 'bg-contrast text-contrast-fg'}`}>
              {busy ? 'Working…' : removing ? 'Delete account' : 'Download JSON'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};

export const AccountMenu: React.FC<{ onResetProgress?: () => void | Promise<void> }> = ({ onResetProgress }) => {
  const { user, isGuest, isLocalGuest, sharedDevice, logout } = useAuth();
  const { syncLabel, saveNow } = useSync();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [action, setAction] = useState<'export' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  const leave = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isLocalGuest && (sharedDevice || syncLabel === 'Unsaved') &&
          !window.confirm('Leaving will discard guest work from this tab. Exit anyway?')) return;
      if (!isLocalGuest && readProgressValue(progressScope(user.id, sharedDevice), 'pending') === 'true' &&
          !await saveNow() && !window.confirm('Some changes have not synced. Log out and discard those changes?')) return;
      await leave();
    } finally {
      setBusy(false);
    }
  };
  const reset = async () => {
    if (busy || !window.confirm('Clear all progress and notes? This cannot be undone.')) return;
    setBusy(true);
    try {
      await onResetProgress?.();
      setFeedback('Progress cleared.');
    } catch {
      setFeedback('Could not clear progress. Reconnect and try again.');
    } finally {
      setBusy(false);
    }
  };
  const showDialog = (which: 'export' | 'delete' | 'upgrade') => {
    triggerRef.current?.focus();
    setOpen(false);
    if (which === 'upgrade') setUpgradeOpen(true);
    else setAction(which);
  };

  const label = isGuest ? 'Guest' : user.full_name || user.email || 'Account';

  return (
    <>
      {isGuest && (
        <button
          type="button"
          onClick={() => { setOpen(false); setUpgradeOpen(true); }}
          disabled={busy}
          className="hidden sm:inline-flex items-center gap-2 rounded-full bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-glow"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Save progress
        </button>
      )}

      <div className="relative" ref={ref}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => { setFeedback(''); setOpen((v) => !v); }}
          aria-expanded={open}
          aria-label={`Account menu: ${label}`}
          className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card py-1.5 pl-1.5 pr-3 shadow-card transition-colors hover:border-strong"
        >
          {user.avatar_url ? (
            <img referrerPolicy="no-referrer" src={user.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover" />
          ) : (
            <span
              className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold text-contrast-fg ${
                isGuest ? 'bg-ink-subtle' : 'bg-contrast'
              }`}
            >
              {isGuest ? <UserIcon className="w-3.5 h-3.5" /> : initialsOf(user)}
            </span>
          )}
          <span className="hidden md:block max-w-[10rem] truncate text-xs font-semibold text-ink">
            {label}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-ink-subtle" />
        </button>

        {open && (
          <div className="absolute right-0 mt-2 max-h-[75dvh] w-72 overflow-y-auto rounded-2xl border border-subtle bg-card p-2 shadow-pop" aria-busy={busy}>
            <div className="px-3 py-2">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
                {isGuest ? 'Guest session' : 'Signed in as'}
              </p>
              <p className="mt-0.5 break-words text-sm font-semibold text-ink">
                {isLocalGuest
                  ? syncLabel === 'Unsaved' ? 'Storage unavailable. Download your work before leaving.'
                    : sharedDevice ? 'Guest work is cleared when you leave this tab or exit.'
                    : 'Guest work stays in this browser after you exit.'
                  : isGuest ? 'Progress saved to your guest account' : user.email}
              </p>
              {!isLocalGuest && sharedDevice && <p className="mt-1 text-xs text-ink-muted">Shared device. Sign out when finished.</p>}
            </div>

            {isGuest && (
              <button
                type="button"
                disabled={busy}
                onClick={() => showDialog('upgrade')}
                className="mt-1 flex w-full items-center gap-2 rounded-xl bg-accent-soft px-3 py-2.5 text-sm font-semibold text-accent ring-1 ring-accent/15 transition-colors hover:bg-accent hover:text-accent-fg"
              >
                <Sparkles className="w-4 h-4" />
                Create an account
              </button>
            )}

            {user.is_superuser && (
              <Link
                to="/app/admin"
                onClick={() => setOpen(false)}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-muted hover:text-accent"
              >
                <Shield className="h-4 w-4" />
                Content admin
              </Link>
            )}

            <button type="button" disabled={busy} onClick={() => showDialog('export')}
              className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-muted">
              <Download className="h-4 w-4" /> Download my data
            </button>
            {onResetProgress && (
              <button
                type="button"
                disabled={busy}
                onClick={reset}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-muted hover:text-amber-700 dark:hover:text-amber-400"
              >
                <RotateCcw className="w-4 h-4" />
                {isLocalGuest ? 'Clear guest progress' : 'Reset progress'}
              </button>
            )}
            {!isLocalGuest && (
              <button type="button" disabled={busy} onClick={() => showDialog('delete')}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-muted dark:text-red-300">
                <Trash2 className="h-4 w-4" /> Delete account
              </button>
            )}
            {feedback && <p role="status" className="px-3 py-2 text-sm text-ink">{feedback}</p>}

            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
              className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-muted hover:text-red-600 dark:hover:text-red-400"
            >
              <LogOut className="w-4 h-4" />
              {isGuest ? 'Exit guest session' : 'Log out'}
            </button>
          </div>
        )}
      </div>

      {upgradeOpen && <GuestUpgradeModal open onClose={() => setUpgradeOpen(false)} />}
      {action && <AccountDataDialog action={action} onClose={() => setAction(null)} onDeleted={leave} />}
    </>
  );
};
