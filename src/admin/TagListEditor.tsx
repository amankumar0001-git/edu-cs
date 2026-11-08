import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { append, removeAt } from './arrayEditing';

/** Add/remove chip editor for a plain string[] field (concepts, outcomes, ...). */
export const TagListEditor: React.FC<{
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}> = ({ label, items, onChange, placeholder = 'Add…' }) => {
  const [draft, setDraft] = useState('');

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    onChange(append(items, value));
    setDraft('');
  };

  return (
    <div>
      <label className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">{label}</label>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-muted px-3 py-1 text-xs font-medium text-ink"
          >
            {item}
            <button
              type="button"
              onClick={() => onChange(removeAt(items, i))}
              aria-label={`Remove ${item}`}
              className="text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="h-9 flex-1 rounded-lg border border-subtle bg-card px-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-contrast text-contrast-fg shadow-card transition-all hover:bg-accent hover:text-accent-fg disabled:opacity-40 disabled:shadow-none"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
