import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const Terms: React.FC = () => (
  <ProsePage
    title="Terms of Service"
    subtitle="The agreement between you and Lattice."
    updated="July 2026"
  >
    <p>
      <strong>This is a starter agreement, not legal advice.</strong> Have it reviewed by a qualified
      professional and tailored to your jurisdiction before relying on it in production.
    </p>

    <h2>Acceptance of terms</h2>
    <p>
      By creating an account or using Lattice, you agree to these terms. If you don't agree, please don't use
      the service.
    </p>

    <h2>Your account</h2>
    <ul>
      <li>You're responsible for keeping your login credentials secure and for activity under your account.</li>
      <li>Provide accurate information when you register.</li>
      <li>You must be old enough to consent to this agreement in your jurisdiction.</li>
    </ul>

    <h2>Acceptable use</h2>
    <p>You agree not to:</p>
    <ul>
      <li>Misuse, disrupt, or attempt to gain unauthorized access to the service or its infrastructure.</li>
      <li>Scrape, resell, or redistribute the curriculum content except as permitted for personal study.</li>
      <li>Use the AI tutor to generate unlawful, harmful, or abusive content.</li>
    </ul>

    <h2>Content and intellectual property</h2>
    <p>
      The curriculum, software, and branding are provided for your personal learning use. Notes and other
      content you create remain yours; you grant us the limited rights needed to store and display them back to
      you.
    </p>

    <h2>Service availability</h2>
    <p>
      Lattice is provided "as is," without warranties of any kind. We may change, suspend, or discontinue
      features at any time, and we aren't liable for any resulting loss of data or access to the extent
      permitted by law.
    </p>

    <h2>Changes to these terms</h2>
    <p>
      We may update these terms from time to time. Continued use after changes take effect means you accept the
      revised terms.
    </p>

    <h2>Contact</h2>
    <p>
      Questions about these terms? Reach us through the <Link to="/contact">contact page</Link>. See also our{' '}
      <Link to="/privacy">Privacy Policy</Link>.
    </p>
  </ProsePage>
);
