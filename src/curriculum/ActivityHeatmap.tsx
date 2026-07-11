import React, { useMemo } from 'react';
import { heatmapWeeks, localDayKey } from './insights';

// Indigo→violet ramp, cohesive with the app accent (was emerald).
const LEVEL_CLASS = [
  'bg-muted',
  'bg-indigo-200 dark:bg-indigo-500/25',
  'bg-indigo-300 dark:bg-indigo-500/45',
  'bg-indigo-400 dark:bg-indigo-500/70',
  'bg-indigo-500 dark:bg-indigo-400',
];

const level = (c: number): number => (c <= 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : c <= 6 ? 3 : 4);

/** GitHub-style study-activity calendar (columns = weeks, rows = weekdays). */
export const ActivityHeatmap: React.FC<{
  activityLog: Record<string, number>;
  today: Date;
  weeks?: number;
}> = ({ activityLog, today, weeks = 16 }) => {
  const grid = useMemo(() => heatmapWeeks(activityLog, today, weeks), [activityLog, today, weeks]);
  const todayKey = localDayKey(today);

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1" role="img" aria-label="Study activity over the last several weeks">
        {grid.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-1">
            {col.map((cell) => {
              const future = cell.date > todayKey;
              return (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.count} ${cell.count === 1 ? 'action' : 'actions'}`}
                  className={`h-3 w-3 rounded-[4px] ${future ? 'bg-transparent' : LEVEL_CLASS[level(cell.count)]} ${
                    cell.date === todayKey ? 'ring-1 ring-accent ring-offset-1 ring-offset-card' : ''
                  }`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
        <span>Less</span>
        {LEVEL_CLASS.map((c, i) => (
          <span key={i} className={`h-3 w-3 rounded-[4px] ${c}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
};
