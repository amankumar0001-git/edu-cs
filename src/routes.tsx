import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { PublicLayout } from './components/layout/PublicLayout';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppDataProvider } from './context/AppDataContext';
import { useAuth } from './context/AuthContext';

import { Landing } from './pages/marketing/Landing';
import { About } from './pages/site/About';
import { Help } from './pages/site/Help';
import { Contact } from './pages/site/Contact';
import { Privacy } from './pages/site/Privacy';
import { Terms } from './pages/site/Terms';
import { NotFound } from './pages/site/NotFound';

import { DashboardPage } from './pages/app/DashboardPage';
import { CurriculumPage } from './pages/app/CurriculumPage';
import { SubjectDrawerRoute } from './pages/app/SubjectDrawerRoute';

import { Login } from './pages/auth/Login';
import { Signup } from './pages/auth/Signup';
import { AuthCallback } from './pages/auth/AuthCallback';

/** Home: send signed-in users to the app, everyone else sees the marketing landing. */
const LandingOrRedirect: React.FC = () => {
  const { status } = useAuth();
  if (status === 'authenticated') return <Navigate to="/app/dashboard" replace />;
  if (status === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
        <span className="sr-only">Loading…</span>
      </div>
    );
  }
  return <Landing />;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    {/* Public marketing + institutional pages (header + footer, viewable logged-out). */}
    <Route element={<PublicLayout />}>
      <Route index element={<LandingOrRedirect />} />
      <Route path="about" element={<About />} />
      <Route path="help" element={<Help />} />
      <Route path="contact" element={<Contact />} />
      <Route path="privacy" element={<Privacy />} />
      <Route path="terms" element={<Terms />} />
      <Route path="*" element={<NotFound />} />
    </Route>

    {/* Auth: full-screen, no shell. */}
    <Route path="login" element={<Login />} />
    <Route path="signup" element={<Signup />} />
    <Route path="auth/callback" element={<AuthCallback />} />

    {/* Protected app. Provider is the parent element (outside the Outlet) so it
        survives dashboard ↔ curriculum navigation and preserves sync timers. */}
    <Route
      path="app"
      element={
        <ProtectedRoute>
          <AppDataProvider>
            <AppLayout />
          </AppDataProvider>
        </ProtectedRoute>
      }
    >
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<DashboardPage />} />
      <Route path="curriculum" element={<CurriculumPage />}>
        <Route path=":slug" element={<SubjectDrawerRoute />} />
      </Route>
      <Route path="*" element={<Navigate to="dashboard" replace />} />
    </Route>
  </Routes>
);
