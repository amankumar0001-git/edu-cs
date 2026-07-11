import React from 'react';
import { X } from 'lucide-react';
import type { SubjectDetail } from '../types';

/** Sticky drawer header (M1): identity, close, and the difficulty/hours/progress
 *  badges. On the dark --panel band, so its pills stay light in both themes. */
export const SubjectDrawerHeader: React.FC<{
  subject: SubjectDetail;
  pct: number;
  doneTopics: number;
  totalTopics: number;
  onClose: () => void;
}> = ({ subject, pct, doneTopics, totalTopics, onClose }) => (
  <div className="sticky top-0 z-10 overflow-hidden bg-panel px-5 py-5 text-white md:px-6">
    <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-indigo-500/25 blur-3xl" />
    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-indigo-300/70">
          {subject.code} · {subject.trackSlug}
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight">{subject.title}</h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="rounded-full p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
    <div className="relative mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
      <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1">Difficulty {subject.difficulty}/5</span>
      {subject.estHours && <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1">~{subject.estHours}h</span>}
      {totalTopics > 0 && (
        <span className="rounded-full border border-indigo-400/30 bg-indigo-500/25 px-3 py-1 font-semibold text-indigo-100">
          {pct}% · {doneTopics}/{totalTopics} topics
        </span>
      )}
    </div>
  </div>
);
