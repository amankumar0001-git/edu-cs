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
  const { bySlug, completed, notes, toggleTopic, setTopicsDone, setNote } = useAppData();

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
          locked={locked}
          missing={missing}
          note={notes[slug] ?? ''}
          onSetNote={(text) => setNote(slug, text)}
          onToggleTopic={toggleTopic}
          onSetAllTopics={setTopicsDone}
          onClose={close}
        />
      )}
    </AnimatePresence>
  );
};
