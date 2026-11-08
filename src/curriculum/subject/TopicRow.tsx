import React from 'react';
import { Sparkles } from 'lucide-react';
import type { SubjectDetail } from '../types';
import type { TopicStatus } from '../../api';
import { Markdown } from '../Markdown';
import { TopicStatusControl } from '../TopicStatusControl';
import { AiTutorPanel } from '../AiTutorPanel';
import { ResourceRow } from './ResourceRow';

export type TopicDetail = SubjectDetail['chapters'][number]['topics'][number];

const importanceStyle: Record<string, string> = {
  high: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-red-100 dark:border-red-500/20',
  medium: 'bg-accent-soft text-accent-soft-fg border-accent-soft',
  low: 'bg-muted text-ink-muted border-subtle',
};

export const TopicRow: React.FC<{
  topic: TopicDetail;
  subjectTitle: string;
  done: boolean;
  isWeak: boolean;
  status: TopicStatus | undefined;
  aiOpen: boolean;
  onToggleAi: () => void;
  onCycleStatus: () => void;
  onSetStatus: (status: TopicStatus | 'not-started') => void;
  onToggleWeak: () => void;
}> = ({
  topic,
  subjectTitle,
  done,
  isWeak,
  status,
  aiOpen,
  onToggleAi,
  onCycleStatus,
  onSetStatus,
  onToggleWeak,
}) => (
  <div className="px-4 py-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`font-semibold ${done ? 'text-ink-subtle' : 'text-ink'}`}>{topic.title}</span>
          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize tracking-normal ${importanceStyle[topic.importance]}`}>
            {topic.importance}
          </span>
        </div>
      </div>
      <TopicStatusControl
        status={status}
        isWeak={isWeak}
        onCycle={onCycleStatus}
        onSet={onSetStatus}
        onToggleWeak={onToggleWeak}
      />
    </div>
    <div className="mt-2">
      <div className="min-w-0 flex-1">
        {topic.notes && <Markdown text={topic.notes} className="mt-2 text-sm leading-relaxed text-ink-muted" />}
        {topic.subtopics.length > 0 && (
          <ul className="mt-2 space-y-1">
            {topic.subtopics.map((st) => (
            <li key={st.id} className="text-[15px] leading-relaxed text-ink-muted">
                <span className="font-semibold text-ink">• {st.title}</span>
                {st.notes && <span className="text-ink-muted"> — {st.notes}</span>}
              </li>
            ))}
          </ul>
        )}
        {topic.resources.length > 0 && (
          <div className="mt-2">
            {topic.resources.map((r) => (
              <ResourceRow key={r.id} resource={r} />
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={onToggleAi}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {aiOpen ? 'Hide AI tutor' : 'Ask the AI tutor'}
        </button>
        {aiOpen && (
          <div className="mt-3">
            <AiTutorPanel context={`${subjectTitle} → ${topic.title}`} />
          </div>
        )}
      </div>
    </div>
  </div>
);
