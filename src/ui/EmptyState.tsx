import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from './cn';

export type EmptyStateProps = {
  /** Icon chip contents (a lucide icon). */
  icon: React.ReactNode;
  heading: string;
  body: React.ReactNode;
  /** Optional call-to-action. Provide `to` for a router link. */
  cta?: { label: string; to: string };
  /** Tone of the icon chip. Defaults to the indigo accent. */
  tone?: 'accent' | 'emerald';
  className?: string;
};

const CHIP_TONE: Record<NonNullable<EmptyStateProps['tone']>, string> = {
  accent: 'bg-accent-soft text-accent ring-accent/20',
  emerald: 'bg-emerald-50 text-emerald-500 ring-emerald-500/20 dark:bg-emerald-500/10',
};

/**
 * A warm, Technical-Luxe empty state — the shared home for "nothing here yet"
 * moments so they read as an invitation, not a blank report card. Matches the
 * dashed-panel pattern already used across the app (Revise, Projects).
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  heading,
  body,
  cta,
  tone = 'accent',
  className,
}) => (
  <div
    className={cn(
      'rounded-3xl border border-dashed border-strong bg-card px-6 py-14 text-center shadow-card',
      className,
    )}
  >
    <div className={cn('mx-auto grid h-12 w-12 place-items-center rounded-2xl ring-1', CHIP_TONE[tone])}>
      {icon}
    </div>
    <p className="mt-3 font-display text-lg font-semibold text-ink">{heading}</p>
    <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{body}</p>
    {cta && (
      <Link
        to={cta.to}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-contrast px-5 py-2.5 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
      >
        {cta.label} <ArrowRight className="h-4 w-4" />
      </Link>
    )}
  </div>
);
