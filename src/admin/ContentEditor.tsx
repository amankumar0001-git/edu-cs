import React from 'react';
import { Plus } from 'lucide-react';
import { append, moveDown, moveUp, removeAt, updateAt } from './arrayEditing';
import { emptyChapter, keyOf, type SubjectContent } from './types';
import { TagListEditor } from './TagListEditor';
import { ResourceListEditor } from './ResourceListEditor';
import { ChapterEditor } from './ChapterEditor';

// Only the string[] fields of SubjectContent — so a typo like `resources` or
// `description` can't compile into TAG_FIELDS and crash TagListEditor at runtime.
type StringArrayKey<T> = { [K in keyof T]: T[K] extends string[] ? K : never }[keyof T];

const TAG_FIELDS: { key: StringArrayKey<SubjectContent>; label: string }[] = [
  { key: 'concepts', label: 'Key concepts' },
  { key: 'outcomes', label: 'Outcomes' },
  { key: 'textbooks', label: 'Textbooks' },
  { key: 'prerequisitesNote', label: 'Prerequisites note' },
  { key: 'practiceFocus', label: 'Practice focus' },
  { key: 'pitfalls', label: 'Common pitfalls' },
  { key: 'projectIdeas', label: 'Project ideas' },
  { key: 'aiWorldConnection', label: 'AI-world connection' },
];

/** Full editable form for a subject's content — the single source that gets
 *  PUT back to the server verbatim. Purely controlled: all state lives in the
 *  parent (AdminSubjectEditPage) so undo/dirty-tracking has one source of truth. */
export const ContentEditor: React.FC<{
  content: SubjectContent;
  onChange: (next: SubjectContent) => void;
}> = ({ content, onChange }) => {
  const chapters = content.chapters;

  return (
    <div className="space-y-6">
      <div>
        <label className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Description</label>
        <textarea
          value={content.description ?? ''}
          onChange={(e) => onChange({ ...content, description: e.target.value })}
          rows={4}
          placeholder="Shown at the top of the subject drawer…"
          className="mt-2 w-full resize-y rounded-xl border border-subtle bg-card p-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {TAG_FIELDS.map(({ key, label }) => (
          <TagListEditor
            key={key as string}
            label={label}
            items={content[key as keyof SubjectContent] as string[]}
            onChange={(next) => onChange({ ...content, [key as string]: next })}
          />
        ))}
      </div>

      <div className="rounded-2xl border border-subtle bg-card p-4 shadow-card">
        <ResourceListEditor
          resources={content.resources}
          onChange={(resources) => onChange({ ...content, resources })}
        />
      </div>

      <div>
        <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Chapters & topics</h3>
        <div className="mt-3 space-y-3">
          {chapters.map((ch, i) => (
            <ChapterEditor
              key={keyOf(ch)}
              chapter={ch}
              onChange={(next) => onChange({ ...content, chapters: updateAt(chapters, i, next) })}
              onRemove={() => onChange({ ...content, chapters: removeAt(chapters, i) })}
              onMoveUp={() => onChange({ ...content, chapters: moveUp(chapters, i) })}
              onMoveDown={() => onChange({ ...content, chapters: moveDown(chapters, i) })}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...content, chapters: append(chapters, emptyChapter()) })}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-strong px-3 py-2 text-xs font-semibold text-ink-muted transition-colors hover:border-accent hover:text-accent"
        >
          <Plus className="h-3.5 w-3.5" /> Add chapter
        </button>
      </div>
    </div>
  );
};
