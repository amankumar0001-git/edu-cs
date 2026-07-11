import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '../Logo';
import { ThemeToggle } from '../ThemeToggle';
import { useAuth } from '../../context/AuthContext';

const NAV = [
  { to: '/about', label: 'About' },
  { to: '/help', label: 'Help' },
  { to: '/contact', label: 'Contact' },
];

/** Header for public marketing / institutional pages, with a mobile disclosure menu. */
export const PublicHeader: React.FC = () => {
  const { status } = useAuth();
  const authed = status === 'authenticated';
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-subtle bg-elevated/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-12 md:py-4">
        <Link to="/" className="inline-flex items-center gap-2 text-ink" aria-label="Lattice — home">
          <Logo size={30} variant="full" />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {authed ? (
            <Link
              to="/app/dashboard"
              className="inline-flex items-center rounded-full bg-contrast px-4 py-2 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
            >
              Open app
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-full px-3.5 py-2 text-sm font-semibold text-ink-muted transition-colors hover:text-ink sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="hidden items-center rounded-full bg-contrast px-4 py-2 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow sm:inline-flex"
              >
                Get started
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-subtle bg-card text-ink-muted transition-colors hover:border-strong hover:text-ink md:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <nav id="mobile-nav" className="border-t border-subtle bg-elevated px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-muted text-ink' : 'text-ink-muted hover:bg-muted hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="my-1 h-px bg-subtle" />
            {authed ? (
              <Link
                to="/app/dashboard"
                onClick={() => setOpen(false)}
                className="rounded-xl bg-contrast px-3 py-2.5 text-center text-sm font-semibold text-contrast-fg"
              >
                Open app
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-muted hover:text-ink"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setOpen(false)}
                  className="rounded-xl bg-contrast px-3 py-2.5 text-center text-sm font-semibold text-contrast-fg"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};
