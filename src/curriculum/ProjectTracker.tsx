import React from 'react';
import { Rocket } from 'lucide-react';
import type { ProjectPayload } from '../api';
import { useProgressActions, useProgressSelector, shallowEqual } from '../context/AppDataContext';

export type ProjectStatus = ProjectPayload['status'];

/** Stable 32-bit string hash (djb2). Used to key a tracked project by its idea
 *  text rather than array position, so reordering a subject's project_ideas can't
 *  reattach one project's status to a different idea. */
const hashText = (text: string): string => {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = (h * 33) ^ text.charCodeAt(i);
  return (h >>> 0).toString(36);
};

export const projectKey = (slug: string, idea: string) => `${slug}#${hashText(idea)}`;

export const PROJECT_STATUSES: ProjectStatus[] = ['idea', 'building', 'shipped'];

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; active: string }> = {
  idea: { label: 'Idea', active: 'bg-slate-600 text-white' },
  building: { label: 'Building', active: 'bg-accent text-accent-fg' },
  shipped: { label: 'Shipped', active: 'bg-emerald-600 text-white' },
};

/** Three-state segmented control; nothing active until the project is tracked. */
export const ProjectStatusControl: React.FC<{
  current?: ProjectStatus;
  onSet: (status: ProjectStatus) => void;
}> = ({ current, onSet }) => (
  <div className="inline-flex overflow-hidden rounded-lg border border-subtle shadow-card">
    {PROJECT_STATUSES.map((s) => {
      const active = current === s;
      return (
        <button
          key={s}
          type="button"
          aria-pressed={active ? 'true' : 'false'}
          onClick={() => onSet(s)}
          className={`px-3 py-1 text-[11px] font-semibold transition-colors ${
            active ? PROJECT_STATUS_META[s].active : 'bg-card text-ink-subtle hover:bg-muted hover:text-ink'
          }`}
        >
          {PROJECT_STATUS_META[s].label}
        </button>
      );
    })}
  </div>
);

/** Project ideas for one subject, each independently trackable. Reads/writes the
 *  shared `projects` map via context (keyed `${slug}#${index}`). */
export const SubjectProjects: React.FC<{ subjectSlug: string; ideas: string[] }> = ({ subjectSlug, ideas }) => {
  const { setProjectStatus } = useProgressActions();
  const projects = useProgressSelector((s) => s.projects, shallowEqual);

  if (!ideas.length) return null;

  return (
    <div>
      <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
        <Rocket className="h-3 w-3" /> Project ideas
      </div>
      <div className="mt-2 space-y-2">
        {ideas.map((idea) => {
          const key = projectKey(subjectSlug, idea);
          const entry = projects[key];
          return (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2.5 dark:border-amber-500/20 dark:bg-amber-500/10"
            >
              <span className="min-w-0 flex-1 text-sm font-medium text-amber-900 dark:text-amber-200">{idea}</span>
              <ProjectStatusControl
                current={entry?.status}
                onSet={(status) => setProjectStatus(key, status, idea)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
