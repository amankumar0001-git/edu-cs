import React from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown, BookOpen } from 'lucide-react';
import { append, moveDown, moveUp, removeAt, updateAt } from './arrayEditing';
import { RESOURCE_TYPES, emptyResource, keyOf, type ResourceContent } from './types';

/** Editable list of resources (name/url/type), reused at both subject and topic level. */
export const ResourceListEditor: React.FC<{
  resources: ResourceContent[];
  onChange: (next: ResourceContent[]) => void;
}> = ({ resources, onChange }) => (
  <div>
    <div className="flex items-center justify-between">
      <label className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
        <BookOpen className="h-3 w-3" /> Resources
      </label>
      <button
        type="button"
        onClick={() => onChange(append(resources, emptyResource()))}
        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
      >
        <Plus className="h-3.5 w-3.5" /> Add resource
      </button>
    </div>
    <div className="mt-2 space-y-2">
      {resources.map((r, i) => (
        <div key={keyOf(r)} className="flex flex-wrap items-center gap-2 rounded-lg border border-subtle bg-card p-2">
          <input
            value={r.name}
            onChange={(e) => onChange(updateAt(resources, i, { ...r, name: e.target.value }))}
            placeholder="Name"
            aria-label="Resource name"
            className="h-8 min-w-[10rem] flex-1 rounded-md border border-subtle bg-surface px-2 text-xs text-ink outline-none transition-all duration-200 hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
          <input
            value={r.url ?? ''}
            onChange={(e) => onChange(updateAt(resources, i, { ...r, url: e.target.value }))}
            placeholder="https://…"
            aria-label="Resource URL"
            className="h-8 min-w-[10rem] flex-[2] rounded-md border border-subtle bg-surface px-2 text-xs text-ink outline-none transition-all duration-200 hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
          <select
            value={r.type}
            onChange={(e) => onChange(updateAt(resources, i, { ...r, type: e.target.value }))}
            aria-label="Resource type"
            className="h-8 rounded-md border border-subtle bg-surface px-2 text-xs outline-none"
          >
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={() => onChange(moveUp(resources, i))} aria-label="Move up" className="rounded p-1 text-ink-subtle hover:text-accent">
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => onChange(moveDown(resources, i))} aria-label="Move down" className="rounded p-1 text-ink-subtle hover:text-accent">
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChange(removeAt(resources, i))}
              aria-label="Remove resource"
              className="rounded p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  </div>
);
