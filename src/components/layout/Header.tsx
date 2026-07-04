import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, RefreshCw } from 'lucide-react';
import { Logo } from '../Logo';
import { AccountMenu } from '../AccountMenu';
import { ThemeToggle } from '../ThemeToggle';
import { useAppData } from '../../context/AppDataContext';

/** Signed-in app header: brand, cloud-sync status, PWA install, theme toggle, account. */
export const Header: React.FC = () => {
  const { sync, syncLabel, saveNow, installPrompt, handleInstall, handleReset } = useAppData();

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-subtle bg-elevated/90 px-4 py-3 backdrop-blur-md md:px-12 md:py-4">
      <div className="flex min-w-0 items-center gap-3">
        <Link to="/app/dashboard" className="flex min-w-0 items-center gap-2.5 text-ink" aria-label="Lattice — dashboard">
          <Logo size={30} variant="mark" />
          <div className="min-w-0">
            <span className="block truncate text-base font-black tracking-tight md:text-lg">Lattice</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-ink-subtle sm:block">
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
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            title="Progress isn't syncing to the cloud. Tap to retry."
          >
            <RefreshCw className="h-3 w-3" /> <span className="hidden sm:inline">Retry sync</span>
          </button>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
            aria-live="polite"
          >
            {sync === 'saving' ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            <span className="hidden sm:inline">{syncLabel}</span>
          </span>
        )}
        {installPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            aria-label="Install app"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-contrast px-3 py-2 text-xs font-bold uppercase text-contrast-fg transition-colors hover:bg-accent hover:text-accent-fg"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Install</span>
          </button>
        )}
        <ThemeToggle />
        <AccountMenu onResetProgress={handleReset} />
      </div>
    </header>
  );
};
