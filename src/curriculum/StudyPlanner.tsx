import React from 'react';
import { CalendarRange, ArrowRight, Clock, AlarmClock } from 'lucide-react';
import type { WeeklyPlan } from './planner';

export const StudyPlanner: React.FC<{
  plan: WeeklyPlan;
  onOpenSubject: (slug: string) => void;
}> = ({ plan, onOpenSubject }) => {
  return (
    <div className="rounded-2xl border border-subtle bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-ink-subtle">
          <CalendarRange className="h-4 w-4" /> This week's plan
        </h2>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-accent-soft-fg">
            <Clock className="h-3 w-3" /> {plan.totalPlannedHours}/{plan.weeklyHours}h planned
          </span>
          {plan.mode === 'exam' && plan.daysToExam != null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-red-700 dark:bg-red-500/10 dark:text-red-300">
              <AlarmClock className="h-3 w-3" /> {plan.daysToExam} days to exam
            </span>
          )}
        </div>
      </div>

      {plan.blocks.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          Nothing unlocked to plan yet — mark a foundational topic as learning or complete to get started,
          or lower your prerequisites by finishing an earlier subject.
        </p>
      ) : (
        <ol className="mt-4 space-y-2">
          {plan.blocks.map((b, i) => (
            <li key={b.subjectSlug}>
              <button
                type="button"
                onClick={() => onOpenSubject(b.subjectSlug)}
                className="group flex w-full items-center gap-3 rounded-xl border border-subtle bg-surface px-4 py-3 text-left transition-colors hover:border-accent/40"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-contrast text-xs font-black text-contrast-fg">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-black tracking-tight text-ink">{b.subjectTitle}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-ink-subtle">
                      {b.trackTitle}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{b.reason}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-black text-accent">~{b.hours}h</span>
                  <span className="block text-[10px] font-bold uppercase text-ink-subtle">
                    {b.topicsThisWeek} {b.topicsThisWeek === 1 ? 'topic' : 'topics'}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-subtle transition-colors group-hover:text-accent" />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
