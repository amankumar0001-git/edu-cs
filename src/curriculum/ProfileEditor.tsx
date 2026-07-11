import React from 'react';
import { Target, Clock, GraduationCap, CalendarClock } from 'lucide-react';
import type { LearnerProfilePayload } from '../api';

const GOALS: { value: LearnerProfilePayload['goal']; label: string }[] = [
  { value: 'placements', label: 'Placements' },
  { value: 'ai-ml', label: 'AI / ML' },
  { value: 'systems', label: 'Systems' },
  { value: 'research', label: 'Research' },
  { value: 'startup', label: 'Startup / builder' },
];

const LEVELS: { value: LearnerProfilePayload['level']; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'steady', label: 'Steady' },
  { value: 'advanced', label: 'Advanced' },
];

const Pills = <T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        onClick={() => onChange(o.value)}
        aria-pressed={value === o.value}
        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
          value === o.value
            ? 'border-accent/45 bg-accent-soft text-accent shadow-glow'
            : 'border-subtle bg-card text-ink-muted hover:border-strong hover:text-ink'
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

const Field: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode }> = ({
  icon,
  label,
  children,
}) => (
  <div>
    <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
      {icon} {label}
    </div>
    <div className="mt-2.5">{children}</div>
  </div>
);

export const ProfileEditor: React.FC<{
  profile: LearnerProfilePayload;
  onUpdate: (patch: Partial<LearnerProfilePayload>) => void;
}> = ({ profile, onUpdate }) => {
  const mode = profile.mode ?? 'steady';

  return (
    <div className="rounded-2xl border border-subtle bg-card p-5 shadow-card">
      <h2 className="font-mono text-[13px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Your study profile</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <Field icon={<Target className="h-3 w-3" />} label="Goal">
          <Pills value={profile.goal} options={GOALS} onChange={(goal) => onUpdate({ goal })} />
        </Field>

        <Field icon={<GraduationCap className="h-3 w-3" />} label="Level">
          <Pills value={profile.level} options={LEVELS} onChange={(level) => onUpdate({ level })} />
        </Field>

        <Field icon={<Clock className="h-3 w-3" />} label={`Hours per week · ${profile.weeklyHours}h`}>
          <input
            type="range"
            min={1}
            max={40}
            value={profile.weeklyHours}
            onChange={(e) => onUpdate({ weeklyHours: Number(e.target.value) })}
            className="w-full accent-[var(--accent,#2563eb)]"
            aria-label="Weekly study hours"
          />
        </Field>

        <Field icon={<CalendarClock className="h-3 w-3" />} label="Mode">
          <div className="space-y-2">
            <Pills
              value={mode}
              options={[
                { value: 'steady', label: 'Steady' },
                { value: 'exam', label: 'Exam crunch' },
              ]}
              onChange={(m) => onUpdate({ mode: m })}
            />
            {mode === 'exam' && (
              <input
                type="date"
                value={profile.examDate ?? ''}
                onChange={(e) => onUpdate({ examDate: e.target.value || null })}
                className="rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-ink outline-none transition-all duration-200 hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
                aria-label="Exam date"
              />
            )}
          </div>
        </Field>
      </div>
    </div>
  );
};
