import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { usePageTitle } from '../../hooks/usePageTitle';

export const NotFound: React.FC = () => {
  usePageTitle('Page not found');
  return (
  <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center md:py-32">
    <Logo size={44} variant="mark" className="text-ink" />
    <p className="mt-8 font-mono text-6xl font-black tracking-tight text-ink">404</p>
    <h1 className="mt-3 text-2xl font-black tracking-tight text-ink">This page took a wrong turn</h1>
    <p className="mt-2 text-ink-muted">
      The page you're looking for doesn't exist or has moved. Let's get you back on the path.
    </p>
    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
      <Link
        to="/"
        className="inline-flex items-center gap-2 rounded-full bg-contrast px-5 py-2.5 text-sm font-bold text-contrast-fg transition-colors hover:bg-accent hover:text-accent-fg"
      >
        <Home className="h-4 w-4" /> Back home
      </Link>
      <Link
        to="/app/curriculum"
        className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-5 py-2.5 text-sm font-bold text-ink-muted transition-colors hover:border-strong hover:text-ink"
      >
        <Compass className="h-4 w-4" /> Explore the roadmap
      </Link>
    </div>
  </div>
  );
};
