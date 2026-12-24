/// <reference types="vite/client" />

declare module 'virtual:lattice-catalog' {
  export const tracks: import('./curriculum/types').Track[];
  export const graph: import('./curriculum/types').CurriculumGraph;
  export const loadSubject: ReadonlyMap<string, () => Promise<import('./curriculum/types').SubjectDetail>>;
}

// Typed build-time env vars (Vite exposes only VITE_-prefixed keys to the client).
interface ImportMetaEnv {
  /** Sentry DSN (H4). When unset, error monitoring stays off and the SDK is
   *  never downloaded. */
  readonly VITE_SENTRY_DSN?: string;
  /** Overrides the Sentry `environment` tag; defaults to Vite's MODE. */
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  /** Sentry performance-tracing sample rate as a string, e.g. "0.1". */
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string;
  /** Public site URL used for SEO/OG tags. */
  readonly VITE_PUBLIC_SITE_URL?: string;
  /** Full API base (including /api/v1) for split deployments where the SPA and
   *  the backend live on different origins. Blank → same-origin '/api/v1'. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
