import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const Help: React.FC = () => (
  <ProsePage title="Help & FAQ" subtitle="Quick answers to common questions about Lattice.">
    <h2>Do I need an account to start?</h2>
    <p>
      No. You can <Link to="/login">continue as a guest</Link> and start learning immediately — your progress is
      saved on your device. When you're ready, <Link to="/signup">create an account</Link> to sync it to the
      cloud without losing anything.
    </p>

    <h2>How does prerequisite unlocking work?</h2>
    <p>
      Each subject depends on others. A subject stays locked until every one of its prerequisites is 100%
      complete. When a subject is locked, Lattice shows you exactly which prerequisites to finish first, so you
      always have a clear next step.
    </p>

    <h2>How is my progress tracked?</h2>
    <p>
      Progress is tracked at the topic level. As you mark topics complete, subject and track completion update
      automatically, and downstream subjects unlock. Signed-in users have their progress synced across every
      device; the sync status is shown in the header.
    </p>

    <h2>What can the AI tutor do?</h2>
    <p>
      Inside any subject, the tutor can explain a concept simply, quiz you, summarize a chapter, compare two
      ideas, or suggest a project — all in the context of what you're studying. Avoid sharing sensitive personal
      information in prompts.
    </p>

    <h2>Can I install Lattice as an app?</h2>
    <p>
      Yes — Lattice is a Progressive Web App. On supported browsers you'll see an <strong>Install</strong> button
      in the header, or you can use your browser's "Install app" / "Add to Home Screen" option. Once installed it
      opens in its own window and works offline for content you've already viewed.
    </p>

    <h2>How do I reset my progress?</h2>
    <p>
      Open the account menu in the top-right and choose <strong>Reset progress</strong>. This clears your
      completed topics and notes and can't be undone.
    </p>

    <h2>Still stuck?</h2>
    <p>
      Reach out via the <Link to="/contact">contact page</Link> and we'll help.
    </p>
  </ProsePage>
);
