import React, { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { useCurriculum, useProgress, useProgressActions } from '../../context/AppDataContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { ProfileEditor } from '../../curriculum/ProfileEditor';
import { StudyPlanner } from '../../curriculum/StudyPlanner';
import { buildWeeklyPlan } from '../../curriculum/planner';

export const PlanPage: React.FC = () => {
  usePageTitle('Study plan');
  const { tracks, tracksLoading } = useCurriculum();
  const { updateProfile, openSubject } = useProgressActions();
  const { completed, topicStatus, weak, profile } = useProgress();

  const plan = useMemo(
    () => buildWeeklyPlan({ tracks, completed, topicStatus, weak, profile }),
    [tracks, completed, topicStatus, weak, profile],
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-12">
      <header className="mb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Study planner</h1>
        <p className="mt-1 text-sm text-ink-muted">
          A weekly plan built from your goal, available hours, and what you've unlocked — updated as you progress.
        </p>
      </header>

      <div className="space-y-5">
        <ProfileEditor profile={profile} onUpdate={updateProfile} />
        {tracksLoading ? (
          <div className="flex items-center justify-center rounded-2xl border border-subtle bg-card py-12 shadow-card" role="status">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <span className="sr-only">Loading curriculum…</span>
          </div>
        ) : (
          <StudyPlanner plan={plan} onOpenSubject={openSubject} />
        )}
      </div>
    </div>
  );
};
