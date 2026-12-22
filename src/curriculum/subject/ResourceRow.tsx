import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { CurriculumResource } from '../types';
import { safeHref } from '../../lib/safeHref';

/** A single resource link row (used in the topic body and the subject Resources
 *  list). Renders a safe external link, or plain text when the URL is unsafe. */
export const ResourceRow: React.FC<{ resource: CurriculumResource }> = ({ resource }) => {
  const href = safeHref(resource.url);
  const inner = (
    <span className="inline-flex max-w-full flex-wrap items-center gap-2">
      <BookOpen className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
      <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{resource.name}</span>
      <span className="text-xs font-semibold capitalize tracking-wide text-ink-subtle">{resource.type}</span>
      {href && <ExternalLink className="h-3 w-3 text-accent" />}
    </span>
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-accent-soft"
    >
      {inner}
    </a>
  ) : (
    <div className="rounded-lg px-3 py-2 text-sm text-ink">{inner}</div>
  );
};

/** The subject-level Resources block (M1). */
export const ResourceList: React.FC<{ resources: CurriculumResource[] }> = ({ resources }) => {
  if (!resources.length) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">Resources</h3>
      <div className="mt-2.5 rounded-2xl border border-subtle bg-card p-2 shadow-card">
        {resources.map((r) => (
          <ResourceRow key={r.id} resource={r} />
        ))}
      </div>
    </div>
  );
};
