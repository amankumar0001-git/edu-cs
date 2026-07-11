import React from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, CalendarRange, Compass, RotateCcw, Rocket, LineChart } from 'lucide-react';

const NAV: { to: string; label: string; detail: string; icon: React.ReactNode; end?: boolean }[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: <BarChart3 className="h-4 w-4" />, detail: 'Progress & next steps', end: true },
  { to: '/app/plan', label: 'Plan', icon: <CalendarRange className="h-4 w-4" />, detail: 'Your weekly study plan' },
  { to: '/app/curriculum', label: 'Curriculum', icon: <Compass className="h-4 w-4" />, detail: 'Tracks, subjects & topics' },
  { to: '/app/revise', label: 'Revise', icon: <RotateCcw className="h-4 w-4" />, detail: 'Weak areas & spaced review' },
  { to: '/app/projects', label: 'Projects', icon: <Rocket className="h-4 w-4" />, detail: 'Build a portfolio' },
  { to: '/app/insights', label: 'Insights', icon: <LineChart className="h-4 w-4" />, detail: 'Streak, mastery & stats' },
];

/** Primary in-app navigation. Real routes so each view is linkable and bookmarkable. */
export const PrimaryNav: React.FC = () => (
  <nav className="border-b border-subtle bg-surface/70 backdrop-blur-xl">
    <div className="mx-auto max-w-7xl px-4 py-2.5 md:px-12">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `group min-w-fit rounded-xl border px-4 py-2 text-left transition-all duration-200 ${
                isActive
                  ? 'border-accent/45 bg-accent-soft text-accent shadow-glow'
                  : 'border-transparent text-ink-muted hover:-translate-y-0.5 hover:border-subtle hover:bg-card hover:text-ink hover:shadow-card'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="flex items-center gap-2">
                  <span className={isActive ? 'text-accent' : 'text-ink-subtle transition-colors group-hover:text-accent'}>
                    {item.icon}
                  </span>
                  <span className="text-sm font-semibold tracking-tight">{item.label}</span>
                </div>
                <p
                  className={`mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${
                    isActive ? 'text-accent/70' : 'text-ink-subtle'
                  }`}
                >
                  {item.detail}
                </p>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </div>
  </nav>
);
