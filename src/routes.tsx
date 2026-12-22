import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

// Structural pieces needed immediately for routing decisions stay eager.
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminRoute } from './components/AdminRoute';
import { AppDataProvider } from './context/AppDataContext';
import { useAuth } from './context/AuthContext';
import { PageSkeleton } from './components/PageSkeleton';

// Route components are code-split (H7): each becomes its own chunk, so the
// initial bundle no longer ships Landing, the dashboard, the SubjectDrawer, the
// AI tutor panel, and the motion runtime up front. Named exports are mapped to a
// `default` for React.lazy.
const PublicLayout = lazy(() =>
  import('./components/layout/PublicLayout').then((m) => ({ default: m.PublicLayout })),
);
const AppLayout = lazy(() =>
  import('./components/layout/AppLayout').then((m) => ({ default: m.AppLayout })),
);

const Landing = lazy(() =>
  import('./pages/marketing/Landing').then((m) => ({ default: m.Landing })),
);
const About = lazy(() => import('./pages/site/About').then((m) => ({ default: m.About })));
const Help = lazy(() => import('./pages/site/Help').then((m) => ({ default: m.Help })));
const Contact = lazy(() => import('./pages/site/Contact').then((m) => ({ default: m.Contact })));
const Privacy = lazy(() => import('./pages/site/Privacy').then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import('./pages/site/Terms').then((m) => ({ default: m.Terms })));
const NotFound = lazy(() => import('./pages/site/NotFound').then((m) => ({ default: m.NotFound })));

const DashboardPage = lazy(() =>
  import('./pages/app/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const CurriculumPage = lazy(() =>
  import('./pages/app/CurriculumPage').then((m) => ({ default: m.CurriculumPage })),
);
const SubjectDrawerRoute = lazy(() =>
  import('./pages/app/SubjectDrawerRoute').then((m) => ({ default: m.SubjectDrawerRoute })),
);
const PlanPage = lazy(() => import('./pages/app/PlanPage').then((m) => ({ default: m.PlanPage })));
const RevisePage = lazy(() => import('./pages/app/RevisePage').then((m) => ({ default: m.RevisePage })));
const ProjectsPage = lazy(() => import('./pages/app/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const InsightsPage = lazy(() => import('./pages/app/InsightsPage').then((m) => ({ default: m.InsightsPage })));
const AdminSubjectsPage = lazy(() =>
  import('./pages/admin/AdminSubjectsPage').then((m) => ({ default: m.AdminSubjectsPage })),
);
const AdminSubjectEditPage = lazy(() =>
  import('./pages/admin/AdminSubjectEditPage').then((m) => ({ default: m.AdminSubjectEditPage })),
);

const Login = lazy(() => import('./pages/auth/Login').then((m) => ({ default: m.Login })));
const Signup = lazy(() => import('./pages/auth/Signup').then((m) => ({ default: m.Signup })));
const AuthCallback = lazy(() =>
  import('./pages/auth/AuthCallback').then((m) => ({ default: m.AuthCallback })),
);
const ForgotPassword = lazy(() =>
  import('./pages/auth/ForgotPassword').then((m) => ({ default: m.ForgotPassword })),
);
const ResetPassword = lazy(() =>
  import('./pages/auth/ResetPassword').then((m) => ({ default: m.ResetPassword })),
);
const VerifyEmail = lazy(() =>
  import('./pages/auth/VerifyEmail').then((m) => ({ default: m.VerifyEmail })),
);

/** Keyed by user id so all per-user progress state (hydrate gate, localStorage
 *  mirrors) re-initializes cleanly when the signed-in account changes, while
 *  surviving navigation within a session (id is stable). */
const AppShell: React.FC = () => {
  const { user, sharedDevice } = useAuth();
  return (
    <AppDataProvider key={`${user?.id ?? 'anon'}:${sharedDevice}`}>
      <AppLayout />
    </AppDataProvider>
  );
};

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
  <Suspense fallback={<PageSkeleton />}>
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
    <Route path="forgot-password" element={<ForgotPassword />} />
    <Route path="reset-password" element={<ResetPassword />} />
    <Route path="verify-email" element={<VerifyEmail />} />

    {/* Protected app. Provider is the parent element (outside the Outlet) so it
        survives dashboard ↔ curriculum navigation and preserves sync timers. */}
    <Route
      path="app"
      element={
        <ProtectedRoute>
          <AppShell />
        </ProtectedRoute>
      }
    >
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<DashboardPage />} />
      <Route path="plan" element={<PlanPage />} />
      <Route path="revise" element={<RevisePage />} />
      <Route path="projects" element={<ProjectsPage />} />
      <Route path="insights" element={<InsightsPage />} />
      <Route
        path="admin"
        element={
          <AdminRoute>
            <AdminSubjectsPage />
          </AdminRoute>
        }
      />
      <Route
        path="admin/subjects/:slug"
        element={
          <AdminRoute>
            <AdminSubjectEditPage />
          </AdminRoute>
        }
      />
      <Route path="curriculum" element={<CurriculumPage />}>
        <Route path=":slug" element={<SubjectDrawerRoute />} />
      </Route>
      <Route path="*" element={<Navigate to="dashboard" replace />} />
    </Route>
    </Routes>
  </Suspense>
);
