import React from 'react';
import { Link } from 'react-router-dom';
import { ProsePage } from './ProsePage';

export const About: React.FC = () => (
  <ProsePage
    title="About Lattice"
    docTitle="About"
    subtitle="A prerequisite-ordered path to real computer-science mastery."
  >
    <h2>Why Lattice exists</h2>
    <p>
      Most people learning computer science on their own don't get stuck because the material is too hard —
      they get stuck because they meet it in the wrong order. They reach machine learning without the linear
      algebra, or algorithms without the discrete math, and everything feels harder than it should.
    </p>
    <p>
      Lattice fixes the order. Every subject sits in a dependency graph — a{' '}
      <strong>lattice</strong> — where advanced topics stay locked until you've mastered what they build on.
      You always know exactly what to study next, and why it matters.
    </p>

    <h2>How it works</h2>
    <ul>
      <li>
        <strong>Four tracks, sequenced.</strong> Foundations → Core CS → AI/ML → Robotics, spanning 29 subjects
        from introductory programming to SLAM and reinforcement learning.
      </li>
      <li>
        <strong>Prerequisite gating.</strong> A subject unlocks only once every prerequisite is complete, so you
        never build on a shaky foundation.
      </li>
      <li>
        <strong>Topic-level progress.</strong> Track what you've learned down to individual topics, with your
        progress synced across every device.
      </li>
      <li>
        <strong>An AI tutor on every subject.</strong> Ask for a simpler explanation, a quick quiz, or a
        chapter summary, in context.
      </li>
    </ul>

    <h2>Where the curriculum comes from</h2>
    <p>
      The path is modeled on the undergraduate computer-science sequences at MIT, Stanford, CMU, and Berkeley,
      alongside the community-built OSSU curriculum — distilled into one coherent, prerequisite-aware roadmap.
      It began as a study plan for computer-science students and grew into a general-purpose mastery path for
      any self-directed learner.
    </p>

    <h2>Get started</h2>
    <p>
      You can begin immediately — no account required — and{' '}
      <Link to="/signup">create an account</Link> whenever you want to save your progress to the cloud.
      Curious what's ahead? <Link to="/help">Read the FAQ</Link> or{' '}
      <Link to="/contact">get in touch</Link>.
    </p>
  </ProsePage>
);
