import React from 'react';
import { cn } from './cn';

export type ProgressBarProps = {
  /** 0–100; clamped. */
  value: number;
  className?: string;
  /** Track height utility. */
  size?: 'sm' | 'md';
  'aria-label'?: string;
};

/** Determinate progress track (M2). */
export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  className,
  size = 'md',
  'aria-label': ariaLabel,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
      className={cn(
        'w-full overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-subtle/60',
        size === 'sm' ? 'h-1.5' : 'h-2',
        className,
      )}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 shadow-[0_0_12px_-2px_var(--accent)] transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};
