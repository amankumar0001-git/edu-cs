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
  <div className="sticky top-0 z-10 bg-panel px-5 py-5 text-white md:px-6">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase tracking-widest text-white/40">
          {subject.code} · {subject.trackSlug}
        </p>
        <h2 className="mt-1 text-2xl font-black tracking-tight">{subject.title}</h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded-full bg-white/10 px-3 py-1">Difficulty {subject.difficulty}/5</span>
      {subject.estHours && <span className="rounded-full bg-white/10 px-3 py-1">~{subject.estHours}h</span>}
      {totalTopics > 0 && (
        <span className="rounded-full bg-blue-600/80 px-3 py-1 font-bold">
          {pct}% · {doneTopics}/{totalTopics} topics
        </span>
      )}
    </div>
  </div>
);
