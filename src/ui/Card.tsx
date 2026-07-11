import React from 'react';
import { cn } from './cn';

export type CardProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Tailwind padding utility; set '' for no padding (e.g. media cards). */
  padding?: string;
};

/** The app's surface card (M2): rounded, hairline-bordered panel on --card. */
export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ padding = 'p-6', className, children, ...rest }, ref) => (
    <div ref={ref} className={cn('rounded-2xl border border-subtle bg-card shadow-card', padding, className)} {...rest}>
      {children}
    </div>
  ),
);
Card.displayName = 'Card';
