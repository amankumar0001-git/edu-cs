import { reportError } from '../lib/errorReporting';

/** Fired when a new service worker has installed and is waiting to activate. */
export const SW_UPDATE_EVENT = 'lattice:sw-update';

/**
 * Register the service worker, report (rather than swallow) registration errors,
 * and dispatch a window event when an update is ready so the UI can offer a reload.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/service-worker.js')
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            // A new worker installed while an old one still controls the page.
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent(SW_UPDATE_EVENT));
            }
          });
        });
      })
      .catch((err) => reportError(err, { kind: 'sw-register' }));
  });
}
