import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ChevronRight, Trash2, Plus } from 'lucide-react';
import { append, moveDown, moveUp, removeAt, updateAt } from './arrayEditing';
import { emptyTopic, keyOf, type ChapterContent } from './types';
import { TopicEditor } from './TopicEditor';

export const ChapterEditor: React.FC<{
  chapter: ChapterContent;
  onChange: (next: ChapterContent) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}> = ({ chapter, onChange, onRemove, onMoveUp, onMoveDown }) => {
  const [open, setOpen] = useState(true);

  return (
    <div className="overflow-hidden rounded-2xl border border-subtle bg-card shadow-card">
      <div className="flex items-center gap-2 bg-panel px-3 py-2.5 text-white">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open ? 'true' : 'false'}
          aria-label={open ? 'Collapse chapter' : 'Expand chapter'}
          className="shrink-0 rounded p-1 text-white/70 hover:text-white"
        >
          <ChevronRight className={`h-4 w-4 transition-transform ${open ? 'rotate-90' : ''}`} />
        </button>
        <input
          value={chapter.title}
          onChange={(e) => onChange({ ...chapter, title: e.target.value })}
          placeholder="Chapter title"
          aria-label="Chapter title"
          className="h-8 min-w-0 flex-1 rounded-md border border-white/20 bg-white/10 px-2 text-sm font-semibold text-white outline-none placeholder:text-white/40 focus:ring-2 focus:ring-white/30"
        />
        <span className="shrink-0 font-mono text-[10px] font-medium text-white/50">{chapter.topics.length} topics</span>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={onMoveUp} aria-label="Move chapter up" className="rounded p-1 text-white/70 hover:text-white">
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onMoveDown} aria-label="Move chapter down" className="rounded p-1 text-white/70 hover:text-white">
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onRemove} aria-label="Remove chapter" className="rounded p-1 text-white/70 hover:text-red-300">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-3 p-3">
          <input
            value={chapter.summary ?? ''}
            onChange={(e) => onChange({ ...chapter, summary: e.target.value })}
            placeholder="Chapter summary (optional)"
            aria-label="Chapter summary"
            className="h-9 w-full rounded-lg border border-subtle bg-surface px-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
          />

          <div className="space-y-2">
            {chapter.topics.map((tp, i) => (
              <TopicEditor
                key={keyOf(tp)}
                topic={tp}
                onChange={(next) => onChange({ ...chapter, topics: updateAt(chapter.topics, i, next) })}
                onRemove={() => onChange({ ...chapter, topics: removeAt(chapter.topics, i) })}
                onMoveUp={() => onChange({ ...chapter, topics: moveUp(chapter.topics, i) })}
                onMoveDown={() => onChange({ ...chapter, topics: moveDown(chapter.topics, i) })}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => onChange({ ...chapter, topics: append(chapter.topics, emptyTopic()) })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-strong px-3 py-2 text-xs font-semibold text-ink-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Plus className="h-3.5 w-3.5" /> Add topic
          </button>
        </div>
      )}
    </div>
  );
};
