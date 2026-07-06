import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dashboard } from '../../curriculum/Dashboard';
import { nextActions } from '../../curriculum/recommend';
import { useCurriculum, useProgress, useProgressActions } from '../../context/AppDataContext';
import { usePageTitle } from '../../hooks/usePageTitle';

export const DashboardPage: React.FC = () => {
  usePageTitle('Dashboard');
  const { tracks } = useCurriculum();
  const { openSubject } = useProgressActions();
  const { completed, topicStatus, srMeta, weak, profile, lastSubjectId } = useProgress();
  const navigate = useNavigate();

  const recommendations = useMemo(
    () => nextActions({ tracks, completed, topicStatus, srMeta, weak, profile, lastSubjectId }),
    [tracks, completed, topicStatus, srMeta, weak, profile, lastSubjectId],
  );

  return (
    <Dashboard
      tracks={tracks}
      completed={completed}
      lastSubjectId={lastSubjectId}
      recommendations={recommendations}
      onOpenSubject={openSubject}
      onGoToCurriculum={() => navigate('/app/curriculum')}
    />
  );
};
