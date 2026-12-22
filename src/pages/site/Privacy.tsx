import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const Privacy: React.FC = () => (
  <ProsePage title="Privacy Policy" updated="December 2026">
    <h2>Learning as a guest</h2>
    <p>The guest option on this site does not create an account. Your completed topics, notes and study settings stay in this browser. Others using the same browser profile may see them. Clearing site data can erase them.</p>
    <p>Choose the shared-device option before you start for temporary storage in this tab. Sign out when finished and close the tab. Browsers may restore tabs. Avoid private notes and downloads on shared computers.</p>
    <p>To move guest work to a new account, use the guest menu and approve the transfer. A separate sign-in does not upload guest work. Older server-based guest sessions have their own cleanup schedule.</p>
    <h2>When you sign in</h2>
    <p>Lattice stores your email, optional profile details, sign-in records and a password hash for email accounts. Google sign-in uses your Google identity and basic profile. A configured mail service receives your email address and messages for verification or password recovery.</p>
    <p>Cookies support sign-in and session renewal. The browser remembers preferences and which session to resume. Account progress, including notes and study plans, syncs to the server. A local copy helps with interrupted connections. Wait for sync and sign out before leaving a device.</p>
    <h2>Study help</h2>
    <p>Local practice uses lesson material on your device. When you choose an online AI action, Lattice sends your question when applicable, relevant lesson context and teaching instructions to Groq. Check the text before sending it.</p>
    <p><strong>Please avoid sharing passwords, phone numbers or private personal information with the AI tutor.</strong></p>
    <p>Lattice keeps the visible conversation in memory. Clear chat removes it from the panel. The server records usage counts linked to your account to limit costs. Clearing the panel cannot recall a request. The provider's retention settings depend on the operator's service configuration.</p>
    <h2>Running the site</h2>
    <p>The browser can cache app files and public lessons for offline use. Hosting providers process network information such as IP addresses. If error reporting is enabled, the site sends diagnostic events to Sentry. Opening external resources takes you to sites with their own privacy practices.</p>
    <h2>Your controls</h2>
    <p>Use the account menu to export a copy, clear progress or request account deletion. Keep downloaded files private. Resetting progress does not delete your account. Account deletion disables access immediately. Scheduled cleanup removes deleted accounts after a grace period, normally 30 days. Timing depends on the operator's settings, maintenance and separate backup retention.</p>
    <p>See <Link to="/help">Help</Link> for instructions or <Link to="/contact">contact the site operator</Link> about access, retention or deletion.</p>
  </ProsePage>
);
