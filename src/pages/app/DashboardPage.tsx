import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Dashboard } from '../../curriculum/Dashboard';
import { useAppData } from '../../context/AppDataContext';
import { usePageTitle } from '../../hooks/usePageTitle';

export const DashboardPage: React.FC = () => {
  usePageTitle('Dashboard');
  const { tracks, completed, lastSubjectId, openSubject } = useAppData();
  const navigate = useNavigate();

  return (
    <Dashboard
      tracks={tracks}
      completed={completed}
      lastSubjectId={lastSubjectId}
      onOpenSubject={openSubject}
      onGoToCurriculum={() => navigate('/app/curriculum')}
    />
  );
};
