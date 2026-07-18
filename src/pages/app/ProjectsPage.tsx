import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Rocket, Hammer, Lightbulb, CheckCircle2 } from 'lucide-react';
import { useCurriculum, useProgressActions, useProgressSelector, shallowEqual } from '../../context/AppDataContext';
import { ProjectStatusControl, PROJECT_STATUSES, type ProjectStatus } from '../../curriculum/ProjectTracker';
import { usePageTitle } from '../../hooks/usePageTitle';
import { EmptyState } from '../../ui';
import { EMPTY_STATES } from '../../content/voice';

type TrackedProject = { key: string; slug: string; title: string; status: ProjectStatus };

const GROUPS: { status: ProjectStatus; label: string; icon: React.ReactNode }[] = [
  { status: 'building', label: 'Building', icon: <Hammer className="h-4 w-4" /> },
  { status: 'idea', label: 'Ideas', icon: <Lightbulb className="h-4 w-4" /> },
  { status: 'shipped', label: 'Shipped', icon: <CheckCircle2 className="h-4 w-4" /> },
];

export const ProjectsPage: React.FC = () => {
  usePageTitle('Projects');
  const { bySlug } = useCurriculum();
  const { setProjectStatus } = useProgressActions();
  const projects = useProgressSelector((s) => s.projects, shallowEqual);

  const tracked = useMemo<TrackedProject[]>(
    () =>
      Object.entries(projects)
        .map(([key, entry]) => {
          const slug = key.split('#')[0];
          return {
            key,
            slug,
            title: entry.title || 'Untitled project',
            status: entry.status,
          };
        })
        .sort((a, b) => a.title.localeCompare(b.title)),
    [projects],
  );

  const byStatus = (status: ProjectStatus) => tracked.filter((p) => p.status === status);
  // Any project whose persisted status isn't one we know (corrupted / future value).
  const otherProjects = tracked.filter((p) => !(PROJECT_STATUSES as string[]).includes(p.status));
  const total = tracked.length;

  const ProjectRow: React.FC<{ p: TrackedProject }> = ({ p }) => {
    const subject = bySlug.get(p.slug);
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-subtle bg-card px-4 py-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-strong hover:shadow-pop">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{p.title}</p>
          {subject && (
            <Link to={`/app/curriculum/${p.slug}`} className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-accent hover:underline">
              {subject.title}
            </Link>
          )}
        </div>
        <ProjectStatusControl current={p.status} onSet={(status) => setProjectStatus(p.key, status, p.title)} />
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-12">
      <header className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-accent/20 shadow-card">
          <Rocket className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Projects</h1>
          <p className="text-sm text-ink-muted">Turn what you learn into a portfolio. Track a project from idea to shipped.</p>
        </div>
      </header>

      {total === 0 ? (
        <EmptyState
          className="mt-10"
          icon={<Rocket className="h-6 w-6" />}
          heading={EMPTY_STATES.projects.heading}
          body={EMPTY_STATES.projects.body}
          cta={{ label: EMPTY_STATES.projects.cta, to: '/app/curriculum' }}
        />
      ) : (
        <div className="mt-8 space-y-8">
          {GROUPS.map((group) => {
            const items = byStatus(group.status);
            if (!items.length) return null;
            return (
              <section key={group.status}>
                <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
                  {group.icon} {group.label} · {items.length}
                </h2>
                <div className="mt-3 space-y-2">
                  {items.map((p) => (
                    <ProjectRow key={p.key} p={p} />
                  ))}
                </div>
              </section>
            );
          })}

          {otherProjects.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
                <Rocket className="h-4 w-4" /> Other · {otherProjects.length}
              </h2>
              <div className="mt-3 space-y-2">
                {otherProjects.map((p) => (
                  <ProjectRow key={p.key} p={p} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
