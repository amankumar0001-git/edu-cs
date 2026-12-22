import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { LogoMark } from './Logo';

export type WelcomeCardProps = {
  /** The subject to point a brand-new learner at (the first unlocked one). */
  firstSubjectTitle?: string;
  onStart?: () => void;
  onDismiss: () => void;
};

/**
 * A warm, one-time first-run greeting on the dashboard. Deliberately NOT a modal
 * wizard — it sits in the flow, reassures, and offers a single clear first step.
 * Dismissible and remembered per user (see useUiPref in DashboardPage).
 */
export const WelcomeCard: React.FC<WelcomeCardProps> = ({ firstSubjectTitle, onStart, onDismiss }) => {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -12 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-3xl border border-subtle bg-card p-6 shadow-card md:p-7"
    >
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-accent/10 blur-3xl" />

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss welcome"
        className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-full text-ink-subtle transition-colors hover:bg-muted hover:text-ink"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="relative flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-accent/20 shadow-card">
          <LogoMark size={24} />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-accent">
            First lesson
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">Welcome to Lattice.</h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-muted">
            {firstSubjectTitle ? `Begin with ${firstSubjectTitle}. ` : ''}Read one idea, try a short example, then check your answer.
          </p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            Use the flag on any lesson you want to revisit. You’ll find it in Revision.
          </p>

          {firstSubjectTitle && onStart && (
            <button
              type="button"
              onClick={onStart}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-contrast px-5 py-2.5 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
            >
              Start first lesson <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};
