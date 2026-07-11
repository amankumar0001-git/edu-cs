import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'accent' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

const base =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold tracking-tight transition-all duration-200 ease-out active:translate-y-px disabled:opacity-55 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-contrast text-contrast-fg shadow-card hover:bg-accent hover:text-accent-fg hover:shadow-glow',
  accent: 'bg-accent text-accent-fg shadow-card hover:bg-accent-hover hover:shadow-glow',
  outline: 'border border-strong bg-card/40 text-ink-muted hover:border-accent hover:text-accent hover:bg-accent-soft',
  ghost: 'text-ink-muted hover:bg-muted hover:text-ink',
  danger: 'bg-red-600 text-white shadow-card hover:bg-red-700',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-5 py-3 text-sm',
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
};

/** The app's canonical button (M2). Codifies the repeated pill-button Tailwind
 *  so call sites stop re-deriving it. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, disabled, className, children, ...rest }, ref) => (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
