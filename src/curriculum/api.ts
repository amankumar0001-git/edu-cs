import { apiUrl } from '../api';
import type { CurriculumGraph, SubjectDetail, Track } from './types';

type Catalog = { tracks: Track[]; graph: CurriculumGraph; subjects: Record<string, SubjectDetail> };

// The app shell ships a public curriculum snapshot. Local guests always see
// the same topic identities, including while the API is offline.
let cached: Promise<Catalog> | undefined;
function catalog(): Promise<Catalog> {
  // Parse once on demand. Keep the full lesson corpus out of the TS type graph.
  return cached ??= import('./catalog.json?raw')
    .then(({ default: text }) => JSON.parse(text) as Catalog)
    .catch((error) => {
      cached = undefined;
      throw error;
    });
}

async function publicRead<T>(path: string): Promise<T> {
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), 10000);
  try {
    const response = await fetch(`${apiUrl}/curriculum/${path}`, { signal: abort.signal, credentials: 'omit' });
    if (!response.ok) throw new Error('Could not load this lesson. Try again.');
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

// Curriculum reads are public (no auth required).
export const fetchTracks = async (local = false): Promise<Track[]> =>
  local ? (await catalog()).tracks : publicRead('tracks');

export async function fetchSubjectDetail(slug: string, local = false): Promise<SubjectDetail> {
  if (!/^[a-zA-Z0-9_-]+$/.test(slug)) throw new Error('Invalid subject');
  const subject = local
    ? (await catalog()).subjects[slug]
    : await publicRead<SubjectDetail>(`subjects/${encodeURIComponent(slug)}`);
  if (!subject || subject.slug !== slug || !Array.isArray(subject.chapters)) throw new Error('Unknown subject');
  return subject;
}

export const fetchGraph = async (local = false): Promise<CurriculumGraph> =>
  local ? (await catalog()).graph : publicRead('graph');

// --- Full-text search (M7). Public, backed by Postgres FTS over subjects,
// topics, and tags; matches inside topic content are surfaced alongside the
// client-side subject filtering in the command palette. ---

export type SearchHit = {
  slug: string;
  title: string;
  track_slug: string;
  rank: number;
  /** Short excerpt; matched terms are wrapped in <mark>…</mark> by ts_headline. */
  excerpt: string;
};

export const searchCurriculum = async (
  q: string,
  limit = 8,
  signal?: AbortSignal,
): Promise<SearchHit[]> => {
  const params = new URLSearchParams({ q, limit: String(limit) });
  const res = await fetch(`${apiUrl}/search?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  const data = (await res.json()) as { results: SearchHit[] };
  return data.results;
};
