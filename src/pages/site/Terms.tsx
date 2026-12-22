import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const Terms: React.FC = () => (
  <ProsePage title="Terms of use" updated="December 2026">
    <p>Use Lattice to study, practise and track your own work. If you use a school account or device, follow your school's rules and ask a teacher or trusted adult if you need help.</p>
    <h2>Your account and work</h2>
    <p>Use your own account and keep your sign-in details private. Only add material that you can share. Respect course authors, other students and the rules of linked resources.</p>
    <h2>Learn responsibly</h2>
    <p>AI explanations and quizzes can contain mistakes. Check them against the lesson, work through examples yourself and follow your course's rules on AI. Review suggested code before running it.</p>
    <h2>Availability and access</h2>
    <p>Lessons and linked resources can change. Internet access and service configuration affect sync, email and AI. Keep an export of important work. Clearing browser data can permanently remove guest work.</p>
    <p>Do not try to access anyone else's work or interfere with the service. <Link to="/contact">Report problems</Link> without sending private data. Read <Link to="/privacy">how your data is used</Link>.</p>
  </ProsePage>
);
