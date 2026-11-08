import React from 'react';

/** A labelled row of pill "chips" (key concepts, outcomes, pitfalls, …). Renders
 *  nothing when empty. Tone is a Tailwind class string for the pill colors. */
export const SubjectChips: React.FC<{
  title: string;
  icon: React.ReactNode;
  items: string[];
  tone?: string;
}> = ({ title, icon, items, tone = 'bg-muted border-subtle text-ink' }) => {
  if (!items?.length) return null;
  return (
    <div>
      <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
        {icon} {title}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {items.map((it, i) => (
          <span key={i} className={`rounded-full border px-3 py-1 text-xs font-medium ${tone}`}>
            {it}
          </span>
        ))}
      </div>
    </div>
  );
};
