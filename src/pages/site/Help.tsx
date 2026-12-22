import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const Help: React.FC = () => (
  <ProsePage title="Help" updated="December 2026">
    <h2>Where do I begin?</h2>
    <p>Choose <strong>Start first lesson</strong> on the <Link to="/">home page</Link> or <strong>Continue as guest</strong> on the <Link to="/login">sign-in page</Link>. Open Curriculum to choose another subject.</p>
    <p>Try the first example, predict the answer, then check it. Choose <strong>Complete and continue</strong> when you're ready. Use the practice quiz to find what needs another look.</p>
    <h2>Where is my progress?</h2>
    <p>Guest work stays in this browser. Use the account menu to export a copy before clearing site data. On a shared device, choose the shared option first, then sign out when you finish.</p>
    <p>To keep your guest progress in a new account, use <strong>Create an account</strong> in the guest menu. Review and approve the transfer. Signing in separately, including with Google, does not merge your work.</p>
    <h2>What if my connection drops?</h2>
    <p>Let the app finish loading online first. Cached lessons and local practice can work offline. External resources and AI need a connection. For account changes, reconnect in the same tab and check the sync indicator before signing out. Keep the tab open and copy any unsynced notes somewhere private before resolving a conflict.</p>
    <h2>Can't sign in?</h2>
    <p>Allow cookies for this site and start Google sign-in again in the same tab. If Google isn't configured, use email or guest mode. For an email account, <Link to="/forgot-password">request a reset code</Link>. Email delivery depends on this site's setup.</p>
    <h2>How do I remove my data?</h2>
    <p>Use the account menu to clear progress or request account deletion. Export anything you want to keep first. See the <Link to="/privacy">privacy policy</Link> or <Link to="/contact">get in touch</Link>.</p>
  </ProsePage>
);
