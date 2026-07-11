import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { SubjectDetail } from '../types';
import type { TopicStatus } from '../../api';
import { topicKey } from '../progress';
import { TopicRow } from './TopicRow';

type Chapters = SubjectDetail['chapters'];

/** Chapters + topics accordion (M1). Owns per-subject expand state (first chapter
 *  open by default) and which topic's AI tutor is showing (one at a time). Re-mount
 *  it per subject with `key={slug}` to reset that state. */
export const ChapterList: React.FC<{
  chapters: Chapters;
  subjectTitle: string;
  completed: Set<string>;
  weak: Set<string>;
  topicStatus: Record<string, TopicStatus>;
  onSetTopicStatus: (id: number, status: TopicStatus | 'not-started') => void;
  onCycleTopicStatus: (id: number) => void;
  onToggleWeak: (id: number) => void;
}> = ({
  chapters,
  subjectTitle,
  completed,
  weak,
  topicStatus,
  onSetTopicStatus,
  onCycleTopicStatus,
  onToggleWeak,
}) => {
  const [open, setOpen] = useState<Record<number, boolean>>(() =>
    chapters.length ? { [chapters[0].id]: true } : {},
  );
  const [aiTopic, setAiTopic] = useState<number | null>(null);

  return (
    <div className="space-y-3">
      <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Chapters & topics</h3>
      {chapters.length === 0 && <p className="text-sm text-ink-subtle">Detailed content coming soon.</p>}
      {chapters.map((ch) => {
        const isOpen = open[ch.id];
        const chDone = ch.topics.filter((t) => completed.has(topicKey(t.id))).length;
        return (
          <div key={ch.id} className="overflow-hidden rounded-2xl border border-subtle bg-card shadow-card">
            <button
              type="button"
              onClick={() => setOpen((p) => ({ ...p, [ch.id]: !p[ch.id] }))}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50"
              aria-expanded={Boolean(isOpen)}
            >
              <div className="min-w-0">
                <p className="font-semibold tracking-tight text-ink">{ch.title}</p>
                {ch.summary && <p className="mt-0.5 text-xs text-ink-muted">{ch.summary}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[10px] font-medium text-ink-subtle">
                  {chDone}/{ch.topics.length}
                </span>
                <ChevronDown className={`h-5 w-5 text-ink-subtle transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {isOpen && (
              <div className="divide-y divide-subtle border-t border-subtle">
                {ch.topics.map((tp) => (
                  <TopicRow
                    key={tp.id}
                    topic={tp}
                    subjectTitle={subjectTitle}
                    done={completed.has(topicKey(tp.id))}
                    isWeak={weak.has(topicKey(tp.id))}
                    status={topicStatus[topicKey(tp.id)]}
                    aiOpen={aiTopic === tp.id}
                    onToggleAi={() => setAiTopic((cur) => (cur === tp.id ? null : tp.id))}
                    onCycleStatus={() => onCycleTopicStatus(tp.id)}
                    onSetStatus={(s) => onSetTopicStatus(tp.id, s)}
                    onToggleWeak={() => onToggleWeak(tp.id)}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
