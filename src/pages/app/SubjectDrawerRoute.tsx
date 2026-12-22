import React from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { SubjectDrawer } from '../../curriculum/SubjectDrawer';
import { missingPrereqs, prereqsMet } from '../../curriculum/progress';
import { useCurriculum, useProgress, useProgressActions } from '../../context/AppDataContext';

/** Renders the subject drawer for /app/curriculum/:slug, overlaying the explorer. */
export const SubjectDrawerRoute: React.FC = () => {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { bySlug } = useCurriculum();
  // Synchronous full read (the notes textarea is controlled), plus stable actions.
  const { completed, weak, topicStatus, notes } = useProgress();
  const { setTopicsDone, setTopicStatus, cycleTopicStatus, toggleWeak, setNote } = useProgressActions();

  const summary = bySlug.get(slug);
  const locked = summary ? !prereqsMet(summary, bySlug, completed) : false;
  const missing = summary ? missingPrereqs(summary, bySlug, completed) : [];

  const close = () => {
    if (location.state?.openedSubject) navigate(-1);
    else navigate('/app/curriculum', { replace: true });
  };

  return (
    <AnimatePresence>
      {slug && (
        <SubjectDrawer
          key={slug}
          slug={slug}
          completed={completed}
          weak={weak}
          topicStatus={topicStatus}
          locked={locked}
          missing={missing}
          note={notes[slug] ?? ''}
          onSetNote={(text) => setNote(slug, text)}
          onSetAllTopics={setTopicsDone}
          onSetTopicStatus={setTopicStatus}
          onCycleTopicStatus={cycleTopicStatus}
          onToggleWeak={toggleWeak}
          onClose={close}
        />
      )}
    </AnimatePresence>
  );
};
