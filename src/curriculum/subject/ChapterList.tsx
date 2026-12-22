import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Circle, Flag } from 'lucide-react';
import type { CurriculumChapter } from '../types';
import { topicKey } from '../progress';

/** A compact directory keeps the full course reachable from the current lesson. */
export function ChapterList({ chapters, activeId, completed, weak, onSelect }: {
  chapters: CurriculumChapter[];
  activeId?: number;
  completed: Set<string>;
  weak: Set<string>;
  onSelect: (id: number) => void;
}) {
  const current = chapters.find(ch => ch.topics.some(t => t.id === activeId));
  const [open, setOpen] = useState<Record<number, boolean>>({});
  useEffect(() => {
    if (current) setOpen(prev => ({ ...prev, [current.id]: true }));
  }, [current]);

  return (
    <section className="space-y-3">
      <h3 className="text-base font-semibold text-ink">Chapters and topics</h3>
      {!chapters.length && <p className="text-sm text-ink-muted">Detailed content coming soon.</p>}
      {chapters.map(ch => {
        const isOpen = !!open[ch.id];
        const count = ch.topics.filter(t => completed.has(topicKey(t.id))).length;
        return (
          <div key={ch.id} className="overflow-hidden rounded-2xl border border-subtle bg-card shadow-card">
            <button type="button" aria-expanded={isOpen}
              onClick={() => setOpen(prev => ({ ...prev, [ch.id]: !isOpen }))}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-muted/50">
              <span className="min-w-0 font-semibold text-ink">{ch.title}</span>
              <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-ink-muted">
                {count}/{ch.topics.length}
                <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {isOpen && (
              <div className="divide-y divide-subtle border-t border-subtle">
                {ch.summary && <p className="px-4 py-3 text-sm leading-relaxed text-ink-muted">{ch.summary}</p>}
                {ch.topics.map(topic => {
                  const done = completed.has(topicKey(topic.id));
                  const active = topic.id === activeId;
                  return (
                    <button type="button" key={topic.id} onClick={() => onSelect(topic.id)}
                      aria-current={active ? 'step' : undefined}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted ${active ? 'bg-accent-soft font-semibold text-accent-soft-fg' : 'text-ink'}`}>
                      {done
                        ? <CheckCircle2 aria-label="Completed" className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                        : <Circle className="h-4 w-4 shrink-0 text-ink-muted" />}
                      {topic.title}
                      {weak.has(topicKey(topic.id)) && <Flag aria-label="Flagged for revision" className="ml-auto h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
