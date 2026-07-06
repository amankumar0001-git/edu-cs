import React from 'react';
import { Outlet } from 'react-router-dom';
import { CurriculumExplorer } from '../../curriculum/CurriculumExplorer';
import { useCurriculum, useProgressActions, useProgressSelector } from '../../context/AppDataContext';
import { usePageTitle } from '../../hooks/usePageTitle';

export const CurriculumPage: React.FC = () => {
  usePageTitle('Curriculum');
  const { tracks, bySlug } = useCurriculum();
  const { openSubject } = useProgressActions();
  // Selective subscription (H1): re-renders on completion changes only, not on
  // note edits or profile changes.
  const completed = useProgressSelector((s) => s.completed);

  return (
    <>
      <CurriculumExplorer tracks={tracks} bySlug={bySlug} completed={completed} onOpenSubject={openSubject} />
      {/* The subject drawer (/app/curriculum/:slug) renders here without unmounting the explorer,
          so track filter + search state survive opening and closing a subject. */}
      <Outlet />
    </>
  );
};
