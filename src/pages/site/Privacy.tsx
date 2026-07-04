import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const Privacy: React.FC = () => (
  <ProsePage
    title="Privacy Policy"
    subtitle="What Lattice collects, why, and the control you have over it."
    updated="July 2026"
  >
    <p>
      <strong>This is a starter policy, not legal advice.</strong> Have it reviewed by a qualified professional
      and tailored to your jurisdiction before relying on it in production.
    </p>

    <h2>Information we collect</h2>
    <ul>
      <li>
        <strong>Account information.</strong> When you register, we store your email address and (optionally)
        your name. If you sign in with Google, we receive your basic profile and email from Google to create or
        link your account; we never receive your Google password.
      </li>
      <li>
        <strong>Learning progress.</strong> The topics you complete, notes you write, and related study data,
        so we can sync your progress across devices.
      </li>
      <li>
        <strong>Guest sessions.</strong> If you continue as a guest, progress is kept on your device and in an
        anonymous account until you choose to register.
      </li>
    </ul>

    <h2>Cookies and local storage</h2>
    <p>
      We use your browser's local storage to keep you signed in, remember your theme preference, and cache your
      progress for offline use. These are essential to how the app works. We don't use third-party advertising
      or cross-site tracking cookies.
    </p>

    <h2>The AI tutor</h2>
    <p>
      When you use the AI tutor, your prompt and the relevant subject context are sent to our AI provider to
      generate a response. Don't include sensitive personal information in tutor prompts.
    </p>

    <h2>How we use your information</h2>
    <ul>
      <li>To provide and sync your learning experience.</li>
      <li>To authenticate you and keep your account secure.</li>
      <li>To operate, maintain, and improve the service.</li>
    </ul>
    <p>We do not sell your personal information.</p>

    <h2>Data retention and deletion</h2>
    <p>
      We keep your account and progress data until you delete your account or ask us to remove it. You can reset
      your progress at any time from the account menu. To request deletion of your account and associated data,
      contact us via the <Link to="/contact">contact page</Link>.
    </p>

    <h2>Contact</h2>
    <p>
      Questions about this policy? Reach us through the <Link to="/contact">contact page</Link>.
    </p>
  </ProsePage>
);
