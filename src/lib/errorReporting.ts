// Exception messages, component stacks and URLs can contain student data.
type ErrorContext = Record<string, unknown>;

type SentryModule = typeof import('@sentry/react');

// Set once Sentry finishes loading (only when VITE_SENTRY_DSN is present).
let sentry: SentryModule | null = null;

export function reportError(_error: unknown, context?: ErrorContext): void {
  const kind = context?.boundary === 'ErrorBoundary' ? 'render'
    : context?.kind === 'unhandledrejection' ? 'async' : 'runtime';
  const message = '[lattice] ' + kind + ' error';
  console.error(message);
  sentry?.captureMessage(message, 'error');
}

/**
 * Initialize Sentry error monitoring — only when VITE_SENTRY_DSN is set. The SDK
 * is dynamically imported, so it is code-split into its own chunk and never
 * fetched by users when monitoring is disabled (the default). Idempotent-ish:
 * safe to call once at startup.
 */
export async function initErrorMonitoring(): Promise<void> {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  try {
    const Sentry = await import('@sentry/react');
    Sentry.init({
      dsn,
      environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
      defaultIntegrations: false,
      maxBreadcrumbs: 0,
      sendClientReports: false,
      beforeSend: ({ type, event_id, timestamp, message }) =>
        message && /^\[lattice\] (render|async|runtime) error$/.test(message)
          ? { type, event_id, timestamp, message, level: 'error' } : null,
      sendDefaultPii: false,
    });
    sentry = Sentry;
  } catch {
    // Never let monitoring setup break the app.
    // eslint-disable-next-line no-console
    console.error('[lattice] failed to initialize Sentry');
  }
}

let installed = false;

/** Attach global handlers so unhandled promise rejections and errors are reported
 *  (previously they vanished silently). Idempotent. */
export function installGlobalErrorHandlers(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, { kind: 'unhandledrejection' });
  });
  window.addEventListener('error', (event) => {
    reportError(event.error ?? event.message, { kind: 'error' });
  });
}
