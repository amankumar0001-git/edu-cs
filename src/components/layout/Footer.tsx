import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Linkedin, Twitter } from 'lucide-react';
import { Logo } from '../Logo';

type FooterLink = { label: string; to: string; external?: boolean };

const COLUMNS: { heading: string; links: FooterLink[] }[] = [
  {
    heading: 'Product',
    links: [
      { label: 'Dashboard', to: '/app/dashboard' },
      { label: 'Curriculum', to: '/app/curriculum' },
      { label: 'Get started', to: '/signup' },
      { label: 'Sign in', to: '/login' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Help & FAQ', to: '/help' },
      { label: 'Contact', to: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Service', to: '/terms' },
    ],
  },
];

// Replace these placeholders with your real profiles before launch.
const SOCIALS: { label: string; href: string; icon: React.ReactNode }[] = [
  { label: 'GitHub', href: '#', icon: <Github className="h-4 w-4" /> },
  { label: 'X (Twitter)', href: '#', icon: <Twitter className="h-4 w-4" /> },
  { label: 'LinkedIn', href: '#', icon: <Linkedin className="h-4 w-4" /> },
];

/** Site-wide footer, shared by the public and in-app layouts. */
export const Footer: React.FC = () => (
  <footer className="border-t border-subtle bg-surface">
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-12">
      <div className="max-w-xs">
        <Link to="/" className="inline-flex items-center gap-2 text-ink" aria-label="Lattice — home">
          <Logo size={28} variant="full" />
        </Link>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          A prerequisite-ordered path through Computer Science, AI/ML, and Robotics. Learn every topic that
          matters, in the right order.
        </p>
        <div className="mt-4 flex items-center gap-2">
          {SOCIALS.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noreferrer"
              aria-label={s.label}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-subtle bg-card text-ink-muted transition-colors hover:border-strong hover:text-ink"
            >
              {s.icon}
            </a>
          ))}
        </div>
      </div>

      {COLUMNS.map((col) => (
        <div key={col.heading}>
          <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">{col.heading}</h3>
          <ul className="mt-4 space-y-2.5">
            {col.links.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="text-sm font-semibold text-ink-muted transition-colors hover:text-accent">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>

    <div className="border-t border-subtle">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-ink-subtle sm:flex-row md:px-12">
        <p>© {new Date().getFullYear()} Lattice. All rights reserved.</p>
        <p className="font-mono uppercase tracking-widest">Structure your mastery.</p>
      </div>
    </div>
  </footer>
);
