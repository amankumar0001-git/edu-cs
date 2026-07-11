import React from 'react';
import { CalendarRange, ArrowRight, Clock, AlarmClock } from 'lucide-react';
import type { WeeklyPlan } from './planner';

export const StudyPlanner: React.FC<{
  plan: WeeklyPlan;
  onOpenSubject: (slug: string) => void;
}> = ({ plan, onOpenSubject }) => {
  return (
    <div className="rounded-2xl border border-subtle bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-mono text-[13px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
          <CalendarRange className="h-4 w-4" /> This week's plan
        </h2>
        <div className="flex items-center gap-2 font-mono text-xs font-medium">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-accent-soft-fg ring-1 ring-accent/15">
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
                className="group flex w-full items-center gap-3 rounded-xl border border-subtle bg-surface px-4 py-3 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-strong hover:shadow-pop"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-contrast font-mono text-xs font-semibold text-contrast-fg">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tracking-tight text-ink">{b.subjectTitle}</span>
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-subtle">
                      {b.trackTitle}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{b.reason}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-sm font-semibold text-accent">~{b.hours}h</span>
                  <span className="block font-mono text-[10px] font-medium uppercase text-ink-subtle">
                    {b.topicsThisWeek} {b.topicsThisWeek === 1 ? 'topic' : 'topics'}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
