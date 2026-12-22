import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { CurriculumTopic } from '../types';
import type { TopicStatus } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { Markdown } from '../Markdown';
import { TopicStatusControl } from '../TopicStatusControl';
import { AiTutorPanel } from '../AiTutorPanel';
import { openingExample } from '../localPractice';
import { ResourceList } from './ResourceRow';

/** Render only the selected lesson, keeping reference material available on demand. */
export function TopicRow({ topic, subjectTitle, subjectSlug, status, isWeak, onCycleStatus, onSetStatus, onToggleWeak }: {
  topic: CurriculumTopic;
  subjectTitle: string;
  subjectSlug: string;
  status?: TopicStatus;
  isWeak: boolean;
  onCycleStatus: () => void;
  onSetStatus: (status: TopicStatus | 'not-started') => void;
  onToggleWeak: () => void;
}) {
  const { isGuest } = useAuth();
  const [open, setOpen] = useState(false);
  const example = openingExample(subjectSlug, topic.title);
  const paragraphs = topic.notes?.trim().split(/\n\s*\n/) || [];
  const preview = paragraphs[0];
  const more = paragraphs.slice(1).join('\n\n');

  return (
    <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
      <h3 className="font-display text-xl font-semibold leading-snug tracking-tight text-ink">{topic.title}</h3>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TopicStatusControl status={status} isWeak={isWeak} onCycle={onCycleStatus}
          onSet={onSetStatus} onToggleWeak={onToggleWeak} />
        <span className="text-xs text-ink-muted">{topic.importance === 'high' ? 'Core idea' : topic.importance === 'medium' ? 'Build your skills' : 'Go further'}</span>
      </div>
      {preview && <Markdown text={preview} className="text-[15px] leading-7 text-ink" />}
      {!open && example && (
        <div className="space-y-1 rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-ink">
          <h4 className="font-semibold">Try it yourself</h4>
          <p>{example.setup}</p>
          <p className="font-medium">{example.question}</p>
        </div>
      )}
      <div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-soft px-4 text-sm font-semibold text-accent-soft-fg hover:underline">
          <Sparkles className="h-4 w-4" />
          {open ? 'Hide practice' : isGuest ? 'Practice this lesson' : 'Ask the AI tutor'}
        </button>
        {open && (
          <AiTutorPanel context={`${subjectTitle} → ${topic.title}`} subjectSlug={subjectSlug}
            topicTitle={topic.title} topicId={topic.id} notes={topic.notes ?? undefined} />
        )}
      </div>
      {(more || topic.subtopics.length > 0) && (
        <details className="border-t border-subtle pt-2">
          <summary className="cursor-pointer py-2 text-sm font-semibold text-ink">Read the full explanation</summary>
          {more && <Markdown text={more} className="mt-1 text-[15px] leading-7 text-ink" />}
          {topic.subtopics.length > 0 && (
            <ul className="mt-3 space-y-2">
              {topic.subtopics.map(st => (
                <li key={st.id} className="text-sm leading-relaxed text-ink-muted">
                  <span className="font-semibold text-ink">{st.title}</span>
                  {st.notes && <Markdown text={st.notes} className="mt-1" />}
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
      <ResourceList resources={topic.resources} />
    </div>
  );
}
