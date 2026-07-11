import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { CurriculumResource } from '../types';
import { safeHref } from '../../lib/safeHref';

/** A single resource link row (used in the topic body and the subject Resources
 *  list). Renders a safe external link, or plain text when the URL is unsafe. */
export const ResourceRow: React.FC<{ resource: CurriculumResource }> = ({ resource }) => {
  const href = safeHref(resource.url);
  const inner = (
    <span className="inline-flex items-center gap-2">
      <BookOpen className="h-3.5 w-3.5 text-ink-subtle" />
      <span className="font-semibold">{resource.name}</span>
      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-subtle">{resource.type}</span>
      {href && <ExternalLink className="h-3 w-3 text-accent" />}
    </span>
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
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
      <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Resources</h3>
      <div className="mt-2.5 rounded-2xl border border-subtle bg-card p-2 shadow-card">
        {resources.map((r) => (
          <ResourceRow key={r.id} resource={r} />
        ))}
      </div>
    </div>
  );
};
