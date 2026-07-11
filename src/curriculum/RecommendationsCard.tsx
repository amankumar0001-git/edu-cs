import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, RotateCcw, Flame, Unlock, PlayCircle, ArrowRight, Trophy } from 'lucide-react';
import type { Recommendation } from './recommend';

const KIND_ICON: Record<Recommendation['kind'], React.ReactNode> = {
  revise: <RotateCcw className="h-4 w-4" />,
  weak: <Flame className="h-4 w-4" />,
  unlock: <Unlock className="h-4 w-4" />,
  continue: <PlayCircle className="h-4 w-4" />,
  start: <ArrowRight className="h-4 w-4" />,
  done: <Trophy className="h-4 w-4" />,
};

export const RecommendationsCard: React.FC<{
  recommendations: Recommendation[];
  onOpenSubject: (slug: string) => void;
}> = ({ recommendations, onOpenSubject }) => {
  const navigate = useNavigate();
  if (recommendations.length === 0) return null;

  const run = (rec: Recommendation) => {
    if (rec.action.type === 'open-subject') onOpenSubject(rec.action.slug);
    else navigate(rec.action.to);
  };

  return (
    <div className="rounded-2xl border border-subtle bg-card p-5 shadow-card">
      <h3 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink-subtle">
        <Sparkles className="h-3.5 w-3.5 text-accent" /> What to do next
      </h3>
      <ul className="mt-3 space-y-2">
        {recommendations.map((rec) => (
          <li key={rec.id}>
            <button
              type="button"
              onClick={() => run(rec)}
              className="group flex w-full items-center gap-3 rounded-xl border border-subtle bg-surface px-4 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/45 hover:bg-card hover:shadow-card"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent ring-1 ring-accent/20 transition-transform duration-200 group-hover:scale-105">
                {KIND_ICON[rec.kind]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{rec.title}</span>
                <span className="block text-xs text-ink-muted">{rec.detail}</span>
              </span>
              <span className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-accent group-hover:flex">
                {rec.action.label} <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
