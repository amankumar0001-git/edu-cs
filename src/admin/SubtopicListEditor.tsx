import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { append, removeAt, updateAt } from './arrayEditing';
import { emptySubtopic, keyOf, type SubtopicContent } from './types';

export const SubtopicListEditor: React.FC<{
  subtopics: SubtopicContent[];
  onChange: (next: SubtopicContent[]) => void;
}> = ({ subtopics, onChange }) => (
  <div>
    <div className="flex items-center justify-between">
      <label className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Subtopics</label>
      <button
        type="button"
        onClick={() => onChange(append(subtopics, emptySubtopic()))}
        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
      >
        <Plus className="h-3.5 w-3.5" /> Add subtopic
      </button>
    </div>
    <div className="mt-2 space-y-2">
      {subtopics.map((st, i) => (
        <div key={keyOf(st)} className="flex items-start gap-2">
          <div className="flex-1 space-y-1.5">
            <input
              value={st.title}
              onChange={(e) => onChange(updateAt(subtopics, i, { ...st, title: e.target.value }))}
              placeholder="Subtopic title"
              aria-label="Subtopic title"
              className="h-8 w-full rounded-md border border-subtle bg-surface px-2 text-xs font-semibold text-ink outline-none transition-all duration-200 hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
            <input
              value={st.notes ?? ''}
              onChange={(e) => onChange(updateAt(subtopics, i, { ...st, notes: e.target.value }))}
              placeholder="Notes (optional)"
              aria-label="Subtopic notes"
              className="h-8 w-full rounded-md border border-subtle bg-surface px-2 text-xs text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
          </div>
          <button
            type="button"
            onClick={() => onChange(removeAt(subtopics, i))}
            aria-label="Remove subtopic"
            className="mt-1 rounded p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  </div>
);
