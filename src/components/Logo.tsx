import React from 'react';

/**
 * The Lattice brand mark: a Hasse diagram of a lattice (the classic diamond —
 * bottom node rises through two mid nodes to a single top node). It mirrors the
 * product's core mechanic: prerequisites flow upward, and the top node — the
 * "next unlock" — is rendered in the accent colour.
 *
 * Edges + lower nodes use `currentColor`, so the mark inherits the surrounding
 * text colour and themes automatically. Only the apex node uses the accent token.
 */
export const LogoMark: React.FC<{ size?: number; className?: string; title?: string }> = ({
  size = 28,
  className,
  title = 'Lattice',
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    className={className}
    role="img"
    aria-label={title}
    fill="none"
  >
    <g stroke="currentColor" strokeWidth={1.75} strokeLinecap="round">
      <path d="M12 4.8 L5.7 12" />
      <path d="M12 4.8 L18.3 12" />
      <path d="M5.7 12 L12 19.2" />
      <path d="M18.3 12 L12 19.2" />
    </g>
    <circle cx="5.7" cy="12" r="2.5" fill="currentColor" stroke="none" />
    <circle cx="18.3" cy="12" r="2.5" fill="currentColor" stroke="none" />
    <circle cx="12" cy="19.2" r="2.5" fill="currentColor" stroke="none" />
    <circle cx="12" cy="4.8" r="2.7" fill="var(--accent)" stroke="none" />
  </svg>
);

/**
 * Full logo lockup: the mark plus the "Lattice" wordmark. `variant="mark"` renders
 * the mark alone. Colour is inherited from the parent (`text-ink`, `text-white`, …).
 */
export const Logo: React.FC<{
  size?: number;
  variant?: 'mark' | 'full';
  className?: string;
  markClassName?: string;
}> = ({ size = 28, variant = 'full', className, markClassName }) => {
  if (variant === 'mark') {
    return <LogoMark size={size} className={className ?? markClassName} />;
  }
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <LogoMark size={size} className={markClassName} />
      <span className="text-lg font-black tracking-tight">Lattice</span>
    </span>
  );
};
