import React from 'react';
import { cn } from './cn';

export type AlertTone = 'error' | 'success' | 'info' | 'warning';

const tones: Record<AlertTone, string> = {
  error:
    'border-red-100 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300',
  success:
    'border-emerald-100 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
  info: 'border-accent/20 bg-accent-soft text-accent-soft-fg',
  warning:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
};

export type AlertProps = React.HTMLAttributes<HTMLDivElement> & {
  tone?: AlertTone;
  /** Optional leading icon node (e.g. <AlertCircle className="h-4 w-4" />). */
  icon?: React.ReactNode;
};

/** Inline status/message banner (M2). Codifies the repeated auth-form alerts. */
export const Alert: React.FC<AlertProps> = ({ tone = 'info', icon, className, children, ...rest }) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={cn('flex items-start gap-2 rounded-xl border px-4 py-3 text-sm', tones[tone], className)}
    {...rest}
  >
    {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
    <span className="min-w-0">{children}</span>
  </div>
);
