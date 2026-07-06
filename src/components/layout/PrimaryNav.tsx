import React from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, CalendarRange, Compass } from 'lucide-react';

const NAV: { to: string; label: string; detail: string; icon: React.ReactNode; end?: boolean }[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: <BarChart3 className="h-4 w-4" />, detail: 'Progress & next steps', end: true },
  { to: '/app/plan', label: 'Plan', icon: <CalendarRange className="h-4 w-4" />, detail: 'Your weekly study plan' },
  { to: '/app/curriculum', label: 'Curriculum', icon: <Compass className="h-4 w-4" />, detail: 'Tracks, subjects & topics' },
];

/** Primary in-app navigation. Real routes so each view is linkable and bookmarkable. */
export const PrimaryNav: React.FC = () => (
  <nav className="border-b border-subtle bg-surface/95 backdrop-blur">
    <div className="mx-auto max-w-7xl px-4 py-3 md:px-12">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `min-w-fit rounded-2xl border px-4 py-2.5 text-left transition-all ${
                isActive
                  ? 'border-contrast bg-contrast text-contrast-fg shadow-lg'
                  : 'border-subtle bg-card text-ink-muted hover:border-accent/40 hover:text-accent'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="flex items-center gap-2">
                  {item.icon}
                  <span className="text-sm font-black">{item.label}</span>
                </div>
                <p className={`mt-0.5 text-[10px] font-bold uppercase ${isActive ? 'text-contrast-fg/60' : 'text-ink-subtle'}`}>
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
