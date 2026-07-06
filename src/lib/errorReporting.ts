// Central error sink (H4). Console always; forwards to Sentry when configured.
// Call sites (ErrorBoundary, global handlers, catch blocks) never change — they
// just call reportError.
type ErrorContext = Record<string, unknown>;

type SentryModule = typeof import('@sentry/react');

// Set once Sentry finishes loading (only when VITE_SENTRY_DSN is present).
let sentry: SentryModule | null = null;

export function reportError(error: unknown, context?: ErrorContext): void {
  // eslint-disable-next-line no-console
  console.error('[lattice] error', error, context ?? {});
  if (sentry) {
    sentry.captureException(error, context ? { extra: context } : undefined);
  }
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
      tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0),
      sendDefaultPii: false,
    });
    sentry = Sentry;
  } catch (err) {
    // Never let monitoring setup break the app.
    // eslint-disable-next-line no-console
    console.error('[lattice] failed to initialize Sentry', err);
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
