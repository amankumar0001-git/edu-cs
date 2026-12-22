import React from 'react';
import { X } from 'lucide-react';
import type { SubjectDetail } from '../types';
import { Breadcrumbs } from '../../components/Breadcrumbs';

/** Sticky drawer header (M1): identity, close, and the difficulty/hours/progress
 *  badges. On the dark --panel band, so its pills stay light in both themes. */
export const SubjectDrawerHeader: React.FC<{
  subject: SubjectDetail;
  pct: number;
  doneTopics: number;
  totalTopics: number;
  onClose: () => void;
}> = ({ subject, pct, doneTopics, totalTopics, onClose }) => (
  <div className="relative z-10 overflow-hidden bg-panel px-5 py-4 text-white md:sticky md:top-0 md:px-6">
    <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-indigo-500/25 blur-3xl" />
    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0">
        <Breadcrumbs
          className="mb-2 opacity-70"
          items={[
            { label: 'Curriculum', to: '/app/curriculum' },
            { label: subject.title },
          ]}
        />
        <p className="text-xs font-semibold tracking-wide text-indigo-200/80">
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
    <div className="relative mt-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1">Difficulty {subject.difficulty}/5</span>
      {subject.estHours && <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1">~{subject.estHours}h</span>}
      {totalTopics > 0 && (
        <span role="status" className="rounded-full border border-indigo-400/30 bg-indigo-500/25 px-3 py-1 font-semibold text-indigo-100">
          {pct}% · {doneTopics}/{totalTopics} topics
        </span>
      )}
    </div>
  </div>
);

