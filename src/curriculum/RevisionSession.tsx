import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, ExternalLink, AlertTriangle, PartyPopper } from 'lucide-react';
import { Markdown } from './Markdown';
import type { ReviewGrade } from './spacedRepetition';

export type ReviewCard = {
  id: number;
  title: string;
  notes: string | null;
  subjectTitle: string;
  subjectSlug: string;
  isWeak: boolean;
};

const GRADES: { grade: ReviewGrade; label: string; cls: string }[] = [
  { grade: 'again', label: 'Again', cls: 'bg-red-500 hover:bg-red-600 text-white' },
  { grade: 'hard', label: 'Hard', cls: 'bg-amber-500 hover:bg-amber-600 text-white' },
  { grade: 'good', label: 'Good', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  { grade: 'easy', label: 'Easy', cls: 'bg-accent hover:bg-accent-hover text-accent-fg' },
];

export const RevisionSession: React.FC<{
  queue: ReviewCard[];
  onGrade: (id: number, grade: ReviewGrade) => void;
  onDone: () => void;
}> = ({ queue, onGrade, onDone }) => {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [graded, setGraded] = useState(0);

  const card = queue[index];

  if (!card) {
    return (
      <div className="rounded-3xl border border-subtle bg-card px-6 py-14 text-center shadow-card">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-500 ring-1 ring-emerald-500/20 dark:bg-emerald-500/10">
          <PartyPopper className="h-6 w-6" />
        </div>
        <p className="mt-3 font-display text-lg font-semibold text-ink">Session complete</p>
        <p className="mt-1 text-sm text-ink-muted">You reviewed {graded} {graded === 1 ? 'topic' : 'topics'}. Nicely done.</p>
        <button
          type="button"
          onClick={onDone}
          className="mt-5 rounded-xl bg-contrast px-5 py-2.5 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
        >
          Back to dashboard
        </button>
      </div>
    );
  }

  const grade = (g: ReviewGrade) => {
    onGrade(card.id, g);
    setGraded((n) => n + 1);
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  return (
    <div>
      <div className="flex items-center justify-between font-mono text-xs font-medium text-ink-subtle">
        <span>Card {index + 1} of {queue.length}</span>
        <span>{queue.length - index - 1} left</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-subtle/60">
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-500 ease-out"
          style={{ width: `${(index / queue.length) * 100}%` }}
        />
      </div>

      <div className="mt-4 grid gap-6 xl:grid-cols-2 xl:items-start">
      <div className="rounded-3xl border border-subtle bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/app/curriculum/${card.subjectSlug}`} className="text-sm font-semibold text-accent hover:underline">
            {card.subjectTitle}
          </Link>
          {card.isWeak && (
            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
              <AlertTriangle className="h-3 w-3" /> Weak area
            </span>
          )}
        </div>
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">{card.title}</h2>

        {!revealed ? (
          <div className="mt-10 flex min-h-32 flex-col items-center justify-center text-center">
            <p className="text-[15px] text-ink-muted">Try to recall this before revealing.</p>
            {card.notes ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-contrast px-5 py-2.5 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
              >
                <Eye className="h-4 w-4" /> Reveal notes
              </button>
            ) : (
              <Link
                to={`/app/curriculum/${card.subjectSlug}`}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-strong bg-card px-5 py-2.5 text-sm font-semibold text-ink shadow-card transition-colors hover:border-accent hover:text-accent"
              >
                <ExternalLink className="h-4 w-4" /> Open the subject
              </Link>
            )}
          </div>
        ) : (
          <Markdown text={card.notes ?? ''} className="mt-5 text-[15px] leading-relaxed text-ink-muted" />
        )}
      </div>

      <div className="rounded-2xl border border-subtle bg-card p-5 shadow-card xl:sticky xl:top-28">
        <p className="text-sm font-semibold text-ink">How well did you recall it?</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-muted">Choose a rating to schedule this topic for the right time.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {GRADES.map((g) => (
            <button
              key={g.grade}
              type="button"
              onClick={() => grade(g.grade)}
              className={`rounded-xl py-3 text-sm font-semibold shadow-card transition-all duration-200 hover:-translate-y-0.5 ${g.cls}`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
};
