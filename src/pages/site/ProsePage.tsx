import React from 'react';
import { usePageTitle } from '../../hooks/usePageTitle';

/** Shared wrapper giving About / Privacy / Terms / Help consistent, themed typography. */
export const ProsePage: React.FC<{
  title: string;
  subtitle?: string;
  updated?: string;
  /** Browser-tab title; falls back to `title`. */
  docTitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, updated, docTitle, children }) => {
  usePageTitle(docTitle ?? title);
  return (
  <div className="mx-auto max-w-3xl px-4 py-14 md:px-6 md:py-20">
    <header className="mb-10">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">{title}</h1>
      {subtitle && <p className="mt-3 text-lg text-ink-muted">{subtitle}</p>}
      {updated && (
        <p className="mt-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Last updated {updated}</p>
      )}
    </header>
    <div
      className="text-[15px] leading-relaxed text-ink-muted [&_a]:font-semibold [&_a]:text-accent hover:[&_a]:underline [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-ink [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_p]:mt-4 [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6"
    >
      {children}
    </div>
  </div>
  );
};
