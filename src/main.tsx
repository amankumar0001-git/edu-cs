import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { AppRoutes } from './routes';
import { CookieConsent } from './components/CookieConsent';
import { ScrollToTop } from './components/ScrollToTop';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UpdateToast } from './components/UpdateToast';
import { VerificationNotice } from './components/VerificationNotice';
import { initInstallPromptListener } from './pwa/installPrompt';
import { registerServiceWorker } from './pwa/registerSW';
import { installGlobalErrorHandlers, initErrorMonitoring } from './lib/errorReporting';
// Self-hosted variable fonts (M5) — no external Google Fonts request (perf + privacy).
// Geist = body/UI, Sora = display headings, JetBrains Mono = code + numeric/labels.
import '@fontsource-variable/geist';
import '@fontsource-variable/inter';
import '@fontsource-variable/sora';
import '@fontsource-variable/jetbrains-mono';
import './index.css';

installGlobalErrorHandlers();
void initErrorMonitoring(); // no-op unless VITE_SENTRY_DSN is set
initInstallPromptListener();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <ScrollToTop />
            <VerificationNotice />
            <AppRoutes />
            <CookieConsent />
            <UpdateToast />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);

registerServiceWorker();
