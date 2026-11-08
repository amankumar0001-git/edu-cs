import { apiUrl } from '../api';
import type { CurriculumGraph, SubjectDetail, Track } from './types';

const parse = async <T>(res: Response): Promise<T> => {
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
};

// Curriculum reads are public (no auth required).
export const fetchTracks = (): Promise<Track[]> =>
  fetch(`${apiUrl}/curriculum/tracks`).then((r) => parse<Track[]>(r));

export const fetchSubjectDetail = (slug: string): Promise<SubjectDetail> =>
  fetch(`${apiUrl}/curriculum/subjects/${slug}`).then((r) => parse<SubjectDetail>(r));

export const fetchGraph = (): Promise<CurriculumGraph> =>
  fetch(`${apiUrl}/curriculum/graph`).then((r) => parse<CurriculumGraph>(r));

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
