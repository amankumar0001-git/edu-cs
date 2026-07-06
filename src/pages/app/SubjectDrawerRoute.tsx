import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { SubjectDrawer } from '../../curriculum/SubjectDrawer';
import { missingPrereqs, prereqsMet } from '../../curriculum/progress';
import { useAppData } from '../../context/AppDataContext';

/** Renders the subject drawer for /app/curriculum/:slug, overlaying the explorer. */
export const SubjectDrawerRoute: React.FC = () => {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const {
    bySlug,
    completed,
    weak,
    topicStatus,
    notes,
    setTopicsDone,
    setTopicStatus,
    cycleTopicStatus,
    toggleWeak,
    setNote,
  } = useAppData();

  const summary = bySlug.get(slug);
  const locked = summary ? !prereqsMet(summary, bySlug, completed) : false;
  const missing = summary ? missingPrereqs(summary, bySlug, completed) : [];

  const close = () => navigate('/app/curriculum');

  return (
    <AnimatePresence>
      {slug && (
        <SubjectDrawer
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
