import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Gates admin-only routes. Assumes it renders inside ProtectedRoute (so auth is
 *  already resolved); redirects anyone who isn't a superuser back to the app. The
 *  server independently enforces this on every /admin/* call (403) — this guard
 *  is a UX nicety, not the security boundary. */
export const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user?.is_superuser) return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
};
