import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

const configured = import.meta.env.VITE_SUPPORT_EMAIL?.trim() ?? '';
const address = /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(configured) ? configured : '';

export const Contact: React.FC = () => (
  <ProsePage title="Get in touch" updated="December 2026">
    <p>For a sign-in problem, a correction to a lesson or a privacy request, contact the team that runs your version of Lattice.</p>
    {address ? (
      <p>Email <a className="break-all" href={'mailto:' + address}>{address}</a>. This opens your email app. You decide what to send.</p>
    ) : (
      <p>This installation has no support email listed. Ask your teacher or the person who gave you access to Lattice for their contact details.</p>
    )}
    <h2>What to include</h2>
    <p>Give the page name, what you expected and what happened. Leave out passwords, sign-in codes, notes, private conversations and personal details about other people.</p>
    <p>You can also <Link to="/help">try the help guide</Link> or <Link to="/privacy">review your data controls</Link>.</p>
  </ProsePage>
);
