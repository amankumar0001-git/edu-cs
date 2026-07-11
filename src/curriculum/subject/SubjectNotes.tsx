import React, { useEffect, useRef, useState } from 'react';
import { NotebookPen } from 'lucide-react';

/**
 * Personal notes for a subject (M1). Owns a local draft so typing is snappy and
 * only commits on blur — plus an unmount flush, because closing the drawer via
 * Escape unmounts without firing the textarea's onBlur.
 */
export const SubjectNotes: React.FC<{
  slug: string;
  note: string;
  onSetNote: (text: string) => void;
}> = ({ slug, note, onSetNote }) => {
  const [draft, setDraft] = useState(note);

  // Re-sync the draft when the incoming note (or subject) changes.
  useEffect(() => setDraft(note), [note, slug]);

  // Keep latest values in refs so the unmount flush reads current state.
  const draftRef = useRef(draft);
  const noteRef = useRef(note);
  const onSetNoteRef = useRef(onSetNote);
  draftRef.current = draft;
  noteRef.current = note;
  onSetNoteRef.current = onSetNote;
  useEffect(
    () => () => {
      if (draftRef.current !== noteRef.current) onSetNoteRef.current(draftRef.current);
    },
    [],
  );

  return (
    <div>
      <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
        <NotebookPen className="h-3 w-3" /> Your notes
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== note && onSetNote(draft)}
        placeholder="Jot down what to remember, questions, or where you left off…"
        rows={2}
        className="mt-2.5 w-full resize-y rounded-2xl border border-subtle bg-card px-4 py-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
      />
    </div>
  );
};
