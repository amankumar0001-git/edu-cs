import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ChevronRight, Trash2 } from 'lucide-react';
import { IMPORTANCE_LEVELS, type TopicContent } from './types';
import { SubtopicListEditor } from './SubtopicListEditor';
import { ResourceListEditor } from './ResourceListEditor';

export const TopicEditor: React.FC<{
  topic: TopicContent;
  onChange: (next: TopicContent) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}> = ({ topic, onChange, onRemove, onMoveUp, onMoveDown }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-subtle bg-surface">
      <div className="flex items-center gap-2 p-2.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open ? 'true' : 'false'}
          aria-label={open ? 'Collapse topic' : 'Expand topic'}
          className="shrink-0 rounded p-1 text-ink-subtle hover:text-accent"
        >
          <ChevronRight className={`h-4 w-4 transition-transform ${open ? 'rotate-90' : ''}`} />
        </button>
        <input
          value={topic.title}
          onChange={(e) => onChange({ ...topic, title: e.target.value })}
          placeholder="Topic title"
          aria-label="Topic title"
          className="h-8 min-w-0 flex-1 rounded-md border border-subtle bg-card px-2 text-sm font-semibold text-ink outline-none transition-all duration-200 hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
        <select
          value={topic.importance}
          onChange={(e) => onChange({ ...topic, importance: e.target.value })}
          aria-label="Topic importance"
          className="h-8 rounded-md border border-subtle bg-card px-2 text-xs outline-none"
        >
          {IMPORTANCE_LEVELS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </select>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={onMoveUp} aria-label="Move topic up" className="rounded p-1 text-ink-subtle hover:text-accent">
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onMoveDown} aria-label="Move topic down" className="rounded p-1 text-ink-subtle hover:text-accent">
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onRemove} aria-label="Remove topic" className="rounded p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-4 border-t border-subtle p-3">
          <div>
            <label className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
              Notes (markdown)
            </label>
            <textarea
              value={topic.notes ?? ''}
              onChange={(e) => onChange({ ...topic, notes: e.target.value })}
              rows={4}
              placeholder="Explanation shown in the subject drawer…"
              className="mt-2 w-full resize-y rounded-lg border border-subtle bg-card p-2.5 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
          </div>
          <SubtopicListEditor
            subtopics={topic.subtopics}
            onChange={(subtopics) => onChange({ ...topic, subtopics })}
          />
          <ResourceListEditor
            resources={topic.resources}
            onChange={(resources) => onChange({ ...topic, resources })}
          />
        </div>
      )}
    </div>
  );
};
