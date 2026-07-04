import React from 'react';
import { Outlet } from 'react-router-dom';
import { PublicHeader } from './PublicHeader';
import { Footer } from './Footer';

/** Shell for public marketing + institutional pages (viewable logged-out). */
export const PublicLayout: React.FC = () => (
  <div className="flex min-h-screen flex-col bg-surface font-sans text-ink selection:bg-accent-soft selection:text-accent-soft-fg">
    <PublicHeader />
    <main className="flex-1">
      <Outlet />
    </main>
    <Footer />
  </div>
);
