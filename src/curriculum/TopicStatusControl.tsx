import React from 'react';
import { Flame } from 'lucide-react';
import type { TopicStatus } from '../api';
import { STATUS_DISPLAY, statusOf } from './progress';

/**
 * Compact per-topic lifecycle control: a pill that cycles
 * not-started → learning → revised → mastered on click (with a menu for direct
 * selection), plus a "weak area" flag toggle that feeds revision.
 */
export const TopicStatusControl: React.FC<{
  status: TopicStatus | undefined;
  isWeak: boolean;
  onCycle: () => void;
  onSet: (status: TopicStatus | 'not-started') => void;
  onToggleWeak: () => void;
}> = ({ status, isWeak, onCycle, onSet, onToggleWeak }) => {
  const life = statusOf(status);
  const display = STATUS_DISPLAY[life];

  return (
    <div className="flex items-center gap-1.5">
      <div className="group relative">
        <button
          type="button"
          onClick={onCycle}
          aria-label={`Topic status: ${display.label}. Click to advance.`}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${display.pill}`}
        >
          <span className={`h-2 w-2 rounded-full ${display.dot}`} />
          {display.label}
        </button>
        {/* Direct-select menu on hover/focus for precise control. */}
        <div className="invisible absolute left-0 top-full z-20 mt-1 min-w-[9rem] rounded-xl border border-subtle bg-card p-1 opacity-0 shadow-pop transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
          {(['not-started', 'learning', 'revised', 'mastered'] as const).map((s) => {
            const d = STATUS_DISPLAY[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => onSet(s)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold hover:bg-muted ${
                  life === s ? 'text-ink' : 'text-ink-muted'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${d.dot}`} />
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleWeak}
        aria-pressed={isWeak}
        aria-label={isWeak ? 'Unflag weak area' : 'Flag as weak area'}
        title={isWeak ? 'Weak area — will surface in revision' : 'Flag as a weak area'}
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-colors ${
          isWeak
            ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400'
            : 'border-subtle text-ink-subtle hover:text-red-500'
        }`}
      >
        <Flame className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
