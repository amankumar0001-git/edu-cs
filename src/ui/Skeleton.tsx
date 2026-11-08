import React from 'react';
import { cn } from './cn';

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

/** Shimmering placeholder block (M3). Size it with width/height utilities via
 *  className, e.g. <Skeleton className="h-4 w-24" />. Decorative → aria-hidden. */
export const Skeleton: React.FC<SkeletonProps> = ({ className, ...rest }) => (
  <div
    aria-hidden="true"
    className={cn('relative overflow-hidden rounded-lg bg-muted animate-shimmer', className)}
    {...rest}
  />
);

/** A few stacked skeleton lines (last line shorter), for text placeholders. */
export const SkeletonText: React.FC<{ lines?: number; className?: string }> = ({ lines = 3, className }) => (
  <div className={cn('space-y-2', className)}>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton key={i} className={cn('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')} />
    ))}
  </div>
);
