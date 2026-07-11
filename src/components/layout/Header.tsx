import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, RefreshCw } from 'lucide-react';
import { Logo } from '../Logo';
import { AccountMenu } from '../AccountMenu';
import { ThemeToggle } from '../ThemeToggle';
import { Badge, Button } from '../../ui';
import { useInstall, useSync } from '../../context/AppDataContext';

/** Signed-in app header: brand, cloud-sync status, PWA install, theme toggle, account.
 *  Reads only sync + install (no progress) so it no longer re-renders on every
 *  note keystroke / topic toggle (H1). */
export const Header: React.FC = () => {
  const { sync, syncLabel, saveNow, handleReset } = useSync();
  const { installPrompt, handleInstall } = useInstall();

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-subtle bg-elevated/80 px-4 py-3 backdrop-blur-xl md:px-12 md:py-4">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/app/dashboard"
          className="group flex min-w-0 items-center gap-2.5 text-ink"
          aria-label="Lattice — dashboard"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-subtle bg-card text-accent shadow-card transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-3">
            <Logo size={22} variant="mark" />
          </span>
          <div className="min-w-0">
            <span className="block truncate font-display text-base font-semibold tracking-tight md:text-lg">Lattice</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle sm:block">
              Foundations → Core CS → AI/ML → Robotics
            </span>
          </div>
        </Link>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {sync === 'offline' ? (
          <button
            type="button"
            onClick={() => saveNow()}
            title="Progress isn't syncing to the cloud. Tap to retry."
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
          >
            <RefreshCw className="h-3 w-3" /> <span className="hidden sm:inline">Retry sync</span>
          </button>
        ) : (
          <Badge tone="success" className="py-1.5" aria-live="polite">
            {sync === 'saving' ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            <span className="hidden sm:inline">{syncLabel}</span>
          </Badge>
        )}
        {installPrompt && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleInstall}
            aria-label="Install app"
            className="shrink-0 uppercase"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Install</span>
          </Button>
        )}
        <ThemeToggle />
        <AccountMenu onResetProgress={handleReset} />
      </div>
    </header>
  );
};
